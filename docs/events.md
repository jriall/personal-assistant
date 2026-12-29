# Events

The `events` table is a history of every change to tasks, projects, areas, books, notes and images, for analytics. Nothing shows or reads it yet. The rules for recording events are in [CLAUDE.md](../CLAUDE.md#data), and each feature lists its own beside its service, such as `task-events.ts`.

## What an event holds

- `name`: what happened, such as `task.updated`.
- `item_type` and `item_id`: the item that it is about, if there is one.
- `source`: which app it came from: `web`, `android` or `claude`. It is `system` for snapshots, and for changes made by hand, such as [recovering an image](images.md#recording-a-recovered-image).
- `request_id`: shared by everything that one request did.
- `time_zone`: the device's time zone, not the user's own setting. Empty if the app did not say, as Claude does not. The code calls it `deviceTimeZone`.
- `data`: for an item, `state` is what it was like afterwards, and `changes` has the old and new value of each field that differs. `created` and `snapshot` events have no `changes`, and neither does `image.restored`.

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
