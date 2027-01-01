---
paths:
  - '{apps,packages}/**/*{mcp,oauth}*'
  - '{apps,packages}/**/*{mcp,oauth}*/**'
  - 'apps/web/src/app/connect/**'
  - 'apps/web/src/components/connect-page.tsx'
---

# Claude, MCP and OAuth

- **Claude is another client, through the MCP server in `apps/api/src/mcp`.** Its tools call the same services as the controllers, validate input with the same classes, and hold no business rules. They are not in the OpenAPI spec, because MCP clients ask the server what it can do. Each request stands alone, with no MCP sessions.
- Claude sees only the fields listed in the `mcp-*.ts` file for each kind of item, such as `mcp-task.ts`, which are copied by name. Everything a tool returns is sent to Anthropic, so ask the owner before adding a field or a tool. The list of tasks leaves out descriptions, to keep it short. Projects, areas and books include theirs, and the list of notes has only the start of each. For a task that repeats, Claude sees how often, but not when it was last done. Claude can add to the end of the description of an existing task, but never change or remove what is there. `withClaudeAddition` writes a line above each addition that says when Claude added it, and the text is joined to what is saved once the task is locked, never to a copy that Claude read. Run every tool through `answer`, because the MCP library would otherwise send errors' messages to Claude and not log them.
- Before and after changing an MCP tool or its description, run the evals in `apps/api/evals/mcp`. When Claude misuses a tool in real use, add an invented request with the same problem, never the real one.
- The MCP server and everything in `apps/api/src/oauth` are off unless `MCP_ENABLED` is `true`.
- Claude connects with OAuth, using `oidc-provider`. Only the apps in `APPS` may connect, and the owner approves every connection. Each has a session, whose ID is also the library's grant ID, so ending the session deletes its codes and tokens. The MCP server only takes these tokens, and the rest of the API never does. Add a permission for each new kind of data or change, so that the owner has to approve it. Requests that could never connect are refused in `checkRequest`, before anything is saved. The owner approves on the web app's `/connect` page. Signing in returns there with only the attempt's ID, never an address, so that a link cannot choose where signing in leads. Describe each new permission on that page.
- `OAuthAdapter` saves only a hash of each code and token. Support for apps that describe themselves is experimental in `oidc-provider`, so its minor version is fixed: read its changes and run `oauth.spec.ts` before moving.
