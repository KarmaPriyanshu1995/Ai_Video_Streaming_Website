# StoryLoom — Product Parity & R&D Specification (Web + Mobile)

> **Authors:** Product Head, R&D Lead & Full-Stack UI/UX Architect (`.ai-startup` Squad)  
> **Scope:** `apps/api`, `apps/web`, `apps/mobile`

---

## 1. Architecture & Data Model Updates (`apps/api`)

### A. `Episode.js` — Multi-Season Support
- Add `seasonNumber: { type: Number, default: 1, min: 1 }`.
- Update compound unique index from `{ seriesId: 1, episodeNumber: 1 }` to `{ seriesId: 1, seasonNumber: 1, episodeNumber: 1 }` so Season 2 can start cleanly at Episode 1.
- `POST /api/episodes` accepts `seasonNumber` (defaults to `1`).
- `GET /api/series/:idOrSlug` sorts episodes by `{ seasonNumber: 1, episodeNumber: 1 }` and returns `seasons: number[]` (e.g., `[1, 2]`).

### B. `User.js` — Continue Watching & Watchlist
- Add `continueWatching`:
  ```js
  [{
    seriesId: { type: ObjectId, ref: 'Series' },
    episodeId: { type: ObjectId, ref: 'Episode' },
    episodeNumber: Number,
    seasonNumber: Number,
    updatedAt: { type: Date, default: Date.now }
  }]
  ```
- `GET /api/episodes/:id/watch` updates `req.user.continueWatching` (upserting the latest episode per `seriesId`, capped at 10 items) when authenticated.
- `GET /api/auth/me` returns populated `continueWatching` (title, slug, coverUrl, genre) for both Web and Mobile.

---

## 2. Mobile Fixes & Parity (`apps/mobile`)

| Item | File | Implementation |
| :--- | :--- | :--- |
| **A. Branded Splash Screen** | `apps/mobile/App.tsx` | Animated `SplashOverlay` (StoryLoom icon + wordmark, smooth 700ms fade-out) on mount before revealing `NavigationContainer`. |
| **B. Fix `< Root` Header** | `apps/mobile/App.tsx` | Set `headerBackTitle: 'Back'` and `headerBackButtonDisplayMode: 'minimal'` on `SeriesDetail` stack screen—never expose `Root`. |
| **C. Season Dropdown** | `apps/mobile/src/screens/SeriesDetailScreen.tsx` | Collapsible **Season Dropdown** (`Season 1`, `Season 2`, ...) above the episode list, filtering episodes by `selectedSeason`. |
| **D. Video Player States** | `apps/mobile/src/screens/SeriesDetailScreen.tsx` | Poster artwork overlay before first frame, buffering `ActivityIndicator`, `onError` fallback with `Retry` button, and **Next Episode** prompt on completion. |
| **E. Clean Ad Copy** | `apps/mobile/src/components/AdMobSlot.tsx` | Remove raw `ca-app-pub-... (Test)` IDs from visible UI copy; display clean `"Sponsored • Creator-Supported StoryLoom"` copy. |
| **F. Signed-In Profile** | `apps/mobile/src/screens/AccountScreen.tsx` | Avatar initials, **Continue Watching** list, **"Become a Creator"** card, Offers/Passes badge, Privacy/Terms links, Delete Account, Sign Out. |

---

## 3. Web Parity (`apps/web`)
- `apps/web/src/app/series/[slug]/page.tsx`: Season selector dropdown (`Season 1`, `Season 2`, ...), `<video poster={...}>` + error/retry fallback, and **"Next Episode →"** bar.
- `apps/web/src/app/creator/page.tsx`: `Season #` input in **Upload Episode** form.
- `apps/web/src/app/page.tsx`: **Continue Watching** rail for signed-in users.
- `apps/web/src/components/AdSenseBanner.tsx`: Clean editorial sponsor copy without internal developer jargon.

---

## 4. Zero-Regression Test Checklist
1. `npm --prefix apps/api test` (existing 5 tests + season & continue-watching assertions).
2. `tsc --noEmit` across `apps/web`, `apps/admin`, and `apps/mobile`.
3. `npx expo export --platform ios` bundles cleanly with 0 missing modules.
