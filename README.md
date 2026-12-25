# personal-assistant

A single-user personal assistant, starting with to-dos. See [CLAUDE.md](CLAUDE.md) for the architecture and conventions, and [plan.md](plan.md) for the roadmap and progress.

## Setup

Requires [nvm](https://github.com/nvm-sh/nvm).

```sh
nvm install
corepack enable
pnpm install
```

## Checks

CI runs each of these on every pull request:

```sh
pnpm format:check
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

`pnpm format` fixes formatting.
