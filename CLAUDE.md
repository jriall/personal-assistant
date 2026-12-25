# Personal assistant

A personal assistant for one user, starting with to-dos. Feature and infrastructure milestones alternate. The to-do app succeeds if it replaces a Notion GTD database through faster capture, reliable reminders, and ownership of the data and code.

## Architecture

Planned layout; directories are added as each piece is built.

- `apps/api`: NestJS REST API with a generated OpenAPI spec, PostgreSQL and Prisma
- `apps/web`: Next.js, React and shadcn/ui; responsive, online only
- `packages/api-client`: typed client generated from the OpenAPI spec
- `apps/mobile`: possible future React Native / Expo app

## Rules

- Business logic lives in the API, never in Next.js, so a mobile client can use all of it.
- The API owns Google sign-in, allows only the owner's account, and must support browser cookies and mobile tokens.
- Every endpoint requires authentication unless deliberately public, such as health checks.
- Notification channels are pluggable. Web push comes first.
- Reminders must not rely on in-process timers: Cloud Run can scale to zero.
- Never commit secrets. Document variables in `.env.example`.

## Working practices

- Use Node 24 (`.nvmrc`) and pnpm.
- TypeScript stays on 6.0.x until `typescript-eslint` supports 7.
- Make small pull requests for review; do not commit directly to `master`.
- Before pushing, run `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`.
- Testing: unit tests for logic, API tests against real Postgres, and a few Playwright tests for key flows.

## Roadmap

1. Thin slice: monorepo, CI, database, sign-in, and add/list/complete a to-do
2. First deployment: Cloud Run and a small managed Postgres
3. Real to-do app: GTD states, due dates, projects, priority, tags and fast capture. Review the existing Notion database for design input; do not import its data.
4. Reminders: background jobs and web push
5. Kubernetes and observability: GKE, Sentry, Grafana and logging, with a cloud budget of about $30 a month
6. Later, order open: Expo app, notes, integrations, AI features, recurring tasks
