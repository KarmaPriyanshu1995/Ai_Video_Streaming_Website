# StoryLoom In-App Advertising & Creator Monetization Ecosystem (AdTech Architecture)

> **Role:** Senior Software Architect, AdTech Product Designer & Lead Full-Stack Engineer  
> **Objective:** Eliminate 100% dependence on Google AdMob/AdSense by building a **Direct-Sold Self-Serve Ad Manager**, **Hyper-Local Geofencing Engine**, and **Fraud-Resistant Creator Revenue-Sharing Ledger**—with Google AdMob/AdSense retained as a programmatic waterfall fallback.  
> **Design System:** Warm Editorial Daylight (`#FAF7F2` canvas, `#FFFFFF` cards, `#C84B31` terracotta CTA, `#1D4E5F` petrol accents) across Web, Mobile, and Admin.

---

## Engineering Phase 1: R&D Architecture & Monetization Strategy

### 1.1 Industry R&D Benchmarks Synthesized
- **Meta & TikTok Ads Manager Hierarchy:** Separate **Campaign** (Objective + Lifetime/Daily Budget) → **AdSet** (Targeting: Macro Geo, Geofences, Schedule, Bid Strategy) → **AdCreative** (Media, Aspect Ratio, CTA, Moderation Status). This lets an advertiser test 3 creatives under 1 geofenced budget without duplicating billing rules.
- **Unified eCPM Auction Normalization (Programmatic DSP Standard):** Businesses bid in different models (`CPM`, `CPC`, `CPV`, `CPA`). To run a fair real-time auction, every candidate ad is normalized into **Effective CPM (eCPM)** using predicted click-through (`pCTR`), view-through (`pVTR`), or conversion (`pCVR`) rates.
- **Privacy & Battery-Safe Geofencing (H3 + Coarse Grid):** Instead of polling high-accuracy GPS in the background (which drains battery and triggers iOS/Android App Store rejections), mobile clients resolve coarse **Uber H3 hexagonal cell IDs** (resolution 7 ≈ `5.16 km²`, resolution 9 ≈ `0.1 km²`) on-demand when requesting an ad or on significant location change.

---

### 1.2 Multi-Metric Creator Payout Algorithm

Rather than paying creators on raw views (which rewards clickbait and bot refreshes), StoryLoom computes each creator's payout using **Verified Ad Events** weighted by an **Engagement Quality Multiplier ($Q_e$)**:

$$\text{GrossAdRevenue} = \left(\frac{\text{ValidImpressions}}{1000} \times \text{CPM}\right) + (\text{VerifiedClicks} \times \text{CPC}) + (\text{CompletedRewardedViews} \times \text{CPV}) + \text{ThirdPartyNetRevenue}$$

$$\text{EngagementQuality } (Q_e) = \text{clamp}\left(0.70 + 0.30 \times \text{CompletionRate} + 0.20 \times \text{WatchTimeRatio},\ 0.70,\ 1.25\right)$$

Where:
- $\text{CompletionRate} = \frac{\text{EpisodeCompletions}}{\text{EpisodeStarts}} \in [0, 1]$
- $\text{WatchTimeRatio} = \frac{\text{AvgWatchDuration}}{\text{EpisodeDuration}} \in [0, 1]$
- $Q_e$ is capped between **0.70×** (high-bounce clickbait) and **1.25×** (high-retention serialized storytelling), funded from the platform's bonus pool on direct-sold campaigns (never exceeding 85% total payout).

$$\text{CreatorPayout} = \text{GrossAdRevenue} \times \text{TierSplit} \times Q_e^{\text{direct}}$$
$$\text{PlatformNet} = \text{GrossAdRevenue} - \text{CreatorPayout}$$

#### Dynamic Revenue Split Tiers (`TierSplit`)
| Creator / Campaign Tier | Direct-Sold Campaigns | Fallback AdMob / AdSense | Unlock Requirement |
| :--- | :--- | :--- | :--- |
| **Standard Creator** | **55%** Creator / **45%** Platform | **50%** Creator / **50%** Platform | Approved Creator Profile |
| **Rising / Verified Studio** | **65%** Creator / **35%** Platform | **55%** Creator / **45%** Platform | ≥10K monthly valid views & <1% fraud |
| **Founding Studio / Exclusive** | **75%** Creator / **25%** Platform *(85% promo for 6 mo)* | **60%** Creator / **40%** Platform | First 30–50 Studios or StoryLoom Exclusive |

