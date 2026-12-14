# StoryLoom Master RFC: Reels Rewards, Guest-First UX, Geofenced AdTech & Unified Monetization

> **Orchestrated by:** Lead Orchestrator + 18 Specialized Agents (Pods A–F, Agents 1–18)  
> **Design System:** Warm Editorial Daylight (`#FAF8F5` Alabaster, `#1C1917` Ink, `#C84B31` Terracotta, `#1D4E5F` Petrol)  
> **Codebase Baseline:** `apps/api` (Express + Mongoose), `apps/web` (Next.js 15), `apps/mobile` (Expo SDK 52), `apps/admin` (Next.js 15)

---

## 1. Executive R&D Summary & Unit Economics Table

### 1.1 Architectural Decisions & Resolved Cross-Agent Trade-Offs
1. **Guest-First Entry (`01`, `13`, `16`):** Zero login wall on app open, Browse, Reels swipe, or Episode 1 playback. Soft auth bottom-sheet (`AuthContext.requireAuthAction`) triggers **only** on Save/Favorite/Bookmark, Claim Points, Follow Creator, or Wallet actions, then auto-resumes the pending action.
2. **Closed-Loop Viewer Points (`04`, `12`, `16`):** Viewer Points (VP) earned in the Reels tab redeem **exclusively** for **In-App Promo Coins, 24h Ad-Free Passes, or Business Ad Credits**—never cash or gift cards—avoiding RBI PPI / money-transmitter licensing and Apple 3.2.2 review rejections.
3. **Web-Only Self-Serve Ad Manager + Store-Compliant Mobile IAP (`07`, `12`, `16`):** Keep `/ads` (`₹99–₹999` simple packs + Pro CPM/CPC/CPV mode + Razorpay/Stripe) **Website-only**; all Mobile digital Coins/Passes use Apple StoreKit 2 / Google Play Billing (`RevenueCat`) + *Restore Purchases*.
4. **H3 Privacy-Safe Geofencing (`08`, `09`):** Mobile resolves Uber **H3 hexagonal cells** (`res-7` ≈ `5.16 km²`, `res-9` ≈ `0.1 km²`) on-device from foreground location—zero background GPS, zero raw lat/lng transmitted.

### 1.2 Monthly Unit Economics Simulation (`₹1,00,000` Gross Cohort: Normal vs. Bot-Pod Attack)

| Scenario / Stream | Gross Revenue | Store/Gateway Fees | Net Distributable | Creators (55%–60%) | Viewer Points Reserve (10%–15%) | Platform Net (30%) |
| :--- | ---: | ---: | ---: | ---: | ---: | ---: |
| **Ads (Direct Geofenced + AdMob)** | ₹40,000 | ₹0 | ₹40,000 | **₹22,000** (55%) | **₹6,000** (15%) | **₹12,000** (30%) |
| **Coin Unlocks (Micro-Packs)** | ₹25,000 | ₹2,500 *(10%)* | ₹22,500 | **₹13,500** (60%) | **₹2,250** (10%) | **₹6,750** (30%) |
| **Binge Passes (24h & Monthly)** | ₹35,000 | ₹3,500 *(10%)* | ₹31,500 | **₹18,900** (60% pro-rata) | **₹3,150** (10%) | **₹9,450** (30%) |
| **TOTAL (Normal Traffic)** | **₹1,00,000** | **₹6,000** | **₹94,000** | **₹54,400** | **₹11,400** | **₹28,200** |
| **100-Account Bot Pod Attack** *(Unguarded vs. Guarded)* | ₹0 real *(₹100k chargeback risk)* | — | — | **₹0** *(Guarded: `T_u < 0.4` + 14d hold vs. ₹93.75k unguarded drain)* | **₹0** *(Guarded: `shadow=true` + Reserve Damper vs. ₹50k unguarded drain)* | **₹0 loss** *(Redis `>3σ` circuit breaker pauses campaign)* |

---

## 2. Points-to-Payout Formula & Anti-Fraud Guardrails (`04`, `05`, `17`)

