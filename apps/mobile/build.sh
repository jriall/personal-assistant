#!/bin/sh
# Builds the everyday or development app on this computer, then uploads it to EAS
# for a link that installs it. Unlike EAS's own builds, there is no monthly limit.
set -eu

. ./release-checks.sh

profile="${1:-}"
case "$profile" in
  everyday | development) ;;
  *) fail "say which app: 'everyday' or 'development'." ;;
esac

export JAVA_HOME="${JAVA_HOME:-$HOME/.local/share/jdk-17}"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
command -v eas >/dev/null || fail "run this with 'pnpm release:android' or 'pnpm build:android'."
[ -x "$JAVA_HOME/bin/java" ] || fail 'Java is missing. See docs/android.md.'
[ -d "$ANDROID_HOME/platform-tools" ] ||
  fail 'the Android SDK is missing. See docs/android.md.'
check_committed
if [ "$profile" = everyday ]; then
  check_latest
  check_firebase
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

# Tells GitHub Actions which native code it may send updates for.
if [ "$profile" = everyday ]; then
  fingerprint=$(unzip -p "$apk" assets/fingerprint)
  variables='repos/{owner}/{repo}/actions/variables'
  gh api --silent --method PATCH "$variables/ANDROID_FINGERPRINT" \
    -f value="$fingerprint" 2>/dev/null ||
    gh api --silent --method POST "$variables" \
      -f name=ANDROID_FINGERPRINT -f value="$fingerprint" ||
    fail "the app was built, but updates will not be sent to it until the variable ANDROID_FINGERPRINT on GitHub is $fingerprint."
fi
