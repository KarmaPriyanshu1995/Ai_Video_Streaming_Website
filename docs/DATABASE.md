# StoryLoom Database Schema

MongoDB via Mongoose. Dev/test uses `mongodb-memory-server` (auto-spun when `MONGODB_URI` is unset).  
Production: MongoDB Atlas (`MONGODB_URI` SRV string in env).

---

## User

Collection: `users`

| Field | Type | Notes |
|-------|------|-------|
| `name` | String | required, trimmed |
| `email` | String | required, unique, lowercase |
| `passwordHash` | String | `select: false` — never returned in queries |
| `role` | String | `viewer` · `creator` · `admin` |
| `isCreatorEnrolled` | Boolean | true once creator application is approved |
| `isAdvertiserEnrolled` | Boolean | — |
| `creatorStatus` | String | `none` · `pending` · `approved` · `rejected` |
| `creatorBio` | String | — |
| `creatorChannelName` | String | — |
| `primaryGenre` | String | default `"Drama"` |
| `preferredAiTools` | [String] | — |
| `creatorTermsAcceptedAt` | Date | — |
| `resetOtpCode` | String | null when no active reset |
| `resetOtpExpiresAt` | Date | — |
| `avatarUrl` | String | — |
| `dailyPassLastUsedAt` | Date | — |
| `coinBalance` | Number | Promo Coins, min 0 |
| `viewerPoints` | Number | Engagement points, min 0 |
| `dailyPointsEarned` | Number | resets daily |
| `dailyPointsDate` | String | YYYY-MM-DD |
| `activePassType` | String | pass product SKU or `"none"` |
| `activePassExpiresAt` | Date | — |
| `bookmarks` | [ObjectId → Series] | — |
| `continueWatching` | [Object] | `{seriesId, episodeId, seasonNumber, episodeNumber, updatedAt}` |
| `isActive` | Boolean | false = soft-deleted |
| `createdAt` / `updatedAt` | Date | timestamps |

---

## SignupRequest

Collection: `signuprequests`. A sign-up waiting for its email code; deleted an hour after it starts.

| Field | Type | Notes |
|-------|------|-------|
| `_id` | String | random, given to the person signing up |
| `email` | String | lowercase, indexed |
| `account` | Object | name, password hash and role for the account to be made |
| `codeHash` | String | hash of the 6-digit code |
| `codeExpiresAt` | Date | 10 minutes after sending |
| `attempts` | Number | 5 tries per code |
| `sentCount` / `lastSentAt` | Number / Date | at most 5 codes an hour per email, one a minute |
| `createdAt` | Date | TTL index, 1 hour |

---

## Series

Collection: `series`

| Field | Type | Notes |
|-------|------|-------|
| `title` | String | required |
| `slug` | String | required, unique, lowercase |
| `synopsis` | String | required |
| `genre` | String | enum: Drama · Sci-Fi · Mystery · Folklore · Comedy · Thriller · Romance · Documentary |
| `language` | String | default `"Hindi / English"` |
| `aiToolUsed` | String | — |
| `aiStack` | [String] | list of AI tools used |
| `aspectRatio` | String | `16:9` · `9:16` · `21:9` · `4:5` · `1:1` |
| `posterRatio` | String | same enum |
| `behindThePrompt` | String | creator's production notes |
| `coverUrl` | String | — |
| `tags` | [String] | text-search indexed |
| `creatorId` | ObjectId → User | required |
| `status` | String | `pending` · `approved` · `rejected` |
| `rejectionReason` | String | — |
| `totalViews` | Number | — |
| `featured` | Boolean | admin-promoted flag |
| `aiStudioJobId` | String | Phase-2 async job reference |
| `createdAt` / `updatedAt` | Date | timestamps |

**Indexes**: text index on `{title, synopsis, tags}`.

---

## Episode

Collection: `episodes`

| Field | Type | Notes |
|-------|------|-------|
| `seriesId` | ObjectId → Series | required, indexed |
| `seasonNumber` | Number | default 1 |
| `episodeNumber` | Number | required |
| `title` | String | required |
| `description` | String | — |
| `videoUrl` | String | required |
| `videoFilename` | String | — |
| `thumbnailUrl` | String | — |
| `durationSec` | Number | default 120 |
| `aspectRatio` | String | — |
| `videoWidth` / `videoHeight` | Number | — |
| `accessType` | String | `free` · `ad_locked` · `timer_locked` |
| `timerHours` | Number | hours after upload before timer unlock allowed, default 2 |
| `views` | Number | — |
| `adUnlocks` | Number | — |
| `status` | String | `pending` · `approved` · `rejected` |
| `createdAt` / `updatedAt` | Date | timestamps |

