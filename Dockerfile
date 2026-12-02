# ==============================================================================
# GAT VenueDesk — Multi-Stage Production Dockerfile
# ==============================================================================

# ── Stage 1: Build Client (React PWA) & Server (TypeScript) ───────────────────
FROM node:22-alpine AS builder

WORKDIR /app

# Install root & client dependencies
COPY package.json package-lock.json ./
COPY client/package.json client/package-lock.json ./client/

RUN npm ci && npm --prefix client ci

# Copy application source (client/.env is excluded via .dockerignore)
COPY tsconfig.json ./
COPY server ./server
COPY client ./client

# Build frontend with same-origin relative /api base path
ARG VITE_API_URL=/api
ENV VITE_API_URL=$VITE_API_URL

RUN npm --prefix client run build && npm run build

# ── Stage 2: Production Runtime ───────────────────────────────────────────────
FROM node:22-alpine AS runner

WORKDIR /app

# su-exec for fixing bind-mount permissions then dropping to non-root node user,
# wget for Docker healthcheck, tzdata for Asia/Kolkata timezone support
RUN apk add --no-cache su-exec wget tzdata

ENV NODE_ENV=production
ENV TZ=Asia/Kolkata
ENV PORT=5000

# Install production server dependencies + tsx for admin CLI scripts (seed, init:indexes, user:set-email)
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm install --no-save tsx@^4.19.2 && npm cache clean --force

# Copy compiled server, compiled client SPA/PWA, static email assets, and admin scripts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/client/dist ./client/dist
COPY --from=builder /app/server/assets ./server/assets
COPY --from=builder /app/server/scripts ./server/scripts
COPY --from=builder /app/server/lib ./server/lib
COPY --from=builder /app/server/config ./server/config
COPY --from=builder /app/tsconfig.json ./tsconfig.json

# Install entrypoint and strip any Windows CRLF line endings
COPY docker/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN sed -i 's/\r$//' /usr/local/bin/docker-entrypoint.sh && chmod +x /usr/local/bin/docker-entrypoint.sh

EXPOSE 5000

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- "http://127.0.0.1:${PORT:-5000}/api/health" >/dev/null 2>&1 || exit 1

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
CMD ["node", "dist/server/index.js"]
