# Personal assistant

A personal assistant for a single user, covering to-dos, projects, areas, books, notes, birthdays and habits, and growing to cover reminders, integrations and summaries. It has two purposes: to be useful every day, and to be a place to learn infrastructure. Prefer simple solutions, except where the infrastructure is itself what we want to learn.

This file holds the long-term decisions and conventions that affect most work, and `.claude/rules` holds those for [each part](#rules-for-each-part). [README.md](README.md) is a short overview, and setup, commands and guides are in [docs](docs/README.md). The owner tracks what is left to do outside this repository.

## Commands

Run these in the root of the repository. [docs/development.md](docs/development.md) has the rest.

- `pnpm dev`: start the database, the API and the web app
- `pnpm format:check`, `pnpm lint`, `pnpm typecheck`, `pnpm test` and `pnpm build`: the full checks, which CI runs. See [Workflow](#workflow) for what to run locally. The API's tests need the database running
- `pnpm format`: fix formatting
- `pnpm --filter @personal-assistant/api test test/tasks.spec.ts`: one test file
- `pnpm e2e`: the browser tests
- `pnpm --filter @personal-assistant/api db:migrate`: create and apply a migration after changing the schema
- `pnpm --filter @personal-assistant/api openapi`, then `pnpm --filter @personal-assistant/api-client generate`: update the spec and client after changing endpoints

## Rules for each part

The rules for each part of the app are in `.claude/rules`. Claude Code loads a file there when a file that it covers is read or edited, but not while planning, searching or changing files with a command such as `sed`. It loads none for files outside the folder that it was started in, so start it in the root of the repository. Before designing or changing something, read the files that cover it:

- `api.md`: filter counts, scheduled endpoints, IDs, locking and slow queries
- `events.md`: recording every change, and what events may hold
- `web.md`: screen sizes, installing it, Undo and the Content Security Policy
- `mobile.md`: offline copies, waiting tasks, navigation, forms and updates
- `interface.md`: layout, colour, lists and animations in both apps
- `homepage.md`: what is on it and in which order, and the ships
- `items.md`: tasks, due dates, projects, books, notes and birthdays
- `recurring-tasks.md`: schedules and occurrences
- `descriptions.md`: Markdown and its two editors
- `habits.md`: targets, pauses, streaks and history
- `book-covers.md`: finding the covers of books, and what goes to Open Library
- `uploads.md`: images, covers, attachments and their buckets
- `notifications.md`: notifications, push notifications and reminders
- `calendar.md`, `morning-briefing.md`, `area-suggestions.md`, `weather.md` and `search.md`: each of those features, and what may leave the app for it
- `claude.md`: the MCP server, what Claude may see, and OAuth
- `planta.md`: how many plants need care, and the connection to Planta
- `monitoring.md`: what error reports and traces may hold
- `infrastructure.md`: hosting, Terraform, releases and backups

## Architecture

pnpm monorepo in TypeScript.

- `apps/api`: NestJS REST API, PostgreSQL, Prisma
- `apps/web`: Next.js, React, shadcn/ui
- `apps/mobile`: Android app, React Native with Expo, React Native Reusables (shadcn/ui for React Native) and Uniwind (Tailwind)
- `packages/api-client`: typed client generated from the API's OpenAPI spec
- `packages/shared`: labels, date rules and error wording that the web and Android apps have in common
- `packages/migrate`: lists only Prisma, so that the image that applies migrations needs nothing else

### Boundaries

- **The API owns all business logic and data access.** The web app is one client among several. Do not put business rules in Next.js server actions or route handlers, or access the database from there.
- **Browsers reach the API through the web app's own origin.** The web app forwards `/api`, which keeps session cookies same-site. Sign-in redirects rely on this too. The Android app calls the API directly with a bearer token.
- **The OpenAPI spec is the contract.** Clients use the generated client, never handwritten requests or duplicated types. Never edit generated code; change the API and regenerate.
- **API changes must work with installed apps.** The Android app can be older than the API. Do not remove or rename anything it uses, or make a new request field required, until no installed version depends on the old behaviour. The app must cope with values it does not recognise, and an API change goes live before the app that needs it.
- **Decide for each list request whether it needs a page or everything.** Lists return everything unless given a `limit`, because installed apps, names, choices and offline copies need every item. A list on screen must ask for a page, show the API's `total` as its count, and offer Load More. Review this choice whenever adding or changing a request for a list, as nothing fails when it is wrong.
- **Keep shared code portable.** Shared packages must not depend on Next.js, browser-only or Node-only APIs. The Android app's engine has only the parts of `Intl` listed in `apps/mobile/jest-setup.js`, which removes the rest from its tests. Do not design API features that only work in a browser.

### Hosting

- Services are stateless and may be stopped or scaled to zero at any time. Do not rely on local disk, in-memory state or in-process timers for anything that matters. A scheduled request usually keeps them awake, but only to avoid slow starts: nothing may depend on it.
- Configuration comes from environment variables, validated at startup.
- Keep running costs to about $30 a month. Raise anything that would exceed this before building it.

## Security and privacy

- Only the owner's Google account may sign in. The API owns authentication and supports browser cookies and mobile bearer tokens.
- Endpoints are private by default. Making one public must be explicit and justified.
- Never add an authentication bypass, even for tests or local development.
- **This repository is public.** Anyone can read its files, full history, branches, pull requests, issues and Actions logs. Deleting something later does not remove it from the history.
- Never put secrets or personal data in any of those places, including in fixtures, screenshots, commit messages and CI output. This covers the owner's email address, billing account and real to-dos. Document each variable in `.env.example` with a placeholder.
- If a secret is ever pushed, replace it with a new one straight away. Removing the commit is not enough.
- Never log tokens, cookies or the contents of to-dos, notes or messages. Log unexpected errors through `describeError`, because Prisma's messages can repeat them.
- Ask the owner before sending anything new to an AI provider or in a push notification, and before giving Claude a new field or tool.
- Integrations request the narrowest permissions that work. Personal content may be sent to an AI provider's API when a feature needs it, but send only what is relevant.

## Data

- Every user-owned record has an owner, and every query filters by it, even though there is only one user.
- Store moments in time in UTC. Keep date-only values, such as a due date without a time, as dates rather than midnight timestamps.
- A to-do is called a task in the code, API and database.
- Tasks, books, notes, birthdays, habits, projects, areas and users are archived, never deleted. The database blocks deleting anything that is still in use, such as a user who has tasks.
- Change the schema only through committed Prisma migrations. Never edit a migration that has been merged.
- Migrations must work with the version of the app already running. Split destructive changes over more than one release.

## Code

- Keep TypeScript strict. Avoid `any`, non-null assertions and disabled lint rules; if one is unavoidable, explain why in a comment.
- Validate data where it enters the system: requests, environment variables and third-party responses.
- Organise API code by feature, not by technical layer. Keep controllers thin and put logic in services.
- Add an abstraction or dependency when there is a present need, not in anticipation of one.
- Comments explain why, not what.
- Use Node 24. pnpm downloads it and runs every script with it, whatever version the terminal has (`devEngines` in `package.json`). Keep `.nvmrc`, which CI uses, and the `Dockerfile` on the same major version. TypeScript stays on 6.0.x until `typescript-eslint` supports 7. Prisma stays on 7: version 8 replaces `@prisma/client` with a different set of packages, so moving is a deliberate migration. Expo decides the versions of React and React Native packages in `apps/mobile`: update them with `expo install --fix`, not one at a time. `.github/dependabot.yml` repeats these limits, so change both together.

## Testing

- Unit test logic with meaningful branches.
- Evals, and any other script or test that calls a real LLM API, cost money. This applies in every folder and to every provider. Never run them in CI. Never run them locally without the owner's explicit permission for that run, after saying which model and about how much it will cost, even where this file or one in `.claude/rules` says to run them.
- Test API behaviour over HTTP against a real PostgreSQL database; do not mock Prisma. Do mock third-party services. Tests and local development must never use the real images bucket: `IMAGES_ENDPOINT` points to a stand-in. Tests must never use the real Open-Meteo, Planta, Open Library, Anthropic or Firebase either: `WEATHER_ENDPOINT`, `PLANTA_ENDPOINT`, `OPEN_LIBRARY_ENDPOINT` and `OPEN_LIBRARY_COVERS_ENDPOINT`, `ANTHROPIC_ENDPOINT` and `FCM_ENDPOINT` point to theirs.
- Keep Playwright end-to-end tests to the core user flows, because they are slow to run. Cover variations and edge cases with unit or API tests, and extend an existing flow before adding a new test.
- Fix a bug by first writing a test that fails because of it.
- Tests must be independent of each other, the current time and the network.

## Workflow

- Work in small pull requests that the owner reviews. Do not commit directly to `master` or merge pull requests.
- Write descriptive pull request descriptions: what the change does and how it works, the main decisions and why, what was left out, how it was tested, and where to focus the review.
- Run only quick, relevant checks locally, and leave the full set to CI, which runs it in parallel. Do not run checks before starting a change. While developing, run the tests for the feature being changed. Before pushing, run the [quick checks](docs/development.md#before-pushing). Run a full suite, the build or the browser tests locally only when the change directly affects them, such as their configuration or a browser test itself, or to fix a failure in CI.
- After pushing, open a draft pull request without asking, if the branch has none, because CI only runs on pull requests. Watch CI and fix what fails. Work is not finished until every CI job passes, including any that GitHub does not require. Say so plainly if they have not finished.
- Do not weaken or skip a check to make it pass.
- Check current library documentation and versions before installing or configuring anything. Do not rely on memory.
- Update documentation in the same pull request as the change it describes. Put a lasting decision in the narrowest file in `.claude/rules` that covers it, or here only if it affects most work. Everything else belongs in `docs/`. Keep the README a short overview.
- When a pull request changes `infra/`, say so clearly in its description, and whether to apply the change before or after the app is released, and why.
- Before applying a Terraform change, show the owner a summary of the plan, pointing out anything that is deleted, replaced or changes permissions. Apply only that saved plan, and only once the owner has agreed to it. If it has to be planned again, ask again.
- Ask before making a decision that would be hard to reverse.

## Agent skills

- Before you create, read or change a spec or ticket, read `docs/agents/issue-tracker.md`.
- Before you apply a triage label, read `docs/agents/triage-labels.md`.
- Before you name a domain concept, read `docs/agents/domain.md`.
