# Tests the release scripts with stand-ins for gcloud and curl:
#   bash .github/release/release.test.sh
set -euo pipefail

scripts=$(cd "$(dirname "$0")" && pwd)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
export STATE="$work/state.json"
mkdir "$work/bin"
export PATH="$work/bin:$PATH"

# Keeps one service as JSON. "traffic" is LATEST or the name of a version, as
# Cloud Run has it, and "commits" are the labels of each version.
cat > "$work/bin/gcloud" <<'FAKE'
#!/usr/bin/env bash
set -euo pipefail
change() { jq "$@" "$STATE" > "$STATE.new" && mv "$STATE.new" "$STATE"; }
command="$1 $2 $3"
name=$4
shift 4
case "$command" in
  'run services update')
    [[ "$*" == *--no-traffic* ]] || { echo 'would get traffic unchecked' >&2; exit 1; }
    commit=$(sed -E 's/.*commit=([^ ]+).*/\1/' <<< "$*")
    change '(if .traffic == "LATEST" then .traffic = .ready else . end)
      | .created += 1 | .image = $image' --arg image "$2"
    change '.commits["v\(.created)"] = $commit' --arg commit "$commit"
    [[ -z "${FAIL_START:-}" ]] || exit 1
    change '.ready = "v\(.created)"'
    ;;
  'run services update-traffic')
    for option in "$@"; do
      case "$option" in
        --clear-tags) change '.tagged = null' ;;
        --set-tags) ;;
        candidate=*) change '.tagged = $v' --arg v "${option#*=}" ;;
        --to-latest) change '.traffic = "LATEST"' ;;
        *) echo "unexpected: $option" >&2; exit 1 ;;
      esac
    done
    ;;
  'run services describe')
    if [[ "$*" == *latestCreatedRevisionName* ]]; then
      jq -r '"v\(.created)"' "$STATE"
    else
      jq '(if .traffic == "LATEST" then .ready else .traffic end) as $live
        | {status: {traffic: ([{revisionName: $live, percent: 100}]
          + if .tagged then [{revisionName: .tagged, tag: "candidate",
              url: "https://candidate.test"}] else [] end)}}' "$STATE"
    fi
    ;;
  'run revisions describe') jq -r '.commits[$v] // ""' --arg v "$name" "$STATE" ;;
  *) echo "unexpected: $command" >&2; exit 1 ;;
esac
FAKE
cat > "$work/bin/curl" <<'FAKE'
#!/usr/bin/env bash
address="${!#}"
jq -r '"\(.traffic) \(.tagged)"' "$STATE" >> "$STATE.checks"
echo "$address" >> "$STATE.addresses"
[[ -z "${FAIL_PATH:-}" || "$address" != *"$FAIL_PATH" ]]
FAKE
chmod +x "$work/bin/"*

fail() {
  echo "FAILED: $1" >&2
  jq . "$STATE" >&2
  exit 1
}
release() { bash "$scripts/release.sh" app "images/app:$1" "$1" /ready /page > /dev/null; }
live() { bash "$scripts/live-commit.sh" app; }
state() { jq -r "$1" "$STATE"; }
is_normal() { [[ "$(state .traffic)" == LATEST && "$(state .tagged)" == null ]]; }

echo '{"created": 1, "ready": "v1", "traffic": "LATEST", "tagged": null, "commits": {}}' > "$STATE"
[[ -z "$(live)" ]] || fail 'a version without a label should have no commit'

release aaa || fail 'a good release should succeed'
[[ "$(live)" == aaa ]] || fail 'a good release should go live'
is_normal || fail 'traffic should follow the latest version after a release'
[[ "$(sort -u "$STATE.checks")" == 'v1 v2' ]] ||
  fail 'the new version should be checked while the old one is live'
[[ "$(cat "$STATE.addresses")" == $'https://candidate.test/ready\nhttps://candidate.test/page' ]] ||
  fail 'every path should be checked at the new address'

for path in /ready /page; do
  if FAIL_PATH=$path release bbb; then fail "a failed check of $path should fail"; fi
  [[ "$(live)" == aaa ]] || fail 'a failed check should leave the old version live'
  [[ "$(state .tagged)" == null ]] || fail 'a failed check should remove the address'
done

if FAIL_START=1 release bbb; then fail 'a version that does not start should fail'; fi
[[ "$(live)" == aaa ]] || fail 'a version that does not start should not go live'

release bbb || fail 'running a failed release again should succeed'
[[ "$(live)" == bbb ]] || fail 'running a failed release again should go live'
is_normal || fail 'a release after a failed one should restore normal traffic'

release bbb || fail 'releasing the live version again should succeed'
[[ "$(live)" == bbb && "$(state .ready)" == "v$(state .created)" ]] ||
  fail 'releasing the live version again should replace it'

# Rolling back names a version.
jq '.traffic = "v2"' "$STATE" > "$STATE.new" && mv "$STATE.new" "$STATE"
[[ "$(live)" == aaa ]] || fail 'after a rollback, the earlier commit is live'
release ccc || fail 'a release after a rollback should succeed'
[[ "$(live)" == ccc ]] || fail 'a release after a rollback should go live'
is_normal || fail 'a release after a rollback should restore normal traffic'

echo 'All release tests passed'
