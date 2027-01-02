# Monitoring

## Traces

Each request is recorded as a trace: a timeline of the steps it took, from the web app through the API to every database query. Open Jaeger at <http://localhost:16686>, choose the `web` service and select **Find Traces**. Requests from the Android app are under `api`. Jaeger forgets them all when it stops.

This is on when `OTEL_EXPORTER_OTLP_ENDPOINT` is set in `apps/api/.env` and `apps/web/.env`, as it is in each `.env.example`. Both work as normal if Jaeger is not running.

The live app sends its traces to Google Cloud instead, which keeps them for 30 days. Open them in [Trace Explorer](https://console.cloud.google.com/traces/explorer?project=personal-assistant-518815), or from a request in the Logs Explorer. The last few requests before a pause may take up to 15 minutes to appear, because the app gets almost no processor time while nobody is using it. The first 2.5 million steps each month are free, then $0.20 per million.

## Logs

The live API writes each log entry as JSON, with its level and the trace ID of its request. This is on when `GOOGLE_CLOUD_PROJECT` is set, which Terraform does. Elsewhere the logs are plain text.

In Google Cloud's [Logs Explorer](https://console.cloud.google.com/logs/query?project=personal-assistant-518815), open a request to see what the API logged while handling it. The web app and the API share a trace ID, so searching for it finds a request in both. These searches are saved there, and defined in `infra/logs.tf`:

- **Errors**: anything logged as an error, and requests that failed with a 5xx status
- **Rejected sign-ins**: with the reason
- **Slow requests**: those that took over a second, including ones that waited for a service to start

An error with the code `57014` means that PostgreSQL stopped a query, normally because it took more than 10 seconds. Nothing from its transaction was saved.

## Error reports

The [Android app](android.md#error-reports), the web app and the API can each send unexpected errors to Sentry.

### Web error reports

The live web app can send unexpected errors to [Sentry](https://sentry.io), in the same way as the [Android app](android.md#error-reports). Without these settings it works as usual and sends nothing.

1. In Sentry, create a second project, for **Browser JavaScript**. Skip its setup wizard.
2. Create another organisation token, so that either can be replaced on its own.
3. On GitHub, open the repository's **Settings**, then **Secrets and variables** and **Actions**. Under **Variables**, add:
   - `SENTRY_WEB_DSN`: the project's DSN
   - `SENTRY_ORG`: the organisation slug
   - `SENTRY_WEB_PROJECT`: the project slug
4. Under **Secrets** on the same page, add the token as `SENTRY_AUTH_TOKEN`.

They are built into the web app, so they take effect at the next release. If the DSN is there without the others, the release stops before anything changes.

### API error reports

The live API can also send unexpected errors to Sentry. Without a DSN it only logs them.

1. In Sentry, create a third project, for **Node.js**. Skip its setup wizard.
2. Set `sentry_dsn` in `infra/terraform.tfvars` to its DSN, then [plan and apply](deployment.md#infrastructure).

It needs no token, because the API reads its own source maps.

## Alerts

Emails warn the owner about:

- **API errors**: more than 4 requests to the API failed with a 5xx status within 10 minutes. The database may be unreachable, or a [release may be faulty](deployment.md#rolling-back-a-release).
- **Web app down**: no scheduled request through the web app has worked for over 30 minutes. See [below](#when-the-web-app-is-down).
- **Backups**: one [failed, is missing, or found missing data or events](backups.md), or the daily [check that the latest can be restored](backups.md#testing) failed or did not run.
- **Notifications**: there has been no successful [check](#notification-checks) for 3 hours.
- **Reminders**: no run of the [evening reminders](#evening-reminders) has worked for over a day.
- **Traffic and spending**: see [below](#unexpected-traffic-or-costs).

They are defined in `infra/monitoring.tf`, apart from the budget, which is in `infra/project.tf`.

## When the web app is down

A Cloud Scheduler job, `personal-assistant-keep-awake`, sends a request through Cloudflare and the web app to the API every 10 minutes. An email arrives about 35 minutes after the last one that worked, which means that three in a row failed or were never sent. One or two failures, such as slow starts, send nothing.

Open the web app first, then look at the results of the latest requests:

```sh
gcloud logging read 'resource.type="cloud_scheduler_job" AND resource.labels.job_id="personal-assistant-keep-awake" AND jsonPayload.@type:"AttemptFinished"' --project personal-assistant-518815 --freshness 2h --format 'table(timestamp, httpRequest.status, jsonPayload.debugInfo)'
```

- **5xx, or no reply**: the web app or the API is not starting, is returning errors or is too slow. Check the logs of both services. If it began with a release, [roll it back](deployment.md#rolling-back-a-release).
- **403**: public access is off. This is expected if you [took the app offline](#unexpected-traffic-or-costs).
- **Any of these, while the web app's [Cloud Run address](deployment.md#the-apps-address) loads**: the fault is with Cloudflare or the domain. Check [Cloudflare's status](https://www.cloudflarestatus.com) and that the domain has not expired.
- **404**: a release may have changed the web app's `/api` forwarding or the API's `/health/live`.
- **Nothing listed, or only old results**: the job has stopped, so the app may be fine. Check that it is not paused: `gcloud scheduler jobs describe personal-assistant-keep-awake --project personal-assistant-518815 --location europe-west2`.
- **200**: it has recovered, or the results are not being counted. The alert closes by itself within minutes of a request that worked.

This does not notice everything. The request does not use the database, sign in or open a page, so the app can be unusable while it still works. **API errors** covers some of those failures. It also cannot notice an outage shorter than about half an hour, or tell whether the web app or the API is at fault.

It is defined in `infra/monitoring.tf`, and the job and the count of its results in `infra/keep-awake.tf`.

## Notification checks

A Cloud Scheduler job, `personal-assistant-notification-checks`, asks the API at two minutes past every hour to create any notifications that are due. A failed check is not retried, because the next one does the same work. If every check fails for a whole day, that day's birthdays are never notified, so look into an alert the same day.

It is defined in `infra/notifications.tf`. To run it now, then see what the API replied:

```sh
gcloud scheduler jobs run personal-assistant-notification-checks --project personal-assistant-518815 --location europe-west2
gcloud logging read 'httpRequest.requestUrl:"/notification-checks"' --project personal-assistant-518815 --freshness 1h --format 'table(timestamp, httpRequest.status)'
```

- **204**: it worked.
- **401**: the token was refused. The API's log says why, starting with `Authentication rejected`.
- **403**: the token was for another account than the one in `NOTIFICATION_CHECKS_ACCOUNT`.
- **404**: the API has no such endpoint, because that variable is not set or its version is from before notifications.
- **500**: a kind of notification could not be checked. The API's log says which.

## Evening reminders

A Cloud Scheduler job, `personal-assistant-reminders`, asks the API at 21:00 in London to send the [push notification](push-notifications.md) of the habits still to do. A run that fails is tried twice more within a few minutes. An email arrives about an hour and a half after the first evening without one that worked.

It is defined in `infra/reminders.tf`. To run it now, then see what the API replied:

```sh
gcloud scheduler jobs run personal-assistant-reminders --project personal-assistant-518815 --location europe-west2
gcloud logging read 'httpRequest.requestUrl:"/reminders/runs"' --project personal-assistant-518815 --freshness 1h --format 'table(timestamp, httpRequest.status)'
```

- **204**: it worked, which includes having nothing to send: no habits are left, or no phone has notifications on. The API's log says which, [as below](#what-a-run-did).
- **401**: the token was refused. The API's log says why, starting with `Authentication rejected`.
- **403**: the token was for another account than the one in `REMINDERS_ACCOUNT`.
- **404**: the API has no such endpoint, because that variable is not set or its version is from before reminders.
- **500**: at least one phone's reminder was refused, or Google could not be reached. The API's log has Google's code. `403` there means that the API's account may not send through the Firebase project.

A 204 does not prove that the phone showed anything. For that, send a test from the app's account screen.

### What a run did

Each run logs how many habits were left and what happened on each phone, but never the habits' names or a phone's address:

```sh
gcloud logging read 'jsonPayload.message:"Habit reminder"' --project personal-assistant-518815 --freshness 2d --format 'table(timestamp, jsonPayload.message)'
```

- **not sent, because none are left**: see [which habits count](push-notifications.md#how-it-works).
- **0 phones**: no phone has notifications on. Turn them on from the app's account screen.
- **unregistered**: Google said that the address no longer works, so the API forgot it. Open the app to send a new one.
- **accepted**: Google took it, so look at the phone. Opening the app also removes the reminder.
- **failed**: the log has Google's code just before this.

## Book covers

A Cloud Scheduler job, `personal-assistant-book-covers`, asks the API at four minutes past every hour to look for the [covers](covers.md) of books without one. Each run has time for about 6 books. There is no alert, because nothing depends on it: a book without a cover shows its title instead.

It is defined in `infra/book-covers.tf`. To run it now, such as a few times to fill in covers sooner, then see what the API replied:

```sh
gcloud scheduler jobs run personal-assistant-book-covers --project personal-assistant-518815 --location europe-west2
gcloud logging read 'httpRequest.requestUrl:"/book-covers/runs"' --project personal-assistant-518815 --freshness 1h --format 'table(timestamp, httpRequest.status)'
```

- **204**: it ran, which does not mean that it found anything.
- **401**: the token was refused. The API's log says why, starting with `Authentication rejected`.
- **403**: the token was for another account than the one in `BOOK_COVERS_ACCOUNT`.
- **404**: the API has no such endpoint, because that variable is not set or its version is from before book covers.

To see how far it has got, run this in Neon's SQL editor. Books that are waiting have no status:

```sql
SELECT s.status, count(*) FROM books b
LEFT JOIN book_cover_searches s ON s.book_id = b.id
WHERE b.archived_at IS NULL GROUP BY s.status;
```

If many have `failed`, the API's log says why, starting with `Open Library`.

## Unexpected traffic or costs

Normal use should cost about £2 a month, mostly for the alerts, which Google starts charging for no sooner than September 2027. Emails warn the owner when:

- the month's spending reaches 10%, 50%, 90% or 100% of the £23 budget. Billing data can be hours late.
- the app gets more than 2,000 requests, or sends more than 500 MB, within an hour. These arrive within minutes.

None of them stops the traffic. If it is not yours, take the app offline by removing public access from both services:

```sh
for service in web api; do
  gcloud run services remove-iam-policy-binding "personal-assistant-$service" \
    --project personal-assistant-518815 --region europe-west2 \
    --member allUsers --role roles/run.invoker
done
```

Within a few minutes, Google refuses every request with a 403 error before it reaches the app. Nobody can use the app, including you, but its data is not affected. Expect emails that the web app is down and that checks for notifications are missing, and after a day that reminders are.

This is the one change to make outside Terraform. To bring the app back, plan and apply in `infra/`, which restores public access. Until then, do not apply anything else, and expect releases to fail when they check the API, which leaves the version already live in place. Afterwards, run the `deploy` job of the latest one again.
