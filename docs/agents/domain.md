# Domain docs

## Before exploring

- Read `GLOSSARY.md` in the root, if it exists. There is one for the whole repository. If it does not exist, carry on without mentioning it: `/domain-modeling` creates it when a term is settled.
- Read `CLAUDE.md` and the files in `.claude/rules` that cover the area.

## Terms

Use the glossary's terms in tickets, tests and code, and not the synonyms it avoids. If a term is missing, either reconsider it or note the gap for `/domain-modeling`.

## Decisions

Lasting decisions go in the narrowest file in `.claude/rules` that covers them, or in `CLAUDE.md` if they affect most work. Do not create `docs/adr/`: where a skill says to read or write an ADR, use those files instead. If a proposal contradicts one of them, say so.
