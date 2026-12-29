# Personal assistant

A personal assistant for a single user, covering to-dos, projects, areas, books, notes and birthdays, and growing to cover reminders, integrations and summaries. It has two purposes: to be useful every day, and to be a place to learn infrastructure. Prefer simple solutions, except where the infrastructure is itself what we want to learn.

This file holds long-term decisions and conventions. [README.md](README.md) is a short overview, and setup, commands and guides are in [docs](docs/README.md). The owner tracks what is left to do outside this repository.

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
- **Claude is another client, through the MCP server in `apps/api/src/mcp`.** Its tools call the same services as the controllers, validate input with the same classes, and hold no business rules. They are not in the OpenAPI spec, because MCP clients ask the server what it can do. Each request stands alone, with no MCP sessions.
- **Keep shared code portable.** Shared packages must not depend on Next.js, browser-only or Node-only APIs. The Android app's engine has only the parts of `Intl` listed in `apps/mobile/jest-setup.js`, which removes the rest from its tests. Do not design API features that only work in a browser.
- **The web app is for desktop and online only.** Phones have their own app, so do not build phone layouts for the web. The Android app shows a saved copy of its lists without a connection, but adding and editing need one. Making changes offline would affect the data design, so discuss it before adding any.
- **Text in an offline copy cannot be edited.** It saves by itself, so the Android app locks it until the copy has been refreshed. Otherwise an old copy could replace newer text. Completed and archived tasks and archived notes are not loaded ahead, because they keep growing, so the app says when they are missing. Saving the text of a note updates the copy directly, because loading every note again at each pause in typing would be a lot of data. Every list of books and birthdays is loaded ahead, including read and archived ones, because there are far fewer of them. So is every recurring task, including stopped ones, but not its history. Lists on screen load a page at a time, and use the copy when a page cannot be loaded.
- **Lists in the Android app change properties, but not text.** Tapping a property in a row changes it, and tapping anywhere else opens the item. Each change offers Undo, which must also return anything the API changed with it, such as a book's dates or the day that a recurring task was done. Search results only open.
- **The Android app shows no message when something works.** The screen already shows it, so a message would only cover the list. The exception is what the screen cannot show: when a repeating task is next due after finishing one, and whether recurring tasks still add to a project or area that was archived. Failures are always explained, because the value returning to what it was does not say why.
- **Notification channels are pluggable.** Code that decides to notify must not know how the message is delivered.

### Hosting

- The app runs on Google Cloud Run. Kubernetes was ruled out because of its cost. Package services as ordinary containers, and keep provider-specific code at the edges.
- PostgreSQL is hosted by Neon in London. Use only standard PostgreSQL features and a plain connection string, so that moving to another host is a dump and restore. Backups do not use Neon's own features, for the same reason.
- Google Cloud resources are defined in `infra/` with Terraform and applied by hand. Do not change them in the console. GitHub Actions may only release: never give it permission to change infrastructure or read secrets. The one secret it holds is a Sentry token that can only upload source maps.
- Images are kept in their own private Cloud Storage bucket, never in the database or with the backups. Deleted files can be recovered for 90 days, to match how long backups are kept, so change both together.
- Services are stateless and may be stopped or scaled to zero at any time. Do not rely on local disk, in-memory state or in-process timers for anything that matters. A scheduled request usually keeps them awake, but only to avoid slow starts: nothing may depend on it.
- Configuration comes from environment variables, validated at startup.
- Keep running costs to about $30 a month. Raise anything that would exceed this before building it.

## Security and privacy

