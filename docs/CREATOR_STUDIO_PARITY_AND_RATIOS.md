# StoryLoom — Creator Studio Parity, Aspect Ratio System & Enrollment Gate Plan

> **Status:** Blueprint for Review (No application code modified yet per Strict Rule)  
> **Scope:** Backend (`apps/api`), Web (`apps/web`), Mobile (`apps/mobile`)

---

## 1. Database Schema Updates (`apps/api/src/models/`)

### A. `User.js` (Creator Enrollment Gate)
- Add `isCreatorEnrolled: { type: Boolean, default: false }`
  - **Backward Compatibility:** Existing `role: 'creator'` or `role: 'admin'` users (including seeded `creator@storyloom.in` and `admin@storyloom.in`) are treated as `isCreatorEnrolled: true` during seed/migration.
- Add `primaryGenre: { type: String, default: 'Drama' }`
- Add `preferredAiTools: [{ type: String }]`
- Add `creatorTermsAcceptedAt: { type: Date, default: null }`

### B. `Series.js` (Aspect Ratio & AI Stack)
- Add `aspectRatio: { type: String, enum: ['16:9', '9:16', '21:9', '4:5', '1:1'], default: '16:9' }`
- Add `posterRatio: { type: String, enum: ['16:9', '9:16', '21:9', '4:5', '1:1'], default: '16:9' }`
- Add `aiStack: [{ type: String, trim: true }]` (multi-select chips, e.g., `['Sora', 'Runway', 'ElevenLabs']`; keeps `aiToolUsed` string synced for backward compatibility)
- Existing `behindThePrompt: { type: String, default: '' }` retained.

### C. `Episode.js` (Aspect Ratio Override & Unlock Rule)
- Add `aspectRatio: { type: String, enum: ['16:9', '9:16', '21:9', '4:5', '1:1'], default: '16:9' }` (defaults to parent Series `aspectRatio` unless overridden on upload)
- Add `videoWidth: { type: Number, default: 0 }` and `videoHeight: { type: Number, default: 0 }`
- Existing `accessType` (`free | ad_locked | timer_locked`) remains the canonical unlock rule field (`Early Access` maps cleanly to `ad_locked` / `timer_locked` in MVP UI).

---

## 2. API Reuse & Endpoint Updates (`apps/api/src/routes/`)
- **`POST /api/auth/apply-creator`** (updated):
  - Accepts `{ channelName, bio, primaryGenre, preferredAiTools, acceptedTerms }`.
  - Sets `user.role = 'creator'`, `user.isCreatorEnrolled = true`, `user.creatorTermsAcceptedAt = new Date()`, and returns refreshed JWT + `user` object so Web & Mobile immediately unlock the Creator Studio tab.
- **`POST /api/series`** & **`POST /api/episodes`**:
  - Accept `aspectRatio`, `posterRatio`, `aiStack` (JSON/comma-separated), `videoWidth`, `videoHeight`.
- **Player & Detail Endpoints (`GET /api/series/:idOrSlug`)**:
  - Return `series.aspectRatio`, `series.posterRatio`, and `episode.aspectRatio` so both Web `<video>` and Mobile `<Video>` render the exact aspect ratio container (`16/9`, `9/16`, `21/9`, `4/5`, `1/1`) without black-bar distortion.
- **Reused Endpoints (No Breaking Changes)**:
  - `GET /api/series/creator/mine` and `GET /api/series/creator/analytics` are reused identically by both Web and Mobile.

---

## 3. UI Wireframes & Component Breakdown

### A. Visual Aspect Ratio Selector (Shared Pattern: Web + Mobile)
```text
┌────────────────────────────────────────────────────────┐
│ Format & Aspect Ratio                                  │
│ ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────┐ ┌────┐│
│ │ [ 16:9 ] │ │ [  9:16 ]│ │ [ 21:9 ] │ │[4:5] │ │[1:1]││
│ │ Cinema   │ │ Vertical │ │ Anamorphic│ │Social│ │Sq. ││
│ └──────────┘ └──────────┘ └──────────┘ └──────┘ └────┘│
│                                                        │
│ Cover Poster Upload (Adapts dynamically to 16:9 / 9:16)│
│ ┌────────────────────────────────────────────────────┐ │
│ │   Preview Box matches selected posterRatio         │ │
│ └────────────────────────────────────────────────────┘ │
│                                                        │
│ ⚠ Ratio Check: Detected 1080×1920 (9:16) video,        │
│   which differs from selected 16:9. [Switch to 9:16]   │
└────────────────────────────────────────────────────────┘
```
- **Web Client Detection:** On `<input type="file" accept="video/*">`, create a temporary `document.createElement('video')` with `URL.createObjectURL(file)` to read `videoWidth` & `videoHeight` on `loadedmetadata`.
- **Mobile Client Detection:** Use `expo-image-picker` (`mediaTypes: ['videos']`) which returns `{ uri, width, height, duration }` natively—zero extra native modules required!