#### Concrete Numerical Worked Examples
1. **Example A — Direct-Sold Local Cafe Rewarded Video (Jaipur Geofence, Verified Studio 65/35):**
   - Episode 2 of *Jaipur Clockwork* (`3:00` duration) generates **1,000 completed Rewarded Video views** from a direct-sold Jaipur cafe campaign at **₹450 CPV/1000** (`₹0.45` per completed view) + **40 verified clicks** at **₹4.00 CPC**.
   - $\text{GrossAdRevenue} = (1000 \times 0.45) + (40 \times 4.00) = ₹450 + ₹160 = ₹610.00$.
   - Episode engagement: `CompletionRate = 0.82`, `WatchTimeRatio = 0.88`:
     $$Q_e = \text{clamp}(0.70 + 0.30(0.82) + 0.20(0.88),\ 0.70,\ 1.25) = \text{clamp}(1.122,\ 0.70,\ 1.25) = 1.122$$
   - $\text{CreatorPayout} = ₹610.00 \times 0.65 \times 1.122 = ₹444.87$ (effective **72.9%** share due to high retention!).
   - $\text{PlatformNet} = ₹610.00 - ₹444.87 = ₹165.13$.

2. **Example B — Fallback AdMob Banner + Low-Retention Clickbait (Standard Creator 50/50):**
   - **5,000 valid banner impressions** via AdMob fallback at **₹40 CPM** (`$0.48` eCPM) → $\text{GrossAdRevenue} = \frac{5000}{1000} \times ₹40 = ₹200.00$.
   - Fallback network revenue uses flat `TierSplit` (`50%`) without direct-sold $Q_e$ bonus:
   - $\text{CreatorPayout} = ₹200.00 \times 0.50 = ₹100.00$; $\text{PlatformNet} = ₹100.00$.

---

### 1.3 Ad Frequency Capping & Retention Guardrails
To ensure ads never kill binge-watching:
- **Episode 1 Pilot Protection:** **Zero pre-roll or mid-roll ads** on Episode 1 (preserves frictionless Guest Mode conversion). Only 1 subtle inline banner below the player.
- **Rewarded Video Cap:** Maximum **1 Rewarded Ad per episode unlock** (never force a second ad if the first completed).
- **Pre-Roll / In-Feed Video Cap:** Maximum **1 pre-roll every 2 episodes** (or 15-minute cooldown), skippable after **5 seconds**.
- **Advertiser Fatigue Cap:** Maximum **3 impressions per user per 24 hours** from the same `campaignId`, and minimum **30-minute cooldown** per advertiser.

### 1.4 Anti-Fraud & Ledger Rules
- **Invalid Traffic (IVT) Filtering:**
  - **Self-View/Click Exclusion:** Reject billable events if `viewerUserId === creatorId` or `viewerUserId === advertiserUserId`.
  - **Viewability & Dwell Thresholds:** Banner impressions require `>=1000ms` in viewport (`>=50%` visible); Rewarded Video requires `>=95%` playback completion verified by a short-lived signed `serveToken` (HMAC-SHA256, 10-min TTL).
  - **Velocity & Bot Guards:** Redis sliding-window caps (`max 1 click per user+creative per 10m`, `max 10 ad events/min/IP`), ASN/datacenter IP flagging, and replay protection via unique `serveTokenId`.
- **Auditable Settlement States:**
  - Every billable event creates a **Pending** ledger credit (`availableAfter = now + 7 days` hold window for fraud/chargeback audit).
  - Daily settlement cron sweeps cleared entries into `Wallet.clearedBalanceMinor` (integer paise/cents).
  - Payout withdrawals move funds `clearedBalanceMinor → escrowBalanceMinor` atomically, deducting **TDS (Sec. 194J/194O)** and platform/gateway fees before bank/UPI settlement.

---

## Engineering Phase 2: System Architecture & Database Schema

### 2.1 High-Level System Architecture

