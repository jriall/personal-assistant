import { join } from 'node:path';
import type { NextConfig } from 'next';

export default {
  // CLAUDE.md holds this repo's instructions, so do not generate AGENTS.md. Both
  // settings write to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  // A self-contained server for the production image, including the workspace
  // packages and dependencies stored outside this directory.
  output: 'standalone',
  outputFileTracingRoot: join(import.meta.dirname, '../..'),
  transpilePackages: [
    '@personal-assistant/api-client',
    '@personal-assistant/shared',
  ],
} satisfies NextConfig;
