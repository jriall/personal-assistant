// HMS Victory as she was at Trafalgar in October 1805, flying the flag of
// Vice-Admiral Lord Nelson. The head, stern and figurehead follow photographs
// of the ship at Portsmouth. The sails' curves, the heights of the yards, the
// boats, the height of the barricades and the running rigging are estimates.
//
// Sources:
// - Gunports, rails, masts' positions and rakes, bowsprit: the hull patterns in
//   the manual of Caldercraft's 1:72 model, which was drawn from the Admiralty
//   plans (jotika-ltd.com). The decks are lined up with each other, and the
//   heights of the bands, galleries and head measured, from photographs of the
//   ship at Portsmouth (commons.wikimedia.org, "HMSVictoryPortsmouthEngland
//   (version 2).jpg").
// - Lengths of masts and yards: the table at
//   dbwebsite.de/en/hms-victory-technical-details.
// - The fore topsail follows the one that survives from Trafalgar: about 80 ft
//   wide at the foot, 54 ft at the head and 54 ft deep.
// - Colours: the paint found by the 2015 research, which is paler than the
//   yellow she wore before.
// - In 1805, unlike today, she had high barricades on the forecastle and poop.
import * as T from 'three';
import {
  canvas,
  createKit,
  curve,
  lerp,
  pace,
  rad,
  rnd,
  tex,
  up,
} from './kit.js';
const { sin, cos, PI, max, min } = Math;

/** How big she is beside HMS Surprise. */
export const size = 1.5;
/** Where along her the camera looks, because her bowsprit reaches so far ahead. */
export const centre = 37;
/** How much higher she rides, so that the sea stays below her lowest guns. */
export const ride = 2.4;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 90,
  stern: -88,
  hull: `float hull(float x) { return x > 28. ? 25.9*pow(max(0.,1.-pow(min(1.,(x-28.)/62.05),2.5)),.62) : 25.9*(1.-.86*pow(clamp((-12.-x)/78.,0.,1.),2.7)); }`,
};

// ---------- lines of the hull
const clamp = (v) => max(0, min(1, v));
/** Gunports measured from the plans, as pixels at 7.15 to the foot. */
const ports = (offset, zero, height, ...p) =>
  p.map(([along, across]) => [
    75 - (along + offset - 395) / 7.15,
    height + (zero - across) / 7.15,
  ]);
const LOWER = ports(
  0,
  823.5,
  6.5,
  [395, 810],
  [470, 815.5],
  [547, 818.5],
  [625, 821],
  [701, 822.5],
  [778, 823.5],
  [857, 823.5],
  [935, 823],
  [1025, 822],
  [1099, 820.5],
  [1175, 818.5],
  [1255, 816],
  [1331, 812],
  [1407, 807],
  [1483, 802],
);
const MIDDLE = ports(
  -31,
  756,
  13.3,
  [379, 741],
  [457, 747.5],
  [532, 750],
  [611, 753.5],
  [686, 755],
  [763, 756],
  [840, 756],
  [917, 756],
  [1086, 753.5],
  [1161, 751.5],
  [1239, 749],
  [1317, 746],
  [1394, 742],
  [1470, 737],
);
const UPPERDECK = ports(
  78,
  624.5,
  20.2,
  [298, 614.5],
  [373, 619],
  [452, 620],
  [529, 622],
  [605, 624],
  [682, 624.5],
  [759, 623.5],
  [840, 622.5],
  [929, 622],
  [1003, 620.5],
  [1081, 619],
  [1160, 616.5],
  [1235, 613],
  [1313, 610.5],
  [1387, 606],
);
const QUARTER = ports(
  78,
  624.5,
  20.2,
  [1033, 574],
  [1105, 572],
  [1175, 569.5],
  [1247, 567],
  [1336, 562],
  [1421, 556.5],
);
const through = (p) => curve([...p].sort((a, b) => a[0] - b[0]));
const lower = through(LOWER),
  middle = through(MIDDLE),
  top = through(UPPERDECK);
// The bottom and top of each pale band
const STRIPES = [
  [lower, -2.2, 1.5],
  [middle, -2.1, 1.3],
  [top, -2.5, 1],
];
const WAIST = () => 24.2;
const QD = curve([
  [-49, 30.1],
  [-25, 29.2],
  [-3.5, 28.8],
]);
const POOP = curve([
  [-98, 36.8],
  [-84, 34.8],
  [-70, 33.2],
  [-49, 31.9],
]);
const BARRICADE = up(POOP, 3.2);
const CASTLE = curve([
  [44, 28.9],
  [65, 29.2],
  [85, 29.9],
]);
const POOPEND = -49,
  BREAK = -3.5,
  FORE = 44,
  BEAK = 84.5,
  // The bow is round below this height, and cut off square above it.
  PLATFORM = 18.4;
const UPPER = [
  [BARRICADE, -120, POOPEND],
  [QD, POOPEND, BREAK],
  [WAIST, BREAK, FORE],
  [CASTLE, FORE, BEAK],
];
const stem = (z) =>
  z < 0 ? 90 + z * 0.3 : 90 + min(z, 8) * 0.44 + max(0, min(z, 18) - 8) * 0.06;
const sternx = (z) =>
  z < 10.5 ? -88 : z < 13 ? -88 - (z - 10.5) * 1.8 : -92.5 - (z - 13) * 0.27;
function half(x, z) {
  const zz = max(0, z),
    b =
      25.9 *
      (1 - 0.26 * clamp((zz - 7) / 21) ** 1.15) *
      (z < 0 ? 1 - (z / 26) ** 2 : 1);
  if (x > 28) {
    const u = clamp((x - 28) / (stem(zz) + 0.05 - 28));
    return b * max(0, 1 - u ** (2.5 + zz * 0.045)) ** (0.62 - 0.007 * zz);
  }
  return (
    b *
    (1 - (0.86 - 0.68 * min(1, zz / 13) ** 0.8) * clamp((-12 - x) / 78) ** 2.7)
  );
}
const side = (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z];

// ---------- the planking and copper
const X0 = -104,
  X1 = 96,
  Z0 = -14,
  Z1 = 42,
  COPPER = 1.7,
  PALE = '#c99a75',
  BLACK = '#242426';
