import { it, vi } from 'vitest';

// Read when the app's modules load, so this must come before they do.
vi.stubEnv('MCP_ENABLED', '');
const { useSignedInApp } = await import('./signed-in-app.js');

const app = useSignedInApp();

it('has no MCP server unless it is turned on', () =>
  app.send('post', '/mcp', {}).expect(404));
