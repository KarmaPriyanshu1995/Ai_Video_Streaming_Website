# StoryLoom — 18-Agent Thinking Brain Report

> **Executed:** 2026-12-09 | **Agents Run:** All 18 specialized agents (`01`–`18`) auditing `apps/api`, `apps/web`, `apps/admin`, `apps/mobile`, `docs/`, and `.ai-startup/`.

---

## Executive Priority Matrix (Synthesized Across All 18 Agents)

### P0 — Critical Launch & Security Blockers (Must Fix Before Public Launch)
1. **Security & Upload Hardening (`05`, `07`, `18`)**:
   - `apps/api/src/middleware/upload.js`: Add strict MIME + extension allowlists (separate image vs. video limits), `crypto.randomUUID()` filenames, and failed-request cleanup; gate `/api/episodes/stream/:filename` so locked episodes cannot be bypassed.
   - `apps/api/src/app.js` & `config/env.js`: Remove the permissive `cb(null, true)` CORS fallback; fail-fast in `NODE_ENV=production` if `JWT_SECRET` or `MONGODB_URI` is missing (disable `MongoMemoryServer` fallback in prod).
   - `apps/api/src/routes/admin.js` & `series.js`: Add Zod schema validation on `PATCH /offers/:id`, `PUT /site-settings`, `PATCH /payouts/:id`, escape `$regex` search inputs, and enforce `creatorStatus === 'approved'` on `POST /api/episodes`.
2. **Store & Legal Compliance (`01`, `14`)**:
   - Add self-service **`DELETE /api/auth/me`** + `GET /api/auth/me/export` wired into Web & Mobile Account screens (mandatory for Apple App Store, Google Play, DPDP Act, and GDPR).
   - Add cookie/AdSense opt-in banner on Web, `NSUserTrackingUsageDescription` in `apps/mobile/app.json`, in-app Privacy/Terms links on Mobile, and DPDP Grievance Officer details in `PolicyDocument`.
3. **Unlock & Ad Integrity (`01`, `18`)**:
   - Enforce server-side `timerHours` checks on `method: 'timer'` in `apps/api/src/routes/unlocks.js` and prepare AdMob Server-Side Verification (SSV) hooks.

### P1 — Reliability, UX, Performance & Testing Upgrades
4. **Error, Offline & Video Lifecycle (`02`, `04`, `08`)**:
   - **Web**: Add `catch` + retryable error banners to `page.tsx`, `creator/page.tsx`, and `series/[slug]/page.tsx`, add `apps/web/src/app/error.tsx`, `AbortController` timeouts in `apiFetch`, and fix WCAG AA contrast & `>= 44px` touch targets on filter pills.
   - **Mobile**: Add `videoRef` + `AppState`/`useFocusEffect` pause-on-blur/background in `SeriesDetailScreen.tsx`, only clear `TOKEN_KEY` on `401`/`403` in `AuthContext.tsx`, and add `@react-native-community/netinfo` offline banner + `AsyncStorage` catalog cache.
5. **Database, Caching & Pagination (`06`, `11`)**:
   - Add compound indexes (`{ status: 1, featured: -1, createdAt: -1 }`, `{ creatorId: 1, createdAt: -1 }`), `select: false` on `User.passwordHash`, `page`/`limit` pagination on `GET /api/series`, `compression` + `Cache-Control` headers + `416` range bounds in `episodes.js`, and `300ms` search debounce + `next/image` on Web.
6. **Testing, CI/CD & Observability (`10`, `12`, `13`, `16`, `17`)**:
   - Initialize Git + `.gitignore`, add GitHub Actions CI (`lint`, `tsc --noEmit`, `npm run test:api`, `build:web`, `build:admin`), expand `apps/api/tests/api.test.js` (RBAC `401`/`403`, `daily_pass` 24h `429`, admin CRUD, public CMS), and wire Sentry + `pino` structured logging + `AuditLog` collection.

### P2 — Parity, Architecture & Phase 2 Growth
7. **Architecture & Docs (`03`, `15`)**: Extract `services/` + `StorageProvider` (Local → Cloudflare R2) in `apps/api`, `packages/shared` DTOs, `docs/API.md`, `docs/DATABASE.md`, and `docs/adr/ADR-001..008`.
8. **AI Readiness (`09`)**: Add `AIJob` schema, pre-moderation risk scoring on `POST /api/episodes`, and `watchDurationSec` telemetry.

---

## Individual Agent Reports (01–18)

