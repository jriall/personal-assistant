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

Then fill in the empty values in `apps/api/.env`, as described next. Never commit this file.

The last command turns on the Git hooks in `.githooks`, which reject pushes to `master`. It applies to every worktree of the clone.

### Google sign-in

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create a project, or choose an existing one.
2. Go to **Google Auth Platform** and complete the initial setup, choosing **External** as the audience.
3. Under **Audience**, leave the app in testing and add your Google account as a test user.
4. Under **Clients**, create a client of type **Web application** with these authorized redirect URIs:
   - `http://localhost:3001/auth/google/callback`
   - `http://localhost:3000/api/auth/google/callback` (for the web app, once it exists)
5. Copy the client ID and secret into `apps/api/.env`, and set `OWNER_EMAIL` to the same Google account.

With the API running, sign in at <http://localhost:3001/auth/google>. You should end up at `/auth/me`, showing your email address.

## Running the API

```sh
docker compose up -d --wait
pnpm --filter @personal-assistant/api db:migrate
pnpm --filter @personal-assistant/api dev
```

The API runs at <http://localhost:3001>. `/health/live` shows that the process is up, and `/health/ready` that it can reach the database.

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

`pnpm format` fixes formatting.