```mermaid
flowchart LR
    Client["Web (Next.js) / Mobile (Expo)"] -->|"1. POST /api/ads/serve (placement, geo/H3, seriesId)"| AdEngine["StoryLoom Ad Decision Engine"]
    AdEngine -->|"2. Check active budgets & freq caps"| Redis["Redis (Budgets, Freq Caps, pCTR Cache)"]
    AdEngine -->|"3. Spatial & target query"| Mongo["MongoDB (2dsphere + H3 Indexes)"]
    AdEngine -->|"4a. Direct Winner + Signed serveToken"| Client
    AdEngine -->|"4b. No Match / Below Floor -> Fallback"| AdMob["Google AdMob / AdSense (AdConfig)"]
    Client -->|"5. POST /api/ads/track (HMAC serveToken)"| Collector["IVT Filter & Event Collector"]
    Collector -->|"6. Atomic Debit Advertiser / Credit Creator (Pending)"| Ledger["Double-Entry Ledger (MongoDB ACID)"]
    Portal["Business Ad Manager (/ads)"] -->|"Campaigns, GeoJSON, Prepaid Top-up"| API["Express API + Razorpay/Stripe"]
```

### 2.2 Core Mongoose Data Models (Integer Minor Units: Paise / Cents)

1. **`AdvertiserAccount`**
   - `ownerUserId` (ObjectId → `User`, unique)
   - `businessName`, `gstin` (optional), `websiteUrl`, `billingCountry`
   - `walletBalanceMinor` (`Number`, `>= 0`), `reservedBudgetMinor` (`Number`, `>= 0`)
   - `kycStatus`: `'pending' | 'verified' | 'suspended'`

2. **`AdCampaign`**
   - `advertiserId` (ObjectId → `AdvertiserAccount`, indexed)
   - `name`, `objective`: `'awareness_cpm' | 'traffic_cpc' | 'rewarded_cpv' | 'install_cpa'`
   - `budgetType`: `'daily' | 'lifetime'`, `budgetAmountMinor`, `spentMinor`, `bidCapMinor`
   - `bidStrategy`: `'auto_ecpm' | 'manual_cap'`
   - `status`: `'draft' | 'pending_review' | 'active' | 'paused' | 'exhausted' | 'rejected'`
   - `startAt`, `endAt`, `moderationNotes`

3. **`AdSet` (Targeting & Placements)**
   - `campaignId` (ObjectId → `AdCampaign`, indexed)
   - `placements`: `['banner_home' | 'banner_watch' | 'infeed_video' | 'preroll_video' | 'rewarded_unlock']`
   - `macroGeo`: `{ countries: [String], states: [String], cities: [String], postalCodes: [String] }`
   - `geofenceIds`: `[ObjectId → AdGeofence]`
   - `h3IndexSet`: `[String]` *(precomputed H3 res-7/res-9 cells covering all linked geofences — indexed!)*
   - `genreTargets`: `[String]`, `dailyFreqCap`: `Number` (default `3`)

4. **`AdGeofence` (Spatial Boundaries)**
   - `advertiserId` (ObjectId), `name`, `fenceType`: `'radius' | 'polygon'`
   - `center`: `{ type: 'Point', coordinates: [lng, lat] }` (`2dsphere` index)
   - `radiusMeters`: `Number` (500–10000m for radius fences)
   - `geometry`: `{ type: 'Polygon', coordinates: [[[lng, lat]]] }` (`2dsphere` index for custom GeoJSON polygons)
   - `h3Cells`: `[String]` (indexed)
   - `attributionWindowHours`: `Number` (e.g., `72` for foot-traffic visit attribution)

5. **`AdCreative`**
   - `adSetId` (ObjectId → `AdSet`, indexed), `advertiserId`
   - `format`: `'banner' | 'video_infeed' | 'video_rewarded'`
   - `aspectRatio`: `'16:9' | '9:16' | '320x50' | '300x250'`
   - `mediaUrl`, `posterUrl`, `durationSec`, `headline`, `ctaText`, `destinationUrl`
   - `moderationStatus`: `'pending' | 'approved' | 'rejected'`

6. **`AdEvent` (Immutable Telemetry & Attribution)**
   - `serveTokenId` (`String`, unique index — prevents replay)
   - `campaignId`, `adSetId`, `creativeId`, `advertiserId`
   - `creatorId`, `seriesId`, `episodeId`, `viewerUserId` (nullable for guests), `anonSessionId`
   - `eventType`: `'impression' | 'click' | 'video_complete' | 'conversion_visit'`
   - `clearingPriceMinor`, `creatorShareMinor`, `platformShareMinor`, `qualityMultiplier`
   - `isValidTraffic`: `Boolean`, `fraudReason`: `String`, `matchedH3Cell`: `String`
   - `createdAt` (90-day TTL on raw metadata after daily rollup)

