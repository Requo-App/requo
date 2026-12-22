# syntax=docker/dockerfile:1
# Self-hosted Node 24 image. Postgres, Redis, Inngest, and migrations are external.

FROM node:24-bookworm-slim AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

FROM node:24-bookworm-slim AS builder
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1
# Build-time placeholders; pass real public values with --build-arg when they
# are inlined into the client bundle (NEXT_PUBLIC_*) or static metadata.
ARG REQUO_DEPLOYMENT_MODE=self-hosted
ARG BETTER_AUTH_URL=http://localhost:3000
ARG NEXT_PUBLIC_APP_URL=http://localhost:3000
ARG BETTER_AUTH_SECRET=build-only-placeholder-at-least-32-characters
ARG DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
# Optional public branding/geo values baked into static output when provided.
ARG REQUO_PRODUCT_NAME=
ARG NEXT_PUBLIC_REQUO_PRODUCT_NAME=
ARG GEO_COUNTRY_HEADER=
ENV REQUO_DEPLOYMENT_MODE=$REQUO_DEPLOYMENT_MODE \
    BETTER_AUTH_URL=$BETTER_AUTH_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    BETTER_AUTH_SECRET=$BETTER_AUTH_SECRET \
    DATABASE_URL=$DATABASE_URL \
    REQUO_PRODUCT_NAME=$REQUO_PRODUCT_NAME \
    NEXT_PUBLIC_REQUO_PRODUCT_NAME=$NEXT_PUBLIC_REQUO_PRODUCT_NAME \
    GEO_COUNTRY_HEADER=$GEO_COUNTRY_HEADER
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    LOCAL_STORAGE_ROOT=/data/storage
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
RUN npx playwright install --with-deps chromium
COPY --from=builder /app/.next ./.next
COPY --from=builder /app/public ./public
COPY --from=builder /app/config ./config
COPY --from=builder /app/next.config.ts ./next.config.ts
COPY --from=builder /app/lib/billing/geo-header.mjs ./lib/billing/geo-header.mjs
COPY --from=builder /app/lib/security/csp.ts ./lib/security/csp.ts
RUN mkdir -p /data/storage && chown -R node:node /app /data /ms-playwright
USER node
EXPOSE 3000
CMD ["npm", "run", "start"]
