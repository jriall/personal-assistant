# personal-assistant

> Yes, this is a simple personal assistant with its own cloud infrastructure. It is intentionally overengineered: built for my own personal use, and as an excuse to learn things.

A personal assistant for a single user. It keeps tasks, projects, areas, books and notes, on the web and in an Android app, and Claude can read and create tasks.

## Why

It has two purposes: to be useful every day, and to be a way for me to learn new things. The aim is to keep things simple, except where the complicated part is itself what I want to learn.

## How it fits together

It is a TypeScript monorepo, using pnpm:

| Directory             | What it is                                               |
| --------------------- | -------------------------------------------------------- |
| `apps/api`            | REST API, with NestJS, Prisma and PostgreSQL             |
| `apps/web`            | Web app for desktop, with Next.js and shadcn/ui          |
| `apps/mobile`         | Android app, with React Native and Expo                  |
| `packages/api-client` | Typed client, generated from the API's OpenAPI spec      |
| `packages/shared`     | Labels, date rules and error wording that the apps share |
| `infra`               | Google Cloud resources, defined with Terraform           |

The API holds all the business logic and is the only part that uses the database. The web app, the Android app and Claude are all clients of it.

The API and web app run on Google Cloud Run, with the database on Neon. Merging to `master` releases both.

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

The [docs folder](docs/README.md) covers development, the Android app, connecting Claude, images, deployment, monitoring and backups. [CLAUDE.md](CLAUDE.md) holds the long-term decisions and conventions.
