# Proposed New & Unique Features (`docs/PROPOSED_NEW_FEATURES.md`)

> **Approval Gate:** The ideas below were discovered by the **R&D, Marketing & Growth, and Product Strategy** agents. Per protocol, **none of these are implemented yet**—they require your explicit approval before development begins.

---

## 1. Cliffhanger Share-to-Unlock Loop (Viral Referral Engine)
- **What is New & Unique:** After finishing free Episode 1, viewers see an optional 4th unlock path: *"Share this series on WhatsApp / X — get +1 Bonus Daily Pass when a friend watches Ep 1."*
- **Why It Matters:** Turns every cliffhanger into a zero-CAC user acquisition loop, driving organic traffic to both Website and Mobile App.
- **Scope & Trade-offs:** Medium effort (referral token tracking on `/api/unlocks` + share card generator). Risk: mild referral farming (mitigated by 1 bonus pass/day cap and unique device/account check).

## 2. Interactive "Plot Twist" Creator Polls
- **What is New & Unique:** Creators can attach a 2-option poll at the end of an episode (e.g., *"Should Aarav open the 1994 parcel or burn it?"*) so viewers vote on where the next AI episode goes.
- **Why It Matters:** Creates strong community lock-in and gives AI storytellers real-time audience feedback before generating their next episode.
- **Scope & Trade-offs:** Low–Medium effort (1 new `Poll` model + inline widget below the video player). High retention upside.

## 3. Multi-Language AI Auto-Dubbing Pipeline (R&D Flagship)
- **What is New & Unique:** Creator uploads a single Hindi or English episode; StoryLoom's R&D audio pipeline generates synced Tamil, Telugu, Bengali, and English voice tracks.
- **Why It Matters:** 3×–4× addressable audience per uploaded series and creates a deep technical moat that YouTube/Reels don't offer out-of-the-box for indie AI creators.
- **Scope & Trade-offs:** High effort + GPU/API inference cost (Phase 2). Requires async job queue + per-minute cost budgeting.

## 4. Creator Revenue Share Ledger & Coin Packs (Monetization Expansion)
- **What is New & Unique:** Transparent Creator Earnings dashboard showing `Ad Unlocks × eCPM Share (e.g., 60%)` plus Phase 2 **StoryLoom Coins** (Razorpay/UPI on Web, IAP on Mobile) for ad-free bingeing.
- **Why It Matters:** Attracts top AI filmmakers exclusively to StoryLoom and adds direct recurring/transactional revenue alongside AdSense/AdMob.
- **Scope & Trade-offs:** Medium–High effort (requires payment gateway integration, tax/GST/TDS compliance, and payout thresholds).

## 5. Dedicated SEO Landing Pages (`/genres/[genre]` & `/creators/[handle]`)
- **What is New & Unique:** Server-rendered, SEO-optimized public pages for every genre and creator studio with rich OpenGraph cards and Schema.org `TVSeries` structured data.
- **Why It Matters:** Captures high-intent Google Search traffic (*"best AI mystery webseries"*, *"watch free AI short films"*) without paid ad spend.
- **Scope & Trade-offs:** Low effort, zero risk, high long-term organic growth impact.
