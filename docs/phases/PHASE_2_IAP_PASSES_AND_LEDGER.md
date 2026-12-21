# Phase 2: Flexible IAP, Pro-Rata Creator Pools, HLS CDN & H3 Geofencing

> **Status:** **Architected & Ready to Build**  
> **Core Goal:** Scale revenue with Apple/Google IAP, Binge Passes, secure HLS streaming, and hyper-local polygon geofencing.

---

## 1. Flexible In-App Purchases & Binge Passes
- **Mobile Store Compliance:** Integrate **RevenueCat (`react-native-purchases`)** for Apple StoreKit 2 & Google Play Billing + *Restore Purchases* (keeping Razorpay/Stripe strictly on Web).
- **Micro-Coin Packs:** `₹10 (20 Coins)`, `₹29 (65 Coins)`, `₹50 (120 Coins)` for single-episode ad-free unlocks (`10 Coins/episode`).
- **Time-Bound Binge Passes (`UserPass`):**
  - **24-Hour Weekend Pass (`₹29`):** Unlimited ad-free streaming for 24 hours.
  - **Monthly VIP Pass (`₹149`):** Ad-free streaming + 24h early episode access + offline downloads.
- **Refund Clawbacks:** Store/Razorpay webhooks verify raw-body HMAC/JWS and automatically transition refunded unlocks to `REVOKED_REFUND`, reversing unsettled `CreatorLedger` credits.

## 2. Unified 3-Way Revenue Split & Pro-Rata Watch-Time Pool
- **Ad Revenue (`Direct + AdMob`):** **55%** Creator / **15%** Viewer Reserve Pool / **30%** Platform.
- **Coins & Binge Passes (after store/gateway fees):** **60%** Creator / **10%** Viewer Reserve Pool / **30%** Platform.
- **02:00 UTC Pro-Rata Settlement Cron:** Distributes each subscriber's amortized daily pass pool across creators proportionally by verified watch-minutes (`1 pt/min`) and episode completions (`30 pts/completion`).
- **Creator KYC & Tax Payouts:** PAN + UPI/bank penny-drop verification, TDS withholding (Sec. 194O / 194J), GST compliance, and 7-day pending-to-cleared escrow holds.

## 3. Media Security, HLS Streaming & High-Throughput Ingestion
- **Cloudflare R2 + HLS (`.m3u8`) CDN:** Replace local disk `/uploads` MP4s with adaptive bitrate ladders (`360p/720p/1080p`), signed playback URLs (`<= 15m` TTL), and live Google ECDSA verification on `/api/unlocks/admob-ssv`.
- **Redis Streams + BullMQ:** Coalesce high-volume Reels likes/views/ad impressions (`HINCRBY`) before MongoDB `bulkWrite`, preventing write-lock saturation at 10,000+ concurrent viewers.
- **Reserve-Pool Damper & Trust Score (`T_u`):** Enforce $s_d = \min(1, M_{\max,d} / \sum \text{Raw}_u)$ and shadow-throttle (`T_u < 40` → `0` points) to prevent bot-pod drain.

## 4. Hyper-Local H3 Geofencing & Ad Auction
- **Map Pin, Radius (500m–10km) & GeoJSON Polygon:** Precompute **Uber H3** (`res-7` & `res-9`) cells via `h3-js`; mobile resolves H3 cells on-device (zero background GPS drain).
- **eCPM Auction & Mediation:** Unify `CPM`, `CPC`, `CPV` bids into normalized eCPM against the AdMob/AdSense floor price, plus optional 72-hour foot-traffic attribution.
