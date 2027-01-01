# Backups

A Cloud Run job, `personal-assistant-backup`, saves the database to a private bucket every hour, on the hour. Backups are kept for 90 days, and can be recovered for 30 days after being deleted. `infra/backup.sh` does the work.

Emails warn the owner when a backup fails, when there has been none for 2 hours, and when there are fewer users, areas, projects, tasks, recurring tasks, books, notes, birthdays, habits (with their targets, days and pauses), images, covers, attachments, notifications or events than in the last backup. Their records are never deleted, even for a deleted image, cover or attachment, so fewer means that data has been lost. That backup is still saved, and the email is sent only once. They do not notice data that was changed by mistake.

The same email is sent when more items than last time have a [change missing from their events](events.md#checking-that-none-are-missing). The job's log says so with `More event_mismatches`. The backup itself is fine.

To back up now, for example before something risky:

```sh
gcloud run jobs execute personal-assistant-backup --project personal-assistant-518815 --region europe-west2 --wait
```

## Testing

Every day at 03:30 UTC, another Cloud Run job, `personal-assistant-restore-check`, restores the latest backup into a temporary database inside its own container. `infra/restore-check.sh` does this with the same script as below. An email follows if the backup is more than 2 hours old, cannot be restored or has fewer records than its `.counts` file says, or if no check has worked for over a day. The job can read backups, but cannot change them or reach the live database.

Its log never has PostgreSQL's own errors, because they can repeat what you wrote. To see them, restore the backup by hand into an empty local database. The job keeps the whole database in memory, so if it is stopped for using too much, raise its limit in `infra/restore-check.tf`.

To check the latest backup now:

```sh
gcloud run jobs execute personal-assistant-restore-check --project personal-assistant-518815 --region europe-west2 --wait
```

It does not show that restoring to Neon works, or that the steps below are right. Once a year, follow steps 3 to 5 with a spare Neon database, run the API against it locally, and note how long it takes. Delete the database afterwards.

CI runs `infra/backup.test.sh` on every pull request. It applies the real migrations to a temporary database, backs it up, restores it with the same script as below, and checks that both are the same. It does not use real backups or Neon. Run it from the root of the repository:

```sh
docker run --rm --user postgres -v "$PWD:/repo:ro" -w /repo postgres:18-alpine sh infra/backup.test.sh
```

It fails when a new table is not counted in `infra/backup.sh`. Count it there, or add it to `not_counted` in the test if its rows are deleted in normal use. [Apply the change to the script](deployment.md#infrastructure) only after the migration has been released.

## Restoring a backup

Restore when data is lost or damaged. If the data is intact but the app is failing, [roll back the release](deployment.md#rolling-back-a-release) or wait for the database to recover instead.

The backup goes into a new database, so the original is not touched until you are sure. Changes made since the backup are lost unless you copy them across. To recover only a few records, leave the app online, follow steps 3 to 5, and copy them by hand.

1. Take the app offline, as described in [Unexpected traffic or costs](monitoring.md#unexpected-traffic-or-costs), so that no more changes are made.
2. Back up now, if the database can be reached. Even damaged data may include newer records. If this reports fewer records, the backup was still saved.
3. Choose the last backup from before the problem, and download both of its files to an empty folder outside this repository. The `.counts` file has the number of records to expect:

   ```sh
   mkdir ~/restore
   gcloud storage ls gs://personal-assistant-518815-backups
   gcloud storage cp "gs://personal-assistant-518815-backups/<name>.*" ~/restore
   ```

4. Create an empty database, either with `CREATE DATABASE` on the same server or on a new host. Then load the backup from the root of this repository, pasting the new database's direct connection string when `read` waits. It must include `sslmode=verify-full`, but not `sslaccept`:

   ```sh
   read -rs RESTORE_URL && export RESTORE_URL
   docker run --rm -e RESTORE_URL -e PGSSLROOTCERT=system \
     -v "$PWD/infra:/infra:ro" -v ~/restore:/restore:ro postgres:18-alpine \
     sh /infra/restore.sh /restore/<name>.dump
   ```

   `infra/restore.sh` refuses a database that already has tables. It also checks the number of records, and ends all sessions, so that those you had signed out of do not work again. Continue only if it says `The backup was restored and its numbers are right`.

5. Check that the latest changes are there, because the numbers do not show whether the data itself is right:

   ```sh
   docker run --rm -it -e RESTORE_URL -e PGSSLROOTCERT=system postgres:18-alpine sh -c 'psql "$RESTORE_URL"'
   ```

   ```sql
   SELECT title, updated_at FROM tasks ORDER BY updated_at DESC LIMIT 20;
   ```

6. Switch the app to the new database:

   ```sh
   printf %s "$RESTORE_URL&sslaccept=strict" |
     gcloud secrets versions add database-url --project personal-assistant-518815 --data-file=-
   ```

7. Release again by re-running the latest `deploy` job on `master` in GitHub Actions. This also applies any migrations newer than the backup. The job then fails with a 403 error while checking the API, because the app is still offline. Send traffic to that version by hand, or the API would keep using the old database:

   ```sh
   gcloud run services update-traffic personal-assistant-api --project personal-assistant-518815 --region europe-west2 --to-latest
   ```

   Only do this if the error was that one. Any other means that something else is wrong.

8. Bring the app back by planning and applying in `infra/`, then sign in and check it. Back up now, which may report fewer records than before the restore.
9. Check that images, covers and attachments added or deleted since the backup are right, as described in [Recovering images](images.md#recovering-images), [Recovering covers](covers.md#recovering-covers) and [Recovering attachments](attachments.md#recovering-attachments).
10. Delete `~/restore`, and run `unset RESTORE_URL`. Keep the original database for a week or so. To go back to it, add its connection string as a new version of the secret and release again.
