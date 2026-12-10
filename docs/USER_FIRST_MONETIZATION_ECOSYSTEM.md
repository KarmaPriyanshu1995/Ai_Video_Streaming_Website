# StoryLoom User-First Content Monetization & Viral Growth Ecosystem

> **Core Philosophy:** **Zero-Friction & Win-Win Monetization.** Never force aggressive paywalls. Users choose how they pay—**Attention** (15–30s Rewarded Ad), **Organic Marketing** (verified Share-to-Unlock), or **Flexible Micro-Payments** (₹10–₹50 Coins / 24h Weekend Pass / Monthly VIP)—while Creators and StoryLoom share revenue transparently across every channel.  
> **Companion Doc:** Integrates with [ADTECH_MONETIZATION_ARCHITECTURE.md](file:///Users/mac-59/Desktop/ReactNative/AI/docs/ADTECH_MONETIZATION_ARCHITECTURE.md) (Direct-Sold Geo Ads + AdMob Fallback).

---

## 1. Product Strategy & R&D Insights

### 1.1 Consumer Freemium R&D Benchmarks
- **Pocket FM & Kuku FM:** Never block Episode 1; hook viewers with 1–2 free pilot episodes, then offer *Wait (Timer)*, *Watch Ad*, or *Micro-Coin* unlocks so users never hit a dead-end wall.
- **Webtoon:** Pairs *Daily Pass* (free) with *Fast Pass* (micro-coins) for impatient bingers—preserving DAU while monetizing top 5–10% high-intent fans.
- **Duolingo:** Turns referrals into instant utility (free Super/Streak Freeze when a friend *actually joins/opens*), driving viral K-factor without paid UA spend.
- **YouTube Premium / Spotify:** Solves multi-creator subscription accounting via a **Pro-Rata Watch-Time Pool** so creators earn fairly from Pass subscribers based on actual engagement.

---

### 1.2 Numerical Earnings Simulation (10,000 Ad Users + 2,000 Referral Users + 500 Pass Buyers)

Assume an Indian/Global blended monthly cohort on StoryLoom (`₹` primary illustration; 1 USD ≈ ₹84):

#### Channel A: 10,000 Free Ad-Supported Users (Phase 1)
- Average **3 rewarded-video episode unlocks/user/month** = **30,000 completed Rewarded Views** + **60,000 inline Banner impressions**.
- Blended CPV (Direct-Sold Geo Ads @ ₹0.45 + AdMob Fallback @ ₹0.18, 50/50 mix) = **₹0.315/completed view** → `30,000 × ₹0.315 = ₹9,450`.
- Banner CPM (₹45 blended) → `60 × ₹45 = ₹2,700`.
- **Gross Ad Revenue:** `₹12,150`.
- **Unified Ad Split (60% Creator / 40% Platform):**
  - **Creators Earn:** **₹7,290**
  - **Platform Net:** **₹4,860** *(with 10% of Platform Net = `₹486` earmarked to the **Viral Growth Pool** below, leaving `₹4,374` net).*

#### Channel B: 2,000 Viral "Share-to-Unlock" Users (Phase 1)
- 2,000 users unlock 1 locked episode each by sharing a verified deep-link that brings **2,000 new unique guest/app opens** (`>= 1` friend click + Ep 1 preview).
- Of those 2,000 referred friends, **35% (700)** watch Episode 1 and unlock Episode 2 via a Rewarded Ad (`700 × ₹0.315 = ₹220.50` immediate ad revenue) + StoryLoom acquires 2,000 new users at **₹0 CAC** (saving `2,000 × ₹15 = ₹30,000` in paid Meta/Google UA).
- **Creator Growth Pool Compensation:** Creators receive **₹0.25 per verified viral unlock** (`2,000 × ₹0.25 = ₹500`) funded from the Platform's Growth Pool + future ad/coin conversions from the referred user.
  - **Creators Earn:** **₹500** (Growth Pool) + **₹132.30** (60% of downstream Ep 2 ads) = **₹632.30**
  - **Platform Net:** **₹88.20** (downstream ad share) + **₹30,000 saved CAC**.

#### Channel C: 500 Day / Month Pass & Coin Buyers (Phase 2)
Assume **350 buyers** purchase a **24h Weekend Pass (₹29)** and **150 buyers** purchase a **Monthly VIP Pass (₹149)** (blended Web Razorpay 2% fee & Mobile IAP 15% small-business fee → ~10% avg store/gateway fee):
- **Gross Pass Sales:** `(350 × ₹29) + (150 × ₹149) = ₹10,150 + ₹22,350 = ₹32,500`.
- **Less Store/Gateway Fees (~10%):** `-₹3,250` → **Net Distributable Revenue = ₹29,250**.
- **Pro-Rata Pass Pool Split (65% Creator Pool / 35% Platform):**
  - **Creator Watch-Time Pool:** `₹29,250 × 0.65 = ₹19,012.50` (distributed pro-rata by each creator's verified subscriber watch-minutes + completions).
  - **Platform Net:** `₹29,250 × 0.35 = ₹10,237.50`.

#### Combined Cohort Summary
| Channel | Volume | Gross Revenue | Creator Earnings | Platform Net (After Fees & Growth Pool) |
| :--- | :--- | :--- | :--- | :--- |
| **Ad-Supported** | 10,000 users | ₹12,150 | **₹7,290.00** (60%) | **₹4,374.00** |
| **Viral Share-to-Unlock** | 2,000 unlocks | ₹220.50 *(+₹30K CAC saved)* | **₹632.30** *(Growth Pool + 60%)* | **₹88.20** *(+₹30K CAC saved)* |
| **Binge & VIP Passes** | 500 buyers | ₹32,500 | **₹19,012.50** (65% net) | **₹10,237.50** |
| **TOTAL** | **12,500 Users** | **₹44,870.50** | **₹26,934.80** | **₹14,699.70** |

---

## 2. Database Schema & Episode Unlock State Machine

### 2.1 Episode Access & Unlock State Machine

```mermaid
stateDiagram-v2
    [*] --> LOCKED: Episode accessType != 'free'
    LOCKED --> UNLOCKED_VIA_AD: Rewarded Ad >=95% (HMAC/ECDSA verified)
    LOCKED --> UNLOCKED_VIA_SHARE: Friend opens deep-link & views Ep 1 (<=2/day)
    LOCKED --> UNLOCKED_VIA_COIN: Atomic Coin debit from UserWallet
    LOCKED --> PASS_ACTIVE: Active 24h Weekend / Monthly VIP / Creator Super-Pass
    UNLOCKED_VIA_COIN --> REVOKED_REFUND: Chargeback / Store Refund Webhook
    PASS_ACTIVE --> LOCKED: Pass expiresAt < now
```

### 2.2 Core Mongoose Schemas (Extending [UnlockRecord.js](file:///Users/mac-59/Desktop/ReactNative/AI/apps/api/src/models/UnlockRecord.js))

1. **`UnlockRecord` (Updated):**
   - `method`: `'ad_reward' | 'share_referral' | 'paid_coin' | 'binge_pass' | 'daily_pass' | 'timer'`
   - `adProvider`: `'direct_ad' | 'adsense' | 'admob' | 'mvp_demo' | 'none'`
   - `status`: `'active' | 'revoked_refund'`
   - `sourceRefId`: `ObjectId` (points to `AdImpression`, `ReferralAttribution`, `IAPTransaction`, or `UserPass`)

2. **`UserWallet`:**
   - `userId` (unique ref `User`), `coinBalance` (`Number`, `>= 0`), `lifetimePurchasedCoins`, `lifetimeSpentCoins`

3. **`UserPass` (24h Weekend / Weekly / Monthly VIP / Creator Super-Pass):**
   - `userId` (indexed), `passType`: `'weekend_24h' | 'weekly_vip' | 'monthly_vip' | 'creator_super'`
   - `creatorId` (`ObjectId`, nullable — set only for `creator_super`)
   - `status`: `'active' | 'expired' | 'refunded'`, `startsAt`, `expiresAt`, `iapTransactionId`

4. **`ReferralAttribution`:**
   - `shareToken` (`String`, unique), `sharerUserId` (ref `User`), `episodeId`, `seriesId`
   - `status`: `'pending' | 'verified' | 'expired' | 'rejected_fraud'`
   - `redeemedByAnonId` (`String`), `redeemedByIpHash` (`String`), `redeemedByDeviceHash` (`String`)
   - `creatorBonusMinor` (`Number`), `verifiedAt`

5. **`IAPTransaction`:**
   - `userId`, `provider`: `'razorpay' | 'stripe' | 'apple_iap' | 'google_play'`
   - `providerTxId` (`String`, unique), `productType`: `'coin_pack' | 'weekend_24h' | 'monthly_vip' | 'creator_super' | 'tip'`
   - `grossMinor`, `feeMinor`, `netMinor`, `coinsGranted`, `status`: `'pending' | 'settled' | 'refunded'`

6. **`CreatorLedger` (Double-Entry with Hold Window):**
   - `entryGroupId` (`String`), `creatorId` (indexed), `sourceChannel`: `'ad_direct' | 'ad_fallback' | 'growth_pool' | 'coin_unlock' | 'pass_pool' | 'tip'`
   - `direction`: `'credit' | 'debit'`, `amountMinor` (`Number`), `status`: `'pending' | 'cleared' | 'escrow' | 'paid'`
   - `availableAt` (`Date`, e.g., `now + 7 days` for ads/IAP chargeback buffer), `idempotencyKey` (`String`, unique)

7. **`AdImpression`:**
   - `serveTokenId` (`String`, unique), `campaignId` (nullable for AdMob), `creatorId`, `episodeId`, `eventType`: `'impression' | 'click' | 'reward_complete'`, `revenueMinor`, `creatorShareMinor`, `platformShareMinor`, `isValidTraffic`

---

## 3. Backend API & Attribution Flow

### 3.1 Deep-Link "Share-to-Unlock" Verification & Anti-Abuse

**Flow:**
1. Viewer taps **Share with 1 Friend (Free)** → `POST /api/referrals/create-share` generates `shareToken` (TTL 24h) and returns `https://storyloom.in/s/<slug>?ep=1&share=<shareToken>`.
2. Friend opens the link (Web or Mobile Universal Link `storyloom://`) → client fires `POST /api/referrals/verify-click` with `{ shareToken, deviceFingerprint }`.
3. Backend validates anti-abuse rules before unlocking `episodeId` for `sharerUserId`:
   - `ipHash !== sharerIpHash` and `deviceHash !== sharerDeviceHash` (blocks self-clicking on same phone/Wi-Fi).
   - `sharerUserId` has `< 2` `share_referral` unlocks in the last 24 hours (daily cap protects creator revenue).
   - `redeemedByDeviceHash` has not already redeemed a referral in the last 7 days.
4. On pass: creates `UnlockRecord` (`method: 'share_referral'`), credits `CreatorLedger` (`growth_pool`, `25` paise) inside a transaction, and notifies the sharer's UI via poll/push.

### 3.2 IAP Webhook & Refund Clawback Pseudocode

```javascript
// POST /api/payments/webhook/:provider (razorpay | stripe | revenuecat)
async function handlePaymentWebhook(req, res) {
  verifyProviderSignature(req); // HMAC-SHA256 using rawBody
  const { eventType, providerTxId, userId, productType, grossMinor, feeMinor } = parseEvent(req.body);

  // Idempotency guard
  const existing = await IAPTransaction.findOne({ providerTxId });
  if (existing && eventType === 'payment.succeeded') return res.json({ ok: true, duplicate: true });

  await mongoose.connection.transaction(async (session) => {
    if (eventType === 'payment.succeeded') {
      const netMinor = grossMinor - feeMinor;
      const tx = await IAPTransaction.create([{ userId, providerTxId, productType, grossMinor, feeMinor, netMinor, status: 'settled' }], { session });

      if (productType === 'coin_pack') {
        await UserWallet.updateOne({ userId }, { $inc: { coinBalance: coinsFor(productType) } }, { upsert: true, session });
      } else {
        await UserPass.create([{ userId, passType: productType, status: 'active', startsAt: new Date(), expiresAt: expiryFor(productType), iapTransactionId: tx[0]._id }], { session });
      }
    } else if (eventType === 'payment.refunded' && existing) {
      await IAPTransaction.updateOne({ _id: existing._id }, { status: 'refunded' }, { session });
      await UserPass.updateMany({ iapTransactionId: existing._id }, { status: 'refunded' }, { session });
      await UnlockRecord.updateMany({ sourceRefId: existing._id }, { status: 'revoked_refund' }, { session });
    }
  });
  return res.json({ ok: true });
}
```

### 3.3 Daily Pro-Rata Watch-Time Pass Pool Settlement

```javascript
// Daily Cron (02:00 UTC) — distributes 65% of Net Pass Revenue by Weighted Engagement
async function settleDailyPassPool(dayKey) {
  const activePasses = await UserPass.find({ status: 'active', expiresAt: { $gte: startOfDay(dayKey) } }).lean();
  for (const pass of activePasses) {
    const dailyNetMinor = getDailyAmortizedNetMinor(pass); // e.g., Monthly ₹149 net / 30 days
    const creatorPoolMinor = Math.floor(dailyNetMinor * 0.65);

    // Aggregate this subscriber's verified watch seconds & completions for dayKey
    const watchStats = await AnalyticsEvent.aggregate([
      { $match: { userId: pass.userId, dayKey, eventType: { $in: ['watch_heartbeat', 'episode_complete'] } } },
      { $group: { _id: '$creatorId', weightedScore: { $sum: { $cond: [{ $eq: ['$eventType', 'episode_complete'] }, 30, 1] } } } },
    ]);

    const totalScore = watchStats.reduce((sum, s) => sum + s.weightedScore, 0);
    if (totalScore === 0) continue; // Unused day stays with platform or rolls into general pool

    for (const stat of watchStats) {
      const shareMinor = Math.floor((stat.weightedScore / totalScore) * creatorPoolMinor);
      if (shareMinor > 0) {
        await creditCreatorLedger({
          creatorId: stat._id,
          sourceChannel: 'pass_pool',
          amountMinor: shareMinor,
          idempotencyKey: `passpool:${dayKey}:${pass._id}:${stat._id}`,
        });
      }
    }
  }
}
```

---

## 4. UI/UX User Flows (Warm Editorial Daylight)

### 4.1 The "3-Way Unlock Bottom Sheet" (Zero User Frustration)
Triggered whenever a viewer taps a locked episode (`Ep 2+`) on Mobile (`RewardedAdSheet.tsx`) or Web (`RewardedAdModal.tsx`):
- **Header:** `Unlock Episode 2: Twelve Chimes at Noon` + subtle subtitle *"Choose how you'd like to continue"* (never a hard paywall).
- **3 Equal-Weight Action Cards (Warm Paper `#FAF7F2`, 1px `#E6DFD3` border):**
  1. **Watch 1 Short Ad (Free):** `[▶ Watch 15s Ad]` — *"Supports Mehta AI Studios directly • Unlocks immediately"*.
  2. **Share with 1 Friend (Free):** `[↗ Share via WhatsApp / Link]` — *"Unlocks when 1 friend opens Ep 1 free • 2 left today"*.
  3. **Go Ad-Free (Coins / Binge Pass):** `[✦ 10 Coins or 24h Pass ₹29]` — *"Instant unlock, zero ads across all series"*.

### 4.2 Coin & Binge Pass Store (`/wallet` / Account Sheet)
- **Top Balance Pill:** Current Coin Balance + Active Pass countdown badge (`Weekend Pass • 18h left`).
- **Micro-Coin Packs:** `₹10 (20 Coins)`, `₹29 (65 Coins — Most Popular)`, `₹50 (120 Coins)`.
- **Binge Passes:**
  - **24-Hour Weekend Pass (`₹29`):** Unlimited ad-free streaming for 24h.
  - **Monthly VIP Pass (`₹149`):** Ad-free + 24h early episode access + offline downloads.
  - **Creator Super-Pass / Tip (`₹49`):** Support a favorite AI studio directly.

### 4.3 Creator Revenue Dashboard (`/creator` & `CreatorScreen.tsx`)
- **Unified Wallet Header:** `Pending (7-day hold)` | `Cleared Available` | `In Escrow` + **Request Payout** button.
- **Channel Breakdown Cards:**
  1. *Ad Revenue (60% Direct + Fallback)*
  2. *Viral Share Growth Pool (₹0.25/verified share)*
  3. *Direct Coin Unlocks & Tips (65%)*
  4. *Pro-Rata Pass Pool (Watch-Time Weighted)*
