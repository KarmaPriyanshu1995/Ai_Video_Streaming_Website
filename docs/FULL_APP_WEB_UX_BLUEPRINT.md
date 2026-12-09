# StoryLoom — Full App & Web UX Blueprint (Zero-Friction Guest + Action-Gated Auth)

> **Status:** Architecture & UX Blueprint for Review (No code modified yet per Strict Rule)  
> **Scope:** `apps/api`, `apps/web`, `apps/mobile`

---

## 0. Core Entry & Action-Triggered Auth Architecture

### Zero-Friction Guest Entry
- **No Login Wall on Launch:** Both Mobile (`App.tsx`) and Web (`/` & `/browse`) drop users straight into **Guest Browsing & Watching Mode** after Splash / first-launch Onboarding.
- Guests can browse, search, filter genres/ratios, view series details, and watch any `free` pilot episode immediately.

### Action-Triggered Login & Seamless Auto-Resume
- Prompt **Login / Sign Up** *only* when a guest triggers an account-bound action:
  1. `+ Watchlist` / `Favorite` toggle on a series
  2. `Follow Studio` or community reactions
  3. Opening `Account` synced features (Wallet, Daily Free Pass, Unlocked Episodes) or `Become a Creator`
- **Pending Action Queue (`pendingAction`):**
  - Store `{ type: 'bookmark' | 'unlock' | 'enroll_creator' | 'navigate', payload, returnTo }` in `AuthContext` (Web & Mobile).
  - Immediately upon successful Login or Sign Up, `AuthContext` executes the pending action (e.g., calls `POST /api/series/:id/bookmark`) and returns the user to their exact screen without losing context.

---

## 1. App Entry & Complete Auth Suite (Mobile + Web)

### A. Branded Splash & 3-Slide Skippable Onboarding (`apps/mobile`)
1. **Branded Splash (`BrandedSplash`):** Animated StoryLoom mark + silent `AsyncStorage` session check.
2. **First-Launch Onboarding (`OnboardingModal` / Screen, `storyloom_onboarded_v1`):**
   - Slide 1: *Original AI Cinema* — Serialized stories crafted with Runway, Sora, Kling & ElevenLabs.
   - Slide 2: *Free Pilot + Watch Your Way* — Episode 1 always free; unlock chapters via short ads or Daily Free Pass.
   - Slide 3: *Create & Earn* — Switch to a Creator Profile anytime to publish 16:9 or 9:16 series.
   - Top-right **`Skip`** button + final **`Start Watching`** CTA → lands directly in **Guest Browse Mode**.

### B. Full Auth Suite (`apps/web/src/app/auth/page.tsx` & `apps/mobile/src/screens/AccountScreen.tsx` / `AuthModal.tsx`)
- **Login View:** Email + Password (with show/hide eye toggle), `Forgot Password?`, `Continue Browsing`, `Create Account`, plus Quick Demo buttons.
- **Sign Up View:** Name, Email, Password + Confirm Password + live Password Strength Meter, Terms & Privacy acceptance checkbox.
- **Forgot Password & Create New Password:**
  1. Step 1: Enter Email → `POST /api/auth/forgot-password` generates a 6-digit OTP (returned in dev/MVP response for instant testing & email-ready in prod).
  2. Step 2: Enter OTP + `New Password` + `Confirm Password` → `POST /api/auth/reset-password` updates `passwordHash` and auto-logs the user in.

---

## 2. Home / Browse Experience (Mobile + Web Aligned)
- **Header & Filters:** StoryLoom branding, instant Search bar, and Genre/Format chips (`All`, `Drama`, `Mystery`, `Thriller`, `Folklore`, `Vertical 9:16`).
- **Featured Hero Showcase:** High-res artwork, `Featured • Ep 1 Free` badge, studio credit, **`Watch Ep 1 Free`** primary CTA, and **`+ Watchlist`** button (triggers action-gated login if guest).
- **Discovery Rails:**
  - `Continue Watching` (synced for signed-in users; `AsyncStorage`/`localStorage` progress for guests).
  - `Trending AI Webseries` & `Vertical Micro-Dramas (9:16)`.
  - `Featured AI Studios` (clickable creator channel cards).
- **Clean Ad Presentation:** Zero raw test ad unit IDs (`ca-app-pub-...`) in user-facing UI text.

---

## 3. Series Detail & Adaptive Watch Screen (`SeriesDetailScreen.tsx` & `series/[slug]/page.tsx`)
- **Clean Header:** `← Browse` back button (never `< Root`), Share button, and `+ Watchlist` toggle.
- **Season Dropdown Selector:** `Season 1 ▾` picker filtering episodes cleanly by `seasonNumber`.
- **Adaptive Player (`16:9`, `9:16`, `21:9`, `4:5`, `1:1`):**
  - Poster preview before playback, buffering indicator, error retry fallback.
  - **10s Skip Back / Forward** buttons, **Playback Speed** (`1x`, `1.25x`, `1.5x`, `2x`), and 5-second **"Up Next"** auto-advance overlay.
- **Episode List & Behind the Prompt:** Thumbnail/number, title, duration, `Free` / `Watch Ad` / `Unlocked` badges, clickable Studio profile, and collapsible **"Behind the Prompt"** + AI stack card.

---

## 4. Upgraded Account & Profile Hub (Mobile + Web)
- **Guest Mode:** Friendly Sign In / Create Account card + public Privacy/Terms/Offers access + `Continue Browsing`.
- **Signed-In Profile View:**
  - Avatar initials, Name/Email, **Edit Profile** (`PATCH /api/auth/me`).
  - **Continue Watching**, **Favorites / Watchlist**, and **Unlocked Episodes** tabs/sections.
  - **Creator Enrollment Gate:** **"Become a Creator / Create Profile"** card (keeps `Creator Studio` tab hidden until enrolled).
  - Dynamic **Offers**, **Privacy Policy**, **Terms**, **Delete Account**, and **Sign Out**.

---

## 5. API Contract Additions (`apps/api`)
- `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` (OTP-based reset + auto-login).
- `PATCH /api/auth/me` (update `name`, `creatorBio`).
- `POST /api/series/:id/bookmark` (requires auth; toggles series in `user.bookmarks`).
- `GET /api/auth/me` (populates `bookmarks`, `continueWatching`, and returns `unlockedEpisodes`).
- `GET /api/series/creator/:creatorId/public` (public creator channel profile & approved series).

---

## 6. Zero-Regression Checklist
1. Existing `POST /api/auth/login`, `/register`, `/apply-creator`, `DELETE /api/auth/me`, `/api/unlocks/*`, and `/api/admin/*` remain 100% backward compatible.
2. `npm --prefix apps/api test` passes all existing + new tests (auth reset, bookmark toggle, pending action flow).
3. `tsc --noEmit` passes across `apps/web`, `apps/admin`, and `apps/mobile`.
4. `npx expo export --platform ios` bundles cleanly with 0 missing modules.
