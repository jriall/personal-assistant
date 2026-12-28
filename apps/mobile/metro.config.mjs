import { getSentryExpoConfig } from '@sentry/react-native/metro.js';
import { withUniwindConfig } from 'uniwind/metro';

// Uniwind must be the outermost wrapper.
// Sentry's version of Expo's settings gives each build an ID, which links an
// error to that build's source maps.
export default withUniwindConfig(getSentryExpoConfig(import.meta.dirname), {
  cssEntryFile: './src/global.css',
  dtsFile: './src/uniwind-types.d.ts',
});
