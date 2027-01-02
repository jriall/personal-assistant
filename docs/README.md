# Documentation

Start with [Get started](../README.md#get-started) in the main README. The long-term decisions and conventions are in [CLAUDE.md](../CLAUDE.md), and those for each part of the app are in [.claude/rules](../.claude/rules).

## Building it

- [Development](development.md): setup, Google sign-in, running the app, changing the API and the checks
- [Android app](android.md): installing, releasing and updating it
- [Claude](mcp.md): the MCP server, and connecting Claude to it
- [Calendar](calendar.md): showing a Google calendar, and testing that it can be read
- [Morning briefing](morning-briefing.md): how Claude writes it, what is sent to Anthropic, and why there may be none
- [Area suggestions](area-suggestions.md): how Claude suggests an area for a new task, what is sent to Anthropic, and measuring how well it chooses
- [Push notifications](push-notifications.md): the reminder on the phone, and why it may not arrive
- [Planta](planta.md): how many plants need care, connecting it, and why there may be no notification
- [Images](images.md): how images are stored, and recovering them
- [Covers](covers.md): the wide image across the top of a page, the covers of books, and recovering one
- [Attachments](attachments.md): how attachments are stored, and recovering them
- [Events](events.md): the history of changes, and how to read it

## Running it

- [Deployment](deployment.md): releases, rolling back, infrastructure and secrets
- [Monitoring](monitoring.md): traces, logs, error reports, alerts, and unexpected traffic or costs
- [Backups](backups.md): how the database is backed up, and restoring it

## Instructions for agent skills

- [Issue tracker](agents/issue-tracker.md): where specs and tickets are kept
- [Triage labels](agents/triage-labels.md): what each label means
- [Domain docs](agents/domain.md): where terms and decisions are recorded

## When something goes wrong

- [A release is faulty](deployment.md#rolling-back-a-release)
- [Data is lost or damaged](backups.md#restoring-a-backup)
- [An image is missing](images.md#recovering-images)
- [A cover is missing](covers.md#recovering-covers)
- [An attachment is missing](attachments.md#recovering-attachments)
- [There is unexpected traffic or cost](monitoring.md#unexpected-traffic-or-costs)
