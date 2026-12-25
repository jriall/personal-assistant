# personal-assistant

A single-user personal assistant, starting with to-dos. See [CLAUDE.md](CLAUDE.md) for the architecture and conventions, and [plan.md](plan.md) for the roadmap and progress.

## Setup

Requires [nvm](https://github.com/nvm-sh/nvm) and Docker with Compose.

```sh
nvm install
corepack enable
pnpm install
cp apps/api/.env.example apps/api/.env
git config core.hooksPath .githooks
```

`pnpm install` also downloads Node 24 for this repo, and every `pnpm` command uses it. You don't need to run `nvm use` in each new terminal.

Then fill in the empty values in `apps/api/.env`, as described next. Never commit this file.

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

This starts the web app at <http://localhost:3000> and the API at <http://localhost:3001>. Always use the web app's address in the browser: it forwards `/api` to the API, and sign-in only works there. Set `API_URL` for the web app if the API runs somewhere else.

The API has two health checks: `/health/live` shows that the process is up, and `/health/ready` that it can reach the database.

`docker compose down` stops the database and keeps its data.

## Changing the API

- After editing `apps/api/prisma/schema.prisma`, run `pnpm --filter @personal-assistant/api db:migrate` to create a migration, apply it and regenerate the Prisma client.
- After changing endpoints, run `pnpm --filter @personal-assistant/api openapi` to update `apps/api/openapi.json`, then `pnpm --filter @personal-assistant/api-client generate` to update the typed client. The tests fail if either is out of date.

## Checks

CI runs each of these on every pull request:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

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
- `web`: the web app. It needs `API_URL`, the API's address without `/api`.
- `migrate`: applies database migrations and exits. It needs `DATABASE_URL`, and runs before a new version of the API is released.

```sh
docker build --target api -t personal-assistant-api .
```

Settings and secrets are passed when a container starts and are never built in. CI builds all three on every pull request.

## Deployment

The app runs on Google Cloud Run in London (`europe-west2`), with its database on [Neon](https://neon.com). Releases are made by hand until deployment is automated.

| Resource                             | Purpose                                                                                   |
| ------------------------------------ | ----------------------------------------------------------------------------------------- |
| `personal-assistant-web`             | Cloud Run service for the web app. Use its address in the browser.                        |
| `personal-assistant-api`             | Cloud Run service for the API. Publicly reachable, but endpoints need a session.          |
| `personal-assistant-migrate`         | Cloud Run job that applies migrations.                                                    |
| `app`                                | Artifact Registry repository. Deletes images after 7 days, except the latest 3 of each.   |
| `database-url`                       | Secret holding Neon's direct connection string, not the pooled one.                       |
| `google-client-secret`               | Secret from the Google OAuth client.                                                      |
| `api-`, `web-` and `migrate-runtime` | Service accounts. Each can read only the secrets it needs, and the web app can read none. |

The production Google OAuth client also needs the redirect URI `<web address>/api/auth/google/callback`.

### Releasing

Requires the [`gcloud` CLI](https://cloud.google.com/sdk/docs/install), signed in with the project selected. Run once to let Docker push images:

```sh
gcloud auth configure-docker europe-west2-docker.pkg.dev
```

Then, from an up-to-date `master` with no local changes:

```sh
export CLOUDSDK_RUN_REGION=europe-west2
TAG=$(git rev-parse --short HEAD)
IMAGES=europe-west2-docker.pkg.dev/$(gcloud config get project)/app

for target in api migrate web; do
  docker build --target $target -t $IMAGES/$target:$TAG . && docker push $IMAGES/$target:$TAG || break
done
```

Apply migrations, and continue only if this succeeds:

```sh
gcloud run jobs deploy personal-assistant-migrate --image $IMAGES/migrate:$TAG --execute-now --wait
```

```sh
gcloud run deploy personal-assistant-api --image $IMAGES/api:$TAG
gcloud run deploy personal-assistant-web --image $IMAGES/web:$TAG
```

These keep each service's existing settings and secrets.
