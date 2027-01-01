// Records a ship modelled in illustrations/models as the looping videos and
// still images that the web and Android apps show. It loads three.js from the
// internet.
//
// Run in apps/web: node scripts/record-ship.ts hms-surprise frames
//
// frames is a folder for the drawn frames, about 1 GB. Those already in it are
// used again, so empty it after changing a model. Needs ffmpeg with SVT-AV1 and
// x264, on the PATH or in FFMPEG.
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { chromium } from '@playwright/test';

const [name, folder] = process.argv.slice(2);
if (!name || !folder)
  throw new Error('Give the name of a ship and a folder for the frames.');

// Twice the size that the app shows, for sharp screens.
const WIDTH = 896;
const HEIGHT = 780;
const ANDROID_WIDTH = 1080;
// Smaller than the still, because every video is inside the Android app.
const ANDROID_VIDEO_WIDTH = 720;
const RATE = 30;
const SECONDS = 10;
const FRAMES = RATE * SECONDS;
// Without a graphics card, each browser uses several processors.
const BROWSERS = 4;

const models = new URL('../../../illustrations/models/', import.meta.url);
const origin = 'http://ships.localhost';
const page = `<!DOCTYPE html>
${/<script type="importmap">.*?<\/script>/s.exec(await readFile(new URL('index.html', models), 'utf8'))?.[0]}
<canvas></canvas>
<script type="module">
import { createScene } from './scene.js';
import * as ship from './${name}.js';
const canvas = document.querySelector('canvas');
const scene = createScene(canvas, ship, { period: ${SECONDS} });
// Drawn at twice the size and averaged, which keeps the ropes smooth.
scene.resize(${WIDTH}, ${HEIGHT}, 2);
scene.mood('morning');
window.draw = (time) => {
  scene.render(time);
  return canvas.toDataURL('image/png');
};
</script>`;

const frame = (number: number) =>
  join(folder, `${String(number).padStart(4, '0')}.png`);

async function drawFrames(numbers: number[]) {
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
  await tab.waitForFunction(() => 'draw' in window);
  for (let next = numbers.shift(); next !== undefined; next = numbers.shift()) {
    const image = await tab.evaluate(
      (time) =>
        (window as unknown as { draw: (time: number) => string }).draw(time),
      next / RATE,
    );
    // Named last, so that a frame that was cut short is not used again.
    await writeFile(
      `${frame(next)}.part`,
      Buffer.from(image.slice(image.indexOf(',') + 1), 'base64'),
    );
    await rename(`${frame(next)}.part`, frame(next));
    if (next % RATE === 0) console.log(`Drew ${next / RATE} s`);
  }
  await browser.close();
}

const run = promisify(execFile);
const ffmpeg = async (...options: string[]) =>
  (await run(process.env.FFMPEG ?? 'ffmpeg', ['-v', 'error', '-y', ...options]))
    .stdout;

await mkdir(folder, { recursive: true });
const missing = Array.from({ length: FRAMES }, (_, i) => i).filter(
  (number) => !existsSync(frame(number)),
);
if (missing.length > 0)
  await Promise.all(
    Array.from({ length: BROWSERS }, () => drawFrames(missing)),
  );

const whole = join(folder, 'whole.mkv');
const lossless = ['-c:v', 'libx264rgb', '-qp', '0', '-preset', 'ultrafast'];
await ffmpeg(
  ...['-framerate', String(RATE), '-i', join(folder, '%04d.png')],
  ...['-vf', `scale=${WIDTH}:${HEIGHT}:flags=area,format=gbrp`],
  ...[...lossless, whole],
);

// The first frame of a video is sharper than the last, which could show as a
// flicker each time it repeats. Starting where most moves hides it.
const changes = (
  await ffmpeg(
    ...['-i', whole, '-f', 'null', '-vf'],
    'format=gray,tblend=all_mode=difference,signalstats,metadata=print:key=lavfi.signalstats.YAVG:file=-',
    '-',
  )
)
  .split('\n')
  .filter((line) => line.includes('YAVG='))
  .map((line) => Number(line.split('=')[1]));
const start = changes.indexOf(Math.max(...changes));

const loop = join(folder, 'loop.mkv');
await ffmpeg(
  ...['-stream_loop', '1', '-i', whole, '-vf'],
  `trim=start_frame=${start}:end_frame=${start + FRAMES},setpts=PTS-STARTPTS`,
  ...[...lossless, loop],
);

const output = (type: string) =>
  fileURLToPath(
    new URL(`../src/components/ships/${name}.${type}`, import.meta.url),
  );
const androidOutput = (type: string) =>
  fileURLToPath(
    new URL(`../../mobile/assets/ships/${name}.${type}`, import.meta.url),
  );
const encode = (
  format: string,
  codec: string[],
  file: string,
  size = `${WIDTH}:${HEIGHT}`,
) =>
  ffmpeg(
    ...['-i', loop, '-an', '-g', String(FRAMES), '-vf'],
    `scale=${size}:out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=${format}`,
    ...codec,
    // Without these, a browser may show different colours from the page's.
    ...['-colorspace', 'bt709', '-color_primaries', 'bt709'],
    ...['-color_trc', 'bt709', '-color_range', 'tv'],
    ...['-movflags', '+faststart', file],
  );
const av1 = (quality: number) => [
  ...['-c:v', 'libsvtav1', '-preset', '4', '-crf', String(quality)],
  '-svtav1-params',
  'tune=0:enable-variance-boost=1:qp-scale-compress-strength=3:enable-tf=0',
];
// All keep the quality even from frame to frame, for the same reason as above,
// and spend more on what is faint, such as ropes against the sky.
await Promise.all([
  encode('yuv420p10le', av1(26), output('av1.mp4')),
  encode(
    'yuv420p10le',
    av1(31),
    androidOutput('mp4'),
    `${ANDROID_VIDEO_WIDTH}:-2`,
  ),
  encode(
    'yuv420p',
    [
      ...['-c:v', 'libx264', '-preset', 'veryslow', '-crf', '20'],
      ...['-x264-params', 'aq-mode=3:ipratio=1.1:pbratio=1.1'],
    ],
    output('h264.mp4'),
  ),
  // The first frame, so that nothing jumps when the video starts.
  ffmpeg(
    ...['-i', loop, '-frames:v', '1', '-c:v', 'libwebp', '-quality', '90'],
    output('webp'),
  ),
  // From the frame as it was drawn, because phones show it larger.
  ffmpeg(
    ...['-i', frame(start), '-vf', `scale=${ANDROID_WIDTH}:-2:flags=lanczos`],
    ...['-c:v', 'libwebp', '-quality', '90'],
    androidOutput('webp'),
  ),
]);
await Promise.all([whole, loop].map((file) => rm(file)));
