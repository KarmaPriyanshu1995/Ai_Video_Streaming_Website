# Phase 1: MVP, Viral Growth, Reels Rewards & Micro-Business Ad Manager

> **Status:** **Implemented & Verified** (11/11 API tests green, TypeScript clean across Web/Admin/Mobile, Expo iOS bundle verified)  
> **Core Goal:** Launch with zero paywall friction, zero Google-only dependency, and organic viral growth loops.

---

## 1. Guest-First Viewer Experience (Web & Mobile)
- **Zero Login Wall:** Users land directly in Browse, Reels, and Episode 1 Free playback without forced signup.
- **Action-Triggered Auth:** Soft login/signup prompt appears **only** on protected actions (Watchlist/Save, Like/Comment/Share for Points, Claim Scratch Cards, Become a Creator), then auto-resumes the exact action.
- **Adaptive Player & Series Detail:** `16:9`, `9:16`, and `21:9` playback containers, Season dropdown selector, 10s skip controls, `1x–2x` speed, and collapsible *"Behind the Prompt"* AI stack notes.

## 2. 3-Way Unlock System (Zero-Frustration Monetization)
- **Watch 1 Short Ad (Free):** Rewarded Video unlock crediting `CreatorLedger` (`60%` creator share, 7-day pending hold).
- **Share with 1 Friend (Free • 2/day):** Generates deep-link `?share=<token>` (`POST /api/referrals/create-share`); unlocks immediately once a distinct friend device opens the link (`POST /api/referrals/verify-click`) and credits `₹0.25` from the Growth Pool.
- **Daily Free Pass:** 1 ad-free unlock every 24 hours.

## 3. Reels Tab, Viewer Points & Scratch Card Rewards
- **Reels Feed (`/reels` on Web, `Reels` tab on Mobile):** Vertical short-form trailer feed with 1-tap **"Watch Full Ep 1 Free"** jump to the full series.
- **Anti-Fraud Engagement Points (`50 pts/day` cap):**
  - Requires `>= 3s` verified watch time (`watchMs >= 3000`).
  - Like (`+2 pts`), Share (`+5 pts`), Meaningful Comment (`+10 pts`, `>= 15` chars + entropy check).
- **Paytm/GPay-Style Scratch Cards (`/rewards` on Web, `Rewards` on Mobile):**
  - Spend `50` Viewer Points to unlock a **sealed** Scratch Card (`couponCode` stays hidden server-side until touch-reveal).
  - **3-Tier Cold-Start Waterfall:** Direct Local Brand Scratch Cards → Partner/Affiliate Coupons → Platform Promo Coins.

## 4. Website-Only Micro-Business Ad Manager (`/ads`) & Admin Control Center
- **Simple Recharge-Style Ad Packs:** `₹99 (10,000 Views)`, `₹249 (25,000 Views)`, `₹499 (50,000 Views)`, `₹999 (1,00,000 Views)`, plus **Gamified Scratch Card Packs** (`1,000 Cards = ₹2,000`, `5,000 Cards = ₹9,000`, billed only on reveal).
- **Creative Upload & Razorpay:** JPG/PNG/WebP & MP4/MOV/WebM uploader (`POST /api/ads/upload-creative`), Live Ad Preview, Razorpay Demo/Live checkout (`/api/payments/razorpay/*`), and full **Campaign Analytics** (7-day graph, Geo, Age, Gender, Device split).
- **Admin Control Center (`apps/admin`):** Dedicated **Ad Approvals** tab with **View Details** modal (full creative preview + Approve/Reject), CMS/Policies, and Analytics.

## 5. Unified Option A Authentication
- **1 Login = 3 Capabilities:** Single account supports **Viewer**, **Creator Studio** (`isCreatorEnrolled`), and **Business Ad Manager** (`isAdvertiserEnrolled`) independently.

---

## 6. Creator AI Prompt Marketplace — "Director's Prompt Notes" (16-Agent R&D Spec)

> **Design Principle (Genuine Cinema, Zero Ad-Spam Feel):** StoryLoom never looks like an ad marketplace. Browse, Reels, and Video Playback remain 100% uninterrupted cinema. Paid Prompt Packs live **exclusively** inside the existing collapsed **"Behind the Prompt & AI Stack ▼"** drawer (Series Detail) and a quiet `petrol` **"Director's Notes"** link (Reels), styled like MUBI/Criterion director notes.

### 6.1 Revenue Model & Creator Pricing (`80% Creator / 20% Platform`)
- **Creator-Set Pricing:** Creators attach an optional Prompt Pack when publishing a Series or Episode and choose `Free` or any price tier (`₹29`, `₹49`, `₹99`, `₹199`, `₹499`, `₹999` — `₹29` min prevents low-effort spam).
- **80/20 Split:** **80%** goes to the Creator (`CreatorLedger` `sourceChannel: 'prompt_sale'`, 7-day hold + PAN/TDS KYC) and **20%** to StoryLoom as platform revenue.
- **Dual-Rail Store-Compliant Checkout:**
  - **Website (`apps/web`):** Direct INR checkout via existing **Razorpay** (`/api/payments/razorpay/*`, `purpose: 'prompt_pack'`).
  - **Mobile (`apps/mobile`):** Free packs only in MVP (free Promo Coins no longer open paid packs, because creators could not be paid for them) / **Apple & Google IAP** (`StoreKit 2` / `Play Billing`) in Phase 2—never in-app Razorpay, ensuring 100% Apple 3.1.1 & Google Play compliance—plus **Restore Purchases** & **Purchased Prompts** in `AccountScreen`.

### 6.2 Structured Prompt Pack Format & Anti-Leak Security
- **5-Part Production Recipe (Quality Gate `>= 85/100`):** Creators fill **Scene Prompt** (`>=40` chars), **Negative Prompt** (`>=15` chars), **Character Seed / Reference**, **Camera & Lighting** (`16:9` / `9:16`), and **Audio / Voice Cue**—no 1-line filler allowed.
- **Server-Side Redaction & Anti-Leak:**
  - `PromptPack` + `PromptPurchase` (unique `{ buyerUserId, promptPackId }`).
  - Public/preview `GET /api/prompts/series/:seriesId` strictly omits `fullPromptText` and `cameraSettings` unless the user has purchased the pack, is the creator, or `priceMinor === 0`.
  - Buyer exports embed an invisible zero-width Unicode fingerprint (`userId`/`orderId`) to trace leaks, and digital refunds lock once `firstAccessedAt` is recorded.

### 6.3 Cross-Platform Execution Plan (Web + Mobile + API)
- **API (`apps/api`):** `PromptPack.js`, `PromptPurchase.js`, `routes/prompts.js` (`POST /api/prompts`, `GET /api/prompts/series/:seriesId`, `POST /api/prompts/:id/purchase`), and `PaymentOrder` `purpose: 'prompt_pack'`.
- **Web (`apps/web`):** Collapsible *"Sell Prompt Pack (Optional)"* section in Creator Studio (`creator/page.tsx`) + *"Director's Prompt Notes"* unlock card in `series/[slug]/page.tsx` + SEO-safe preview metadata (never exposing paid prompt text to crawlers).
- **Mobile (`apps/mobile`):** *"Attach Prompt Pack"* in `CreatorScreen.tsx`, *"Director's Prompt Notes"* card in `SeriesDetailScreen.tsx`, and *"Purchased Prompts"* library in `AccountScreen.tsx`.
