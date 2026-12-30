# Attachments

Tasks, projects, areas, books and notes can each hold up to 20 PDFs of up to 20 MB. They are stored in a similar way to [images](images.md), but exactly as they were uploaded. Searching finds an item by the names of its attachments, but not by what is in them.

## Running locally

They are kept in [the same stand-in](images.md#running-locally) as images, in a bucket of their own. If you set this up before there were attachments, add `ATTACHMENTS_BUCKET=attachments` to `apps/api/.env`, then create the bucket:

```sh
docker compose up -d storage
```

The development Android app needs [the same access to the stand-in](images.md#running-locally) as for images, to open them.

## In production

The API keeps them in a private bucket, `personal-assistant-518815-attachments`, which is defined in `infra/attachments.tf`. Each is one file, named after its `file_key` in the database. Opening one goes through the API, which makes a link that works for 10 minutes.

Deleted files can be recovered for 90 days, which is how long database backups are kept. There is no second copy, so after that they are gone. The [prices](images.md#in-production) are the same as for images: storing 500 PDFs of 2 MB should cost about 2 cents a month.

Adding one can take up to 60 seconds, and any other request to the API is ended after 30, which its log says. A 20 MB file therefore needs an upload speed of about 3 Mbit/s.

## Recovering attachments

Run the SQL below in Neon's SQL editor. Restore the file first, so that the app never shows an attachment without it.

**An attachment deleted by mistake.** Find it by the item it was on, using `project_id`, `area_id`, `book_id` or `note_id` instead for other items:

```sql
SELECT id, name, file_key, deleted_at FROM attachments
WHERE task_id = '<item ID>' AND deleted_at IS NOT NULL ORDER BY deleted_at DESC;
```

Restore its file, then the attachment:

```sh
gcloud storage restore "gs://personal-assistant-518815-attachments/<file_key>"
```

```sql
UPDATE attachments SET deleted_at = NULL, file_deleted_at = NULL WHERE id = '<attachment ID>';
```

Then [record it](#recording-a-recovered-attachment).

**After [restoring a backup](backups.md#restoring-a-backup)**, compare the bucket with the database. These list the files that are there and those that can be recovered:

```sh
gcloud storage ls "gs://personal-assistant-518815-attachments/**"
gcloud storage ls --soft-deleted "gs://personal-assistant-518815-attachments/**"
```

```sql
SELECT file_key FROM attachments WHERE deleted_at IS NULL;
```

- If an attachment in the database has no file, it was deleted after the backup. Restore its file as above, or delete it again in the app.
- If a file has no attachment in the database, it was added after the backup. Its labels, under `metadata`, say what it was:

  ```sh
  gcloud storage ls --json "gs://personal-assistant-518815-attachments/<file_key>"
  ```

  Add its row again, if its item still exists. Use the column that matches `itemType`:

  ```sql
  INSERT INTO attachments (id, user_id, task_id, file_key, name, mime_type, size_bytes, created_at)
  SELECT '<attachmentId>', user_id, id, '<file_key>', '<name>', '<contentType>', <size>, '<timeCreated>'
  FROM tasks WHERE id = '<itemId>';
  ```

  Then [record it](#recording-a-recovered-attachment).

### Recording a recovered attachment

The API records every change in `events`, but cannot see one made by hand. Otherwise, the history would still say that the attachment was deleted, or not mention it:

```sql
INSERT INTO events (user_id, source, name, item_type, item_id, data)
SELECT user_id, 'system', 'attachment.restored', item_type, item_id, jsonb_build_object('state', state)
FROM item_states WHERE item_id = '<attachment ID>';
```
