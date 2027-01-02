import { createServer, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';

export const CODE = 'ABC123';

export const next = (date: string) => ({
  next: { date: `${date}T00:00:00.000000000Z` },
  completed: null,
});

/** An invented plant. Only what the API reads is like Planta's own answers. */
export const plant = (actions: object) => ({
  id: 'plant',
  names: { localizedName: 'Zanzibar fern', scientific: 'Filix' },
  actions: { misting: { next: null, completed: null }, ...actions },
});

interface Received {
  method: string;
  path: string;
  cursor: string | null;
}

/**
 * A local Planta, so that tests never use the real one. Each refresh token works
 * once. Planta itself still accepted an old one in January 2027, but does not
 * promise to.
 */
export async function startFakePlanta() {
  const requests: Received[] = [];
  let pages: object[][];
  let refreshToken: string | null;
  let tokens: number;
  /** Answers instead of Planta for some paths, until the next reset. */
  let answers: Map<string, (response: ServerResponse) => unknown>;

  const reset = () => {
    requests.length = 0;
    pages = [[]];
    refreshToken = null;
    tokens = 0;
    answers = new Map();
  };
  reset();

  const server = createServer((request, response) => {
    void (async () => {
      const chunks: Buffer[] = [];
      for await (const chunk of request) chunks.push(chunk as Buffer);
      const url = new URL(request.url ?? '', 'http://localhost');
      const path = url.pathname;
      const cursor = url.searchParams.get('cursor');
      requests.push({ method: request.method ?? '', path, cursor });
      const answer = answers.get(path);
      if (answer) return answer(response);

      const send = (status: number, body: object) =>
        response
          .writeHead(status, { 'content-type': 'application/json' })
          .end(JSON.stringify({ status, ...body }));
      const refuse = (status: number, errorType: string) =>
        send(status, { errorType, message: 'Zanzibar' });
      const sendTokens = () => {
        tokens += 1;
        refreshToken = `refresh-${tokens}`;
        const accessToken = `access-${tokens}`;
        return send(200, {
          data: {
            accessToken,
            refreshToken,
            tokenType: 'Bearer',
            expiresAt: '2100-01-01T00:00:00.000Z',
          },
        });
      };
      const body = JSON.parse(
        Buffer.concat(chunks).toString() || '{}',
      ) as Record<string, unknown>;

      if (path === '/v1/auth/authorize') {
        return body.code === CODE ? sendTokens() : refuse(401, 'unauthorized');
      }
      if (path === '/v1/auth/refreshToken') {
        return refreshToken && body.refreshToken === refreshToken
          ? sendTokens()
          : refuse(401, 'unauthorized');
      }
      if (request.headers.authorization !== `Bearer access-${tokens}`) {
        return refuse(401, 'unauthorized');
      }
      const page = Number(cursor ?? 0);
      return send(200, {
        data: pages[page] ?? [],
        pagination: {
          nextPage: page + 1 < pages.length ? `${page + 1}` : null,
        },
      });
    })();
  });
  await new Promise<void>((resolve) =>
    server.listen(0, '127.0.0.1', () => resolve()),
  );
  return {
    address: `http://localhost:${(server.address() as AddressInfo).port}`,
    requests,
    /** The plants on each page. */
    setPages(...newPages: object[][]) {
      pages = newPages;
    },
    /** The only refresh token that works. */
    get refreshToken() {
      return refreshToken;
    },
    answer(path: string, run: (response: ServerResponse) => unknown) {
      answers.set(path, run);
    },
    /** Goes back to normal answers, without forgetting who is connected. */
    recover: () => answers.clear(),
    /** As if the user had removed the connection on Planta's website. */
    disconnect() {
      refreshToken = null;
    },
    reset,
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      return stopped;
    },
  };
}
