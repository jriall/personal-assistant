#!/bin/sh
# Builds the everyday app with EAS. Every build counts towards a monthly limit,
# so this first makes sure that it would build what has been merged.
set -eu

fail() {
  echo "Not building: $1" >&2
  exit 1
}

command -v eas >/dev/null || fail "install EAS with 'npm install -g eas-cli'."
[ -z "$(git status --porcelain)" ] || fail 'there are uncommitted changes.'
git fetch --quiet origin master
[ "$(git rev-parse HEAD)" = "$(git rev-parse origin/master)" ] ||
  fail "this is not the latest master. Run 'git switch master && git pull'."

exec eas build --platform android --profile everyday "$@"