**Indexes**: unique compound `{seriesId, seasonNumber, episodeNumber}`.

---

## UnlockRecord

Collection: `unlockrecords`

One record per user+episode pair. Unique compound index enforces no double-unlock.

| Field | Type | Notes |
|-------|------|-------|
| `userId` | ObjectId → User | required |
| `seriesId` | ObjectId → Series | — |
| `episodeId` | ObjectId → Episode | required |
| `method` | String | `ad_reward` · `share_referral` · `daily_pass` · `timer` · `paid_coin` · `binge_pass` |
| `adProvider` | String | `direct_ad` · `adsense` · `admob` · `mvp_demo` · `none` |
| `status` | String | `active` · `revoked_refund` |
| `sourceRefId` | ObjectId | optional reference to the payment / scratch card that caused the unlock |
| `adRevenueEstimateUsd` | Number | — |
| `transactionId` | String | sparse unique index |
| `unlockedAt` | Date | — |

**Indexes**: unique `{userId, episodeId}`; sparse unique `{transactionId}`.

---

## PromptPack

Collection: `promptpacks`

| Field | Type | Notes |
|-------|------|-------|
| `seriesId` | ObjectId → Series | required |
| `episodeId` | ObjectId → Episode | optional (episode-level pack) |
| `creatorId` | ObjectId → User | — |
| `title` | String | max 120 chars |
| `aiTools` | [String] | tools used to create |
| `previewText` | String | max 300 chars, public teaser |
| `fullPromptText` | String | gated behind purchase |
| `negativePrompt` | String | — |
| `characterSeed` | String | — |
| `cameraSettings` | String | — |
| `audioCue` | String | — |
| `priceMinor` | Number | 0 (free) or 2900–99900 (paise) |
| `salesCount` | Number | — |
| `status` | String | `active` · `archived` |
| `createdAt` / `updatedAt` | Date | timestamps |

**Completeness scoring** (via `promptPackService.computeCompleteness`):

| Field | Points |
|-------|--------|
| fullPromptText ≥ 40 chars | 45 |
| negativePrompt ≥ 15 chars | 15 |
| characterSeed ≥ 3 chars | 15 |
| cameraSettings ≥ 5 chars | 15 |
| audioCue ≥ 3 chars | 10 |

Minimum score of **60** required to publish. `promoCoinsCost = max(10, round(priceMinor / 500))`.

---

## PromptPurchase

Collection: `promptpurchases`

| Field | Type | Notes |
|-------|------|-------|
| `buyerUserId` | ObjectId → User | — |
| `promptPackId` | ObjectId → PromptPack | — |
| `creatorId` | ObjectId → User | denormalized for ledger |
| `paymentMethod` | String | `free` · `promo_coins` · `razorpay` |
| `priceMinor` | Number | INR minor units paid (0 for coin/free unlocks) |
| `coinsSpent` | Number | — |
| `status` | String | `completed` · `refunded` |
| `firstAccessedAt` | Date | — |
| `createdAt` / `updatedAt` | Date | timestamps |

---

## Refund

Collection: `refunds`. Code: `apps/api/src/services/refunds.js`, where all limits are constants.

Money goes back only for a fault, and no admin takes part:

| Case | Who decides |
|------|-------------|
| Charged twice | Our own payment records; "charged twice" also asks Razorpay about unfinished orders |
| Prompt missing or junk | The same check that refuses junk prompts at upload |
| Prompt for a different video | The creator has 3 days: agrees or stays silent → refund. Disagrees → refund only if at least 3 buyers, and 20% of all buyers of that prompt, report it within 10 days of the claim |

Claims must start within 7 days of paying. The creator can't withdraw a sale with an open claim. A buyer gets at most 3 refunds in 90 days from creators staying silent.

`status`: `waiting_creator` · `contested` · `approved` (money being sent) · `refunded` · `declined` · `failed` (Razorpay could not pay it for 7 days or the bank returned it: refund it in the Razorpay dashboard).

`key` is unique, so one purchase or payment is never refunded twice. Razorpay must send the `payment.captured` and `refund.failed` webhook events.