### 2.1 Reserve-Pool Backing Formula (`1 pt = ₹0.05`)
Let $R_{d-1}$ = yesterday's verified Ad + IAP net revenue.
- **Daily Reserve Pool:** $\text{ReservePool}_d = 0.15 \times R_{d-1}$
- **Daily Max Mint Cap:** $M_{\max,d} = \lfloor \text{ReservePool}_d / 0.05 \rfloor = \lfloor 3 R_{d-1} \rfloor\text{ pts}$
- **Dynamic Damper:** $s_d = \min\!\left(1,\ \frac{M_{\max,d}}{\max(1,\ \sum_u \text{Raw}_u)}\right) \implies \text{Credited}_u = \lfloor \text{Raw}_u \times s_d \rfloor$
- **Result:** Even if traffic spikes 5× overnight (e.g., `240,000` raw pts vs. `60,000` cap when $R_{d-1}=₹20,000$), $s_d = 0.25$ scales minting proportionally so total platform points liability **never exceeds 15% of yesterday's verified cash**.

### 2.2 Engagement Milestones, Decay Curves & Redemption Rules
- **Verified Watch Gate:** Events credit **only** after server-verified `watch_ms >= 3000–5000ms` (signed playback heartbeat nonce).
- **Base Rates:**
  - **Like:** `0.10 pt` (`1,000 likes = 100 pts`), idempotent `(userId, reelId, 'like')`—unlike/re-like never re-credits.
  - **Verified Share:** `0.25 pt` (+`100` bonus pts at `2,000` cumulative verified shares), requires distinct `visitorDeviceHash` + `>=3s` dwell.
  - **Meaningful Comment:** `1.0 pt` (`len >= 15` chars, Shannon entropy `> 2.8`, SimHash duplicate block, `<= 5/min`).
- **Diminishing Returns Decay:** The $n$-th daily action earns $\frac{1}{1 + \lfloor n/50 \rfloor} \times$ (`1.0×` for 1–49, `0.5×` for 50–99, `0.33×` for 100–149).
- **Caps & Expiry:**
  - **Viewer Cap:** **50 pts/day** (`₹2.50` max raw value), **90-day expiry**.
  - **Creator Cap:** **₹500/day** Growth Pool ceiling & **2,000 pts/Reel** cap.
- **Trust Score (`T_u ∈ [0, 100]`):** Play Integrity / App Attest + account age + OTP + watch entropy. If `T_u < 40`, API returns `200 OK` (shadow-throttled) with `shadow=true`—awarding `0` Reserve Pool points.
- **Redemption (Zero Cash Payout — Scratch Cards Only):** Viewers **never** receive raw cash/UPI payouts. Instead, earned Viewer Points unlock **Paytm/GPay-Style Scratch Cards**!

### 2.3 Paytm/GPay-Style Scratch Card Redemption System
Viewers spend **50 pts** (Standard Scratch Card) or **150 pts** (Gold Scratch Card) to receive an interactive Scratch Card (finger/mouse scratch-off reveal in Warm Editorial Daylight). Outcomes are drawn server-side (`POST /api/rewards/scratch-cards/:id/reveal`) using Reserve-Pool-capped weights:

| Reward Type | Probability (50-pt Card) | Backing Cost to StoryLoom | Why Viewers & Businesses Love It |
| :--- | :--- | :--- | :--- |
| **Brand / Local Shop Coupon** *(e.g., "20% Off at Jaipur Chai House" or Partner Deals)* | **45%** | **₹0** *(Funded by Advertiser)* | Local businesses on `/ads` can sponsor Scratch Card coupons for foot-traffic & online codes! |
| **Promo Coins (`5–15 Coins`)** | **35%** | Funded from 15% Reserve Pool | Lets viewers unlock locked episodes ad-free. |
| **Free Episode Unlock Pass** | **15%** | Ad-value offset | Instant cliffhanger gratification. |
| **Jackpot: 24h Ad-Free Binge Pass** | **5%** | Capped by daily Reserve Pool | High-dopamine rare win that drives daily Reels streaks. |

