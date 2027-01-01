# Android app

`apps/mobile` is built with [Expo](https://docs.expo.dev). There are two versions, which can be installed side by side:

| Version            | Uses          | EAS profile   |
| ------------------ | ------------- | ------------- |
| Assistant Dev      | The local API | `development` |
| Personal assistant | The live API  | `everyday`    |

They are built on your computer. EAS, Expo's service, keeps the signing keys, the settings and the version number, and gives each finished app a link to install it from.

## Setting up the build tools

This is for Linux, or WSL on Windows. It needs about 5 GB, but not Android Studio.

1. Run `pnpm exec eas login` in `apps/mobile`. EAS's command-line tool is installed with the other packages, so run any `eas` command here with `pnpm exec` in front, unless you have also installed it globally.
2. Unpack [JDK 17](https://adoptium.net/temurin/releases/?version=17) into `~/.local/share/jdk-17`, or set `JAVA_HOME` to another copy.
3. Unpack Android's [command-line tools](https://developer.android.com/studio#command-line-tools-only) into `~/Android/Sdk/cmdline-tools/latest`, or set `ANDROID_HOME` to another SDK.
4. Install the versions that React Native uses, which are in its `gradle/libs.versions.toml`. This accepts Google's licences:

   ```sh
   export JAVA_HOME=~/.local/share/jdk-17
   ~/Android/Sdk/cmdline-tools/latest/bin/sdkmanager "platform-tools" "platforms;android-37.0" "build-tools;37.0.0" "ndk;27.1.12297006"
   ```

## Installing the development app

```sh
pnpm build:android
```

This builds what is committed on the current branch, then uploads it. Open the link it prints on the phone to install the app. Without a browser on the phone, copy `apps/mobile/builds/development.apk` across by USB or Google Drive. Build again only after changing `app.config.ts`, the icons or a package with native code: everything else is loaded from the computer.

The app is only built for phones' processors. For an emulator on a PC, run `ANDROID_ARCHITECTURES=x86_64 pnpm build:android`.

## Google sign-in on Android

The app needs the web client from [Google sign-in](development.md#google-sign-in), and an Android client in the same Google Cloud project. No code uses the Android client's ID, but Google refuses to sign in without it.

1. After the first build, run `eas credentials --platform android` in `apps/mobile`, choose `development` and copy the SHA-1 fingerprint.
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

4. Add Firebase's settings for push notifications, once [Firebase](deployment.md#firebase) has been set up. In the [Firebase console](https://console.firebase.google.com), open the project's settings, choose the Android app under **Your apps**, and download `google-services.json` to `apps/mobile`. Git ignores it. It is not a secret, but it names the project, so keep it out of this repository. The release script stops without it, because EAS does not give files that it holds to builds on your own computer.

Then release it as below, and install it in the same way as the development app.

## Releasing the everyday app

There are two ways to release it:

| How                            | When                                                                        | On the phone                 |
| ------------------------------ | --------------------------------------------------------------------------- | ---------------------------- |
| An update, sent after merging  | Most changes: screens, wording, styles, images and other code in TypeScript | Loads by itself              |
| `pnpm release:android` by hand | Changes to native code or settings, such as Expo, permissions or the icon   | Install the new app yourself |

### Updates after merging

The `update-android` job in `.github/workflows/ci.yml` runs after the API and web app are released, so the app never arrives before the API that it needs. It compares the commit with the last update that was sent, and sends another if anything that the app is made from has changed. A commit whose update failed is therefore sent with the next one. To try again sooner, run the job again.

If the app needs a new build, the job sends nothing. Another job then opens an issue, which GitHub sends by email, and closes it after the next update. Until the app is built, no update reaches the phone.

Set this up once, **before** the variable in the last step exists, because that turns it on:

1. In the repository's settings on GitHub, under **Environments**, create `android`. Under **Deployment branches and tags**, choose **Selected branches and tags** and add only `master`. Without this, any branch could read the secrets.
2. On Expo, under [Access tokens](https://expo.dev/settings/access-tokens), add a robot user to the account that owns the project, with the role **Developer**, and create a token for it. Never use a token of your own account, which could do everything that you can.
3. Save both secrets in that environment. The first command asks for the token, so that it is not saved in the terminal's history:

   ```sh
   gh secret set EXPO_TOKEN --env android
   base64 -w0 apps/mobile/google-services.json | gh secret set GOOGLE_SERVICES_BASE64 --env android
   ```

4. Add `smoke test (android)` to the required checks in the "Protect master" ruleset, so that an app that does not open cannot be merged and sent.
5. Record the native code of the app that is installed. `pnpm release:android` does this after each build, so it is only needed for one built earlier:

   ```sh
   gh api repos/{owner}/{repo}/actions/variables -f name=ANDROID_FINGERPRINT \
     -f value="$(unzip -p apps/mobile/builds/everyday.apk assets/fingerprint)"
   ```

To stop updates, delete the variable `ANDROID_FINGERPRINT`. If the token may have leaked, delete it on Expo first, then check the list of updates there for any that did not come from a merge.

### Sending an update by hand

This is only needed when GitHub Actions cannot do it:

```sh
git switch master && git pull
pnpm update:android
```

`update.sh` bundles the code and sends it to [Expo Update](https://docs.expo.dev/eas-update/introduction/), which is free for up to 1,000 phones a month. There is nothing to do on the phone. The app looks for an update when it starts and when you return to it, at most every 5 minutes, and downloads it in the background. It changes to the update the next time that it starts, or that you return to it after at least a minute away. This reloads the app, which then shows the homepage.

It waits for a later return if anything could be lost: if a page or form is open above the tabs, text has not been saved, or something is being saved or uploaded.

To get an update straight away, close the app fully by swiping it away from the recent apps, open it with a connection, wait a few seconds, then do the same again.

The first start of an update can be without a connection, because it shows the lists that the version before saved. It needs one only when what the lists hold has changed, because those copies are then discarded. Tasks that are waiting to be sent are always kept.

An update only reaches an app with the same native code. Expo compares a hash of it, the fingerprint, which `fingerprint.config.js` adds to. By hand, the script compares it with `apps/mobile/builds/everyday.apk`, the last app built on this computer, so do not delete the file. GitHub Actions compares it with the variable `ANDROID_FINGERPRINT`, which each build sets. Install each build soon, because updates are then only sent to that one. Changing the scripts in `apps/mobile/package.json` also changes the hash, although it need not.

To take back an update, revert the change and merge that, which sends another. If an update crashes as it first starts, the app goes back to the version before.

Anyone who can sign in to the Expo account, or has the robot user's token, can send code to the phone, so keep two-factor authentication on. Expo signs updates only on its paid plans.

### Building the app

```sh
git switch master && git pull
pnpm install
pnpm release:android
```

It builds and uploads the app in the same way as the development app. It stops if there are uncommitted changes or this is not the latest `master`, so that the app only holds what has been merged.

When it finishes, open its link on the phone and install the APK over the old one, which keeps the app signed in.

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

The screen stays on while the development app is open, because Expo keeps it on. To see whether it turns off as it would in the everyday app, add `--no-dev --minify` to the command, then close the app fully and open it again.

On Windows with WSL, set `networkingMode=mirrored` under `[wsl2]` in `.wslconfig`, and allow ports 8081 and 3001 through the Hyper-V firewall on private networks.

## Updating Expo

Expo decides the versions of React and the React Native packages. Dependabot leaves them alone, except for security updates. To update them, then the web app's React:

```sh
pnpm --filter @personal-assistant/mobile exec expo install --fix
pnpm --filter @personal-assistant/web update react react-dom
```

Expo does not manage `react-native-enriched-markdown`, `react-native-nitro-google-signin` and `react-native-nitro-modules`. Check that they support the new React Native version and update them by hand.
