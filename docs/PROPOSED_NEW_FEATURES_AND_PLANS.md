# Proposed New & Unique Features and Strategic Plans (`docs/PROPOSED_NEW_FEATURES_AND_PLANS.md`)

> **Approval Gate:** Per `00_ORCHESTRATOR.md`, these **brand-new features and strategic plans** are documented here for your review. **None are implemented yet**—reply with the numbers you approve to kick off execution.

---

## A. Brand-New Unique Features
1. **Cliffhanger Share-to-Unlock Loop (Viral Referral Engine)**
   - *Concept:* After finishing free Episode 1, viewers can share the series on WhatsApp/X to earn `+1 Bonus Daily Pass` when a friend watches Episode 1.
   - *Impact:* Near-zero CAC viral growth across both Website and Mobile App.
   - *Trade-offs:* Medium effort; requires referral token tracking + 1/day anti-abuse cap.

2. **Interactive "Plot Twist" Creator Polls**
   - *Concept:* Creators attach a 2-option poll at the end of an episode so viewers vote on the storyline of the next AI-generated episode.
   - *Impact:* High community retention and creator stickiness.
   - *Trade-offs:* Low–Medium effort (`Poll` schema + inline player widget).

3. **Multi-Language AI Auto-Dubbing Pipeline (R&D Flagship)**
   - *Concept:* Creators upload 1 Hindi/English episode; StoryLoom generates synced Tamil, Telugu, Bengali, and English audio tracks.
   - *Impact:* 3×–4× addressable audience per series; strong moat vs. YouTube/Reels.
   - *Trade-offs:* High effort + Phase 2 GPU/API cost; requires async job queue.

## B. New Strategic Plans & Business Lines
4. **Creator Revenue Share & StoryLoom Coins (Monetization Plan)**
   - *Concept:* 60/40 creator ad-unlock revenue split + Phase 2 Coin Packs (Razorpay/UPI on Web, Apple/Google IAP on Mobile) for ad-free bingeing.
   - *Impact:* Attracts top AI filmmakers exclusively and adds direct transactional revenue.
   - *Trade-offs:* Medium–High effort; requires payout thresholds and Indian tax/GST/TDS compliance.

5. **Programmatic SEO & Creator Portfolio Micro-Sites (`/genres/[genre]` & `/creators/[handle]`)**
   - *Concept:* Dedicated, Schema.org `TVSeries`-annotated landing pages for every genre and creator studio.
   - *Impact:* Captures organic Google Search traffic without paid ad spend.
   - *Trade-offs:* Low effort, zero risk.

---

## C. Cinema-First & Monetization Expansion Proposals (Awaiting Your Approval)
6. **Full Cinema-Dark Theme Toggle + Poster Ambient Glow**
   - *Concept:* Switchable (or Cinema-default) obsidian dark mode (`#0B0B0F`) with dynamic ambient backdrop glow extracted from the active series poster + hover-preview video trailers.
   - *Trade-offs:* Low–Medium effort; changes visual direction from the current Warm Alabaster Daylight theme—needs your confirmation on Light vs. Cinema-Dark default.

7. **Watch-Time Pool + Pay-Per-Episode Coins + "Fund Next Episode" Crowdfunding**
   - *Concept:* 3-stream creator monetization (Watch-time pool per 1,000 mins, Coin micro-payments for finale/early-access episodes, and direct viewer tips to fund the next episode).
   - *Trade-offs:* High effort (requires Razorpay/UPI + Apple/Google IAP + wallet ledger + TDS/GST payout rules).

8. **AI Trailers & Reels Vertical Feed + Creator Channel Storefronts**
   - *Concept:* Swipeable 30s AI trailer feed linking directly to *"Watch Full Episode"*, plus dedicated `/channel/[id]` creator storefronts with subscribe/support CTAs and timestamped scene reactions.
   - *Trade-offs:* Medium effort; requires 9:16 teaser upload field and follower subscription model.
