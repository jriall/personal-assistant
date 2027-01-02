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
- **Books are shown by their covers.** A cover keeps its own shape and is never cut off, and a book without one is drawn with its title, up to any colon, and author. Covers in lists are only for show, so a screen reader hears the title beside them or the name of the link around them. Read opens as a grid of covers and the other tabs as lists (`findBookLayout`). The grid has a heading for each year only in the tab's own order, and no counts there, because only a page is loaded. The choice for each tab is kept on the device, in `localStorage` or `expo-secure-store`, and never in the API, because what suits one screen may not suit another.
- The books being read are large cards, with the 6 newest to read below as Up next. It follows the area filter, and has no link to the whole list, because that is the next tab.
- **Ask before losing a photo of a cover, but not a cover from Open Library**, which can be chosen again. Until it is known which of the two it is, treat it as a photo (`isOwnPhoto`).
- **Adding a book starts with its title, not with a form.** Choosing a match creates the book at once, in the tab's status and the filtered area, and opens it. Its cover follows, without anything waiting for it. Only a cover that the user chose can fail visibly, because the hourly job looks for any other again.
- Filling in a missing author from a match leaves the title alone, and an author that is already there is never replaced. On the page of a book, the status is buttons and the rating is stars, and choosing its rating again removes it.
- Ask for the links to the covers on screen together (`batchCoverLinks`), and for new ones once when a picture does not load.
- A birthday is a person's name with a day, a month and an optional year, in separate columns because the year may not be known. The API works out the next date and age, so that every client agrees. In years without 29 February, that birthday is on the 28th. Changes to its date are saved with a button in both apps, because the date on the way from one to another may not exist. In the web app the name is edited in the title and saves by itself, and in the Android app the same button saves it.
- A note is placed like a task: it can have a project or its own area, and in a project it takes the project's area. `PlaceService` holds this rule for both. A note's description can be 100,000 characters, five times longer than others.
