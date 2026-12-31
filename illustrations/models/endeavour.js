// HMS Endeavour, James Cook's ship on his voyage of 1768 to 1771. She floats at
// about 11 ft, as the replica does. The heights of the masts depend on where
// they stood in the hold, which is an estimate, like the sails' curves and the
// running rigging.
//
// Sources, all in the National Maritime Museum and on commons.wikimedia.org:
// - The hull, rails, window, channels, deadeyes and steps: "The Draught of his
//   Majestys Bark Endeavour as fitted out at this Port", Deptford, July 1768
//   (RMG J2056). 23.5 pixels of the 3840 pixel scan are a foot. Like the
//   draught, she has no figurehead.
// - Lengths of the masts and yards: the table on the deck plans that Woolwich
//   dockyard drew when she came home in October 1771 (RMG J2055). It also
//   places the masts, and the two long timbers over the bow that carry the
//   anchors.
// - Colours: the replica built from these plans, in Sydney. The white bottom is
//   the mixture that protected hulls before copper.
// - The Red Ensign is that of 1707 to 1801, without St Patrick's cross.
import * as T from 'three';
import { createKit, curve, lerp, pace, rad, up } from './kit.js';
import { clamp, createFittings, ensign, painter, pennant } from './fittings.js';
const { sin, cos, PI, max, min } = Math;

/** How big she is beside HMS Surprise. */
export const size = 0.8;
/** How much higher she rides, so that the sea does not hide her wale and pale bottom. */
export const ride = 1.9;
export const centre = 9;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 41.4,
  stern: -56,
  hull: `float hull(float x) { return x > 17. ? 14.6*pow(max(0.,1.-pow(min(1.,(x-17.)/24.45),2.7)),.56) : 14.6*(1.-.889*pow(clamp((-6.-x)/52.,0.,1.),3.51)); }`,
};

// ---------- lines of the hull
const stem = (z) => 42.7 - max(0, 3 - z) ** 1.5 * 0.25;
const stern = (z) =>
  z > 9.6
    ? -60 - (z - 9.6) * 0.42
    : z > 7.7
      ? -57.4 - (z - 7.7) * 1.37
      : -57.4 + (7.7 - z) * 0.18;
function half(x, z) {
  const zz = max(-2, min(20, z)),
    b =
      (14.6 - 0.028 * max(0, zz - 2) ** 1.75) *
      (z < -2 ? max(0.2, 1 - ((-2 - z) / 14) ** 2) : 1);
  // A collier's round bow
  if (x > 17) {
    const u = clamp((x - 17) / (stem(zz) + 0.05 - 17));
    return b * max(0, 1 - u ** (2.7 + 0.04 * zz)) ** 0.56;
  }
  const w = clamp((-6 - x) / 52),
    q = clamp((9 - zz) / 10) ** 1.2;
  return b * (1 - (0.36 + 0.6 * q) * w ** (2.1 + 1.6 * q));
}
// Heights measured on the draught of 1768
const at = (y) => (555 - y) / 23.5;
const heights = (...q) => curve(q.map(([x, y]) => [x, at(y)]));
const LOW = heights(
    [-54, 485],
    [-40, 530],
    [-15, 570],
    [0, 580],
    [15, 580],
    [30, 550],
    [42, 505],
  ),
  UPP = heights(
    [-56, 405],
    [-40, 468],
    [-15, 512],
    [0, 521],
    [15, 515],
    [30, 488],
    [42, 450],
  ),
  MOULD = heights(
    [-61, 215],
    [-47.6, 275],
    [-35, 322],
    [-24, 345],
    [-14, 355],
    [1.6, 362],
    [14.3, 352],
    [29.7, 322],
    [42.4, 265],
  ),
  QTOP = heights([-61.6, 130], [-41.4, 205], [-24, 245], [-7.4, 278]),
  WTOP = heights([-7, 338], [8.4, 335], [18.6, 323], [29.2, 295], [42.4, 230]),
  QRAIL = heights([-64, 75], [-41.4, 135], [-24, 180], [-7.4, 213]),
  WRAIL = heights([-7, 288], [17.3, 266]);
const STEP = -7.2,
  DECK = up(MOULD, -1.6),
  QDECK = up(QTOP, -1.3);

