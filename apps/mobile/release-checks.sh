# What `build.sh` and `update.sh` check before they start. Not run by itself.

fail() {
  echo "Stopped: $1" >&2
  exit 1
}

check_committed() {
  [ -z "$(git status --porcelain)" ] || fail 'there are uncommitted changes.'
}

check_latest() {
  # The everyday app must only hold what has been merged.
  git fetch --quiet origin master
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/master)" ] ||
    fail "this is not the latest master. Run 'git switch master && git pull'."
}

check_firebase() {
  # Firebase's settings, for push notifications. They are not in the repository,
  # and EAS does not give files that it holds to this computer.
  export GOOGLE_SERVICES_JSON="$PWD/google-services.json"
  [ -f "$GOOGLE_SERVICES_JSON" ] ||
    fail 'google-services.json is missing. See docs/android.md.'
}
