#!/bin/sh
# Backs up the database to BACKUP_DIR, which is a Cloud Storage bucket in
# production. Runs in the official PostgreSQL image; see backup.tf.
set -eu

# Prisma's own setting, which PostgreSQL's tools reject.
url=$(printf %s "$DATABASE_URL" | sed -E 's/([?&])sslaccept=[^&]*(&|$)/\1/; s/[?&]$//')
name=$(date -u +%Y-%m-%dT%H%M%SZ)
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT

previous=$(find "$BACKUP_DIR" -name '*.counts' | sort | tail -n 1)

psql "$url" -X -At -F ' ' -v ON_ERROR_STOP=1 > "$work/counts" <<'SQL'
SELECT 'users', count(*) FROM users
UNION ALL SELECT 'areas', count(*) FROM areas
UNION ALL SELECT 'projects', count(*) FROM projects
UNION ALL SELECT 'tasks', count(*) FROM tasks
UNION ALL SELECT 'recurring_tasks', count(*) FROM recurring_tasks
UNION ALL SELECT 'books', count(*) FROM books
UNION ALL SELECT 'notes', count(*) FROM notes
UNION ALL SELECT 'birthdays', count(*) FROM birthdays
UNION ALL SELECT 'habits', count(*) FROM habits
UNION ALL SELECT 'habit_targets', count(*) FROM habit_targets
UNION ALL SELECT 'habit_days', count(*) FROM habit_days
UNION ALL SELECT 'habit_pauses', count(*) FROM habit_pauses
UNION ALL SELECT 'images', count(*) FROM images
UNION ALL SELECT 'covers', count(*) FROM covers
UNION ALL SELECT 'attachments', count(*) FROM attachments
UNION ALL SELECT 'notifications', count(*) FROM notifications
UNION ALL SELECT 'events', count(*) FROM events
UNION ALL SELECT 'event_mismatches', count(*) FROM event_mismatches
ORDER BY 1;
SQL

pg_dump "$url" --format=custom --no-owner --no-acl --file="$work/dump"
# Reads the whole file, so a damaged backup fails here and not in a restore.
pg_restore --file=/dev/null "$work/dump"

cp "$work/dump" "$BACKUP_DIR/$name.dump"
cmp "$work/dump" "$BACKUP_DIR/$name.dump"
cp "$work/counts" "$BACKUP_DIR/$name.counts"
echo "Saved $name.dump"

# These records are never deleted, so a fall means lost data. Deleted images,
# covers and attachments keep their rows too, but their files are not in this
# backup.
# The backup is kept either way, and the next one is compared with this one.
#
# Mismatches are items with a change that was not recorded in events. Only a
# rise fails, because failing until they are fixed would look like no backups.
awk '
  FILENAME != ARGV[ARGC - 1] { before[$1] = $2; next }
  $1 == "event_mismatches" {
    if ($2 > before[$1] + 0) { print "More " $1 ": " before[$1] + 0 " before, " $2 " now"; failed = 1 }
    next
  }
  $2 < before[$1] { print "Fewer " $1 ": " before[$1] " before, " $2 " now"; failed = 1 }
  END { exit failed }
' ${previous:+"$previous"} "$work/counts" >&2
