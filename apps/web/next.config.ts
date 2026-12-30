import { join } from 'node:path';
import type { NextConfig } from 'next';

export default {
  // CLAUDE.md holds this repo's instructions, so do not generate AGENTS.md. Both
  // settings write to it.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
    // For attachments of 20 MB, and the form around them. Next.js cuts off
    // anything longer without an error.
    proxyClientMaxBodySize: '21mb',
  },
  poweredByHeader: false,
  // Uploaded to Sentry and then deleted. See scripts/upload-source-maps.sh.
  productionBrowserSourceMaps: Boolean(process.env.NEXT_PUBLIC_SENTRY_DSN),
  // The browser tests skip this, because `pnpm typecheck` already covers it.
  typescript: { ignoreBuildErrors: process.env.SKIP_TYPECHECK === 'true' },
  // The Content Security Policy is in proxy.ts, because it changes each time.
  headers: () => [
    {
      source: '/:path*',
      headers: [
        { key: 'X-Content-Type-Options', value: 'nosniff' },
        // Links in descriptions do not reveal where they were followed from.
        { key: 'Referrer-Policy', value: 'same-origin' },
        // For the weather. No other site may use the location through a page.
        { key: 'Permissions-Policy', value: 'geolocation=(self)' },
      ],
    },
  ],
  // A self-contained server for the production image, including the workspace
  // packages and dependencies stored outside this directory.
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  transpilePackages: [
    '@personal-assistant/api-client',
    '@personal-assistant/shared',
  ],
} satisfies NextConfig;
