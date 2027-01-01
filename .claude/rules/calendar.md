---
paths:
  - '{apps,packages}/**/*{calendar,event-row,events-today}*'
  - '{apps,packages}/**/*{calendar,event-row,events-today}*/**'
---

# Calendar

- The calendars in `CALENDAR_IDS` are read from Google for each request, and their events are only passed on to the apps, and to Anthropic for the morning briefing. Never save, log, trace or record them, use them for anything else, or let Claude read them through the MCP server. The IDs are email addresses, so treat them the same way, and call a calendar by its position in logs. The first is the user's own, and the others are shared with them, which `isOwn` says. An event in more than one calendar is shown once, as their own if it is in the first. If any calendar cannot be read, none is shown, so that nothing is missing without saying so. Everything about Google is in `google-calendar.ts`, whose errors say only what is safe to log. Each calendar is shared with the API's own service account, so there is no key.
- The Android app keeps events in memory only, so there are none after opening it without a connection: never add them to `isRecentList`. `GET /calendar` succeeds even when Google fails, and says so in its `status`, because a failed request would count towards the alert for API errors. The apps divide events into days, because the days depend on where the device is.
