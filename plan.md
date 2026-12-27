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
- [x] `master` protected, so the CI checks must pass before merging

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
- [x] Playwright's report confirmed to be kept when a test fails in CI
- [x] One documented command that starts the web app and API together
- [ ] Owner has tried the full flow locally
- [x] Merged

## Milestone 2: first deployment

**Outcome:** the owner can use the app securely from their phone, and merged changes can be released repeatably.

**Decisions:** Cloud Run in London (`europe-west2`); PostgreSQL on Neon's free plan in London (`aws-eu-west-2`); the free `run.app` address, with no custom domain yet; automatic deployment on merge once PR 8 is done. The first deployment is done by hand to get the app live and to learn the parts before automating them.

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

### PR 9: backups and rollback

**Next: the tests below.** Backups are running, but restoring one has not been tried. Finish these before the owner starts keeping real to-dos in the app. The steps are in the README.

**Decisions:** a dump to Cloud Storage every 6 hours, kept for 90 days. Neon's own backup features are not used, so the same restore works on any host.

- [x] Backup job, bucket, schedule and alerts defined, and the script tested
- [x] Restore and rollback steps written down
- [x] Owner has applied the Terraform changes, and a backup has succeeded
- [x] Merged
- [x] A scheduled backup has run by itself
- [ ] Restore tested: load a real backup into a spare Neon project and check the data, with the live app untouched
- [ ] Switch-over tested: move the live app to a restored database, while it holds only test tasks
- [ ] Alerts tested: pause the schedule for just over 7 hours, confirm that the email arrives, then turn it back on
- [ ] Rollback tested: send the API's traffic to the previous version, then back to the latest
- [ ] README corrected with anything the tests showed to be wrong or unclear

## Milestone 3: real to-do app

Work through the stages in order.

**Outcome:** the app is good enough to replace Notion for to-dos.

The design follows the owner's Notion task manager and photos of an app called SecondBrain. Notion data is not imported.

- **Area** is what SecondBrain calls Team: a part of life such as work or home. Areas group projects and tasks.
- **Action** is the list a task sits in. **Status** is its progress. They are separate.
- **Not doing** records a decision not to do a task. Archiving only puts it away.

### Stage 1: database and API

**Data**

| Model   | Field        | Values                                              | Default       |
| ------- | ------------ | --------------------------------------------------- | ------------- |
| Area    | Name         | Text                                                | Required      |
| Project | Name         | Text                                                | Required      |
| Project | Area         | One or none                                         | None          |
| Task    | Action       | Inbox, Next, Waiting, Scheduled, Someday            | Inbox         |
| Task    | Status       | Not started, In progress, Done, Not doing           | Not started   |
| Task    | Priority     | High, Medium, Low or none                           | None          |
| Task    | Due date     | A date without a time                               | None          |
| Task    | Project      | One or none                                         | None          |
| Task    | Area         | One or none                                         | None          |
| Task    | Completed at | Set by the API when finished, cleared when reopened | None          |
| User    | Time zone    | IANA name                                           | Europe/London |

Areas and projects also have an owner, and archived, created and updated times, like tasks.

**Rules, all enforced by the API**

1. The five action views show only tasks that are unfinished and not archived. Completed shows Done and Not doing, unless archived. Archived shows archived tasks, whatever their status.
2. Next also shows Scheduled tasks due today or earlier.
3. Next is sorted by priority, Scheduled by due date, Completed by most recently finished, and the rest newest first.
4. A Scheduled task must have a due date.
5. A task in a project takes the project's area. Only a task without a project has its own, so the two cannot disagree. Joining or leaving a project removes the task's own area.
6. Archiving a project or area leaves what is in it unchanged, but nothing new can be added to it. A project that is still active can be added to even if its area is archived.
7. Anything archived can be restored.
8. "Today" is worked out in the user's time zone.

#### PR 10: areas and projects API

- [x] `Area` and `Project` models and migration, with the user's time zone
- [x] Create, list, get one, edit, archive and restore, for both
- [x] Getting one item also returns archived items, and gives "not found" for another user's
- [x] Tests for each endpoint, including another user's items and archived areas
- [x] Merged

