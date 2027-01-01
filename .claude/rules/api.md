---
paths:
  - 'apps/api/**'
---

# API

- **The API counts what each choice of a filter would list, for the web app.** The web app has only a page of each list, so it asks `/counts`, which uses the same conditions as the list and allows for the other filters in use. Give a new filter its counts there too.
- The user's name comes from Google each time they sign in, so it is null until then. It is only for showing who is signed in. Google is asked for the `profile` scope for this, and nothing else from it is saved.
- Cloud Scheduler calls `POST /notification-checks`, `POST /morning-briefing/runs`, `POST /reminders/runs` and `POST /book-covers/runs`, each with a token that Google signs for that job's own service account. `SchedulerGuard` checks all of it, because the API's address is public: the signature, issuer, expiry, audience and exact account. These endpoints take no input, return nothing, are left out of the OpenAPI spec, and do not exist unless `NOTIFICATION_CHECKS_ACCOUNT`, `MORNING_BRIEFING_ACCOUNT`, `REMINDERS_ACCOUNT` or `BOOK_COVERS_ACCOUNT` is set. For local development, commands check notifications and find covers instead, and the first visit writes the briefing. Extend the same guard for any other scheduled endpoint, with an account of its own.
- On Google Cloud the API logs through `CloudLogger`, which writes JSON with only the fields it lists, and the request's trace ID. Do not log details as extra fields unless they can never hold what the user wrote.
- Tasks, recurring tasks, habits and images take an ID that the client chose, so that sending it again returns the existing item, as it is now, instead of creating another. There is no separate idempotency key, because the ID already is one and never expires. It is optional for tasks, because installed apps do not send it. Claude does not choose IDs, because it could not be relied on to send the same one again.
- An item's ID only identifies it. Those that clients choose are random and the others start with the time, so never read anything from an ID, and sort by it only to break ties.
- Change an existing item inside a transaction that first calls `lockItem`, so that simultaneous changes take turns and rules are checked against what is really saved. Call `holdItem` on anything else that a rule depends on, such as the project that a task is added to. Pass the transaction to everything called inside it. Dismissing notifications does not lock them, because no rule is checked first and one statement changes only those not yet dismissed.
- PostgreSQL stops any query of the API's after 10 seconds, including its wait for a lock, so that a stuck one does not hold locks long after its request. `PrismaService` sets this on each connection, because migrations and backups share `DATABASE_URL` and must not be limited. Do not use `pg`'s `statement_timeout` option instead: Neon has been reported to ignore it without an error.
- `apps/api/src/main.ts` starts error reports, then tracing, then imports the rest of the API. Tracing changes libraries as they load, so do not import `@nestjs/core`, Express or Prisma there or in anything it imports at the top.