*Compliance Note:* Because rewards are closed-loop in-app perks and advertiser-sponsored discount coupons (no cash/UPI withdrawal), StoryLoom avoids RBI PPI / money-transmitter licensing and Apple 3.2.2 review blocks.

---

## 3. System Architecture & Core Schemas (`08`, `10`, `11`, `13`, `14`)

### 3.1 Episode Unlock State Machine
```mermaid
stateDiagram-v2
    [*] --> LOCKED: accessType != 'free'
    LOCKED --> UNLOCKED_VIA_AD: Rewarded Ad >=95% (HMAC/ECDSA)
    LOCKED --> UNLOCKED_VIA_SHARE: Unique Friend >=3s Dwell (<=2/day)
    LOCKED --> UNLOCKED_VIA_COIN: Atomic Coin Debit (UserWallet)
    LOCKED --> PASS_ACTIVE: 24h Weekend / Monthly VIP Pass
    UNLOCKED_VIA_COIN --> REVOKED_REFUND: Chargeback / Store Refund Webhook
    PASS_ACTIVE --> REVOKED_REFUND: Store Refund Webhook
```

### 3.2 High-Throughput Ingestion & Core Collections
- **Ingestion (`11`):** Client buffers events (`MMKV`/`IndexedDB`) and flushes via gzipped `POST /api/events/batch` → Express (`<10ms`, `202`) → **Redis Streams** (`events:engage:{0..15}`, `events:ad`) → **BullMQ** coalesces hot counters (`HINCRBY reel:delta:{id}`) every `2–5s` via `bulkWrite`.
- **Core Collections (Integer Minor Units & Points):**
  - `ViewerPointsWallet`: `{ userId (uniq), availablePts, pendingPts, lifetimePts }`
  - `PointsLedger`: `{ entryGroupId, userId, direction: 'credit'|'debit', pointsInt, reason, status: 'pending'|'cleared'|'reversed', shadow, availableAt, idempotencyKey (uniq) }`
  - `ReelItem`: `{ creatorId, seriesId, episodeId, videoUrl, aspectRatio: '9:16', completionRate, ep1CTR, status }`
  - `ReelEngagement`: `{ reelId, userId, event: 'view'|'like'|'share'|'comment', watchMs, idempotencyKey (uniq) }`
  - `UserWallet` & `UserPass`: `{ userId, coinBalance, holdMinor }` & `{ userId, tier: 'weekend_pass'|'monthly_vip', startsAt, expiresAt, status, paymentOrderId (uniq) }`
  - `AdCampaign` (Geofence Ext): `{ geoMode: 'macro'|'radius'|'polygon', targetCity, targetPostalCode, geoPin (2dsphere), radiusMeters, geoPolygon (2dsphere), h3Res7: [String], h3Res9: [String], footTrafficWindowHours }`
  - `AdAttributionWindow`: `{ userHash, campaignId, targetH3Res9, expiresAt (72h TTL) }`
  - `ScratchCard`: `{ userId, costPts, status: 'unscratched'|'revealed'|'claimed'|'expired', rewardType: 'coupon'|'promo_coins'|'ep_unlock'|'binge_pass_24h', rewardTitle, couponCode, advertiserId, expiresAt }`

---

## 4. Real-Time Ad Auction & Share Attribution Pseudocode (`02`, `09`)

