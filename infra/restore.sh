#!/bin/sh
# Loads a backup into the empty database at RESTORE_URL, and checks it against
# the numbers saved with it. Runs in the official PostgreSQL image; see
# docs/backups.md. restore-check.sh logs what this prints, but not its errors.
#   sh restore.sh <name>.dump
set -eu

fail() {
  echo "$1" >&2
  exit 1
}

dump=${1:?Give the path of the backup, which ends in .dump}
counts="${dump%.dump}.counts"
# Prisma's own setting, which PostgreSQL's tools reject.
url=$(printf %s "$RESTORE_URL" | sed -E 's/([?&])sslaccept=[^&]*(&|$)/\1/; s/[?&]$//')

query() { psql "$url" -X -At -F ' ' -v ON_ERROR_STOP=1 -c "$1"; }

[ -f "$dump" ] || fail "There is no $dump"
[ -s "$counts" ] || fail "There is no $counts, which is needed to check the backup"
# The names become part of a query.
if grep -qvE '^[a-z_]+ [0-9]+$' "$counts"; then fail "$counts is damaged"; fi

# So that the live database cannot be given by mistake.
tables=$(query "SELECT count(*) FROM pg_tables WHERE schemaname = 'public'")
[ "$tables" = 0 ] || fail 'The database is not empty, so nothing was restored'

pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d "$url" "$dump"
# Otherwise sessions that were signed out of since the backup would work again.
query 'DELETE FROM sessions' > /dev/null

restored=$(mktemp)
trap 'rm -f "$restored"' EXIT
query "$(awk '
  { printf "%sSELECT \047%s\047, count(*) FROM %s", (NR > 1 ? " UNION ALL " : ""), $1, $1 }
  END { print " ORDER BY 1" }
' "$counts")" > "$restored"
cat "$restored"

# The numbers are counted just before the backup is made, so it can have a few
# more records, but never fewer.
awk '
  NR == FNR { expected[$1] = $2; next }
  $1 == "event_mismatches" ? $2 > expected[$1] : $2 < expected[$1] {
    print "Wrong number of " $1 ": expected " expected[$1] ", restored " $2
    failed = 1
  }
  END { exit failed }
' "$counts" "$restored" || fail 'The backup was restored, but is not complete'

echo 'The backup was restored and its numbers are right'
