---
paths:
  - 'infra/**'
  - '.github/**'
  - '**/Dockerfile'
  - 'apps/api/src/request-limits.ts'
---

# Infrastructure and releases

- The app runs on Google Cloud Run. Kubernetes was ruled out because of its cost. Package services as ordinary containers, and keep provider-specific code at the edges.
- The web app's address is on a domain at Cloudflare, whose Worker, `infra/cloudflare/web-proxy.js`, only forwards requests to Cloud Run. Cloud Run has no custom domains in London, and Google's load balancer would take over half the budget. Cloudflare can read what passes through, which the owner accepted, so the Worker must never log, cache or save it, and pages carry `no-transform` so that Cloudflare does not add scripts to them. The Android app and the scheduled notification checks do not go through it.
- PostgreSQL is hosted by Neon in London. Use only standard PostgreSQL features and a plain connection string, so that moving to another host is a dump and restore. Backups do not use Neon's own features, for the same reason.
- Google Cloud resources are defined in `infra/`, and the Cloudflare Worker and address in `infra/cloudflare/`, with Terraform and applied by hand. Do not change them in either console. The two are separate setups, each with its own state, so that changing Google Cloud needs no Cloudflare token. Neither may refer to the other or read its state: the few values that both need are repeated in each `variables.tf`, so change them together. GitHub Actions may only release: never give it permission to change infrastructure or read secrets. It holds a Sentry token that can only upload source maps, and for updates to the Android app, an Expo token and Firebase's settings file. Ask the owner before adding any other secret.
- Firebase, which carries push notifications to the Android app, has a Google Cloud project of its own, because adding it to a project cannot be undone. Keep everything else out of that project, and give it no billing account. The API may only send messages through it, as its own service account. The project's ID and `google-services.json` stay out of this repository. The development app has no push notifications.
- A release sends traffic to a new version only once it has passed its checks at an address of its own, through `.github/release/release.sh`. Afterwards traffic follows the latest version again, so that changes applied with Terraform go live. Never add a `traffic` block to the services in `infra/`, because it would override this.
- A backup only counts once it has been restored, so a job restores the latest one every day, with the same script as the guide, `infra/restore.sh`. It has an account of its own that can only read backups, and must never get access to the live database. Its log never holds PostgreSQL's errors, because they can repeat what the user wrote.
- Cloud Run ends requests after 60 seconds, on both services, so that a 20 MB attachment can be uploaded over a slow connection. It has one limit for a whole service, not for each endpoint, so `limitDuration` in the API ends its other requests after 30.
- Pin GitHub Actions to a commit, with the version in a comment.