---

## CreatorLedger

Collection: `creatorledgers`

Append-only revenue ledger. Idempotency key prevents duplicate entries.

| Field | Type | Notes |
|-------|------|-------|
| `entryGroupId` | String | groups debit+credit for one transaction |
| `creatorId` | ObjectId → User | — |
| `seriesId` | ObjectId → Series | nullable |
| `episodeId` | ObjectId → Episode | nullable |
| `sourceChannel` | String | `ad_direct` · `ad_fallback` · `growth_pool` · `coin_unlock` · `pass_pool` · `tip` · `prompt_sale` |
| `direction` | String | `credit` · `debit` |
| `amountMinor` | Number | integer paise/cents |
| `status` | String | `pending` · `cleared` · `escrow` · `paid` · `reversed` (sale refunded) |
| `availableAt` | Date | 7-day hold window |
| `idempotencyKey` | String | unique — format `<channel>:<purchaseId>` |
| `note` | String | human-readable description |

**Indexes**: `{creatorId, status, createdAt: -1}`.

---

## ReelItem

Collection: `reelitems`

| Field | Type | Notes |
|-------|------|-------|
| `creatorId` | ObjectId → User | — |
| `seriesId` | ObjectId → Series | optional |
| `episodeId` | ObjectId → Episode | optional |
| `title` | String | — |
| `videoUrl` | String | — |
| `thumbnailUrl` | String | — |
| `caption` | String | — |
| `tags` | [String] | — |
| `aspectRatio` | String | — |
| `views` | Number | — |
| `likes` | Number | — |
| `shares` | Number | — |
| `status` | String | `pending` · `approved` · `rejected` |

---

## ReelEngagement

Collection: `reelengagements`

| Field | Type | Notes |
|-------|------|-------|
| `reelId` | ObjectId → ReelItem | — |
| `userId` | ObjectId → User | — |
| `action` | String | `like` · `share` · `comment` |
| `commentText` | String | max 300 chars |
| `watchMs` | Number | minimum 10000 ms enforced at API layer |
| `createdAt` | Date | — |

---

## ScratchCard

Collection: `scratchcards`

| Field | Type | Notes |
|-------|------|-------|
| `userId` | ObjectId → User | — |
| `rewardType` | String | `coins` · `points` · `empty` |
| `rewardAmount` | Number | — |
| `status` | String | `unscratched` · `scratched` |
| `scratchedAt` | Date | — |

---

## PaymentOrder

Collection: `paymentorders`

| Field | Type | Notes |
|-------|------|-------|
| `userId` | ObjectId → User | — |
| `razorpayOrderId` | String | unique |
| `product` | String | `coins` · `binge_pass` · `prompt_pack` |
| `amountMinor` | Number | INR paise |
| `status` | String | `created` · `paid` · `failed` |
| `metadata` | Mixed | product-specific payload |

---

## ReferralAttribution

Collection: `referralattributions`

| Field | Type | Notes |
|-------|------|-------|
| `referrerId` | ObjectId → User | — |
| `refereeId` | ObjectId → User | — |
| `code` | String | — |
| `status` | String | `pending` · `rewarded` |
| `rewardedAt` | Date | — |

---

## AdCampaign / AdConfig / AdEvent / AdvertiserAccount

Supporting ad-manager collections. `AdConfig` holds a single `{key: "global"}` document with AdSense publisher ID and AdMob app ID. `AdCampaign` stores per-advertiser campaign budgets and creative URLs. `AdEvent` records impression/click events for billing.

---

## ContentReport

Collection: `contentreports`

User-submitted reports against series, episodes, or reels. Fields: `reportedBy`, `targetType`, `targetId`, `reason`, `status` (`open` · `resolved` · `dismissed`).

---

## PolicyDocument / SiteSettings / OfferCampaign / AnalyticsEvent

Configuration and analytics collections managed via the Admin panel.

---

## Indexing Summary

| Collection | Key Indexes |
|-----------|-------------|
| `users` | unique `email` |
| `series` | unique `slug`; text `{title, synopsis, tags}` |
| `episodes` | unique `{seriesId, seasonNumber, episodeNumber}` |
| `unlockrecords` | unique `{userId, episodeId}`; sparse unique `transactionId` |
| `creatorledgers` | unique `idempotencyKey`; `{creatorId, status, createdAt}` |
| `paymentorders` | unique `razorpayOrderId` |
