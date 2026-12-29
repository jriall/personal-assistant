# Events

The `events` table is a history of every change to tasks, projects, areas, books, notes and images, for analytics. Nothing shows or reads it yet. The rules for recording events are in [CLAUDE.md](../CLAUDE.md#data), and each feature lists its own beside its service, such as `task-events.ts`.

## What an event holds

- `name`: what happened, such as `task.updated`.
- `item_type` and `item_id`: the item that it is about, if there is one.
- `source`: which app it came from: `web`, `android` or `claude`. It is `system` for changes made by hand, such as [recovering an image](images.md#recording-a-recovered-image).
- `request_id`: shared by everything that one request did.
- `time_zone`: the device's time zone, not the user's own setting. Empty if the app did not say, as Claude does not. The code calls it `deviceTimeZone`.
- `data`: for an item, `state` is what it was like afterwards, and `changes` has the old and new value of each field that differs. A `created` event has no `changes`, and `image.restored` has neither.

## Reading them

- **Order events by `id`**, because times can be the same.
- **Text is only a length.** New text can be as long as the old, so a change can go from 7 to 7.
- **The area of a task or note in a project is in the project's events.** Its own `areaId` is empty.
- **Items from before events began have no `created` event.** Until something about one is recorded, use its current row. Before its first event, use the `from` values of its changes.
- **A `from` value may not match the last event's `state`**, if changes were made while an older version was running.
- **A place can have two time zone names**, such as `Asia/Calcutta` and `Asia/Kolkata`, because they are saved as sent. Treat them as the same.
