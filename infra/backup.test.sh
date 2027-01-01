#!/bin/sh
# Tests backup.sh against a temporary database. From the repository root:
#   docker run --rm --user postgres -v "$PWD/infra:/infra:ro" postgres:18-alpine sh /infra/backup.test.sh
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

backup() {
  sleep 1 # Backups are named to the second.
  sh /infra/backup.sh
}
saved() { find "$BACKUP_DIR" -name '*.dump' | wc -l; }

createdb app
psql -qX app -c 'CREATE TABLE users (id int); CREATE TABLE areas (id int);
  CREATE TABLE projects (id int); CREATE TABLE tasks (id int, title text);
  CREATE TABLE recurring_tasks (id int);
  CREATE TABLE books (id int); CREATE TABLE notes (id int);
  CREATE TABLE birthdays (id int); CREATE TABLE images (id int);
  CREATE TABLE covers (id int); CREATE TABLE attachments (id int);
  CREATE TABLE habits (id int); CREATE TABLE habit_targets (id int);
  CREATE TABLE habit_days (id int); CREATE TABLE habit_pauses (id int);
  CREATE TABLE notifications (id int); CREATE TABLE events (id int); CREATE TABLE event_mismatches (id int);'
psql -qX app -c "INSERT INTO tasks SELECT n, 'Task ' || n FROM generate_series(1, 10) n"

backup || fail 'the first backup should succeed'
createdb restored
pg_restore --exit-on-error -d restored "$BACKUP_DIR"/*.dump
[ "$(psql -XAt app -c 'TABLE tasks')" = "$(psql -XAt restored -c 'TABLE tasks')" ] ||
  fail 'the restored tasks should match'

psql -qX app -c "INSERT INTO tasks VALUES (11, 'Task 11')"
backup || fail 'a backup with more tasks should succeed'

psql -qX app -c 'DELETE FROM tasks WHERE id <= 5'
if backup; then fail 'a backup with fewer tasks should fail'; fi
[ "$(saved)" = 3 ] || fail 'a backup with fewer tasks should still be saved'
backup || fail 'the backup after that should succeed'

psql -qX app -c 'INSERT INTO event_mismatches VALUES (1)'
if backup; then fail 'a backup with a new mismatch should fail'; fi
[ "$(saved)" = 5 ] || fail 'a backup with a new mismatch should still be saved'
backup || fail 'a backup with the same mismatch should succeed'
psql -qX app -c 'INSERT INTO event_mismatches VALUES (2)'
if backup; then fail 'a backup with another mismatch should fail'; fi
psql -qX app -c 'DELETE FROM event_mismatches'
backup || fail 'a backup with fewer mismatches should succeed'

# A mismatch is noticed even when no earlier backup counted them.
sed -i '/^event_mismatches /d' "$BACKUP_DIR"/*.counts
psql -qX app -c 'INSERT INTO event_mismatches VALUES (3)'
if backup; then fail 'a mismatch should fail when none were counted before'; fi
rm "$BACKUP_DIR"/*.counts
if backup; then fail 'a mismatch should fail the first backup'; fi

psql -qX app -c 'DROP TABLE tasks'
if backup; then fail 'a backup with a missing table should fail'; fi
DATABASE_URL='postgresql:///missing?sslaccept=strict'
if backup; then fail 'a backup of a missing database should fail'; fi
[ "$(saved)" = 10 ] || fail 'failed backups should not be saved'

echo 'All backup tests passed'
