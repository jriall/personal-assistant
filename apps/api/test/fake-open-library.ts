import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import sharp from 'sharp';

/** Invented, like everything else here. In the form of Open Library's answers. */
export type FakeResult = {
  key: string;
  title: string;
  author_name?: string[];
  cover_i?: number;
  first_publish_year?: number;
  number_of_pages_median?: number;
  edition_count?: number;
};

export const LANTERNS: FakeResult = {
  key: '/works/OL1W',
  title: 'The Lantern Keepers',
  author_name: ['Mara Ellwood'],
  cover_i: 101,
  first_publish_year: 1987,
  number_of_pages_median: 312,
  edition_count: 9,
};
const RESULTS: FakeResult[] = [
  LANTERNS,
  {
    key: '/works/OL2W',
    title: 'The Lantern Keepers of Sandmouth',
    author_name: ['Tobias Renn', 'Ada Quill'],
    cover_i: 201,
    first_publish_year: 2011,
    edition_count: 2,
  },
  {
    key: '/works/OL3W',
    title: 'Lanterns at Low Tide',
    author_name: ['Ines Marlow'],
    first_publish_year: 1999,
    edition_count: 1,
  },
];
const EDITION_COVERS = [101, 102, 103, 104, 105, 106];

const wordsOf = (text: string) =>
  text.toLowerCase().match(/[\p{L}\d]+/gu) ?? [];

/** Finds what has every word, as Open Library roughly does. */
function search(results: FakeResult[], query: URLSearchParams) {
  const wanted = ['q', 'title', 'author'].flatMap((name) =>
    wordsOf(query.get(name) ?? ''),
  );
  return results
    .filter(({ title, author_name = [] }) => {
      const text = [title, ...author_name].join(' ').toLowerCase();
      return wanted.every((word) => text.includes(word));
    })
    .slice(0, Number(query.get('limit')));
}

/** A plain picture, in a colour that depends on its number. */
export const drawCover = (id: number, width = 330, height = 500) =>
  sharp({
    create: {
      width,
      height,
      channels: 3,
      background: `hsl(${(id * 47) % 360}, 45%, 40%)`,
    },
  })
    .jpeg()
    .toBuffer();

/**
 * A local Open Library and its covers, so that tests never use the real ones. The
 * web app's browser tests run it too, so it must not use anything else from the
 * API.
 */
export async function startFakeOpenLibrary({
  port = 0,
  host = '127.0.0.1',
} = {}) {
  /** The address of each request, without the server's own, and its headers. */
  const requests: { url: string; headers: IncomingMessage['headers'] }[] = [];
  const pictures = new Map<number, Buffer>();
  let results = RESULTS;
  let editionCovers: number[] = EDITION_COVERS;
  /** Runs before each answer. Returns true if it answered instead. */
  let before: (url: URL, response: ServerResponse) => unknown = () => false;

  const sendJson = (response: ServerResponse, content: object) =>
    response
      .writeHead(200, { 'content-type': 'application/json' })
      .end(JSON.stringify(content));

  const server = createServer(async (request, response) => {
    if (request.url === '/') return response.end(); // shows that it is ready
    const url = new URL(request.url ?? '', 'http://localhost');
    requests.push({ url: request.url ?? '', headers: request.headers });
    if ((await before(url, response)) === true) return;
    if (url.pathname === '/search.json') {
      return sendJson(response, { docs: search(results, url.searchParams) });
    }
    if (url.pathname.endsWith('/editions.json')) {
      // The second is a back cover, and some editions have none.
      const entries = editionCovers.map((id) => ({ covers: [id, 999] }));
      return sendJson(response, { entries: [{}, ...entries] });
    }
    const [, id] = /^\/b\/id\/(\d+)-[ML]\.jpg$/.exec(url.pathname) ?? [];
    if (!id) return response.writeHead(404).end();
    const picture = pictures.get(Number(id)) ?? (await drawCover(Number(id)));
    return response
      .writeHead(200, { 'content-type': 'image/jpeg' })
      .end(picture);
  });
  await new Promise<void>((resolve) =>
    server.listen(port, host, () => resolve()),
  );
  return {
    address: `http://localhost:${(server.address() as AddressInfo).port}`,
    requests,
    /** Uses these files instead of plain pictures. */
    pictures,
    /** Until the next reset, these are the only books. */
    setResults(books: FakeResult[]) {
      results = books;
    },
    setEditionCovers(ids: number[]) {
      editionCovers = ids;
    },
    /** Until the next reset, runs this before each answer. */
    before(run: typeof before) {
      before = run;
    },
    reset() {
      requests.length = 0;
      pictures.clear();
      results = RESULTS;
      editionCovers = EDITION_COVERS;
      before = () => false;
    },
    stop: () => {
      const stopped = new Promise((resolve) => server.close(resolve));
      server.closeAllConnections();
      return stopped;
    },
  };
}