#### PR 11: task fields and rules

- [x] Migration adding the new fields, with existing tasks in Inbox and Not started, and the live web app still working
- [x] `GET /tasks/:id` and restore
- [x] New fields accepted when creating and editing, with rules 4 to 6 enforced
- [x] Tests for each rule
- [x] Merged

#### PR 12: task views and filters

- [x] `GET /tasks` accepts a view, a project and an area; without a view it still returns every task
- [x] Rules 1 to 3 and 8, tested with a fixed clock, including either side of midnight and daylight saving changes
- [x] Merged

### Stage 2: working screens

Plain styling only. Desktop is the target: there is no phone layout, because a mobile app is planned.

**Pages**

| Address         | Shows                                                                              |
| --------------- | ---------------------------------------------------------------------------------- |
| `/tasks`        | A tab for each action, plus Completed and Archived, with project and area filters  |
| `/projects`     | Active and archived projects, with an area filter                                  |
| `/areas`        | Active and archived areas                                                          |
| `/tasks/:id`    | Every field of a task, including created and updated times                         |
| `/projects/:id` | A project's fields and its tasks, except archived ones                             |
| `/areas/:id`    | An area's name, projects and tasks, except archived ones. More will be added later |

Tasks, Projects and Areas are all in the top bar. The Tasks link always opens Next, without filters. The tab, filters and sorting are kept in the address, so refreshing, going back and bookmarks work.

**Lists**

- The task table shows title, action, status, due date, priority, project and area, in that order. Columns can be sorted. Changing tab returns to that tab's own order, and going back skips changes of order.
- Every one of these can be edited in the row, as can the names of projects and areas and a project's area.
- Clicking a cell's content edits it, including the "—" of an empty value. Clicking white space in a row opens the item.
- An Open link appears when a row is reached by keyboard, because white space cannot be.
- Overdue dates are marked in words as well as colour. An unfinished task is overdue from the day it is due. The web app works this out from the browser's date.

**Detail pages** combine viewing and editing, as Notion does. They replace the edit pop-up.

**Creating**

- A **+** button on each list page opens a pop-up. Only the title or name is required, and a due date for a Scheduled task.
- A new task starts with the current tab's action, or Inbox from Completed and Archived, and with any project or area being filtered by.
- Choosing a project fills in its area and locks it.

**Saving**, the same on lists and detail pages

- Text saves on leaving the field. Dropdowns and dates save on selection. Only creating has a button.
- A typed date saves with Enter or on clicking away, and Escape cancels. A date that is not complete is never saved.
- In a name, Enter saves and Escape cancels. An empty name returns to the old one.
- After a failure, typed text stays in place, and a dropdown or date returns to its saved value.
- Leaving a field unchanged saves nothing and shows no message.

**Toast messages** name the item and property but never the value, and are announced by screen readers.

| Event                          | Success                            | Failure                       |
| ------------------------------ | ---------------------------------- | ----------------------------- |
| Editing                        | "Task status updated successfully" | "Couldn't update task status" |
| Creating, archiving, restoring | "Project created successfully"     | "Couldn't create project"     |

#### PR 13: task list and toasts

- [x] Top bar navigation, task tabs and table, with the tab kept in the address
- [x] Toasts, with one shared way of wording them
- [x] Editing in the row, and opening a task by mouse and keyboard
- [x] Merged

#### PR 14: creating tasks and the task page

- [x] Create pop-up with every field
- [x] `/tasks/:id`, replacing the edit pop-up, with archive and restore. Archived tasks can also be restored from the list
- [x] Merged

#### PR 15: projects and areas

- [x] List and detail pages for both, with creating, editing in the row, archiving and restoring
- [x] Projects and Areas links in the top bar
- [x] Merged

#### PR 16: filters and sorting

- [x] Project and area filters, kept in the address
- [x] Column sorting. At first it lasted only while the list was open; it is now kept in the address
- [x] All filtering and sorting done by the database, for tasks, projects and areas
- [x] **+** buttons on project and area pages
- [x] Merged

Each of these includes loading, empty and error states, and works by keyboard. Browser tests cover only the main flows, on desktop.

### Stage 3: styling

