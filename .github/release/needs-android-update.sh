# Prints send=true if this commit has something that the last update to the
# Android app did not. Compares with what was really sent, so that a commit whose
# update failed, or needed a new build, is not forgotten. Run in apps/mobile.
set -euo pipefail

scripts=$(cd "$(dirname "$0")" && pwd)

group=$(eas update:list --branch everyday --platform android --limit 1 --json --non-interactive |
  jq --raw-output '.currentPage[0].group // empty')
if [[ -z "$group" ]]; then
  echo 'Nothing has been sent yet.' >&2
  echo send=true
  exit
fi
sent=$(eas update:view "$group" --json | jq --raw-output '.[0].gitCommitHash // empty')
echo "The last update was from ${sent:-an unknown commit}." >&2

if [[ -z "$sent" ]] || ! git cat-file -e "$sent^{commit}" 2> /dev/null; then
  echo send=true
elif git merge-base --is-ancestor HEAD "$sent"; then
  # Releases can finish in a different order from the commits.
  echo 'That is this commit or a newer one.' >&2
  echo send=false
else
  BEFORE=$sent bash "$scripts/../actions/changes/compare.sh" | sed -n 's/^android=/send=/p'
fi
