// The Golden Hind, in which Francis Drake sailed round the world from 1577 to
// 1580. No plan or picture of her made from life survives, so this is the
// replica launched at Appledore in 1973, which was designed from what is known
// of ships of her time. The photographs do not show her sails set, so their
// shapes and the running rigging are estimates.
//
// Sources:
// - Lengths: 120 ft over all, 75 ft on the waterline and 21 ft wide (National
//   Historic Ships register, number 2589, and Wikipedia, "Golden Hinde
//   (1973)").
// - Hull's profile, masts, tops, yards, gunports and gallery: a broadside
//   photograph by the Tower of London ("Golden Hind replica.jpg" on
//   commons.wikimedia.org). 4.5 pixels are a foot.
// - Colours, windows, mouldings and the quarter gallery:
//   "Francis-drake-galleon-southwark-london-uk.jpg"; beakhead, chevrons and
//   figurehead: "Golden Hind replica, London 1.jpg", both also there. The
//   figurehead is gold here, for her name.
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
import { clamp, createFittings, george, painter } from './fittings.js';
const { sin, cos, PI, max, min } = Math;

/** How big she is beside HMS Surprise. */
export const size = 0.71;
/** How much higher she rides, so that the sea does not hide her pale bottom. */
export const ride = 1.7;
export const centre = 7;
export const height = 45;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 37.2,
  stern: -37,
  hull: `float hull(float x) { return x > 10. ? 10.6*pow(max(0.,1.-pow(min(1.,(x-10.)/27.25),2.1)),.72) : 10.6*(1.-.92*pow(clamp((-8.-x)/34.,0.,1.),3.)); }`,
};

// ---------- lines of the hull
// Above the beakhead, the forecastle ends in a flat wall.
const FRONT = 36.5,
  LOW = 11.5;
const prow = curve([
  [-9, 32],
  [-3, 36],
  [0, 37.2],
  [4, 39.4],
  [8, 42],
  [11, 44.4],
  [12, 45.2],
]);
const stem = (z) => (z <= LOW + 0.05 ? prow(z) : FRONT);
const stern = (z) =>
  z < 9
    ? -37 - max(0, z) * 0.28
    : z < 12
      ? -39.5 - (z - 9) * 1.1
      : -42.8 - (z - 12) * 0.09;
function half(x, z) {
  const zz = max(0, min(34, z));
  // The sides lean in towards the top.
  let b = 10.6 - 0.0125 * max(0, min(18, zz) - 4) ** 1.95;
  if (zz > 18) b -= (zz - 18) * 0.13;
  if (z < 0) b *= max(0.1, 1 - (z / 13) ** 2);
  if (x > 10) {
    const u = clamp((x - 10) / (prow(min(zz, 11)) + 0.05 - 10));
    return b * max(0, 1 - u ** (2.1 + 0.07 * min(zz, 12))) ** 0.72;
  }
  if (x < -8) {
    const w = clamp((-8 - x) / 34),
      q = clamp((10 - zz) / 10);
    return b * (1 - (0.3 + 0.62 * q) * w ** (2 + q));
  }
  return b;
}
const WALE = curve([
    [-42, 10.8],
    [-30, 8.6],
    [-10, 7.2],
    [10, 7.2],
    [28, 8.6],
    [44, 11.6],
  ]),
  DECK = curve([
    [-43, 16.6],
    [-30, 14.2],
    [-10, 12.2],
    [10, 11.8],
    [28, 12.6],
    [38, 13.6],
  ]),
  WAIST = up(DECK, 2.6),
  HALF = curve([
    [-24, 20.6],
    [-6, 18.4],
  ]),
  QUARTER = curve([
    [-37, 28],
    [-22, 24.6],
  ]),
  POOP = curve([
    [-43.6, 32.6],
    [-34, 30],
  ]),
  CASTLE = curve([
    [16, 19.6],
    [37, 21.6],
  ]),
  MIDDLE = curve([
    [-43, 22.6],
    [-22, 19],
  ]);
const TOPS = [
  [POOP, -999, -34.5, 3.2],
  [QUARTER, -34.5, -22, 2.4],
  [HALF, -22, -6, 1.9],
  [WAIST, -6, 16, 1.7],
  [CASTLE, 16, FRONT, 2.6],
];
const SCARLET = '#8f2a1f',
  YELLOW = '#d8a52f',
  PITCH = '#241d1a';

