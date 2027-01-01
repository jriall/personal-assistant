// Expo can only load this file as CommonJS.
/* eslint-disable @typescript-eslint/no-require-imports */
const { existsSync } = require('node:fs');
const { join } = require('node:path');
const features = require('./package.json')['enriched-markdown'];

const patches = '../../patches';

// What else counts as native code, beside what Expo finds by itself. It only
// looks at the version of each package, so it would miss these, and an update
// could reach an app without the native code that it needs.
/** @type {import('expo/fingerprint').Config} */
module.exports = {
  extraSources: [
    // There is no folder while nothing is patched.
    ...(existsSync(join(__dirname, patches))
      ? [{ type: 'dir', filePath: patches, reasons: ['patches'] }]
      : []),
    {
      type: 'contents',
      id: 'enriched-markdown',
      contents: JSON.stringify(features ?? null),
      reasons: ['features compiled into the editor'],
    },
  ],
};
