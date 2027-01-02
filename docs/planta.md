# Planta

[Planta](https://getplanta.com) is an app for looking after plants. Once a day, the homepage says how many of its tasks are due today and how many are overdue. The rules for this are in [.claude/rules/planta.md](../.claude/rules/planta.md).

## Connecting

Planta's API needs Planta Premium.

1. Open [getplanta.com/apps/manage](https://getplanta.com/apps/manage), sign in and create a code for an app. It works once, for 15 minutes.
2. In the web app, open **Devices** from the account menu, and paste the code under **Planta**.

The code is only for connecting. The connection itself lasts until Planta refuses it, because the API gets a new token every day. Planta does not say how long a token lasts without being used.

The next [check](monitoring.md#notification-checks), at two minutes past the hour, counts the tasks. Connecting again replaces the connection, and does not remove the old one from Planta's website.

## How it works

The hourly check asks Planta for all the plants, until it has the counts for that day. It saves only the counts, in `planta_connections`, and creates a notification from them if there are any tasks. On a phone, the notification has a button that opens Planta, which also dismisses it. A computer has none, because the link only leads to Planta's website there. That notification is only shown on its own day.

There is no public documentation of Planta's API. This uses the [copy of its schema](https://github.com/natekspencer/ha-planta/blob/main/docs/openapi.json) in the Home Assistant integration, which follows the same API.

## When there is no notification

Nothing may be due. Otherwise, look in the API's log for a line that starts with `Planta`:

```sh
gcloud logging read 'jsonPayload.message:"Planta "' --project personal-assistant-518815 --freshness 1d --format 'table(timestamp, jsonPayload.message)'
```

- **`answered with status 500`**, **`took too long`** or **`could not be reached or read`**: Planta is down. The next check tries again.
- **`answered with status 400`** or **`401`**: Planta may no longer accept the connection, which a notification also says. Connect again with a new code.
- **`answered in a form that is not known`**: its API has changed, so `apps/api/src/planta` has to change too.

After [restoring a backup](backups.md#restoring-a-backup), connect again if the notification asks for it, because the token in the backup may have been replaced since.

## Trying it locally

Connect with a code of its own, then [run the check](development.md#notifications). This asks the real Planta. The tests use `apps/api/test/fake-planta.ts`.
