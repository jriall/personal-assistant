import type { NextConfig } from 'next';

export default {
  // CLAUDE.md holds this repo's instructions, so do not generate AGENTS.md.
  agentRules: false,
  transpilePackages: ['@personal-assistant/api-client'],
} satisfies NextConfig;