### 4.1 Real-Time Ad Selection & Google AdMob/AdSense Fallback
```javascript
const SLOTS = { reel_infeed: 'video_infeed', banner_watch: 'banner', rewarded_unlock: 'video_rewarded' };

async function selectWinningAd({ slot, platform, h3Res9, h3Res7, city, uid, tags, floorEcpm }) {
  const ads = await AdCampaign.find({
    status: 'active',
    format: SLOTS[slot],
    placement: { $in: ['both', platform] },
    $or: [{ h3Res9 }, { h3Res7 }, { targetCity: city }, { targetCity: 'All India' }],
  }).lean();

  const keys = ads.flatMap((a) => [`ad:rem:${a._id}`, `ad:freq:${a._id}:${uid}`]);
  const vals = ads.length ? await redis.mget(keys) : [];

  const winner = ads
    .filter((a, i) => Number(vals[i * 2] ?? a.dailyBudgetMinor) >= 25 && Number(vals[i * 2 + 1] ?? 0) < (a.freqCap || 3))
    .map((a) => {
      const ecpm =
        a.objective === 'traffic_cpc' ? a.bidMinor * (a.pCTR || 0.015) * 1000 :
        a.objective === 'rewarded_cpv' ? a.bidMinor * (a.pVTR || 0.65) * 1000 : a.bidMinor;
      const geoBoost = a.h3Res9?.includes(h3Res9) ? 1.25 : 1.0;
      return { a, score: ecpm * geoBoost * (1 + 0.15 * tagOverlap(a.tags, tags)) };
    })
    .sort((x, y) => y.score - x.score)[0];

  if (winner && winner.score >= floorEcpm) {
    await redis.multi().incr(`ad:freq:${winner.a._id}:${uid}`).expire(`ad:freq:${winner.a._id}:${uid}`, 86400).exec();
    return { source: 'direct_sold', campaign: winner.a, serveToken: signServeToken(winner.a._id, uid) };
  }
  return { source: 'third_party_fallback', sdk: platform === 'mobile_app' ? 'admob' : 'adsense', floorEcpm };
}
```

### 4.2 Verified Share-to-Unlock Attribution
1. Sharer taps **Share with 1 Friend** → `POST /api/referrals/create-share` returns `https://storyloom.in/r/:reelId?ref=:shareToken` (Universal/App Link + 9:16 share card).
2. Guest friend opens link → client stores `{ ref, share, ts }` (7d TTL) in `localStorage`/`AsyncStorage`, plays `>=3s` of Reel/Ep 1, and fires `POST /api/referrals/verify-click` with `{ shareToken, clickNonce, dwellMs, deviceHash }`.
3. Server verifies `dwellMs >= 3000`, `visitorIpHash !== sharerIpHash`, `visitorDeviceHash !== sharerDeviceHash`, 7-day device cooldown, and `sharerDailyCap < 2` → unlocks `episodeId` (`UNLOCKED_VIA_SHARE`) and credits `CreatorLedger` (`growth_pool`).

---

## 5. Prioritized Build Roadmap (`15`, `18`)

| Phase | Scope | Acceptance Criteria |
| :--- | :--- | :--- |
| **Phase 1 (MVP — Live & Extending)** | • Guest-First Entry & 3-Way Unlock (`Watch Ad` / `Share` / `Daily Pass`)<br>• Website-Only `/ads` (`₹99–₹999` Packs + Razorpay + Geo/Demographics Analytics)<br>• **Next:** Reels Tab (`FlashList` + 3-slot `expo-video` pool, `GET /api/public/reels`) + 3s dwell Share verification | • `npm --prefix apps/api test` 100% green<br>• `tsc --noEmit` green across Web, Admin, Mobile<br>• Mobile `ReelsScreen` 60fps swipe & guest-to-auth action resume verified |
| **Phase 2 (IAP, Geofencing & Viewer Rewards)** | • Apple/Google IAP (`RevenueCat`) + `REVOKED_REFUND` clawbacks<br>• `UserPass` (`₹29` 24h Weekend / `₹149` Monthly VIP) + 02:00 UTC Pro-Rata Watch-Time Pool (60% Creator / 10% Reserve / 30% Platform)<br>• Reels Viewer Points (`ViewerPointsWallet`, Reserve Damper, `T_u` shadow-throttle)<br>• H3 Polygon Geofencing + Redis Streams/BullMQ event coalescing | • Webhook idempotency, refund clawback, & `CreatorLedger` reconciliation tests pass<br>• Red-team bot-pod simulation mints `0` Reserve Pool drain<br>• Canary rollout `<60s` kill-switch + A/B `experiments.reelsRewards` active |