The colours come from a Royal Navy ship of Nelson's time: black, yellow ochre, brick red and parchment. The layout follows the owner's photos of SecondBrain, but **none of its code or files may be used**. Built with shadcn/ui components, with the colours set once in its theme. There is no dark mode for now.

**Colours.** Starting values, to be adjusted by eye with the owner. Text must have a contrast of at least 4.5:1.

| Colour       | Value     | Used for                                                          |
| ------------ | --------- | ----------------------------------------------------------------- |
| Black        | `#1C1B1A` | Top bar, text, underline of the current tab                       |
| Yellow ochre | `#C8963E` | App name and links in the top bar, main buttons (with black text) |
| Dark ochre   | `#8A6420` | Outline of the active field                                       |
| Brick red    | `#9C3D2E` | Overdue dates, errors, archiving (on hover in tables)             |
| Parchment    | `#FAF6EC` | Page background                                                   |

Yellow ochre is never used for text or outlines on parchment, because it is too faint. Dark ochre is used instead.

**Pills.** Each value has its own colour, always with its name, so that colour is never the only signal. No priority shows "—".

| Property | Colours                                                                    |
| -------- | -------------------------------------------------------------------------- |
| Action   | Inbox blue-grey, Next ochre, Waiting purple, Scheduled teal, Someday stone |
| Status   | Not started stone, In progress blue, Done green, Not doing grey            |
| Priority | High brick red, Medium amber, Low sage                                     |

**Layout**

- Top bar: black, with "Personal Assistant" and links to Tasks, Projects and Areas in ochre. The current page is underlined, and the app name links to Tasks.
- Browser tab icon: a black circle with the initials JR in yellow ochre, where the J and R share one vertical stem.
- List pages: a large heading with the **+** button at the top right, then filters with labels above them, then tabs. Completed and Archived sit to the right of the tabs, with icons.
- Tables: thin lines between rows, no outer box, generous spacing, a highlight on hover, and a count such as "2 tasks" at the bottom.
- Create pop-up: over a blurred background, with an ochre button.
- Detail pages: a large title, the properties beneath it, then the description, as in Notion. The description has no outline until it is being edited.
- Overdue dates: brick red as well as the word "Overdue".
- Toasts: bottom right. They disappear by themselves, with errors staying longer.

**Empty lists.** Every empty list shows an illustration of HMS Surprise with its own wording:

| List               | Wording                           |
| ------------------ | --------------------------------- |
| Inbox              | "Your inbox is empty."            |
| Next               | "Nothing to do next."             |
| Waiting            | "You're not waiting on anything." |
| Scheduled          | "Nothing is scheduled."           |
| Someday            | "Nothing saved for someday."      |
| Completed          | "No completed tasks yet."         |
| Archived           | "Nothing is archived."            |
| Projects           | "No projects yet."                |
| Areas              | "No areas yet."                   |
| Any list, filtered | "Nothing matches these filters."  |

#### PR 17: theme and shared components

- [x] Colours in the shadcn/ui theme, with contrast checked
- [x] Top bar, buttons, fields, pills, pop-ups and toasts
- [x] Merged

#### PR 18: list pages

- [x] Headings, filters, tabs and tables for tasks, projects and areas
- [x] Wording for every empty list, without the illustration
- [x] Merged

#### PR 19: detail pages

- [x] Task, project and area pages
- [x] Merged

#### PR 20: HMS Surprise illustration

Kept separate because it will take several rounds with the owner.

- [x] Original, realistic illustration of HMS Surprise under sail, drawn from scratch as an SVG in the theme's colours
- [x] Shown on every empty list, and hidden from screen readers because the wording already says everything
- [x] Merged

#### PR 29: date picker

Replaces the browser's own date field, which could not be styled.

- [x] shadcn/ui's Calendar in a pop-up in the theme's colours, used in the task table, the task page and the create pop-up
- [x] Buttons for Today, Tomorrow, In a week and Clear, and a field for typing a date
- [x] Merged

### Stage 4: rich descriptions

**Outcome:** a task's description can hold headings, checklists and other formatting, edited in place as in Notion, on both the web and Android.

