# Claude

Claude can read and create tasks, notes, books and birthdays, change tasks, birthdays and the status of books, and read projects and areas, through an [MCP](https://modelcontextprotocol.io) server, which is part of the API. It is on in production, where Terraform sets `MCP_ENABLED`. Locally, it is off unless `MCP_ENABLED=true` is in `apps/api/.env`. It has these tools:

- `list_tasks`: lists tasks, without their descriptions. It can list only those in a project or area. `repeats` says how often a task repeats, if it does
- `get_task`: gets one task in full
- `create_task`: creates a task, in the inbox unless told otherwise. It can go in a project or an area. It cannot make a task repeat
- `update_task`: changes a task, such as its due date, and can finish or reopen it. If the task repeats, it changes only the current one, not the schedule or later ones. It cannot change the description, because it could only replace all of it, and cannot archive or restore a task
- `list_projects` and `list_areas`: list projects or areas, with their descriptions
- `get_project` and `get_area`: get one project or area
- `list_notes`: lists notes, with the first 500 characters of each. It can list only those in a project or area
- `get_note`: gets one note in full
- `create_note`: creates a note, which can go in a project or an area
- `list_books`: lists books, with their descriptions. It can list only those with one status or in one area
- `get_book`: gets one book
- `create_book`: creates a book to read, unless told that it has been started or read. It can go in areas
- `update_book_status`: changes a book's status, start date and finish date, and nothing else. Changing the status from read removes the finish date
- `list_birthdays`: lists birthdays, the soonest first
- `create_birthday`: creates a birthday, with or without the year
- `update_birthday`: changes the name or date of a birthday, and can add or remove the year. It cannot archive or restore one
- `search`: finds items of every kind, including completed and archived ones, with a short part of the text that matched. It works like the app's own search, except that it ignores the names of attachments, and is only there if Claude may read every kind of item

Whatever a tool returns is sent to Anthropic, including from the local database.

Claude connects with OAuth, which gives it its own tokens. They only work on the MCP server, at `<web address>/api/mcp`, and only for what was approved. The owner approves each connection in the web app, on a page that opens when connecting starts.

To connect Claude on the web, desktop and phone:

1. On [Claude's connectors page](https://claude.ai/customize/connectors), add a custom connector with the address `https://personal-assistant-web-931112818529.europe-west2.run.app/api/mcp`.
2. For the sign-in method, choose **OAuth** with **Claude's OAuth client (CIMD)**, which needs no client ID or secret.
3. Select **Connect**, then **Allow** on the page that opens.
4. On the connector's own page, under **Tool permissions**, choose whether Claude asks before using each tool. Set `create_task`, `create_note`, `create_book` or `create_birthday` to **Always allow** to create items of that kind without approving each one.

When Claude is given a new kind of permission, connections from before then keep working, but without it. To add it, disconnect Claude and connect it again.

Claude's Research mode can use tools without asking, whatever they are set to. Turn the connector off in a conversation before using it there.

To connect Claude Code to the local app instead, start the app and run:

```sh
claude mcp add --transport http assistant http://localhost:3000/api/mcp
claude mcp login assistant
```

The browser opens the page to approve it, after signing in if needed. `claude mcp remove assistant` removes it from Claude Code.

Each connection is listed with the owner's other devices, as "Claude" or "Claude Code". Signing it out there disconnects it straight away. It also ends after 30 days without being used.

To turn it off completely, remove `MCP_ENABLED` from `infra/cloud-run.tf`, then plan and apply. Existing connections stop working, but work again if it is turned back on, unless they have been signed out or have expired.

Claude Code follows its own permission settings for these tools. To stop it asking before it creates a task, choose not to be asked again when it does, or allow the tool in its settings. The tool's name there starts with the name the server was added under, such as `mcp__assistant__create_task`.
