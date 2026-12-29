# Production images. Choose one with --target: api, migrate or web.

# Keep on the same major version as .nvmrc.
FROM node:24-slim AS base

# Prisma's migration engine needs OpenSSL. Which engine is downloaded depends on
# the OpenSSL version found, so installing and running must both use this stage.
FROM base AS openssl
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

FROM openssl AS workspace
ENV NEXT_TELEMETRY_DISABLED=1
WORKDIR /repo
RUN corepack enable
# Downloads packages using only the lockfile, so that this layer is reused until
# dependencies change.
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ patches/
RUN pnpm fetch
COPY . .

FROM workspace AS install-api
RUN pnpm --filter @personal-assistant/api install --frozen-lockfile --prefer-offline

FROM install-api AS build-api
RUN pnpm --filter @personal-assistant/api build
# Scripts are skipped because postinstall needs the Prisma CLI, which is a
# development dependency. The generated client is already compiled into dist.
RUN pnpm --filter @personal-assistant/api deploy --prod --ignore-scripts /out

# Only Prisma's own packages, so this does not wait for all of the others.
FROM openssl AS build-migrate
WORKDIR /repo
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY patches/ patches/
COPY packages/migrate/package.json packages/migrate/
RUN pnpm --filter @personal-assistant/migrate deploy --prod /out

FROM workspace AS build-web
RUN pnpm --filter "@personal-assistant/web..." install --frozen-lockfile --prefer-offline
# Settings for reporting errors, which are all optional and not secret.
ARG NEXT_PUBLIC_SENTRY_DSN NEXT_PUBLIC_RELEASE SENTRY_ORG SENTRY_PROJECT
RUN pnpm --filter @personal-assistant/web build
# Only this step can read the token, which is not kept in the image.
RUN --mount=type=secret,id=sentry-auth-token,env=SENTRY_AUTH_TOKEN \
  sh apps/web/scripts/upload-source-maps.sh

# Applies database migrations, then exits. Kept apart from the API so that the
# API does not ship the Prisma CLI or change the schema when it starts.
FROM openssl AS migrate
WORKDIR /app
COPY --from=build-migrate /out ./
COPY apps/api/prisma.config.ts ./
COPY apps/api/prisma ./prisma
USER node
CMD ["node_modules/.bin/prisma", "migrate", "deploy"]

FROM base AS api
ENV NODE_ENV=production
# Gives memory back to the system as soon as an image has been processed.
# Otherwise a few large ones in a row would use all that Cloud Run allows.
ENV MALLOC_ARENA_MAX=2 MALLOC_MMAP_THRESHOLD_=131072 MALLOC_TRIM_THRESHOLD_=131072
WORKDIR /app
COPY --from=build-api /out ./
USER node
EXPOSE 3001
# Errors then say where they happened in the TypeScript.
CMD ["node", "--enable-source-maps", "dist/main.js"]

FROM base AS web
# Without HOSTNAME, Next.js listens on the container's own name only.
ENV HOSTNAME=0.0.0.0 PORT=3000
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1
WORKDIR /app
COPY --from=build-web /repo/apps/web/.next/standalone ./
COPY --from=build-web /repo/apps/web/.next/static ./apps/web/.next/static
USER node
EXPOSE 3000
CMD ["node", "apps/web/server.js"]
