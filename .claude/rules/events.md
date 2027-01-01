---
paths:
  - 'apps/api/src/**'
  - 'apps/api/prisma/**'
  - 'apps/api/test/**'
---

# Events

- Each service makes its own changes, then calls `EventsService.record` in the same transaction, so that if the event cannot be saved, neither is the change. `EventsService` only ever writes to `events`. Record every way of creating, changing, archiving, restoring or deleting an item, except for noting that a deleted image's files are gone. Also record each search, each thing that Claude reads, and each session that starts or is ended, always through `SessionService`. A new tool that lets Claude read something needs its own event in `claude-events.ts`. Nothing stops a missing call, so extend `events.spec.ts` or the feature's own tests with each new one. The `event_mismatches` view finds changes that were not recorded, and each backup checks it. The `item_states` view under it repeats each `toState` in SQL, so change both together, in a new migration. PostgreSQL will not change or drop a column that the view uses until the view is dropped.
- Each feature defines its events beside its service, such as `task-events.ts`, as types that extend `BaseEvent`. Each event has its own type with a single name, and a function that builds it, such as `taskArchivedEvent`, even where that repeats another. An event does not need to be about an item: `reminder.sent` could have only its own `data`. Put anything specific to one event in `data`, not in a new column.
- `events` is a history for analytics, and is only ever added to. It holds facts, such as a status going from one value to another. What counts as postponed or finished is for queries to decide, so that a definition can change later. Nothing else may depend on events, such as notifications, without a separate decision.
- Events never hold what the user wrote, only its length, so copy each field by name. After adding a column to an item, decide whether its events should hold it.
- An item's events copy its own columns as they are saved, never what the API works out from them, so the area of something in a project is found through the project's events. [docs/events.md](../../docs/events.md) explains how to read events.
- Events outlive the code. Do not rename an event or a field, or change what it means: add another. Put units in names, such as `durationMs`.
- An event's `deviceTimeZone` is where the device was, and the user's own `timeZone` still decides what today is. The exception is the morning briefing, whose day and times are the device's, so that they are right when travelling. An event's `source` comes from how the request signed in, so `android` means any bearer token. Give another app its own source before letting it sign in that way. Signing in happens before that is known, so `AuthService` says it instead. Work that no user asked for has the source `system`: the guard of a scheduled endpoint calls `rememberSource`, and a command uses `runAsSystem`. Without either, `record` throws and undoes the change.
