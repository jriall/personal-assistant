#!/bin/sh
# Sends the source maps of a finished build to Sentry, so that it can show the
# original code, then deletes them. Does nothing if Sentry is not set up.
set -eu
cd "$(dirname "$0")/.."

if [ -n "${NEXT_PUBLIC_SENTRY_DSN:-}" ]; then
  : "${SENTRY_ORG:?is needed to upload source maps}"
  : "${SENTRY_PROJECT:?is needed to upload source maps}"
  : "${SENTRY_AUTH_TOKEN:?is needed to upload source maps}"
  # Gives each script and its map the same ID, which links errors to them.
  pnpm exec sentry-cli sourcemaps inject .next/static
  pnpm exec sentry-cli sourcemaps upload --strict .next/static
fi
find .next/static -name '*.map' -delete