- Only the owner's Google account may sign in. The API owns authentication and supports browser cookies and mobile bearer tokens.
- Signing in on the phone must never need a browser, because the owner often blocks Chrome. Only `google-sign-in.ts` may import the sign-in library, which is new and has a single maintainer, so that it can be replaced.
- Endpoints are private by default. Making one public must be explicit and justified.
- Never add an authentication bypass, even for tests or local development.
- **This repository is public.** Anyone can read its files, full history, branches, pull requests, issues and Actions logs. Deleting something later does not remove it from the history.
- Never put secrets or personal data in any of those places, including in fixtures, screenshots, commit messages and CI output. This covers the owner's email address, billing account and real to-dos. Document each variable in `.env.example` with a placeholder.
- If a secret is ever pushed, replace it with a new one straight away. Removing the commit is not enough.
- Never log tokens, cookies or the contents of to-dos, notes or messages. Log unexpected errors through `describeError`, because Prisma's messages can repeat them.
- On Google Cloud the API logs through `CloudLogger`, which writes JSON with only the fields it lists, and the request's trace ID. Do not log details as extra fields unless they can never hold what the user wrote.
- Errors go to Sentry only through `toPrivateReport`, which copies what is known to be safe and leaves out the rest, including all but a few fixed phrases of each message. Do not turn on breadcrumbs, screenshots, session replay or tracing, because they record what the user sees and does. Crashes in Android's own code cannot go through it, so their messages are sent as they are. The browser sends its reports to our own `/error-reports`, which passes on nothing else about the request. The API has its own version of the same rules, in `error-reports.ts`, and sends a report before it replies, because Cloud Run may pause it afterwards.
- Traces leave the API and the web app only through each one's `PrivateSpanExporter`, which sends the listed attributes and drops the rest. The tracing libraries record Google's sign-in codes and errors' messages by default, and Next.js puts addresses in spans' names. Before adding an attribute to the list, check that it can never hold what the user wrote. `google-traces.ts` adds Google's token only when traces go to exactly Google's address, so keep that check. Cloud Run adds its own step to each trace, with the request's full address, which no setting prevents. Its request logs hold the same.
- Claude sees only the fields listed in the `mcp-*.ts` file for each kind of item, such as `mcp-task.ts`, which are copied by name. Everything a tool returns is sent to Anthropic, so ask the owner before adding a field or a tool. The list of tasks leaves out descriptions, to keep it short. Projects, areas and books include theirs, and the list of notes has only the start of each. For a task that repeats, Claude sees how often, but not when it was last done. Run every tool through `answer`, because the MCP library would otherwise send errors' messages to Claude and not log them.
- The MCP server and everything in `apps/api/src/oauth` are off unless `MCP_ENABLED` is `true`.
- Claude connects with OAuth, using `oidc-provider`. Only the apps in `APPS` may connect, and the owner approves every connection. Each has a session, whose ID is also the library's grant ID, so ending the session deletes its codes and tokens. The MCP server only takes these tokens, and the rest of the API never does. Add a permission for each new kind of data or change, so that the owner has to approve it. Requests that could never connect are refused in `checkRequest`, before anything is saved. The owner approves on the web app's `/connect` page. Signing in returns there with only the attempt's ID, never an address, so that a link cannot choose where signing in leads. Describe each new permission on that page.
- `OAuthAdapter` saves only a hash of each code and token. Support for apps that describe themselves is experimental in `oidc-provider`, so its minor version is fixed: read its changes and run `oauth.spec.ts` before moving.
- The web app's Content Security Policy, in `apps/web/src/proxy.ts`, only runs our own script files, and scripts in the page that carry the request's nonce. Pages are therefore rendered on each request, not built in advance. Allow a new source there only when a feature needs it. The images bucket is the only other origin that images may come from, through `IMAGES_URL`.
- The API's account can create, read and delete files in the images bucket, but not list them or change the bucket. It can sign links only as itself: grant that on its own account, never on the project, and never create a key file. Signed links let anyone who has one see the image until it expires, so never log or store them.
- Pin GitHub Actions to a commit, with the version in a comment.
- Integrations request the narrowest permissions that work. Personal content may be sent to an AI provider's API when a feature needs it, but send only what is relevant.

## Data