| # | Agent | Core Strength | Top Gaps / Blockers | Priority Next Action |
| :--- | :--- | :--- | :--- | :--- |
| **01** | Business & Product | End-to-end 3-way unlock loop & `$0` Phase 1 AI burn | Missing formal SRS (`FR-*`/`NFR-*`), TAM/SAM/SOM, and `DELETE /api/auth/me`; client-simulated ad unlocks | Write `docs/PRODUCT_STRATEGY_AND_SRS.md`, enforce server-side timer checks, add `DELETE /api/auth/me` |
| **02** | UI/UX Design | Cohesive Warm Editorial Daylight palette & skeletons | Unhandled `/api/series` error in `page.tsx`, WCAG AA contrast gaps on small tinted pills, `<44px` pill targets | Add error/retry + Clear Filters CTA, fix A11y contrast & `44px` targets, unify Web/Mobile tokens |
| **03** | App Architecture | Clean `createApp()` factory & typed `apiFetch` | Raw Mongoose in routes, local-disk upload coupling, duplicated `api.ts` across Web/Mobile/Admin | Extract `services/` + `StorageProvider` (R2-ready) and `packages/shared` DTOs |
| **04** | Frontend Dev | Clean App Router & role-gated Creator Studio | Missing `catch`/retry in `creator` & `series/[slug]`, no `error.tsx`/offline UI, 14 raw `useState` fields | Add `error.tsx` + `useOnlineStatus` banner, extract validated Creator forms with `isSubmitting` |
| **05** | Backend Dev | Strong RBAC (`requireRole`) & `.lean()` hygiene | Missing Zod validation on `offers`/`site-settings`/`payouts`, unescaped `$regex`, no Multer `fileFilter` | Add Zod validation middleware, split image/video Multer filters, centralize error mapping |
| **06** | Database | Clean schemas, unique indexes, atomic `$inc` | Missing compound query indexes, `passwordHash` not `select: false`, no pagination or prod DB guard | Add compound indexes, `select: false`, `$text` search + pagination, and prod `MONGODB_URI` guard |
| **07** | Security (CISO) | `bcryptjs`, `helmet`, `isActive` DB re-check | Unvalidated uploads + unauthenticated `/uploads` & `/stream`, hardcoded JWT fallback, open CORS, `pending` creator episode upload | Harden Multer + gate `/stream`, require `JWT_SECRET`, restrict CORS, check `creatorStatus` on episode upload |
| **08** | Mobile Platform | Safe-area dynamic tab bar & `expo-av` switching | No `AppState`/`useFocusEffect` video pause, no `NetInfo`/offline cache, `AuthContext` wipes token offline | Add `videoRef` pause-on-blur/background, only clear token on `401`/`403`, add `NetInfo` + cache |
| **09** | AI R&D | Zero-burn MVP + `aiStudioJobId` & `behindThePrompt` | No `AIJob` schema/queue, `POST /episodes` hardcodes `approved`, no multi-track audio manifest | Add `AIJob` schema, route new episodes through moderation/AI pre-screener, track `watchDurationSec` |
| **10** | Testing & QA | Real `MongoMemoryServer` integration harness | 0% test coverage on Web/Admin/Mobile, only 3 happy-path API tests, no CI test gate | Expand API tests (RBAC `401`/`403`, `429`, uploads, admin CRUD) + add Playwright E2E + CI |
| **11** | Performance | HTTP `206` range streaming & lean bundle | No media `Cache-Control`/gzip/`416` bounds, unpaginated catalog, un-debounced client search, raw `<img>` | Add `compression` + `Cache-Control`, paginate `/api/series`, SSR shell + `300ms` debounce + `next/image` |
| **12** | DevOps | Clean root scripts, `.env.example`, `/api/health` | No `.git`/`.gitignore`, no `.github/workflows`, no `Dockerfile`, no `eas.json`/store assets | Init Git + `.gitignore`, add GitHub Actions CI + `Dockerfile`/`docker-compose.yml` + `eas.json` |
| **13** | Monitoring & SRE | `/api/health`, `AnalyticsEvent`, `PolicyDocument` versions | No Sentry/Crashlytics/`pino`, no immutable `AuditLog`, hardcoded analytics floors, no DB backups | Add `pino` + Sentry, append-only `AuditLog`, check DB in `/api/health`, schedule backups |
| **14** | Legal & Compliance | 4 versioned legal policies + `/legal/[slug]` | No `DELETE /api/auth/me`, no cookie/AdSense consent or iOS ATT key, no UGC report/takedown | Add `DELETE /api/auth/me`, consent banner + `NSUserTrackingUsageDescription`, DPDP Grievance Officer |
| **15** | Documentation | Strong `README.md`, `docs/`, and Roundtable logs | Missing `docs/API.md`, `docs/DATABASE.md`, `CONTRIBUTING.md`, `CHANGELOG.md`; stale plan status | Generate `API.md` & `DATABASE.md`, extract `docs/adr/ADR-001..008`, update plan statuses |
| **16** | AI-Assisted Dev | Clear `.ai-startup/` governance & Blueprint gates | Policy-only gates (no mechanical `npm run verify`, lint, or CI enforcement) | Add root `npm run verify` (`tsc`, lint, builds, tests) wired to CI & pre-commit |
| **17** | Workflow VP | Rigorous blueprint-first discipline & backward compat | `CREATOR_STUDIO_PARITY_AND_RATIOS.md` unimplemented; Admin CMS skipped Stage 13/15/17 gates | Complete catch-up security/test gate on Admin CMS, then execute Parity & Ratios sequentially |
| **18** | Release Gatekeeper | Cohesive Warm Editorial UI, `tsc` clean, core flows wired | Open CORS, JWT/MemoryDB fallbacks, unvalidated uploads, local disk media, no CI/Sentry/backups | Execute P0 Production Hardening Sprint before public launch |
