# Production readiness: 32 points

Everything marked "optional" stays off until its setting exists. No new setting is needed to start.

| # | Point | What does it | Where |
| :-- | :-- | :-- | :-- |
| 1 | Redis caching | Series, prompts, reels and settings are cached and cleared on change. Memory by default, Redis with `REDIS_URL` (optional) | `apps/api/src/lib/cache.js` |
| 2 | Debounced search | One request 350 ms after the last key, on the website and in the admin panel | `useDebounced` in `src/lib/hooks.ts` |
| 3 | Lazy images | Covers load near the screen; only the top one loads first | `apps/web/src/components/CoverImage.tsx` |
| 4 | WebP | Every uploaded picture becomes WebP in 1280 and 640 px | `apps/api/src/lib/images.js` |
| 5 | Paging | Public, creator-studio and admin lists take `page` and `limit` and answer with `pagination` | `apps/api/src/lib/paging.js` |
| 6 | N+1 queries | Counts and totals come from one grouped query | `apps/api/src/routes/` |
| 7 | Brotli | Compressed answers | `apps/api/src/app.js` |
| 8 | Skeletons | Grey boxes in the shape of the content | `components/Skeleton.tsx`, `ListParts.tsx` |
| 9 | Optimistic UI | Likes, watchlist, ad pause and admin approvals show at once and go back on failure. Payments and payouts wait for the server | `AuthContext.tsx`, `reels/page.tsx`, admin `changeRow` |
| 10 | No layout shift | Fonts with matching fallbacks, fixed picture and ad sizes, header data rendered on the server | `layout.tsx` |
| 11 | Responsive | Checked at 360, 768 and 1280 px | |
| 12 | Empty states | A message, and the next step where there is one | `EmptyState.tsx` |
| 13 | Page transitions | Short fade, off with "reduce motion" | `template.tsx` |
| 14 | Argon2id | New passwords use it; older bcrypt ones change at the next sign-in | `apps/api/src/lib/passwords.js` |
| 15 | Keys on the server | CI fails if a secret is in the code or in the browser files | `scripts/check-secrets.mjs` |
| 16 | Roles | viewer, creator and admin are checked on the server; the role is read from the database each time | `apps/api/src/middleware/auth.js` |
| 17 | Injection | MongoDB has no SQL. Its version of the attack (operators such as `$ne` in input) is refused, and search text is escaped | `apps/api/src/middleware/security.js` |
| 18 | Rate limits | Per person or address; stricter for sign-in | same file |
| 19 | Secure cookies | The website and admin session is an HttpOnly, Secure, SameSite cookie. The mobile app keeps using its token | `auth.js`, `next.config.mjs` |
| 20 | Horizontal scaling | Two servers work side by side in the tests | `apps/api/tests/cluster.test.js` |
| 21 | Job queue | Email, video posters and MP4 fast start, file deletion, backups. Stored in MongoDB, with retries | `apps/api/src/jobs/` |
| 22 | Stateless servers | Files in R2, sessions in signed tokens, jobs in MongoDB | |
| 23 | Load balancing | Railway shares traffic between replicas once there are two or more | Railway settings |
| 24 | Circuit breakers | R2, Razorpay and email calls stop for a while after repeated failures | `apps/api/src/lib/breaker.js` |
| 25 | Idempotency keys | A repeated order, top-up, payout, campaign or scratch-card request gets the first answer back | `apps/api/src/middleware/idempotency.js` |
| 26 | Daily backups | The whole database, to the R2 bucket's `backups/` folder; 14 are kept. Needs the four `R2_` settings | `apps/api/src/jobs/backup.js` |
| 27 | Structured logs | One JSON object per line, without passwords or tokens | `apps/api/src/lib/logger.js` |
| 28 | OpenTelemetry | Off until `OTEL_EXPORTER_OTLP_ENDPOINT` exists. Railway adds it when tracing is turned on for the service | `apps/api/src/telemetry.js` |
| 29 | Timeouts | 30 s for a request, 15 min for an upload, 10 s for a database query | `apps/api/src/middleware/timeout.js` |
| 30 | Integration tests | Real API, database, storage and two-server tests on every pull request | `apps/api/tests/` |
| 31 | Auto rollback | See below | `.github/workflows/release.yml` |
| 32 | p95 | Admin panel → Performance; an email when it stays above 1 second (needs email set up) | `apps/api/src/lib/metrics.js` |

There is no PDF feature in the product. When one is needed, add a handler in `apps/api/src/jobs/handlers.js` and queue it like the others.

## Rollback
1. Railway keeps the old API when the new one fails its health check, and Vercel keeps the old site when a build fails.
2. After each push to `main`, the "Release check and auto rollback" action waits for the new version and tries the main pages. If a site that worked before the push no longer works, it adds a commit that restores the earlier files, and the hosts deploy that.
3. If the site was already down before the push, nothing is undone, and the action is marked failed.

To bring undone work back, fix the problem and revert the rollback commit first. The addresses can be changed with the repository variables `API_URL`, `WEB_URL` and `ADMIN_URL`.

## Restore a backup
1. Download the file from `backups/` in the R2 bucket.
2. In `apps/api`: `npm run backup:restore -- <file> --check` reads it and changes nothing.
3. With `MONGODB_URI` set: `npm run backup:restore -- <file>`. Documents in the backup replace the current ones; newer documents stay.

## More than one server
1. Set `REDIS_URL`, so all servers share the cache and the rate limits.
2. Raise the replica count in Railway.
3. For heavy video work, add a second service with the start command `npm run worker` and set `RUN_WORKER=off` on the API.
