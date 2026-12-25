# personal-assistant

A single-user personal assistant, starting with to-dos. See [CLAUDE.md](CLAUDE.md) for the architecture and conventions, and [plan.md](plan.md) for the roadmap and progress.

## Setup

Requires [nvm](https://github.com/nvm-sh/nvm) and Docker with Compose.

```sh
nvm install
corepack enable
pnpm install
cp apps/api/.env.example apps/api/.env
```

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
- After changing endpoints, run `pnpm --filter @personal-assistant/api openapi` to update `apps/api/openapi.json`. The tests fail if it is out of date.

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
