# Images

Add images above the description on the page of a task, project, area, book or note.

## Running locally

Images and [attachments](attachments.md) are kept in a stand-in for Cloud Storage, which runs in Docker beside the database, so uploading locally never touches the real bucket. It checks no permissions, so never use it for anything real.

The API needs `IMAGES_BUCKET`, `ATTACHMENTS_BUCKET` and `IMAGES_ENDPOINT` in `apps/api/.env`, as in its `.env.example`. The stand-in ignores when links expire.

Only this computer can reach the stand-in, because it has no password. To see images in the development Android app, open it to the network while you need it:

```sh
STORAGE_ADDRESS=0.0.0.0 docker compose up -d storage
```

With Docker Desktop on Windows, requests arrive through Windows' own firewall, unlike [the app's other ports](android.md#using-it). Allow this one once, in PowerShell as an administrator:

```powershell
New-NetFirewallRule -DisplayName "Personal Assistant images" -Direction Inbound -Protocol TCP -LocalPort 4443 -RemoteAddress LocalSubnet -Profile Private -Action Allow
```

Run `docker compose up -d storage` to close it again.

## In production

The API keeps the images added to tasks, projects, areas, books and notes in a private bucket, `personal-assistant-518815-images`, which is defined in `infra/images.tf`. The web app may only load images from there because of `IMAGES_URL`, which is also set by Terraform. Each image has two files, `image.webp` and `thumbnail.webp`, in a folder named after its `file_key` in the database.

Deleted files can be recovered for 90 days, which is how long database backups are kept. There is no second copy, so after that they are gone.

In December 2026, storage in London cost $0.023 per GB a month, including deleted files that can still be recovered, and viewing cost $0.12 per GB. Saving 1,000 files cost $0.005. Ten images a week should cost a few pence a month.

The bucket also holds [covers](covers.md), in the same way.

## Recovering images

Run the SQL below in Neon's SQL editor. Restore the files first, so that the app never shows an image without them.

**An image deleted by mistake.** Find it by the item it was on, using `project_id`, `area_id`, `book_id` or `note_id` instead for other items:

```sql
SELECT id, file_key, deleted_at FROM images
WHERE task_id = '<item ID>' AND deleted_at IS NOT NULL ORDER BY deleted_at DESC;
```

Restore its files, then the image:

```sh
gcloud storage restore "gs://personal-assistant-518815-images/<file_key>/*"
```

```sql
UPDATE images SET deleted_at = NULL, files_deleted_at = NULL WHERE id = '<image ID>';
```

Then [record it](#recording-a-recovered-image).

**After [restoring a backup](backups.md#restoring-a-backup)**, compare the bucket with the database. These list the files that are there and those that can be recovered:

```sh
gcloud storage ls "gs://personal-assistant-518815-images/**"
gcloud storage ls --soft-deleted "gs://personal-assistant-518815-images/**"
```

```sql
SELECT 'image' AS kind, file_key FROM images WHERE deleted_at IS NULL
UNION ALL SELECT 'cover', file_key FROM covers WHERE deleted_at IS NULL;
```

- If an image in the database has no files, it was deleted after the backup. Restore its files as above, or delete it again in the app.
- If a file has no image or cover in the database, it was added after the backup. Its labels, under `metadata`, say what it was, and one with a `coverId` is a [cover](covers.md#recovering-covers):

  ```sh
  gcloud storage ls --json "gs://personal-assistant-518815-images/<file_key>/image.webp"
  ```

  Add its row again, if its item still exists. Use the column that matches `itemType`:

  ```sql
  INSERT INTO images (id, user_id, task_id, file_key, width, height, size_bytes, created_at)
  SELECT '<imageId>', user_id, id, '<file_key>', <width>, <height>, <size>, '<timeCreated>'
  FROM tasks WHERE id = '<itemId>';
  ```

  Then [record it](#recording-a-recovered-image).

### Recording a recovered image

The API records every change in `events`, but cannot see one made by hand. Otherwise, the history would still say that the image was deleted, or not mention it:

```sql
INSERT INTO events (user_id, source, name, item_type, item_id, data)
SELECT user_id, 'system', 'image.restored', item_type, item_id, jsonb_build_object('state', state)
FROM item_states WHERE item_id = '<image ID>';
```
