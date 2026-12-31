// Shackleton's Endurance, as she met the ice of the Weddell Sea in December
// 1914. The staysails, the sails' curves, the running rigging and where the ice
// lies are estimates.
//
// Sources:
// - Hull, decks, stem, funnel, the masts' positions and rakes: the builder's
//   drawings of 1911, when she was the Polaris, reproduced in J. Tuhkuri, "Why
//   did Endurance sink?", Polar Record 2025. 10.27 pixels of the reduced long
//   section are a foot.
// - Heights of the masts, tops, gaffs and crow's nest: Frank Hurley's broadside
//   photograph (RMG P00018), scaled by the 42 ft and 39 ft between the masts.
//   Yards: his view off the bow ("Endurance trapped in pack ice.jpg").
// - Paint, white yards, scrollwork, star, boats, the shape of the square sails:
//   Hurley's colour photograph under full sail (State Library of NSW a090012h)
//   and RMG P00004. As in his photographs the main sail is gathered to its
//   mast, clear of the funnel.
// - The ice and the blue ensign: Shackleton, South, chapters 1 and 4.
import * as T from 'three';
import {
  canvas as blank,
  createKit,
  curve,
  lerp,
  pace,
  rad,
  tex,
  up,
} from './kit.js';
import { clamp, createFittings, ensign, painter } from './fittings.js';
const { sin, cos, PI, abs, max, min } = Math;

export { packIce as surroundings } from './ice.js';
/** How big she is beside HMS Surprise. */
export const size = 0.87;
export const ride = 0.9;
export const centre = 12;
export const height = 37;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 62.6,
  stern: -63.9,
  hull: `float hull(float x) { return x > 12. ? 12.5*max(0.,1.-pow(min(1.,(x-12.)/50.65),2.)) : 12.5*max(0.,1.-pow(clamp((-20.-x)/43.9,0.,1.),1.8)); }`,
};

// ---------- lines of the hull
const stem = curve([
  [-12, 53],
  [-8, 57],
  [-3, 60],
  [0, 62.6],
  [4, 66],
  [8, 69.2],
  [12.5, 75.6],
  [15, 78],
]);
const stern = (z) =>
  z > 8.4
    ? -73
    : z > 1
      ? -73 + (8.4 - z) * 1.15
      : -64.5 + min(8, (1 - z) * 0.6);
function half(x, z) {
  const zz = max(0, min(14, z)),
    b =
      (12.5 - 0.045 * max(0, zz - 3) ** 1.5) *
      (z < 0 ? max(0.1, 1 - (z / 16) ** 2) : 1);
  if (x > 12) {
    const u = clamp((x - 12) / (stem(zz) + 0.05 - 12));
    return b * max(0, 1 - u ** (2 + zz * 0.1)) ** (1 - zz * 0.024);
  }
  if (x < -20) {
    const w = clamp((-20 - x) / (-20 - stern(zz))),
      q = clamp((zz - 1) / 4);
    return b * max(0, 1 - w ** (1.8 + 0.7 * q)) ** (1 - 0.5 * q);
  }
  return b;
}
const RAIL = curve([
    [-73, 9.8],
    [-50, 8.6],
    [-20, 7.9],
    [10, 8],
    [34, 9.3],
    [55, 10.9],
    [76, 12.9],
  ]),
  LOW = curve([
    [-73, 5.6],
    [-50, 5],
    [-20, 4.4],
    [10, 4.5],
    [34, 5.6],
    [55, 7.2],
  ]),
  POOP = curve([
    [-57, 11.9],
    [-30, 11.4],
    [-7, 11.3],
  ]),
  DECK = up(RAIL, -3.6),
  TOP = up(RAIL, 0.9),
  CASTLE = up(RAIL, 1);
const BREAK = -7,
  AFT = -57,
  FORE = 47;