The web editor (PR 28) comes first. The trial of the Android editor follows once the development app opens on the owner's phone (PR 21), and before PR 31, which adds the same editing to the Android app. Until then, the app shows descriptions as plain Markdown text. Any format that fails the trial is then turned off on the web too.

**Decisions**

- **Stored as Markdown** in the existing `description` text column, so there is no migration and the API still sends and receives a string. Markdown is readable, searchable and not tied to one editor. Converting it to BlockNote's JSON later is straightforward, but the Android editor cannot read that format.
- **Web editor:** BlockNote with its shadcn/ui package, which uses Base UI and Tailwind 4 as the web app does. Its `xl-*` packages are GPL or paid, so they are not used.
- **Android editor:** `react-native-enriched-markdown`, because BlockNote is web only. It is a native editor with Markdown output. It has no block menu or dragging that we know of, and needs its own formatting buttons. Version 1.2.0 cannot edit checklists, quotes or code blocks. The last two are on its roadmap, but checklists are not mentioned, so the choice is open again.
- **Only what both editors can edit and Markdown can hold:** headings, bold, italic, strikethrough, links, bullet, numbered and nested lists, checklists, quotes and code blocks. Everything else is turned off in the web editor, so that nothing disappears on saving. That includes underline, colours, toggles, tables, images and mentions.
- **Create pop-up:** its description stays a plain text box, and what is typed there is read as Markdown.
- **Saving:** a second after typing stops, and at once on leaving the field or page or hiding the tab. Saves go one at a time, always followed by the latest text if it has changed since, so an older save can never land last.
- **Two devices:** the last save wins. A page with nothing unsaved shows the newest description when the owner returns to it.
- **Failed saves:** the text stays on screen, saving is retried, and the browser warns before closing the page. Unsaved text is not kept in browser storage.
- **Length:** 20,000 characters including Markdown symbols, up from 10,000.
- **Not included:** version history, and editing descriptions offline. Undo lasts until the owner leaves the page.
- **Images and tables** may come later. Before the web app can add any new format, the installed Android app must be able to show it and keep it when saving, or editing on the phone could remove it.

#### PR 28: rich descriptions on the web

- [x] API limit raised to 20,000 characters, and the generated client updated
- [x] BlockNote replaces the description title and box on the task page, in the app's colours. It spans the page, and is loaded only on pages that need it
- [x] Formats outside the list above cannot be added by typing, by pasting or by loading a saved description. Tests cover unsafe links and HTML
- [x] Text that looks like HTML, such as `List<string>`, is kept. BlockNote removes it when reading Markdown, which would affect existing descriptions and the create pop-up
- [x] Opening a task never saves it, although BlockNote may tidy the Markdown when it is next edited
- [x] Saving works as decided above, with tests for typing during a save, a failed save and leaving the page
- [x] A refetch never replaces unsaved text or moves the cursor
- [x] A small "Saving", "Saved" or "Couldn't save" status replaces the pop-up messages, and typing is never blocked while saving
- [x] Usable by keyboard and screen reader, including a name for the editor now that its title is gone
- [x] Tests that every supported format is unchanged after saving and reloading, with the main browser test extended to cover a checklist
- [ ] Merged

#### Trial of the Android editor

A throwaway screen on its own branch, not merged.

**Needs:** the development app from PR 21, rebuilt once with the new library.

- [ ] The Android editor builds with our Expo version, with the Markdown it produces shown beneath it
- [ ] Owner has tried typing, checklists and formatting on their phone, and is happy with how it feels
- [ ] A sample with every supported format passes from BlockNote to the Android editor and back without losing anything. Any format that does not survive is dropped from the list above
- [ ] Choice of editors and format confirmed, or this stage changed

### Before switching from Notion

- [ ] Backups in place and a restore tested (PR 9)
- [ ] Owner has switched from Notion for to-dos

### Left until later

Due times (with reminders), tags, recurring tasks, project status and deadlines, and quick capture beyond the **+** button.

## Milestone 4: Android app

**Outcome:** the owner can do everything with tasks on their Android phone that they can in the web app.

Development can start at any time, but the backup tests in PR 9 must be finished before the everyday app holds real tasks.

**Decisions**

