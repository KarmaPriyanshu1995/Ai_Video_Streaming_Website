# StoryLoom — Executive Admin & CMS Control Center Plan

> **Status:** Built, then redesigned in January 2027: the panel now has a side menu and a home page, and the tabs below are out of date. Settings that nothing read were removed from it.
> **Scope:** `apps/api` (Models & Routes), `apps/admin` (5-Tab Control Center), `apps/web` & `apps/mobile` (Public CMS & Analytics Hooks)

---

## 1. Admin Information Architecture (IA)
Upgrade `apps/admin/src/app/page.tsx` into a 5-tab **Executive Admin & CMS Control Center** preserving the Warm Editorial Daylight design system:

| Tab | Primary Modules |
| :--- | :--- |
| **1. Analytics & Traffic** | 6 KPI Cards (Visits Today/7D/30D, Unique Visitors, Video Views, Watch Hours, Active Creators, Net Ad/Offer Revenue), Daily Visits & Conversion Funnel (`Visit → Account → Creator`), Top Series/Genres table, and `16:9` vs `9:16` Ratio Engagement Breakdown. |
| **2. Webseries & Creators** | Series Moderation queue with **"Preview Episodes"** drawer (inline HTML5 video player, aspect ratio badge, AI stack tags, **Rejection Reason** modal), Creator Approvals, and **User & Creator Directory** (search, role filter, suspend/activate toggle). |
| **3. Offers & Campaigns** | Promo & Unlock Offers CRUD (`code`, `offerType`, `value`, `startsAt`, `expiresAt`, `maxRedemptions`, `isActive`) + **Global Top Announcement Bar** editor (pushes live to Web & Mobile). |
| **4. Finance & Payouts** | Global **Creator Revenue Split %**, `$50.00` minimum payout threshold, Google AdSense & AdMob Unit IDs, and **Creator Payout Requests** queue (`Pending → Approved → Paid` with transaction reference notes). |
| **5. Global Settings & CMS** | **Marketing & Landing Page Editor** (Hero title/subtitle, CTA text, Creator Pitch, FAQ items with live preview), **Legal & Policy Manager** (Markdown editor + version history for Privacy, Terms, Creator Guidelines, Cookie/Refund), and **Platform Toggles** (Maintenance Mode, Auto-Approve Creators, Support Email). |

---

## 2. Database Models (`apps/api/src/models/`)

### A. `SiteSettings.js` (Singleton `key: 'global'`)
- **Platform Controls:** `maintenanceMode` (Boolean), `autoApproveCreators` (Boolean), `supportEmail` (String)
- **Announcement Bar:** `announcementEnabled` (Boolean), `announcementText` (String), `announcementLink` (String)
- **Finance & Ads:** `creatorRevenueSplitPct` (Number, default `60`), `minPayoutUsd` (Number, default `50`), plus existing `AdConfig` fields (`adsensePublisherId`, `adsenseBannerSlotId`, `admobRewardedUnitId`, `admobBannerUnitId`, `enableRewardedAds`, `enableDailyPass`, `enableTimerUnlock`).
- **Marketing CMS:** `heroEyebrow`, `heroTitle`, `heroSubtitle`, `primaryCtaText`, `creatorPitchTitle`, `creatorPitchSubtitle`, `faqs: [{ question, answer }]`.

### B. `PolicyDocument.js`
- `slug`: `enum: ['privacy', 'terms', 'creator-guidelines', 'cookies-refund']` (unique)
- `title`: String
- `contentMarkdown`: String
- `version`: Number (auto-incremented on save)
- `updatedBy`: ObjectId (`User`)
- `history`: `[{ version, contentMarkdown, updatedAt, updatedByName }]`

### C. `OfferCampaign.js`
- `code`: String (uppercase, unique, e.g., `LAUNCH85`)
- `title`: String
- `offerType`: `enum: ['free_pass', 'discount_pct', 'creator_bonus_pct']`
- `value`: Number
- `startsAt`: Date
- `expiresAt`: Date
- `maxRedemptions`: Number
- `redemptionCount`: Number (default `0`)
- `isActive`: Boolean (default `true`)

### D. `PayoutRequest.js`
- `creatorId`: ObjectId (`User`, indexed)
- `amountUsd`: Number
- `status`: `enum: ['pending', 'approved', 'paid', 'rejected']`
- `paymentMethod`: String (e.g., `UPI / Bank Transfer`)
- `transactionRef`: String
- `adminNote`: String
- `processedBy`: ObjectId (`User`)
- `processedAt`: Date

### E. `AnalyticsEvent.js`
- `eventType`: `enum: ['page_visit', 'video_view', 'ad_unlock', 'signup', 'creator_enroll']` (indexed)
- `userId`: ObjectId (`User`, nullable)
- `sessionId`: String
- `seriesId`: ObjectId (`Series`, nullable)
- `episodeId`: ObjectId (`Episode`, nullable)
- `aspectRatio`: String (`'16:9' | '9:16' | '21:9' | '4:5' | '1:1'`)
- `path`: String
- `createdAt`: Date (indexed for Today / 7D / 30D aggregations)

---

## 3. API & CMS Integration Plan

### Admin Endpoints (`/api/admin/*`, protected by `requireAuth + requireRole('admin')`)
- `GET /api/admin/analytics/overview` — Aggregated Today/7D/30D visits, unique sessions, conversion funnel, top series/genres, and `16:9` vs `9:16` breakdown.
- `GET /api/admin/series/:id/episodes` — Fetch all episodes for inline Admin video preview.
- `PATCH /api/admin/series/:id/moderate` — Existing endpoint enhanced to store `rejectionReason` cleanly.
- `GET /api/admin/users` & `PATCH /api/admin/users/:id/status` — Directory search, role filter, and `isActive` suspension toggle.
- `GET/POST/PATCH/DELETE /api/admin/offers` — Offer campaign management.
- `GET /api/admin/payouts` & `PATCH /api/admin/payouts/:id` — Approve/mark paid with `transactionRef`.
- `GET/PUT /api/admin/site-settings` — Marketing CMS, Announcement Bar, Finance split, and Platform toggles.
- `GET/PUT /api/admin/policies/:slug` — Legal policy editor with automatic version history snapshots.

### Public Read & Telemetry Endpoints
- `GET /api/public/site-config` — Returns Announcement Bar, Marketing CMS copy, active Offers banner, and Maintenance Mode flag for Web & Mobile.
- `GET /api/public/policies/:slug` — Serves live Privacy Policy, Terms, Creator Guidelines, and Cookie/Refund pages to `/legal/[slug]` on Web & Mobile.
- `POST /api/analytics/track` — Lightweight fire-and-forget event logger for page visits & signups.

---

## 4. Zero-Regression Integration Plan
1. **Backward Compatibility:** Keep existing `/api/admin/stats`, `/api/admin/creators`, `/api/admin/series`, and `/api/admin/ad-config` endpoints working seamlessly; sync `SiteSettings` with `AdConfig` so existing Web/Mobile ad config calls never break.
2. **Safe CMS Fallbacks:** If `SiteSettings` or `PolicyDocument` has not been customized yet, `seed.js` seeds sensible editorial defaults so public pages always render cleanly.
3. **Verification Gate:** Run `npm --prefix apps/api test`, `tsc --noEmit` on `apps/admin` and `apps/web`, and verify all 5 Admin tabs + inline episode preview in live requests.
