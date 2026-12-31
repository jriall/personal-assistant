// Finds ropes that go through a sail of a ship modelled in illustrations/models.
// It loads three.js from the internet, so it is not one of the checks in CI.
//
// Run in apps/web: node scripts/check-ship-ropes.ts hms-surprise
import { readFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const name = process.argv[2];
if (!name) throw new Error('Give the name of a ship, such as hms-surprise.');

const models = new URL('../../../illustrations/models/', import.meta.url);
const origin = 'http://ships.localhost';
const page = `<!DOCTYPE html>
${/<script type="importmap">.*?<\/script>/s.exec(await readFile(new URL('index.html', models), 'utf8'))?.[0]}
<script type="module">
import * as T from 'three';
import { V } from './kit.js';
import { build } from './${name}.js';
const { ropes, sails, update } = build({ uThrough: { value: new T.Color() } });
const ray = new T.Ray(), hit = new T.Vector3(), found = new Map();
for (const time of [0, 2.1, 4.7]) {
  update(time);
  sails.forEach(({ g, a, b }, sail) => {
    const { position } = g.attributes, corners = g.index.array;
    const points = Array.from({ length: position.count }, (_, i) => new T.Vector3().fromBufferAttribute(position, i));
    g.computeBoundingBox();
    ropes.forEach(([from, to], rope) => {
      const start = V(from), way = V(to).sub(start), length = way.length();
      ray.set(start, way.normalize());
      if (!new T.Box3().setFromPoints([start, V(to)]).intersectsBox(g.boundingBox)) return;
      for (let i = 0; i < corners.length; i += 3) {
        if (!ray.intersectTriangle(points[corners[i]], points[corners[i + 1]], points[corners[i + 2]], false, hit)) continue;
        // Ropes may be tied to the edge of a sail.
        const along = hit.distanceTo(start);
        if (along < 0.3 || along > length - 0.3) continue;
        const show = (p) => p.map((n) => n.toFixed(1)).join(', ');
        const across = (corners[i] % (a + 1)) / a, down = Math.floor(corners[i] / (a + 1)) / b;
        found.set(rope + ' ' + sail, \`The rope from (\${show(from)}) to (\${show(to)}) goes through sail \${sail}, \${Math.round(across * 100)}% across and \${Math.round(down * 100)}% down.\`);
        break;
      }
    });
  });
}
window.checked = { ropes: ropes.length, sails: sails.length, found: [...found.values()] };
</script>`;

const browser = await chromium.launch();
const tab = await browser.newPage();
tab.on('pageerror', (error) => {
  console.error(error.message);
  process.exit(1);
});
await tab.route(`${origin}/**`, async (route) => {
  const file = new URL(route.request().url()).pathname.slice(1);
  await (file === ''
    ? route.fulfill({ contentType: 'text/html', body: page })
    : route.fulfill({
        contentType: 'text/javascript',
        body: await readFile(new URL(file, models)),
      }));
});
await tab.goto(origin);
const checked = await tab.waitForFunction(
  () =>
    (
      window as unknown as {
        checked?: { ropes: number; sails: number; found: string[] };
      }
    ).checked,
);
const result = await checked.jsonValue();
await browser.close();
if (!result) throw new Error('The ship could not be checked.');
for (const line of result.found) console.log(line);
console.log(
  `${name}: ${result.found.length} crossings between ${result.ropes} parts of ropes and ${result.sails} sails and flags`,
);
process.exitCode = result.found.length > 0 ? 1 : 0;
