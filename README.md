# personal-assistant

> Yes, this is a simple personal assistant with its own cloud infrastructure. It is intentionally overengineered: built for my own personal use, and as an excuse to learn things.

A single-user personal assistant, starting with to-dos. See [CLAUDE.md](CLAUDE.md) for the architecture and conventions.

## Setup

Requires [nvm](https://github.com/nvm-sh/nvm) and Docker with Compose.

```sh
nvm install
corepack enable
pnpm install
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
git config core.hooksPath .githooks
```

`pnpm install` also downloads Node 24 for this repo, and every `pnpm` command uses it. You don't need to run `nvm use` in each new terminal.

Then fill in the empty values in `apps/api/.env`, as described next. Never commit either `.env` file.

The last command turns on the Git hooks in `.githooks`, which reject pushes to `master`. It applies to every worktree of the clone.

### Google sign-in

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create a project, or choose an existing one.
2. Go to **Google Auth Platform** and complete the initial setup, choosing **External** as the audience.
3. Under **Audience**, leave the app in testing and add your Google account as a test user.
4. Under **Clients**, create a client of type **Web application** with the authorized redirect URI `http://localhost:3000/api/auth/google/callback`.
5. Copy the client ID and secret into `apps/api/.env`, and set `OWNER_EMAIL` to the same Google account.

## Running the app

```sh
docker compose up -d --wait
pnpm --filter @personal-assistant/api db:migrate
pnpm dev
```

After the first time, `pnpm dev` is enough, because it starts the Docker containers too. Run `db:migrate` again when there are new migrations.

This starts the web app at <http://localhost:3000> and the API at <http://localhost:3001>. Always use the web app's address in the browser: it forwards `/api` to the API, and sign-in only works there. Set `API_URL` for the web app if the API runs somewhere else.

The API has two health checks: `/health/live` shows that the process is up, and `/health/ready` that it can reach the database.

`docker compose down` stops the database and the image storage, and keeps their data.

### Images

Images are kept in a stand-in for Cloud Storage, which runs in Docker beside the database, so uploading locally never touches the real bucket. It checks no permissions, so never use it for anything real.

Add images above the description on the page of a task, project, area, book or note.

The API needs `IMAGES_BUCKET` and `IMAGES_ENDPOINT` in `apps/api/.env`, as in its `.env.example`. The stand-in ignores when links expire.

Only this computer can reach the stand-in, because it has no password. To see images in the development Android app, open it to the network while you need it:

```sh
STORAGE_ADDRESS=0.0.0.0 docker compose up -d storage
```

With Docker Desktop on Windows, requests arrive through Windows' own firewall, unlike [the app's other ports](#using-it). Allow this one once, in PowerShell as an administrator:

```powershell
New-NetFirewallRule -DisplayName "Personal Assistant images" -Direction Inbound -Protocol TCP -LocalPort 4443 -RemoteAddress LocalSubnet -Profile Private -Action Allow
```

Run `docker compose up -d storage` to close it again.

### Traces

Each request is recorded as a trace: a timeline of the steps it took, from the web app through the API to every database query. Open Jaeger at <http://localhost:16686>, choose the `web` service and select **Find Traces**. Requests from the Android app are under `api`. Jaeger forgets them all when it stops.

This is on when `OTEL_EXPORTER_OTLP_ENDPOINT` is set in `apps/api/.env` and `apps/web/.env`, as it is in each `.env.example`. Both work as normal if Jaeger is not running.

The live app sends its traces to Google Cloud instead, which keeps them for 30 days. Open them in [Trace Explorer](https://console.cloud.google.com/traces/explorer?project=personal-assistant-518815), or from a request in the Logs Explorer. The last few requests before a pause may take up to 15 minutes to appear, because the app gets almost no processor time while nobody is using it. The first 2.5 million steps each month are free, then $0.20 per million.

## Android app

`apps/mobile` is built with [Expo](https://docs.expo.dev). There are two versions, which can be installed side by side:

| Version            | Uses          | EAS profile   |
| ------------------ | ------------- | ------------- |
| Assistant Dev      | The local API | `development` |
| Personal Assistant | The live API  | `everyday`    |

EAS builds them in the cloud, so Android Studio is not needed. EAS needs the pnpm version in `eas.json`, so keep it the same as `packageManager` in `package.json`. Install its command-line tool with `npm install -g eas-cli`, then run `eas login`.

### Installing the development app

```sh
cd apps/mobile
eas build --platform android --profile development
```

EAS builds what is committed. When it finishes, open its link on the phone to install the app. Without a browser on the phone, download the APK on the computer and copy it across by USB or Google Drive. Build again only after changing `app.config.ts`, the icons or a package with native code: everything else is loaded from the computer.

### Google sign-in on Android

The app needs the web client from [Google sign-in](#google-sign-in), and an Android client in the same Google Cloud project. No code uses the Android client's ID, but Google refuses to sign in without it.

1. After the first EAS build, run `eas credentials --platform android` in `apps/mobile`, choose `development` and copy the SHA-1 fingerprint.
2. Under **Clients** in Google Auth Platform, create a client of type **Android** with that fingerprint and the package name `com.jriall.personalassistant.dev`.
3. Run `cp apps/mobile/.env.example apps/mobile/.env`, and set the **web** client's ID in it.

If choosing an account only says that sign-in was cancelled, check the fingerprint, the package name and that the ID is the web client's.

### Installing the everyday app

Set this up once, in `apps/mobile`. The app needs its own signing key and Android client, but uses the same web client as the live API.

1. Run `eas credentials --platform android`, choose `everyday`, create a new keystore and copy its SHA-1 fingerprint. Losing this key means uninstalling the app before a newer version can be installed. EAS keeps it, and the same command can download a copy.
2. Under **Clients** in Google Auth Platform, create a client of type **Android** with that fingerprint and the package name `com.jriall.personalassistant`.
3. Give EAS the **web** client's ID, which is not a secret:

   ```sh
   eas env:set production --name EXPO_PUBLIC_GOOGLE_CLIENT_ID --value <web client ID> --visibility plaintext
   ```

Then release it as below, and install it in the same way as the development app.

### Releasing the everyday app

Merging does not release the Android app. Everything is inside the APK, so any change to the app needs a build, which is started by hand:

```sh
git switch master && git pull
pnpm install
pnpm release:android
```

It stops if there are uncommitted changes or this is not the latest `master`, because every build counts towards EAS's monthly limit. If the app needs something new from the API, wait until that has been released.

When the build finishes, open its link on the phone and install the APK over the old one, which keeps the app signed in.

### Error reports

The everyday app can send unexpected errors to [Sentry](https://sentry.io), whose free plan is enough. Without these settings it works as usual and sends nothing. The development app never sends any.

1. In Sentry, create a project for **React Native**. Skip its setup wizard.
2. Under **Organization Tokens** in the organisation's settings, create a token. It is a secret that can only upload releases and source maps.
3. In `apps/mobile`, give EAS all four settings. The command asks for the token, so that it is not saved in the terminal's history:

   ```sh
   eas env:set production --name EXPO_PUBLIC_SENTRY_DSN --value <DSN> --visibility plaintext
   eas env:set production --name SENTRY_ORG --value <organisation slug> --visibility plaintext
   eas env:set production --name SENTRY_PROJECT --value <project slug> --visibility plaintext
   eas env:set production --name SENTRY_AUTH_TOKEN --visibility sensitive
   ```

4. [Release the app](#releasing-the-everyday-app). The build stops if only some of the settings are there.

### Using it

Start the API and database as above, then run:

```sh
pnpm --filter @personal-assistant/mobile start
```

Scan the QR code with the phone, which must be on the same Wi-Fi. The app finds the API on the same computer, on port 3001.

On Windows with WSL, set `networkingMode=mirrored` under `[wsl2]` in `.wslconfig`, and allow ports 8081 and 3001 through the Hyper-V firewall on private networks.

### Updating Expo

Expo decides the versions of React and the React Native packages. Dependabot leaves them alone, except for security updates. To update them, then the web app's React:

```sh
pnpm --filter @personal-assistant/mobile exec expo install --fix
pnpm --filter @personal-assistant/web update react react-dom
```

Expo does not manage `react-native-enriched-markdown`, `react-native-nitro-google-signin` and `react-native-nitro-modules`. Check that they support the new React Native version and update them by hand.

## Claude

Claude can read and create tasks through an [MCP](https://modelcontextprotocol.io) server, which is part of the API. It is on in production, where Terraform sets `MCP_ENABLED`. Locally, it is off unless `MCP_ENABLED=true` is in `apps/api/.env`. It has three tools:

- `list_tasks`: lists tasks, without their descriptions
- `get_task`: gets one task in full
- `create_task`: creates a task, in the inbox unless told otherwise. It cannot choose a project or area

Whatever a tool returns is sent to Anthropic, including from the local database.

Claude connects with OAuth, which gives it its own tokens. They only work on the MCP server, at `<web address>/api/mcp`, and only for what was approved. The owner approves each connection in the web app, on a page that opens when connecting starts.

To connect Claude on the web, desktop and phone:

1. On [Claude's connectors page](https://claude.ai/customize/connectors), add a custom connector with the address `https://personal-assistant-web-931112818529.europe-west2.run.app/api/mcp`.
2. For the sign-in method, choose **OAuth** with **Claude's OAuth client (CIMD)**, which needs no client ID or secret.
3. Select **Connect**, then **Allow** on the page that opens.
4. On the connector's own page, under **Tool permissions**, set `create_task` to **Always ask**, or **Needs approval** if that is not offered.

Claude's Research mode can use tools without asking, whatever they are set to. Turn the connector off in a conversation before using it there.

To connect Claude Code to the local app instead, start the app and run:

```sh
claude mcp add --transport http assistant http://localhost:3000/api/mcp
claude mcp login assistant
```

The browser opens the page to approve it, after signing in if needed. `claude mcp remove assistant` removes it from Claude Code.

Each connection is listed with the owner's other devices, as "Claude" or "Claude Code". Signing it out there disconnects it straight away. It also ends after 30 days without being used.

To turn it off completely, remove `MCP_ENABLED` from `infra/cloud-run.tf`, then plan and apply. Existing connections stop working, but work again if it is turned back on, unless they have been signed out or have expired.

Claude Code asks before it creates each task, even in auto mode.

## Changing the API

- After editing `apps/api/prisma/schema.prisma`, run `pnpm --filter @personal-assistant/api db:migrate` to create a migration, apply it and regenerate the Prisma client.
- After changing endpoints, run `pnpm --filter @personal-assistant/api openapi` to update `apps/api/openapi.json`, then `pnpm --filter @personal-assistant/api-client generate` to update the typed client. The tests fail if either is out of date.

## Ships

Empty lists show a different ship on each day of the week, chosen in `packages/shared/src/ships.ts`. The scripts in `illustrations/` draw them, using only Python's standard library, and list their historical sources. After changing one, draw it again, then update the still image that the Android app shows:

```sh
cd illustrations
python3 draw-hms-beagle.py ../apps/web/src/components/ships/hms-beagle
cd ../apps/web
node scripts/draw-still-ships.ts hms-beagle
```

## Checks

CI runs each of these on every pull request, and also checks the Terraform files and tests the backup script:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

GitHub blocks merging to `master` until they pass. The "Protect master" ruleset in the repository's settings lists the required checks by name, so update it when adding, renaming or removing a CI job. A required check that no longer runs blocks every pull request.

The tests need the database running. They use a separate `personal_assistant_test` database, which is created automatically.

The browser tests build the apps and run them on their own ports and database, so they can run alongside `pnpm dev`. Install the browser once, which asks for your password to add system libraries:

```sh
pnpm --filter @personal-assistant/web exec playwright install --with-deps chromium
pnpm e2e
```

`pnpm format` fixes formatting.

## Production images

The `Dockerfile` builds three images, chosen with `--target`:

- `api`: the API. It needs the variables in `apps/api/.env.example`.
- `web`: the web app. It needs `API_URL`, the API's address without `/api`. Reporting errors needs settings when it is built, as in `.github/workflows/ci.yml`.
- `migrate`: applies database migrations and exits. It needs `DATABASE_URL`, and runs before a new version of the API is released.

```sh
docker build --target api -t personal-assistant-api .
```

Settings and secrets are passed when a container starts and are never built in. CI builds all three on every pull request.

## Deployment

The app runs on Google Cloud Run in London (`europe-west2`), with its database on [Neon](https://neon.com).

### Releases

Merging to `master` releases the API and web app. The Android app is [released by hand](#releasing-the-everyday-app). Once the checks pass, the `deploy` job in `.github/workflows/ci.yml` builds the images, applies database migrations, updates the API and then the web app, and checks that the live app responds. If a step fails, the later ones do not run and whatever was already live stays live.

GitHub signs in to Google Cloud with a short-lived token that is only issued for pushes to `master`, so no Google credentials are stored in GitHub.

### Web error reports

The live web app can send unexpected errors to [Sentry](https://sentry.io), in the same way as the [Android app](#error-reports). Without these settings it works as usual and sends nothing.

1. In Sentry, create a second project, for **Browser JavaScript**. Skip its setup wizard.
2. Create another organisation token, so that either can be replaced on its own.
3. On GitHub, open the repository's **Settings**, then **Secrets and variables** and **Actions**. Under **Variables**, add:
   - `SENTRY_WEB_DSN`: the project's DSN
   - `SENTRY_ORG`: the organisation slug
   - `SENTRY_WEB_PROJECT`: the project slug
4. Under **Secrets** on the same page, add the token as `SENTRY_AUTH_TOKEN`.

They are built into the web app, so they take effect at the next release. If the DSN is there without the others, the release stops before anything changes.

### API error reports

The live API can also send unexpected errors to Sentry. Without a DSN it only logs them.

1. In Sentry, create a third project, for **Node.js**. Skip its setup wizard.
2. Set `sentry_dsn` in `infra/terraform.tfvars` to its DSN, then plan and apply as described below.

It needs no token, because the API reads its own source maps.

### Logs

The live API writes each log entry as JSON, with its level and the trace ID of its request. This is on when `GOOGLE_CLOUD_PROJECT` is set, which Terraform does. Elsewhere the logs are plain text.

In Google Cloud's [Logs Explorer](https://console.cloud.google.com/logs/query?project=personal-assistant-518815), open a request to see what the API logged while handling it. The web app and the API share a trace ID, so searching for it finds a request in both. These searches are saved there, and defined in `infra/logs.tf`:

- **Errors**: anything logged as an error, and requests that failed with a 5xx status
- **Rejected sign-ins**: with the reason
- **Slow requests**: those that took over a second, including ones that waited for a service to start

### Staying awake

Cloud Run stops a service that has had no requests for about 15 minutes, and the next visitor then waits for it to start. A Cloud Scheduler job, `personal-assistant-keep-awake`, sends a request through the web app to the API every 10 minutes to prevent this. Google can still stop them at any time, so an occasional slow start is normal. The job is defined in `infra/keep-awake.tf`.

### Infrastructure

[Terraform](https://developer.hashicorp.com/terraform/install) in `infra/` defines everything on Google Cloud except secret values, the Google OAuth client and the bucket holding Terraform's own state. It is run by hand, because it needs far more access than a release does.

```sh
gcloud auth application-default login
cp infra/terraform.tfvars.example infra/terraform.tfvars
```

Fill in `infra/terraform.tfvars`, which is not committed. Then, from `infra/`:

```sh
terraform init
terraform plan -out=changes.tfplan
terraform apply changes.tfplan
```

Read the plan before applying it. Releases change the images, which Terraform ignores.

### Rolling back a release

Normally, revert the pull request and merge that, which releases the previous code. If it cannot wait, send traffic back to an earlier version, which takes seconds:

```sh
gcloud config set project personal-assistant-518815
gcloud config set run/region europe-west2
gcloud run revisions list --service personal-assistant-api
gcloud run services update-traffic personal-assistant-api --to-revisions <revision>=100
```

Do the same for `personal-assistant-web` if it is affected. The database is not rolled back, but earlier code still works with it, because migrations must be compatible with the version already running.

**Afterwards, send traffic to the latest version again**, once the fix has been released. Until then, releases appear to succeed but do not go live:

```sh
gcloud run services update-traffic personal-assistant-api --to-latest
```

### Backups

A Cloud Run job, `personal-assistant-backup`, saves the database to a private bucket at 03:00, 09:00, 15:00 and 21:00 UTC. Backups are kept for 90 days, and can be recovered for 30 days after being deleted. `infra/backup.sh` does the work.

Emails warn the owner when a backup fails, when there has been none for 7 hours, and when there are fewer users, areas, projects, tasks, books, notes or images than in the last backup. Their records are never deleted, even for a deleted image, so fewer means that data has been lost. That backup is still saved, and the email is sent only once. They do not notice data that was changed by mistake.

To back up now, for example before something risky:

```sh
gcloud run jobs execute personal-assistant-backup --project personal-assistant-518815 --region europe-west2 --wait
```

### Restoring a backup

Restore when data is lost or damaged. If the data is intact but the app is failing, roll back the release or wait for the database to recover instead.

The backup goes into a new database, so the original is not touched until you are sure. Changes made since the backup are lost unless you copy them across. To recover only a few records, leave the app online, follow steps 3 to 5, and copy them by hand.

1. Take the app offline, as described in [Unexpected traffic or costs](#unexpected-traffic-or-costs), so that no more changes are made.
2. Back up now, if the database can be reached. Even damaged data may include newer records. If this reports fewer records, the backup was still saved.
3. Choose the last backup from before the problem, and download it to an empty folder outside this repository:

   ```sh
   gcloud storage ls gs://personal-assistant-518815-backups
   gcloud storage cp gs://personal-assistant-518815-backups/<name>.dump backup.dump
   ```

4. Create an empty database, either with `CREATE DATABASE` on the same server or on a new host. Then load the backup, pasting the new database's direct connection string when asked. It must include `sslmode=verify-full`, but not `sslaccept`:

   ```sh
   read -rs RESTORE_URL && export RESTORE_URL
   docker run --rm -i -e RESTORE_URL -e PGSSLROOTCERT=system postgres:18-alpine \
     sh -c 'pg_restore --exit-on-error --single-transaction --no-owner --no-acl -d "$RESTORE_URL"' < backup.dump
   ```

5. Check the data. The backup's `.counts` file in the bucket has the numbers to expect:

   ```sh
   docker run --rm -it -e RESTORE_URL -e PGSSLROOTCERT=system postgres:18-alpine sh -c 'psql "$RESTORE_URL"'
   ```

   ```sql
   SELECT count(*) FROM tasks;
   SELECT title, updated_at FROM tasks ORDER BY updated_at DESC LIMIT 20;
   ```

6. In the same place, run `DELETE FROM sessions;`, so that sessions you had signed out of do not work again.
7. Switch the app to the new database:

   ```sh
   printf %s "$RESTORE_URL&sslaccept=strict" |
     gcloud secrets versions add database-url --project personal-assistant-518815 --data-file=-
   ```

8. Release again by re-running the latest `deploy` job on `master` in GitHub Actions. This also applies any migrations newer than the backup. Its last step fails, because the app is still offline.
9. Bring the app back by planning and applying in `infra/`, then sign in and check it. Back up now, which may report fewer records than before the restore.
10. Check that images added or deleted since the backup are right, as described in [Recovering images](#recovering-images).
11. Delete `backup.dump`, and run `unset RESTORE_URL`. Keep the original database for a week or so. To go back to it, add its connection string as a new version of the secret and release again.

### Images

The API keeps the images added to tasks, projects, areas, books and notes in a private bucket, `personal-assistant-518815-images`, which is defined in `infra/images.tf`. The web app may only load images from there because of `IMAGES_URL`, which is also set by Terraform. Each image has two files, `image.webp` and `thumbnail.webp`, in a folder named after its `file_key` in the database.

Deleted files can be recovered for 90 days, which is how long database backups are kept. There is no second copy, so after that they are gone.

In December 2026, storage in London cost $0.023 per GB a month, including deleted files that can still be recovered, and viewing cost $0.12 per GB. Saving 1,000 files cost $0.005. Ten images a week should cost a few pence a month.

### Recovering images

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

**After [restoring a backup](#restoring-a-backup)**, compare the bucket with the database. These list the files that are there and those that can be recovered:

```sh
gcloud storage ls "gs://personal-assistant-518815-images/**"
gcloud storage ls --soft-deleted "gs://personal-assistant-518815-images/**"
```

```sql
SELECT file_key FROM images WHERE deleted_at IS NULL;
```

- If an image in the database has no files, it was deleted after the backup. Restore its files as above, or delete it again in the app.
- If a file has no image in the database, it was added after the backup. Its labels, under `metadata`, say what it was:

  ```sh
  gcloud storage ls --json "gs://personal-assistant-518815-images/<file_key>/image.webp"
  ```

  Add its row again, if its item still exists. Use the column that matches `itemType`:

  ```sql
  INSERT INTO images (id, user_id, task_id, file_key, width, height, size_bytes, created_at)
  SELECT '<imageId>', user_id, id, '<file_key>', <width>, <height>, <size>, '<timeCreated>'
  FROM tasks WHERE id = '<itemId>';
  ```

### Unexpected traffic or costs

Normal use should cost under £2 a month, mostly for the alerts. Emails warn the owner when:

- the month's spending reaches 10%, 50%, 90% or 100% of the £23 budget. Billing data can be hours late.
- the app gets more than 2,000 requests, or sends more than 500 MB, within an hour. These arrive within minutes.

None of them stops the traffic. If it is not yours, take the app offline by removing public access from both services:

```sh
for service in web api; do
  gcloud run services remove-iam-policy-binding "personal-assistant-$service" \
    --project personal-assistant-518815 --region europe-west2 \
    --member allUsers --role roles/run.invoker
done
```

Within a few minutes, Google refuses every request with a 403 error before it reaches the app. Nobody can use the app, including you, but its data is not affected.

This is the one change to make outside Terraform. To bring the app back, plan and apply in `infra/`, which restores public access. Until then, do not apply anything else, and expect releases to fail at their last step.

### Secrets

Secret Manager holds two secrets. Add a new version by hand, then restart the API by releasing again:

- `database-url`: Neon's direct connection string, not the pooled one. Its settings must include `sslmode=verify-full&sslaccept=strict`. The API reads the first setting and Prisma's migration tool reads the second; without it, migrations do not check the database's certificate.
- `google-client-secret`: from the Google OAuth client, which also needs the redirect URI `<web address>/api/auth/google/callback`.
