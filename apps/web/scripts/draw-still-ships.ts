// Draws the web app's ships as still images for the Android app, which cannot
// animate the layers of their SVGs. Run it again after changing a drawing.
// Ships that have a model get theirs from record-ship.ts instead.
//
// Run in apps/web: node scripts/draw-still-ships.ts [ship...]
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

const WIDTH = 1080;

type Layer = {
  id: string;
  motion: string;
  style: Record<string, string | number>;
  shade?: string;
};
type Ship = { width: number; height: number; layers: Layer[] };

const components = new URL('../src/components/', import.meta.url);
const stills = new URL('../../mobile/assets/ships/', import.meta.url);

const css = await readFile(new URL('ship.module.css', components), 'utf8');
const files = await readdir(new URL('ships/', components));
const names = files
  .filter((file) => file.endsWith('.json'))
  .map((file) => file.replace('.json', ''))
  // Only ships recorded from a model have a still here.
  .filter((name) => !files.includes(`${name}.webp`));
const chosen = process.argv.slice(2);
const other = chosen.find((name) => !names.includes(name));
if (other) throw new Error(`${other} has no drawing in use.`);

await mkdir(stills, { recursive: true });
const browser = await chromium.launch();
for (const name of chosen.length > 0 ? chosen : names) {
  const read = (type: string) =>
    readFile(new URL(`ships/${name}.${type}`, components));
  // Our own scripts wrote it.
  const ship = JSON.parse((await read('json')).toString()) as Ship;
  const svg = `data:image/svg+xml;base64,${(await read('svg')).toString('base64')}`;
  const html = ship.layers
    .map(({ id, motion, style, shade }) => {
      const position = Object.entries(style)
        .map(([property, value]) => {
          const dashed = property.replace(/[A-Z]/g, '-$&').toLowerCase();
          return `${dashed}: ${value}`;
        })
        .join('; ');
      const shadow = shade ? `<img class="shade" src="${svg}#${shade}">` : '';
      return `<div class="layer ${motion}" style="${position}"><img src="${svg}#${id}">${shadow}</div>`;
    })
    .join('');

  const page = await browser.newPage({
    viewport: {
      width: WIDTH,
      height: Math.round((WIDTH * ship.height) / ship.width),
    },
    reducedMotion: 'reduce',
  });
  await page.setContent(`<style>body { margin: 0 } ${css}</style>${html}`);
  await page.waitForLoadState('networkidle');
  const png = await page.screenshot({ omitBackground: true });

  // Playwright cannot save WebP, but the browser can.
  const webp = await page.evaluate(
    async (source) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = new OffscreenCanvas(image.width, image.height);
      canvas.getContext('2d')?.drawImage(image, 0, 0);
      const blob = await canvas.convertToBlob({
        type: 'image/webp',
        quality: 0.9,
      });
      return [...new Uint8Array(await blob.arrayBuffer())];
    },
    `data:image/png;base64,${png.toString('base64')}`,
  );
  await writeFile(new URL(`${name}.webp`, stills), new Uint8Array(webp));
  await page.close();
  console.log(name);
}
await browser.close();
