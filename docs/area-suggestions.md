# Area suggestions

When a task is created, Claude will suggest one of the owner's areas from its title. Only the evals exist so far.

## Evals

The evals measure how often Claude chooses the right area. They send everything in the chosen files to Anthropic, and cost about 2 US cents for 120 tasks. CI does not run them. They need `ANTHROPIC_API_KEY` in `apps/api/.env`:

```sh
pnpm --filter @personal-assistant/api evals --project area-suggestions
```

They read two files in `apps/api/evals/area-suggestions/data`. Git ignores that folder, because areas and titles are private and this repository is public.

`areas.json` lists the areas, each with a description that may be empty:

```json
[{ "name": "Garden", "description": "Plants and the shed" }]
```

`synthetic.json` lists tasks with their right areas, the best first. `null` means that no area is also right:

```json
[{ "title": "Sharpen the lawnmower", "areas": ["Garden", null] }]
```

These variables change what is used:

| Variable         | What it chooses                                                                       |
| ---------------- | ------------------------------------------------------------------------------------- |
| `EVALS_TASKS`    | Another file of tasks, by its name without `.json`                                    |
| `EVALS_AREAS`    | Another file of areas, to compare descriptions                                        |
| `EVALS_EXAMPLES` | A file of tasks to show Claude as examples. It cannot be the one that is being tested |
| `EVALS_MODEL`    | `haiku`, which is the default, `sonnet` or `opus`                                     |

Each run prints a summary and writes the mistakes to `apps/api/evals/area-suggestions/results`, which Git also ignores. It fails only if an answer could not be used, so read the summary to judge the rest.

`similar-titles.sql`, in the same folder as the evals, measures the free alternative: predicting the area from the titles of past tasks.
