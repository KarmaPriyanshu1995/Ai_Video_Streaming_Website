# StoryLoom — 18-Agent Startup Roundtable & R&D Blueprint

> Convened via `00_ORCHESTRATOR.md` | Product: **StoryLoom (AI Video Webseries Platform — Web, Mobile App & Admin)**

---

## Stage 1: R&D, Market & Compliance Discovery Sprint

### 1. Business, Market & Growth Strategy (`01_BUSINESS_AND_PRODUCT.md`)
- **Vision**: Become the leading serialized storytelling destination where independent AI filmmakers publish episodic webseries and viewers binge for free via smart, non-intrusive ad unlocks.
- **Problem**: AI video creators currently post fragmented 30–60s clips on YouTube/Instagram Reels where serialized storylines get lost in algorithms and earn minimal RPM. Viewers want bingeable 2–5 minute episodic stories without upfront OTT subscriptions.
- **Target Audience (ICP)**:
  - **Viewers**: Mobile-first Gen-Z & Millennial drama/mystery/folklore binge-watchers (18–34, Tier 1–3 India & global diaspora) who prefer watching a 15–30s ad over paying ₹199/month.
  - **Creators**: AI filmmakers using Runway, Kling, Sora, Luma, and ElevenLabs who want a dedicated serialized home, episode-level analytics, and future revenue share.
- **Unique Selling Proposition (USP)**:
  1. **Episode-by-Episode Ad-Unlock Engine** (Rewarded Ad + Daily Free Pass + Wait Timer) — higher eCPM than standard display/banner ads.
  2. **Warm Editorial Reading/Viewing Experience** — calm, distraction-free daylight UI instead of noisy social feeds.
- **Monetization & Unit Economics (MVP → Phase 2)**:
  - **MVP (Phase 1)**: Google AdSense (Web Display + Rewarded/Interstitial) + Google AdMob (Mobile Rewarded Video + Banner). Rewarded video eCPM is typically 3×–5× higher than static banners.
  - **Phase 2**: Coin/Pass micro-transactions (Razorpay/UPI + Apple/Google IAP) for ad-free bingeing + **Creator Revenue Share (e.g., 50%–60% of net ad/coin revenue)** to attract top AI creators.
- **Growth & Viral Loops**:
  - **Cliffhanger Share Cards**: Episode 1 is always free; sharing a series link gives the referrer +1 bonus Daily Pass.
  - **Creator Attribution**: Every series displays the AI tools used (`Runway + ElevenLabs`, etc.) to attract the AI filmmaking community organically.

### 2. R&D & AI Differentiation (`09_AI_INTEGRATION.md`)
- **MVP R&D Focus**: Keep AI inference costs at **\$0** in Phase 1 while collecting real behavioral data (which genres, episode lengths, and cliffhangers convert best on ad unlocks).
- **Phase 2 Own AI Video Studio (R&D Roadmap)**:
  1. **Script-to-Storyboard Co-Pilot**: LLM generates consistent character sheets + scene-by-scene prompts.
  2. **Character Consistency Pipeline**: Reference-image / seed locking across episodes so characters look identical from Episode 1 to Episode 10.
  3. **Auto-Dubbing & Lip-Sync**: Generate Hindi, Tamil, Telugu, Bengali, and English audio tracks from one upload to 4× addressable audience.
  4. **AI Moderation Gate**: Pre-screen uploaded videos/thumbnails for policy compliance before Admin review.

### 3. Legal, Privacy & Store Compliance (`14_LEGAL_AND_COMPLIANCE.md`)
- **Indian DPDP Act & GDPR**: Add explicit consent notice for analytics/ads, a **Delete My Account & Data** endpoint/button before Play Store & App Store submission, and a Grievance Officer email in the Privacy Policy.
- **Copyright & AI Content**: Creators must check an originality & AI-disclosure attestation on upload; Admin Panel retains takedown/reject authority.
- **AdMob / AdSense Policy**: Never place "Watch Ad" buttons misleadingly close to video play controls; clearly label sponsored ad slots (`Advertisement`).

---

## Stage 2: Cross-Functional Debate & Trade-Off Log (All 18 Agents)

| Debate Topic | Conflicting Agents | Resolution / Decision (ADR) |
| :--- | :--- | :--- |
| **MVP Scope vs. AI Studio** | `01 Product` vs. `03 Architect` & `09 AI` | **ADR-001**: Defer GPU-heavy AI Video Studio & Payments to Phase 2. Ship MVP with Creator MP4 uploads + AdSense/AdMob unlocks first to validate demand with near-zero burn. |
| **Video Storage Cost** | `05 Backend` vs. `11 Performance` | **ADR-002**: Use local disk + HTTP Range streaming (`/api/episodes/stream/:filename`) for local MVP testing, behind an upload adapter ready to swap to **Cloudflare R2** (zero egress fees) in production. |
| **Visual Identity** | `02 Design` vs. `16 AI-Dev` | **ADR-003**: Enforce Warm Editorial Daylight (`#FAF8F5` Alabaster, `#C84B31` Terracotta, `#1E4E5F` Petrol, `Plus Jakarta Sans` + `Newsreader`) across Web, Admin, and Mobile. Zero dark/cyberpunk defaults. |
| **Ad-Unlock Abuse Prevention** | `07 Security` vs. `01 Growth` | **ADR-004**: Track unlocks server-side in `UnlockRecord` with `(userId, episodeId)` unique index and 24h `dailyPassLastUsedAt` enforcement. In Phase 2, add AdMob Server-Side Verification (SSV) callbacks. |
| **Mobile Ad SDK in Expo** | `08 Mobile` vs. `12 DevOps` | **ADR-005**: Abstract `AdMobSlot` and `RewardedAdSheet` so Expo Go works immediately with the 5s MVP sponsor preview, while EAS Custom Dev Client enables `react-native-google-mobile-ads` for Play Store / App Store builds. |

---

## Stage 3: Production Readiness & Next Action Plan

### Current MVP Status (Completed)
- **Backend API (`apps/api`)**: Express + Mongoose + JWT + RBAC + Multer + Range Streaming + Ad/Daily-Pass/Timer Unlocks + Admin Moderation (3/3 integration tests passing).
- **Website (`apps/web`)**: Next.js Public Viewer + Rewarded Ad Modal + AdSense Banner + Creator Studio (production build passing).
- **Admin Panel (`apps/admin`)**: Next.js Moderation + Creator Approvals + AdSense/AdMob Config (production build passing).
- **Mobile App (`apps/mobile`)**: React Native Expo app with Browse, Video Player, Rewarded Ad Sheet, Creator Studio, and Account tabs.

### Immediate Pre-Launch Checklist (Before Going Live)
1. **Database & Storage (`06`, `12`)**: Connect `MONGODB_URI` to MongoDB Atlas and swap local `uploads/` to Cloudflare R2 + CDN.
2. **Ad Monetization (`01`, `12`)**: Paste your live Google AdSense Publisher/Slot IDs & AdMob Unit IDs in `Admin → AdSense & AdMob Config`.
3. **Compliance (`14`, `07`)**: Add `/privacy`, `/terms`, and a self-service **Delete Account** button (`DELETE /api/auth/me`) before submitting `apps/mobile` to Google Play & Apple App Store.
4. **Observability (`13`)**: Wire Sentry crash/error tracking and PostHog/GA4 funnel events (`episode_started`, `ad_unlock_completed`, `series_published`).
