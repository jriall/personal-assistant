#!/bin/sh
# Restores the latest backup in BACKUP_DIR into a temporary database, which only
# exists while this runs. Runs in the official PostgreSQL image, as root; see
# restore-check.tf. RESTORE_SCRIPT holds restore.sh.
set -eu

fail() {
  echo "$1" >&2
  exit 1
}

# The numbers are saved after the backup itself, so it is complete.
counts=$(find "$BACKUP_DIR" -name '*.counts' | sort | tail -n 1)
[ -n "$counts" ] || fail 'There are no backups'
name=$(basename "$counts" .counts)
echo "Checking $name.dump"

# Names start with the time, so they can be compared as text.
oldest=$(date -u -d "@$(($(date +%s) - 2 * 60 * 60))" +%Y-%m-%dT%H%M%SZ)
[ "$(printf '%s\n' "$oldest" "$name" | sort | head -n 1)" = "$oldest" ] ||
  fail 'The latest backup is more than 2 hours old'

work=$(mktemp -d)
cp "$BACKUP_DIR/$name.dump" "$BACKUP_DIR/$name.counts" "$work"
chown postgres "$work"

# PostgreSQL refuses to run as root. Nothing outside can connect to it.
gosu postgres initdb -D "$work/data" > /dev/null
gosu postgres pg_ctl -D "$work/data" -o "-k $work -c listen_addresses=" -l "$work/log" -w start > /dev/null
trap 'gosu postgres pg_ctl -D "$work/data" -m immediate stop > /dev/null' EXIT
export PGHOST="$work" PGUSER=postgres
createdb restored

# PostgreSQL's errors can repeat what the user wrote, so they are not logged.
RESTORE_URL='postgresql:///restored' sh -c "$RESTORE_SCRIPT" restore.sh "$work/$name.dump" 2> /dev/null ||
  fail 'The backup could not be restored, or is not complete. To see why, restore it by hand: see docs/backups.md'
