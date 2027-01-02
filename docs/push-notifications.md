# Push notifications

The API can send notifications to the Android app, through Firebase Cloud Messaging (FCM). There is one so far: a reminder at 21:00, London time, of how many habits are still to do. It only holds the count, because Google and the phone's lock screen would both show anything else.

These are separate from the notifications on the homepage, which stay until they are dismissed. "3 habits still to do" would be wrong by the morning.

## How it works

1. The app asks FCM for the phone's push address, and gives it to the API with `PUT /push-address`. The API keeps it on the phone's session, so signing out removes it.
2. A Cloud Scheduler job, `personal-assistant-reminders`, calls `POST /reminders/runs` at 21:00 in London. It works out what is left for each user, in their own time zone, and sends it to each of their phones. If nothing is left, nothing is sent.
3. FCM holds a message for a phone that is offline until midnight, then drops it.

`src/push` knows how to send, and only `fcm.ts` there knows about FCM. `src/reminders` knows what to say.

A habit counts every evening until its target for the day, week or month is met, unless it is paused. So a habit for once a week is in the reminder from Monday until it is done. A weekly or monthly one that is done on several days, such as 3 times a week, does not count on a day that it was done, because nothing is left to do until tomorrow. An amount, such as 20 km a week, counts until all of it is done. The homepage counts only daily habits, so the numbers can differ.

## On the phone

They are off until you press **Turn on notifications** on the account screen. Android then asks whether to allow them, and the same screen can send a test. The choice is kept after signing out, so signing in again turns them back on.

Android's own settings can turn off each kind by itself, and choose its sound and vibration. The app cannot change those after they first exist.

Pressing the reminder opens the habits. Opening the app in any way removes it, because the app shows the same thing. Everything about this is in `apps/mobile/src/lib/push.ts`. An app built without [Firebase's settings](android.md#installing-the-everyday-app) hides all of it.

## When something fails

- **The address no longer works**: the API forgets it. The app sends a new one when it is next opened.
- **Google refuses a message or cannot be reached**: the address is kept, the other phones are still tried, and `POST /reminders/runs` answers with a 500, so the job tries twice more. The API's log has Google's code, but never the address.
- **No run works for over a day**: an email says so. See [Evening reminders](monitoring.md#evening-reminders).

A message that FCM accepted may still not be shown, such as when the phone's battery settings block it. `POST /push-address/test` sends a test to the phone that asks.

## Local development

Push notifications only work in the live app. The local API has no Google service account to send with, so leave `FIREBASE_PROJECT_ID` and `REMINDERS_ACCOUNT` empty. The tests use `apps/api/test/fake-fcm.ts`, and must never contact FCM.

The Firebase project is described under [Firebase](deployment.md#firebase).

## Is the reminder useful?

It is meant to make recording a habit on the same day more common. Run this in Neon's SQL editor, and compare four weeks before it was turned on with four weeks after:

```sql
SELECT date_trunc('week', d.date)::date AS week,
       round(100.0 * count(*) FILTER (
         WHERE (d.created_at AT TIME ZONE u.time_zone)::date = d.date
       ) / count(*)) AS same_day_percent,
       count(*) AS days
FROM habit_days d
JOIN habits h ON h.id = d.habit_id
JOIN users u ON u.id = h.user_id
GROUP BY 1
ORDER BY 1;
```

Look at `days` too: recording more days, late or not, is also an improvement. It includes weekly and monthly habits.
