# personal-assistant

> Yes, this is a massively over-engineered personal assistant. That is intentional: I built it for my own use, and as a vehicle to learn things.

A personal assistant for a single user. It keeps tasks, projects, areas, books, notes, birthdays and habits, on the web and in an Android app, and says when a birthday is coming up. Claude can read everything but habits, create tasks, books, notes and birthdays, and change tasks, birthdays and the status of books.

## Why

It has two purposes: to be useful every day, and to be a way for me to learn new things. The aim is to keep things simple, except where the complicated part is itself what I want to learn.

## How it fits together

It is a TypeScript monorepo, using pnpm:

| Directory             | What it is                                               |
| --------------------- | -------------------------------------------------------- |
| `apps/api`            | REST API, with NestJS, Prisma and PostgreSQL             |
| `apps/web`            | Web app, with Next.js and shadcn/ui                      |
| `apps/mobile`         | Android app, with React Native and Expo                  |
| `packages/api-client` | Typed client, generated from the API's OpenAPI spec      |
| `packages/shared`     | Labels, date rules and error wording that the apps share |
| `infra`               | Google Cloud and Cloudflare, defined with Terraform      |

The API holds all the business logic and is the only part that uses the database. The web app, the Android app and Claude are all clients of it.

The API and web app run on Google Cloud Run, with the database on Neon. Merging to `master` releases both, and sends most changes to the Android app.

## Key decisions

- **The API owns every rule.** Its OpenAPI spec is the contract, and the web and Android apps use a client generated from it.
- **The web app is designed for desktop first, but also works on tablets and phones.** Android phones have their own app as well. The Android app shows a saved copy of its lists without a connection, and can add tasks, but other changes need one.
- **Only one Google account can sign in**, and the owner approves each connection from Claude.
- **What the user writes stays private.** Logs, traces, error reports and the history of events are designed to leave it out, and Claude sees only an approved list of fields.
- **Items are archived, never deleted.** Only images can be deleted, and their files can be recovered for 90 days.
- **Every change to an item is recorded as an event**, in the same transaction as the change.
- **Hosting is cheap and easy to move.** The services are ordinary containers that can stop at any time, and the database uses only standard PostgreSQL. Kubernetes would have cost too much.
- **Infrastructure is code, applied by hand.** GitHub can release the app, but cannot change its infrastructure or read its secrets.

[CLAUDE.md](CLAUDE.md) and [.claude/rules](.claude/rules) have the full list, with the conventions that follow from it.

## Get started

You need [nvm](https://github.com/nvm-sh/nvm) and Docker with Compose.

1. Install everything and create the settings files:

   ```sh
   nvm install
   corepack enable
   pnpm install
   cp apps/api/.env.example apps/api/.env
   cp apps/web/.env.example apps/web/.env
   git config core.hooksPath .githooks
   ```

2. Set up [Google sign-in](docs/development.md#google-sign-in), and fill in its values in `apps/api/.env`.
3. Start the app:

   ```sh
   docker compose up -d --wait
   pnpm --filter @personal-assistant/api db:migrate
   pnpm dev
   ```

4. Open <http://localhost:3000>.

After the first time, `pnpm dev` is enough.

## More information

The [docs folder](docs/README.md) covers development, the Android app, connecting Claude, images, events, deployment, monitoring and backups.
