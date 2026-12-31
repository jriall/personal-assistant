#!/bin/sh
# Builds the everyday or development app on this computer, then uploads it to EAS
# for a link that installs it. Unlike EAS's own builds, there is no monthly limit.
set -eu

fail() {
  echo "Not building: $1" >&2
  exit 1
}

profile="${1:-}"
case "$profile" in
  everyday | development) ;;
  *) fail "say which app: 'everyday' or 'development'." ;;
esac

export JAVA_HOME="${JAVA_HOME:-$HOME/.local/share/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
command -v eas >/dev/null || fail "install EAS with 'npm install -g eas-cli'."
[ -x "$JAVA_HOME/bin/java" ] || fail 'Java is missing. See docs/android.md.'
[ -d "$ANDROID_HOME/platform-tools" ] ||
  fail 'the Android SDK is missing. See docs/android.md.'
[ -z "$(git status --porcelain)" ] || fail 'there are uncommitted changes.'

# The everyday app must only hold what has been merged.
if [ "$profile" = everyday ]; then
  git fetch --quiet origin master
  [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/master)" ] ||
    fail "this is not the latest master. Run 'git switch master && git pull'."
  # Firebase's settings, for push notifications. They are not in the repository,
  # and EAS does not give files that it holds to builds on this computer.
  export GOOGLE_SERVICES_JSON="$PWD/google-services.json"
  [ -f "$GOOGLE_SERVICES_JSON" ] ||
    fail 'google-services.json is missing. See docs/android.md.'
fi

# Reuses what earlier builds compiled, and leaves room for other programs.
export GRADLE_OPTS="${GRADLE_OPTS:-} -Dorg.gradle.caching=true -Dorg.gradle.workers.max=6"
# Only the kind of processor that phones have. The default is four kinds.
export ORG_GRADLE_PROJECT_reactNativeArchitectures="${ANDROID_ARCHITECTURES:-arm64-v8a}"

mkdir -p builds
apk="$PWD/builds/$profile.apk"
# So that a failed build cannot upload the last one.
rm -f "$apk"
nice eas build --local --non-interactive --platform android \
  --profile "$profile" --output "$apk"

echo "Built $apk"
eas upload --non-interactive --platform android --build-path "$apk"
