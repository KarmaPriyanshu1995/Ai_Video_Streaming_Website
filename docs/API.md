# StoryLoom API Reference

Base URL: `https://storyloom-api-production.up.railway.app` (production) · `http://localhost:5001` (local dev)

All routes are prefixed with `/api`. Authenticated routes require `Authorization: Bearer <jwt>` header.

---

## Authentication · `/api/auth`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/register` | — | Create account. Returns JWT + user object. |
| POST | `/login` | — | Email + password login. Returns JWT + user object. |
| GET | `/me` | ✓ | Get current user profile (sensitive fields stripped). |
| PUT | `/me` | ✓ | Update name, avatar, creatorBio, creatorChannelName. |
| DELETE | `/me` | ✓ | Soft-delete account (sets `isActive: false`). |
| GET | `/me/export` | ✓ | DPDP data export — returns safe user fields (no password hash, no OTP). |
| POST | `/forgot-password` | — | Send OTP to email. |
| POST | `/reset-password` | — | Verify OTP and set new password. |
| POST | `/creator/enroll` | ✓ viewer | Apply for creator status. |
| GET | `/me/unlocks` | ✓ | List episode unlock records for the current user. |

**Register body**
```json
{ "name": "Priya", "email": "priya@example.com", "password": "secret", "role": "viewer" }
```

**Login body**
```json
{ "email": "priya@example.com", "password": "secret" }
```

---

## Public Content · `/api/public`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/series` | — | Paginated series list (`?page=1&limit=20&genre=Drama&search=...`). |
| GET | `/series/:slug` | — | Series detail + episodes (access type per episode). |
| GET | `/episodes/:id` | — | Episode metadata. `videoUrl` only included if unlocked. |
| GET | `/health` | — | API health check. Returns `{ status: "ok" }`. |

---

## Series (Creator/Admin) · `/api/series`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/` | ✓ creator | Create a new series. |
| PUT | `/:id` | ✓ creator | Update series metadata. |
| DELETE | `/:id` | ✓ creator | Delete series (must own it). |
| POST | `/:id/cover` | ✓ creator | Upload cover image (multipart/form-data). |

---

## Episodes · `/api/episodes`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/` | ✓ creator | Add episode to a series. |
| PUT | `/:id` | ✓ creator | Update episode. |
| DELETE | `/:id` | ✓ creator | Delete episode. |
| POST | `/:id/upload` | ✓ creator | Upload video file (multipart/form-data, max 500 MB). |

---

## Episode Unlocks · `/api/unlocks`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/config` | — | AdSense / AdMob global ad configuration. |
| POST | `/:episodeId/unlock` | ✓ | Unlock an episode. |
| POST | `/admob-ssv` | — | AdMob Server-Side Verification callback (requires `ADMOB_SSV_ENABLED=true`). |

**Unlock body**
```json
{
  "method": "ad_reward",
  "adProvider": "admob",
  "transactionId": "optional-admob-txn-id"
}
```

Allowed `method` values: `ad_reward` · `daily_pass` · `timer` · `share_referral` · `paid_coin` · `binge_pass`

**Timer unlock** — if `episode.accessType === "timer_locked"`, the endpoint returns `200` once
`hoursElapsed ≥ episode.timerHours` from episode creation. Before that it returns `429` with `remainingHours`.

---

## Reels · `/api/reels`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/feed` | optional | Paginated reel feed (`?page=1&limit=10`). |
| GET | `/:id` | optional | Single reel detail. |
| POST | `/:id/view` | — | Record a view (rate-limited: 60 req / 30 min per IP per reel). |
| POST | `/:id/engage` | ✓ | Like, share, or comment on a reel. |
| POST | `/` | ✓ creator | Create a new reel. |
| PUT | `/:id` | ✓ creator | Update reel. |
| DELETE | `/:id` | ✓ creator | Delete reel. |

**Engage body** (Zod-validated)
```json
{
  "action": "like",
  "watchMs": 12000,
  "commentText": ""
}
```
- `action`: `"like"` | `"share"` | `"comment"`
- `watchMs`: integer ≥ 10000 (must watch at least 10 seconds before engaging)
- `commentText`: string, max 300 chars

---

## Rewards · `/api/rewards`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/scratch-cards` | ✓ | List user's scratch cards. |
| POST | `/scratch-cards/:id/scratch` | ✓ | Scratch a card; awards Promo Coins or Viewer Points. |
| POST | `/referral` | ✓ | Submit a referral code. |
| GET | `/leaderboard` | — | Top viewers by points. |