function planking() {
  const p = painter(-68, 48, -10, 21, '#94602f'),
    { g, band, rule, planks, h } = p;
  band(() => -12, up(LOW, 0), '#cfc6ae');
  band(LOW, UPP, '#221f1c');
  band(MOULD, () => 24, '#2a4867');
  planks(() => -10, LOW, 9, { vary: 0.7, seam: 0.16 });
  planks(LOW, UPP, 3, { vary: 0.7 });
  planks(UPP, MOULD, 11, { vary: 1, seam: 0.42, length: 21 });
  planks(MOULD, up(MOULD, 6), 7, { vary: 0.7, seam: 0.28 });
  // Weed and rust where the sea washes the pale bottom
  band(() => -10, up(LOW, 0), 'rgba(92,104,70,.16)');
  for (const f of [LOW, UPP]) rule(f, '#f4f4f4', 12, -68, 48, h);
  p.weather(-1, 11, 900, 0.9);
  p.salt(-0.5, 5, 0.13);
  // Treenails, which hold the planks to the frames
  g.fillStyle = 'rgba(50,26,8,.4)';
  for (let x = -58; x < 42; x += 2.4)
    for (let k = 0.5; k < 11; k++) {
      const z = UPP(x) + ((MOULD(x) - UPP(x)) * k) / 11;
      g.fillRect(p.X(x + ((k * 7) % 3) * 0.35), p.Y(z), 3, 3);
    }
  return p;
}

