---
paths:
  - '{apps,packages}/**/*{task,project,area,book,note,birthday,due,place}*'
  - '{apps,packages}/**/*{task,project,area,book,note,birthday,due,place}*/**'
---

# Tasks, projects, books, notes and birthdays

- A task's action is the list it sits in, and its status is its progress. Not doing records a decision not to do it, while archiving only puts it away.
- A scheduled task must have a due date. Changing a task without one to scheduled asks for the date and saves both in one request, and cancelling changes neither.
- Something due today is not overdue until tomorrow. `describeDue` words due dates for both apps: amber for today, and red only for what is late. The API's `overdue` filter of projects follows the same rule.
- The `due_soon` view is every open task due within 7 days or late, whichever list it is in, so that no due date is missed. Clients divide it at today, so that a saved copy is still right the next day. `done_today` leaves out what was decided against, and uses the day that a recurring task was really done.
- A project has its own status and due date, separate from those of its tasks. Neither is worked out from the other or limits it: a finished project can have open tasks and accept new ones, and can be due before them. The two kinds of status have the same values for now, but are separate types in the database and API so that either can change.
- A book can be in several areas, but has no project. A finish date is only for a book that has been read, and is never before the start date. The API fills in today as the start or finish date when the status changes, so that every client behaves the same.
- A birthday is a person's name with a day, a month and an optional year, in separate columns because the year may not be known. The API works out the next date and age, so that every client agrees. In years without 29 February, that birthday is on the 28th. Changes to its date are saved with a button in both apps, because the date on the way from one to another may not exist. In the web app the name is edited in the title and saves by itself, and in the Android app the same button saves it.
- A note is placed like a task: it can have a project or its own area, and in a project it takes the project's area. `PlaceService` holds this rule for both. A note's description can be 100,000 characters, five times longer than others.