### B. 100% Mobile Creator Studio Parity (`apps/mobile/src/screens/CreatorScreen.tsx`)
1. **Top Segmented Switcher:**
   - `[ Overview & Earnings ]` | `[ Publish & Upload ]`
2. **Overview & Earnings Tab:**
   - **2×2 Executive KPI Grid:** `Total Views`, `Watch Hours`, `Followers`, `Net Earnings`.
   - **7-Day Views & Ad-Unlock Trend:** Compact 7-bar mobile chart with day labels and peak value indicator.
   - **Creator Wallet Card:** `Available` vs. `Pending` balance + `$50.00 Payout Threshold` progress bar.
   - **Your Webseries Cards:** Poster thumbnail (styled to `posterRatio`), `aspectRatio` pill (`16:9` / `9:16`), episode count, and quick **`+ Add Episode`** button (switches to `Publish & Upload` tab with that series pre-selected).
3. **Publish & Upload Tab:**
   - **Section 1 — Create New Webseries:** Title, Synopsis, Genre Picker Modal/Sheet, Language Picker, Visual Aspect Ratio Selector (`16:9`, `9:16`, `21:9`, `4:5`, `1:1`), AI Stack multi-select chips (`Sora`, `Runway`, `Kling`, `Midjourney`, `ElevenLabs`, `Suno`) + custom input, expandable *Behind the Prompt* field, and native Cover Image Picker (`expo-image-picker`) with dynamic ratio preview.
   - **Section 2 — Upload Episode:** Series Picker dropdown, Episode #, Unlock Rule selector (`Free`, `Ad-Locked`, `Early Access`), Aspect Ratio Override selector, Episode Title, Native Video Picker (`MP4/MOV` via `expo-image-picker` with upload progress bar via `XMLHttpRequest` & ratio mismatch warning), plus optional direct MP4 URL fallback.

### C. Creator Enrollment Gate (Web + Mobile)
- **Navigation Visibility:**
  - **Web (`Navbar.tsx`):** Hide `"Creator Studio"` link unless `user?.isCreatorEnrolled === true`.
  - **Mobile (`App.tsx`):** Conditionally render `<Tab.Screen name="Creator" ... />` only when `user?.isCreatorEnrolled === true`.
- **Entry Point for Viewers (`isCreatorEnrolled === false`):**
  - Clean `"Become a Creator / Create Profile"` card inside `AccountScreen.tsx` (Mobile) and a subtle enrollment CTA in Browse/Account (Web).
  - Opens a fast **Creator Enrollment Flow** (Studio Name, Primary Genre, Preferred AI Tools, Creator Terms checkbox) → calls `POST /api/auth/apply-creator` → unlocks the Creator Studio tab and routes directly into the dashboard.
- **Route / Deep-Link Guard:**
  - Visiting `/creator` directly on Web (or deep-linking to Creator on Mobile) when `isCreatorEnrolled === false` displays/redirects to the **Creator Enrollment** screen instead of exposing an unauthorized or empty studio.

---

## 4. Edge Cases & Zero-Regression Plan
1. **Large Mobile Video Uploads:** Use `XMLHttpRequest` with `upload.onprogress` in `apps/mobile` to show real-time `%` upload progress and avoid silent hangs on large `.mp4`/`.mov` files; enforce 250MB Multer limit with clear error messaging.
2. **Ratio Mismatch Warnings:** Non-blocking warning banner with a 1-click **"Use Detected Ratio"** button so creators aren't blocked if they intentionally letterbox/pillarbox.
3. **Empty States:** First-time enrolled creators with 0 series see a clean empty state in *Overview & Earnings* with a primary CTA to jump to *Publish & Upload*.
4. **Zero-Regression Verification:**
   - Run `npm --prefix apps/api test` (verify auth, enrollment gate, series/episode ratio persistence, analytics, unlocks).
   - Run `tsc --noEmit` on both `apps/web` and `apps/mobile`.
   - Verify `npx expo export --platform ios` bundles cleanly after adding `expo-image-picker`.
