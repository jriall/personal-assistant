---
paths:
  - 'apps/api/src/{errors,logging,tracing}/**'
  - 'apps/api/src/main.ts'
  - '{apps,packages}/**/*{error-report,google-traces,span-exporter,tracing,instrumentation}*'
  - '{apps,packages}/**/*{error-report,google-traces,span-exporter,tracing,instrumentation}*/**'
  - 'infra/{logs,monitoring}.tf'
---

# Error reports and traces

- Errors go to Sentry only through `toPrivateReport`, which copies what is known to be safe and leaves out the rest, including all but a few fixed phrases of each message. Do not turn on breadcrumbs, screenshots, session replay or tracing, because they record what the user sees and does. Crashes in Android's own code cannot go through it, so their messages are sent as they are. The browser sends its reports to our own `/error-reports`, which passes on nothing else about the request. The API has its own version of the same rules, in `error-reports.ts`, and sends a report before it replies, because Cloud Run may pause it afterwards.
- Traces leave the API and the web app only through each one's `PrivateSpanExporter`, which sends the listed attributes and drops the rest. The tracing libraries record Google's sign-in codes and errors' messages by default, and Next.js puts addresses in spans' names. Before adding an attribute to the list, check that it can never hold what the user wrote. `google-traces.ts` adds Google's token only when traces go to exactly Google's address, so keep that check. Cloud Run adds its own step to each trace, with the request's full address, which no setting prevents. Its request logs hold the same.
