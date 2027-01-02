#!/bin/sh
# Tests backup.sh and restore.sh against a temporary database with the real
# tables. From the repository root:
#   docker run --rm --user postgres -v "$PWD:/repo:ro" -w /repo postgres:18-alpine sh infra/backup.test.sh
set -eu

fail() {
  echo "FAILED: $1" >&2
  exit 1
}

work=$(mktemp -d)
export BACKUP_DIR="$work/backups" PGHOST="$work" PGUSER=postgres
export DATABASE_URL="postgresql:///app?connect_timeout=5&sslaccept=strict"
mkdir "$BACKUP_DIR"
initdb -D "$work/data" > /dev/null
pg_ctl -D "$work/data" -o "-k $work -c listen_addresses=" -l "$work/log" -w start > /dev/null
trap 'pg_ctl -D "$work/data" -m immediate stop > /dev/null' EXIT

app() { psql -qXAt -v ON_ERROR_STOP=1 app "$@"; }
backup() {
  sleep 1 # Backups are named to the second.
  sh infra/backup.sh
}
saved() { find "$BACKUP_DIR" -name '*.dump' | wc -l; }
latest() { find "$BACKUP_DIR" -name '*.dump' | sort | tail -n 1; }

# Adds tasks with these numbers. Without an event, each is also a mismatch.
add_tasks_without_events() {
  app -c "INSERT INTO tasks (id, user_id, title, updated_at)
    SELECT uuidv7(), id, 'Task ' || n, now() FROM users, generate_series($1, $2) n"
}
record_events() {
  app -c "INSERT INTO events (user_id, source, name, item_type, item_id, data)
    SELECT user_id, 'system', item_type || '.snapshot', item_type, item_id,
      jsonb_build_object('state', saved)
    FROM event_mismatches JOIN item_states USING (item_type, item_id)"
}
add_tasks() {
  add_tasks_without_events "$1" "$2"
  record_events
}

# Restores a backup into a new database called `restored`.
restore() {
  dropdb --if-exists restored 2> /dev/null
  createdb restored
  RESTORE_URL='postgresql:///restored?sslaccept=strict' sh infra/restore.sh "$1"
}
# The same key each time, because pg_dump otherwise writes a random one.
contents() { pg_dump --restrict-key=test --no-owner --no-acl --exclude-table-data=sessions "$1"; }

createdb app
for migration in apps/api/prisma/migrations/*/migration.sql; do
  app -f "$migration" > "$work/migration" 2>&1 || {
    cat "$work/migration" >&2
    fail "$migration should apply"
  }
done
app -c "INSERT INTO users (id, email, updated_at) VALUES (uuidv7(), 'owner@example.com', now());
  INSERT INTO sessions (id, token_hash, user_id, expires_at)
    SELECT uuidv7(), 'hash', id, now() + interval '1 day' FROM users"
add_tasks 1 10

backup || fail 'the first backup should succeed'

# Rows of these are deleted in normal use, or are easily made again, so fewer
# does not mean lost data.
# Count any other new table in backup.sh.
not_counted='book_areas book_cover_searches oauth_records planta_connections sessions used_id_tokens'
app -c "SELECT tablename FROM pg_tables WHERE schemaname = 'public'" > "$work/tables"
while read -r table; do
  case " $not_counted " in *" $table "*) continue ;; esac
  grep -q "^$table " "$BACKUP_DIR"/*.counts ||
    fail "backup.sh should count $table, or this test should say why not"
done < "$work/tables"

restore "$(latest)" || fail 'a backup should be restored'
contents app > "$work/before"
contents restored > "$work/after"
cmp "$work/before" "$work/after" || fail 'the restored database should be the same'
[ "$(psql -XAt restored -c 'SELECT count(*) FROM sessions')" = 0 ] ||
  fail 'restoring should end all sessions'

# Restoring must not touch a database that is in use.
if RESTORE_URL=$DATABASE_URL sh infra/restore.sh "$(latest)"; then
  fail 'restoring into a database with tables should fail'
fi
[ "$(app -c 'SELECT count(*) FROM sessions')" = 1 ] ||
  fail 'a refused restore should change nothing'

# A copy of the latest backup, for the tests below to damage.
mkdir "$work/copy"
copy="$work/copy/copy"
copy_latest() {
  original=$(latest)
  cp "$original" "$copy.dump"
  cp "${original%.dump}.counts" "$copy.counts"
}
copy_latest
head -c "$(($(wc -c < "$copy.dump") / 2))" "$(latest)" > "$copy.dump"
if restore "$copy.dump"; then fail 'restoring a damaged backup should fail'; fi
copy_latest
sed -i 's/^tasks .*/tasks 11/' "$copy.counts"
if restore "$copy.dump"; then fail 'restoring fewer records than expected should fail'; fi
sed -i 's/^tasks .*/tasks 9/' "$copy.counts"
restore "$copy.dump" || fail 'restoring more records than expected should succeed'
echo 'tasks; DROP TABLE tasks 1' >> "$copy.counts"
if restore "$copy.dump"; then fail 'restoring with damaged numbers should fail'; fi
: > "$copy.counts"
if restore "$copy.dump"; then fail 'restoring without the numbers should fail'; fi

add_tasks 11 11
backup || fail 'a backup with more tasks should succeed'

app -c "DELETE FROM tasks WHERE title IN ('Task 1', 'Task 2', 'Task 3', 'Task 4', 'Task 5')"
if backup; then fail 'a backup with fewer tasks should fail'; fi
[ "$(saved)" = 3 ] || fail 'a backup with fewer tasks should still be saved'
backup || fail 'the backup after that should succeed'

add_tasks_without_events 12 12
if backup; then fail 'a backup with a new mismatch should fail'; fi
[ "$(saved)" = 5 ] || fail 'a backup with a new mismatch should still be saved'
backup || fail 'a backup with the same mismatch should succeed'
restore "$(latest)" || fail 'a backup with a mismatch should be restored'
add_tasks_without_events 13 13
if backup; then fail 'a backup with another mismatch should fail'; fi
record_events
backup || fail 'a backup with fewer mismatches should succeed'

# A mismatch is noticed even when no earlier backup counted them.
sed -i '/^event_mismatches /d' "$BACKUP_DIR"/*.counts
add_tasks_without_events 14 14
if backup; then fail 'a mismatch should fail when none were counted before'; fi
rm "${BACKUP_DIR:?}"/*.counts
if backup; then fail 'a mismatch should fail the first backup'; fi

app -c 'ALTER TABLE tasks RENAME TO renamed'
if backup; then fail 'a backup with a missing table should fail'; fi
DATABASE_URL='postgresql:///missing?sslaccept=strict'
if backup; then fail 'a backup of a missing database should fail'; fi
[ "$(saved)" = 10 ] || fail 'failed backups should not be saved'

echo 'All backup tests passed'