7. **`CreatorWallet` & `LedgerTransaction` (Double-Entry Accounting)**
   - `CreatorWallet`: `userId` (unique), `pendingMinor`, `clearedMinor`, `escrowMinor`, `lifetimeEarnedMinor`
   - `LedgerTransaction`: `entryGroupId` (UUID), `accountType` (`'advertiser' | 'creator' | 'platform' | 'escrow' | 'tax_tds'`), `ownerId`, `direction` (`'debit' | 'credit'`), `amountMinor` (`> 0`), `status` (`'pending' | 'cleared'`), `availableAt`, `idempotencyKey` (unique)

---

## Engineering Phase 3: Real-Time Ad Serving & Auction Logic

### 3.1 Real-Time Ad Decision & Fallback Pseudocode (`selectWinningAd`)

```javascript
// POST /api/ads/serve
async function selectWinningAd(reqCtx) {
  const {
    placement,       // 'banner_watch' | 'rewarded_unlock' | 'preroll_video'
    userId,          // null if guest
    anonSessionId,
    ipHash,
    lat, lng,        // optional coarse coordinates
    h3Cell,          // client-computed H3 res-7/res-9 cell (privacy-preserving)
    macroGeo,        // { country, state, city, postalCode } from GeoIP/profile
    seriesId,
    creatorId,
    genre,
  } = reqCtx;

  const userKey = userId || anonSessionId;

  // 1. Frequency-cap & retention guardrail check (Redis)
  if (await redis.get(`cap:cooldown:${userKey}:${placement}`)) {
    return fallbackToAdMobOrNone(placement);
  }

  // 2. Spatial + Macro Geo Candidate Query
  const geoQuery = buildGeoFilter({ lat, lng, h3Cell, macroGeo });
  const candidateAdSets = await AdSet.find({
    placements: placement,
    $or: [
      { h3IndexSet: h3Cell }, // Fast H3 index match
      ...geoQuery,           // Macro city/state/postal or 2dsphere $geoIntersects
    ],
    $or: [{ genreTargets: { $size: 0 } }, { genreTargets: genre }],
  })
    .populate({
      path: 'campaignId',
      match: { status: 'active', startAt: { $lte: now }, endAt: { $gte: now } },
    })
    .lean();

  // 3. Filter by Redis Real-Time Budget, Advertiser Balance & Per-Campaign Freq Cap
  const eligible = [];
  for (const adSet of candidateAdSets) {
    const campaign = adSet.campaignId;
    if (!campaign) continue;

    // Anti-self-dealing guard
    if (String(campaign.advertiserId) === String(creatorId)) continue;

    const spentToday = Number((await redis.get(`spend:daily:${campaign._id}`)) || 0);
    if (campaign.budgetType === 'daily' && spentToday >= campaign.budgetAmountMinor) continue;
    if (campaign.spentMinor >= campaign.budgetAmountMinor) continue;

    const userImps = Number((await redis.get(`freq:${userKey}:${campaign._id}`)) || 0);
    if (userImps >= adSet.dailyFreqCap) continue;

    const creative = await AdCreative.findOne({
      adSetId: adSet._id,
      moderationStatus: 'approved',
    }).lean();
    if (!creative) continue;

    // 4. Normalize Bid into Effective CPM (eCPM in minor units)
    const stats = await getCachedCreativeRates(creative._id); // { pCTR: 0.018, pVTR: 0.72, pCVR: 0.03 }
    let eCPM = 0;
    if (campaign.objective === 'awareness_cpm') eCPM = campaign.bidCapMinor;
    else if (campaign.objective === 'traffic_cpc') eCPM = campaign.bidCapMinor * stats.pCTR * 1000;
    else if (campaign.objective === 'rewarded_cpv') eCPM = campaign.bidCapMinor * stats.pVTR * 1000;
    else if (campaign.objective === 'install_cpa') eCPM = campaign.bidCapMinor * stats.pCVR * 1000;

    eligible.push({ campaign, adSet, creative, eCPM });
  }

  // 5. Compare Top Direct Bid against Google AdMob/AdSense Floor Price
  const NETWORK_FLOOR_ECPM_MINOR = await getNetworkFloorEcpm(placement); // e.g., 4500 paise (₹45 CPM)
  eligible.sort((a, b) => b.eCPM - a.eCPM);
  const winner = eligible[0];

  if (!winner || winner.eCPM < NETWORK_FLOOR_ECPM_MINOR) {
    return {
      source: 'third_party_fallback',
      provider: reqCtx.platform === 'web' ? 'adsense' : 'admob',
      adConfig: await AdConfig.findOne({ key: 'global' }).lean(),
    };
  }

  // 6. Second-Price Clearing Discount (+1 minor unit above 2nd highest or floor)
  const runnerUpEcpm = Math.max(eligible[1]?.eCPM || 0, NETWORK_FLOOR_ECPM_MINOR);
  const clearingEcpm = Math.min(winner.eCPM, runnerUpEcpm + 100);

  // 7. Issue HMAC-Signed Serve Token (prevents forged impression/completion beacons)
  const serveToken = signServeToken({
    serveTokenId: crypto.randomUUID(),
    campaignId: winner.campaign._id,
    creativeId: winner.creative._id,
    creatorId,
    seriesId,
    clearingEcpm,
    exp: Date.now() + 10 * 60 * 1000,
  });

  return {
    source: 'direct_sold',
    creative: winner.creative,
    serveToken,
  };
}
```

