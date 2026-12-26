# Plan

How we build the first versions of the app, step by step. Long-term decisions and conventions live in [CLAUDE.md](CLAUDE.md); this file covers what to do next and what is finished.

## How to use this plan

Instructions for Claude:

1. Work on the first unfinished PR below. Do not start the next one until the current one is merged, unless asked.
2. Before starting, check the PR's **Needs** line. If something is missing, ask for it first.
3. Check current library docs and versions before installing or configuring anything; do not rely on memory.
4. Create one branch per PR. If a PR grows too large to review comfortably, split it and update this plan.
5. Tick an item (`[x]`) in the same PR that completes it, and only once it has been verified. Tick **Merged** items at the start of the next PR.
6. If the work shows that the plan is wrong, change the plan in the same PR and say so in the description. If a long-term decision changes, update `CLAUDE.md` too.
7. Milestones 2 onwards are outlines. Before starting one, settle its open questions with the owner and expand it into PRs with checklists like Milestone 1.

A PR is ready for review when its items are done, tests cover the new behaviour, all checks in the README pass, and any new setup steps are in the README.

## Milestone 1: thin end-to-end slice

**Outcome:** running locally, the owner can sign in with Google, then add, list and archive a to-do. Nobody else can sign in.

### PR 1: repository foundation

- [x] pnpm workspace covering `apps/*` and `packages/*`
- [x] Shared TypeScript, ESLint and Prettier configuration
- [x] GitHub Actions workflow for formatting, lint, typecheck, tests and build
- [x] README, `CLAUDE.md` and this plan
- [x] CI passes on GitHub
- [x] Merged
- [ ] Owner: protect `master` so the CI checks must pass before merging (optional)

### PR 2: API and database

**Needs:** Docker Desktop's WSL integration turned on for this distro.

- [x] Docker Compose file running PostgreSQL with a persistent volume and a health check
- [x] NestJS app in `apps/api`, with `typecheck`, `test` and `build` scripts so CI picks it up
- [x] Environment variables validated at startup, with a clear error when one is missing; `.env.example` added
- [x] Prisma connected to PostgreSQL, with a `User` model and the first migration
- [x] Public health endpoints: one showing the process is up, one showing the database is reachable
- [x] OpenAPI spec generated from the code
- [x] Global request validation and a consistent error response format
- [x] API tests running against a separate, real PostgreSQL test database
- [x] PostgreSQL available to the CI test job, with migrations applied
- [x] README covers starting the database, migrating and running the API
- [x] Merged

### PR 3: Google sign-in

**Needs:** a Google OAuth client. Claude provides the exact steps and redirect URL; the owner creates it and puts the credentials in their local `.env`, never in chat or git.

- [x] Sign-in start and callback endpoints in the API, using the authorization code flow with `state`, `nonce` and PKCE
- [x] Google ID token verified, and only the configured owner account with a verified email accepted
- [x] `Session` model storing a hash of an opaque token, with an expiry
- [x] Browser session cookie that is `HttpOnly`, `SameSite=Lax`, and `Secure` in production
- [x] The same guard accepts a session token as a bearer token, ready for mobile; issuing tokens to mobile is left until that app exists
- [x] Guard applied globally, so endpoints are private unless marked public
- [x] Protection against cross-site request forgery on requests that change data
- [x] Current-user and sign-out endpoints; signing out revokes the session on the server
- [x] Tests for: owner accepted, other account rejected, unverified email rejected, bad `state` rejected, expired and revoked sessions rejected, unauthenticated request rejected
- [x] Owner has signed in successfully with their real account
- [x] Merged

### PR 4: task API and generated client

Keep the model minimal. GTD states, due dates, projects, priority and tags are designed in Milestone 3.

- [x] `Task` model: ID, owner, title, optional description, archived time, created and updated times
- [x] Migration created once the owner has agreed the `Task` model
- [x] Endpoints to create, list, update and archive a task; there is no deletion, and unarchiving comes later
- [x] Every query limited to the signed-in user
- [x] Input validation, including empty and overlong titles
- [x] Tests for each endpoint, including invalid input, missing items and another user's items
- [x] `packages/api-client` with a typed client generated from the OpenAPI spec, usable from both browsers and React Native
- [x] CI fails if the generated client is out of date
- [x] Merged

### PR 5: web app

- [x] Next.js app in `apps/web` with Tailwind CSS and shadcn/ui
- [x] API reached through the web app's own origin, so session cookies work without cross-origin setup
- [x] Sign-in page, sign-out, and redirect to sign-in when there is no valid session
- [x] Google sign-in returns to the web app, including after a failed attempt, instead of showing API responses
- [x] Task page: add, list, edit and archive, with archived tasks kept apart from active ones
- [x] Loading, empty and error states
- [x] Usable by keyboard and at phone width
- [x] Playwright test covering add, archive, and persistence after a reload, using a session created directly in the test database rather than a sign-in bypass in the app
- [x] Playwright running in CI
- [ ] Playwright's report confirmed to be kept when a test fails in CI
- [x] One documented command that starts the web app and API together
- [ ] Owner has tried the full flow locally
- [x] Merged

