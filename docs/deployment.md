# Deployment

The app runs on Google Cloud Run in London (`europe-west2`), with its database on [Neon](https://neon.com).

## Releases

Merging to `master` releases the API and web app, unless only documentation has changed. Updates to the Android app [follow](android.md#updates-after-merging), but a new build of it is made by hand. In `.github/workflows/ci.yml`, `release-images` builds and uploads the images while the checks run. Once both have finished, the `deploy` job applies database migrations, releases the API and then the web app, and checks that the live app responds.

Each new version first runs without traffic, at an address of its own. It gets traffic only once it answers there: the API must reach the database, and the web app must show its sign-in page and reach the API. `.github/release/release.sh` does this. If a step fails, the later ones do not run and whatever was already live stays live. Only the last check runs after traffic has moved, so if that fails, [roll back](#rolling-back-a-release).

After a failed release, run its `deploy` job again if the cause was temporary, or merge a fix. Never send traffic to the latest version by hand, because that is the one that failed.

Several commits can be checked at once, but their releases take turns. A commit is not released if a newer one is already live, so running an old release again does nothing: [roll back](#rolling-back-a-release) instead. Each version has a `commit` label, which is how a release knows what is live.

GitHub signs in to Google Cloud with a short-lived token that is only issued for pushes to `master`, so no Google credentials are stored in GitHub. It does hold an Expo token, for updates to the Android app.

## Rolling back a release

Normally, revert the pull request and merge that, which releases the previous code. If it cannot wait, send traffic back to an earlier version, which takes seconds:

```sh
gcloud config set project personal-assistant-518815
gcloud config set run/region europe-west2
gcloud run revisions list --service personal-assistant-api --format 'table(name,active,creationTimestamp,metadata.labels.commit)'
gcloud run services update-traffic personal-assistant-api --to-revisions <revision>=100
```

Choose a version that has been live, because the list also has those that failed their checks. Do the same for `personal-assistant-web` if it is affected. The database is not rolled back, but earlier code still works with it, because migrations must be compatible with the version already running.

Versions from before events were added do not record changes in `events`, so going back to one leaves a gap in the history that cannot be filled.

Versions from before recurring tasks do not know about them. Once any exist, do not go back to one: it would show tasks that should be hidden, and finishing a recurring task would not create the next.

Versions from before notifications have no endpoint for checking them, so an email follows after 3 hours. Birthdays on a day without any check are not notified.

**The next release goes live as usual and ends the rollback.** Merge the fix or the revert before anything else, because any other change would release the faulty code again.

## Production images

The `Dockerfile` builds three images, chosen with `--target`:

- `api`: the API. It needs the variables in `apps/api/.env.example`.
- `web`: the web app. It needs `API_URL`, the API's address without `/api`. Reporting errors needs settings when it is built, as in `.github/workflows/ci.yml`.
- `migrate`: applies database migrations and exits. It holds only Prisma, listed in `packages/migrate`, and the migrations. It needs `DATABASE_URL`, and runs before a new version of the API is released.

```sh
docker build --target api -t personal-assistant-api .
```

Settings and secrets are passed when a container starts and are never built in. CI builds all three on every pull request.

## The app's address

The web app is at <https://assistant.jamesriall.com>. The domain is registered with Cloudflare, where a small Worker, `infra/cloudflare/web-proxy.js`, forwards every request to the web app on Cloud Run. Cloud Run cannot give services in London their own domain, and Google's load balancer would cost about $18 a month. The Worker is free for up to 100,000 requests a day, and refuses any more until the next day.

Cloudflare decrypts what passes through, so it could read it. The Worker does not log, and tells Cloudflare not to cache anything or change any page.

The web app's Cloud Run address, `https://personal-assistant-web-931112818529.europe-west2.run.app`, still opens and helps to find out whether a fault is with Cloudflare. Signing in and saving do not work there, because the API only accepts them from the app's own address. The Android app does not use the domain: it calls the API's Cloud Run address.

If the domain or Cloudflare fails for long, set `web_url` in `infra/variables.tf` to `local.web_cloud_run_url`, plan and apply. The Google OAuth client keeps the redirect URI of that address for this. Signing in is needed again, and Claude has to be connected again at that address.

`infra/cloudflare/` [defines the Worker and the address](#cloudflare), and Cloudflare creates the DNS record and certificate for it. The domain itself, its renewal and Cloudflare's other settings are managed in its dashboard.

## Infrastructure

[Terraform](https://developer.hashicorp.com/terraform/install) defines everything on Google Cloud in `infra/`, except secret values, the Google OAuth client and the bucket holding Terraform's own state. The Worker and address on Cloudflare are a [separate setup](#cloudflare). Both are applied by hand, because they need far more access than a release does.

```sh
gcloud auth application-default login
cp infra/terraform.tfvars.example infra/terraform.tfvars
```

Fill in `infra/terraform.tfvars`, which is not committed. Then, from `infra/`:

```sh
terraform init
terraform plan -out=changes.tfplan
terraform apply changes.tfplan
```

Read the plan before applying it. Releases change the images and their labels, which Terraform ignores. Plan again if there has been a release since, because applying an older plan would undo parts of it.

A change to a service's settings, such as an environment variable, creates a new version. It goes live once it has started, without the checks that a release makes. After a failed release or a rollback, it gets no traffic until the next successful release, because it may hold the faulty code. To make it live sooner, run the `deploy` job again for the commit that should be live.

Apply changes that depend on a migration only after it has been released. For example, the backup script counts the rows of each table, so every backup fails if it is applied before a table exists.

### Firebase

Push notifications to the Android app go through Firebase Cloud Messaging. It has a Google Cloud project of its own, defined in `infra/firebase.tf`, which holds nothing else and has no billing account. The API sends with its own service account, whose only permission there is to send messages, so there is no key.

Before applying it for the first time:

1. Open the [Firebase console](https://console.firebase.google.com/) with the Google account that applies Terraform, and accept the terms if it asks. Do not create a project there.
2. Choose an ID for the new project and set it as `firebase_project_id` in `infra/terraform.tfvars`. Nobody else may be using it, and it can never be changed or reused. Keep it out of this public repository.

If applying fails because the terms were not accepted, or because a service was only just turned on, wait a few minutes, then plan and apply again. It continues from where it stopped.

Afterwards, open the new project's [API keys](https://console.cloud.google.com/apis/credentials) and check that the Android key is restricted to Firebase's services, which Firebase should have done itself.

Terraform refuses to delete the project, because replacing it would need a new build of the Android app.

### Cloudflare

`infra/cloudflare/` defines the Worker and the app's address, with its own state in the same bucket, under `cloudflare/`. It is separate so that only changing Cloudflare needs a token for it. The address and the web app's Cloud Run address are also in `infra/variables.tf`, so change both together.

Create a [Cloudflare API token](https://dash.cloudflare.com/profile/api-tokens) from scratch that expires soon, with two policies:

- an Account policy, with permission to edit Workers Scripts
- a Zone policy, only for `jamesriall.com`, with permission to read Zone

Then, from `infra/cloudflare/`, paste it when `read` waits, which keeps it out of the terminal's history. It also needs the Google sign-in above, to reach the state:

```sh
read -rs CLOUDFLARE_API_TOKEN && export CLOUDFLARE_API_TOKEN
terraform init
terraform plan -out=changes.tfplan
terraform apply changes.tfplan
unset CLOUDFLARE_API_TOKEN
```

Never apply Terraform from a branch older than this split, in either folder. It would try to create the Worker and address a second time.

## Secrets

Secret Manager holds three secrets. Add a new version by hand, then restart the API by running the `deploy` job again for the release that is live, normally the latest. If the API cannot reach the database with the new value, the release fails and the version already live stays:

- `database-url`: Neon's direct connection string, not the pooled one. Its settings must include `sslmode=verify-full&sslaccept=strict`. The API reads the first setting and Prisma's migration tool reads the second; without it, migrations do not check the database's certificate.
- `google-client-secret`: from the Google OAuth client, which also needs the redirect URI `/api/auth/google/callback` at both the [app's address and its Cloud Run address](#the-apps-address).
- `anthropic-api-key`: from the Claude Console, for the [morning briefing](morning-briefing.md#turning-it-on-or-off) and [area suggestions](area-suggestions.md#turning-it-on-or-off). The API only has it while `morning_briefing_enabled` is `true`.

## Staying awake

Cloud Run stops a service that has had no requests for about 15 minutes, and the next visitor then waits for it to start. A Cloud Scheduler job, `personal-assistant-keep-awake`, sends a request through the web app to the API every 10 minutes to prevent this. Google can still stop them at any time, so an occasional slow start is normal. An [alert](monitoring.md#when-the-web-app-is-down) uses the results of these requests to notice when the web app is down. The job is defined in `infra/keep-awake.tf`.
