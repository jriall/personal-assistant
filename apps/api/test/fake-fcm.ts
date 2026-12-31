import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';

interface FakeRequest {
  url: URL;
  headers: IncomingHttpHeaders;
  message: {
    token: string;
    notification: { title: string };
    data: object;
    android: { ttl: string; priority: string; notification: object };
  };
}

type Reply = { status: number; errorCode?: string } | 'hang up';

/**
 * A local Firebase Cloud Messaging, with the service that gives out tokens, so
 * tests exercise real requests.
 */
export async function startFakeFcm() {
  const requests: FakeRequest[] = [];
  const tokenRequests: Omit<FakeRequest, 'message'>[] = [];
  /** How to answer a phone's address, instead of accepting the message. */
  const answers = new Map<string, Reply>();

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '', 'http://localhost');
    const { headers } = request;
    const send = (status: number, body: object) =>
      response
        .writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify(body));
    if (url.pathname === '/token') {
      tokenRequests.push({ url, headers });
      return send(200, { access_token: 'private-token' });
    }
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const { message } = JSON.parse(
      Buffer.concat(chunks).toString(),
    ) as FakeRequest;
    requests.push({ url, headers, message });
    const answer = answers.get(message.token);
    if (answer === 'hang up') return request.socket.destroy();
    if (!answer) return send(200, { name: 'projects/push/messages/1' });
    send(answer.status, {
      error: {
        code: answer.status,
        // Google can repeat the address here, so it must never be logged.
        message: `Not valid: ${message.token}`,
        status: 'SOME_STATUS',
        details: [
          { '@type': 'type.googleapis.com/google.rpc.BadRequest' },
          {
            '@type': 'type.googleapis.com/google.firebase.fcm.v1.FcmError',
            errorCode: answer.errorCode,
          },
        ],
      },
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );

  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    requests,
    tokenRequests,
    answers,
    reset() {
      requests.length = 0;
      tokenRequests.length = 0;
      answers.clear();
    },
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      return stopped;
    },
  };
}
