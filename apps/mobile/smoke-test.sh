#!/usr/bin/env bash
# Opens the development app on the Android device or emulator that is connected,
# and fails if it does not reach the sign-in screen without errors. Tests run in
# Node, so nothing else runs the code on the phone's own JavaScript engine.
set -euo pipefail

apk=$(realpath "$1")
cd "$(dirname "$0")"
app=com.jriall.personalassistant.dev
results=$PWD/smoke-test
mkdir -p "$results"

pnpm exec expo start --dev-client --localhost > "$results/metro.log" 2>&1 &
metro=$!

finish() {
  status=$?
  if [ "$status" != 0 ]; then
    adb exec-out screencap -p > "$results/screen.png" || true
    adb logcat -d > "$results/device.log" || true
    echo '--- The end of the development server log'
    tail -n 60 "$results/metro.log"
  fi
  kill "$metro" 2> /dev/null || true
  exit "$status"
}
trap finish EXIT

fail() {
  echo "Failed: $1" >&2
  exit 1
}

check_errors() {
  # What the app logs as an error, including while its code is loading.
  if grep --quiet 'ERROR ' "$results/metro.log"; then
    fail 'the app reported an error.'
  fi
  if adb logcat -d -b crash | grep --quiet "$app"; then
    fail 'the app crashed.'
  fi
}

# With every permission, because Android 17 asks about nearby devices as it opens.
adb install -r -g "$apk"
adb logcat -c
# The app loads its code from this computer, as it does on the phone.
adb reverse tcp:8081 tcp:8081
timeout 60 sh -c 'until curl -fs localhost:8081/status; do sleep 1; done' ||
  fail 'the development server did not start.'
echo
adb shell am start -W -a android.intent.action.VIEW \
  -d "'personal-assistant-dev://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081&disableOnboarding=1'" \
  "$app"

for _ in $(seq 45); do
  check_errors
  # Fails while the screen is still changing.
  adb shell 'rm -f /sdcard/screen.xml; uiautomator dump /sdcard/screen.xml; cat /sdcard/screen.xml' \
    > "$results/screen.xml" 2>&1 || true
  if grep --quiet 'Sign in to continue' "$results/screen.xml"; then
    # For anything that goes wrong just after the screen appears.
    sleep 3
    check_errors
    adb shell pidof "$app" > /dev/null || fail 'the app closed.'
    echo 'The app opened on the sign-in screen without errors.'
    exit 0
  fi
  # Expo's menu for developers opens over the app the first time.
  if grep --quiet 'Toggle element inspector' "$results/screen.xml"; then
    adb shell input keyevent KEYCODE_BACK
  fi
  sleep 2
done
fail 'the sign-in screen did not appear.'
