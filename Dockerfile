# syntax=docker/dockerfile:1
# Self-hosted Node 24 image. Postgres, Redis, and Inngest are external; drizzle
# migrations and their runner ship in the image for a one-off migration service.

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
ARG NEXT_PUBLIC_BETTER_AUTH_URL=
ARG BETTER_AUTH_SECRET=build-only-placeholder-at-least-32-characters
ARG DATABASE_URL=postgresql://build:build@127.0.0.1:5432/build
ARG GOOGLE_SITE_VERIFICATION=
# Optional build-time values: public branding, client-inlined NEXT_PUBLIC_*,
# geo header, and CSP/storage origins used when generating headers.
ARG REQUO_PRODUCT_NAME=
ARG NEXT_PUBLIC_REQUO_PRODUCT_NAME=
ARG NEXT_PUBLIC_REQUO_TRIAL_DAYS=
ARG NEXT_PUBLIC_SUPABASE_URL=
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=
ARG NEXT_PUBLIC_TURNSTILE_SITE_KEY=
ARG NEXT_PUBLIC_VAPID_PUBLIC_KEY=
ARG NEXT_PUBLIC_SENTRY_DSN=
ARG GEO_COUNTRY_HEADER=
ARG REQUO_STORAGE_DRIVER=
ARG REQUO_REALTIME_DRIVER=
ARG S3_ENDPOINT=
ARG S3_BUCKET=
ARG S3_REGION=
ARG S3_FORCE_PATH_STYLE=
ARG REQUO_CSP_SCRIPT_SRC=
ARG REQUO_CSP_CONNECT_SRC=
ARG REQUO_CSP_FRAME_SRC=
ARG REQUO_CSP_STYLE_SRC=
ARG REQUO_CSP_IMG_SRC=
ENV REQUO_DEPLOYMENT_MODE=$REQUO_DEPLOYMENT_MODE \
    BETTER_AUTH_URL=$BETTER_AUTH_URL \
    NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL \
    NEXT_PUBLIC_BETTER_AUTH_URL=$NEXT_PUBLIC_BETTER_AUTH_URL \
    BETTER_AUTH_SECRET=$BETTER_AUTH_SECRET \
    DATABASE_URL=$DATABASE_URL \
    GOOGLE_SITE_VERIFICATION=$GOOGLE_SITE_VERIFICATION \
    REQUO_PRODUCT_NAME=$REQUO_PRODUCT_NAME \
    NEXT_PUBLIC_REQUO_PRODUCT_NAME=$NEXT_PUBLIC_REQUO_PRODUCT_NAME \
    NEXT_PUBLIC_REQUO_TRIAL_DAYS=$NEXT_PUBLIC_REQUO_TRIAL_DAYS \
    NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
    NEXT_PUBLIC_TURNSTILE_SITE_KEY=$NEXT_PUBLIC_TURNSTILE_SITE_KEY \
    NEXT_PUBLIC_VAPID_PUBLIC_KEY=$NEXT_PUBLIC_VAPID_PUBLIC_KEY \
    NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN \
    GEO_COUNTRY_HEADER=$GEO_COUNTRY_HEADER \
    REQUO_STORAGE_DRIVER=$REQUO_STORAGE_DRIVER \
    REQUO_REALTIME_DRIVER=$REQUO_REALTIME_DRIVER \
    S3_ENDPOINT=$S3_ENDPOINT \
    S3_BUCKET=$S3_BUCKET \
    S3_REGION=$S3_REGION \
    S3_FORCE_PATH_STYLE=$S3_FORCE_PATH_STYLE \
    REQUO_CSP_SCRIPT_SRC=$REQUO_CSP_SCRIPT_SRC \
    REQUO_CSP_CONNECT_SRC=$REQUO_CSP_CONNECT_SRC \
    REQUO_CSP_FRAME_SRC=$REQUO_CSP_FRAME_SRC \
    REQUO_CSP_STYLE_SRC=$REQUO_CSP_STYLE_SRC \
    REQUO_CSP_IMG_SRC=$REQUO_CSP_IMG_SRC
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN npm run build

FROM node:24-bookworm-slim AS runner
WORKDIR /app
ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    HOSTNAME=0.0.0.0 \
    PORT=3000 \
    LOCAL_STORAGE_ROOT=/data/storage
# Next.js standalone output: server.js plus traced production dependencies.
COPY --from=builder /app/.next/standalone ./
COPY --from=builder /app/.next/static ./.next/static
COPY --from=builder /app/public ./public
COPY --from=builder /app/config ./config
COPY --from=builder /app/drizzle ./drizzle
COPY --from=builder /app/scripts/migrate-db.mjs ./scripts/migrate-db.mjs
# Migration runner packages are not imported by the app, so Next leaves them
# out of standalone's traced node_modules.
COPY --from=builder /app/node_modules/drizzle-orm ./node_modules/drizzle-orm
COPY --from=builder /app/node_modules/postgres ./node_modules/postgres
# Next can copy build-time env files into standalone; never bake them in.
RUN rm -f .env .env.local .env.production .env.development .env.development.local .env.production.local
RUN mkdir -p /data/storage && chown -R node:node /app /data
USER node
EXPOSE 3000
HEALTHCHECK --interval=15s --timeout=5s --start-period=15s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]
