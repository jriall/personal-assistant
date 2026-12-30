import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { buffer } from 'node:stream/consumers';
import { CRC32C } from '@google-cloud/storage';

type StoredFile = {
  content: Buffer;
  contentType: string;
  contentDisposition?: string;
  labels: Record<string, string>;
};
type Action = 'save' | 'remove' | 'read';

/**
 * A local Cloud Storage, so tests exercise the real protocol. The web app's
 * browser tests run it too, so it must not use anything else from the API.
 */
export async function startFakeStorage({ port = 0, host = '127.0.0.1' } = {}) {
  const files = new Map<string, StoredFile>();
  /**
   * Runs before each request is handled. Returning false fails it, and
   * 'lose reply' handles it but closes the connection without an answer.
   */
  let before: (action: Action, name: string) => unknown = () => true;

  const server = createServer(async (request, response) => {
    const url = new URL(request.url ?? '', 'http://localhost');
    const body = await buffer(request);
    const send = (status: number, content: object) =>
      response
        .writeHead(status, { 'content-type': 'application/json' })
        .end(JSON.stringify(content));
    let isReplyLost = false;
    const isAllowed = async (action: Action, name: string) => {
      const result = await before(action, name);
      isReplyLost = result === 'lose reply';
      if (result !== false) return true;
      send(503, { error: { code: 503, message: 'Unavailable' } });
      return false;
    };

    if (request.method === 'POST') {
      const upload = parseUpload(request.headers['content-type'], body);
      const name = url.searchParams.get('name') ?? '';
      if (!(await isAllowed('save', name))) return;
      const isNew = url.searchParams.get('ifGenerationMatch') === '0';
      if (!isNew || files.has(name)) return send(412, {});
      files.set(name, upload);
      if (isReplyLost) return request.socket.destroy();
      // The library checks that what arrived is what it sent.
      const checksum = new CRC32C();
      checksum.update(upload.content);
      return send(200, { name, crc32c: checksum.toString() });
    }
    if (request.method === 'DELETE') {
      const name = decodeURIComponent(url.pathname.split('/o/')[1] ?? '');
      if (!(await isAllowed('remove', name))) return;
      const existed = files.delete(name);
      return existed ? response.writeHead(204).end() : send(404, {});
    }
    if (url.pathname === '/') return send(200, {}); // shows that it is ready
    // A signed link.
    const name = url.pathname.split('/').slice(2).join('/');
    if (!(await isAllowed('read', name))) return;
    const file = files.get(name);
    if (!file || !url.searchParams.get('X-Goog-Signature')) {
      return send(file ? 403 : 404, {});
    }
    response
      .writeHead(200, {
        'content-type': file.contentType,
        ...(file.contentDisposition && {
          'content-disposition': file.contentDisposition,
        }),
      })
      .end(file.content);
  });
  await new Promise<void>((resolve) =>
    server.listen(port, host, () => resolve()),
  );

  return {
    address: `http://localhost:${(server.address() as AddressInfo).port}`,
    files,
    /** Until the next reset, runs this before handling each request. */
    before(run: typeof before) {
      before = run;
    },
    reset() {
      files.clear();
      before = () => true;
    },
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections(); // the library keeps some open
      return stopped;
    },
  };
}

/** Reads a request with two parts: details as JSON, then the file itself. */
function parseUpload(contentType = '', body: Buffer) {
  const boundary = /boundary="?([^";]+)/.exec(contentType)?.[1] ?? '';
  const text = body.toString('latin1');
  const [, details = '', file = ''] = text.split(`--${boundary}`);
  const contentOf = (part: string) =>
    part.slice(part.indexOf('\r\n\r\n') + 4, part.lastIndexOf('\r\n'));
  const {
    metadata,
    contentType: type,
    contentDisposition,
  } = JSON.parse(
    // Names can have accents.
    Buffer.from(contentOf(details), 'latin1').toString(),
  ) as {
    metadata: Record<string, string>;
    contentType: string;
    contentDisposition?: string;
  };
  return {
    labels: metadata,
    contentType: type,
    contentDisposition,
    content: Buffer.from(contentOf(file), 'latin1'),
  };
}
