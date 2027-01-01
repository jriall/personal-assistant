# Prints code=false if only documentation changed since $BEFORE, or since the
# target branch for a pull request, which GitHub checks out already merged. Prints
# android=true if anything that the Android app is made from changed.
set -euo pipefail

if [[ -n "${BEFORE:-}" ]]; then
  # A push can hold several commits. Only if it is missing, because this would
  # cut off the history of a full copy.
  git cat-file -e "$BEFORE^{commit}" 2> /dev/null ||
    git fetch --quiet --depth=1 origin "$BEFORE"
else
  BEFORE=HEAD^1
fi

# Without --no-renames, code moved into docs would only show its new name.
files=$(git diff --name-only --no-renames "$BEFORE" HEAD)

# Anything unexpected, such as no files at all, counts as code.
if grep --quiet --invert-match --extended-regexp '^(docs/.+|[^/]+\.md)$' <<< "$files"; then
  echo code=true
else
  echo code=false
fi

if grep --quiet --extended-regexp '^(apps/mobile/|packages/(shared|api-client)/|\.github/|package\.json$|pnpm-)' <<< "$files"; then
  echo android=true
else
  echo android=false
fi
