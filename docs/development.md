# Development

## Setup

Follow [Get started](../README.md#get-started) first. Never commit a `.env` file.

`pnpm install` also downloads Node 24 for this repo, and every `pnpm` command uses it. You don't need to run `nvm use` in each new terminal.

`git config core.hooksPath .githooks` turns on the Git hooks in `.githooks`, which reject pushes to `master`. It applies to every worktree of the clone.

## Google sign-in

1. Open the [Google Cloud console](https://console.cloud.google.com/) and create a project, or choose an existing one.
2. Go to **Google Auth Platform** and complete the initial setup, choosing **External** as the audience.
3. Under **Audience**, leave the app in testing and add your Google account as a test user.
4. Under **Clients**, create a client of type **Web application** with the authorized redirect URI `http://localhost:3000/api/auth/google/callback`.
5. Copy the client ID and secret into `apps/api/.env`, and set `OWNER_EMAIL` to the same Google account.

## Running the app

`pnpm dev` starts the Docker containers too. When there are new migrations, run `pnpm --filter @personal-assistant/api db:migrate` again.

It starts the web app at <http://localhost:3000> and the API at <http://localhost:3001>. Always use the web app's address in the browser: it forwards `/api` to the API, and sign-in only works there. Set `API_URL` for the web app if the API runs somewhere else.

The API has two health checks: `/health/live` shows that the process is up, and `/health/ready` that it can reach the database.

`docker compose down` stops the database and the image storage, and keeps their data.

To see what each request did, open its [trace](monitoring.md#traces).

## Installing the web app

Chrome and Edge can install the web app in a window of its own, from the button in the address bar. Right-click its icon on the taskbar for shortcuts, such as New task. It needs a connection, and a release updates it like any other page.

`apps/web/src/app/manifest.ts` sets its name, colours, icons and shortcuts. Its icons in `apps/web/src/app-icons` are `apps/web/src/app/icon.svg` as PNG files of 192 and 512 pixels, with a transparent background, so export them again after changing it.

## Notifications

The live app checks every hour what to notify about. Nothing does that locally, so run the same check by hand:

```sh
pnpm --filter @personal-assistant/api notifications:check
```

It uses the database in `apps/api/.env`, and creates only what is due and does not exist yet, so running it again changes nothing. To see a notification, add a birthday that is less than a month away first.

The check's endpoint, `POST /notification-checks`, only exists when `NOTIFICATION_CHECKS_ACCOUNT` is set, and only accepts tokens that Google signed for that service account. Leave it empty locally.

To add a kind of notification, use `defineNotification` in `apps/api/src/notifications` and add the result to `TYPES`. The apps show whatever the API sends, so they do not need to change. `describe` can also return a `taskTitle`, which offers to add that task, and a `link` to another app or website. `isCurrent` hides one that is only for its own day.

## Weather

The weather comes from [Open-Meteo](https://open-meteo.com/en/docs), which is free for up to 10,000 requests a day that are not commercial, and needs no account. Its [licence](https://open-meteo.com/en/licence) asks for a link to it wherever the weather is shown. The apps leave it out because only the owner uses them, so add it before anyone else can. Local development uses the real one, and the tests use `apps/api/test/fake-open-meteo.ts`. To use another stand-in, set `WEATHER_ENDPOINT` in `apps/api/.env`.

To try it from the command line, use the middle of a city instead of where you are.

## Book covers

The covers of books come from [Open Library](https://openlibrary.org/developers/api), which is free and needs no account. Local development uses the real one, which is sent the titles and authors of your local books, and the tests use `apps/api/test/fake-open-library.ts`. To use another stand-in, set `OPEN_LIBRARY_ENDPOINT` and `OPEN_LIBRARY_COVERS_ENDPOINT` in `apps/api/.env`.

The live app looks for missing covers every hour. Nothing does that locally, so run the same search by hand, which does a few books at a time:

```sh
pnpm --filter @personal-assistant/api book-covers:find
```

It leaves out books that changed in the last 5 minutes. Its endpoint, `POST /book-covers/runs`, only exists when `BOOK_COVERS_ACCOUNT` is set. Leave it empty locally.

## Changing the API

- After editing `apps/api/prisma/schema.prisma`, run `pnpm --filter @personal-assistant/api db:migrate` to create a migration, apply it and regenerate the Prisma client.
- After changing endpoints, run `pnpm --filter @personal-assistant/api openapi` to update `apps/api/openapi.json`, then `pnpm --filter @personal-assistant/api-client generate` to update the typed client. The tests fail if either is out of date.
- If that changes what a saved list holds, a test of the Android app fails and gives a new value for `API_SHAPE` in `apps/mobile/src/lib/saved-lists.ts`. Setting it makes the phone discard its copies of the lists, so the next start needs a connection to show them.

## Ships

The homepage and empty lists of both apps show a different ship on each day of the week, chosen in `packages/shared/src/ships.ts`. `illustrations/models` holds a 3D model of each. Both apps show videos of the models. `kit.js` has what ships share, such as sails and rigging, `fittings.js` has smaller things such as flags, boats and anchors, `scene.js` has the sea and light, `ice.js` has the ice around Endurance, and each ship has a file of her own, which lists her historical sources. They load three.js from the internet, so it is not a dependency of the apps.

To see a model, run this in the root of the repository, then open `http://localhost:8000/illustrations/models/?ship=hms-beagle`, or leave out `ship` for HMS Surprise:

```sh
python3 -m http.server --bind 127.0.0.1
```

After changing a model, check in `apps/web` that none of her ropes goes through a sail:

```sh
node scripts/check-ship-ropes.ts hms-surprise
```

Then record her again, which takes about 15 minutes without a graphics card:

```sh
node scripts/record-ship.ts hms-surprise /tmp/hms-surprise
```

This needs a full copy of [ffmpeg](https://ffmpeg.org/download.html), with SVT-AV1 and x264. Set `FFMPEG` to its path if it is not on yours. It draws a loop of 10 seconds and saves it as AV1, as H.264 for browsers that cannot play that, and as a still for when the video is loading or the device asks for reduced motion. For the Android app it also saves a smaller AV1 video and a larger still. Movement in a model must go through `rate`, which adjusts its speed so that it repeats.

## Checks

CI runs each of these on every pull request, with the Android app's tests in a job of their own, and also checks the Terraform files and tests the backup and release scripts:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

### Before pushing

CI runs the full set in about 3 minutes, so there is no need to repeat it locally. Commit, then check the formatting and lint of only the files that changed, and the types of everything, because a change can break the types of code elsewhere:

```sh
git fetch origin master
git diff -z --name-only --diff-filter=d origin/master... | xargs -0 pnpm exec prettier --check --ignore-unknown
git diff -z --name-only --diff-filter=d origin/master... -- '*.ts' '*.tsx' '*.js' | xargs -0 pnpm exec eslint --max-warnings 0 --no-warn-ignored
pnpm typecheck
```

When only documentation has changed, checking the formatting is enough. Lint everything after changing `eslint.config.js` or updating packages, and check all formatting after changing Prettier's settings.

Then run the tests of each part that changed. The API and the Android app have the slow suites, so choose their test files by name:

```sh
pnpm --filter @personal-assistant/api test habits
pnpm --filter @personal-assistant/mobile test date-field
pnpm --filter @personal-assistant/web test
pnpm --filter @personal-assistant/shared test
pnpm --filter @personal-assistant/api-client test
```

The web app and the shared packages run in full, because they are quick and a name does not narrow them. After changing `packages/shared`, also run the tests of the features that use it in the API and the Android app. Vitest's `related` command does not help with the API: its tests load the whole app, so nearly any change selects most of them.

### In CI

When only files in `docs/` and Markdown files at the top of the repository have changed, CI checks their formatting, the Terraform files and those scripts, and skips the other checks. `.github/actions/changes` decides this.

GitHub blocks merging to `master` until they pass. The "Protect master" ruleset in the repository's settings lists the required checks by name, so update it when adding, renaming or removing a CI job. A required check that no longer runs blocks every pull request.

The tests need the database running. The API's test files run four at a time, each with its own database. These are created for each run and dropped at the end. Their names include a code for the folder that the repository is in, so tests can run in several Git worktrees at once. Two runs in the same folder cannot overlap, so the second stops with an error.

The Android app's test files also run four at a time. Without a limit, Jest starts a process for nearly every processor, and a few runs at once in different worktrees can use up the computer's memory.

The browser tests build the apps and run them on their own ports and databases, so they can run alongside `pnpm dev`. Two tests run at a time, each against its own copy of the apps and its own database. The ports and names depend on the folder that the repository is in, so the tests can run in several Git worktrees at once. The databases are dropped at the end. Install the browser once, which asks for your password to add system libraries:

```sh
pnpm --filter @personal-assistant/web exec playwright install --with-deps chromium
pnpm e2e
```

CI also opens the Android app on an emulator with Android 17, in the `smoke test (android)` job, when a pull request changes the app or anything it is made from. It fails if the app reports an error, crashes or does not reach the sign-in screen, and then keeps a screenshot and logs with the run. It cannot go further, because nothing may bypass signing in. It uses the development app, which it only builds again when native code or `app.config.ts` changes, so most runs are quick. It must pass before merging, because merging sends the new code to the phone. When it fails, it mentions the owner in a comment on the pull request, which GitHub sends by email.

To run it against a phone or emulator connected with `adb`, stop the app's development server first, then use an APK of the development app that suits its processor:

```sh
bash apps/mobile/smoke-test.sh apps/mobile/builds/development.apk
```

`pnpm format` fixes formatting.
