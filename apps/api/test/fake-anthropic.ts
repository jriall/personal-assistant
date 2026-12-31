import {
  createServer,
  type IncomingHttpHeaders,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';

export interface FakeRequest {
  path: string;
  headers: IncomingHttpHeaders;
  body: {
    model: string;
    system: string;
    messages: { role: string; content: string }[];
  } & Record<string, unknown>;
}

/** An answer from Claude, which thinks before it writes the text. */
export const reply = (text: string, stopReason = 'end_turn') =>
  JSON.stringify({
    id: 'msg_1',
    type: 'message',
    role: 'assistant',
    model: 'claude-haiku-5-5',
    content: [
      { type: 'thinking', thinking: '', signature: 'signature' },
      { type: 'text', text },
    ],
    stop_reason: stopReason,
    stop_sequence: null,
    usage: { input_tokens: 900, output_tokens: 120 },
  });

export const BRIEFING = 'Return the library books today, before 12:00.';

export const send = (response: ServerResponse, body: string, status = 200) =>
  response.writeHead(status, { 'content-type': 'application/json' }).end(body);

const sendBriefing = (response: ServerResponse) =>
  send(response, reply(BRIEFING));

/** A local Anthropic, so that tests never use the real one. */
export async function startFakeAnthropic() {
  const requests: FakeRequest[] = [];
  let answer: (response: ServerResponse) => unknown = sendBriefing;
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    requests.push({
      path: request.url ?? '',
      headers: request.headers,
      body: JSON.parse(body) as FakeRequest['body'],
    });
    answer(response);
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    /** Until the next reset, answers every request like this. */
    answer(run: typeof answer) {
      answer = run;
    },
    reset() {
      requests.length = 0;
      answer = sendBriefing;
    },
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      return stopped;
    },
  };
}
