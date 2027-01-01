#!/bin/sh
# Sends the latest code to the everyday app, which loads it without being
# installed again. Stops if the app needs a new build instead. GitHub Actions runs
# this after each release, with the last build's fingerprint in BUILT_FINGERPRINT.
set -eu

. ./release-checks.sh

apk=builds/everyday.apk

# Starts again below, with the settings that EAS holds.
if [ "${1:-}" != with-settings ]; then
  command -v eas >/dev/null || fail "run this with 'pnpm update:android'."
  check_committed
  check_firebase
  if [ -z "${BUILT_FINGERPRINT:-}" ]; then
    command -v unzip >/dev/null || fail 'unzip is missing.'
    check_latest
    [ -f "$apk" ] ||
      fail "$apk is missing, so what the app was built from is not known. Run 'pnpm release:android'."
    # A build installs its own packages, but an update uses these.
    pnpm install --frozen-lockfile
  fi
  # EAS only applies these settings to builds. Without them, the update would
  # replace the everyday app with the development one.
  settings=$(node -p '
    Object.entries(require("./eas.json").build.everyday.env)
      .map(([name, value]) => `export ${name}="${value}"`)
      .join("\n")
  ')
  eval "$settings"
  # A local .env file is for the development app.
  export EXPO_NO_DOTENV=1
  exec eas env:exec --non-interactive production 'sh update.sh with-settings'
fi

[ -n "${EXPO_PUBLIC_GOOGLE_CLIENT_ID:-}" ] ||
  fail 'EXPO_PUBLIC_GOOGLE_CLIENT_ID is not set in EAS, so nobody could sign in.'

# A phone ignores an update for other native code, without an error.
built=${BUILT_FINGERPRINT:-$(unzip -p "$apk" assets/fingerprint 2>/dev/null)} ||
  fail "the last build cannot be updated. Run 'pnpm release:android'."
current=$(pnpm exec expo-updates runtimeversion:resolve --platform android |
  node -p 'JSON.parse(require("fs").readFileSync(0, "utf8")).runtimeVersion')
if [ "$built" != "$current" ] && [ -n "${GITHUB_OUTPUT:-}" ]; then
  # Expected after some changes, so it is not a failure there.
  echo 'Nothing was sent, because the app needs a new build.'
  echo 'result=needs-build' >> "$GITHUB_OUTPUT"
  exit
fi
[ "$built" = "$current" ] ||
  fail "native code or settings have changed since the last build. Run 'pnpm release:android'."

eas update --non-interactive --platform android --channel everyday \
  --environment production --message "$(git log -1 --format=%s)"
[ -z "${GITHUB_OUTPUT:-}" ] || echo 'result=sent' >> "$GITHUB_OUTPUT"

# So that Sentry can show the original code. The same as a build does.
if [ -n "${SENTRY_AUTH_TOKEN:-}" ]; then
  pnpm exec sentry-expo-upload-sourcemaps dist ||
    fail 'the update was sent, but its source maps were not.'
fi
