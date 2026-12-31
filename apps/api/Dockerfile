# ── Stage 1: install production deps ─────────────────────────────────────────
FROM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev

# ── Stage 2: production image ─────────────────────────────────────────────────
FROM node:20-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Non-root user for least-privilege runtime
RUN addgroup -S nodejs && adduser -S nodeapp -G nodejs

COPY --from=deps /app/node_modules ./node_modules
COPY src/ ./src/
COPY package.json ./

# Uploads volume mount-point; created here so permissions are correct
RUN mkdir -p uploads/videos uploads/covers uploads/ads \
    && chown -R nodeapp:nodejs uploads

USER nodeapp

EXPOSE 5001

HEALTHCHECK --interval=30s --timeout=5s --start-period=15s \
  CMD wget -qO- http://localhost:${PORT:-5001}/api/health || exit 1

CMD ["node", "--import", "./src/telemetry.js", "src/server.js"]
