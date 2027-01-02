---
paths:
  - '{apps,packages}/**/*{book-cover,open-library}*'
  - '{apps,packages}/**/*{book-cover,open-library}*/**'
---

# Finding the covers of books

`uploads.md` says how covers are cleaned, kept and replaced.

- **Only the API talks to Open Library, and it sends nothing but titles, authors and cover numbers.** Never send a rating, description, date, area or anything that says whose books these are. It calls itself `book-covers/1.0`, with no name, email address or link to this repository. The owner agreed to this, including to sending part of a title while it is typed. It shows no credit to Open Library, which would like one, because nobody else uses the app. Add one, and look at the rights to the pictures again, before anyone else can.
- **A title never leaves in an address of ours, a log, a trace or an error report.** It is in the address of each search, so `OpenLibrary` must not pass on, log or report any error from `fetch`, only its own fixed words. Our own endpoints take titles in the body, because Cloud Run logs addresses. Addresses of previews hold a cover's public number, which could tell someone which book it is: a small leak that we accept.
- Accept a cover from a client only as a whole number, and build its address in the API, so that nobody can make the API fetch something else.
- Open Library allows one search a second without contact details. It often resets connections, so a request is tried once more. Stop straight away when it answers 403 or 429. It may change its answers, so check each with zod. Its searches also list editions that belong to no work, with keys that end in M instead of W: leave those out, rather than failing the whole search.
- **Only match a book that is certainly the same.** The title must be the same without its subtitle, capitals, accents, punctuation and a leading "The", "A" or "An", which rejects every "Summary of". One of the authors must share the surname and first initial of the first author that the user wrote, or the surname if that is all they wrote. Never match a book without an author, because many share a title. Take the one with the most editions, and try the next if its picture is not the shape of a book, which those of audiobooks are not. The checks are in `book-match.ts`. A drawn cover is better than a wrong one.
- Never save the year or page count from Open Library, which are often wrong. They only help to tell matches apart.
- `book_cover_searches` remembers what came of looking, so that a book itself does not change. No row means that the book is still to be looked for. `found` and `not_found` are final, `failed` is tried again later, and `manual` means that the user added, chose or removed a cover, so nothing may change it automatically. Changing the title or author deletes a `not_found` or `failed` row. It is not an item, so it has no events, unlike the covers themselves.
- Change a book's row, and add or remove its cover, only while the book is locked. An automatic cover is checked again there, because the user can add a photo or change the title while the API is looking.
- A picture is downloaded before it enters `UploadQueue`, so that a slow one never blocks the user's own upload.
- **An hourly job fills in every cover that is missing**, which also covers books that Claude or an older app added, and tries failed ones again. Cloud Run gives no processor time after a reply, so never leave this to work that carries on in the background. Each run does one book at a time and starts none after 15 seconds, because the API ends requests at 30. It does what is on screen first: Reading, then Want to read, then Read. It leaves out archived books and any changed in the last 5 minutes, because titles are saved while they are typed. One book's failure never stops the others. It stops, without marking anything as failed, when Open Library asks it to or the user is uploading something.
- Claude has no access to covers or matches.
