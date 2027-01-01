---
paths:
  - '{apps,packages}/**/*{habit,column-chart}*'
  - '{apps,packages}/**/*{habit,column-chart}*/**'
---

# Habits

- A habit, in `habits`, is done a number of times, or up to an amount with a unit, in each day, week or month. It belongs to no area or project, and has no set days. It cannot change between the two kinds, because what was recorded would lose its meaning.
- Each target of a habit is a row in `habit_targets` that applies until the next one starts, so that changing it never rewrites past results. `changeTarget` decides when a new one starts: a new amount counts from the start of the current period, and a new period from today.
- Pausing a habit counts from today, and so does resuming it. Time in the archive counts as paused too, with its own rows in `habit_pauses`, so that restoring keeps a streak. A pause that ended today continues when it is paused again, so Undo restores exactly what there was.
- `src/habits/results.ts` works out every streak and consistency on each request, from dates it is given, and none is stored, so filling in an earlier day corrects them all. Clients never do. A period that only partly counts, because of a pause, the start of the habit or a change of period, is skipped unless its target was met. An unfinished one never ends a streak. Streaks restart when the period changes, but consistency carries on.
- `PUT /habits/:id/days/:date` sets the total of a day instead of adding to it, so that sending it again is safe and Undo sets the old total. The client sends the date that it shows, because a page can be left open past midnight. It is refused while the habit is archived. `nextAmount` says what a press sets, so that every client does the same.
- Pressing a habit says something only when that meets its target, because the page shows everything else and habits are pressed often. Undoing a day is another press, and a day of an amount asks how much. The Android app also offers Undo after every press, as it does for other changes in a list, because pressing again clears the day and would lose an amount. It asks how much on a screen of its own, because the keyboard would cover a sheet. The wording is in `packages/shared/src/habits.ts`.
- The Android app only shows a copy of habits on the day that it was loaded, because the progress is about that day and only the API can work it out again. Read them through `useLoadedToday`. Nothing can be recorded from a copy from before the app was opened, because a total could replace a newer one. All habits, and the days of this week, are loaded ahead.
- The history of habits shows only what can be known: a week or month that is paused is outlined, one that is not over yet has a dashed edge, and neither is shown as missed.
- Lists of habits are never a page. The tracker shows all of them in groups, and there are few.
- Rows about habits are never deleted, so a day that is undone is set to 0. Claude has no access to habits, and search leaves them out, because there are few and one page shows them all.
