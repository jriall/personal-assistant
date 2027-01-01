# Tests needs-android-update.sh with a stand-in for eas and a small repository:
#   bash .github/release/needs-android-update.test.sh
set -euo pipefail

scripts=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/bin"
export PATH="$work/bin:$PATH"

# SENT is the commit of the last update, or empty if there has not been one.
cat > "$work/bin/eas" <<'FAKE'
#!/usr/bin/env bash
[[ -z "${FAIL_EAS:-}" ]] || exit 1
case "$1" in
  update:list) jq -n --arg sent "$SENT" '{currentPage: (if $sent == "" then [] else [{group: "g1"}] end)}' ;;
  update:view) jq -n --arg sent "$SENT" '[{group: "g1", gitCommitHash: (if $sent == "none" then null else $sent end)}]' ;;
  *) echo "unexpected: $1" >&2; exit 1 ;;
esac
FAKE
chmod +x "$work/bin/eas"

git init --quiet "$work/repo"
cd "$work/repo"
git remote add origin "$work/repo"
commit() {
  mkdir -p "$(dirname "$1")"
  echo "$RANDOM" >> "$1"
  git add .
  git -c user.name=test -c user.email=test@example.com commit --quiet --message "$1"
  git rev-parse HEAD
}

expect() {
  local expected=$1 result
  result=$(SENT=$2 bash "$scripts/needs-android-update.sh" 2> /dev/null)
  [[ "$result" == "send=$expected" ]] || {
    echo "FAILED: $3 (got '$result')" >&2
    exit 1
  }
}

first=$(commit apps/mobile/src/app.tsx)
expect true '' 'the first update should be sent'
expect true none 'an update without a commit should be replaced'
expect true 0123456789012345678901234567890123456789 'an update from an unknown commit should be replaced'
expect false "$first" 'the same commit should not be sent twice'

commit apps/api/src/main.ts > /dev/null
expect false "$first" 'a change to the API alone should send nothing'

shared=$(commit packages/shared/src/dates.ts)
expect true "$first" 'a change to shared code should be sent'

commit apps/api/src/main.ts > /dev/null
expect true "$first" 'a change that was missed should be sent with a later commit'
expect false "$shared" 'a change that was sent should not be sent again'

git checkout --quiet "$first"
expect false "$shared" 'an older commit should not replace a newer one'

if FAIL_EAS=1 SENT='' bash "$scripts/needs-android-update.sh" > /dev/null 2>&1; then
  echo 'FAILED: a failure of EAS should not be hidden' >&2
  exit 1
fi
echo 'All passed.'
