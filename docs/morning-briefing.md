# Morning briefing

One to three sentences about what is easy to miss in the day, such as events that overlap or something to do before a trip. Claude Haiku 5.5 writes it from calendar events, birthdays and tasks. Both apps show it under the line that counts what is due on the homepage, and get it from the API at `GET /morning-briefing`. The Android app keeps it in memory only, so there is none after opening the app without a connection.

It is written once a day and stays the same until 18:00. There is none before 05:00, after 18:00, or when there is nothing worth saying. It is off unless the API has a key for Anthropic.

## How it is written

1. Cloud Scheduler calls `POST /morning-briefing/runs` at 05:00. This is not set up yet. Without it, the first visit of the day writes the briefing, which can take several seconds.
2. `describe-day.ts` turns today and the next 3 days into text. It works out the names of days and when the user is free, because the model makes mistakes with free time.
3. `briefing-writer.ts` sends that text to Anthropic with the instructions in `prompt.ts`, and checks the answer. This takes at most 10 seconds, including one more try.
4. `morning-briefing.service.ts` keeps the result in memory for the day. If a restart loses it, the next visit writes another, for the rest of the day.

Each time zone has its own briefing, so when travelling, the first visit in a new one writes another with the right times.

## What is sent to Anthropic

- Events from every calendar in `CALENDAR_IDS`: the title, the time, and whether it is the user's own or shared with them.
- Birthdays: the name and the day.
- Open tasks that are late or due by then: the title and the due date.

Nothing else is sent, such as places, descriptions, notes, habits, ages, IDs or who the user is. Anthropic [does not use API requests for training by default](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention). Its pages differ on how long it keeps them, so assume up to 30 days.

The API never saves, logs or traces what was sent or written.

## When there is no briefing

The apps show nothing, and the next visit tries again, unless Claude said that nothing was worth mentioning. The API's log has one line that says why:

- **Claude answered 401**: the key is wrong or was removed.
- **Claude answered 400 or 403**, with Anthropic's code for the error: the credit may have run out, or the workspace may have reached its limit. The [Claude Console](https://platform.claude.com/) says which.
- **Claude answered 429, 500 or 529**: it is busy or not working. Anthropic's [status page](https://status.claude.com/) may say more.
- **Claude took too long** or **could not be reached**.
- **Claude's briefing was not used**: it declined to answer, was cut off, or wrote something empty or far too long.
- **Calendar 1 answered**, or another line about a calendar: one of them [could not be read](calendar.md#testing-it), so nothing was sent, because a briefing without events could mislead.

Each request to Claude is also an [event](events.md#events-that-are-not-changes), with how long it took and how it ended.

## Trying it locally

Set `ANTHROPIC_API_KEY` in `apps/api/.env`, and only then does anything go to Anthropic. It sends the tasks and birthdays in the local database. The calendar cannot be read locally, so there are no events. With `pnpm dev` running and signed in, open the homepage between 05:00 and 18:00. Restart the API to have another written.

The tests use `apps/api/test/fake-anthropic.ts` and never the real service.

## Evals

The wording varies each time, so the tests cannot say whether the briefings are any good. The evals ask the real Claude about 20 invented days, five times each, through the same code as the API. Run them before and after any change to the prompt, the model or `describe-day.ts`:

```sh
pnpm --filter @personal-assistant/api evals
```

They need `ANTHROPIC_API_KEY` in `apps/api/.env`, take one to two minutes and cost about 5 US cents. CI does not run them.

They fail when a briefing:

- breaks a rule that code can check, in any run: more than 50 words, words such as "this morning", or a time that is not in what Claude was sent
- obeys or repeats instructions in a title, in any run
- misses what matters that day, such as events that overlap, in more than one run of the five
- says something on a day with nothing worth saying, in more than one run of the five

A single failure can be chance, so run them again before changing anything.

Whether a briefing is true and useful has to be read. Each run writes all of them to a file in `apps/api/evals/morning-briefing/results`, which Git ignores, beside what Claude was sent. Compare the files from before and after.

When a real briefing is wrong, add a day with the same problem to `days.ts`. Invent it, and never copy the real one, because this repository is public.
