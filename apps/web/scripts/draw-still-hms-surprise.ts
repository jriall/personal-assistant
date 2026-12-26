// Draws the web app's HMS Surprise as one still image for the Android app, which
// cannot animate the SVG's layers. Run it again after changing the drawing.
//
// Run in apps/web: node scripts/draw-still-hms-surprise.ts
import { readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';
import layers from '../src/components/hms-surprise.json' with { type: 'json' };

const WIDTH = 1080;
const HEIGHT = (WIDTH * 752) / 864;

const read = (name: string) =>
  readFile(new URL(`../src/components/${name}`, import.meta.url));

const svg = `data:image/svg+xml;base64,${(await read('hms-surprise.svg')).toString('base64')}`;
const css = (await read('hms-surprise.module.css')).toString();

const html = layers
  .map(({ id, motion, style, shade }) => {
    const position = Object.entries(style)
      .map(([name, value]) => `${name}: ${value}`)
      .join('; ');
    const shadow = shade ? `<img class="shade" src="${svg}#${shade}">` : '';
    return `<div class="layer ${motion}" style="${position}"><img src="${svg}#${id}">${shadow}</div>`;
  })
  .join('');

const browser = await chromium.launch();
const page = await browser.newPage({
  viewport: { width: WIDTH, height: HEIGHT },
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
await writeFile(
  new URL('../../mobile/assets/hms-surprise.webp', import.meta.url),
  new Uint8Array(webp),
);
await browser.close();
if (process.argv[2]) await writeFile(process.argv[2], png);