- Every user-owned record has an owner, and every query filters by it, even though there is only one user.
- Store moments in time in UTC. Keep date-only values, such as a due date without a time, as dates rather than midnight timestamps.
- A to-do is called a task in the code, API and database.
- A task's action is the list it sits in, and its status is its progress. Not doing records a decision not to do it, while archiving only puts it away.
- A scheduled task must have a due date. Changing a task without one to scheduled asks for the date and saves both in one request, and cancelling changes neither.
- A recurring task, in `recurring_tasks`, is a template with a schedule. Each time it is due is an ordinary row in `tasks`, called an occurrence. `scheduled_on` is the date that the schedule gave, and snoozing changes only `due_date`. `finished_on` is the day it was really done or skipped, while `completed_at` is when that was recorded.
- `src/recurring-tasks/schedule.ts` works out every date of a recurring task, from dates it is given. Clients never do. Set dates always count from `starts_on`, not from the date before, so that the 31st does not become the 28th after a February.
- Editing a recurring task also changes its unfinished tasks, but only each field that still has the old value, so there is nothing that records what the user changed. Changing its schedule always moves the current task. Pausing hides that task, and stopping archives the recurring task but leaves its last task open.
- A recurring task always has exactly one open occurrence, unless it is paused or stopped. Finishing or skipping it shows the next, and reopening it hides that one again. `OccurrencesService` holds these rules for both tasks and recurring tasks, so never create or finish an occurrence elsewhere.
- A hidden occurrence has `withdrawn_at`, because tasks are never deleted. Every query that reads tasks for a client must leave these out. `lockItem` still locks them, because the rules change them.
- Recurring tasks have a tab beside the task lists in both apps. It is not one of the shared `views`, because the API lists them separately. Their page saves with a button, unlike other items, because a change can move the upcoming task.
- To change an occurrence, lock its recurring task first and then the task, or requests can block each other. `OccurrencesService.changeTask` does this, so change any task through it.
- Archiving an open occurrence skips it, and restoring it opens it again, because versions of the Android app from before it had recurring tasks cannot ask whether to skip or stop.
- A project has its own status and due date, separate from those of its tasks. Neither is worked out from the other or limits it: a finished project can have open tasks and accept new ones, and can be due before them. The two kinds of status have the same values for now, but are separate types in the database and API so that either can change.
- Tasks, books, notes, projects and areas have descriptions, which are Markdown and work in the same way. Every client must keep any format that another client can add, so support a new format in the installed Android app before adding it to the web app.
- Descriptions may hold headings, bold, italic, strikethrough, inline code, links, nested bullet and numbered lists, checklists, quotes and code blocks. Every other format is turned off in the web editor, because Markdown or the Android editor could not keep it.
- The web editor is BlockNote, without its `xl-*` packages, which are GPL or paid. The Android editor is `react-native-enriched-markdown`, which is native. It uses an exact nightly version until 1.3.0 is released, because 1.2.0 cannot edit checklists, quotes or code blocks. Move to 1.3.0 when it is released.
- `toEditor` and `fromEditor` in the Android app convert descriptions for its editor, which would otherwise lose some formats, and its tests use the editor's own reader and writer. Run them before changing its version, and check typing on the phone. Inline code shows there as plain text with its backticks. Editing on the phone starts every numbered list from 1, and allows lists six levels deep. Pasting there does not go through `toEditor`, so it loses inline code marks and tables.
- A book can be in several areas, but has no project. A finish date is only for a book that has been read, and is never before the start date. The API fills in today as the start or finish date when the status changes, so that every client behaves the same.
- A birthday is a person's name with a day, a month and an optional year, in separate columns because the year may not be known. The API works out the next date and age, so that every client agrees. In years without 29 February, that birthday is on the 28th. In the Android app birthdays open from the header, because five tabs is the most that Material Design allows, and are saved with a button, because the date on the way from one to another may not exist.
- Tasks, projects, areas, books and notes can each have up to 20 images. Unlike the items, an image is deleted: its row stays, marked as deleted, so that a fall in the number of rows still means lost data, and its files are removed. If that fails, it is tried again at the next upload or delete.
- Items hold only the ID and size of each image. Links to the files are a separate request, and are never part of an item, because the apps save items.
- Only what `cleanImage` makes is ever stored, never the uploaded file, because that can hold a location or something malicious. It accepts only still JPEG, PNG and WebP images. The API handles one upload at a time and refuses images that would take too much of its 512 MB of memory. Before raising a limit there, or changing the memory settings in the `Dockerfile`, upload the largest images allowed to a container with 512 MB, several times in a row.
- Clients send images one at a time, and try again with the same ID. They keep links in memory only, and ask for new ones when a link stops working.
- The Android app shrinks photos and converts HEIC before uploading. It saves thumbnails under the image's ID, to show them without a connection, and never saves whole images: load those with `cachePolicy="memory"`. `forgetImages` removes everything when the session ends, and temporary copies are deleted after each upload and when the app starts. Use `expo-image` for them, because React Native's own `Image` saves what it loads.
- Each attempt to upload an image has its own `file_key`, so cleaning up after one can never remove another's files. The app chooses the image's ID, so trying again cannot add it twice.
- Keep the Cloud Storage library's own retries off. In 9.1.0 they never stop while Cloud Storage is unavailable, and then crash the API. `ImageStorage` tries again once itself.
- A note is placed like a task: it can have a project or its own area, and in a project it takes the project's area. `PlaceService` holds this rule for both. A note's description can be 100,000 characters, five times longer than others.
- Change an existing item inside a transaction that first calls `lockItem`, so that simultaneous changes take turns and rules are checked against what is really saved. Call `holdItem` on anything else that a rule depends on, such as the project that a task is added to. Pass the transaction to everything called inside it.
- Each service makes its own changes, then calls `EventsService.record` in the same transaction, so that if the event cannot be saved, neither is the change. `EventsService` only ever writes to `events`. Record every way of creating, changing, archiving, restoring or deleting an item, except for noting that a deleted image's files are gone. Also record each search, each thing that Claude reads, and each session that starts or is ended, always through `SessionService`. A new tool that lets Claude read something needs its own event in `claude-events.ts`. Nothing stops a missing call, so extend `events.spec.ts` or the feature's own tests with each new one. The `event_mismatches` view finds changes that were not recorded, and each backup checks it. The `item_states` view under it repeats each `toState` in SQL, so change both together, in a new migration. PostgreSQL will not change or drop a column that the view uses until the view is dropped.
- Each feature defines its events beside its service, such as `task-events.ts`, as types that extend `BaseEvent`. Each event has its own type with a single name, and a function that builds it, such as `taskArchivedEvent`, even where that repeats another. An event does not need to be about an item: `reminder.sent` could have only its own `data`. Put anything specific to one event in `data`, not in a new column.
- `events` is a history for analytics, and is only ever added to. It holds facts, such as a status going from one value to another. What counts as postponed or finished is for queries to decide, so that a definition can change later. Nothing else may depend on events, such as notifications, without a separate decision.
- Events never hold what the user wrote, only its length, so copy each field by name. After adding a column to an item, decide whether its events should hold it.
- An item's events copy its own columns as they are saved, never what the API works out from them, so the area of something in a project is found through the project's events. [docs/events.md](docs/events.md) explains how to read events.
- Events outlive the code. Do not rename an event or a field, or change what it means: add another. Put units in names, such as `durationMs`.
- An event's `deviceTimeZone` is where the device was, and the user's own `timeZone` still decides what today is. Its `source` comes from how the request signed in, so `android` means any bearer token. Give another app its own source before letting it sign in that way. Signing in happens before that is known, so `AuthService` says it instead. Only requests can record events so far: scheduled work first needs a way to say that its source is `system`, or `record` throws and undoes its change.
- Search runs in PostgreSQL and reads the items themselves. There is no search index, because there is far too little text to need one, so there is nothing to keep up to date. It ignores capitals and accents and finds parts of words. Similar spellings in titles and authors are only used when nothing matches exactly. Anything new that the user can write should be added to `SearchService`. Recurring tasks are left out, because their text mostly repeats that of their occurrences, which are found. Claude can only search if it may read everything that a search can find, so add the permission for any new kind of item to `REQUIRED` in `search-tools.service.ts`. Clients send `isRefresh` when they load the same results again, so that it is not recorded as another search. The Android app cannot search without a connection, because its copy leaves out completed and archived items, and would need its own version of these rules.
- Search text is as private as what it finds, and Cloud Run logs the address of every request. Send it in the body of a request, never in an address that reaches a server. The web app keeps it after the `#`, which browsers do not send.
- Tasks, books, notes, birthdays, projects, areas and users are archived, never deleted. The database blocks deleting anything that is still in use, such as a user who has tasks.
- Change the schema only through committed Prisma migrations. Never edit a migration that has been merged.
- Migrations must work with the version of the app already running. Split destructive changes over more than one release.

