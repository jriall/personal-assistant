// The Cutty Sark as the tea clipper of 1869 to 1880, before her masts were cut
// down. The heights of the yards, the sails' curves and the running rigging are
// estimates.
//
// Sources:
// - Heights of the masts and lengths of the yards: the 1869 figures from Basil
//   Lubbock, The Log of the Cutty Sark, tabulated by John Sankey
//   (johnsankey.ca/cuttysark.html).
// - Hull 212.5 ft long and 36 ft wide; bulwarks, raised quarterdeck,
//   deckhouses, boats and sails: her owner Jock Willis's specification
//   (johnsankey.ca/willis.html).
// - Colours: Lubbock's account of her paint, on the same site. White lower
//   masts, bowsprit and doublings (where two parts of a mast overlap), black
//   upper masts and yards, and a bottom of dull brass-coloured metal, not
//   copper.
// - Where the masts stand, the sheer of the hull, stern and carving:
//   photographs of her under sail, at Dartmouth and in Sydney (State Library
//   Victoria H91.250-164 and H99.220-1039, and "Cutty Sark - waiting in Sydney
//   Harbour" on commons.wikimedia.org), so these are measured less exactly.
// - Figurehead: the witch Nannie in her short shift, the "cutty sark", holding
//   the tail of Tam o' Shanter's mare. The gilt shirt at the main masthead is
//   her weathervane.
import * as T from 'three';
import { createKit, curve, lerp, pace, rad, up } from './kit.js';
import { clamp, createFittings, painter, redEnsign } from './fittings.js';
const { sin, cos, PI, max, min } = Math;

/** How big she is beside HMS Surprise. */
export const size = 1.36;
/** How much higher she rides, so that the sea does not hide her brass-coloured bottom. */
export const ride = 2.4;
export const centre = 27;
export const height = 78;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 91.5,
  stern: -91.8,
  hull: `float hull(float x) { return x > 8. ? 18.*pow(max(0.,1.-pow(min(1.,(x-8.)/83.55),1.9)),1.22) : 18.*pow(max(0.,1.-pow(clamp((-14.-x)/77.8,0.,1.),1.75)),1.05); }`,
};

// ---------- lines of the hull
const stem = curve([
  [-12, 82],
  [-6, 88],
  [0, 91.5],
  [5, 94],
  [10, 97.2],
  [15, 102],
  [19, 107.5],
]);
const stern = (z) =>
  z > 11
    ? -107 - max(0, z - 13) * 0.1
    : z > 3
      ? -107 + (11 - z) * 1.75
      : -93 + (3 - z) * 0.4;
function half(x, z) {
  const zz = max(0, min(20, z)),
    b =
      (18 - 0.022 * max(0, zz - 4) ** 1.8) *
      (z < 0 ? max(0.1, 1 - (z / 22) ** 2) : 1);
  if (x > 8) {
    const u = clamp((x - 8) / (stem(zz) + 0.05 - 8));
    return b * max(0, 1 - u ** (1.9 + 0.05 * zz)) ** (1.22 - zz * 0.027);
  }
  if (x < -14) {
    const w = clamp((-14 - x) / (-14 - stern(zz))),
      q = clamp((zz - 2) / 8);
    return b * max(0, 1 - w ** (1.75 + 1.1 * q)) ** (1.05 - 0.58 * q);
  }
  return b;
}
const RAIL = curve([
    [-107, 15.8],
    [-75, 13.6],
    [-35, 12.2],
    [0, 12.1],
    [40, 13.3],
    [75, 15.9],
    [106, 19.2],
  ]),
  SHEER = up(RAIL, -4.4),
  DECK = up(RAIL, -4.6),
  POOP = up(RAIL, -0.4),
  CASTLE = up(RAIL, -0.2),
  METAL = (x) => 2.6 + 0.9 * clamp((x - 40) / 50) + 0.5 * clamp((-60 - x) / 40);
const POOPEND = -60,
  FORE = 84;