export function build(uni, rate = pace()) {
  const plank = planking(),
    side0 = (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z];
  const kit = createKit({
    uni,
    side: side0,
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
  const { side, wall, strip, deck, bulkhead, onSide, furled, clinker, anchor } =
    createFittings(kit, { half, stem, stern });
  const paint = (color, roughness = 0.6) =>
    new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });
  const oak = paint('#8c5a2c', 0.5),
    oakDark = paint('#6d3f1b', 0.55),
    yellow = paint('#d9a236', 0.45),
    gammon = paint('#5d4c33', 0.95),
    canvas = paint('#d9ccad', 0.95),
    rust = paint('#8a3122', 0.7);

  // ---------- hull
  const uv = plank.uv;
  for (const s of [1, -1]) {
    wall(M.hull, s, () => -9, MOULD, { cols: 140, rows: 34, uv });
    for (const [f, a, e] of [
      [QTOP, -999, STEP],
      [WTOP, STEP, 999],
    ]) {
      wall(M.hull, s, MOULD, f, { a, e, rows: 5, uv });
      wall(M.red, s, up(MOULD, -2), f, { a, e, o: -0.5, rows: 3 });
      strip(yellow, s, f, 0.3, 0.26, { a, e, inner: -0.75 });
    }
    // The painted mouldings, with a varnished strake between them
    strip(yellow, s, MOULD, 0.24, 0.24);
    strip(oakDark, s, up(MOULD, 0.52), 0.8, 0.1);
    strip(yellow, s, up(MOULD, 1.05), 0.2, 0.22);
    strip(M.black, s, UPP, 0.4, 0.2);
    strip(M.black, s, up(LOW, 0.2), 0.35, 0.16);
    // Open rails
    for (const [f, base, a, e, xs] of [
      [
        QRAIL,
        QTOP,
        -63.4,
        STEP,
        [
          -61.5, -55.4, -49.6, -44, -39.8, -33.4, -31, -24.4, -22.4, -15, -11.4,
          -7.7,
        ],
      ],
      [WRAIL, WTOP, STEP, 17.3, [-6.8, -3.8, -1.4, 3.4, 6.6, 11.2, 14.2, 16.8]],
    ]) {
      strip(oak, s, f, 0.34, 0.24, { a, e, inner: -0.65 });
      for (const x of xs) {
        const p = side(x, base(x), s, -0.2),
          q = side(x, f(x), s, -0.2);
        box(
          oak,
          [x, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2],
          0.5,
          0.4,
          q[2] - p[2],
        );
      }
    }
    // Posts, some with a swivel gun
    for (const x of [
      -58, -46.5, -42.4, -28, -25, -18.6, 0, 2.2, 9.5, 19, 21.8, 24.2, 26.7,
      28.7, 32, 36,
    ]) {
      const z = (x < STEP ? QTOP : WTOP)(x),
        p = side(x, z, s, -0.25);
      box(oakDark, [x, p[1], z + 0.75], 0.62, 0.6, 1.5);
      if (![-58, -42.4, -25, 2.2, 9.5, 32].includes(x)) continue;
      tube(
        M.iron,
        side(x - 1, z + 1.9, s, -1.6),
        side(x + 0.4, z + 1.8, s, 1.3),
        0.25,
        0.17,
      );
      tube(M.iron, [x, p[1], z + 1.4], [x, p[1], z + 1.9], 0.1);
    }
    // 4-pounders on the waist and quarterdeck, through the open rail
    for (const [x, f] of [
      [-21.6, QTOP],
      [1.4, WTOP],
      [12.8, WTOP],
    ]) {
      const z = f(x) + 0.85,
        y = half(x, z);
      tube(M.iron, [x, s * (y - 3), z], [x, s * (y + 1.8), z], 0.48, 0.32);
      tube(M.iron, [x, s * (y + 1.5), z], [x, s * (y + 1.82), z], 0.34, 0.42);
      tube(M.hole, [x, s * (y + 1.82), z], [x, s * (y + 1.84), z], 0.22);
      box(rust, [x, s * (y - 1.9), z - 0.7], 1.5, 2.8, 0.8);
    }
    // Davits' stumps and timberheads against the quarter
    for (const x of [-52, -44.4, -37.6])
      tube(
        oak,
        side(x, QTOP(x) - 1.4, s, 0.4),
        side(x, QRAIL(x) + 1.1, s, 0.4),
        0.32,
      );
    // Fenders, where boats and stores are hoisted in
    for (const x of [-5.4, -3.6, 5.4])
      pipe(
        oakDark,
        [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const z = UPP(x) + (WTOP(x) - 0.3 - UPP(x)) * t;
          return side(x, z, s, 0.18);
        }),
        0.24,
        12,
      );
    // Hawse holes for the anchor cables
    for (const y of [3.6, 6.4]) {
      const z = 10.4;
      let x = 36;
      while (x < 42.7 && half(x, z) > y) x += 0.02;
      const n = [0.96, (s * y) / 24, 0];
      tube(
        M.black,
        [x - 0.4, s * y, z],
        [x + 0.3 * n[0], s * y + 0.3 * n[1], z],
        0.78,
        0.7,
      );
      tube(
        M.hole,
        [x, s * y, z],
        [x + 0.33 * n[0], s * y + 0.33 * n[1], z],
        0.46,
      );
    }
  }
  // The stern, with the windows of the great cabin, and the rudder
  grid(
    M.hull,
    (u, v) => {
      const z = -9 + (QTOP(-61) + 9) * v,
        x = stern(z);
      return [x, half(x, z) * (2 * u - 1), z];
    },
    8,
    30,
    uv,
  );
  for (const y of [-7, -3.5, 0, 3.5, 7]) {
    const z = 13.4,
      x = stern(z);
    box(yellow, [x - 0.1, y, z], 0.25, 2.5, 3);
    box(M.glass, [x - 0.18, y, z], 0.25, 2, 2.5);
    box(M.white, [x - 0.24, y, z], 0.2, 0.16, 2.5);
    box(M.white, [x - 0.24, y, z], 0.2, 2, 0.16);
  }
  box(oakDark, [-58.4, 0, 1], 3, 0.8, 14);

  deck(QDECK, -999, STEP);
  deck(DECK, STEP, 999);
  bulkhead(oakDark, STEP, DECK(STEP), QTOP(STEP), 0.4);
  box(yellow, [STEP, 0, QTOP(STEP) + 0.05], 0.7, 2 * half(STEP, 11), 0.3);
  {
    // A rail across the front of the quarterdeck, with its ladders
    const z = QTOP(STEP),
      w = half(STEP, 11) - 0.5;
    for (let y = -w; y <= w + 0.01; y += w / 5)
      tube(oak, [STEP, y, z], [STEP, y, z + 2.7], 0.18);
    tube(oak, [STEP, -w, z + 2.7], [STEP, w, z + 2.7], 0.22);
    for (const y of [-8, 8])
      for (let k = 0; k < 6; k++)
        box(oak, [STEP + 0.6 + k * 0.55, y, z - 1.4 - k * 0.62], 0.7, 2.6, 0.2);
  }

  // ---------- windows and scuttles
  const port = (x, y, w, h, m = oak) => {
    const z = at(y);
    onSide(oakDark, x, z, w + 0.5, h + 0.5, 0.02);
    onSide(m, x, z, w, h, 0.07);
  };
  for (const [x, y, w, h] of [
    [-49.9, 400, 1, 0.6],
    [-45.2, 408, 1, 0.6],
    [-39.9, 415, 1.5, 0.8],
    [-31.4, 427, 1, 0.6],
    [-24, 442, 1.4, 0.7],
    [18.6, 372, 0.9, 0.6],
    [26.4, 441, 1.3, 0.9],
    [-34.3, 338, 1.8, 1.6],
    [29.4, 357, 1.8, 1.6],
  ])
    port(x, y, w, h);
  {
    // The window of the great cabin in its carved frame
    const x = -53,
      z = at(255);
    onSide(yellow, x, z - 0.1, 3.7, 4.3, 0.1);
    onSide(yellow, x, z + 2.4, 2.2, 1, 0.1);
    onSide(yellow, x, z + 3.1, 0.9, 0.7, 0.1);
    onSide(yellow, x, z - 2.5, 2.6, 0.9, 0.1);
    onSide(M.glass, x, z - 0.1, 2.4, 2.9, 0.2);
    for (const d of [-0.4, 0.4])
      onSide(M.white, x + d, z - 0.1, 0.12, 2.9, 0.26);
    for (const d of [-0.75, 0, 0.75])
      onSide(M.white, x, z - 0.1 + d, 2.4, 0.12, 0.26);
  }
  // Steps up the side
  for (let i = 0; i < 13; i++)
    onSide(oakDark, -9.7, 2.6 + i * 0.72, 2.3, 0.2, 0.25, 0.6);

  // ---------- on deck
  const gratings = (x, z, l, w) => {
    box(oakDark, [x, 0, z + 0.4], l, w, 0.8);
    box(M.hole, [x, 0, z + 0.82], l - 0.6, w - 0.6, 0.06);
    for (let d = -l / 2 + 0.6; d < l / 2 - 0.3; d += 0.55)
      box(oak, [x + d, 0, z + 0.86], 0.2, w - 0.6, 0.08);
    for (let d = -w / 2 + 0.6; d < w / 2 - 0.3; d += 0.55)
      box(oak, [x, d, z + 0.88], l - 0.6, 0.2, 0.08);
  };
  gratings(15, DECK(15), 5, 6.4);
  gratings(-4, DECK(-4), 3, 5);
  gratings(-19.5, QDECK(-19.5), 4, 5);
  // Spare spars, which carry the boats
  for (const y of [-4.8, -3.6, 3.6, 4.8])
    tube(M.spar, [-5, y, 11.4], [27, y, 12.2], 0.4, 0.34);
  for (const x of [-3, 21])
    for (const s of [-1, 1])
      tube(oak, [x, s * 4.2, DECK(x)], [x, s * 4.2, 11.3], 0.4);
  clinker(8.4, -3.2, 14.6, 21, 6.2, 2.9, M.white, rust, true);
  clinker(7, 3.6, 14.5, 17.5, 5.6, 2.6, canvas, rust, true);
  // The bell in its frame
  for (const y of [-2.6, 2.6])
    tube(oak, [-6.4, y, DECK(-6)], [-6.4, y, 16], 0.3);
  box(oak, [-6.4, 0, 16], 0.7, 6.2, 0.5);
  tube(M.gold, [-6.4, 0, 14.3], [-6.4, 0, 15.6], 0.62, 0.28);
  // The windlass, companion, capstan, binnacle and wheel
  tube(
    oak,
    [31.4, -5, DECK(31) + 1.6],
    [31.4, 5, DECK(31) + 1.6],
    0.95,
    0.95,
    8,
  );
  for (const s of [-1, 1])
    box(oakDark, [31.4, s * 5.3, DECK(31) + 1.4], 1.6, 0.6, 2.8);
  box(oak, [-29.6, 0, QDECK(-30) + 1.2], 6, 3.8, 2.4);
  box(oakDark, [-29.6, 0, QDECK(-30) + 2.5], 6.5, 4.3, 0.25);
  tube(oak, [-23.6, 0, QDECK(-24)], [-23.6, 0, QDECK(-24) + 2.9], 1, 0.8);
  tube(
    oakDark,
    [-23.6, 0, QDECK(-24) + 2.9],
    [-23.6, 0, QDECK(-24) + 3.7],
    1.3,
  );
  box(oak, [-43, 0, QDECK(-43) + 1.4], 1.4, 3.4, 2.8);
  {
    const c = [-46.6, 0, QDECK(-46) + 2.7],
      g = new T.TorusGeometry(1.8, 0.14, 6, 24);
    g.rotateY(PI / 2);
    g.translate(c[0], c[2], c[1]);
    put(oak, g);
    for (let k = 0; k < 8; k++) {
      const a = (PI * k) / 4;
      tube(oak, c, [c[0], 2.4 * cos(a), c[2] + 2.4 * sin(a)], 0.09, 0.07, 6);
    }
    tube(oakDark, [-48, 0, c[2]], [-45.8, 0, c[2]], 0.45);
    box(oakDark, [-47.6, 0, QDECK(-47) + 1.3], 0.5, 1, 2.6);
  }
  box(M.dark, [23.6, -3, DECK(23) + 2.2], 1.4, 1.4, 4.4);

  // ---------- the stem, without a figurehead, and the anchors
  {
    const shape = new T.Shape(),
      zs = [-9, -6, -3, -1.6, 0, 1, 2, 3, 6, 9, 12, 15, 17.4];
    zs.forEach((z, i) => shape[i ? 'lineTo' : 'moveTo'](stem(z) + 1.4, z));
    [...zs].reverse().forEach((z) => shape.lineTo(stem(z) - 0.8, z));
    const g = new T.ExtrudeGeometry(shape, {
      depth: 1.1,
      bevelEnabled: true,
      bevelSize: 0.12,
      bevelThickness: 0.12,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.55);
    put(M.black, g);
  }
  for (const s of [1, -1]) {
    // The two long timbers over the bow that carry the anchors
    const a = [31, s * 6.2, 13.2],
      b = [44.6, s * 9.4, 17.8];
    tube(M.black, a, b, 0.7, 0.6, 4);
    const ring = [43.4, s * 9.6, 14.4],
      crown = [27.4, s * (half(27.4, 11) + 1.7), 10.8];
    rope(lerp(a, b, 0.94), ring, 0.14);
    rope(side(28.6, WTOP(28.6), s, 0.3), crown, 0.12);
    anchor(ring, crown, s, oak);
    // The cable, from the ring to the hawse hole
    pipe(
      gammon,
      [
        ring,
        [44.4, s * 8.4, 12.2],
        [43.2, s * 6.8, 10.6],
        [40.6, s * 6.4, 10.4],
      ],
      0.26,
      16,
    );
  }

  // ---------- masts and rigging
  const fore = mast(28.2, 0, 47.5, 56, 85.8, 98, 106.3, 0.84),
    main = mast(-14.4, 1.6, 50.5, 59.5, 91, 104.8, 114, 0.88),
    miz = mast(-38.2, 3.2, 42, 49.5, 67.8, 67.8, 79, 0.62);
  const channel = (sh, bs) => {
    const f = up(MOULD, 1.05),
      all = [...sh, ...bs];
    return {
      ends: [min(...all) - 1, max(...all) + 1],
      sh,
      bs,
      at: (x, s, o = 1.8, dz = 0) => [x, s * (half(x, f(x)) + o), f(x) + dz],
    };
  };
  const MAIN = [
      [47.4, 23.9, 0.54],
      [82.5, 20.1, 0.42],
      [102.6, 15.8, 0.27],
    ],
    HEAD = [
      [44.6, 22.1, 0.49],
      [77.6, 18, 0.38],
      [96, 14.4, 0.25],
    ],
    MIZ = [
      [41.4, 20, 0.34],
      [65, 16, 0.26],
    ];
  const wood = { yard: M.spar };
  rig(miz, channel([-42, -43.8, -45.7, -47.6], []), MIZ, wood);
  rig(
    main,
    channel([-16.6, -18.7, -20.8, -23.3, -26.1, -28.8], [-30.6, -31.7]),
    MAIN,
    wood,
  );
  rig(
    fore,
    channel([27.4, 25.3, 23.2, 21.2, 19.2, 17.2], [15.2, 14.2]),
    HEAD,
    wood,
  );
  // The part of each mast above its top is black.
  for (const [m, k] of [
    [fore, 0.84],
    [main, 0.88],
    [miz, 0.62],
  ])
    tube(M.black, m.at(m.top - 2.5), m.at(m.cap - 0.3), 1.12 * k, 1.05 * k);

  // ---------- bowsprit, with the sails on the yards below it furled
  const bs = (t) => [38.5 + 23.5 * t, 0, 14.6 + 8.6 * t],
    jb = (t) => lerp([51.6, 0, 20.9], [84, 0, 33.4], t);
  tube(M.black, bs(-0.2), bs(1), 1.05, 0.78);
  tube(M.spar, jb(0), jb(1), 0.5, 0.26);
  box(M.black, bs(0.98), 0.9, 1.3, 2.4);
  for (const t of [0.28, 0.33]) tube(gammon, bs(t), bs(t + 0.025), 1.08, 1.07);
  // The posts that hold her heel
  for (const s of [1, -1]) box(oakDark, [34.4, s * 1.5, 11.6], 1.2, 1, 5.4);
  box(oakDark, [33.6, 0, 13.4], 1.1, 4.4, 1);
  const spr = [bs(0.72)[0] + 0.8, 0, bs(0.72)[2] - 2],
    spt = [jb(0.72)[0], 0, jb(0.72)[2] - 1];
  furled(canvas, spr, 19.4, 0.42);
  furled(canvas, spt, 14.4, 0.27);
  for (const s of [1, -1])
    for (const [c, h, to] of [
      [spr, 19.4, bs(0.98)],
      [spt, 14.4, jb(0.97)],
    ])
      rope([c[0] + D[0] * h * s * 0.95, D[1] * h * s * 0.95, c[2]], to, 0.05);
  for (const [a, b, r] of [
    [bs(0.95), [44.2, 0, 5], 0.13],
    [bs(0.7), [44, 0, 3], 0.13],
    ...[1, -1].flatMap((s) => [
      [bs(0.95), side(37, 13, s, 0.2), 0.07],
      [jb(0.97), [44.4, s * 9.3, 17.6], 0.055],
    ]),
  ])
    rope(a, b, r);

  // ---------- stays and braces
  const mainTop = [main.at(main.top, 1.3), fore.at(13.6, 1.6)],
    mainTopmast = [main.at(main.tm - 5, 1), fore.at(fore.top + 1.5, -0.8)],
    mizTopmast = [miz.at(miz.tm + 1, 1), main.at(main.top - 1)],
    mainTopgallant = [main.at(main.tg), fore.at(fore.tm - 5)];
  stay(miz.at(miz.top), main.at(16, -1), 0.09);
  stay(...mizTopmast, 0.06);
  stay(...mainTop, 0.15);
  rope(...mainTopmast, 0.1);
  stay(...mainTopgallant, 0.06);
  const heads = [
    [fore.top, bs(0.74), 0.15],
    [fore.tm - 5, bs(0.98), 0.1],
    [fore.tg, jb(0.96), 0.07],
  ];
  for (const [z, b, q] of heads) rope(fore.at(z, 2), b, q, 0.25);
  for (const s of [1, -1]) {
    for (const [i, to] of [
      [-60, s * 8.4, at(75)],
      onStay(...mizTopmast, 0.45),
      miz.at(76, 0, s * 0.2),
    ].entries())
      rope(arm(main, MAIN[i][0], MAIN[i][1] * 0.97, s), to, 0.055, 1);
    for (const [i, to] of [
      onStay(...mainTop, 0.42),
      lerp(...mainTopmast, 0.42),
      onStay(...mainTopgallant, 0.4),
    ].entries())
      rope(arm(fore, HEAD[i][0], HEAD[i][1] * 0.97, s), to, 0.055, 1);
    rope(arm(miz, 65, 15.4, s), main.at(main.cap, -1), 0.045, 1);
    rope(arm(miz, 41.4, 19.4, s), main.at(38, -1.2), 0.05, 1);
  }
  // Sheets, which hold down the corners of the lowest sails
  for (const [m, z, h, to] of [
    [fore, 20.4, 19.6, [3, 14, 11.4]],
    [main, 22, 21.4, [-33, 14.2, 15]],
  ])
    for (const s of [1, -1]) {
      const c = m.at(z, 3);
      rope(
        [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z],
        [to[0], to[1] * s, to[2]],
        0.08,
      );
    }

  // ---------- people
  for (const [x, y, z, coat, hat] of [
    [-34, 6.4, QDECK(-34), M.blue, 1],
    [-37, 8, QDECK(-37), oakDark, 1],
    [-49, 0.8, QDECK(-49), M.white],
    [-15, 7.6, QDECK(-15), M.red, 1],
    [-2, 10, DECK(-2), M.white],
    [19.6, 9.4, DECK(19), rust],
    [25, 8, DECK(25), M.blue],
    [35, 5, DECK(35), M.white],
  ])
    man(x, y, z, coat, hat);

  // ---------- sails
  square(main, 46.7, 21, 22, 21.4, 5.4, 3.4, 1);
  square(main, 81.8, 17, 49.4, 22, 6.2, 4.6, 3);
  square(main, 102.2, 12.8, 84, 18.4, 3.8, 2.4);
  square(fore, 43.9, 19.4, 20.4, 19.6, 4.6, 3, 1);
  square(fore, 76.9, 15.2, 46.6, 20.4, 5, 4.2, 3);
  square(fore, 95.6, 11.6, 79, 16.4, 3.2, 2.2);
  square(miz, 64.4, 13.6, 43.6, 17.6, 4.4, 2.8, 2);
  const on = (i, a, b) => {
    const [z, foot] = heads[i],
      head = fore.at(z, 2);
    return [lerp(foot, head, a), lerp(foot, head, b)];
  };
  triangle(
    lerp(mainTopmast[1], mainTopmast[0], 0.06),
    lerp(mainTopmast[1], mainTopmast[0], 0.78),
    [-2.4, 9.6, 41],
    2.8,
    [[-11, 13.4, 14.6]],
  );
  triangle(...on(1, 0.05, 0.68), [41.5, 9, 25.5], 3.6, [[27, 14.4, 12.6]]);
  triangle(...on(2, 0.05, 0.62), [56, 9.6, 33.5], 3.8, [
    [44, 14.4, 23],
    [33, 13.4, 14.6],
  ]);
  {
    // The mizzen, on a gaff but without a boom
    const sw = rad(16),
      d = [-cos(sw), sin(sw)],
      j = miz.at(19.6, -0.8),
      th = miz.at(38, -0.8),
      pk = [th[0] + d[0] * 19.2, th[1] + d[1] * 19.2, 54],
      ce = [-59.6, 7, 25];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(th, j, v), lerp(pk, ce, v), u),
          w =
            3 *
              4 *
              u *
              (1 - u) *
              sin(PI * (0.15 + 0.7 * v)) *
              (1 + 0.05 * sin(t * rate(1))) +
            u * (1 - u) * 0.4 * sin(9 * u + 5 * v - t * rate(3));
        return [p[0], p[1] + w, p[2] + 1.6 * 4 * u * (1 - u) * v ** 4];
      },
      24,
      20,
      22,
      24,
      1,
      false,
    );
    tube(M.spar, th, lerp(th, pk, 1.07), 0.34, 0.19);
    for (const t of [0.5, 0.98]) rope(miz.at(miz.cap), lerp(th, pk, t), 0.05);
    rope(ce, [-61.6, 6.6, QRAIL(-61)], 0.09);
    for (let k = 1; k < 9; k++) {
      const z = 19.6 + 2 * k;
      rope(miz.at(z, 0.8, 0.5), miz.at(z, -0.9, 0), 0.05);
    }
    rope([pk[0] - 0.9, pk[1] + 0.5, pk[2]], [-63, 6, QRAIL(-62)], 0.035);
    flags.push({
      at: [pk[0] - 0.9, pk[1] + 0.9, pk[2] - 0.6],
      l: 17,
      h: 9.6,
      amp: 1.1,
      // Of 1707 to 1801
      paint: ensign('#9c2a22', false),
    });
  }
  flags.push({
    at: [main.at(114)[0] + 1.2, 0, 113.8],
    l: 27,
    h: 1.9,
    amp: 1.4,
    taper: 0.8,
    paint: pennant,
  });
  return kit.finish();
}
