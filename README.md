# Cinerasa — AI Video Story Webseries Platform (MVP)

A full-stack MVP platform for **AI-generated video story webseries** featuring:
- **Public & Creator Website** (`apps/web`, Next.js App Router on `:3000`)
- **Admin Moderation & Ad Console** (`apps/admin`, Next.js App Router on `:3001`)
- **Mobile App** (`apps/mobile`, React Native Expo for iOS & Android)
- **Backend API & MongoDB** (`apps/api`, Node.js + Express + Mongoose on `:5001`)

---

## Design Philosophy (Warm Editorial Daylight)
- **No dark/cyberpunk AI clichés**: Built on a warm alabaster (`#FAF8F5`) and crisp white (`#FFFFFF`) surface system with `1px solid #E7E5E4` borders.
- **Typography**: `Plus Jakarta Sans` (400, 500, 600, 700) for clean UI + `Newsreader` (500, 600) for editorial story titles.
- **Color Hierarchy**: Deep Warm Charcoal (`#1C1917`) ink, Terracotta (`#C84B31`) primary actions, and Deep Petrol Teal (`#1E4E5F`) for Creator & Admin trust states.

---

## Quick Start (Local MVP)

### 1. Start the Backend API (Automatic In-Memory MongoDB + Seed Data)
```bash
npm run dev:api
```
> If `MONGODB_URI` is not set in `apps/api/.env`, the API automatically launches an in-memory MongoDB instance and seeds demo accounts, 4 webseries, 8 episodes, and ad settings.

### 2. Start the Public & Creator Website
```bash
npm run dev:web
```
Open `http://localhost:3000`.

### 3. Start the Admin Moderation Panel
```bash
npm run dev:admin
```
Open `http://localhost:3001`.

### 4. Start the React Native Mobile App (Expo)
```bash
npm --prefix apps/mobile install
npm run dev:mobile
```

---

## Demo Accounts (local development only)
Created only when `NODE_ENV` is not `production`. In production, any of these accounts that still uses the password below is disabled when the API starts.

| Role | Email | Password |
| :--- | :--- | :--- |
| **Viewer** | `viewer@storyloom.in` | `Demo@1234` |
| **Creator (Approved)** | `creator@storyloom.in` | `Demo@1234` |
| **Creator (Pending)** | `neha@storyloom.in` | `Demo@1234` |
| **Admin** | `admin@storyloom.in` | `Demo@1234` |

---

## Deployment
| Part | Host | Root directory | Settings |
| :--- | :--- | :--- | :--- |
| Website | Vercel | `apps/web` | `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_SITE_NAME` (optional) |
| Admin panel | Vercel (second project) | `apps/admin` | `NEXT_PUBLIC_API_URL` |
| API | Railway | `apps/api` | See below. Health check path: `/api/health` |
| Database | MongoDB Atlas | | Its connection string goes in `MONGODB_URI` |
| Uploads | Cloudflare R2 | | See Upload Storage |