function planking() {
  const p = painter(-112, 112, -12, 22, '#171719'),
    { band, rule, planks, h } = p;
  p.sheets(5, [120, 98, 50]);
  band(METAL, () => 24, '#19191b');
  const top = up(RAIL, 0.2);
  planks(METAL, SHEER, 9, { vary: 0.45, seam: 0.4, length: 24 });
  planks(SHEER, top, 4, { vary: 0.35, seam: 0.35, length: 24 });
  rule(METAL, 'rgba(170,150,96,.55)', 3);
  rule(SHEER, '#f0f0f0', 8, -112, 112, h);
  p.weather(1, 15, 900, 0.7);
  p.salt(2.4, 7, 0.12);
  return p;
}

export function build(uni, rate = pace()) {
  const plank = planking(),
    uv = plank.uv;
  const kit = createKit({
    uni,
    side: (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z],
    hull: plank.done(),
    brace: rad(25),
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
    man,
    sail,
    square,
    triangle,
  } = kit;
  const { side, wall, strip, deck, bulkhead, onSide, loft, clinker, anchor } =
    createFittings(kit, { half, stem, stern });
  const paint = (color, roughness = 0.6) =>
    new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });
  const teak = paint('#84521f', 0.45),
    white = paint('#ddd7c8', 0.5),
    roof = paint('#a89a7c', 0.85),
    brown = paint('#4a3524');

  // ---------- hull
  for (const s of [1, -1]) {
    wall(M.hull, s, () => -11, SHEER, { cols: 170, rows: 34, uv });
    wall(M.hull, s, SHEER, RAIL, { cols: 120, rows: 6, uv });
    wall(white, s, DECK, RAIL, { a: POOPEND, e: FORE, o: -0.45, cols: 60 });
    // The teak rail, and two gilt lines
    strip(teak, s, up(RAIL, 0.12), 0.42, 0.34, { inner: -0.8, cols: 120 });
    strip(M.gold, s, up(RAIL, -0.6), 0.26, 0.12, { cols: 120 });
    strip(M.gold, s, SHEER, 0.32, 0.16, { cols: 120 });
    // Frames inside the bulwark
    for (let x = -56; x < FORE; x += 6)
      box(
        teak,
        [x, s * (half(x, RAIL(x)) - 0.95), RAIL(x) - 2.2],
        0.45,
        0.7,
        4.2,
      );
    // The white rail of the poop
    const top = [];
    for (let x = -104.6; x <= POOPEND + 0.1; x += 2.97) {
      const p = side(x, RAIL(x) + 0.3, s, -0.4);
      tube(white, p, [p[0], p[1], p[2] + 3.2], 0.13, 0.11, 6);
      top.push([p[0], p[1], p[2] + 3.2]);
    }
    pipe(teak, top, 0.24, 60);
    pipe(
      white,
      top.map((p) => [p[0], p[1], p[2] - 1.6]),
      0.07,
      60,
    );
  }
  // The rail round the stern
  {
    const x = -105.6,
      w = half(x, 15);
    for (let y = -w; y <= w + 0.01; y += w / 3)
      tube(white, [x, y, RAIL(x)], [x, y, RAIL(x) + 3.4], 0.13, 0.11, 6);
    tube(teak, [x, -w, RAIL(x) + 3.5], [x, w, RAIL(x) + 3.5], 0.24);
  }
  grid(
    M.hull,
    (u, v) => {
      const z = -11 + (RAIL(-107) + 11) * v,
        x = stern(z);
      return [x, half(x + 0.01, z) * (2 * u - 1), z];
    },
    8,
    30,
    uv,
  );
  deck(POOP, -999, POOPEND);
  deck(DECK, POOPEND, FORE, 0.45);
  deck(CASTLE, FORE, 999);
  bulkhead(white, POOPEND, DECK(POOPEND), POOP(POOPEND));
  bulkhead(white, FORE, DECK(FORE), CASTLE(FORE));
  for (const [x, f] of [
    [POOPEND, POOP],
    [FORE, CASTLE],
  ]) {
    box(teak, [x, 0, f(x) + 0.05], 0.7, 2 * half(x, 14) - 0.6, 0.35);
    for (const y of [-7, 0, 7])
      box(teak, [x + (f === POOP ? 0.2 : -0.2), y, f(x) - 2.3], 0.3, 2.4, 3.8);
  }
  // Ports that let water off the deck
  for (let x = -50; x < 80; x += 13) {
    const z = RAIL(x) - 3.1;
    onSide(M.iron, x, z, 2.9, 1.6, 0.03);
    onSide(M.black, x, z, 2.5, 1.2, 0.08);
  }
  // The rudder
  box(M.black, [-95, 0, 1], 4, 0.8, 13);

  // ---------- carving
  const carve = (pts, r = 0.13) =>
    pipe(
      M.gold,
      pts.map(([x, z]) => side(min(x, stem(z) - 0.1), z, 1, 0.12)),
      r,
      pts.length * 5,
    );
  const curl = (x, z, k, turn = 1) =>
    carve(
      Array.from({ length: 15 }, (_, t) => [
        x + k * 1.5 * (1 - t / 17) * cos(turn * t * 0.75),
        z + k * (1 - t / 17) * sin(turn * t * 0.75),
      ]),
      0.12,
    );
  for (let i = 0; i < 7; i++) {
    const x = -104.6 + i * 3.4,
      z = SHEER(x) - 1.7;
    curl(x, z, 0.95, i % 2 ? 1 : -1);
    carve([
      [x - 1.6, z - 0.5],
      [x + 0.2, z + 1],
      [x + 2, z + 0.4],
    ]);
  }
  carve(
    [
      [-104, SHEER(-104) - 3],
      [-97, SHEER(-97) - 3.1],
      [-86, SHEER(-86) - 2.4],
      [-78, SHEER(-78) - 0.4],
    ],
    0.16,
  );
  for (let i = 0; i < 8; i++) {
    const x = 78.5 + i * 2.5;
    curl(x, RAIL(x) - 3, 0.45 + 0.06 * i, i % 2 ? 1 : -1);
  }
  for (const s of [1, -1])
    for (const [z0, x0, z1, r] of [
      [-1.9, 74, 17.3, 0.2],
      [-4.2, 78, 15.1, 0.17],
    ]) {
      const e = stem(z1),
        pts = [];
      for (let x = x0; x < e - 5; x += 3)
        pts.push(side(x, RAIL(x) + z0, s, 0.2));
      pipe(
        M.gold,
        [...pts, [e + 0.6, s * 1.1, z1 - 0.3], [e + 3.6, s * 0.5, z1 + 0.3]],
        r,
        50,
      );
    }

  // ---------- the stem, and the figurehead
  {
    const shape = new T.Shape();
    [
      [stem(-10) - 1, -10],
      [stem(-6) + 0.2, -6],
      [stem(0) + 0.3, 0],
      [stem(6) + 0.4, 6],
      [stem(9) + 0.9, 9],
      [stem(12) + 2.2, 12],
      [stem(14) + 3.8, 14],
      [106.6, 15.2],
      [107, 16.8],
      [104, 18],
      [stem(12) - 1, 12],
      [stem(6) - 1, 6],
      [stem(0) - 1, 0],
      [stem(-10) - 3, -10],
    ].forEach((p, i) => shape[i ? 'lineTo' : 'moveTo'](...p));
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.7,
      bevelEnabled: true,
      bevelSize: 0.12,
      bevelThickness: 0.15,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.35);
    put(M.black, g);
  }
  {
    // The witch Nannie in her short shift, the "cutty sark", with the tail of Tam o' Shanter's mare in her hand
    const body = (pts, r, m = white) => pipe(m, pts, r, 14),
      hairy = paint('#4f3a26', 0.9);
    // From her knees to her neck, with the short shift flaring at its hem
    loft(white, [
      [105.7, 0, 13.9, 1.35, 1.0],
      [106.9, 0, 14.7, 1.2, 0.95],
      [108, 0, 15.5, 1.05, 0.85],
      [109.2, 0, 16.5, 0.78, 0.66],
      [110.2, 0, 17.4, 0.95, 0.86],
      [111, 0, 18.1, 1.05, 0.62],
      [111.5, 0, 18.6, 0.42, 0.4],
      [111.9, 0, 19, 0.34, 0.34],
    ]);
    for (const [y, dx, dz] of [
      [0.55, 0, 0],
      [-0.5, 0.5, -0.5],
    ])
      loft(white, [
        [102.2 + dx, y, 12.6 + dz, 0.16, 0.14],
        [103 + dx, y, 12.9 + dz, 0.24, 0.28],
        [104.4 + dx, y, 13.3 + dz, 0.36, 0.4],
        [106.4, y, 14.4, 0.5, 0.5],
      ]);
    blob(white, [112.35, 0, 19.55], 0.5, 0.48, 0.66, -0.5);
    blob(white, [112.85, 0, 19.35], 0.16, 0.13, 0.14);
    loft(hairy, [
      [112.7, 0, 20.1, 0.3, 0.14],
      [112.1, 0, 20.2, 0.6, 0.36],
      [111.4, 0, 19.8, 0.62, 0.5],
      [110.4, 0, 19.3, 0.5, 0.34],
      [109.2, 0.1, 18.9, 0.34, 0.24],
      [108, 0, 18.1, 0.14, 0.1],
    ]);
    loft(white, [
      [110.7, 0.9, 18.1, 0.3, 0.32],
      [112.4, 1.25, 18, 0.26, 0.27],
      [114.2, 1.2, 18.4, 0.22, 0.23],
      [116, 1, 18.9, 0.18, 0.19],
      [117.2, 0.9, 19.2, 0.22, 0.2],
    ]);
    loft(white, [
      [110.6, -0.9, 18, 0.3, 0.32],
      [111.8, -1.4, 17, 0.26, 0.27],
      [113.2, -1.3, 16.8, 0.2, 0.2],
      [114.2, -1.1, 17.2, 0.18, 0.18],
    ]);
    const hair = paint('#77736a', 0.95);
    for (const d of [-0.18, 0, 0.18])
      body(
        [
          [117.2, 0.9 + d, 19.8],
          [117.7, 0.9 + d, 18.6],
          [117.3 + d, 0.9 + d, 17],
          [117.8 + d, 0.9, 15.4],
        ],
        0.17,
        hair,
      );
  }

  // ---------- anchors, hung from the catheads
  for (const s of [1, -1]) {
    const y = half(84, 17),
      tip = [86, s * (y + 4.2), 19.4];
    tube(white, [83.6, s * (y - 1.5), 17.6], tip, 0.6, 0.52, 4);
    const ring = [85.4, s * (y + 3.8), 16],
      crown = [74, s * (half(74, 15) + 1.6), 15.2];
    rope(tip, ring, 0.13);
    rope(side(75, RAIL(75), s, 0.3), crown, 0.12);
    anchor(ring, crown, s, M.iron);
    // Hawse holes
    const x = 90.5,
      z = RAIL(x) - 6.4,
      h = half(x, z);
    tube(
      M.iron,
      [x, s * (h - 0.4), z],
      [x + 0.1, s * (h + 0.22), z],
      0.95,
      0.85,
    );
    tube(M.hole, [x, s * h, z], [x + 0.1, s * (h + 0.25), z], 0.55);
  }

  // ---------- on deck
  function house(x0, x1, w, z0, z1) {
    const x = (x0 + x1) / 2,
      l = x1 - x0,
      z = (z0 + z1) / 2,
      h = z1 - z0;
    box(white, [x, 0, z], l, 2 * w, h);
    box(teak, [x, 0, z1 + 0.1], l + 1, 2 * w + 1, 0.35);
    box(roof, [x, 0, z1 + 0.32], l + 0.6, 2 * w + 0.6, 0.14);
    const n = Math.round(l / 4);
    for (let i = 0; i < n; i++) {
      const c = x0 + (l * (i + 0.5)) / n;
      box(teak, [c, 0, z], l / n - 1.1, 2 * w + 0.16, h - 1.7);
      if (i % 2) {
        box(M.gold, [c, 0, z + h * 0.16], 1.5, 2 * w + 0.24, 1.5);
        box(M.glass, [c, 0, z + h * 0.16], 1.2, 2 * w + 0.32, 1.2);
      }
    }
    for (const y of [-w / 2, w / 2])
      box(teak, [x, y, z - 0.3], l + 0.16, 2.3, h - 1.4);
  }
  house(26, 42, 6.5, DECK(34), 16);
  house(-32, -13, 6.5, DECK(-22), 15.6);
  house(-88, -70, 7, POOP(-79), 18.4);
  box(M.glass, [-79, 0, 19], 8, 4, 0.8);
  for (const x of [-29, -16, 30, 38]) {
    box(white, [x, 0, 17.1], 0.8, 25.4, 0.6);
    for (const s of [-1, 1])
      tube(white, [x, s * 12.4, DECK(x)], [x, s * 12.4, 17], 0.32);
  }
  for (const s of [-1, 1]) {
    clinker(-22.5, s * 8.2, 20.4, 24, 6.4, 3, M.white, M.black);
    clinker(34, s * 8.2, 20.4, 22, 6.2, 3, M.white, M.black);
  }
  for (const [x, l, w] of [
    [8, 11, 9],
    [60, 7, 7],
    [-43, 8, 8],
  ]) {
    const z = DECK(x);
    box(teak, [x, 0, z + 0.8], l, w, 1.6);
    box(roof, [x, 0, z + 1.7], l - 0.6, w - 0.6, 0.25);
  }
  // Rails for belaying ropes round each mast, the capstan, the wheel and its box
  for (const [x, z] of [
    [49, DECK(49)],
    [-6, DECK(-6)],
    [-55, DECK(-55)],
  ])
    for (const s of [-1, 1]) {
      box(teak, [x - 3, s * 3.2, z + 3], 6, 0.5, 0.35);
      for (const d of [-5.6, -0.4])
        tube(teak, [x + d, s * 3.2, z], [x + d, s * 3.2, z + 3], 0.28);
      for (let d = -5; d < -0.6; d += 0.8)
        tube(
          M.gold,
          [x + d, s * 3.2, z + 2.5],
          [x + d, s * 3.2, z + 3.7],
          0.09,
        );
    }
  tube(teak, [90, 0, CASTLE(90)], [90, 0, CASTLE(90) + 3], 1.2, 0.9);
  tube(M.gold, [90, 0, CASTLE(90) + 3], [90, 0, CASTLE(90) + 3.6], 1.3);
  {
    const z = POOP(-97) + 3;
    box(teak, [-99, 0, POOP(-99) + 1.6], 3.6, 3, 3.2);
    const g = new T.TorusGeometry(2.1, 0.15, 6, 24);
    g.rotateY(PI / 2);
    g.translate(-96.6, z, 0);
    put(teak, g);
    for (let k = 0; k < 8; k++) {
      const a = (PI * k) / 4;
      tube(
        teak,
        [-96.6, 0, z],
        [-96.6, 2.7 * cos(a), z + 2.7 * sin(a)],
        0.1,
        0.07,
        6,
      );
    }
    tube(M.gold, [-92.6, 0, POOP(-92)], [-92.6, 0, POOP(-92) + 3.6], 0.6, 0.5);
    blob(M.gold, [-92.6, 0, POOP(-92) + 3.9], 0.7, 0.7, 0.7);
  }

  // ---------- masts and rigging
  const fore = mast(49, 2.5, 69.7, 81, 105.8, 122, 138, 1.05),
    main = mast(-6, 3.2, 73, 84.5, 112.7, 132, 154, 1.08),
    miz = mast(-55, 3.8, 63.8, 74, 92.3, 104, 117, 0.86);
  // Her shrouds are fastened inside the rail.
  const chains = (sh, bs) => {
    const all = [...sh, ...bs];
    return {
      ends: [min(...all) - 1, max(...all) + 1],
      sh,
      bs,
      at: (x, s, o = 0, dz = 0) => [
        x,
        s * (half(x, RAIL(x)) - 0.25 + o * 0.1),
        RAIL(x) + 0.3 + dz,
      ],
    };
  };
  const MAIN = [
      [68.6, 39, 0.84],
      [85, 34, 0.68],
      [105.5, 32, 0.6],
      [124.5, 24, 0.46],
      [138.6, 19, 0.34],
      [149.6, 15.6, 0.27],
    ],
    HEAD = [
      [65.6, 39, 0.84],
      [81.2, 34, 0.68],
      [99.6, 32, 0.6],
      [117, 24, 0.46],
      [131, 19, 0.34],
    ],
    MIZ = [
      [60, 30, 0.68],
      [74, 27, 0.56],
      [88.5, 24, 0.5],
      [102, 19.6, 0.38],
      [112.6, 16.5, 0.28],
    ];
  const style = {
    lower: white,
    upper: M.black,
    yard: M.black,
    hoops: false,
    ledge: false,
  };
  rig(miz, chains([-57.6, -60, -62.4, -64.8], [-68, -70.4]), MIZ, style);
  rig(
    main,
    chains([-8.8, -11.6, -14.4, -17.2, -20], [-23.4, -26, -28.6]),
    MAIN,
    style,
  );
  rig(fore, chains([46.6, 43.8, 41, 38.2, 35.4], [32, 29.4, 27]), HEAD, style);
  // The masts are white where two parts overlap.
  for (const m of [fore, main, miz]) {
    const k = m.size;
    tube(
      white,
      m.at(m.top - 0.6, 1.4 * k),
      m.at(m.cap + 0.5, 1.4 * k),
      0.86 * k,
    );
    tube(white, m.at(m.tm - 7 * k, 1.2 * k), m.at(m.tm, 1.2 * k), 0.72 * k);
    tube(
      white,
      m.at(m.tm - 6.4 * k, 1.9 * k),
      m.at(m.tm + 0.6, 1.9 * k),
      0.6 * k,
    );
    tube(
      white,
      m.at(m.tg - 2.5, 1.66 * k),
      m.at(m.tg + 2.5, 1.62 * k),
      0.5 * k,
      0.48 * k,
    );
  }
  {
    // A gilt shirt is her weathervane.
    const [x, , z] = main.at(154.4, 1.5),
      shape = new T.Shape();
    tube(M.iron, [x, 0, z], [x, 0, z + 2], 0.12);
    [
      [0.2, 4.6],
      [1, 4.6],
      [1.35, 4.25],
      [1.7, 4.6],
      [2.5, 4.6],
      [3.5, 3.8],
      [2.9, 3.2],
      [2.45, 3.55],
      [2.6, 1.6],
      [0.1, 1.6],
      [0.25, 3.55],
      [-0.2, 3.2],
      [-0.8, 3.8],
    ].forEach(([a, b], i) =>
      shape[i ? 'lineTo' : 'moveTo'](a * 1.1 - 0.2, b * 1.1),
    );
    const g = new T.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: false });
    g.rotateY(rad(-20));
    g.translate(x, z, 0);
    put(M.gold, g);
  }

  // ---------- bowsprit
  const bs = (t) => [98 + 30 * t, 0, 18.6 + 9.6 * t],
    jb = (t) => lerp([119, 0, 27], [168, 0, 43.6], t),
    striker = [127.4, 0, 14];
  tube(white, bs(-0.25), bs(1), 1.3, 1.05, 16);
  tube(M.spar, jb(0), jb(0.95), 0.72, 0.42);
  tube(white, jb(0.94), jb(1), 0.44, 0.3);
  box(M.iron, bs(0.99), 1, 2, 3.4);
  tube(white, [127.2, 0, 26.8], striker, 0.36, 0.24);
  for (const [a, b, r] of [
    [bs(0.97), [98, 0, 9.4], 0.16],
    [striker, [102, 0, 12.4], 0.1],
    [striker, jb(0.62), 0.09],
    [striker, jb(0.97), 0.09],
    ...[1, -1].flatMap((s) => [
      [bs(0.97), side(88, RAIL(88) - 0.4, s, 0.2), 0.09],
      [jb(0.62), [86, s * (half(84, 17) + 4), 19.4], 0.07],
      [jb(0.97), [86, s * (half(84, 17) + 4), 19.4], 0.07],
    ]),
  ])
    rope(a, b, r);
  // The net under the jibboom
  for (const s of [1, -1])
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      rope(
        jb(0.2 + 0.7 * t),
        lerp(bs(0.97), jb(0.97), t).map((q, k) =>
          k === 1 ? s * 3.4 * (1 - t) : k === 2 ? q - 1.6 : q,
        ),
        0.035,
      );
    }

  // ---------- stays and braces
  const mainTop = [main.at(73.4, 1.3), fore.at(14, 1.6)],
    mainTopmast = [main.at(110, 1.4), fore.at(71, -1)],
    mainTopgallant = [main.at(128.6, 1), fore.at(104, -0.6)],
    mainRoyal = [main.at(142, 1), fore.at(121, -0.4)],
    mainSky = [main.at(153, 1), fore.at(135, -0.3)],
    mizTop = [miz.at(64.6, 1), main.at(15, -1.5)],
    mizTopmast = [miz.at(92.4, 1), main.at(72, -1)],
    mizTopgallant = [miz.at(105.4, 1), main.at(88, -0.8)],
    mizRoyal = [miz.at(115.4, 1), main.at(111, -0.6)];
  stay(...mizTop, 0.13);
  stay(...mizTopmast, 0.1);
  stay(...mizTopgallant, 0.08);
  stay(...mizRoyal, 0.06);
  stay(...mainTop, 0.18);
  rope(...mainTopmast, 0.13);
  stay(...mainTopgallant, 0.09);
  stay(...mainRoyal, 0.07);
  stay(...mainSky, 0.06);
  const heads = [
    [70.2, bs(0.4), 0.18],
    [103.6, bs(0.98), 0.13],
    [105.6, jb(0.62), 0.1],
    [121.4, jb(0.95), 0.09],
    [135.4, jb(0.99), 0.07],
  ];
  for (const [z, b, q] of heads) rope(fore.at(z, 2), b, q, 0.3);
  for (const s of [1, -1]) {
    for (const [i, to] of [
      [-46, s * 17.4, RAIL(-46) + 0.4],
      onStay(...mizTopmast, 0.62),
      onStay(...mizTopmast, 0.42),
      onStay(...mizTopgallant, 0.4),
      onStay(...mizRoyal, 0.4),
      miz.at(116, 0, s * 0.3),
    ].entries())
      rope(arm(main, MAIN[i][0], MAIN[i][1] * 0.97, s), to, 0.07, 1.4);
    for (const [i, to] of [
      onStay(...mainTop, 0.42),
      lerp(...mainTopmast, 0.26),
      lerp(...mainTopmast, 0.26),
      onStay(...mainTopgallant, 0.42),
      onStay(...mainRoyal, 0.42),
    ].entries())
      rope(arm(fore, HEAD[i][0], HEAD[i][1] * 0.97, s), to, 0.07, 1.4);
    for (const [i, z] of [56, 69, 79, 104, 122].entries())
      rope(
        arm(miz, MIZ[i][0], MIZ[i][1] * 0.97, s),
        main.at(z, -1, s * 0.5),
        0.06,
        1,
      );
  }

  // ---------- people
  for (const [x, y, z, coat, hat] of [
    [-94.6, 1, POOP(-95), M.white],
    [-90, 8, POOP(-90), M.blue, 1],
    [-66, 10, POOP(-66), M.black, 1],
    [-47, 12, DECK(-47), M.white],
    [3, 11.6, DECK(3), M.blue],
    [18, 13, DECK(18), M.white],
    [66, 9, DECK(66), brown],
    [92, 5, CASTLE(92), M.blue],
    [87, -3, CASTLE(87), M.white],
  ])
    man(x, y, z, coat, hat);

  // ---------- sails
  /** A sail under each yard, spread to the yard below. */
  const suit = (m, yards, foot) =>
    yards.forEach(([z, h], i) => {
      const zb = i ? yards[i - 1][0] + 1.3 : foot,
        hb = (i ? yards[i - 1][1] : yards[0][1]) * 0.92,
        d = z - zb;
      square(
        m,
        z - 0.7,
        h * 0.9,
        zb,
        hb,
        min(8, d * 0.3 + 1.2),
        min(5.4, d * 0.19),
        i === 2 ? 2 : 0,
      );
    });
  suit(miz, MIZ, 26);
  suit(main, MAIN, 26.5);
  suit(fore, HEAD, 27.5);
  // Sheets, which hold down the corners of the lowest sails
  for (const [m, z, h, to] of [
    [fore, 27.5, 35.9, [14, 17.6, RAIL(14)]],
    [main, 26.5, 35.9, [-38, 17.2, RAIL(-38)]],
    [miz, 26, 27.6, [-84, 14.4, RAIL(-84) + 0.4]],
  ])
    for (const s of [1, -1]) {
      const c = m.at(z, 3);
      rope(
        [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z],
        [to[0], to[1] * s, to[2]],
        0.1,
      );
    }
  const on = (i, a, b) => {
    const [z, foot] = heads[i],
      head = fore.at(z, 2);
    return [lerp(foot, head, a), lerp(foot, head, b)];
  };
  triangle(
    lerp(mainTopmast[1], mainTopmast[0], 0.06),
    lerp(mainTopmast[1], mainTopmast[0], 0.72),
    [9, 13, 62],
    4,
    [[3, 18, 12.5]],
  );
  triangle(...on(1, 0.05, 0.74), [90, 12, 34], 5.4, [[66, 16.6, 16]]);
  triangle(...on(2, 0.05, 0.72), [110, 13, 39], 5.6, [
    [86, 17, 24],
    [72, 16, 16.4],
  ]);
  triangle(...on(3, 0.05, 0.64), [131, 13, 47], 5.6, [
    [100, 18, 31],
    [78, 15.4, 17.2],
  ]);
  {
    const sw = rad(13),
      d = [-cos(sw), sin(sw)],
      j = miz.at(24, -1.4),
      th = miz.at(55, -1.4),
      pk = [th[0] + d[0] * 34, th[1] + d[1] * 34, 77],
      ce = [j[0] + d[0] * 48, j[1] + d[1] * 46, 27];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(th, j, v), lerp(pk, ce, v), u),
          w =
            4.6 *
              4 *
              u *
              (1 - u) *
              sin(PI * (0.15 + 0.7 * v)) *
              (1 + 0.05 * sin(t * rate(1))) +
            u * (1 - u) * 0.5 * sin(9 * u + 5 * v - t * rate(3));
        return [p[0], p[1] + w, p[2] + 1.8 * 4 * u * (1 - u) * v ** 4];
      },
      28,
      24,
      46,
      46,
      1,
      false,
    );
    tube(white, miz.at(54.8), lerp(th, pk, 1.06), 0.5, 0.3);
    const boom = miz.at(22, -0.8),
      tip = lerp(boom, [ce[0], ce[1], 25.4], 1.08);
    tube(white, boom, tip, 0.66, 0.42);
    for (const t of [0.5, 0.97])
      rope(miz.at(miz.cap, -1), lerp(th, pk, t), 0.08);
    rope(ce, [ce[0], ce[1], 25.4], 0.1);
    rope(lerp(boom, tip, 0.86), [-98, 4, POOP(-98)], 0.12);
    rope(tip, miz.at(miz.cap - 1, -1, -1.6), 0.05);
    rope([pk[0] - 1, pk[1] + 0.7, pk[2]], tip, 0.045);
    flags.push({
      at: [pk[0] - 1.2, pk[1] + 1.2, pk[2] - 0.8],
      l: 23,
      h: 12.6,
      amp: 1.5,
      paint: redEnsign,
    });
  }
  return kit.finish();
}