function planking() {
  const p = painter(-78, 82, -9, 18, '#1d1b1a'),
    { g, planks, rule, h, X, Y } = p;
  planks(
    () => -8,
    () => 0,
    8,
    { vary: 0.8 },
  );
  planks(() => 0, RAIL, 12, { vary: 0.95, seam: 0.55, length: 22 });
  planks(RAIL, up(RAIL, 3.2), 4, { vary: 0.8, seam: 0.5, length: 20 });
  rule(RAIL, '#f0f0f0', 6, -78, 82, h);
  p.weather(1, 11, 1100, 0.9);
  // Scars from working in ice, down to the bare wood
  let q = 7;
  const next = () => (q = (q * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 260; i++) {
    const x = -62 + 124 * next(),
      z = 0.2 + 3.6 * next() ** 1.5;
    g.strokeStyle = ['rgba(150,132,108,.35)', 'rgba(120,112,100,.3)'][i % 2];
    g.lineWidth = 1 + 2.4 * next();
    g.beginPath();
    g.moveTo(X(x), Y(z));
    g.lineTo(X(x + 0.6 + 3 * next()), Y(z + 0.3 * next() - 0.15));
    g.stroke();
  }
  // Frost and salt
  p.salt(0, 5, 0.2);
  return p;
}

export function build(uni, rate = pace()) {
  const plank = planking(),
    uv = plank.uv;
  const kit = createKit({
    uni,
    side: (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z],
    hull: plank.done(),
    brace: rad(24),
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
  const white = paint('#d9d4c6', 0.5),
    cover = paint('#b5ad99', 0.95),
    teak = paint('#7c5228', 0.5),
    buff = paint('#b98848', 0.5),
    funnel = paint('#1b1a19', 0.42),
    red = paint('#7d3021', 0.6),
    brown = paint('#4a3524', 0.8),
    wool = paint('#5a5c55', 0.9);

  // ---------- hull
  for (const s of [1, -1]) {
    wall(M.hull, s, () => -8, TOP, { cols: 150, rows: 32, uv });
    wall(M.hull, s, TOP, up(RAIL, 3), { a: FORE, rows: 6, uv });
    wall(brown, s, DECK, TOP, { a: BREAK, e: FORE, o: -0.5 });
    wall(brown, s, CASTLE, up(RAIL, 3), { a: FORE, o: -0.45 });
    strip(teak, s, TOP, 0.3, 0.28, { a: BREAK, e: FORE, inner: -0.7 });
    strip(white, s, up(RAIL, 3.05), 0.3, 0.24, { a: FORE, inner: -0.6 });
    strip(white, s, RAIL, 0.5, 0.18, { cols: 120 });
    strip(white, s, LOW, 0.36, 0.12, { e: -53 });
    // The white side of the quarterdeck, and canvas round the stern
    wall(white, s, TOP, POOP, { a: AFT, e: BREAK, o: 0.02 });
    strip(teak, s, POOP, 0.26, 0.3, { a: AFT, e: BREAK, inner: -0.5 });
    wall(cover, s, TOP, up(RAIL, 3.1), { e: AFT, o: 0.02 });
    strip(teak, s, up(RAIL, 3.1), 0.24, 0.16, { e: AFT, inner: -0.3 });
    for (const x of [-52, -46, -40, -34, -22, -16, -11])
      onSide(M.glass, x, (TOP(x) + POOP(x)) / 2, 0.9, 0.9, 0.08);
    // Rails round the quarterdeck
    const top = [];
    for (let x = AFT; x <= BREAK + 0.1; x += 4.166) {
      const p = side(x, POOP(x), s, -0.3);
      tube(white, p, [p[0], p[1], p[2] + 3.1], 0.1, 0.09, 6);
      top.push([p[0], p[1], p[2] + 3.1]);
    }
    pipe(teak, top, 0.15, 50);
    for (const k of [0.33, 0.66])
      pipe(
        white,
        top.map(([x, y, z]) => [x, y, z - 3.1 * k]),
        0.05,
        50,
      );
    for (let x = -2; x < FORE; x += 5)
      box(
        brown,
        [x, s * (half(x, RAIL(x)) - 0.75), RAIL(x) - 1.2],
        0.45,
        0.6,
        4,
      );
  }
  // The rounded stern
  grid(
    M.hull,
    (u, v) => {
      const z = -8 + (TOP(-73) + 8) * v,
        x = stern(z);
      return [x, half(x + 0.01, z) * (2 * u - 1), z];
    },
    8,
    20,
    uv,
  );
  deck(DECK, BREAK, FORE, 0.5);
  deck(POOP, AFT, BREAK, 0.2);
  deck(up(RAIL, 0.6), -999, AFT, 0.3);
  deck(CASTLE, FORE, 999, 0.4);
  bulkhead(white, BREAK, DECK(BREAK), POOP(BREAK));
  bulkhead(white, AFT, RAIL(AFT), POOP(AFT));
  bulkhead(brown, FORE, DECK(FORE), CASTLE(FORE));
  for (const y of [-6.5, 6.5])
    box(teak, [BREAK + 0.15, y, DECK(BREAK) + 3], 0.3, 2.6, 5.6);
  {
    const z = POOP(BREAK),
      w = half(BREAK, 11) - 0.4;
    for (let y = -w; y <= w + 0.01; y += w / 4)
      tube(white, [BREAK, y, z], [BREAK, y, z + 3.1], 0.1, 0.09, 6);
    tube(teak, [BREAK, -w, z + 3.1], [BREAK, w, z + 3.1], 0.15);
  }
  // Ports that let water off the deck
  for (const x of [0, 8, 20, 28]) {
    onSide(M.iron, x, RAIL(x) - 1.7, 2.6, 1.2, 0.02);
    onSide(M.hole, x, RAIL(x) - 1.7, 2.1, 0.75, 0.08);
  }
  box(M.black, [-67.4, 0, 0], 4, 0.7, 11);

  // ---------- bow, with the board that carries the scrollwork
  {
    const shape = new T.Shape(),
      zs = [-9, -6, -3, 0, 3, 6, 9, 11.4];
    zs.forEach((z, i) => shape[i ? 'lineTo' : 'moveTo'](stem(z) + 0.5, z));
    for (const p of [
      [76.6, 13],
      [79, 15.2],
      [80.8, 17],
      [80.6, 17.9],
      [75.4, 16.2],
      [72.6, 14],
    ])
      shape.lineTo(...p);
    [...zs].reverse().forEach((z) => shape.lineTo(stem(z) - 1.2, z));
    const g = new T.ExtrudeGeometry(shape, {
      depth: 0.7,
      bevelEnabled: true,
      bevelSize: 0.1,
      bevelThickness: 0.12,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.35);
    put(M.iron, g);
    const line = (pts) => {
      const c = new T.CatmullRomCurve3(
        pts.map(([x, z]) => new T.Vector3(x, z, 0)),
      );
      return (u) => {
        const p = c.getPoint(u);
        return [p.x, p.y];
      };
    };
    const hi = line([
        [58.4, RAIL(58.4) - 3.5],
        [62, RAIL(62) - 2.7],
        [66, RAIL(66) - 2],
        [69, RAIL(69) - 1.4],
        [71.2, RAIL(71.2) - 0.2],
        [73, 14.2],
        [75.4, 15.8],
        [78.6, 17.2],
        [80.6, 17.8],
      ]),
      lo = line([
        [58.4, RAIL(58.4) - 3.9],
        [62, 7.4],
        [66, 7.3],
        [69.6, 7.5],
        [71, 8.4],
        [73, 10],
        [75, 11.8],
        [77.2, 13.8],
        [80.8, 17],
      ]);
    const [c, k] = blank(1024, 256);
    k.fillStyle = '#ddd5c2';
    k.fillRect(0, 0, 1024, 256);
    k.lineCap = 'round';
    const curl = (x, y, r, turn, col) => {
      k.strokeStyle = col;
      k.lineWidth = 10;
      k.beginPath();
      for (let t = 0; t < 30; t++) {
        const q = r * (1 - t / 33);
        k.lineTo(x + q * 1.1 * cos(t * 0.38) * turn, y + q * sin(t * 0.38));
      }
      k.stroke();
    };
    k.strokeStyle = '#a9782c';
    k.lineWidth = 11;
    k.beginPath();
    for (let x = 40; x < 960; x += 8)
      k.lineTo(x, 128 + 46 * sin(x / 74) * min(1, x / 260));
    k.stroke();
    for (let i = 0; i < 8; i++)
      curl(
        150 + i * 104,
        128 - 44 * sin((150 + i * 104) / 74),
        24 + 3.4 * i,
        i % 2 ? 1 : -1,
        i % 2 ? '#8f4527' : '#a9782c',
      );
    const board = new T.MeshStandardMaterial({
      map: tex(c),
      roughness: 0.6,
      side: T.DoubleSide,
    });
    for (const s of [1, -1]) {
      const at = (x, z, o = 0.16) => {
        const y = x < stem(z) - 0.2 ? half(x, z) : 0;
        return [x, s * max(0.52, y + o), z];
      };
      grid(
        board,
        (u, v) => {
          const [a, b] = [hi(u), lo(u)];
          return at(b[0] + (a[0] - b[0]) * v, b[1] + (a[1] - b[1]) * v);
        },
        60,
        8,
      );
      for (const f of [hi, lo])
        pipe(
          white,
          Array.from({ length: 24 }, (_, i) => at(...f(i / 23), 0.2)),
          0.13,
          60,
        );
      // The pole star, from when she was the Polaris
      const star = new T.Shape();
      for (let i = 0; i < 10; i++) {
        const r = i % 2 ? 0.42 : 1.05,
          a = PI / 2 + (i * PI) / 5;
        star[i ? 'lineTo' : 'moveTo'](75.6 + r * cos(a), 14.2 + r * sin(a));
      }
      const e = new T.ExtrudeGeometry(star, {
        depth: 0.2,
        bevelEnabled: false,
      });
      e.translate(0, 0, s > 0 ? 0.6 : -0.8);
      put(M.gold, e);
      // Hawse hole
      const x = 59.6,
        z = 5.6,
        y = half(x, z);
      tube(
        M.iron,
        [x, s * (y - 0.4), z],
        [x + 0.2, s * (y + 0.25), z],
        0.8,
        0.7,
      );
      tube(M.hole, [x, s * y, z], [x + 0.2, s * (y + 0.28), z], 0.45);
    }
  }
  // Iron plates that protect the bow
  for (const s of [1, -1])
    for (let z = 0; z < 7; z += 1)
      pipe(
        M.iron,
        [0, 0.5, 1].map((t) => {
          const x = stem(z) - 3.4 * (1 - t);
          return [x, s * max(0.42, half(x, z) + 0.05), z + 0.2];
        }),
        0.1,
        8,
      );

  // ---------- anchors, stowed along the bulwark
  for (const s of [1, -1]) {
    const y = half(61, 12),
      tip = [63, s * (y + 3.6), 15.6];
    tube(M.black, [60.6, s * (y - 1), 14.2], tip, 0.46, 0.4, 4);
    const ring = [60, s * (half(60, 11) + 2.4), 12.8],
      crown = [51.4, s * (half(51, 11) + 1.3), 11];
    rope(tip, ring, 0.11);
    rope(side(52, RAIL(52) + 2.8, s, 0.2), crown, 0.1);
    anchor(ring, crown, s, M.iron);
    pipe(
      M.iron,
      [
        ring,
        [61.4, s * (half(61, 9) + 1.4), 9],
        [60.6, s * (half(60, 6) + 0.8), 6.4],
        side(59.7, 5.6, s, 0.1),
      ],
      0.2,
      16,
    );
  }

  // ---------- on deck
  const windows = (x0, x1, n, w, z, m = teak) => {
    for (let i = 0; i < n; i++) {
      const x = x0 + ((x1 - x0) * i) / (n - 1);
      box(m, [x, 0, z], 2.5, 2 * w + 0.12, 2.9);
      box(M.glass, [x, 0, z], 1.9, 2 * w + 0.2, 2.3);
    }
  };
  // The deckhouse, with the galley
  box(white, [21.1, 0, 8.4], 27.3, 12, 7.8);
  box(cover, [21.1, 0, 12.4], 28.2, 12.8, 0.35);
  windows(11, 31, 5, 6, 9.4);
  for (const y of [-3, 3]) box(teak, [34.8, y, 8], 0.24, 2.4, 5.6);
  tube(M.iron, [14, -2.4, 12.4], [14, -2.4, 17], 0.45);
  // Skylights
  for (const [x, l, w] of [
    [-34.5, 8, 5],
    [-12.2, 3, 3.4],
    [-48, 5, 4.4],
  ]) {
    const z = POOP(x);
    box(teak, [x, 0, z + 0.9], l, w, 1.8);
    for (const s of [1, -1])
      grid(
        M.glass,
        (u, v) => [x + (u - 0.5) * (l - 0.5), s * (w / 2) * v, z + 2.9 - 1 * v],
        1,
        1,
      );
    grid(
      teak,
      (u, v) => [x + l / 2, (2 * u - 1) * (w / 2) * (1 - v), z + 1.8 + 1.1 * v],
      2,
      1,
    );
  }
  // The wheel, and the bridge across the quarterdeck
  {
    const z = RAIL(-64) + 0.6;
    const g = new T.TorusGeometry(1.8, 0.14, 6, 24);
    g.rotateY(PI / 2);
    g.translate(-62, z + 2.7, 0);
    put(teak, g);
    for (let k = 0; k < 8; k++) {
      const a = (PI * k) / 4;
      tube(
        teak,
        [-62, 0, z + 2.7],
        [-62, 2.4 * cos(a), z + 2.7 + 2.4 * sin(a)],
        0.09,
        0.07,
        6,
      );
    }
    box(teak, [-63.4, 0, z + 1.3], 2, 1.6, 2.6);
    tube(M.gold, [-58.6, 0, POOP(-57)], [-58.6, 0, POOP(-57) + 3], 0.5, 0.4);
    blob(M.gold, [-58.6, 0, POOP(-57) + 3.2], 0.6, 0.6, 0.6);
  }
  box(M.iron, [66.6, 0, CASTLE(67) + 1], 4, 4.4, 1.8);
  tube(
    M.iron,
    [66.6, -3.6, CASTLE(67) + 1.6],
    [66.6, 3.6, CASTLE(67) + 1.6],
    0.9,
  );
  // The funnel, with its steam pipe and stays
  const low = [-23.4, 0, 11.2],
    high = [-26, 0, 30.6],
    up1 = (t) => lerp(low, high, t);
  tube(funnel, low, high, 2.35, 2.2, 28);
  tube(funnel, up1(-0.01), up1(0.05), 2.8, 2.6, 28);
  for (const t of [0.6, 0.9, 0.985])
    tube(M.iron, up1(t), up1(t + 0.015), 2.42, 2.42, 28);
  tube(M.hole, up1(0.99), up1(1.003), 1.95, 1.95, 28);
  tube(M.gold, [-20.7, 1.4, 11.4], [-23, 1.4, 29.4], 0.28);
  for (const s of [-1, 1])
    for (const x of [-15, -36]) rope(up1(0.88), [x, s * 9.6, POOP(x)], 0.06);
  // Ventilators, whose mouths are red
  const ventilator = (x, y, h) => {
    const z = POOP(x);
    tube(white, [x, y, z], [x, y, z + h], 0.62, 0.62, 14);
    loft(
      white,
      [
        [x, y, z + h - 0.2, 0.62, 0.62],
        [x + 0.05, y, z + h + 0.7, 0.75, 0.75],
        [x + 0.6, y, z + h + 1.5, 1.05, 1.05],
        [x + 1.5, y, z + h + 1.75, 1.35, 1.35],
      ],
      18,
    );
    tube(
      red,
      [x + 1.1, y, z + h + 1.65],
      [x + 1.42, y, z + h + 1.73],
      1.2,
      1.24,
      18,
    );
  };
  ventilator(-16.8, 5.4, 4.4);
  ventilator(-16.8, -5.4, 4.4);
  ventilator(-31, 5.8, 4);
  ventilator(-31, -5.8, 4);

  // ---------- boats, hung from white davits
  for (const s of [1, -1])
    for (const [x, covered] of [
      [-26, true],
      [12, false],
    ]) {
      const y = s * 16.8,
        z = 14;
      clinker(x, y, z, 22, 5.8, 2.9, white, M.black);
      if (covered)
        grid(
          cover,
          (u, v) => {
            const k = 2 * u - 1,
              w = 2.95 * max(0, 1 - abs(k) ** 2.3) ** 0.85,
              a = PI * v;
            return [
              x + k * 11,
              y + (w + 0.1) * cos(a),
              z + 0.05 + 1.4 * abs(k) ** 2.4 + 1.3 * sin(a) * (1 - k * k),
            ];
          },
          30,
          8,
        );
      for (const u of [-8.4, 8.4]) {
        const b = half(x + u, RAIL(x + u));
        pipe(
          white,
          [
            [x + u, s * (b + 0.3), RAIL(x + u) - 0.4],
            [x + u, s * (b + 0.4), 14],
            [x + u, s * (b + 0.9), 18],
            [x + u, s * (b + 2.6), 20.2],
            [x + u, s * (b + 4.4), 19.8],
          ],
          0.24,
        );
        for (const d of [-0.12, 0.12])
          rope([x + u + d, s * (b + 4.4), 19.7], [x + u + d, y, z + 0.7], 0.05);
        blob(M.black, [x + u, s * (b + 4.4), 19.2], 0.24, 0.16, 0.36);
        blob(M.black, [x + u, y, z + 1.2], 0.24, 0.16, 0.36);
      }
    }

  // ---------- masts and rigging
  const fore = mast(36.1, 3.3, 38.5, 50, 66.5, 80, 84.5, 0.7),
    main = mast(-5.7, 4.1, 38.5, 50, 75.5, 75.5, 83.5, 0.7),
    miz = mast(-45, 4.8, 36.5, 47, 69, 69, 76, 0.6);
  const chains = (sh, bs) => {
    const all = [...sh, ...bs],
      f = up(RAIL, 1.1);
    return {
      ends: [min(...all) - 1, max(...all) + 1],
      sh,
      bs,
      at: (x, s, o = 0, dz = 0) => [
        x,
        s * (half(x, RAIL(x)) + 0.35 + o * 0.05),
        f(x) + dz,
      ],
    };
  };
  const YARDS = [
      [38, 23.5, 0.5],
      [62.5, 20.5, 0.42],
      [78, 15.5, 0.32],
    ],
    style = {
      lower: buff,
      upper: white,
      yard: white,
      hoops: false,
      ledge: false,
    };
  rig(miz, chains([-47.5, -49.7, -51.9], [-54.2]), [], {
    ...style,
    platform: false,
  });
  rig(main, chains([-8, -10.4, -12.8, -15.2], [-17.4, -19.6]), [], style);
  rig(fore, chains([34, 31.6, 29.2, 26.8], [24.6, 22.6]), YARDS, style);
  for (const m of [fore, main, miz]) {
    const k = m.size;
    tube(M.black, m.at(m.top - 3), m.at(m.cap + 0.3), 1.16 * k, 1.08 * k);
    // The topmast is varnished, and what is above it is white.
    tube(
      buff,
      m.at(m.cap, 1.4 * k),
      m.at(m.tm - (m === fore ? 0 : 6), 1.3 * k),
      0.8 * k,
      0.66 * k,
    );
  }
  {
    // The crow's nest, a barrel
    const a = main.at(68.5, 2.2),
      b = main.at(72.8, 2.2);
    tube(white, a, b, 1.5, 1.75, 18);
    tube(M.hole, lerp(a, b, 0.97), lerp(a, b, 1.004), 1.5, 1.5, 18);
    for (const t of [0.1, 0.5, 0.88])
      tube(
        M.iron,
        lerp(a, b, t),
        lerp(a, b, t + 0.05),
        1.56 + 0.22 * t,
        1.57 + 0.22 * t,
        18,
      );
  }

  // ---------- bowsprit
  const bs = (t) => [60 + 38.5 * t, 0, 14.6 + 7.4 * t];
  tube(white, bs(-0.02), bs(0.36), 1.15, 1.02, 16);
  tube(M.black, bs(0.35), bs(1), 1, 0.62, 16);
  for (const t of [0.6, 0.95]) tube(M.iron, bs(t), bs(t + 0.025), 1.08, 1.02);
  for (const [a, b, r] of [
    [bs(0.97), [stem(2.2) + 0.4, 0, 2.2], 0.1],
    [bs(0.62), [stem(1.4) + 0.4, 0, 1.4], 0.11],
    ...[1, -1].flatMap((s) => [
      [bs(0.62), side(58, RAIL(58) + 2, s, 0.2), 0.07],
      [bs(0.97), side(58, RAIL(58) + 2.2, s, 0.2), 0.07],
    ]),
  ])
    rope(a, b, r);

  // ---------- stays and braces
  const mainTop = [main.at(41.5, 1), fore.at(12.6, -1)],
    mainTopmast = [main.at(75, 1), fore.at(41, -1)],
    mainUpper = [main.at(81, 0.8), fore.at(67, -0.8)];
  stay(miz.at(38.5, 0.6), main.at(13, -1.2), 0.1);
  stay(miz.at(68, 0.6), main.at(42, -1), 0.08);
  stay(miz.at(75, 0.4), main.at(76, -0.8), 0.05);
  rope(...mainTop, 0.13);
  rope(...mainTopmast, 0.09);
  stay(...mainUpper, 0.06);
  const heads = [
    [42.2, bs(0.2), 0.13],
    [66.4, bs(0.62), 0.1],
    [81.6, bs(0.97), 0.08],
  ];
  for (const [z, b, q] of heads) rope(fore.at(z, 1.6), b, q, 0.2);
  for (const s of [1, -1])
    for (const [i, to] of [
      main.at(37, 1, s * 0.6),
      main.at(52, 1, s * 0.6),
      onStay(...mainUpper, 0.3),
    ].entries())
      rope(arm(fore, YARDS[i][0], YARDS[i][1] * 0.97, s), to, 0.055, 1);
  // Sheets, which hold down the corners of the lowest sail
  for (const s of [1, -1]) {
    const c = fore.at(19.4, 3),
      p = [c[0] + D[0] * 19.6 * s, c[1] + D[1] * 19.6 * s, 19.4];
    rope(p, [5, s * 12.4, TOP(5)], 0.085);
  }

  // ---------- people
  for (const [x, y, z, coat, hat] of [
    [-64.6, 0.6, RAIL(-64) + 0.6, brown, 1],
    [-55, 5.6, POOP(-55), M.blue, 1],
    [-51, 7.6, POOP(-51), wool],
    [-9.6, 8.4, POOP(-10), brown, 1],
    [2.6, 8.6, DECK(3), wool],
    [38.6, 8, DECK(39), brown],
    [54, 6, CASTLE(54), wool, 1],
    [58.6, 3.6, CASTLE(59), brown],
    [62, 4, CASTLE(62), M.blue],
  ])
    man(x, y, z, coat, hat);

  // ---------- sails
  square(fore, 37.4, 20.6, 19.4, 19.6, 4.4, 2.6, 1);
  square(fore, 61.9, 17.8, 39.6, 21.4, 5, 3.8, 2);
  square(fore, 77.5, 12.6, 64, 18.8, 3.4, 2.4);
  const on = (i, a, b) => {
    const [z, foot] = heads[i],
      head = fore.at(z, 1.6);
    return [lerp(foot, head, a), lerp(foot, head, b)];
  };
  triangle(
    lerp(mainTop[1], mainTop[0], 0.14),
    lerp(mainTop[1], mainTop[0], 0.9),
    [6, 8, 18.4],
    2.4,
    [[2, 11.6, TOP(2)]],
  );
  triangle(
    lerp(mainTopmast[1], mainTopmast[0], 0.06),
    lerp(mainTopmast[1], mainTopmast[0], 0.8),
    [6, 8.4, 38],
    2.8,
    [[-5, 11.6, 13.4]],
  );
  triangle(...on(0, 0.08, 0.78), [48.5, 7.6, 20.5], 2.2, [[40, 12, 11.4]]);
  triangle(...on(1, 0.05, 0.76), [57.5, 8, 22], 3, [[45, 12, 12]]);
  triangle(...on(2, 0.05, 0.66), [73, 8.4, 25], 3.2, [
    [60, 11, 18],
    [49, 11.6, 13.4],
  ]);
  /** A sail behind a mast, between a gaff and a boom */
  const gaff = (m, z, dx, dz) => {
    const sw = rad(12),
      th = m.at(z, -0.9);
    return [th, [th[0] - dx * cos(sw), th[1] + dx * sin(sw), z + dz]];
  };
  {
    const [th, pk] = gaff(miz, 37.5, 16.6, 12.6),
      j = miz.at(18.6, -0.9),
      ce = [j[0] - 27.4, 6.2, 20.4];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(th, j, v), lerp(pk, ce, v), u),
          w =
            2.6 *
              4 *
              u *
              (1 - u) *
              sin(PI * (0.15 + 0.7 * v)) *
              (1 + 0.05 * sin(t * rate(1))) +
            u * (1 - u) * 0.4 * sin(9 * u + 5 * v - t * rate(3));
        return [p[0], p[1] + w, p[2] + 1.1 * 4 * u * (1 - u) * v ** 4];
      },
      24,
      20,
      26,
      24,
      1,
      false,
    );
    tube(white, th, lerp(th, pk, 1.06), 0.38, 0.22);
    const boom = miz.at(17.4, -0.4),
      tip = lerp(boom, [ce[0], ce[1], 19.2], 1.07);
    tube(white, boom, tip, 0.44, 0.28);
    for (const t of [0.55, 0.98])
      rope(miz.at(miz.cap, -0.6), lerp(th, pk, t), 0.05);
    rope(ce, [ce[0], ce[1], 19.2], 0.07);
    rope(lerp(boom, tip, 0.86), [-68, 2.6, RAIL(-68) + 0.8], 0.08);
    rope(tip, miz.at(miz.cap, -1, -1.2), 0.045);
    rope([pk[0] - 0.7, pk[1] + 0.4, pk[2]], tip, 0.03);
    flags.push({
      at: [pk[0] - 1.8, pk[1] + 2.2, pk[2] - 0.4],
      l: 14.4,
      h: 7.6,
      amp: 0.95,
      paint: ensign('#22406f'),
    });
  }
  {
    // The main sail is gathered to its mast, clear of the funnel.
    const [th, pk] = gaff(main, 38.5, 14.8, 11.6);
    tube(white, th, lerp(th, pk, 1.04), 0.38, 0.22);
    for (const t of [0.5, 0.98])
      rope(main.at(main.cap, -0.6), lerp(th, pk, t), 0.05);
    const bun = [
      [38, 0.3],
      [34, 0.75],
      [28.6, 0.7],
      [23, 1],
      [18, 1.3],
      [14.4, 0.8],
      [13.4, 0.4],
    ];
    loft(
      cover,
      bun.map(([z, w]) => [...main.at(z, -1.1 - w, 0.5), w * 1.1, w * 1.15]),
      16,
      60,
    );
    for (const [z, w] of bun.slice(1, -1)) {
      const c = main.at(z, -0.7 - w * 0.8, 0.4),
        r = 1.15 + w;
      for (let i = 0; i < 10; i++) {
        const q = (k) => [
          c[0] + r * cos((2 * PI * k) / 10),
          c[1] + (w * 1.1 + 0.25) * sin((2 * PI * k) / 10),
          c[2] + 0.2 * cos((2 * PI * k) / 10),
        ];
        rope(q(i), q(i + 1), 0.06);
      }
    }
  }
  return kit.finish();
}
