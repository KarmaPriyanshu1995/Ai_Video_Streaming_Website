# StoryLoom — 18-Agent Deep Web & Market Research Report

> **Executed:** 2026-12-09 | **Method:** Live Google/Web Research + 18-Agent Cross-Functional Synthesis (`01`–`18`)

---

## 1. Real Market & Competitor Benchmarks (ReelShort, DramaBox, Pocket FM)
- **Market Scale:** Vertical/micro-drama platforms surpass **$7B+ globally**, operating like a free-to-play mobile gaming economy rather than traditional Netflix subscriptions.
- **Retention & Engagement Benchmarks:**
  - **D1 Retention:** `12%–18%` (avg `15%`; top recommendation loops reach `20%`).
  - **D7 Retention:** `4%–7%` | **D30 Retention:** `1.5%–3%`.
  - **Daily Time Spent:** `25–40 minutes/day` (10–20 short episodes per sitting).
- **Critical Ad-Fatigue & Hook Finding:**
  - Top apps hook viewers with **multiple free episodes (3–5+ chapters)** before hitting a cliffhanger paywall/ad-wall.
  - **Ad Fatigue Threshold:** Forcing **more than 2–3 rewarded ads per session** spikes immediate drop-off.
  - **India / Tier-2/3 Hybrid Advantage:** In India, SEA, and LATAM, **ad-heavy hybrid models (Rewarded Ads + Daily Free Pass)** outperform pure IAP paywalls; in Tier-1 (US/UK), IAP/Subscriptions drive `75%–80%` of revenue.

---

## 2. Google AdSense & AdMob Technical Findings
- **Mobile (`react-native-google-mobile-ads` + AdMob SSV):**
  - **Never grant unlocks purely on client-side `EARNED_REWARD`**—clients can be spoofed.
  - Configure **AdMob Server-Side Verification (SSV)**: pass `custom_data={userId,episodeId}`, verify Google's **ECDSA `signature` + `key_id`** on `GET /api/unlocks/admob-ssv`, deduplicate on `transaction_id` to block replay attacks, and return `HTTP 200 OK` immediately.
  - Requires Expo Custom Dev Client (`eas build`) + HTTPS endpoint.
- **Web (`Google AdSense H5 / Ad Placement API`):**
  - Standard AdSense display banners do **not** provide rewarded video unlock callbacks.
  - For web rewarded unlocks, apply for **Google AdSense H5 Games / Ad Placement API** (requires an active approved AdSense account) or pair standard AdSense Display/In-Feed units with an **Ad-Supported Wait Timer / Daily Pass** on Web.

---

## 3. Google Play Store UGC & India DPDP Act Findings (Launch Blockers)
- **Google Play Store UGC Policy:**
  1. Creators must explicitly accept Terms **before** uploading content (implemented in Web Creator Enrollment; must also be enforced in Mobile `AccountScreen` / `CreatorScreen` enrollment).
  2. **Mandatory In-App Reporting:** Play Store reviewers reject UGC apps that lack an **in-app "Report Episode / Report Series"** button directly inside the mobile app (web-only links are flagged).
- **India DPDP Act:**
  - Standalone itemized privacy notice (device permission prompts do not count as consent), easy account deletion (`DELETE /api/auth/me` already built!), **Grievance Officer** contact in Privacy Policy, and **no behavioral/targeted ad tracking for minors (<18)**.

---

## 4. 18-Agent Action Matrix (Applying External Research to StoryLoom)

| Agent Group | Key Finding Applied to StoryLoom | Immediate Action |
| :--- | :--- | :--- |
| **01 Business & Growth** | 1 free episode is often too short; 2–3 free pilot episodes + max 2–3 ads/session prevents churn. | Let creators set `Ep 1–3` free by default; track D1/D7 cohort retention. |
| **02 UI/UX & 08 Mobile** | Play Store UGC requires **in-app Report Series/Episode** UI inside `SeriesDetailScreen`. | Add `"Report"` icon/modal on `SeriesDetailScreen` & Web series page. |
| **05 Backend & 07 Security** | Client-side ad unlock is spoofable; AdMob SSV requires ECDSA signature + `transaction_id` dedup. | Add `GET /api/unlocks/admob-ssv` endpoint + `transactionId` unique index on `UnlockRecord`. |
| **09 AI R&D** | AI micro-drama supply surge compresses RPM; differentiation requires **Auto-Dubbing** & **Consistency**. | Prioritize Phase 2 Hindi→Tamil/Telugu/English auto-dubbing to 3×–4× LTV per series. |
| **11 Performance & 12 DevOps** | Local disk `/uploads` fails on cloud autoscaling; video egress kills margins. | Move media to **Cloudflare R2** (zero egress) + CDN before Play Store launch. |
| **14 Legal & Compliance** | DPDP Act requires Grievance Officer + minor/targeted-ad disclosure + in-app UGC reporting. | Add Grievance Officer contact to seeded Privacy Policy + `POST /api/series/:id/report`. |
| **10 QA, 13 SRE, 15–18** | Production gate requires Sentry, real DB backups, SSV testing via AdMob Console, and CI. | Test SSV via AdMob SSV Testing Tool + `ngrok` before EAS `.aab` build. |
