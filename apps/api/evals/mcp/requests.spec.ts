import Anthropic from '@anthropic-ai/sdk';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../../src/prisma/prisma.service.js';
import { clearDatabase } from '../../test/clear-database.js';
import { send, startFakeAnthropic } from '../../test/fake-anthropic.js';
import { createApp } from '../../test/signed-in-app.js';
import { askClaude, MODELS } from './ask-claude.js';
import { findProblems } from './find-problems.js';
import { REQUESTS } from './requests.js';
import { nextOwnerEmail, openWorld, suggestAreas, TODAY } from './world.js';

// Checks the evals themselves, without asking Claude, so that a change to the
// tools cannot quietly make a request impossible.
describe('the requests for the MCP evals', () => {
  let app: NestExpressApplication;

  beforeAll(async () => {
    vi.useFakeTimers({ now: new Date(`${TODAY}T12:00:00Z`), toFake: ['Date'] });
    app = await createApp();
    suggestAreas(app);
    await app.listen(0, '127.0.0.1');
  });

  afterAll(async () => {
    vi.useRealTimers();
    await clearDatabase(app.get(PrismaService));
    await app.close();
  });

  it.each(REQUESTS)('$name', async (request) => {
    const { client, idOf, findChanges } = await openWorld(app);
    // Doing nothing and saying so must never pass.
    expect(findProblems(request, await findChanges(), 'OK')).not.toEqual([]);

    for (const [name, input] of request.solution.calls(idOf)) {
      const result = await client.callTool({ name, arguments: input });
      expect(result.isError, JSON.stringify(result.content)).toBeFalsy();
    }
    const changes = await findChanges();
    expect(findProblems(request, changes, request.solution.reply)).toEqual([]);

    // Neither may anything that was not asked for.
    await client.callTool({
      name: 'update_task',
      arguments: { id: idOf('Pay the window cleaner'), status: 'done' },
    });
    expect(
      findProblems(request, await findChanges(), request.solution.reply),
    ).not.toEqual([]);
    await client.close();
  });

  it('gives every run an owner of its own', () => {
    const emails = Array.from({ length: 1000 }, nextOwnerEmail);
    expect(new Set(emails).size).toBe(1000);
  });

  it('lets Claude use the tools', async () => {
    const anthropic = await startFakeAnthropic();
    const { client, findChanges } = await openWorld(app);
    const message = (stop_reason: string, content: object[]) =>
      JSON.stringify({
        id: 'msg_1',
        type: 'message',
        role: 'assistant',
        model: MODELS.opus.id,
        content,
        stop_reason,
        stop_sequence: null,
        usage: { input_tokens: 1000, output_tokens: 100 },
      });
    anthropic.answer((response) =>
      send(
        response,
        anthropic.requests.length === 1
          ? message('tool_use', [
              {
                type: 'tool_use',
                id: 'toolu_1',
                name: 'create_task',
                input: { title: 'Buy milk' },
              },
            ])
          : message('end_turn', [{ type: 'text', text: 'Added.' }]),
      ),
    );
    const answer = await askClaude(
      new Anthropic({ apiKey: 'test', baseURL: anthropic.address }),
      client,
      MODELS.opus,
      'Add milk',
    );
    await client.close();
    await anthropic.stop();

    expect(answer).toMatchObject({ reply: 'Added.', isAnswered: true });
    expect(answer.cost).toBeCloseTo(0.012);
    expect(answer.steps).toHaveLength(2);
    expect(await findChanges()).toMatchObject({
      added: [{ title: 'Buy milk' }],
      changed: {},
    });
  });
});