- **Scope:** mainly tasks. Projects and areas can be listed, opened, edited, archived and restored, and a task's project and area can be set, shown and filtered by. Creating projects and areas is still done on the web.
- **Viewing works offline, changes do not.** Without a connection, the app shows the lists it last loaded and says how old they are. The copy is a file in the app's private cache folder, which is not backed up and is deleted on signing out. Text in a task, and the name of a project or area, can be edited only once it has been refreshed, so that an old copy never replaces newer text. A project or area that was never opened shows its open tasks and says that completed ones are missing, because those are not loaded ahead. Adding and editing offline come later.
- **Two apps, installed side by side.** The development app uses the local API and the everyday app uses the live one, so testing never touches real tasks. There is no staging environment.
- **Connection:** the app calls the API directly, not through the web app, using a bearer token kept in the phone's secure storage.
- **Sign-in** uses Android's own Google account picker, because the owner often blocks Chrome on their phone. No step may need a browser. The library is `react-native-nitro-google-signin`: it is free and uses Google's current Credential Manager, but it is new and has a single maintainer. Only one file may import it, so that it can be replaced. The alternative costs $79 a year.
- **Sessions** last 30 days from when they were last used, on the web as well as the phone. A lost phone is signed out from the web app.
- **Styling:** React Native Reusables, a version of shadcn/ui for React Native, with Uniwind, which uses the same Tailwind version as the web app. PR 21 confirmed that they build with Expo 58.
- **Releases:** the owner starts EAS builds by hand and installs them directly. The Play Store and over-the-air updates come later, if needed.
- **Tests:** component tests in CI. Automated tests on a phone or emulator are undecided.

**Screens**

- The bottom bar has Tasks, Projects and Areas, leaving room for others. The lists of projects and areas look and work like the task list, with Active and Archived views. An account button at the top right holds sign-out.
- A row of views at the top of the task list scrolls sideways: Inbox, Next, Waiting, Scheduled, Someday, Completed and Archived. The app opens on Next.
- Beneath the views, a row of buttons holds the project and area filters and the sorting. Filters stay when the view changes, but each view opens in its own order. Both last until the app is closed.
- Tasks are a list, not a table. Each shows its title, with status, priority, due date, project and area beneath when they are set. Overdue dates are marked in words as well as colour.
- Tapping a project or area opens it. Its screen is like that of a task, with its tasks, and an area's projects, in place of the description. As on the web, these include completed tasks, can be sorted, and have a **+** button for a new task unless the project or area is archived.
- Tapping a task opens it. Tapping the circle on its left marks it done, with Undo.
- Tasks, projects and areas are archived and restored on their own screens, with Undo. Swiping a row did this at first, but got in the way of scrolling.
- A prominent **+** button adds a task. Only the title is required, and a due date for a Scheduled task. As on the web, it starts with the current view's action and any project or area being filtered by.
- Colours, wording, saving and empty lists follow the web app, including HMS Surprise, which is a still image in the app.

#### PR 21: app on the phone

**Needs:** the owner's Expo account, signed in with `eas login`.

- [x] Expo app in `apps/mobile`, with development and everyday versions that have their own names and icons
- [x] Reusables and Uniwind tried, and the choice of styling settled
- [x] Theme colours and the bottom bar
- [x] Checks and a first component test running in CI, and Dependabot limits updated for Expo
- [x] Development app opens on the owner's phone and reaches the local API's health check
- [x] Setup steps in the README
- [x] Merged

#### PR 22: mobile sign-in API

- [x] Endpoint that exchanges a Google ID token for a session token, for the owner's verified account only
- [x] The token's signature, issuer, audience and expiry checked, and a used one cannot be used again
- [x] Sessions extended with use, for cookies and bearer tokens
- [x] Sessions record a device name and when they were last used
- [x] Tests for each reason to reject a sign-in, and for expiry with a fixed clock
- [x] Merged

#### PR 23: devices page

- [x] Endpoints to list the user's sessions and end one, never returning tokens
- [x] Devices page in the web app, showing each session's device, when it was last used and which one is current, with a sign-out button
- [x] Merged

#### PR 24: signing in on the phone

