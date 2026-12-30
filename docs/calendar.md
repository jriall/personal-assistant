# Calendar

The API can read one Google calendar, to show its events in the apps. It is off until a calendar is set up, and it never changes a calendar.

The calendar is shared with the API's own service account, in the same way as with a person. That account can read only what is shared with it. It gets a token from Google Cloud, so there is no key and no permission on anyone's Google account. Google documents each part of this, but not using them together on a personal calendar, so [test it](#testing-it) first.

Events are only ever passed on to the apps. They are never saved, logged, traced or sent to Sentry, and Claude cannot read them. The calendar's ID is an email address, so keep it out of the repository, pull requests and issues.

## Setting it up

1. Release the API first, because the test uses its image.
2. In [Google Calendar](https://calendar.google.com) on a computer, open the calendar's **Settings and sharing**. Under **Shared with**, add `api-runtime@personal-assistant-518815.iam.gserviceaccount.com` with **See event details**. Titles of private events are only sent to those who may also change events, so those show as "Busy".
3. Copy the **Calendar ID** from **Integrate calendar** on the same page. For an account's main calendar, it is the account's email address.
4. Set `calendar_id` in `infra/terraform.tfvars` to it, then [plan and apply](deployment.md#infrastructure). This turns on the Google Calendar API and gives the ID to the API.
5. [Test it](#testing-it).

To turn it off, set `calendar_id` to `""` and apply again, then remove the service account from the calendar's sharing.

## Testing it

This runs the live API's image once, as its service account. It says how many events there are, but nothing about them. It asks for the ID, so that the terminal's history does not keep it:

```sh
gcloud config set project personal-assistant-518815
gcloud config set run/region europe-west2
read -rp 'Calendar ID: ' CALENDAR_ID
gcloud run jobs deploy calendar-check --wait --max-retries 0 \
  --image "$(gcloud run services describe personal-assistant-api --format 'value(spec.template.spec.containers[0].image)')" \
  --service-account api-runtime@personal-assistant-518815.iam.gserviceaccount.com \
  --set-env-vars "CALENDAR_ID=$CALENDAR_ID" \
  --command node --args dist/check-calendar.js
gcloud logging read 'resource.labels.job_name="calendar-check" AND logName:"run.googleapis.com%2Fstd"' --freshness 10m --format 'value(textPayload)'
gcloud run jobs delete calendar-check --quiet
```

The log can take a few seconds to appear, so repeat that command if it shows nothing. It is one of:

- **The calendar can be read**: sharing works.
- **Google Calendar answered 404 notFound**: the calendar is not shared with the account, or the ID is wrong. Sharing can take a few minutes to work.
- **Google Calendar answered 403 accessNotConfigured**: the Google Calendar API is off. Apply the Terraform change, then wait a few minutes.
- **Google Calendar answered 401 or 403**, with anything else: Google did not accept the account's token or its permission.

The live API logs the same messages when it cannot read the calendar. The rest of the app is not affected.
