# Area suggestions

Claude Haiku 5.5 suggests one of the owner's areas for a new task, from its title. The API does this at `POST /area-suggestions`. The form for a new task, in both apps, shows a button by the Area field, such as “Suggested: Garden”, and pressing it fills in the area. Ignoring it changes nothing. A task that Claude creates through the [MCP server](mcp.md) gets its area at once, and Claude says which one was chosen. It is off unless `AREA_SUGGESTIONS_ENABLED` is `true`.

## How it works

1. `AreaSuggestions` in `packages/shared` decides when to ask: 0.6 seconds after typing stops, once the title has 3 characters. It asks nothing once a project or area has been chosen, even if it is then set back to none, or without a connection.
2. `area-suggestions.service.ts` reads the areas that are not archived, each time, so a change to one counts at once.
3. `prompt.ts` writes the request. Claude can only answer with the number of an area, or 0 for none.
4. `area-suggester.ts` sends it to Anthropic and checks the answer. It waits at most 4 seconds and never tries again, because a late suggestion is of no use.
5. Each request to Claude is recorded as an [event](events.md#events-that-are-not-changes), without the title.

Claude has no form, so for `create_task` the API asks once, with the finished title, and saves the task in the area that was suggested. It asks nothing if the user named a project or area, or wanted none. If there is no suggestion within 4 seconds, the task is created without an area.

Nothing is kept between requests. The form keeps titles in memory only, while it is open.

## Improving suggestions

Claude knows only what the areas' descriptions say. Facts help most, such as which area holds tasks about a particular person. Where two areas overlap, say in one what belongs in the other. Only the first 500 characters of each description are used.

## What is sent to Anthropic

- The title of the new task, as it is so far.
- The name and the first 500 characters of the description of each area that is not archived.

Nothing else is sent, such as IDs, other tasks or who the user is. Anthropic [does not use API requests for training by default](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention). Its pages differ on how long it keeps them, so assume up to 30 days.

The API never logs, traces or records the title or the areas' text.

## When there is no suggestion

The form shows nothing and no error, and the API answers without an area. Often Claude decided that no area fits or that the title says too little. Otherwise, the API's log says why: "No area was suggested, because Claude…" or "Claude's suggestion of an area was not used". The [morning briefing](morning-briefing.md#when-there-is-no-briefing) explains what Anthropic's codes mean.

## Turning it on or off

It uses the same key as the morning briefing, which has to be [on](morning-briefing.md#turning-it-on-or-off) first.

1. Release the version of the API that has the endpoint.
2. Set `area_suggestions_enabled = true` in `infra/terraform.tfvars` and [apply Terraform](deployment.md#infrastructure). **Real titles and areas can be sent to Anthropic from now on.**

To turn it off, set it to `false` and apply. The apps then show no suggestions, and need no release.

To try it locally, set `ANTHROPIC_API_KEY` and `AREA_SUGGESTIONS_ENABLED=true` in `apps/api/.env`. The key also turns on the morning briefing there. The tests use `apps/api/test/fake-anthropic.ts` and never the real service.

## Evals

The evals measure how often Claude chooses the right area, with the same prompt and settings as the API. They send everything in the chosen files to Anthropic, and cost about 2 US cents for 120 tasks. CI does not run them. They need `ANTHROPIC_API_KEY` in `apps/api/.env`:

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