**Needs:** an Android OAuth client in Google Cloud for the development app, created by the owner. The everyday app needs its own in PR 33, once EAS has made its signing key.

The app must ask Google for a token meant for the API's own client ID, with a new random nonce each time, because the API accepts each token only once.

- [x] Sign-in with the account picker, with Chrome blocked
- [x] Token kept in secure storage, and removed on sign-out
- [x] Return to sign-in when the session has ended or been revoked
- [x] Merged

#### PR 25: shared package

Split from the task lists, so that each is easier to review.

- [x] Labels, overdue rules and error wording moved from the web app into `packages/shared`, and used by both apps
- [x] Merged

#### PR 30: task lists

- [x] Every view, with pull to refresh and loading, empty, error and no-connection states
- [x] Marking done, archiving and restoring, with Undo
- [x] Merged

#### PR 26: adding and editing tasks

The description is a plain text box showing Markdown for now, so every format is kept. PR 31 adds rich editing.

- [x] **+** button and form with every field
- [x] Task screen that combines viewing and editing, opened by tapping a task
- [x] Description as plain text, saved while typing
- [x] Typed text kept when saving fails
- [x] Merged

#### PR 27: filters and sorting

- [x] Project and area filters, and the same sorting as the web app
- [x] Everyday app ready to build: setup steps in the README, and a release version compiled without EAS
- [x] Merged

#### PR 33: first release

**Needs:** the backup tests in PR 9, before the app holds real tasks.

- [x] Owner has created the everyday app's signing key and its Android OAuth client
- [x] `EXPO_PUBLIC_GOOGLE_CLIENT_ID` set for the everyday build
- [x] Everyday app built, installed on the owner's phone and signed in to the live API
- [x] README steps followed for the release, and nothing needed correcting
- [x] Merged

#### PR 31: rich description editor

**Needs:** an editor chosen in Milestone 3, Stage 4, and a new development build.

- [ ] Description edited with formatting, with buttons for each format
- [ ] Every format that the web app can add is shown, and kept when saving
- [ ] Merged

#### PR 32: project and area lists

- [x] Projects and Areas in the bottom bar, each with Active and Archived views and the same loading, empty, error and no-connection states as tasks
- [x] Archiving and restoring by swiping or with a screen reader, with Undo
- [x] Merged

#### PR 34: viewing tasks offline

- [x] Lists saved on the phone and shown when the app opens without a connection, with when they were last updated
- [x] Main views loaded ahead, so that they are saved without being opened
- [x] Saved copy deleted on signing out
- [x] Merged

#### PR 35: project and area screens

- [x] Screens that combine viewing and editing, opened by tapping a project or area, with archiving and restoring
- [x] The tasks in each, and the projects in an area, with sorting and a button for a new task
- [x] Shown without a connection, with the name locked until it has been refreshed
- [x] Tried on the phone
- [x] Merged

### Left until later

Creating projects and areas, adding and editing tasks offline, the Play Store, over-the-air updates, and automated tests on a phone or emulator.

## Milestone 5: reminders

**Outcome:** reminders arrive on time on desktop and phone without the app being open.

**Open questions:** Cloud Tasks, Cloud Scheduler or another job mechanism; default reminder times; snoozing; quiet hours.

- [ ] Open questions settled and this milestone expanded into PRs
- [ ] Notification channel interface, with native notifications on the phone and web push on the desktop
- [ ] Permission prompt and management of subscribed devices
- [ ] Reminders scheduled by something that works when Cloud Run has scaled to zero
- [ ] Retries that do not send duplicates, and failures that are visible
- [ ] Correct behaviour across time zones and daylight saving changes
- [ ] Delivery confirmed on the owner's desktop and Android phone

## Milestone 6: observability

**Outcome:** problems in production are easy to see and diagnose.

**Open questions:** whether Grafana is hosted or self-managed.

- [ ] Open questions settled and this milestone expanded into PRs
- [ ] Sentry for the API and web app
- [ ] Structured logs collected and searchable
- [ ] Grafana dashboards and a small set of useful alerts

## Later, order undecided

- Notes
- Integrations such as Google Calendar and Gmail
- AI features such as summaries and a daily briefing
- Recurring to-dos
