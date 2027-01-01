---
paths:
  - '{apps,packages}/**/*{recurr,repeat,occurrence}*'
  - '{apps,packages}/**/*{recurr,repeat,occurrence}*/**'
  - 'apps/api/src/tasks/**'
---

# Recurring tasks

- A recurring task, in `recurring_tasks`, is a template with a schedule. Each time it is due is an ordinary row in `tasks`, called an occurrence. `scheduled_on` is the date that the schedule gave, and snoozing changes only `due_date`. `finished_on` is the day it was really done or skipped, while `completed_at` is when that was recorded.
- `src/recurring-tasks/schedule.ts` works out every date of a recurring task, from dates it is given. Clients never do. Set dates always count from `starts_on`, not from the date before, so that the 31st does not become the 28th after a February.
- Editing a recurring task also changes its unfinished tasks, but only each field that still has the old value, so there is nothing that records what the user changed. Changing its schedule always moves the current task. Pausing hides that task, and stopping archives the recurring task but leaves its last task open.
- A recurring task always has exactly one open occurrence, unless it is paused or stopped. Finishing or skipping it shows the next, and reopening it hides that one again. `OccurrencesService` holds these rules for both tasks and recurring tasks, so never create or finish an occurrence elsewhere.
- A hidden occurrence has `withdrawn_at`, because tasks are never deleted. Every query that reads tasks for a client must leave these out. `lockItem` still locks them, because the rules change them.
- Recurring tasks have a tab beside the task lists in both apps. It is not one of the shared `views`, because the API lists them separately. Their page saves with a button, unlike other items, because a change can move the upcoming task.
- To change an occurrence, lock its recurring task first and then the task, or requests can block each other. `OccurrencesService.changeTask` does this, so change any task through it.
- Archiving an open occurrence skips it, and restoring it opens it again, because versions of the Android app from before it had recurring tasks cannot ask whether to skip or stop.
