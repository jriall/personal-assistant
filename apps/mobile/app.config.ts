import type { ExpoConfig } from 'expo/config';

// The development app uses the local API and the everyday app the live one. They
// have separate IDs, so both can be installed. Only EAS builds the everyday app.
const isEveryday = process.env.APP_VARIANT === 'everyday';
// Without it the app would build, but nobody could sign in. Only checked where
// EAS builds, because other EAS commands read this file without the variables.
if (
  isEveryday &&
  process.env.EAS_BUILD === 'true' &&
  !process.env.EXPO_PUBLIC_GOOGLE_CLIENT_ID
) {
  throw new Error('EXPO_PUBLIC_GOOGLE_CLIENT_ID is not set in EAS');
}

// Reporting errors is optional, but needs all of these. Without the last three,
// reports would not show where in the code an error happened.
const sentrySettings = [
  'EXPO_PUBLIC_SENTRY_DSN',
  'SENTRY_ORG',
  'SENTRY_PROJECT',
  'SENTRY_AUTH_TOKEN',
];
const missing = sentrySettings.filter((name) => !process.env[name]);
const usesSentry = isEveryday && missing.length === 0;
if (
  isEveryday &&
  process.env.EAS_BUILD === 'true' &&
  missing.length > 0 &&
  missing.length < sentrySettings.length
) {
  throw new Error(
    `Not set in EAS, but needed by Sentry: ${missing.join(', ')}`,
  );
}

// The path of Firebase's settings file, which `build.sh` sets. Push notifications
// are hidden without it, and the development app never has any.
const googleServicesFile = isEveryday
  ? process.env.GOOGLE_SERVICES_JSON
  : undefined;

// Identifies the project to EAS. Not a secret.
const projectId = 'a78e52c1-c2fa-48ab-89bd-29abc30f3d46';

const variant = isEveryday
  ? {
      name: 'Personal assistant',
      id: 'com.jriall.personalassistant',
      scheme: 'personal-assistant',
      icon: 'icon',
      background: '#1c1b1a',
    }
  : {
      name: 'Assistant Dev',
      id: 'com.jriall.personalassistant.dev',
      scheme: 'personal-assistant-dev',
      icon: 'icon-dev',
      background: '#c8963e',
    };

export default {
  name: variant.name,
  slug: 'personal-assistant',
  version: '0.1.0',
  scheme: variant.scheme,
  platforms: ['android'],
  orientation: 'portrait',
  // New code, without installing the app again. The development app loads its
  // code from the computer instead.
  updates: isEveryday
    ? { url: `https://u.expo.dev/${projectId}` }
    : { enabled: false },
  // A hash of everything native. The phone only takes an update that was made
  // from the same native code as the app that is installed.
  runtimeVersion: { policy: 'fingerprint' },
  userInterfaceStyle: 'dark',
  backgroundColor: '#1c1b1a',
  icon: `./assets/${variant.icon}.png`,
  android: {
    package: variant.id,
    googleServicesFile,
    blockedPermissions: [
      // expo-haptics adds it, but only needs it for methods that are not used.
      'android.permission.VIBRATE',
      // expo-location adds the exact location, but the weather only needs an
      // approximate one, and only while the app is open.
      'android.permission.ACCESS_FINE_LOCATION',
      'android.permission.ACCESS_BACKGROUND_LOCATION',
      // expo-notifications adds it for notifications that the phone schedules
      // itself, but the API sends all of ours.
      'android.permission.RECEIVE_BOOT_COMPLETED',
    ],
    adaptiveIcon: {
      backgroundColor: variant.background,
      foregroundImage: `./assets/${variant.icon}-foreground.png`,
      monochromeImage: `./assets/${variant.icon}-foreground.png`,
    },
  },
  plugins: [
    'expo-router',
    // Also stops Android backing up saved tokens, which only this phone can read,
    // and new tasks that are waiting to be sent.
    'expo-secure-store',
    // White, because Android only uses its shape.
    [
      'expo-notifications',
      { icon: './assets/icon-notification.png', color: '#c8963e' },
    ],
    // For the camera. It would otherwise also ask to use the microphone.
    ['expo-image-picker', { microphonePermission: false }],
    [
      'expo-splash-screen',
      {
        backgroundColor: '#1c1b1a',
        image: './assets/icon-foreground.png',
        imageWidth: 200,
      },
    ],
    // Sends each build's source maps to Sentry, which fails without a token.
    ...(usesSentry
      ? [
          [
            '@sentry/react-native/expo',
            {
              organization: process.env.SENTRY_ORG,
              project: process.env.SENTRY_PROJECT,
            },
          ] satisfies [string, object],
        ]
      : []),
  ],
  experiments: { reactCompiler: true },
  extra: {
    eas: { projectId },
    hasPush: !!googleServicesFile,
  },
} satisfies ExpoConfig;