## Milestone 2: first deployment

**Outcome:** the owner can use the app securely from their phone, and merged changes can be released repeatably.

**Decisions:** Cloud Run in London (`europe-west2`); PostgreSQL on Neon's free plan in London (`aws-eu-west-2`) until Milestone 5; the free `run.app` address, with no custom domain yet; automatic deployment on merge once PR 8 is done. The first deployment is done by hand to get the app live and to learn the parts before automating them.

### PR 6: production containers

- [x] Milestone expanded into PRs
- [x] Images for the API, the web app and database migrations, running as a non-root user and containing no secrets
- [x] Browser tests run the same web server as the production image
- [x] Images run together locally against an empty database: migrations, health, the `/api` proxy and the redirect to Google
- [x] Images build in CI
- [x] Merged

### PR 7: first deployment by hand

**Status:** the app is live. Its database has no backups of our own; see PR 9.

**Needs:** a Google Cloud project with billing, a Neon account, and the `gcloud` CLI signed in. Claude provides the exact steps; the owner enters credentials directly, never in chat or git.

- [x] Budget alert on the Google Cloud project
- [x] Artifact Registry, with old images cleaned up automatically
- [x] Neon database in London, using TLS
- [x] Secrets in Secret Manager, readable only by the services that need them
- [x] Migrations run as a Cloud Run job
- [x] API and web app on Cloud Run, scaling to zero, with a low limit on instances
- [x] Production OAuth redirect URL accepted by Google
- [ ] Owner has signed in and used the app on their phone
- [x] Commands recorded in the README
- [x] Merged

### PR 8: automatic deployment

- [x] Infrastructure defined in Terraform, adopting what PR 7 created rather than recreating it, with secret values kept out of its state
- [x] GitHub Actions deploys on merge to `master`, after the checks pass, without long-lived Google credentials
- [x] Migrations run before the new version receives traffic, and a failure stops the release
- [x] Database certificate checked by both the API and migrations, using `sslmode=verify-full&sslaccept=strict`
- [x] Release commands in the README replaced by the automatic process
- [x] Merged

### PR 9: backups and rollback (deferred)

**Deferred until just before the owner starts keeping real to-dos in the app.** Skip this PR until then. The database holds only test tasks, and Kubernetes will replace most of this work. If the owner relies on the app before that move, do this small version first:

- [ ] Daily database backup stored outside Neon, with an alert when it fails
- [ ] One restore tested
- [ ] Rollback steps written down and tried once
- [ ] Merged

## Milestone 3: real to-do app

**Next.** Start by settling the open questions with the owner.

**Outcome:** the app is good enough to replace Notion for to-dos.

**Open questions:** how closely to follow the Notion states (Inbox, Next, Waiting, Scheduled, Someday), how projects and tags relate, the priority scale, and what "fast capture" means on phone and desktop.

- [ ] Existing Notion database structure reviewed for design input; its data is not imported
- [ ] Data model and screens agreed, and this milestone expanded into PRs
- [ ] GTD states
- [ ] Due dates with an optional time, plus today and overdue views
- [ ] Lists or projects
- [ ] Priority and tags, with filtering
- [ ] Fast capture to the Inbox on phone and desktop
- [ ] App can be added to the phone's home screen
- [ ] Backups in place and a restore tested (PR 9), before the switch from Notion
- [ ] Owner has switched from Notion for to-dos

## Milestone 4: reminders

**Outcome:** reminders arrive on time on desktop and phone without the app being open.

**Open questions:** Cloud Tasks, Cloud Scheduler or another job mechanism; default reminder times; snoozing; quiet hours.

- [ ] Open questions settled and this milestone expanded into PRs
- [ ] Notification channel interface, with web push as the first channel
- [ ] Permission prompt and management of subscribed devices
- [ ] Reminders scheduled by something that works when Cloud Run has scaled to zero
- [ ] Retries that do not send duplicates, and failures that are visible
- [ ] Correct behaviour across time zones and daylight saving changes
- [ ] Delivery confirmed on the owner's desktop and Android phone

## Milestone 5: Kubernetes and observability

**Outcome:** the owner has learned to deploy and operate the app on Kubernetes, and problems in production are easy to see and diagnose.

**Open questions:** whether GKE stays on or is only run briefly, given the budget, and whether Grafana is hosted or self-managed.

- [ ] Open questions settled and this milestone expanded into PRs
- [ ] App running on a local Kubernetes cluster
- [ ] PostgreSQL running in Kubernetes with backups and a tested restore, replacing Neon
- [ ] Background workers running in Kubernetes, once a feature needs them
- [ ] App deployed to GKE, with costs measured
- [ ] Sentry for the API and web app
- [ ] Structured logs collected and searchable
- [ ] Grafana dashboards and a small set of useful alerts

## Later, order undecided

- Native Android app, probably React Native with Expo
- Notes
- Integrations such as Google Calendar and Gmail
- AI features such as summaries and a daily briefing
- Recurring to-dos
