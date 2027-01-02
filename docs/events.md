# Events

The `events` table is a history for analytics: every change to tasks, recurring tasks, projects, areas, books, notes, birthdays, habits, images, covers, attachments and notifications, and also searches, what Claude reads, requests for the morning briefing and for area suggestions, reminders sent to the phone, connecting Planta, and signing in and out. Nothing shows or reads it yet. The rules for recording events are in [.claude/rules/events.md](../.claude/rules/events.md), and each feature lists its own beside its service, such as `task-events.ts`.

## What an event holds

- `name`: what happened, such as `task.updated`.
- `item_type` and `item_id`: the item that it is about, if there is one.
- `source`: which app it came from: `web`, `android` or `claude`. It is `system` for work that nobody asked for, such as the scheduled check that creates notifications. It is also `system` for snapshots, and for changes made by hand, such as recovering [an image](images.md#recording-a-recovered-image), [a cover](covers.md#recovering-covers) or [an attachment](attachments.md#recording-a-recovered-attachment).
- `request_id`: shared by everything that one request or scheduled check did.
- `time_zone`: the device's time zone, not the user's own setting. Empty if the app did not say, as Claude does not. The code calls it `deviceTimeZone`.
- `data`: for an item, `state` is what it was like afterwards, and `changes` has the old and new value of each field that differs. `created` and `snapshot` events have no `changes`, and neither do `image.restored`, `cover.restored` and `attachment.restored`.

## Recurring tasks

Each occurrence of a recurring task is a task, so it has the events that tasks have. In its `state`:

- `recurringTaskId` and `occurrence`: which recurring task it came from, and its number, counting from 1.
- `scheduledOn`: the date that the schedule gave. Snoozing changes only `dueDate`.
- `finishedOn`: the day it was really done or skipped, which can be before `completedAt`, the moment that was recorded.
- `withdrawnAt`: set while it is hidden, because the one before was reopened or the recurring task is paused.

These are empty for other tasks, and missing from events recorded before recurring tasks were added.

The recurring task itself has `recurring_task.created`, `updated`, `paused`, `resumed`, `archived` and `restored`. Archived means that it was stopped, and restored that it was started again. `repeatEvery` and `repeatUnit` are such as 3 and `month`, and `repeatFrom` is `schedule` for set dates, or `completion` if it counts from when the last one was finished.

## Habits

A habit has `habit.created`, `updated`, `paused`, `resumed`, `archived` and `restored`. In its `state`:

- `targetAmount`, `targetPeriod` and `targetStartsOn`: the target that applies now. Earlier ones are in earlier events. A target can be corrected without getting a new start.
- `step`: how much each press adds. `unitLength` is 0 if the habit counts how many times it was done.
- `pausedOn`: the first day of the current pause. Resuming and pausing again on the same day continues the same pause, so its start stays the same.

What is done on a day has its own events, which are about the day and not the habit: `habit_day.created` the first time that anything is recorded on it, and `habit_day.updated` after that. `amount` in their `state` is the total for the day, so each press is a change from one total to another. `date` is the day it was for, which can be before `occurred_at`. Undoing a day sets it to 0.

## Notifications

A notification has `notification.created`, whose `source` is `system`, and `notification.dismissed`, whose `source` is the app that it was dismissed in. Their `state` has only its `type`, such as `birthday_today`, `createdAt` and `dismissedAt`. It leaves out which birthday it was about, because that is in the notification's key and facts, and those hold the person's name too. Find them in the `notifications` table by its ID. Adding the task that one suggests also dismisses it, so that `notification.dismissed` and the `task.created` have the same `requestId`.

## Attachments

An attachment has `attachment.created` and `attachment.deleted`. Their `state` has its type and size, and which item it is on, but only the length of its name.

## Covers

A cover has `cover.created`, `cover.updated` when it is moved up or down, and `cover.deleted`. `position` in their `state` goes from 0 for the top to 100 for the bottom. Replacing one deletes it and creates another, so both events have the same `request_id`. The events of a project, area, book or note do not mention its cover. `bookId` is missing from events recorded before books could have one.

## Events that are not changes

- `search.performed`: how long the text was and how many different words it had, how many items were found, and whether they were only similar. Never the text. Loading more results, or the same ones again, does not count, but reloading the web page does. Android apps from before `isRefresh` was added do not say when they load the same ones again, so they count too often.
- `claude.tasks_listed`, `claude.task_opened`, and the same for projects, areas, notes and books: what Claude read. Birthdays have only `claude.birthdays_listed`, because there is no more to open. `claude.search_results_listed` is each page of a search that it read, and the search itself is also a `search.performed`. `projectId` and `areaId` in `claude.tasks_listed` are missing from events recorded before Claude could ask for the tasks in one. Failed attempts are not recorded. What it creates or changes is an ordinary event, such as `task.created`.
- `morning_briefing.requested`: each time that Claude was asked for the [morning briefing](morning-briefing.md), including when it failed. Reading one that is already written records nothing. `outcome` is `written`, `nothing` if there was nothing worth saying, `declined`, `cut_off`, `unusable` if the answer was empty, far too long or not in a known form, `timed_out` or `failed`. The counts are of what was sent, and `textLength` is the length of the briefing. The tokens are empty only if Claude did not answer in a known form, so an answer that was not used can have them. `source` is `system` for the scheduled run, or the app whose visit wrote it.
- `area_suggestion.requested`: each time that Claude was asked for the area of a new task, including when it failed. One task can have several, because Claude is asked again as the title changes. `taskId` is the ID that the task or recurring task will have, so compare the last suggestion for it with `areaId` and `projectId` in its `task.created` or `recurring_task.created`. There is none if it was never saved. `outcome` is `suggested`, `none` if no area fits or the title says too little, `declined`, `cut_off`, `unusable`, `timed_out` or `failed`. `areaCount` is how many areas there were to choose from, and `promptVersion` goes up when what Claude is asked changes. Nothing says whether the suggestion was tapped or the same area was chosen by hand. When `source` is `claude`, any area that was suggested was also saved, so a later `task.updated` that changes `areaId` corrects it.
- `reminder.sent`: a [push notification](push-notifications.md) that Google accepted for at least one phone, which may not have shown it. `kind` is `habits`, and `count` is how many were left. If only some phones could be reached, it is tried again and can be recorded again.
- `push.turned_on` and `push.turned_off`: whether a phone gets push notifications, by its `sessionId`. `reason` is `turned_off` by the user, `moved` if the same phone signed in again, or `unregistered` if Google said that its address no longer works. A session that ends also stops them, which only `session.ended` says.
- `planta.connected` and `planta.rejected`: the user connected [Planta](planta.md), or Planta stopped accepting the connection. They have no `data`.
- `session.started`: signing in, or connecting Claude. `client` is the app that can now use the account, and `source` is where that was approved, so connecting Claude has `claude` and `web`. Signing in to the web app has no time zone, because Google sends the browser back, not our own page.
- `session.ended`: `reason` is `signed_out`, `removed` if it was ended from the list of devices, or `revoked` if Claude disconnected or one of its used codes or tokens was sent again. Sessions that expire are not recorded, so one without this event may have ended after 30 days without use.

Of these, only the ones that say Claude opened something, such as `claude.task_opened`, are about an item. They have no `state`.

## Reading them

- **Order events by `id`**, because times can be the same.
- **Text is only a length.** New text can be as long as the old, so a change can go from 7 to 7.
- **The area of a task or note in a project is in the project's events.** Its own `areaId` is empty.
- **Items from before events began have no `created` event.** Most have a `snapshot` instead, such as `task.snapshot`, which says what they were like when it was taken. It is not a change, and `createdAt` in its `state` is when the item was really created. The rest were changed before the snapshot, so use the `from` values of their first event.
- **A `from` value may not match the last event's `state`**, if changes were made while an older version was running.
- **A place can have two time zone names**, such as `Asia/Calcutta` and `Asia/Kolkata`, because they are saved as sent. Treat them as the same.

## Checking that none are missing

Each [backup](backups.md) counts the items with a change that was not recorded, and an email warns the owner when there are more than last time. To see them, run this in Neon's SQL editor. It should find nothing:

```sql
SELECT * FROM event_mismatches;
```

Each row is an item that is not as its last event says, or that has no event, with both versions. Expect some after changing items by hand, or [going back to a version](deployment.md#rolling-back-a-release) from before events were added. Otherwise, the service that made the change did not record it.

Fields added to events later are ignored until an item's next event. A field that is removed is not: every item whose last event has it is listed until its next event, so expect an email after removing one.
