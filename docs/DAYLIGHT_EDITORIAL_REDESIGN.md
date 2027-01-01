# StoryLoom — Daylight Editorial Cinema Redesign Blueprint

> **Design System:** Daylight Editorial Cinema (Warm Alabaster `#FAF9F6`, Pure Surface `#FFFFFF`, Subtle Sand `#F3F1EC`, Deep Ink `#111215`, Primary Play `#E04F33`, Rewards `#D97706`, Filmmaker Studio `#0F766E`)  
> **Zero-Regression Contract:** 100% of existing API routes, auth/guest sessions, unlock timers, Share-to-Unlock tokens, Scratch Card claim/reveal endpoints, and CreatorLedger calculations remain untouched.

> **Website update (January 2027):** the website now uses neutral greys (`#FAFAFA`, `#F1F1F3`) and one typeface, Plus Jakarta Sans. Accents are unchanged. The home page is a marketing page: `HomeScreen.tsx` lists its sections, `components/home` holds them, and `home/samples.ts` has the poster wall, free prompts and "Coming soon" titles. Admin and mobile keep the values above.

---

## 1. Surface & Adapter Mapping (UI-Only Layer)

| Surface | Existing Files | UI Upgrade Scope (Logic Untouched) |
| :--- | :--- | :--- |
| **Shared Tokens** | `tokens.json` | Canonical source of truth across Web, Admin, and Mobile (`#FAF9F6`, `#E04F33`, `#D97706`, `#0F766E`, `cubic-bezier(0.22, 1, 0.36, 1)`). |
| **Web (`apps/web`)** | `tailwind.config.ts`, `globals.css`, `src/app/page.tsx`, `src/app/series/[slug]/page.tsx`, `src/app/reels/page.tsx`, `src/app/rewards/page.tsx`, `src/app/ads/page.tsx`, `src/app/creator/page.tsx` | Daylight Editorial tokens, interactive 9:16 Hero preview card, asymmetric Bento Grid (Zero-Login Ep 1, Ad/Share Unlocks, Reels Scratch Cards, Filmmaker Prompt Store), GPU-composited transitions honoring `prefers-reduced-motion`. |
| **Mobile (`apps/mobile`)** | `src/theme/tokens.ts`, `HomeScreen.tsx`, `ReelsScreen.tsx`, `RewardsScreen.tsx`, `SeriesDetailScreen.tsx`, `AccountScreen.tsx`, `CreatorScreen.tsx` | Exact token parity (`#FAF9F6`, `#111215`, `#E04F33`, `#D97706`, `#0F766E`), tactile Scratch Card foil clearing, offline-safe unlock badges. |
| **Admin (`apps/admin`)** | `tailwind.config.ts`, `globals.css`, `src/app/page.tsx` | Daylight operational console with `tabular-nums` on all KPIs, ledger splits, and budgets; instant tab switches and hairline row highlights. |

---

## 2. Motion & Accessibility Rules
- **Curve:** `cubic-bezier(0.22, 1, 0.36, 1)` — calm, grounded, zero bounce.
- **GPU-Only:** Animate only `transform` and `opacity`; honor `@media (prefers-reduced-motion: reduce)`.
- **Tabular Numerals:** Applied to all timers, coin/point balances, payout splits, and analytics tables.
