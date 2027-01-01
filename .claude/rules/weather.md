---
paths:
  - '{apps,packages}/**/*{weather,location}*'
  - '{apps,packages}/**/*{weather,location}*/**'
  - 'apps/mobile/app.config.ts'
---

# Weather and location

- **The weather is a line under the greeting on the homepage**, for where the device is. A Show weather button comes before the device asks for the location, and nothing is shown once that is refused. It loads by itself, so that nothing waits for it, and is reused for 30 minutes in memory only. It has no credit to Open-Meteo, which the owner chose to leave out because nobody else uses the app. Open-Meteo asks for a link beside the weather, so add one before anyone else can use it. `packages/shared/src/weather.ts` holds the words and which picture goes with them.
- **The Android app may only ask for the approximate location, while it is open.** `app.config.ts` blocks the exact and background permissions, because `expo-location` adds the exact one. After changing that library, check the permissions in the manifest that Gradle merges. Only `location.ts` may import it. That file also remembers a refusal, because Android's answer after one is the same as after "Only this time" has run out. The weather is kept out of the saved copy because `saved-lists.ts` lists what is saved.
- The user's location is only for the weather. It is never saved, logged, traced, recorded in events or sent to Sentry, so send it only in the body of `POST /weather`. The API rounds it to about 10 km, and the clients must do so first. `WeatherService` puts it in the address of its request to Open-Meteo, whose logs keep addresses for 90 days, so no error from that request may be passed on, logged or reported. Claude has no access to the weather or the location.
