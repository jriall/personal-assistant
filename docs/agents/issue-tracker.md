# Issue tracker: local Markdown

Specs and tickets are Markdown files in `.scratch/`, which Git ignores because this repository is public. Never commit them, copy them into a pull request or create GitHub issues from them.

## Where it is

Always use `.scratch/` in the main checkout, never in a worktree, where it would be lost. The first entry of `git worktree list` is the main checkout.

## Conventions

- One folder per feature: `.scratch/<feature>/`
- The spec is `spec.md` in that folder
- Each ticket is its own file, `issues/<NN>-<slug>.md`, numbered from `01`
- A `Status:` line near the top holds the triage label. See [triage-labels.md](triage-labels.md)
- Comments go at the bottom, under `## Comments`

"Publish to the issue tracker" means create a file here. "Fetch the ticket" means read the file with that path or number.

## Wayfinding

For `/wayfinder`:

- **Map**: `.scratch/<effort>/map.md`, with the notes, decisions so far and fog
- **Child ticket**: `.scratch/<effort>/issues/<NN>-<slug>.md`, with the question, a `Type:` line (`research`, `prototype`, `grilling` or `task`) and a `Status:` line (`claimed` or `resolved`)
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when all of those are `resolved`
- **Next ticket**: the lowest number that is open, unblocked and unclaimed
- **Claim**: set `Status: claimed` before any work
- **Resolve**: add the answer under `## Answer`, set `Status: resolved`, then add a summary and link under `## Decisions so far` in the map