function hullTextures() {
  const W = 4096,
    H = 1536,
    [c, g] = canvas(W, H),
    [b, h] = canvas(W, H);
  const X = (x) => ((x - X0) / (X1 - X0)) * W,
    Y = (z) => ((Z1 - z) / (Z1 - Z0)) * H;
  const trace = (k, f, back) => {
    for (let i = 0; i <= 160; i++) {
      const x = back ? X1 - ((X1 - X0) * i) / 160 : X0 + ((X1 - X0) * i) / 160;
      k.lineTo(X(x), Y(f(x)));
    }
  };
  const band = (k, f0, f1, col) => {
    k.fillStyle = col;
    k.beginPath();
    trace(k, f0);
    trace(k, f1, true);
    k.fill();
  };
  const rule = (k, f, col, w, a = X0, e = X1) => {
    k.save();
    k.beginPath();
    k.rect(X(a), 0, X(e) - X(a), H);
    k.clip();
    k.strokeStyle = col;
    k.lineWidth = w;
    k.beginPath();
    trace(k, f);
    k.stroke();
    k.restore();
  };
  g.fillStyle = BLACK;
  g.fillRect(0, 0, W, H);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, W, H);
  // Copper sheets four feet long, laid like bricks.
  const cu = Y(COPPER);
  for (let row = 0, y = cu; y < H; row++, y += 37)
    for (let x = row % 2 ? -41 : 0; x < W; x += 82) {
      const q = rnd(),
        wet = max(0, 1 - (y - cu) / 110);
      g.fillStyle = `rgb(${100 + q * 42 - wet * 8},${57 + q * 22 + wet * 3},${32 + q * 14 + wet * 4})`;
      g.fillRect(x, y, 81, 36);
      g.fillStyle = 'rgba(25,12,6,.5)';
      g.fillRect(x, y, 82, 1.6);
      g.fillRect(x, y, 1.6, 37);
      h.fillStyle = '#6a6a6a';
      h.fillRect(x, y, 82, 2);
      h.fillRect(x, y, 2, 37);
    }
  for (const [f, a, e] of STRIPES) band(g, up(f, a), up(f, e), PALE);
  // Planks: each a slightly different shade, with caulked seams and butts.
  for (const k of [g, h]) {
    k.save();
    k.beginPath();
    k.rect(0, 0, W, cu);
    k.clip();
  }
  for (let k = -14; k < 30; k++) {
    const f = up(middle, k * 0.95),
      f1 = up(f, 0.95);
    let x = X0 - rnd() * 20;
    while (x < X1) {
      const l = 18 + rnd() * 12,
        light = rnd();
      g.save();
      g.beginPath();
      g.rect(X(x), 0, X(x + l) - X(x), H);
      g.clip();
      band(
        g,
        f,
        f1,
        light > 0.5
          ? `rgba(255,232,200,${(light - 0.5) * 0.15})`
          : `rgba(16,9,2,${(0.5 - light) * 0.26})`,
      );
      g.restore();
      const y0 = Y(f1(x)),
        y1 = Y(f(x));
      g.fillStyle = 'rgba(0,0,0,.4)';
      g.fillRect(X(x), y0, 1.5, y1 - y0);
      h.fillStyle = '#404040';
      h.fillRect(X(x), y0, 2.5, y1 - y0);
      x += l;
    }
    rule(g, f, 'rgba(0,0,0,.38)', 1.5);
    rule(h, f, '#383838', 3);
  }
  // Wales and mouldings stand proud.
  for (const f of [
    ...[-2.3, -3.6, -4.9].map((d) => up(lower, d)),
    ...[2.4, 3.8].map((d) => up(lower, d)),
    ...[2.2, 3.4].map((d) => up(middle, d)),
  ]) {
    rule(h, f, '#d8d8d8', 9);
    rule(g, up(f, 0.16), 'rgba(160,160,165,.26)', 2);
  }
  for (const [f, a, e] of STRIPES)
    for (const d of [a, e]) {
      rule(h, up(f, d), '#f0f0f0', 5);
      rule(g, up(f, d), 'rgba(70,46,26,.7)', 2.5);
    }
  for (const [d, a, e] of [
    [2.2, X0, X1],
    [4.7, X0, BREAK],
    [4.9, FORE, X1],
  ]) {
    rule(h, up(top, d), '#ffffff', 8, a, e);
    rule(g, up(top, d + 0.16), 'rgba(170,170,175,.3)', 2.5, a, e);
  }
  rule(h, POOP, '#ffffff', 9, X0, POOPEND);
  rule(g, up(POOP, 0.16), 'rgba(170,170,175,.34)', 2.5, X0, POOPEND);
  for (const k of [g, h]) k.restore();
  // Rust, salt and rain have run down it.
  for (let i = 0; i < 1300; i++) {
    const x = rnd() * W,
      z = 3 + rnd() * 30,
      l = 20 + rnd() * 120,
      y = Y(z),
      k = rnd();
    const gr = g.createLinearGradient(0, y, 0, y + l),
      col = k < 0.25 ? '120,62,26' : k < 0.6 ? '225,220,205' : '10,8,6';
    gr.addColorStop(0, `rgba(${col},${0.04 + rnd() * 0.1})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x, y, 1 + rnd() * 5, l);
  }
  const salt = g.createLinearGradient(0, Y(5.5), 0, cu);
  salt.addColorStop(0, 'rgba(205,205,190,0)');
  salt.addColorStop(1, 'rgba(205,205,190,.17)');
  g.fillStyle = salt;
  g.fillRect(0, Y(5.5), W, cu - Y(5.5));
  return { map: tex(c), bumpMap: tex(b, false) };
}

export function build(uni, rate = pace()) {
  const kit = createKit({
    uni,
    side,
    hull: hullTextures(),
    brace: rad(27),
    rate,
  });
  const {
    M,
    D,
    flags,
    put,
    grid,
    tube,
    box,
    blob,
    pipe,
    rope,
    stay,
    onStay,
    mast,
    arm,
    rig,
    boat,
    man,
    sail,
    square,
    triangle,
  } = kit;
  const paint = (color, roughness = 0.6) =>
    new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });
  const pale = paint(PALE),
    shade = paint('#9c7453'),
    port = paint('#a8402a'),
    dark = paint(BLACK, 0.5),
    cream = paint('#d2b98c', 0.5),
    navy = paint('#27467c'),
    lead = paint('#4a4f55', 0.5),
    marble = paint('#ddd8ca', 0.45);

  // ---------- hull
  const uvh = (q) => [(q[0] - X0) / (X1 - X0), (q[2] - Z0) / (Z1 - Z0)];
  const at = (f, s, a, e) => {
    let x = 0,
      z = 5;
    for (let i = 0; i < 6; i++) {
      x = max(a, sternx(z)) + (min(e, stem(z)) - max(a, sternx(z))) * s;
      z = f(x);
    }
    return [x, z];
  };
  const ease = (s) => 1 - (1 - s) ** 1.7;
  for (const s of [1, -1]) {
    grid(
      M.hull,
      (u, v) => {
        const [x, z] = at(() => -12 + (PLATFORM + 12) * v, ease(u), -120, 120);
        return side(x, z, s);
      },
      150,
      36,
      uvh,
    );
    for (const [r, a, e] of UPPER) {
      const along = (u) => (e === BEAK ? ease(u) : u);
      const wall = (o) => (u, v) => {
        const [x, z] = at(
          (x) => PLATFORM + (r(x) - PLATFORM) * v,
          along(u),
          a,
          e,
        );
        return side(x, z, s, o);
      };
      grid(M.hull, wall(0), 60, 12, uvh);
      grid(shade, wall(-0.9), 60, 2);
      // The rail along the top
      const cap = (f) => (u, v) => {
        const [x, z] = at(r, along(u), a, e);
        return f(x, z, v);
      };
      grid(
        dark,
        cap((x, z, v) => side(x, z + 0.16, s, 0.35 - 1.5 * v)),
        60,
        1,
      );
      grid(
        dark,
        cap((x, z, v) => side(x, z + 0.16 - 0.5 * v, s, 0.35)),
        60,
        1,
      );
    }
    // Hammocks in the nettings, under one canvas cover for each length of rail
    for (const [r, x0, x1, h0] of [
      [WAIST, BREAK + 1, FORE - 1, 2],
      [QD, POOPEND + 1, BREAK - 0.5, 1.6],
      [CASTLE, FORE + 0.8, 82, 1.3],
    ]) {
      grid(
        M.hammock,
        (u, v) => {
          const x = x0 + (x1 - x0) * u,
            a = PI * v,
            end = min(1, min(x - x0, x1 - x) / 0.8) ** 0.5,
            h = (h0 + 0.07 * sin(x * 2.1) + 0.05 * sin(x * 4.7 + 1)) * end;
          return [
            x,
            s * (half(x, r(x)) - 0.5 + 0.75 * cos(a) * (0.6 + 0.4 * end)),
            r(x) + 0.14 + h * sin(a) ** 0.5,
          ];
        },
        Math.round((x1 - x0) * 3),
        10,
      );
      for (let x = x0 + 1.5; x < x1; x += 4.6) {
        const z = r(x),
          y = half(x, z) + 0.32;
        tube(M.iron, [x, s * y, z], [x, s * y, z + h0 + 0.1], 0.09, 0.09, 5);
      }
    }
  }
  const deck = (a, e, zf) =>
    grid(
      M.deck,
      (u, v) => {
        const x0 = max(a, sternx(zf(a)) + 0.5),
          x = x0 + (e - x0) * u,
          z = zf(x);
        return [x, max(0, half(x, z) - 0.8) * (2 * v - 1), z];
      },
      40,
      4,
      (q) => [q[0] / 16, q[1] / 16],
    );
  const QDECK = up(QD, -4),
    PDECK = up(POOP, -1.2),
    CDECK = up(CASTLE, -4.5),
    WDECK = () => 19.4;
  deck(-120, POOPEND, PDECK);
  deck(POOPEND, BREAK, QDECK);
  deck(BREAK, FORE, WDECK);
  deck(FORE, BEAK, CDECK);
  for (const [x, z0, z1] of [
    [POOPEND, QDECK(POOPEND), PDECK(POOPEND)],
    [BREAK, 19.4, QDECK(BREAK)],
    [FORE, 19.4, CDECK(FORE)],
  ]) {
    const w = half(x, z1) - 0.8;
    box(shade, [x, 0, (z0 + z1) / 2], 0.3, 2 * w, z1 - z0);
    for (let y = -w; y <= w + 0.01; y += w / 8)
      tube(pale, [x, y, z1], [x, y, z1 + 3], 0.16, 0.14, 6);
    box(dark, [x, 0, z1 + 3.05], 0.55, 2 * w, 0.32);
  }

  // ---------- guns and ports
  const slope = (x, z) => (half(x + 1, z) - half(x - 1, z)) / 2;
  /** A flat piece on each side. o is how far it stands out. */
  const onSide = (m, x, z, w, h, o, t = 0.24) => {
    for (const s of [1, -1])
      box(m, [x, s * (half(x, z) + o), z], w, t, h, -s * slope(x, z));
  };
  function gun(x, z, w, h, { lid, l, r }) {
    const o = half(x, z),
      sl = slope(x, z);
    onSide(M.hole, x, z, w, h, -0.34, 0.8);
    for (const [dx, dz, a, b] of [
      [0, h / 2, w + 0.6, 0.3],
      [0, -h / 2, w + 0.6, 0.3],
      [-w / 2, 0, 0.3, h],
      [w / 2, 0, 0.3, h],
    ])
      for (const s of [1, -1])
        box(
          port,
          [x + dx, s * (o + 0.03 + sl * dx), z + dz],
          a,
          0.24,
          b,
          -s * sl,
        );
    for (const s of [1, -1]) {
      if (lid) {
        // Raised, showing its red inner face, and dark on the outside
        const y = o + 0.12,
          t = z + h / 2 + 0.28,
          q = [
            [x - w / 2 - 0.15, s * (y - (sl * w) / 2), t],
            [x + w / 2 + 0.15, s * (y + (sl * w) / 2), t],
            [x + w / 2 + 0.15, s * (y + 2.7 + (sl * w) / 2), t + 0.6],
            [x - w / 2 - 0.15, s * (y + 2.7 - (sl * w) / 2), t + 0.6],
          ];
        const face = (d) => (u, v) => {
          const p = lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);
          p[2] += d;
          return p;
        };
        grid(port, face(0), 1, 1);
        grid(dark, face(0.3), 1, 1);
        for (const [a, b] of [
          [0, 1],
          [1, 2],
          [2, 3],
          [3, 0],
        ])
          grid(
            port,
            (u, v) => {
              const p = lerp(q[a], q[b], u);
              p[2] += 0.3 * v;
              return p;
            },
            1,
            1,
          );
        for (const k of [-0.3, 0.3])
          rope(
            [x + k * w, s * (o + 2.5 + sl * k * w), t + 0.9],
            [x + k * w, s * (half(x, t + 2.1) + 0.1), t + 2.1],
            0.05,
          );
      }
      const muzzle = [x, s * (o + l), z + 0.1];
      tube(M.iron, [x, s * (o - 1.2), z - 0.2], muzzle, r * 1.15, r * 0.82);
      tube(M.iron, [x, s * (o + l - 0.6), z + 0.09], muzzle, r * 0.84, r * 1.2);
      tube(
        M.iron,
        [x, s * (o + 0.9), z - 0.08],
        [x, s * (o + 1.2), z - 0.06],
        r * 1.2,
      );
      tube(M.hole, muzzle, [x, s * (o + l + 0.02), z + 0.1], r * 0.6);
    }
  }
  for (const [x, z] of LOWER) gun(x, z, 3.4, 3, { lid: true, l: 4.2, r: 0.62 });
  for (const [x, z] of MIDDLE)
    gun(x, z, 3.1, 2.9, { lid: true, l: 3.8, r: 0.55 });
  // Only the ports under the quarterdeck have lids on this deck.
  for (const [x, z] of UPPERDECK)
    gun(x, z, 3, 2.8, { lid: x < BREAK, l: 3.2, r: 0.46 });
  for (const [x, z] of QUARTER) gun(x, z, 2.5, 2.4, { l: 2.6, r: 0.4 });
  // A 68-pounder carronade, a 12-pounder and a spare port
  for (const [x, z, l, r] of [
    [79.6, 27.4, 2.2, 0.72],
    [69, 27, 2.8, 0.42],
  ])
    gun(x, z, 2.5, 2.4, { l, r });
  onSide(port, 58.6, 26.7, 3.1, 3, 0.03);
  onSide(M.hole, 58.6, 26.7, 2.5, 2.4, 0.08);
  // Ports in the poop's barricade, and at the bow, without guns
  for (const x of [-88, -74.5, -60.5]) {
    onSide(port, x, BARRICADE(x) - 1.5, 2.9, 2.4, 0.02);
    onSide(M.hole, x, BARRICADE(x) - 1.5, 2.4, 1.9, 0.08);
  }
  onSide(dark, 84, lower(84), 2.6, 2.9, 0.06);
  onSide(M.iron, 84, lower(84), 2.1, 2.4, 0.12);
  onSide(M.hole, 86.6, middle(87) + 0.1, 2.2, 2.7, 0.05);
  for (const x of [85, 88]) onSide(port, x, middle(87) + 0.1, 0.8, 2.7, 0.12);

  // ---------- entry port, with its canopy, and the steps up the side
  {
    const x = -6.8,
      z = middle(x) + 0.3;
    onSide(M.hole, x, z, 2.9, 4.4, 0.02);
    for (const d of [-1.9, 1.9])
      onSide(pale, x + d, z + 0.1, 0.7, 4.7, 0.45, 0.7);
    onSide(pale, x, z - 2.4, 5, 0.35, 0.9, 1.8);
    for (const s of [1, -1])
      grid(
        pale,
        (u, v) => {
          const a = PI * u;
          return [
            x - 2.9 * cos(a),
            s * (half(x, z + 2.6) - 0.4 + 2.2 * v),
            z + 2.4 + 1.5 * sin(a) - 0.4 * v,
          ];
        },
        14,
        2,
      );
    for (let i = 0; i < 16; i++) {
      const h = 4 + 1.28 * i,
        on = STRIPES.some(([f, a, e]) => f(BREAK) + a < h && h < f(BREAK) + e);
      onSide(on ? pale : dark, -3.1, h, 2.3, 0.24, 0.4, 0.8);
    }
  }

  // ---------- stern and quarter galleries
  /** u runs from the stern to the front of the gallery. */
  const gal = (u, z, s, o = 0) => {
    const a = sternx(z) - 0.4,
      b = -83.6 + (33 - z) * 0.32,
      x = a + (b - a) * u;
    return [x, s * (half(x, z) + o + 3.4 - 3 * u ** 1.6), z];
  };
  const WINDOWS = [
      [14.3, 17.6],
      [21.4, 24.2],
      [27.9, 30.6],
    ],
    RAILINGS = [
      [18.8, 20.8],
      [25.3, 27.2],
    ];
  for (const s of [1, -1]) {
    const panel = (m, z0, z1, u0 = 0, u1 = 1, o = 0) =>
      grid(
        m,
        (u, v) => gal(u0 + (u1 - u0) * u, z0 + (z1 - z0) * v, s, o),
        10,
        Math.ceil(z1 - z0),
      );
    // Its foot curves in to the side.
    grid(
      dark,
      (u, v) => {
        const p = gal(u, 13 - 4 * v, s),
          q = half(p[0], p[2]);
        return [p[0], s * (q + (Math.abs(p[1]) - q) * cos((PI / 2) * v)), p[2]];
      },
      10,
      6,
    );
    panel(pale, 13, 32.4);
    // The lead roof
    grid(
      lead,
      (u, v) => {
        const p = gal(u, 32.4, s, 0.25 * (1 - v));
        return [
          p[0] - 1.2 * v,
          s * (Math.abs(p[1]) + (half(p[0], 35) - Math.abs(p[1])) * v),
          32.4 + 2.8 * v ** 0.7,
        ];
      },
      10,
      6,
    );
    for (const [z0, z1] of WINDOWS) {
      panel(dark, z0, z1, 0.05, 0.97, 0.05);
      for (let i = 0; i < 3; i++) {
        const u = 0.1 + 0.29 * i;
        panel(pale, z0, z1, u, u + 0.25, 0.12);
        panel(M.glass, z0 + 0.35, z1 - 0.3, u + 0.03, u + 0.22, 0.18);
        for (const t of [1 / 3, 2 / 3]) {
          tube(
            M.white,
            gal(u + 0.03 + 0.19 * t, z0 + 0.35, s, 0.22),
            gal(u + 0.03 + 0.19 * t, z1 - 0.3, s, 0.22),
            0.07,
            0.07,
            4,
          );
          const z = z0 + 0.35 + (z1 - z0 - 0.65) * t;
          tube(
            M.white,
            gal(u + 0.03, z, s, 0.22),
            gal(u + 0.22, z, s, 0.22),
            0.07,
            0.07,
            4,
          );
        }
      }
    }
    for (const [z0, z1] of RAILINGS) {
      panel(dark, z0, z1, 0.02, 0.98, 0.05);
      for (let i = 0; i < 20; i++) {
        const u = 0.05 + (0.9 * i) / 19;
        tube(pale, gal(u, z0, s, 0.2), gal(u, z1, s, 0.2), 0.16, 0.1, 5);
      }
    }
    for (const z of [13.1, 18.4, 21, 24.9, 27.5, 31.2, 32.4])
      pipe(
        pale,
        [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) => gal(u, z, s, 0.25)),
        0.24,
        16,
      );
    pipe(
      pale,
      [0, 0.2, 0.4, 0.6, 0.8, 1].map((u) =>
        gal(u, 10.6 - 1.2 * sin(PI * u), s, -0.9),
      ),
      0.26,
      16,
    );
    pipe(
      pale,
      [13, 20, 27, 33, 40.4].map((z) => [
        sternx(z) - 0.4,
        s * (half(sternx(z), z) + (z < 33 ? 3.4 : 0.4)),
        z,
      ]),
      0.42,
    );
  }
  // The flat stern: black, with three rows of windows between pale mouldings
  const aft = (z) => half(sternx(z), z) + (z > 12 && z < 33 ? 3.2 : 0);
  grid(
    M.hull,
    (u, v) => {
      const z = -12 + 25 * v;
      return [sternx(z), half(sternx(z), z) * (2 * u - 1), z];
    },
    10,
    24,
    uvh,
  );
  grid(
    dark,
    (u, v) => {
      const s = 2 * u - 1,
        z = 13 + (27 + 2.5 * cos((PI / 2) * s)) * v;
      return [sternx(z) - 0.2 - 1.2 * (1 - s * s), aft(z) * s, z];
    },
    16,
    24,
  );
  for (const [z0, z1] of WINDOWS) {
    const z = (z0 + z1) / 2,
      w = aft(z) * 0.94;
    for (let i = 0; i < 9; i++) {
      const s = (i - 4) / 4.4,
        x = sternx(z) - 0.35 - 1.2 * (1 - s * s);
      box(pale, [x, s * w, z], 0.3, (w / 4.4) * 0.74, z1 - z0);
      box(M.glass, [x - 0.08, s * w, z], 0.3, (w / 4.4) * 0.56, z1 - z0 - 0.7);
    }
    for (const h of [z0 - 0.5, z1 + 0.4])
      box(pale, [sternx(h) - 1, 0, h], 1, w * 2, 0.34);
  }
  box(dark, [-90.6, 0, 4], 5, 1.4, 14);
  for (const [y, z, k] of [
    [-10, 41, 1],
    [0, 43.6, 1.3],
    [10, 41, 1],
  ]) {
    const x = -103.6;
    pipe(
      M.iron,
      [
        [-99.5, y, 37],
        [-102.5, y, 38],
        [x, y, z],
      ],
      0.16,
      10,
    );
    tube(M.lamp, [x, y, z], [x, y, z + 3.4 * k], 0.85 * k, 1.35 * k, 6);
    tube(pale, [x, y, z + 3.4 * k], [x, y, z + 4.9 * k], 1.5 * k, 0.15, 6);
    for (let i = 0; i < 6; i++) {
      const a = (PI * i) / 3;
      tube(
        pale,
        [x + 0.87 * k * sin(a), y + 0.87 * k * cos(a), z],
        [x + 1.37 * k * sin(a), y + 1.37 * k * cos(a), z + 3.4 * k],
        0.1,
        0.1,
        4,
      );
    }
  }

  // ---------- head
  grid(
    M.deck,
    (u, v) => {
      const x = BEAK + (stem(PLATFORM) - BEAK - 0.1) * u;
      return [x, half(x, PLATFORM) * (2 * v - 1), PLATFORM];
    },
    10,
    4,
  );
  // The bulkhead behind it, with blue panels between pale pilasters
  {
    const w = half(BEAK, 24),
      wall = (m, y, z, b, h, o) => box(m, [BEAK + o, y, z], 0.3, b, h);
    wall(dark, 0, 24.1, 2 * w, 11.4, 0);
    wall(navy, 0, 22.4, 2 * w, 7.6, 0.08);
    wall(pale, 0, 26.7, 2 * w + 0.4, 0.8, 0.3);
    wall(pale, 0, 18.8, 2 * w, 0.6, 0.25);
    for (let i = 0; i <= 8; i++) {
      const y = -w + (w * i) / 4;
      tube(pale, [BEAK + 0.35, y, 18.6], [BEAK + 0.35, y, 25.2], 0.42, 0.34, 8);
      if (i < 8)
        pipe(
          pale,
          [0, 0.2, 0.5, 0.8, 1].map((t) => [
            BEAK + 0.35,
            y + (w / 4) * t,
            25 + 1.2 * sin(PI * t),
          ]),
          0.2,
          10,
        );
    }
  }
  const knee = new T.Shape();
  {
    const p = [
      [88, -6],
      [90, 0.2],
      [95, 3.2],
      [99, 6.2],
      [102.6, 11],
      [105, 16],
      [107, 21],
    ];
    knee.moveTo(...p[0]);
    knee.lineTo(...p[1]);
    knee.splineThru(p.slice(2).map((q) => new T.Vector2(...q)));
    knee.lineTo(105.6, 25.4);
    knee.splineThru(
      [
        [104.6, 23],
        [102.6, 19.5],
        [98, 16.5],
        [92, 15.5],
      ].map((q) => new T.Vector2(...q)),
    );
    knee.lineTo(88, 8);
    const g = new T.ExtrudeGeometry(knee, {
      depth: 1.5,
      bevelEnabled: true,
      bevelSize: 0.25,
      bevelThickness: 0.25,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.75);
    put(dark, g);
  }
  const WB = half(BEAK, 24),
    // From the ship's side to the figurehead, from the highest down
    RAILS = [
      [
        [84.6, WB + 0.6, 27.5],
        [85.6, WB + 0.4, 23],
        [89, 12.2, 20.2],
        [94, 8.6, 19.8],
        [99, 5.2, 21.4],
        [103.4, 2.6, 24.4],
        [106.2, 1.5, 28.2],
      ],
      [
        [88.5, 12.6, 17.9],
        [93, 8.9, 17.5],
        [98, 5.4, 18.6],
        [102.6, 2.8, 21.6],
        [105.6, 1.4, 25.4],
      ],
      [
        [90, 9.6, 16],
        [94, 7, 15.7],
        [98.6, 4.4, 16.6],
        [102.6, 2.4, 19],
        [105.2, 1.3, 22.6],
      ],
    ],
    // The cheeks, which hold the knee to the bow
    CHEEKS = [
      [
        ...[85, 88.5, 91].map((x) => [x, half(x, 13.3) + 0.3, 13.3]),
        [96, 1.5, 14],
        [100.5, 1.25, 16.6],
        [103.8, 1.15, 20.4],
      ],
      [
        ...[86, 89.2, 91.6].map((x) => [x, half(x, 7.3) + 0.3, 7.3]),
        [96, 1.5, 7.6],
        [100.4, 1.25, 11],
        [103, 1.15, 15],
        [105, 1.1, 19.5],
        [106.3, 1.1, 23],
      ],
    ];
  const flip = (p, s) => [p[0], p[1] * s, p[2]];
  for (const s of [1, -1]) {
    const lines = RAILS.map(
      (r) => new T.CatmullRomCurve3(r.map((p) => new T.Vector3(...flip(p, s)))),
    );
    RAILS.forEach((r, i) =>
      pipe(
        pale,
        r.map((p) => flip(p, s)),
        i ? 0.34 : 0.55,
      ),
    );
    for (const c of CHEEKS)
      pipe(
        pale,
        c.map((p) => flip(p, s)),
        0.42,
      );
    // Curved timbers, blue between pale edges
    for (const t of [0.34, 0.48, 0.62, 0.76]) {
      const a = lines[0].getPoint(t + 0.06).toArray(),
        b = lines[2].getPoint(max(0, t - 0.24)).toArray(),
        mid = lerp(a, b, 0.5);
      mid[1] += s * 0.5;
      for (const [m, r, o] of [
        [pale, 0.36, -0.12],
        [navy, 0.22, 0.2],
      ])
        pipe(
          m,
          [a, mid, b].map((p) => [p[0] + o * 0.3, p[1] + s * o, p[2]]),
          r,
          12,
        );
    }
    // Netting above the rail
    const net = (i, h) => {
      const p = lines[0].getPoint(0.26 + (0.6 * i) / 18);
      return [p.x, p.y, p.z + 0.4 + h];
    };
    for (let i = 0; i < 18; i++) {
      rope(net(i, 0), net(i + 1, 2.4), 0.03);
      rope(net(i, 2.4), net(i + 1, 0), 0.03);
      rope(net(i, 2.4), net(i + 1, 2.4), 0.06);
    }
    // A boomkin for the corner of the foresail, the cathead, a knighthead, and the hawse holes
    tube(dark, [93.5, s * 8, 18.6], [107.5, s * 19, 15.5], 0.6, 0.42);
    rope([107.3, s * 18.8, 15.5], [99, s * 0.9, 6.4], 0.07);
    const c0 = [83, s * (WB - 1), 27.6],
      c1 = [91.5, s * (WB + 8.5), 31.4];
    tube(pale, c0, c1, 1.15, 1.05, 4);
    for (const [a, b] of [
      [0.32, 0.6],
      [0.67, 0.93],
    ])
      tube(navy, lerp(c0, c1, a), lerp(c0, c1, b), 1.17, 1.13, 4);
    pipe(
      pale,
      [
        [84.4, s * (WB + 0.4), 19],
        [85.4, s * (WB + 1.6), 22.5],
        [87.5, s * (WB + 4), 26.8],
        [89.5, s * (WB + 6.5), 29.3],
      ],
      0.5,
      14,
    );
    box(dark, [86.2, s * 2.6, 22.4], 2.2, 1.1, 8.2);
    for (const x of [87.6, 89.8]) {
      const y = half(x, 12),
        n = [0.8, 0.6 * s, 0],
        p = (d) => [x + n[0] * d, s * (y - 0.3) + n[1] * d, 12];
      tube(dark, p(0), p(0.7), 0.95, 0.85);
      tube(M.hole, p(0), p(0.72), 0.6);
    }
  }

  // ---------- figurehead: the royal arms under a crown, held up by a cherub on each side
  {
    const [c, g] = canvas(256, 256),
      oval = (r, col) => {
        g.fillStyle = col;
        g.beginPath();
        g.ellipse(128, 128, 128 * r, 128 * r, 0, 0, 7);
        g.fill();
      };
    oval(1, '#d9a441');
    oval(0.9, '#2f5a94');
    oval(0.68, '#d9a441');
    g.save();
    g.beginPath();
    g.ellipse(128, 128, 80, 80, 0, 0, 7);
    g.clip();
    for (const [x, y, col] of [
      [0, 0, '#a32a20'],
      [1, 0, '#cf9b38'],
      [0, 1, '#2f5a94'],
      [1, 1, '#a32a20'],
    ]) {
      g.fillStyle = col;
      g.fillRect(x * 128, y * 128, 128, 128);
      g.fillStyle = x === 1 && y === 0 ? '#a32a20' : '#e0b04a';
      for (const k of [0, 1, 2])
        g.fillRect(x * 80 + 62, y * 72 + 68 + k * 18, 46, 8);
    }
    g.restore();
    g.fillStyle = '#e6c46a';
    for (let i = 0; i < 26; i++) {
      // The motto, too small to read
      const a = (PI * 2 * i) / 26;
      g.fillRect(124 + 101 * cos(a), 124 + 101 * sin(a), 8, 8);
    }
    const arms = new T.MeshStandardMaterial({
        map: tex(c),
        roughness: 0.4,
        side: T.DoubleSide,
      }),
      // Leans forward a little
      at = (x, y, z) => [109 + x + (z - 27) * 0.1, y, z];
    grid(
      arms,
      (u, v) => {
        const r = v * 0.999,
          a = 2 * PI * u;
        return at(
          2.1 * (1 - r * r) ** 0.5 - 0.6,
          2.9 * r * cos(a),
          27.4 + 4 * r * sin(a),
        );
      },
      32,
      10,
      (q, u, v) => [
        0.5 + 0.5 * v * cos(2 * PI * u),
        0.5 + 0.5 * v * sin(2 * PI * u),
      ],
    );
    blob(M.gold, at(-0.9, 0, 27.4), 1.2, 3.05, 4.15);
    for (let i = 0; i < 20; i++) {
      const a = (PI * i) / 10;
      blob(M.gold, at(-0.4, 3 * cos(a), 27.4 + 4.1 * sin(a)), 0.5, 0.42, 0.42);
    }
    // Scrolls and roses below, with a blue ribbon
    for (const [x, y, z, r, m] of [
      [0.2, 0, 22.4, 1.3, M.gold],
      [-0.2, 1.4, 22.8, 1, M.gold],
      [-0.2, -1.4, 22.8, 1, M.gold],
      [0.1, 0.7, 21, 0.7, port],
      [0.1, -0.7, 21, 0.7, port],
      [-0.1, 0, 19.8, 0.8, M.gold],
    ])
      blob(m, at(x, y, z), r, r, r);
    pipe(
      navy,
      [
        at(-1.4, -2.9, 22.2),
        at(0.7, -1.9, 23.6),
        at(1.5, 0, 23.2),
        at(0.7, 1.9, 23.6),
        at(-1.4, 2.9, 22.2),
      ],
      0.4,
      24,
    );
    // The crown
    blob(port, at(-0.5, 0, 33.2), 1.25, 1.35, 1.2);
    tube(M.gold, at(-0.5, 0, 31.5), at(-0.5, 0, 32.5), 1.4, 1.55, 14);
    for (let i = 0; i < 4; i++) {
      const a = (PI * i) / 4 + PI / 8,
        p = (k, z) => at(-0.5 + k * cos(a), k * sin(a), z);
      pipe(
        M.gold,
        [p(-1.5, 32.4), p(-1.6, 33.7), p(0, 34.5), p(1.6, 33.7), p(1.5, 32.4)],
        0.24,
        20,
      );
    }
    blob(M.gold, at(-0.5, 0, 35), 0.45, 0.45, 0.45);
    box(M.gold, at(-0.5, 0, 35.8), 0.25, 0.9, 0.25);
    box(M.gold, at(-0.5, 0, 35.8), 0.25, 0.25, 1);
    for (const s of [1, -1]) {
      // The starboard cherub has a red sash and the port one blue.
      const sash = s > 0 ? port : navy,
        p = (x, y, z) => [106.7 + x, s * (2.5 + y), z];
      blob(marble, p(0, 0, 28.2), 0.8, 0.75, 1.35);
      blob(marble, p(0.1, 0.1, 30.9), 0.72, 0.68, 0.8);
      blob(M.gold, p(-0.15, 0.1, 31.3), 0.72, 0.7, 0.62);
      pipe(
        marble,
        [p(0.1, 0.2, 27.2), p(0.5, 0.35, 25), p(0.1, 0.2, 22.8)],
        0.42,
        10,
      );
      pipe(
        marble,
        [p(-0.3, -0.2, 27.2), p(-0.1, 0, 25), p(-0.6, 0, 23)],
        0.42,
        10,
      );
      pipe(
        marble,
        [p(0.2, -0.1, 29.4), p(1.4, -0.2, 29.2), p(2, -0.6, 30)],
        0.3,
        10,
      );
      pipe(
        sash,
        [
          p(-0.6, 0.5, 29.6),
          p(0.3, 0.75, 27.6),
          p(-0.4, 0.5, 26.4),
          p(-1.2, 0, 23.6),
        ],
        0.42,
        14,
      );
      pipe(
        M.gold,
        [
          p(0.5, -0.4, 22.6),
          p(-0.6, -0.8, 21),
          p(-1.4, -1.2, 18.6),
          p(-2.6, -1.3, 16.8),
        ],
        0.42,
        14,
      );
    }
  }

  // ---------- anchors
  function anchor(ring, crown, arms, stock) {
    tube(M.iron, ring, crown, 0.42, 0.62);
    const n = new T.Vector3(...lerp(ring, crown, 1))
        .sub(new T.Vector3(...ring))
        .normalize(),
      c = lerp(ring, crown, 0.09);
    for (const k of [-1, 1]) {
      const p = [0, 1, 2, 3, 4, 5, 6].map((i) => {
        const t = i / 6;
        return crown.map(
          (v, j) => v + k * arms[j] * 7 * t - n.getComponent(j) * 5.2 * t * t,
        );
      });
      pipe(M.iron, p, 0.5, 14);
      blob(M.iron, p[5], 0.7, 0.7, 1.1);
      const e = (t) => c.map((v, j) => v + k * t * stock[j] * 9.5);
      tube(dark, c, e(1), 1.05, 0.6, 4);
      for (const t of [0.25, 0.55, 0.85])
        tube(M.iron, e(t), e(t + 0.03), 1.05 - 0.42 * t);
    }
    const g = new T.TorusGeometry(1.3, 0.2, 6, 18);
    g.translate(ring[0], ring[2], ring[1]);
    put(M.iron, g);
  }
  for (const s of [1, -1]) {
    const ring = [90.6, s * (WB + 7.6), 25],
      crown = [70.5, s * (half(70.5, 17) + 3.6), 17.6];
    anchor(ring, crown, [0.08, -s * 0.5, 0.86], [0.1, s * 0.42, 0.9]);
    rope([90.8, s * (WB + 7.8), 30], [ring[0], ring[1], ring[2] + 1.2], 0.2);
    rope(side(72, CASTLE(72), s, 0.3), crown, 0.14);
  }

  // ---------- masts and rigging
  // The pole of the foremast is about 8 ft taller than measured, so that Nelson's flag flies clear above her sails.
  const fore = mast(71, 0, 76, 92, 137, 167, 190, 1.27),
    main = mast(-8.4, 2.2, 87, 103.5, 154, 188, 205, 1.35),
    miz = mast(-58.9, 3.8, 79, 88.5, 127, 149, 160, 0.9);
  const channel = (ends, z, sh, bs) => ({
    ends,
    sh,
    bs,
    at: (x, s, o = 2, dz = 0) => [x, s * (half(x, z) + o), z + dz],
  });
  const FOREYARDS = [
      [71, 44.5, 0.95],
      [124.5, 32.2, 0.7],
      [162.2, 21.5, 0.46],
      [176.6, 14.2, 0.31],
    ],
    MAINYARDS = [
      [82, 51.2, 1.05],
      [141, 36.5, 0.78],
      [182.5, 24.3, 0.52],
      [199.1, 16, 0.34],
    ];
  // The shrouds are spread so that none is in front of a gun.
  rig(
    miz,
    channel(
      [-83.4, -56],
      27.1,
      [-57.6, -59.7, -61.8, -63.9, -70.6, -72.7, -74.8],
      [-76.9, -82, -83],
    ),
    [
      [74, 33, 0.62],
      [116, 23, 0.52],
      [144.5, 16.4, 0.38],
      [155.6, 10.8, 0.26],
    ],
  );
  rig(
    main,
    channel(
      [-44, -3],
      23.3,
      [-4.5, -6.8, -9.1, -11.4, -13.7, -16, -18.3, -20.6, -22.9, -27.6, -30],
      [-32.4, -38.2, -42],
    ),
    MAINYARDS,
  );
  rig(
    fore,
    channel(
      [40, 76],
      23.1,
      [74.6, 72.2, 66, 63.9, 61.8, 55.6, 53.5, 51.4, 49.3, 47.2],
      [45.1, 43, 41],
    ),
    FOREYARDS,
  );
  // Pale lower masts. Nelson had their iron hoops painted to match, to tell his ships from the French.
  for (const m of [fore, main, miz]) {
    const k = m.size,
      z1 = m.top - 7 * k,
      r = (z) => (1.48 - (0.12 * (z - 6)) / (m.cap - 6)) * k;
    tube(cream, m.at(14), m.at(z1), r(14), r(z1), 16);
    for (let z = 26; z < z1 - 2; z += 4.4)
      tube(cream, m.at(z), m.at(z + 0.5), r(z) + 0.09 * k, r(z) + 0.09 * k, 16);
    tube(dark, m.at(z1), m.at(m.cap - 0.3), r(z1) + 0.03, r(m.cap), 16);
  }

  // ---------- bowsprit
  const BS = [84.8, 0, 21.8],
    CAPB = [133, 0, 50.5],
    JB = [160, 0, 66.5],
    FJ = [186, 0, 80.5],
    STR = [134, 0, 31],
    bow = (t) => lerp(BS, CAPB, t);
  tube(cream, bow(-0.1), bow(0.56), 1.7, 1.5, 16);
  tube(dark, bow(0.55), CAPB, 1.52, 1.25, 16);
  for (const t of [0.12, 0.22, 0.32, 0.42, 0.52])
    tube(cream, bow(t), bow(t + 0.012), 1.76, 1.75, 16);
  const above = bow(0.62);
  tube(
    M.spar,
    [above[0], 0, above[2] + 2],
    [JB[0], 0, JB[2] + 0.4],
    0.95,
    0.65,
  );
  tube(M.spar, lerp(CAPB, JB, 0.6), FJ, 0.62, 0.3);
  tube(dark, [132.6, 0, 47.6], [133.4, 0, 54], 1.2, 1.2, 6);
  tube(dark, [133.8, 0, 48], STR, 0.42, 0.24);
  for (const [t, a] of [
    [0.24, [96, 0, 15.8]],
    [0.29, [97.6, 0, 16.4]],
  ])
    for (const y of [-1, -0.4, 0.4, 1])
      rope([bow(t)[0], y * 1.7, bow(t)[2]], [a[0], y * 0.9, a[2]], 0.12);
  for (const [a, b, r] of [
    [STR, FJ, 0.08],
    [STR, JB, 0.08],
    [STR, [108, 0, 17], 0.08],
    [bow(0.97), [104, 0, 11], 0.17],
    [bow(0.8), [102, 0, 8.6], 0.16],
    [bow(0.66), [99.6, 0, 6], 0.15],
    ...[1, -1].flatMap((s) => [
      [CAPB, [88, s * 13, 21], 0.08],
      [JB, [90.6, s * (WB + 7.4), 31], 0.06],
      [FJ, [91, s * (WB + 7.8), 31.2], 0.055],
    ]),
  ])
    rope(a, b, r);
  // The yards of the spritsails, which are furled
  for (const [c, h, r] of [
    [[bow(0.76)[0], 0, bow(0.76)[2] - 2.8], 32.2, 0.64],
    [[JB[0] - 5, 0, JB[2] - 4.6], 21.5, 0.44],
  ])
    for (const s of [1, -1]) {
      const e = (t) => [c[0] + D[0] * h * t * s, D[1] * h * t * s, c[2]];
      tube(dark, e(0), e(1), r, r * 0.45);
      rope(e(0.95), [c[0] + 9, 0, c[2] + 8], 0.05);
    }

  // ---------- stays and braces
  const mainTop = [main.at(main.top, 1), fore.at(30, 2)],
    mainTopmast = [main.at(main.tm - 8, 1.5), fore.at(fore.top - 1)],
    mainTopgallant = [main.at(main.tg), fore.at(fore.tm - 8)],
    mainRoyal = [main.at(main.truck - 4, 2), fore.at(fore.tg)],
    mizTop = [miz.at(miz.top), main.at(30, -1)],
    mizTopmast = [miz.at(miz.tm - 7), main.at(main.top - 1)],
    mizTopgallant = [miz.at(miz.tg), main.at(main.cap)];
  stay(...mizTop, 0.13);
  stay(...mizTopmast, 0.09);
  stay(...mizTopgallant, 0.07);
  stay(...mainTop, 0.24);
  stay(...mainTopmast, 0.14);
  stay(...mainTopgallant, 0.09);
  stay(...mainRoyal, 0.07);
  for (const [z, b, q] of [
    [fore.top, bow(0.6), 0.22],
    [fore.top - 2, bow(0.5), 0.17],
    [fore.tm - 8, CAPB, 0.14],
    [fore.tm - 5, JB, 0.1],
    [fore.tg, FJ, 0.08],
  ])
    rope(fore.at(z, 3), b, q, 0.3);
  // Braces lead to blocks on the stays, ahead of the sails on the mast behind, so that they never go through one.
  for (const s of [1, -1]) {
    for (const [i, to] of [
      [-74, s * 20.4, 34],
      onStay(...mizTopmast, 0.36),
      onStay(...mizTopgallant, 0.3),
      miz.at(miz.truck - 2, 0, s * 0.3),
    ].entries())
      rope(
        arm(main, MAINYARDS[i][0], MAINYARDS[i][1] * 0.97, s),
        to,
        0.07,
        1.5,
      );
    for (const [i, to] of [
      onStay(...mainTop, 0.42),
      onStay(...mainTopmast, 0.42),
      onStay(...mainTopgallant, 0.36),
      onStay(...mainRoyal, 0.36),
    ].entries())
      rope(
        arm(fore, FOREYARDS[i][0], FOREYARDS[i][1] * 0.97, s),
        to,
        0.07,
        1.5,
      );
  }
  // Sheets, which hold down the corners of the lowest sails
  for (const [m, z, h, to] of [
    [fore, 37, 41.5, [40, 21, 25]],
    [main, 39, 47.5, [-46, 21, 30.6]],
  ])
    for (const s of [1, -1]) {
      const c = m.at(z, 3);
      rope(
        [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z],
        [to[0], to[1] * s, to[2]],
        0.12,
      );
    }

  // ---------- boats on the beams over the waist
  for (const [x, y, l] of [
    [19, -7.4, 34],
    [20, 0, 32],
    [21, 7.2, 28],
  ])
    boat(x, y, l, 29.6);
  for (const x of [8, 19, 30])
    box(M.spar, [x, 0, 25.8], 1.2, 2 * half(x, 25) - 1.6, 1.2);
  // The galley's chimney and the belfry
  tube(M.iron, [49, 0, CDECK(49)], [49, 0, CDECK(49) + 5], 1, 1);
  for (const y of [-1.4, 1.4])
    tube(pale, [45, y, CDECK(45)], [45, y, CDECK(45) + 6], 0.3);
  box(dark, [45, 0, CDECK(45) + 6.2], 2.4, 4, 0.5);
  blob(M.gold, [45, 0, CDECK(45) + 4.8], 0.7, 0.7, 0.8);

  // ---------- people
  for (const [x, y, z, coat, hat] of [
    // Nelson and Captain Hardy walk the quarterdeck.
    [-20, 9, QDECK, M.blue, 1],
    [-22, 11, QDECK, M.blue, 1],
    ...[-54, -57.5, -65.5, -68.5, -72].map((x) => [x, 15, PDECK, M.red, 1]),
    [-80, 11, PDECK, M.blue, 1],
    [-84, 8, PDECK, M.white],
    [-88, -4, PDECK, M.blue, 1],
    [-33, 13, QDECK, M.white],
    [-41, 8, QDECK, M.blue],
    [-12, 14, QDECK, M.white],
    [51, 12, CDECK, M.white],
    [54.5, 14, CDECK, M.blue],
    [63, 13, CDECK, M.red],
    [66, 10, CDECK, M.white],
    [74, 9, CDECK, M.blue],
    [78, 6, CDECK, M.white],
  ])
    man(x, y, z(x), coat, hat);
  for (const [m, dx, y, coat] of [
    [main, -3, 5.4, M.white],
    [main, -4.6, 3.6, M.red],
    [fore, -3, 5, M.blue],
    [miz, -2, 3.6, M.white],
  ])
    man(...m.at(m.top + 0.2, dx, y), coat);

  // ---------- sails
  square(miz, 115.3, 21, 77, 30, 7.4, 5.5, 3);
  square(miz, 143.8, 15, 118.2, 21, 5, 2.6);
  square(miz, 155, 9.6, 145.8, 14, 3.2, 1.4);
  square(main, 81, 46.5, 39, 47.5, 11.4, 6, 2);
  square(main, 140.3, 32.5, 84.5, 46.5, 12.6, 8.5, 4);
  square(main, 181.8, 22.3, 143.5, 33, 7.8, 3.8);
  square(main, 198.5, 14.6, 184.2, 21.5, 4.8, 2);
  square(fore, 70, 40.5, 37, 41.5, 8, 5, 2);
  square(fore, 123.8, 27.2, 73.6, 40, 9, 7.5, 4);
  square(fore, 161.5, 19.6, 126.6, 28.8, 5.2, 3.2);
  square(fore, 176, 12.8, 163.8, 19, 4, 1.8);
  for (const [foot, z, a, b, clew, depth, sheet] of [
    [CAPB, 129, 0.05, 0.8, [90, 13, 43], 7, []],
    [JB, 132, 0.04, 0.86, [106, 15, 50], 8, []],
    [FJ, 167, 0.05, 0.7, [128, 17, 62], 7, [[112, 26, 48]]],
  ]) {
    const head = fore.at(z, 3);
    triangle(lerp(foot, head, a), lerp(foot, head, b), clew, depth, [
      ...sheet,
      [80, 20, 30.4],
    ]);
  }
  {
    const sw = rad(11),
      d = [-cos(sw), sin(sw)],
      j = miz.at(44, -1.4),
      th = miz.at(69, -1.4),
      pk = [th[0] + d[0] * 43, th[1] + d[1] * 53, 95],
      ce = [j[0] + d[0] * 60, j[1] + d[1] * 60, 48];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(th, j, v), lerp(pk, ce, v), u),
          w =
            6 *
              4 *
              u *
              (1 - u) *
              sin(PI * (0.15 + 0.7 * v)) *
              (1 + 0.05 * sin(t * rate(1))) +
            u * (1 - u) * 0.7 * sin(9 * u + 5 * v - t * rate(3));
        return [p[0], p[1] + w, p[2] + 2.4 * 4 * u * (1 - u) * v ** 4];
      },
      26,
      22,
      54,
      42,
      2,
      false,
    );
    const end = lerp(th, pk, 1.06),
      boom = miz.at(42.4, -1),
      tip = lerp(boom, [ce[0], ce[1], 46.6], 1.12);
    tube(M.spar, miz.at(68.8, 0), end, 0.72, 0.4);
    tube(dark, boom, tip, 0.86, 0.5);
    for (const t of [0.5, 0.97]) rope(miz.at(miz.cap), lerp(th, pk, t), 0.08);
    rope(ce, [ce[0] - 0.6, ce[1], 46.6], 0.1);
    rope(lerp(boom, tip, 0.66), [-97, 3, 36.6], 0.12);
    rope(tip, miz.at(miz.cap), 0.07);
    rope([pk[0] - 1, pk[1] + 0.8, pk[2]], tip, 0.045);
    flags.push({
      // Far enough out that it never touches the sail
      at: [pk[0] - 2.6, pk[1] + 2, pk[2] - 0.6],
      l: 34,
      h: 18.5,
      amp: 2,
      paint: ensign,
    });
  }
  // A vice-admiral of the White flew St George's cross at the fore.
  flags.push({
    at: [fore.at(190)[0] + 2, 0, 189.4],
    l: 13.5,
    h: 9,
    amp: 0.9,
    paint: george,
  });

  function george(g, W, H, k = 0.17) {
    g.fillStyle = '#e8e0cc';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#9c2a22';
    g.fillRect(W / 2 - (H * k) / 2, 0, H * k, H);
    g.fillRect(0, H / 2 - (H * k) / 2, W, H * k);
  }
  /** The White Ensign, with the Union flag of 1801 */
  function ensign(g, W, H) {
    george(g, W, H, 0.13);
    const red = '#9c2a22',
      white = '#e8e0cc',
      w = W / 2 - H * 0.065,
      h = H / 2 - H * 0.065,
      l = Math.hypot(w, h) / 2;
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.fillStyle = '#1d2f52';
    g.fillRect(0, 0, w, h);
    // From the middle to a corner, moved sideways by off
    const spoke = (x, y, off, col, width) => {
      const n = [((-y * h) / 2 / l) * off * h, ((x * w) / 2 / l) * off * h];
      g.strokeStyle = col;
      g.lineWidth = h * width;
      g.beginPath();
      g.moveTo(w / 2 + n[0], h / 2 + n[1]);
      g.lineTo(w / 2 + x * w * 0.55 + n[0], h / 2 + y * h * 0.55 + n[1]);
      g.stroke();
    };
    for (const [off, col, width] of [
      [0, white, 0.2],
      [-0.033, red, 0.067],
    ])
      for (const [x, y] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ])
        spoke(x, y, off, col, width);
    for (const [col, k] of [
      [white, 0.34],
      [red, 0.2],
    ]) {
      g.fillStyle = col;
      g.fillRect(w / 2 - (h * k) / 2, 0, h * k, h);
      g.fillRect(0, h / 2 - (h * k) / 2, w, h * k);
    }
    g.restore();
  }
  return kit.finish();
}