Set these on the API service, in Railway only and never in the repository:
- `NODE_ENV=production`. Without it the API creates demo accounts and accepts demo payments.
- `JWT_SECRET`: a new random value of 64 characters.
- `MONGODB_URI`, including the database name (`/storyloom`).
- `CLIENT_ORIGIN`: the exact website and admin addresses, comma-separated, with no trailing slash.
- `MONGOMS_DISABLE_POSTINSTALL=1`, which skips downloading a test database during the build.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD` (see First Admin), the `R2_` values and the `RAZORPAY_` values.
- On the website (Vercel), not on Railway: `SMTP_USER` and `SMTP_PASS`, the email login that sends sign-up codes. Production takes no new sign-ups without them.
- `SIGNUP_TEST_EMAILS` (optional, for testing): your own addresses, comma-separated, that sign up with the code `123456` instead of an emailed one. Empty it to switch this off.
- `PUBLISH_KEY` and `PUBLISH_CREATOR_EMAIL`, only to publish videos automatically with `tools/publish-video.mjs`.

Optional settings (email, Redis, tracing, a separate worker), backups and automatic rollback are in [docs/PRODUCTION_READINESS.md](docs/PRODUCTION_READINESS.md).

`NEXT_PUBLIC_API_URL` is read at build time, so redeploy the website and admin panel after changing it.

### Name, address and search engines
- The website's name comes from `NEXT_PUBLIC_SITE_NAME` (default in `apps/web/src/lib/site.ts`). Policy texts, emails and the mobile app keep their own copy.
- Search engines get the Vercel project's production domain, so after adding a custom domain redeploy the website once. `SITE_URL` overrides it.
- Every series, video and prompt has its own address, listed in `/sitemap.xml`. Paid prompt text is never on a public page.

For Razorpay, add a webhook for `payment.captured` that points to `<API address>/api/payments/razorpay/webhook`, and put its secret in `RAZORPAY_WEBHOOK_SECRET`. Production refuses `rzp_test_` keys, because test payments would give real credit for free. Use test keys in local development.

---

## First Admin in Production
1. In the API's environment (Railway → API service → Variables), set `ADMIN_EMAIL` to an email that has no account on the site yet, and `ADMIN_PASSWORD` to a new password of at least 12 characters.
2. Restart the API. It creates the admin account and logs `Admin account created`.
3. Sign in to the admin panel, then remove `ADMIN_PASSWORD` from the environment.

Payments are refused in production until live `RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET` values are set.

---

## Monetization & Ad-Unlock Ways (MVP)
1. **Rewarded Ad Unlock**: Episode 1 is free; next episodes can be unlocked by watching a short sponsored ad (`POST /api/unlocks/:episodeId/unlock` with `method: "ad_reward"`).
2. **Daily Free Pass**: Viewers get 1 free ad-free unlock every 24 hours (`method: "daily_pass"`).
3. **Timed Release Unlock**: Creators can set timed unlock windows (`method: "timer"`).
4. **Google AdSense (Web) & AdMob (Mobile)**: Configure your `adsensePublisherId`, `adsenseBannerSlotId`, `admobRewardedUnitId`, and `admobBannerUnitId` directly from the Admin Panel (`AdSense & AdMob Config` tab).

---

## Phase 2 Ready Architecture
- `UnlockRecord.method` already includes `paid_coin` for future Razorpay / Stripe / In-App Purchase integration.
- `Series.aiStudioJobId` is reserved for your upcoming in-house AI Video Studio pipeline.

---

## Upload Storage
Episode videos, series covers and ad creatives go to a private Cloudflare R2 bucket. Viewers who may watch an episode get a temporary link that plays straight from R2 and stops working after 6 to 12 hours.

1. In the Cloudflare dashboard open **Storage & databases → R2** and finish its checkout. The free tier covers 10 GB; usage past it is billed.
2. Create a bucket and leave public access off.
3. Create an R2 API token with **Object Read & Write** on that bucket only.
4. In the API's environment (Railway → API service → Variables) set `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` and `R2_BUCKET`, then restart.

Until all four are set, production refuses uploads, because the server's own disk is wiped on every deploy. In local development they can stay empty: files are saved in `apps/api/uploads`.

## Testing every scenario

```bash
npm run test:all               # everything: plan, test, retest what failed, report
npm run test:all -- --failed   # after a fix, only what failed last time
npm run test:all -- --quick    # without a browser
```

It starts a temporary database and its own copy of the API, website and admin panel, so ports 3000, 3001 and 5001 must be free. The report is in `test-report/report.md`. The first time, install what it uses: `npm --prefix apps/api ci`, the same for `web`, `admin` and `mobile`, then `npm install --no-save playwright && npx playwright install chromium`.

It runs the type checks, `apps/api/tests` (with the black box checks in `blackbox.test.js`), and from `scripts/`: `check-secrets`, `browser-check` (visitor, creator and admin, phone and computer), `quality-check` (accessibility, dead links, speed, 50 visitors at once) and `quiet-site-check` (no data, API off). Never run these against the live site: they make accounts, purchases and refunds.