function planking() {
  const p = painter(-50, 50, -10, 36, PITCH),
    { g, X, Y, band, planks } = p;
  band(
    () => -12,
    () => 1.5,
    '#bdb29a',
  );
  planks(
    () => -9,
    () => 1.5,
    8,
    { vary: 0.8, seam: 0.2 },
  );
  planks(() => 1.5, WALE, 6, { vary: 0.9, seam: 0.55 });
  planks(WALE, DECK, 4, { vary: 0.9, seam: 0.55 });
  planks(DECK, up(DECK, 20), 12, { vary: 0.9, seam: 0.5 });
  p.weather(1, 30, 1000, 0.8);
  p.salt(1, 6, 0.14);
  // Red panels with gilded scrolls along the stern, and zigzags along the waist and forecastle
  for (const [f, a0, e0, d] of TOPS) {
    const a = max(-46, a0),
      e = e0;
    band(up(f, -d), up(f, 0.1), SCARLET, a, e);
    g.strokeStyle = YELLOW;
    g.lineCap = g.lineJoin = 'round';
    if (e > -5) {
      const k = Math.round((e - a) / 1.3);
      for (const [c, w] of [
        [YELLOW, 15],
        ['rgba(255,226,140,.5)', 4],
      ]) {
        g.strokeStyle = c;
        g.lineWidth = w;
        g.beginPath();
        for (let i = 0; i <= k; i++) {
          const x = a + ((e - a) * i) / k;
          g.lineTo(X(x), Y(f(x) - d * (i % 2 ? 0.82 : 0.24)));
        }
        g.stroke();
      }
      continue;
    }
    const k = Math.round((e - a) / 2.3);
    g.lineWidth = 6.5;
    for (let i = 0; i < k; i++) {
      const x = a + ((e - a) * (i + 0.5)) / k,
        m = i % 2 ? 1 : -1,
        z = f(x) - d * 0.54;
      g.beginPath();
      for (let t = 0; t < 26; t++) {
        const r = 1 - t / 29;
        g.lineTo(
          X(x + 0.98 * r * cos(t * 0.42) * m),
          Y(z + d * 0.33 * r * sin(t * 0.42)),
        );
      }
      g.stroke();
    }
  }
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
  } = kit;
  const { side, wall, strip, deck, onSide, furled, loft, clinker, anchor } =
    createFittings(kit, { half, stem, stern });
  const paint = (color, roughness = 0.6) =>
    new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });
  const pitch = paint(PITCH, 0.5),
    scarlet = paint(SCARLET, 0.6),
    yellow = paint(YELLOW, 0.5),
    oak = paint('#93683a', 0.6),
    canvas = paint('#d9ccad', 0.95),
    hind = new T.MeshStandardMaterial({
      color: '#d79f3a',
      roughness: 0.42,
      metalness: 0.25,
      side: T.DoubleSide,
    });
  /** A small picture that repeats along whatever it covers */
  const pattern = (w, h, draw) => {
    const [c, g] = blank(w, h);
    draw(g, w, h);
    const t = tex(c);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    return new T.MeshStandardMaterial({
      map: t,
      roughness: 0.55,
      side: T.DoubleSide,
    });
  };
  // Mouldings painted red and yellow by turns
  const striped = pattern(128, 64, (g, w, h) => {
    g.fillStyle = YELLOW;
    g.fillRect(0, 0, w, h);
    g.fillStyle = SCARLET;
    for (const d of [-w, 0, w]) {
      g.beginPath();
      g.moveTo(d, 0);
      g.lineTo(d + w / 2, 0);
      g.lineTo(d + w * 0.74, h);
      g.lineTo(d + w * 0.24, h);
      g.fill();
    }
  });
  const stripes = (q, u, v) => [q[0] / 1.6, v];
  const zigzag = pattern(128, 128, (g, w, h) => {
    g.fillStyle = SCARLET;
    g.fillRect(0, 0, w, h);
    g.strokeStyle = YELLOW;
    g.lineWidth = 24;
    g.beginPath();
    for (let i = -1; i < 4; i++)
      g.lineTo((i * w) / 2, h * (i % 2 ? 0.22 : 0.78));
    g.stroke();
  });
  // Small panes in lead
  const lattice = new T.MeshStandardMaterial({
    map: pattern(128, 128, (g, w) => {
      g.fillStyle = '#3d5561';
      g.fillRect(0, 0, w, w);
      g.strokeStyle = '#c9c4ae';
      g.lineWidth = 9;
      for (const s of [1, -1])
        for (const d of [-w, 0, w]) {
          g.beginPath();
          g.moveTo(d, s > 0 ? 0 : w);
          g.lineTo(d + w, s > 0 ? w : 0);
          g.stroke();
        }
    }).map,
    roughness: 0.2,
    metalness: 0.2,
    side: T.DoubleSide,
  });

  // ---------- hull
  for (const s of [1, -1]) {
    wall(
      M.hull,
      s,
      () => -9,
      () => LOW,
      { cols: 140, rows: 30, uv },
    );
    wall(M.hull, s, () => LOW, DECK, { e: FRONT, cols: 80, rows: 4, uv });
    for (const [f, a, e, d] of TOPS) {
      wall(M.hull, s, DECK, f, { a, e, cols: 30, rows: 10, uv });
      wall(oak, s, up(DECK, -1), f, { a, e, o: -0.45, cols: 30 });
      strip(striped, s, up(f, 0.1), 0.6, 0.3, {
        a,
        e,
        inner: -0.7,
        uv: stripes,
      });
      if (f !== WAIST)
        strip(striped, s, up(f, -d - 0.2), 0.5, 0.2, { a, e, uv: stripes });
    }
    strip(striped, s, WALE, 0.75, 0.3, { cols: 120, uv: stripes });
    strip(striped, s, DECK, 0.75, 0.3, { e: FRONT, cols: 120, uv: stripes });
    strip(striped, s, MIDDLE, 0.55, 0.32, { e: -22, uv: stripes });
    // Upright timbers
    const rib = (x, f0, f1, w = 0.6, o = 0.24) => {
      const q = (d, k) => (u, v) =>
        side(x + d(v), f0(x) + (f1(x) - f0(x)) * u, s, k(v));
      const flat = (v) => (v - 0.5) * w;
      grid(
        pitch,
        q(flat, () => o),
        12,
        1,
      );
      for (const e of [-w / 2, w / 2])
        grid(
          pitch,
          q(
            () => e,
            (v) => o * v,
          ),
          12,
          1,
        );
    };
    for (let i = -2; i < 17; i++) {
      const x = -32.6 + 4.1 * i;
      if (x < -42 || x > 35) continue;
      const [f, , , d] = TOPS.find(([, a, e]) => x >= a && x < e);
      rib(x, up(WALE, 0.2), up(DECK, -0.2));
      if (f !== WAIST) rib(x, up(DECK, 0.3), up(f, -d - 0.3));
    }
  }
  grid(
    M.hull,
    (u, v) => {
      const z = -9 + (POOP(-44) + 9) * v,
        x = stern(z);
      return [x, half(x, z) * (2 * u - 1), z];
    },
    8,
    30,
    uv,
  );
  box(pitch, [-39, 0, 1.5], 3, 0.7, 13);
  // Decks, and the walls between them, with zigzags along the top of each
  deck(up(DECK, -0.6), -6, 16);
  deck(up(HALF, -3), -22, -6);
  deck(up(QUARTER, -3), -34.5, -22);
  deck(up(POOP, -2.6), -999, -34.5);
  deck(up(CASTLE, -3.4), 16, FRONT);
  const across = (m, x, z0, z1, map) =>
    grid(
      m,
      (u, v) => {
        const z = z0 + (z1 - z0) * v;
        return [x, half(x, z) * (2 * u - 1), z];
      },
      8,
      2,
      map,
    );
  for (const [x, f, g, face] of [
    [-34.5, up(QUARTER, -3), POOP, 1],
    [-22, up(HALF, -3), QUARTER, 1],
    [-6, up(DECK, -0.6), HALF, 1],
    [16, up(DECK, -0.6), CASTLE, -1],
    [FRONT, () => LOW, CASTLE, 1],
  ]) {
    const z0 = f(x),
      z1 = g(x),
      w = half(x, z1);
    across(oak, x, z0, z1);
    across(zigzag, x + 0.08 * face, z1 - 2, z1, (q, u, v) => [
      (q[1] + 20) / 2.6,
      v,
    ]);
    box(striped, [x, 0, z1 + 0.1], 0.8, 2 * w, 0.5);
    for (const y of [-w * 0.45, w * 0.45])
      box(pitch, [x + 0.1 * face, y, z0 + 2.2], 0.24, 2.3, 4);
    for (const k of [-0.75, -0.2, 0.2, 0.75])
      box(
        pitch,
        [x + 0.12 * face, w * k, (z0 + z1) / 2 - 1],
        0.2,
        0.4,
        z1 - z0 - 2,
      );
  }
  // Open rails across the front of each deck of the stern
  for (const [x, g] of [
    [-34.5, POOP],
    [-22, QUARTER],
    [-6, HALF],
    [16, CASTLE],
  ]) {
    const z = g(x),
      w = half(x, z) - 0.4;
    for (let y = -w; y <= w + 0.01; y += w / 5)
      tube(oak, [x, y, z], [x, y, z + 2], 0.17);
    box(oak, [x, 0, z + 2.1], 0.5, 2 * w, 0.3);
  }

  // ---------- windows, ports and guns
  /** An arched shape against the side */
  const arch = (m, x, z, w, h, o, map) => {
    for (const s of [1, -1])
      grid(
        m,
        (u, v) => {
          const t = v * h,
            top = h - w / 2,
            k = t < top ? 1 : max(0, 1 - ((t - top) / (w / 2)) ** 2) ** 0.5;
          return side(x + (u - 0.5) * w * k, z - h / 2 + t, s, o);
        },
        8,
        14,
        map,
      );
  };
  const window = (x, z, k = 1) => {
    arch(yellow, x, z + 0.05, 2.5 * k, 3.5 * k, 0.26);
    arch(scarlet, x, z, 2 * k, 2.95 * k, 0.3);
    arch(yellow, x, z - 0.05, 1.6 * k, 2.5 * k, 0.34);
    arch(lattice, x, z - 0.05, 1.35 * k, 2.2 * k, 0.38, (q) => [
      q[0] / 0.7,
      q[2] / 0.7,
    ]);
  };
  const high = curve([
    [-42, 25.4],
    [-22, 21.2],
  ]);
  for (const x of [-40.6, -36.6]) window(x, high(x));
  for (const [x, z] of [
    [-30.4, 22.5],
    [-26.4, 21.5],
  ])
    window(x, z, 0.76);
  for (const x of [-30.5, -26.4, -20.2, -12]) window(x, DECK(x) + 2.6);
  for (const x of [-24.6, -17, -9, -0.6, 7.6, 15.8, 24]) {
    const z = WALE(x) - 2.1,
      sl = (half(x + 1, z) - half(x - 1, z)) / 2;
    onSide(oak, x, z, 2.6, 2.6, 0.02);
    onSide(M.hole, x, z, 2, 2, 0.08);
    for (const s of [1, -1]) {
      const o = half(x, z);
      grid(
        scarlet,
        (u, v) => [
          x + (u - 0.5) * 2.2,
          s * (o + 0.15 + 1.9 * v + sl * (u - 0.5) * 2.2),
          z + 1.35 + 0.9 * v,
        ],
        1,
        1,
      );
      for (const d of [-0.8, 0.8])
        rope(
          [x + d, s * (o + 1.9), z + 2.2],
          [x + d, s * (o + 0.1), z + 3.4],
          0.04,
        );
      const bronze = M.gold;
      tube(
        bronze,
        [x, s * (o - 1), z - 0.1],
        [x, s * (o + 2.3), z + 0.1],
        0.44,
        0.32,
      );
      tube(
        bronze,
        [x, s * (o + 2), z + 0.08],
        [x, s * (o + 2.32), z + 0.1],
        0.36,
        0.44,
      );
      tube(
        M.hole,
        [x, s * (o + 2.32), z + 0.1],
        [x, s * (o + 2.34), z + 0.1],
        0.24,
      );
    }
  }

  // ---------- the open gallery round her stern
  {
    const lo = curve([
        [-44.6, 11.4],
        [-29.6, 9.6],
      ]),
      hi = curve([
        [-44.6, 16.2],
        [-29.6, 14.2],
      ]);
    const X0 = -45.4,
      X1 = -29.4;
    for (const s of [1, -1]) {
      const at = (x, z, o) => [x, s * (half(max(x, -42), z) + o), z];
      const sheet = (m, f0, f1, o0, o1 = o0, map) =>
        grid(
          m,
          (u, v) => {
            const x = X0 + (X1 - X0) * u;
            return at(x, f0(x) + (f1(x) - f0(x)) * v, o0 + (o1 - o0) * v);
          },
          30,
          1,
          map,
        );
      sheet(oak, lo, lo, 0, 2.5);
      sheet(pitch, up(lo, -1.4), lo, 0.1, 2.5);
      sheet(pitch, up(hi, 0.35), up(hi, 1.1), 2.7, 0.1);
      sheet(M.hole, lo, hi, 0.3);
      for (const f of [lo, hi])
        for (const [z0, z1, o0, o1] of [
          [-0.36, 0.36, 2.7, 2.7],
          [0.36, 0.36, 2.7, 2.2],
          [-0.36, -0.36, 2.7, 2.2],
        ])
          sheet(striped, up(f, z0), up(f, z1), o0, o1, stripes);
      sheet(yellow, up(lo, 1.7), up(lo, 1.95), 2.6);
      const n = 8;
      for (let i = 0; i < n; i++) {
        const x = X0 + 0.5 + ((X1 - X0 - 1) * i) / (n - 1),
          z0 = lo(x) + 0.3,
          z1 = hi(x) - 0.3;
        tube(yellow, at(x, z0, 2.5), at(x, z1, 2.5), 0.3, 0.26, 8);
        if (i === n - 1) break;
        const w = (X1 - X0 - 1) / (n - 1);
        pipe(
          scarlet,
          Array.from({ length: 9 }, (_, t) =>
            at(
              x + w / 2 - (w / 2 - 0.2) * cos((PI * t) / 8),
              hi(x) - 1.5 + 1 * sin((PI * t) / 8),
              2.55,
            ),
          ),
          0.2,
          16,
        );
        for (const k of [0.25, 0.5, 0.75])
          tube(
            yellow,
            at(x + w * k, z0, 2.5),
            at(x + w * k, z0 + 1.6, 2.5),
            0.12,
          );
        blob(yellow, at(x + w / 2, hi(x) - 0.75, 2.6), 0.26, 0.12, 0.26);
      }
      // The end, seen from ahead
      grid(
        pitch,
        (u, v) => at(X1, lo(X1) + (hi(X1) - lo(X1)) * v, 2.6 * u),
        2,
        2,
      );
    }
  }
  // The lantern on her stern
  tube(M.iron, [-43.4, 0, 31], [-45, 0, 35], 0.16);
  tube(M.lamp, [-45, 0, 35], [-45, 0, 37.2], 0.75, 0.95, 8);
  tube(M.gold, [-45, 0, 37.2], [-45, 0, 38.4], 1.05, 0.12, 8);
  tube(M.gold, [-45, 0, 34.7], [-45, 0, 35], 0.5, 0.85, 8);

  // ---------- beakhead and figurehead
  {
    const END = 51.4,
      rise = (x) => 12.7 + (x - FRONT) * 0.02 + max(0, x - 46) * 0.1,
      wide = (x) => 6.3 * (1 - clamp((x - FRONT) / 14.8)) ** 1.1 + 0.75;
    const sheet = (m, s, f0, f1, o0, o1 = o0, map) =>
      grid(
        m,
        (u, v) => {
          const x = FRONT - 1 + (END - FRONT + 1) * u;
          return [
            x,
            s * (wide(x) + o0 + (o1 - o0) * v),
            f0(x) + (f1(x) - f0(x)) * v,
          ];
        },
        30,
        2,
        map,
      );
    for (const s of [1, -1]) {
      sheet(pitch, s, up(rise, -3.2), rise, 0);
      sheet(oak, s, up(rise, -2.4), rise, -0.35);
      for (const [f, w] of [
        [rise, 0.36],
        [up(rise, -3.1), 0.36],
      ])
        for (const [z0, z1, o0, o1] of [
          [-w, w, 0.24, 0.24],
          [w, w, 0.24, -0.4],
          [-w, -w, 0.24, -0.4],
        ])
          sheet(striped, s, up(f, z0), up(f, z1), o0, o1, stripes);
      for (let x = 38; x < 50; x += 2.4)
        box(
          pitch,
          [x, s * (wide(x) + 0.06), rise(x) - 1.6],
          0.4,
          0.24,
          2.6,
          s * 0.36,
        );
      grid(
        oak,
        (u, v) => {
          const x = FRONT - 1 + (END - FRONT + 1) * u;
          return [x, s * wide(x) * v, rise(x) - 2.2];
        },
        20,
        1,
      );
    }
    // The timber below it
    const knee = new T.Shape();
    [
      [prow(-8), -8],
      [prow(-3) + 1, -3],
      [prow(0) + 1, 0],
      [prow(4) + 1.1, 4],
      [prow(7) + 1.8, 7],
      [47.4, 8.6],
      [51.8, 9.6],
      [51.6, 11],
      [44, 11],
      [prow(8) - 1.5, 8],
      [prow(0) - 1, 0],
      [prow(-8) - 2, -8],
    ].forEach((p, i) => knee[i ? 'lineTo' : 'moveTo'](...p));
    const g = new T.ExtrudeGeometry(knee, {
      depth: 0.9,
      bevelEnabled: true,
      bevelSize: 0.12,
      bevelThickness: 0.12,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.45);
    put(pitch, g);
    // A golden hind, looking ahead
    loft(scarlet, [
      [50.6, 0, 9.4, 1.2, 1.1],
      [51.5, 0, 9.9, 1.35, 1.35],
      [52.2, 0, 10.4, 1.2, 1.2],
    ]);
    loft(
      hind,
      [
        [51.4, 0, 9.6, 1.05, 1.15],
        [52.1, 0, 11, 1.1, 1.3],
        [52.4, 0, 12.6, 0.9, 1.02],
        [52.4, 0, 14, 0.66, 0.76],
        [52.5, 0, 15.2, 0.64, 0.78],
        [53, 0, 16.2, 0.72, 0.7],
      ],
      18,
    );
    loft(
      hind,
      [
        [51.9, 0, 16.6, 0.3, 0.3],
        [52.4, 0, 16.7, 0.7, 0.78],
        [53.2, 0, 16.5, 0.78, 0.86],
        [54.1, 0, 16.1, 0.6, 0.66],
        [55, 0, 15.6, 0.42, 0.46],
        [55.8, 0, 15.2, 0.38, 0.4],
        [56.2, 0, 15, 0.18, 0.2],
      ],
      18,
    );
    blob(M.black, [56.15, 0, 15.15], 0.2, 0.26, 0.2);

    for (const s of [1, -1]) {
      blob(M.black, [53.75, s * 0.63, 16.65], 0.17, 0.1, 0.17);
      loft(hind, [
        [52.4, s * 0.5, 17.1, 0.16, 0.16],
        [51.9, s * 0.95, 18, 0.2, 0.42],
        [51.3, s * 1.35, 19, 0.16, 0.34],
        [50.9, s * 1.55, 19.7, 0.04, 0.05],
      ]);
      loft(scarlet, [
        [52.25, s * 0.72, 17.5, 0.08, 0.08],
        [51.95, s * 1.08, 18.1, 0.12, 0.26],
        [51.45, s * 1.42, 18.9, 0.08, 0.18],
        [51.2, s * 1.55, 19.3, 0.03, 0.03],
      ]);
    }
  }

  // ---------- anchors
  for (const s of [1, -1]) {
    const tip = [35.2, s * (half(35, 17) + 4), 17.6];
    tube(pitch, [34.4, s * (half(34, 16) - 2), 16.4], tip, 0.55, 0.46, 4);
    const ring = [34, s * (half(34, 13) + 3.2), 13.4],
      crown = [25, s * (half(25, 11) + 1.8), 11];
    rope(tip, ring, 0.12);
    rope(side(26, CASTLE(26) - 2, s, 0.3), crown, 0.1);
    anchor(ring, crown, s, oak);
    tube(M.hole, side(39.6, 9.6, s, -0.4), side(39.8, 9.6, s, 0.24), 0.5);
  }

  // ---------- on deck
  clinker(5, 0, DECK(5) + 3.4, 15, 5.2, 2.3, oak, scarlet, true);
  for (const x of [0, 10]) box(oak, [x, 0, DECK(x) + 0.5], 0.8, 4, 1.4);
  box(oak, [-13.6, 0, HALF(-14) - 2.4], 4, 4.4, 1.2);
  tube(oak, [-17.8, 0, HALF(-18) - 3], [-17.8, 0, HALF(-18)], 0.9, 0.7);
  tube(oak, [-17.8, 0, HALF(-18)], [-17.8, 0, HALF(-18) + 0.8], 1.2);
  // Swivel guns on the rails
  for (const s of [1, -1])
    for (const [x, f] of [
      [-30, QUARTER],
      [-16, HALF],
      [21, CASTLE],
      [30, CASTLE],
    ]) {
      const p = side(x, f(x) + 0.4, s, -0.2);
      tube(M.iron, p, [p[0], p[1], p[2] + 0.9], 0.12);
      tube(
        M.iron,
        [x - 0.6, p[1] - s * 1.5, p[2] + 1.05],
        [x + 0.4, p[1] + s * 1.5, p[2] + 1],
        0.26,
        0.18,
      );
    }

  // ---------- masts and rigging
  const fore = mast(33.4, 0, 48.5, 52.5, 80, 80, 88, 0.68),
    main = mast(-1.6, 0.8, 55, 59.5, 89, 89, 98, 0.74),
    miz = mast(-25, 2, 57, 57, 57, 57, 64, 0.46);
  const channel = (sh, bs) => {
    const f = up(DECK, 0.5),
      all = [...sh, ...bs];
    return {
      ends: [min(...all) - 1, max(...all) + 1],
      sh,
      bs,
      at: (x, s, o = 1.5, dz = 0) => [x, s * (half(x, f(x)) + o), f(x) + dz],
    };
  };
  const MAIN = [
      [47, 22.5, 0.5],
      [80.5, 11.5, 0.32],
    ],
    HEAD = [
      [41.6, 19, 0.45],
      [72, 10, 0.29],
    ],
    style = { yard: M.spar, platform: false };
  rig(
    main,
    channel([-3.6, -5.8, -8, -10.2, -12.4, -14.6], [-16.8]),
    MAIN,
    style,
  );
  rig(fore, channel([31.6, 29.6, 27.6, 25.6, 23.6], [21.4]), HEAD, style);
  // Round tops, like baskets
  for (const m of [fore, main]) {
    const ring = (r, z, a) => m.at(m.top + z, 0.3 + r * cos(a), r * sin(a));
    const cone = (mat, r0, z0, r1, z1) =>
      grid(
        mat,
        (u, v) => ring(r0 + (r1 - r0) * v, z0 + (z1 - z0) * v, 2 * PI * u),
        28,
        1,
      );
    cone(scarlet, 2.1, -1.8, 3.3, 0.3);
    cone(oak, 0, 0.3, 3.3, 0.3);
    cone(yellow, 3.32, 0.1, 3.42, 0.6);
    cone(scarlet, 3.4, 0.6, 3.6, 1.8);
    for (const [r, z, w] of [
      [3.6, 1.9, 0.16],
      [3.9, 3.3, 0.2],
    ])
      pipe(
        z > 3 ? yellow : scarlet,
        Array.from({ length: 25 }, (_, i) => ring(r, z, (2 * PI * i) / 24)),
        w,
        48,
      );
    for (let i = 0; i < 16; i++) {
      const a = (2 * PI * i) / 16;
      tube(scarlet, ring(3.6, 1.8, a), ring(3.9, 3.3, a), 0.11, 0.11, 5);
    }
  }
  // The mizzen, a single pole
  tube(M.spar, miz.at(20), miz.at(64), 0.66, 0.3);
  blob(M.gold, miz.at(64), 0.4, 0.4, 0.3);
  for (const s of [1, -1]) {
    const xs = [-26.6, -28.8, -31, -33],
      feet = xs.map((x) => side(x, QUARTER(x) + 0.5, s, 0.1)),
      head = miz.at(57, -0.2, s * 0.3);
    for (const p of feet) {
      rope(p, head, 0.09);
      blob(M.black, p, 0.34, 0.2, 0.34);
      blob(M.black, lerp(p, head, 0.06), 0.34, 0.2, 0.34);
    }
    for (let j = 3; j < 24; j++)
      for (let i = 1; i < 4; i++)
        rope(
          lerp(feet[i - 1], head, j / 25),
          lerp(feet[i], head, j / 25),
          0.03,
        );
  }

  // ---------- bowsprit, with its sail furled
  const bs = (t) => [35.5 + 38 * t, 0, 15.4 + 17 * t];
  tube(M.spar, bs(-0.06), bs(1), 0.95, 0.45, 14);
  for (const t of [0.13, 0.17]) tube(pitch, bs(t), bs(t + 0.02), 0.96, 0.95);
  for (const y of [-0.7, 0, 0.7])
    rope([bs(0.15)[0], y, bs(0.15)[2]], [42.6, y * 0.5, 11], 0.12);
  const spr = [bs(0.7)[0], 0, bs(0.7)[2] - 1.7];
  furled(canvas, spr, 13, 0.34);
  for (const s of [1, -1])
    rope([spr[0] + D[0] * 12.4 * s, D[1] * 12.4 * s, spr[2]], bs(0.97), 0.05);

  // ---------- stays and braces
  const mainTop = [main.at(55.4, 0.8), fore.at(19, -0.9)],
    mainTopmast = [main.at(85.6, 0.8), fore.at(52, -0.8)];
  stay(miz.at(57), main.at(20, -1), 0.08);
  stay(...mainTop, 0.14);
  stay(...mainTopmast, 0.08);
  rope(fore.at(49.4, 1), bs(0.55), 0.14, 0.3);
  rope(fore.at(76.8, 1), bs(0.97), 0.08, 0.3);
  for (const s of [1, -1]) {
    rope(
      arm(main, 47, 21.8, s),
      side(-29.6, QUARTER(-29.6) + 0.4, s, 0),
      0.055,
      1,
    );
    rope(arm(main, 80.5, 11.1, s), miz.at(62, 0, s * 0.3), 0.045, 1);
    rope(arm(fore, 41.6, 18.4, s), onStay(...mainTop, 0.42), 0.055, 1);
    rope(arm(fore, 72, 9.7, s), onStay(...mainTopmast, 0.42), 0.045, 1);
  }
  // Sheets, which hold down the corners of the lowest sails
  for (const [m, z, h, to] of [
    [fore, 22.6, 17, [5, 10, WAIST(5)]],
    [main, 23, 20.4, [-20, 9, HALF(-20)]],
  ])
    for (const s of [1, -1]) {
      const c = m.at(z, 3);
      rope(
        [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z],
        [to[0], to[1] * s, to[2]],
        0.08,
      );
    }

  // ---------- people, with Drake in black on the quarterdeck
  for (const [x, y, z, coat, hat] of [
    [-26, 5.4, QUARTER(-26) - 3, M.black, 1],
    [-29.4, 6, QUARTER(-29) - 3, scarlet, 1],
    [-38, 4, POOP(-38) - 2.6, M.white, 1],
    [-10.6, 5.6, HALF(-11) - 3, oak, 1],
    [1, 6.6, DECK(1) - 0.6, M.white],
    [11.6, 6, DECK(12) - 0.6, scarlet],
    [22, 5, CASTLE(22) - 3.4, M.blue, 1],
    [29, 4.6, CASTLE(29) - 3.4, M.white],
  ])
    man(x, y, z, coat, hat);

  // ---------- sails
  square(main, 46.4, 20.6, 23, 20.4, 5.6, 3.4);
  square(main, 79.9, 9.8, 49.6, 21, 6, 4.2);
  square(fore, 41, 17.4, 22.6, 17, 4.6, 2.8);
  square(fore, 71.4, 8.4, 44.2, 17.6, 5, 3.6);
  {
    // The mizzen's sail, on a long yard that slants
    const low = [-10.5, 5.4, 29.5],
      high = [-43, 5.6, 66],
      clew = [-47, 8.4, 35.4];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(high, low, v), lerp(high, clew, v), u),
          w =
            3.4 *
              4 *
              u *
              (1 - u) *
              v *
              (1 - 0.35 * v) *
              (1 + 0.06 * sin(t * rate(1.1) + 2)) +
            v * u * (1 - u) * 0.4 * sin(9 * u + 6 * v - t * rate(3));
        return [
          p[0] + 0.25 * w,
          p[1] + w,
          p[2] + 1.6 * 4 * u * (1 - u) * v ** 4,
        ];
      },
      24,
      24,
      37,
      36,
      0,
      false,
    );
    const along = (t) => {
      const p = lerp(low, high, t);
      return [p[0] + 0.3, p[1], p[2] + 0.3];
    };
    tube(M.spar, along(0.42), along(-0.04), 0.42, 0.24);
    tube(M.spar, along(0.42), along(1.05), 0.42, 0.18);
    for (let i = 1; i < 26; i++) {
      const p = lerp(low, high, i / 26);
      rope(
        [p[0] + 0.5, p[1] + 0.35, p[2] + 0.6],
        [p[0] - 0.3, p[1] + 0.2, p[2] - 0.5],
        0.05,
      );
    }
    rope(miz.at(62), along(0.7), 0.06);
    rope(miz.at(60), along(0.45), 0.09);
    tube(M.spar, [-41, 2.6, 30.4], [-54.6, 4, 30], 0.4, 0.22);
    rope(clew, [-53.8, 4, 30.2], 0.07);
  }
  flags.push(
    {
      at: [main.at(98)[0] + 0.9, 0, 97.6],
      l: 14,
      h: 7.6,
      amp: 1,
      paint: george,
    },
    {
      at: [fore.at(88)[0] + 0.9, 0, 87.6],
      l: 12,
      h: 6.6,
      amp: 0.9,
      paint: george,
    },
  );
  return kit.finish();
}