## Code

- Keep TypeScript strict. Avoid `any`, non-null assertions and disabled lint rules; if one is unavoidable, explain why in a comment.
- `apps/api/src/main.ts` starts error reports, then tracing, then imports the rest of the API. Tracing changes libraries as they load, so do not import `@nestjs/core`, Express or Prisma there or in anything it imports at the top.
- Validate data where it enters the system: requests, environment variables and third-party responses.
- Organise API code by feature, not by technical layer. Keep controllers thin and put logic in services.
- Add an abstraction or dependency when there is a present need, not in anticipation of one.
- Comments explain why, not what.
- Use Node 24. pnpm downloads it and runs every script with it, whatever version the terminal has (`devEngines` in `package.json`). Keep `.nvmrc`, which CI uses, and the `Dockerfile` on the same major version. TypeScript stays on 6.0.x until `typescript-eslint` supports 7. Prisma stays on 7: version 8 replaces `@prisma/client` with a different set of packages, so moving is a deliberate migration. Expo decides the versions of React and React Native packages in `apps/mobile`: update them with `expo install --fix`, not one at a time. `.github/dependabot.yml` repeats these limits, so change both together.

## Testing

- Unit test logic with meaningful branches.
- Test API behaviour over HTTP against a real PostgreSQL database; do not mock Prisma. Do mock third-party services. Tests and local development must never use the real images bucket: `IMAGES_ENDPOINT` points to a stand-in.
- Keep Playwright end-to-end tests to the core user flows, because they are slow to run. Cover variations and edge cases with unit or API tests, and extend an existing flow before adding a new test.
- Fix a bug by first writing a test that fails because of it.
- Tests must be independent of each other, the current time and the network.

## Workflow

- Work in small pull requests that the owner reviews. Do not commit directly to `master` or merge pull requests.
- Write descriptive pull request descriptions: what the change does and how it works, the main decisions and why, what was left out, how it was tested, and where to focus the review.
- Before pushing, run all the checks listed in [docs/development.md](docs/development.md#checks). Do not weaken or skip a check to make it pass.
- Check current library documentation and versions before installing or configuring anything. Do not rely on memory.
- Update documentation in the same pull request as the change it describes. Lasting decisions belong here, and everything else in `docs/`. Keep the README a short overview.
- When a pull request changes `infra/`, say so clearly in its description, and whether to apply the change before or after the app is released, and why.
- Before applying a Terraform change, show the owner a summary of the plan, pointing out anything that is deleted, replaced or changes permissions. Apply only that saved plan, and only once the owner has agreed to it. If it has to be planned again, ask again.
- Ask before making a decision that would be hard to reverse.
