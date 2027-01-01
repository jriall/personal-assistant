---
paths:
  - '{apps,packages}/**/*search*'
  - '{apps,packages}/**/*search*/**'
---

# Search

- Search runs in PostgreSQL and reads the items themselves. There is no search index, because there is far too little text to need one, so there is nothing to keep up to date. It ignores capitals and accents and finds parts of words. Similar spellings in titles and authors are only used when nothing matches exactly. It also finds items by the names of their attachments, but never for Claude, which `withAttachments` decides. Anything new that the user can write should be added to `SearchService`. Recurring tasks are left out, because their text mostly repeats that of their occurrences, which are found. Claude can only search if it may read everything that a search can find, so add the permission for any new kind of item to `REQUIRED` in `search-tools.service.ts`. Clients send `isRefresh` when they load the same results again, so that it is not recorded as another search. The Android app cannot search without a connection, because its copy leaves out completed and archived items, and would need its own version of these rules.
- Search text is as private as what it finds, and Cloud Run logs the address of every request. Send it in the body of a request, never in an address that reaches a server. The web app keeps it after the `#`, which browsers do not send.