---

## Prompt Packs · `/api/prompts`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/` | ✓ creator | Create or update a Prompt Pack on a Series. |
| GET | `/series/:seriesId` | optional | List prompt packs for a series. Full prompt fields returned only if unlocked. |
| GET | `/my-purchases` | ✓ | List all packs the current user has purchased. |
| POST | `/:id/unlock-coins` | ✓ | Unlock a pack with Promo Coins (or free if `priceMinor === 0`). |

**Create body**
```json
{
  "seriesId": "<id>",
  "title": "Neon Rain — Full Cinematic Prompt",
  "previewText": "A cyberpunk monsoon chase scene...",
  "fullPromptText": "EXT. NIGHT — Neon-drenched alley...",
  "negativePrompt": "blurry, watermark, text overlay",
  "characterSeed": "female protagonist, red coat",
  "cameraSettings": "35mm anamorphic, slow-motion",
  "audioCue": "lo-fi synthwave",
  "aiTools": ["Runway Gen-3", "Pika 2.0"],
  "priceMinor": 4900
}
```

Completeness scoring: `fullPromptText` (45 pts) + `negativePrompt` (15) + `characterSeed` (15) + `cameraSettings` (15) + `audioCue` (10). **Minimum 60 to publish.**

Pricing: Free (0) or ₹29–₹999 (2900–99900 minor units).

---

## Refunds · `/api/refunds`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/` | ✓ | Ask for a refund: `{ purchaseId, reason, details }`, reason `missing`, `wrong_video` or `charged_twice`. |
| GET | `/mine` | ✓ | The buyer's refunds and their status. |
| GET | `/claims` | ✓ creator | Claims about the creator's prompts. |
| POST | `/:id/answer` | ✓ creator | Answer a claim: `{ agree, note }`. |

---

## Payments · `/api/payments`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/order` | ✓ | Create a Razorpay order (coins, pass, prompt pack). |
| POST | `/verify` | ✓ | Verify Razorpay signature and credit user balance/unlock. |
| GET | `/history` | ✓ | List user's payment history. |

---

## Referrals · `/api/referrals`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| POST | `/apply` | ✓ | Apply a referral code (one-time per user). |
| GET | `/my-code` | ✓ | Get current user's referral code and stats. |

---

## Ads · `/api/ads`

| Method | Path | Auth | Description |
|--------|------|------|-------------|
| GET | `/config` | — | Public ad config (AdSense publisher ID, AdMob app ID). |
| POST | `/event` | ✓ | Record an ad impression or click event. |
| GET | `/campaigns` | ✓ advertiser | List ad campaigns for the current advertiser. |
| POST | `/campaigns` | ✓ advertiser | Create a new ad campaign. |
| PUT | `/campaigns/:id` | ✓ advertiser | Update a campaign. |

---

## Admin · `/api/admin`

All endpoints require `role: admin`.

| Method | Path | Description |
|--------|------|-------------|
| GET | `/dashboard` | Counts: users, series, episodes, revenue. |
| GET | `/analytics/overview` | The admin home page: what waits for a decision, prompt sales, visits per day (30 days, India time), people and top series. Counted, never estimated. |
| GET | `/payouts`, `/reports` | Newest first. `?status=open` leaves out the finished ones. |
| GET | `/users` | Paginated user list. |
| PUT | `/users/:id/role` | Change user role. |
| DELETE | `/users/:id` | Hard-delete a user. |
| GET | `/series` | All series (including pending/rejected). |
| PUT | `/series/:id/approve` | Approve a series. |
| PUT | `/series/:id/reject` | Reject a series with reason. |
| GET | `/reports` | List user-submitted content reports. |
| PUT | `/reports/:id` | Resolve / dismiss a content report. |
| GET | `/ledger` | CreatorLedger entries (`?creatorId=...&status=pending`). |
| POST | `/payouts` | Trigger payout for cleared ledger entries. |
| GET | `/site-settings` | Read global SiteSettings document. |
| PUT | `/site-settings` | Update SiteSettings. |

---

## Error Format

All errors return JSON with an `error` string field:
```json
{ "error": "Email already registered" }
```

Zod validation errors also include a `details` array with field-level messages.

---

## Rate Limits

| Route | Limit |
|-------|-------|
| `POST /api/reels/:id/view` | 60 requests / 30 min per IP per reel |
| (global) | default express-rate-limit window applies |
