# Android app

`apps/mobile` is built with [Expo](https://docs.expo.dev). There are two versions, which can be installed side by side:

| Version            | Uses          | EAS profile   |
| ------------------ | ------------- | ------------- |
| Assistant Dev      | The local API | `development` |
| Personal Assistant | The live API  | `everyday`    |

EAS builds them in the cloud, so Android Studio is not needed. EAS needs the pnpm version in `eas.json`, so keep it the same as `packageManager` in `package.json`. Install its command-line tool with `npm install -g eas-cli`, then run `eas login`.

## Installing the development app

```sh
cd apps/mobile
eas build --platform android --profile development
```

EAS builds what is committed. When it finishes, open its link on the phone to install the app. Without a browser on the phone, download the APK on the computer and copy it across by USB or Google Drive. Build again only after changing `app.config.ts`, the icons or a package with native code: everything else is loaded from the computer.

## Google sign-in on Android

The app needs the web client from [Google sign-in](development.md#google-sign-in), and an Android client in the same Google Cloud project. No code uses the Android client's ID, but Google refuses to sign in without it.

1. After the first EAS build, run `eas credentials --platform android` in `apps/mobile`, choose `development` and copy the SHA-1 fingerprint.
2. Under **Clients** in Google Auth Platform, create a client of type **Android** with that fingerprint and the package name `com.jriall.personalassistant.dev`.
3. Run `cp apps/mobile/.env.example apps/mobile/.env`, and set the **web** client's ID in it.

If choosing an account only says that sign-in was cancelled, check the fingerprint, the package name and that the ID is the web client's.

## Installing the everyday app

Set this up once, in `apps/mobile`. The app needs its own signing key and Android client, but uses the same web client as the live API.

1. Run `eas credentials --platform android`, choose `everyday`, create a new keystore and copy its SHA-1 fingerprint. Losing this key means uninstalling the app before a newer version can be installed. EAS keeps it, and the same command can download a copy.
2. Under **Clients** in Google Auth Platform, create a client of type **Android** with that fingerprint and the package name `com.jriall.personalassistant`.
3. Give EAS the **web** client's ID, which is not a secret:

   ```sh
   eas env:set production --name EXPO_PUBLIC_GOOGLE_CLIENT_ID --value <web client ID> --visibility plaintext
   ```

Then release it as below, and install it in the same way as the development app.

## Releasing the everyday app

Merging does not release the Android app. Everything is inside the APK, so any change to the app needs a build, which is started by hand:

```sh
git switch master && git pull
pnpm install
pnpm release:android
```

It stops if there are uncommitted changes or this is not the latest `master`, because every build counts towards EAS's monthly limit. If the app needs something new from the API, wait until that has been released.

When the build finishes, open its link on the phone and install the APK over the old one, which keeps the app signed in.

## Error reports

The everyday app can send unexpected errors to [Sentry](https://sentry.io), whose free plan is enough. Without these settings it works as usual and sends nothing. The development app never sends any.

1. In Sentry, create a project for **React Native**. Skip its setup wizard.
2. Under **Organization Tokens** in the organisation's settings, create a token. It is a secret that can only upload releases and source maps.
3. In `apps/mobile`, give EAS all four settings. The command asks for the token, so that it is not saved in the terminal's history:

   ```sh
   eas env:set production --name EXPO_PUBLIC_SENTRY_DSN --value <DSN> --visibility plaintext
   eas env:set production --name SENTRY_ORG --value <organisation slug> --visibility plaintext
   eas env:set production --name SENTRY_PROJECT --value <project slug> --visibility plaintext
   eas env:set production --name SENTRY_AUTH_TOKEN --visibility sensitive
   ```

4. [Release the app](#releasing-the-everyday-app). The build stops if only some of the settings are there.

## Using it

Start the [API and database](development.md#running-the-app), then run:

```sh
pnpm --filter @personal-assistant/mobile start
```

Scan the QR code with the phone, which must be on the same Wi-Fi. The app finds the API on the same computer, on port 3001.

On Windows with WSL, set `networkingMode=mirrored` under `[wsl2]` in `.wslconfig`, and allow ports 8081 and 3001 through the Hyper-V firewall on private networks.

## Updating Expo

Expo decides the versions of React and the React Native packages. Dependabot leaves them alone, except for security updates. To update them, then the web app's React:

```sh
pnpm --filter @personal-assistant/mobile exec expo install --fix
pnpm --filter @personal-assistant/web update react react-dom
```

Expo does not manage `react-native-enriched-markdown`, `react-native-nitro-google-signin` and `react-native-nitro-modules`. Check that they support the new React Native version and update them by hand.
