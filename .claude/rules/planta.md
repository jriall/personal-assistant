---
paths:
  - '{apps,packages}/**/*planta*'
  - '{apps,packages}/**/*planta*/**'
---

# Planta

- **The homepage says once a day how many tasks the Planta app has for the user's plants**, due today and overdue, as a notification. It only reads from Planta: nothing here completes or changes a task there. Every kind of task counts, not only watering, so that the total is the same as in Planta. The numbers are from the first check of the day and do not go down, which the owner chose to keep it simple.
- `PlantaService.count` runs in the hourly check, before the notifications, and asks Planta only until it has the day's counts. It saves those and nothing else about the plants. Planta being down is only logged, so that the check still succeeds and no alert is sent.
- Only `planta-api.ts` may talk to Planta. Its requests and answers hold codes, tokens and the names of plants, so none of its errors may be passed on or logged: `PlantaError` has only our own words.
- The refresh token is replaced each time it is used, so it cannot be a setting. It is in the database without encryption, which the owner accepted, because it only gives access to plants. Never log, trace, record or return it. The access token is never saved.
- Planta's dates are whole days, written as midnight UTC. Use the day as it is written, and never move it to another time zone.
- It is connected on the web app's Devices page, with the other connected apps. The Android app has no form for it, because it is hardly ever needed.
- Once Planta refuses the connection, nothing is asked of it until the user connects again, and one notification says so.
- Claude has no access to any of this.
