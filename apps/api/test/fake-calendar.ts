import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';

type Reply = { status: number; body: string };

/**
 * A local Google Calendar, with the service that gives out tokens, so tests
 * exercise real requests. It returns its events as they are, two at a time, so
 * a test must give it what Google would.
 */
export async function startFakeCalendar() {
  const events: object[] = [];
  /** The events of a second calendar, whose ID starts with "second". */
  const secondEvents: object[] = [];
  const requests: { url: URL; headers: IncomingMessage['headers'] }[] = [];
  /** Can answer instead, or close the connection without an answer. */
  let before: (path: string) => Reply | 'hang up' | undefined = () => undefined;

  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '', 'http://localhost');
    requests.push({ url, headers: request.headers });
    const send = ({ status, body }: Reply) =>
      response
        .writeHead(status, { 'content-type': 'application/json' })
        .end(body);
    const instead = before(url.pathname);
    if (instead === 'hang up') return request.socket.destroy();
    if (instead) return send(instead);
    if (url.pathname === '/token') {
      return send({ status: 200, body: '{"access_token":"private-token"}' });
    }
    const isSecond = url.pathname.startsWith('/calendars/second');
    const listed = isSecond ? secondEvents : events;
    const start = Number(url.searchParams.get('pageToken') ?? 0);
    const end = start + 2;
    send({
      status: 200,
      body: JSON.stringify({
        items: listed.slice(start, end),
        nextPageToken: end < listed.length ? String(end) : undefined,
      }),
    });
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  const address = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  return {
    addresses: { calendars: `${address}/calendars`, token: `${address}/token` },
    events,
    secondEvents,
    requests,
    /** Until the next reset, runs this before answering each request. */
    before(run: typeof before) {
      before = run;
    },
    reset() {
      events.length = 0;
      secondEvents.length = 0;
      requests.length = 0;
      before = () => undefined;
    },
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      return stopped;
    },
  };
}
