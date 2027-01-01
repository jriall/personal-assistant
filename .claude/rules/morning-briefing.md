---
paths:
  - '{apps,packages}/**/*briefing*'
  - '{apps,packages}/**/*briefing*/**'
  - 'apps/api/src/anthropic/**'
  - 'infra/morning-briefing.tf'
---

# Morning briefing

- The morning briefing sends Anthropic only what `describe-day.ts` writes: the titles and times of events and whether they are the user's own, the names and days of birthdays, and the titles and due dates of tasks. Ask the owner before adding anything. Only `src/anthropic/claude.ts` and the evals may import `@anthropic-ai/sdk`. That file keeps the library's own logs and traces off, and lets none of its errors out, because all of them can repeat what was sent, so send every other request to Claude through its `connectToClaude`. Log only our own words and Anthropic's codes. Claude has no tools there, and its answer is only ever shown as plain text, so instructions in the title of a shared event can do little.
- The morning briefing is written once a day, at 05:00 or on the first visit after that, and is not changed until 18:00, even when it is out of date. It covers today and the next 3 days. It is kept only in memory, for each user and time zone, because it can repeat events: never save it, in the API or on a device. Nothing may depend on it being there. `GET /morning-briefing` answers 200 without a text when Claude or Google fails, for the same reason as the calendar. Having nothing to say is kept for the day, but a failure is not. Once Claude has been asked and it failed, visits do not ask again for 10 minutes. This pause is fixed, because growing delays could hide the briefing for much of the morning after a short outage. It is kept in memory for each user and time zone, like the briefing. When a calendar cannot be read, Claude is not asked, so the next visit tries again.
- `describe-day.ts` works out days and free time for the briefing, because the model gets them wrong. Events that last all day do not make the user busy. Before and after changing it, the prompt or the model, run the evals in `apps/api/evals` and compare the briefings that they write. When a real one is wrong, add an invented day with the same problem, never the real day, because this repository is public.
