import type { NextConfig } from 'next';

export default {
  // CLAUDE.md holds this repo's instructions, so do not generate AGENTS.md. Both
  // settings write to it.
  agentRules: false,
  experimental: { agentUpgrade: false },
  transpilePackages: ['@personal-assistant/api-client'],
} satisfies NextConfig;
