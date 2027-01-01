#!/bin/sh
# Tests restore-check.sh. backup.test.sh tests restoring itself, with the real
# tables. From the repository root:
#   docker run --rm -v "$PWD:/repo:ro" -w /repo postgres:18-alpine sh infra/restore-check.test.sh
set -eu

fail() {
  echo "FAILED: $1" >&2
  exit 1
}

work=$(mktemp -d)
chown postgres "$work"
gosu postgres initdb -D "$work/data" > /dev/null
gosu postgres pg_ctl -D "$work/data" -o "-k $work -c listen_addresses=" -l "$work/log" -w start > /dev/null
trap 'gosu postgres pg_ctl -D "$work/data" -m immediate stop > /dev/null' EXIT

app() { psql -h "$work" -U postgres -qX -v ON_ERROR_STOP=1 app "$@"; }
# Saves a backup from this many minutes ago, with this many tasks expected.
save() {
  name=$(date -u -d "@$(($(date +%s) - $1 * 60))" +%Y-%m-%dT%H%M%SZ)
  pg_dump -h "$work" -U postgres --format=custom --file="$BACKUP_DIR/$name.dump" app
  echo "tasks $2" > "$BACKUP_DIR/$name.counts"
}
new_folder() { BACKUP_DIR=$(mktemp -d) && export BACKUP_DIR; }
# As in restore-check.tf.
check() {
  RESTORE_SCRIPT=$(cat infra/restore.sh) sh -c "$(cat infra/restore-check.sh)" > "$work/output" 2>&1
}
says() { grep -qF "$1" "$work/output" || { cat "$work/output" >&2; fail "it should say: $1"; }; }

createdb -h "$work" -U postgres app
app -c "CREATE TABLE sessions (id int); CREATE TABLE tasks (title text);
  INSERT INTO tasks VALUES ('Private words')"

new_folder
if check; then fail 'no backups should fail'; fi
says 'There are no backups'

save 125 1
if check; then fail 'an old backup should fail'; fi
says 'more than 2 hours old'

save 30 1
check || { cat "$work/output" >&2; fail 'a good backup should pass'; }
says "Checking $name.dump"
says 'its numbers are right'

# Only the latest one is checked.
save 20 2
if check; then fail 'a backup with too few records should fail'; fi
says 'Wrong number of tasks: expected 2, restored 1'

# One that is still being saved has no numbers yet.
new_folder
save 30 1
echo unfinished > "$BACKUP_DIR/$(date -u +%Y-%m-%dT%H%M%SZ).dump"
check || fail 'a backup that is still being saved should be ignored'

save 10 1
echo damaged > "$BACKUP_DIR/$name.dump"
if check; then fail 'a damaged backup should fail'; fi
says 'could not be restored'

# Can only be loaded into a database called `app`, and PostgreSQL's error
# includes the whole row.
app -c "ALTER TABLE tasks ADD CHECK (current_database() = 'app')"
new_folder
save 30 1
if check; then fail 'a backup that cannot be loaded should fail'; fi
says 'could not be restored'
if grep -q 'Private' "$work/output"; then fail 'the log should not hold what the user wrote'; fi

echo 'All tests of the restore check passed'
