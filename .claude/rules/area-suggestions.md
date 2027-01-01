---
paths:
  - '{apps,packages}/**/*{area-suggest,suggested-area}*'
  - '{apps,packages}/**/*{area-suggest,suggested-area}*/**'
---

# Area suggestions

- Area suggestions send Anthropic only what `prompt.ts` in `src/area-suggestions` writes: the title of a new task, while it is typed or when Claude creates it, and the names and the start of the descriptions of the areas that are not archived. The clients send no title once a project or area is chosen. Ask the owner before adding anything. The title goes only in the body of a request, and neither it nor the areas' text is ever logged, traced or recorded in events. Claude has no tools there and can only answer with a number.
- Claude suggests an area for a new task from its title, in `src/area-suggestions`. In the forms, a suggestion is never filled in by itself: the user taps it, and saving the task never waits for it. A task that Claude creates through the MCP server has no form, so `fillIn` sets its area, unless the user named a project or area or wanted none. `areaWasSuggested` then has Claude tell the user which area was chosen. `AreaSuggestions` in `packages/shared` decides when to ask, and the title must never be in the key of a query, which could be saved. `POST /area-suggestions` answers 200 without an area when Claude fails, for the same reason as the calendar. The facts that make suggestions right belong in the areas' descriptions, never in the code. Before and after changing the prompt or the model, run the evals in `apps/api/evals/area-suggestions`, and raise `PROMPT_VERSION`.
