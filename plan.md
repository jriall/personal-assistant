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
- [ ] CI passes on GitHub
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
- [ ] PostgreSQL available to the CI test job, with migrations applied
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
- [ ] Owner has signed in successfully with their real account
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
- [ ] Merged

### PR 5: web app

- [ ] Next.js app in `apps/web` with Tailwind CSS and shadcn/ui
- [ ] API reached through the web app's own origin, so session cookies work without cross-origin setup
- [ ] Sign-in page, sign-out, and redirect to sign-in when there is no valid session
- [ ] Google sign-in returns to the web app, including after a failed attempt, instead of showing API responses
- [ ] Task page: add, list, edit and archive, with archived tasks kept apart from active ones
- [ ] Loading, empty and error states
- [ ] Usable by keyboard and at phone width
- [ ] Playwright test covering add, archive, and persistence after a reload, using a session created directly in the test database rather than a sign-in bypass in the app
- [ ] Playwright running in CI, keeping its report when a test fails
- [ ] One documented command that starts the web app and API together
- [ ] Owner has tried the full flow locally
- [ ] Merged

## Milestone 2: first deployment

**Outcome:** the owner can use the app securely from their phone, and merged changes can be released repeatably.

**Open questions:** managed PostgreSQL provider, region, custom domain, and whether deployment is automatic on merge or manually approved. Check current prices against the budget in `CLAUDE.md`.

- [ ] Open questions settled and this milestone expanded into PRs
- [ ] Production container images for the API and web app
- [ ] Google Cloud project with a budget alert; infrastructure defined as code
- [ ] Managed PostgreSQL with backups, and one restore tested
- [ ] Secrets in Secret Manager
- [ ] API and web app on Cloud Run
- [ ] Deployment from GitHub Actions without long-lived Google credentials
- [ ] Database migrations run as a controlled release step
- [ ] Production OAuth redirect URL, and sign-in tested on the owner's phone
- [ ] Rollback steps written down and tried once

## Milestone 3: real to-do app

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