### 3.2 Foot-Traffic & Geofence Attribution
- When a user clicks or completes a geofenced ad (`serveToken` carries `geofenceId`), store a 72-hour attribution token (`attr:{userId}:{advertiserId}`).
- On subsequent foreground app opens where the user's coarse H3 cell matches the advertiser's `AdGeofence.h3Cells` (with explicit location permission), emit a `conversion_visit` event—giving local merchants verifiable store-visit ROI without continuous background GPS tracking.

---

## Engineering Phase 4: UI/UX Wireframe & Component Breakdown

### 4.1 Business Ad Manager Portal (`apps/web/src/app/ads/*` + `apps/admin`)
1. **Advertiser Onboarding & Prepaid Wallet (`/ads/wallet`):**
   - Business profile + optional GSTIN + Razorpay/Stripe prepaid top-up (`₹1,000` / `₹5,000` / `₹25,000` chips) showing available vs. reserved campaign budget.
2. **4-Step Campaign Creation Wizard (`/ads/campaigns/new`):**
   - **Step 1 (Objective & Format):** Card selector for `Brand Awareness (CPM)`, `Website/Store Traffic (CPC)`, `Watch-to-Unlock Rewarded (CPV)`, or `App Install (CPA)` + Placement picker (`Banner`, `In-Feed Video`, `Rewarded Unlock`).
   - **Step 2 (Hyper-Local Geo & Audience):** Macro selector (`Country / State / City / PIN`) + **Interactive Mapbox/Leaflet Map** with *Drop Pin + Radius Slider (500m–10km)* and *Draw GeoJSON Polygon* tool, displaying live estimated local audience reach.
   - **Step 3 (Budget & Schedule):** Daily vs. Lifetime budget, Auto-eCPM vs. Manual Bid Cap input, Start/End dates, and real-time wallet sufficiency check.
   - **Step 4 (Creative Upload & Preview):** Drag-and-drop image/video uploader with automatic aspect-ratio/duration validation (`9:16`, `16:9`, `320×50`), Headline/CTA inputs, and side-by-side **Mobile & Web Warm Editorial Preview** before submitting to Admin Moderation.
3. **Campaign Analytics Dashboard (`/ads/dashboard`):**
   - KPI cards (`Impressions`, `Reach`, `CTR`, `Completion Rate`, `Total Spend`, `Foot-Traffic Visits`), date-range chart, and per-creative pause/resume toggle.
4. **Admin Ad Moderation Queue (`apps/admin`):**
   - Inline video/banner previewer, policy checklist, **Approve** or **Reject with Reason**, and IVT fraud anomaly monitor.

### 4.2 Creator Earnings & Attribution Dashboard (`apps/web/src/app/creator` & `CreatorScreen.tsx`)
1. **Revenue Breakdown Cards:**
   - **Pending Balance** (7-day IVT clearance countdown) vs. **Cleared Available Balance** vs. **In Escrow (Payout Requested)**.
2. **Earnings Source Split:**
   - Stacked bar/cards showing **Direct-Sold Campaigns** (e.g., 65–75% share + $Q_e$ bonus) vs. **AdMob/AdSense Fallback** earnings.
3. **Series Engagement Quality ($Q_e$) Meter:**
   - Visual gauge (`0.70×` to `1.25×` multiplier) showing how Episode Completion Rate and Watch Time Ratio are boosting their payout rate, with actionable tips.
4. **Payout & Tax Center:**
   - Threshold progress bar, KYC/PAN/UPI verification status, TDS deduction preview, and 1-click **Request Payout** button.
