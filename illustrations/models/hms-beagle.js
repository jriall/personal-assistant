// HMS Beagle on the voyage of 1831 to 1836 with Charles Darwin. Her measurements
// and their sources are those of ../draw-hms-beagle.py, which says more. The
// exact lengths of the spars, the sails' curves and the running rigging are
// estimates.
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
const { sin, cos, PI, abs, max, min } = Math;

/** How big she is beside HMS Surprise. */
export const size = 0.78;
/** How much higher she rides, so that the sea does not hide her white band. */
export const ride = 0.9;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 43.6,
  stern: -42.5,
  hull: `float hull(float x) { return x > 14. ? 12.25*pow(max(0.,1.-pow(min(1.,(x-14.)/29.65),2.2)),.8) : 12.25*(1.-.92*pow(clamp((-10.-x)/36.,0.,1.),3.1)); }`,
};

// ---------- lines of the hull
const clamp = (v) => max(0, min(1, v));
const stem = curve([
  [-3, 42],
  [0, 43.6],
  [4, 45],
  [8, 46.2],
  [12, 47.4],
]);
const sternx = (z) =>
  z < 5.6
    ? -42.5 - z * 0.1
    : z < 7.4
      ? -43.1 - (z - 5.6) * 1.3
      : -45.4 - (z - 7.4) * 0.25;
function half(x, z) {
  const zz = clamp(z / 16) * 16,
    b =
      (12.25 - 0.02 * max(0, zz - 4) ** 1.7) * (z < 0 ? 1 - (z / 16) ** 2 : 1);
  if (x > 14) {
    const u = clamp((x - 14) / (stem(zz) + 0.05 - 14));
    return b * max(0, 1 - u ** (2.2 + 0.08 * zz)) ** (0.8 - 0.012 * zz);
  }
  const q = clamp((7.5 - zz) / 7.5);
  return b * (1 - (0.3 + 0.62 * q) * clamp((-10 - x) / 36) ** (2.1 + q));
}
const side = (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z];
const RAIL = curve([
  [-46, 10.6],
  [-20, 9.4],
  [5, 9.2],
  [28, 10],
  [47, 11.8],
]);
const DECK = up(RAIL, -3.4),
  POOP = up(RAIL, 2.4),
  CASTLE = up(RAIL, 2);
// The middle of the white band
const LINE = curve([
  [-46, 6.7],
  [-20, 5.6],
  [5, 5.4],
  [28, 6.1],
  [47, 7.7],
]);
const POOPEND = -34,
  FORE = 28.5,
  GANGWAY = -1.6;
const UPPER = [
  [POOP, -80, POOPEND],
  [RAIL, POOPEND, FORE],
  [CASTLE, FORE, 80],
];
const PORTS = [-30.6, -22, -13.4, -4.6, 4, 12.6, 21.2],
  GUNS = [-13.4, 4, 21.2];

// ---------- the planking and copper
const X0 = -52,
  X1 = 52,
  Z0 = -10,
  Z1 = 16,
  COPPER = 1.5;
function hullTextures() {
  const W = 4096,
    H = 1024,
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
  const rule = (k, f, col, w) => {
    k.strokeStyle = col;
    k.lineWidth = w;
    k.beginPath();
    trace(k, f);
    k.stroke();
  };
  g.fillStyle = '#221f1d';
  g.fillRect(0, 0, W, H);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, W, H);
  // Copper sheets four feet long, laid like bricks.
  const cu = Y(COPPER);
  for (let row = 0, y = cu; y < H; row++, y += 46)
    for (let x = row % 2 ? -78 : 0; x < W; x += 156) {
      const q = rnd(),
        wet = max(0, 1 - (y - cu) / 110);
      g.fillStyle = `rgb(${100 + q * 42 - wet * 8},${57 + q * 22 + wet * 3},${32 + q * 14 + wet * 4})`;
      g.fillRect(x, y, 155, 45);
      g.fillStyle = 'rgba(25,12,6,.5)';
      g.fillRect(x, y, 156, 2);
      g.fillRect(x, y, 2, 46);
      h.fillStyle = '#6a6a6a';
      h.fillRect(x, y, 156, 2.5);
      h.fillRect(x, y, 2.5, 46);
    }
  band(g, up(LINE, -0.8), up(LINE, 0.8), '#ddd6c6');
  // Planks: each a slightly different shade, with caulked seams and butts.
  for (const k of [g, h]) {
    k.save();
    k.beginPath();
    k.rect(0, 0, W, cu);
    k.clip();
  }
  for (let k = -7; k < 12; k++) {
    const f = up(LINE, -0.8 + k * 0.8),
      f1 = up(f, 0.8);
    let x = X0 - rnd() * 20;
    while (x < X1) {
      const l = 14 + rnd() * 10,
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
          ? `rgba(255,232,196,${(light - 0.5) * 0.14})`
          : `rgba(10,6,2,${(0.5 - light) * 0.3})`,
      );
      g.restore();
      const y0 = Y(f1(x)),
        y1 = Y(f(x));
      g.fillStyle = 'rgba(0,0,0,.5)';
      g.fillRect(X(x), y0, 2, y1 - y0);
      h.fillStyle = '#404040';
      h.fillRect(X(x), y0, 3, y1 - y0);
      x += l;
    }
    rule(g, f, 'rgba(0,0,0,.5)', 2);
    rule(h, f, '#383838', 3.5);
  }
  // The wale and mouldings stand proud.
  for (const z of [-2.4, -3.6]) {
    rule(h, up(LINE, z), '#d8d8d8', 11);
    rule(g, up(LINE, z + 0.14), 'rgba(170,162,150,.3)', 2);
  }
  for (const z of [-0.8, 0.8]) {
    rule(h, up(LINE, z), '#f0f0f0', 6);
    rule(g, up(LINE, z), 'rgba(110,102,88,.8)', 2.5);
  }
  rule(h, up(RAIL, -0.1), '#ffffff', 9);
  rule(g, up(RAIL, 0.02), 'rgba(170,162,150,.35)', 2.5);
  for (const k of [g, h]) k.restore();
  // Rust, salt and rain have run down it.
  for (let i = 0; i < 800; i++) {
    const x = rnd() * W,
      z = 2 + rnd() * 10,
      l = 20 + rnd() * 110,
      y = Y(z),
      k = rnd();
    const gr = g.createLinearGradient(0, y, 0, y + l),
      col = k < 0.25 ? '120,62,26' : k < 0.6 ? '225,220,205' : '10,8,6';
    gr.addColorStop(0, `rgba(${col},${0.04 + rnd() * 0.1})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x, y, 1 + rnd() * 5, l);
  }
  const salt = g.createLinearGradient(0, Y(4.4), 0, cu);
  salt.addColorStop(0, 'rgba(205,205,190,0)');
  salt.addColorStop(1, 'rgba(205,205,190,.17)');
  g.fillStyle = salt;
  g.fillRect(0, Y(4.4), W, cu - Y(4.4));
  return { map: tex(c), bumpMap: tex(b, false) };
}

export function build(uni, rate = pace()) {
  const kit = createKit({
    uni,
    side,
    hull: hullTextures(),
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
  const paint = (color, roughness = 0.6) =>
    new T.MeshStandardMaterial({ color, roughness, side: T.DoubleSide });
  const cap = paint('#4d443a'),
    tan = paint('#8f5a2c'),
    brown = paint('#4a3524');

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
  const ease = (s) => 1 - (1 - s) ** 1.5;
  for (const s of [1, -1]) {
    grid(
      M.hull,
      (u, v) => {
        const [x, z] = at((x) => -9 + (DECK(x) + 9) * v, ease(u), -80, 80);
        return side(x, z, s);
      },
      120,
      30,
      uvh,
    );
    for (const [r, a, e] of UPPER) {
      const along = (u) => (e > 70 ? ease(u) : u);
      const wall = (o) => (u, v) => {
        const [x, z] = at(
          (x) => DECK(x) + (r(x) - DECK(x)) * v,
          along(u),
          a,
          e,
        );
        return side(x, z, s, o);
      };
      grid(M.hull, wall(0), 48, 10, uvh);
      grid(M.red, wall(-0.5), 48, 2);
      // The rail along the top
      grid(
        cap,
        (u, v) => {
          const [x, z] = at(r, along(u), a, e);
          return side(x, z + 0.14, s, 0.28 - 1 * v);
        },
        48,
        1,
      );
      grid(
        cap,
        (u, v) => {
          const [x, z] = at(r, along(u), a, e);
          return side(x, z + 0.14 - 0.32 * v, s, 0.28);
        },
        48,
        1,
      );
    }
    // Hammocks along the waist under a canvas cover, open at the gangway.
    for (const [x0, x1] of [
      [-32.5, GANGWAY - 1.5],
      [GANGWAY + 1.5, FORE - 1],
    ]) {
      grid(
        M.hammock,
        (u, v) => {
          const x = x0 + (x1 - x0) * u,
            a = PI * v,
            end = min(1, min(x - x0, x1 - x) / 0.6) ** 0.5,
            h = (0.95 + 0.05 * sin(x * 2.3) + 0.035 * sin(x * 5.1 + 1)) * end;
          return [
            x,
            s * (half(x, RAIL(x)) - 0.25 + 0.44 * cos(a) * (0.6 + 0.4 * end)),
            RAIL(x) + 0.12 + h * sin(a) ** 0.6,
          ];
        },
        Math.round((x1 - x0) * 3),
        10,
      );
      for (let x = x0 + 1; x < x1; x += 4) {
        const z = RAIL(x),
          y = half(x, z) + 0.2;
        tube(M.iron, [x, s * y, z], [x, s * y, z + 1], 0.06, 0.06, 5);
      }
    }
    // Open rails round the poop and forecastle
    for (const [f, a, b, h] of [
      [POOP, -45.4, POOPEND, 2.6],
      [CASTLE, FORE, 41, 2.2],
    ]) {
      const n = Math.round((b - a) / 2.9),
        top = [];
      for (let i = 0; i <= n; i++) {
        const x = a + ((b - a) * i) / n,
          p = side(x, f(x), s, -0.3),
          q = [p[0], p[1], p[2] + h];
        tube(M.iron, p, q, 0.075, 0.06, 6);
        top.push(q);
      }
      pipe(cap, top, 0.13);
      pipe(
        M.iron,
        top.map((p) => [p[0], p[1], p[2] - h * 0.45]),
        0.045,
      );
    }
  }
  // The stern, with the windows of the poop cabin, and the rudder
  grid(
    M.hull,
    (u, v) => {
      const z = -9 + (POOP(-46) + 9) * v,
        x = sternx(z);
      return [x, half(x, z) * (2 * u - 1), z];
    },
    8,
    30,
    uvh,
  );
  for (const y of [-5.4, -1.8, 1.8, 5.4]) {
    const z = 10.4,
      x = sternx(z);
    box(M.white, [x - 0.05, y, z], 0.25, 2.3, 2.3);
    box(M.glass, [x - 0.12, y, z], 0.25, 1.9, 1.9);
    box(M.white, [x - 0.16, y, z], 0.25, 0.14, 1.9);
  }
  box(M.black, [-44, 0, 2.6], 2.6, 0.7, 5.6);
  box(M.spar, [-44, 0, -4], 3, 0.7, 7.6);
  const deck = (a, e, zf) =>
    grid(
      M.deck,
      (u, v) => {
        const x = max(a, sternx(zf(a)) + 0.4),
          q = x + (min(e, stem(12) - 0.6) - x) * u;
        return [q, max(0, half(q, zf(q)) - 0.3) * (2 * v - 1), zf(q)];
      },
      40,
      4,
      (q) => [q[0] / 12, q[1] / 12],
    );
  deck(-60, POOPEND, up(POOP, -0.1));
  deck(POOPEND, FORE, DECK);
  deck(FORE, 60, up(CASTLE, -0.1));
  // White panelling across the front of the poop, with the doors of the cabin
  for (const [x, f] of [
    [POOPEND, POOP],
    [FORE, CASTLE],
  ]) {
    const z0 = DECK(x),
      z1 = f(x),
      w = half(x, z0) - 0.3;
    box(M.white, [x, 0, (z0 + z1) / 2], 0.3, 2 * w, z1 - z0);
    box(cap, [x, 0, z1 + 0.05], 0.7, 2 * w, 0.28);
    for (let y = -8; y <= 8; y += 3.2)
      box(
        abs(y) < 2 ? M.spar : M.hammock,
        [x + 0.12, y, (z0 + z1) / 2 - 0.1],
        0.2,
        2.3,
        z1 - z0 - 1.2,
      );
    for (let y = -w; y <= w + 0.01; y += w / 4)
      tube(
        M.iron,
        [x, y, z1],
        [x, y, z1 + (f === POOP ? 2.6 : 2.2)],
        0.075,
        0.06,
        6,
      );
    const h = z1 + (f === POOP ? 2.6 : 2.2);
    tube(cap, [x, -w, h], [x, w, h], 0.13, 0.13, 6);
  }

  // ---------- ports, guns and the side
  const onSide = (m, x, z, w, h, o, t = 0.24) => {
    const sl = (half(x + 1, z) - half(x - 1, z)) / 2;
    for (const s of [1, -1])
      box(m, [x, s * (half(x, z) + o), z], w, t, h, -s * sl);
  };
  for (const x of PORTS) {
    const z = LINE(x),
      open = GUNS.includes(x);
    onSide(M.black, x, z, 2.5, 2.4, 0.02);
    onSide(open ? M.hole : M.dark, x, z, 1.95, 1.85, 0.07);
    if (!open) {
      // A closed lid, with its hinges
      for (const dx of [-0.55, 0.55])
        onSide(M.iron, x + dx, z, 0.18, 1.7, 0.12);
      continue;
    }
    for (const s of [1, -1]) {
      const y = half(x, z);
      tube(
        M.iron,
        [x, s * (y - 0.8), z - 0.1],
        [x, s * (y + 2.4), z + 0.08],
        0.44,
        0.32,
      );
      tube(
        M.iron,
        [x, s * (y + 2.05), z + 0.06],
        [x, s * (y + 2.4), z + 0.08],
        0.34,
        0.42,
      );
      tube(
        M.hole,
        [x, s * (y + 2.4), z + 0.08],
        [x, s * (y + 2.42), z + 0.08],
        0.24,
      );
    }
  }
  // Steps up to the gangway
  for (let z = 2.4; z < 9; z += 0.8)
    onSide(
      abs(z - LINE(GANGWAY)) < 0.8 ? M.white : cap,
      GANGWAY,
      z,
      1.9,
      0.18,
      0.25,
      0.6,
    );
  // The side windows of the poop cabin, and the hawse holes in their white panel
  for (const x of [-42.6, -39.2]) {
    const z = RAIL(x) - 0.4;
    onSide(M.gold, x, z, 2.2, 2.2, 0.03);
    onSide(M.glass, x, z, 1.75, 1.75, 0.08);
    onSide(M.white, x, z, 0.12, 1.75, 0.12);
    onSide(M.white, x, z, 1.75, 0.12, 0.12);
  }
  for (const s of [1, -1])
    for (const x of [40.2, 42.2]) {
      const z = LINE(x) + 0.05,
        y = half(x, z),
        a = [x, s * (y - 0.2), z],
        n = [0.55, s * 0.83, 0],
        out = (d) => a.map((p, i) => p + n[i] * d);
      tube(M.black, a, out(0.5), 0.62, 0.56);
      tube(M.hole, a, out(0.52), 0.36);
    }

  // ---------- on deck
  box(M.spar, [-24, 0, DECK(-24) + 1.3], 6, 4.8, 2.6);
  box(M.glass, [-24, 0, DECK(-24) + 2.65], 5, 3.8, 0.2);
  box(M.white, [-39, 0, POOP(-39) + 0.6], 4.8, 4.6, 1.2);
  box(M.glass, [-39, 0, POOP(-39) + 1.25], 4.2, 4, 0.2);
  // The compass for taking bearings, on a pillar at the front of the poop
  tube(M.spar, [-35.2, 3, POOP(-35)], [-35.2, 3, POOP(-35) + 2.8], 0.42, 0.24);
  blob(M.gold, [-35.2, 3, POOP(-35) + 3.2], 0.5, 0.5, 0.45);
  for (const x of [-31, -22, -12.6]) {
    for (const s of [-1, 1])
      tube(M.spar, [x, s * 8.4, DECK(x)], [x, s * 8.4, 12.2], 0.34);
    box(M.spar, [x, 0, 12.3], 0.7, 18, 0.6);
  }
  for (const x of [5, 18]) {
    for (const s of [-1, 1])
      tube(M.spar, [x, s * 4, DECK(x)], [x, s * 4, 10.6], 0.34);
    box(M.spar, [x, 0, 10.7], 0.7, 9, 0.6);
  }

  /** z is the height of her side amidships. A whaleboat is sharp at both ends, and the yawl has a flat stern. */
  function clinker(x, y, z, l, w, deep, main, top, flat = false) {
    const point = (u, a, o = 0) => {
      const wide =
        u < 0 && flat
          ? 1 - 0.42 * abs(u) ** 2.6
          : max(0, 1 - abs(u) ** 2.3) ** 0.85;
      return [
        x + (l / 2 + o * 0.3) * u * (1 - 0.09 * sin(a) * abs(u)),
        y + (w / 2) * wide * cos(a) * (1 + 0.12 * sin(a)) + o * cos(a) * wide,
        z + 1.4 * abs(u) ** 2.4 - deep * sin(a) ** 0.85 - o * sin(a) * 0.5,
      ];
    };
    const strakes = 6;
    for (const f of [(a) => a, (a) => PI - a])
      for (let i = 0; i < strakes; i++) {
        const a0 = (PI / 2) * (i / strakes),
          a1 = (PI / 2) * ((i + 1) / strakes);
        // Each strake laps over the one below.
        grid(
          i ? main : top,
          (u, v) => point(2 * u - 1, f(a0 + (a1 - a0) * v), i ? 0.1 * v : 0.12),
          28,
          1,
        );
      }
    if (flat)
      grid(
        M.spar,
        (u, v) => {
          const a = PI * u,
            p = point(-1, a);
          return [p[0], y + (p[1] - y) * v, z + 1.4 + (p[2] - z - 1.4) * v];
        },
        12,
        2,
      );
    grid(
      brown,
      (u, v) => {
        const s = 2 * u - 1,
          a = point(s, 0.9);
        return [a[0], y + (a[1] - y) * (2 * v - 1), a[2]];
      },
      24,
      2,
    );
    for (const k of [-0.62, -0.32, 0, 0.32, 0.62]) {
      const p = point(k, 0.18);
      box(M.spar, [p[0], y, p[2]], 0.8, 2 * (p[1] - y), 0.14);
    }
  }
  const boats = -25,
    out = 16.4,
    hung = RAIL(boats) + 3.6;
  for (const y of [-4.2, 3.8])
    clinker(-21.5, y, 15, 24.8, 5.4, 2.4, M.white, M.black);
  clinker(11.5, 0, 13.6, 19, 7, 2.9, tan, M.white, true);
  for (const s of [1, -1]) {
    clinker(boats, s * out, hung, 24.8, 5.2, 2.3, M.white, M.black);
    for (const u of [-7.5, 7.5]) {
      const x = boats + u,
        z = RAIL(x),
        y = half(x, z);
      pipe(
        M.iron,
        [
          [x, s * (y + 0.1), z - 1.4],
          [x, s * (y + 0.3), z + 3],
          [x, s * (y + 1.7), z + 6],
          [x, s * out, z + 6.8],
        ],
        0.2,
      );
      for (const d of [-0.1, 0.1])
        rope([x + d, s * out, z + 6.7], [x + d, s * out, hung - 0.6], 0.05);
      blob(M.black, [x, s * out, z + 6.3], 0.24, 0.16, 0.34);
      blob(M.black, [x, s * out, hung + 0.7], 0.24, 0.16, 0.34);
    }
  }

  // ---------- head
  const knee = new T.Shape();
  [
    [42, -3],
    [45.2, 0],
    [46.6, 2.4],
    [48.6, 6.6],
    [50.9, 10],
    [52.3, 12],
    [51, 12.7],
    [49.4, 11.9],
    [46.8, 11.6],
    [45, 6],
    [43, 0],
    [41, -3],
  ].forEach((p, i) => knee[i ? 'lineTo' : 'moveTo'](...p));
  {
    const g = new T.ExtrudeGeometry(knee, {
      depth: 0.7,
      bevelEnabled: true,
      bevelSize: 0.15,
      bevelThickness: 0.15,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.35);
    put(M.black, g);
  }
  // White rails and cheeks sweep up to the figurehead.
  for (const s of [1, -1]) {
    for (const [z0, z1, r] of [
      [11.6, 12.4, 0.2],
      [9.6, 11.2, 0.17],
      [7.8, 10, 0.17],
    ]) {
      const a = side(40.6, z0 + 0.6, s, 0.1),
        b = side(44.4, z0 + 0.1, s, 0.5);
      pipe(M.white, [a, b, [48, s * 1.3, z0 + 0.5], [50.8, s * 0.5, z1]], r);
    }
    for (const x of [45.8, 47.6]) {
      const y = x < 46 ? 2.7 : 1.5;
      tube(M.dark, [x, s * y, 11.8], [x, s * y * 0.9, 8.4], 0.13);
    }
  }
  // A small carved beagle, looking ahead
  {
    const dog = (a, y, z) => [51.7 + a, y, 13 + z];
    pipe(
      M.white,
      [dog(-1.7, 0, -2.2), dog(-0.6, 0, -1), dog(0, 0, 0.4), dog(0.4, 0, 1.4)],
      0.86,
    );
    for (const k of [0, 1, 2, 3, 4, 5, 6, 7]) {
      // His collar
      const a = (PI * k) / 4,
        at = (b) =>
          dog(-0.25 + 0.75 * cos(b), 0.93 * sin(b), -0.3 - 0.45 * cos(b));
      tube(M.gold, at(a), at(a + PI / 4), 0.14, 0.14, 6);
    }
    blob(M.white, dog(-1.7, 0, -2.2), 0.86, 0.86, 0.86);
    blob(M.white, dog(0.6, 0, 2), 1.15, 1, 1.02);
    blob(tan, dog(0.3, 0, 2.35), 1.04, 0.97, 0.82);
    tube(M.white, dog(1.2, 0, 1.85), dog(2.5, 0, 1.6), 0.7, 0.52);
    blob(M.white, dog(2.5, 0, 1.58), 0.42, 0.52, 0.52);
    blob(M.black, dog(2.83, 0, 1.86), 0.2, 0.27, 0.2);
    for (const s of [1, -1]) {
      blob(tan, dog(0.1, s * 1, 1.35), 0.66, 0.2, 1.3, 0.12);
      blob(M.black, dog(1.4, s * 0.62, 2.45), 0.16, 0.13, 0.17);
      tube(M.dark, dog(1.7, s * 0.6, 1.4), dog(2.7, s * 0.44, 1.4), 0.05);
    }
  }

  // ---------- anchors, hung from the catheads
  for (const s of [1, -1]) {
    const o = (x, z, k) => [x, s * (half(x, z) + k), z],
      a = o(37.4, 12.4, -2),
      b = o(39.2, 13.6, 3.2);
    tube(M.dark, a, b, 0.5, 0.45, 4);
    const ring = [39, b[1] - s * 0.3, 11],
      crown = o(30.6, 9.4, 1.5);
    rope(b, ring, 0.13);
    rope(o(31.5, CASTLE(31.5), 0.3), crown, 0.12);
    tube(M.iron, ring, crown, 0.24, 0.38);
    const c = lerp(ring, crown, 0.1);
    for (const k of [-1, 1]) {
      tube(
        M.spar,
        c,
        [c[0] + k * 0.4, c[1] + k * s * 1.4, c[2] + k * 3.4],
        0.46,
        0.28,
        4,
      );
      const fluke = [0, 1, 2, 3, 4, 5, 6].map((t) => [
        crown[0] + 3 * (t / 6) ** 2,
        crown[1] + (k * s * 0.35 * 3.5 * t) / 6,
        crown[2] + (k * 0.93 * 3.5 * t) / 6,
      ]);
      pipe(M.iron, fluke, 0.3, 12);
      blob(M.iron, fluke[5], 0.32, 0.75, 0.75, k * -0.6);
    }
    const g = new T.TorusGeometry(0.6, 0.1, 6, 16);
    g.translate(ring[0], ring[2], ring[1]);
    put(M.iron, g);
  }

  // ---------- masts and rigging
  const fore = mast(29, 1, 41, 49, 76, 92, 103, 0.76),
    main = mast(-5.6, 2.2, 46, 55, 86, 103, 115, 0.82),
    miz = mast(-34.5, 5, 33, 39, 58, 58, 67, 0.52);
  const channel = (sh, bs) => {
    const f = up(RAIL, -1.4),
      all = [...sh, ...bs];
    return {
      f,
      ends: [min(...all) - 1, max(...all) + 1],
      sh,
      bs,
      at: (x, s, o = 1.4, dz = 0) => [x, s * (half(x, f(x)) + o), f(x) + dz],
    };
  };
  const MAIN = [
      [43.4, 25, 0.56],
      [77.5, 19.4, 0.44],
      [97, 13.2, 0.3],
      [109.6, 9, 0.2],
    ],
    HEAD = [
      [38.6, 23, 0.52],
      [68.6, 18, 0.4],
      [86.8, 12.2, 0.28],
      [98, 8.4, 0.19],
    ];
  // The shrouds are spread so that none is in front of a gun, a port or a cabin window.
  rig(miz, channel([-35.1, -36.2, -37.3], [-40.9]), []);
  rig(
    main,
    channel([-7.2, -9.2, -11.1, -15, -16.8, -18.4], [-19.9, -23.4, -25.1]),
    MAIN,
  );
  rig(fore, channel([27.4, 25.5, 23.6, 20.2, 18.5], [16.9, 15.2, 11.4]), HEAD);
  // The part of each mast above its top is black.
  for (const [m, k] of [
    [fore, 0.76],
    [main, 0.82],
    [miz, 0.52],
  ])
    tube(M.black, m.at(m.top - 2.5), m.at(m.cap - 0.3), 1.12 * k, 1.05 * k);

  // ---------- bowsprit
  const bs = (t) => [43 + 20 * t, 0, 12.2 + 7.6 * t],
    jb = (t) => lerp([56, 0, 18.4], [82, 0, 28.4], t),
    striker = [63.4, 0, 9.6];
  tube(M.dark, bs(-0.2), bs(1), 0.92, 0.7);
  tube(M.spar, jb(0), jb(1), 0.44, 0.22);
  box(M.dark, bs(0.98), 0.9, 1.3, 2.2);
  tube(M.dark, bs(0.98), striker, 0.2, 0.12);
  for (const t of [0.3, 0.36]) tube(M.black, bs(t), bs(t + 0.02), 1, 0.99);
  for (const [a, b, r] of [
    [bs(0.97), [46.9, 0, 3.4], 0.12],
    [bs(0.75), [46.6, 0, 2.6], 0.11],
    [striker, [47.4, 0, 5], 0.06],
    [striker, jb(0.96), 0.06],
    [striker, jb(0.6), 0.06],
    [bs(0.96), side(40.5, 12, 1), 0.06],
    [bs(0.96), side(40.5, 12, -1), 0.06],
    [jb(0.95), side(39.5, 13, 1), 0.05],
    [jb(0.95), side(39.5, 13, -1), 0.05],
  ])
    rope(a, b, r);

  // ---------- stays and braces
  const mainTop = [main.at(main.top, 1.3), fore.at(14, 1.6)],
    mainTopmast = [main.at(main.tm - 5, 1), fore.at(fore.top + 1.5, -0.8)],
    mainTopgallant = [main.at(main.tg), fore.at(fore.tm - 5)];
  stay(miz.at(miz.top), main.at(13, -1), 0.08);
  stay(miz.at(miz.tm), main.at(main.top - 1), 0.055);
  stay(...mainTop, 0.13);
  rope(...mainTopmast, 0.09);
  stay(...mainTopgallant, 0.06);
  stay(main.at(main.truck - 2.6, 1.8), fore.at(fore.tg), 0.05);
  const heads = [
    [fore.top, bs(0.4), 0.13],
    [fore.tm - 5, bs(0.97), 0.09],
    [fore.tm - 1, jb(0.6), 0.07],
    [fore.tg, jb(0.96), 0.06],
  ];
  for (const [z, b, q] of heads) rope(fore.at(z, 2), b, q, 0.25);
  // The braces of the main mast lead aft. Those of the fore lead to blocks on the stays, clear of the main sails.
  for (const s of [1, -1]) {
    for (const [i, to] of [
      [-43, s * 9.6, POOP(-43) + 0.2],
      miz.at(38, 0, s * 0.6),
      miz.at(56, 0, s * 0.3),
      miz.at(64, 0, s * 0.2),
    ].entries())
      rope(arm(main, MAIN[i][0], MAIN[i][1] * 0.97, s), to, 0.05, 1);
    for (const [i, to] of [
      onStay(...mainTop, 0.42),
      lerp(...mainTopmast, 0.42),
      onStay(...mainTopgallant, 0.4),
      onStay(main.at(main.truck - 2.6, 1.8), fore.at(fore.tg), 0.4),
    ].entries())
      rope(arm(fore, HEAD[i][0], HEAD[i][1] * 0.97, s), to, 0.05, 1);
  }
  // Sheets, which hold down the corners of the lowest sails
  for (const [m, z, h, to] of [
    [fore, 19.4, 20.4, [8, 12.6, 9.6]],
    [main, 20, 22.4, [-11.4, 12.4, 9.6]],
  ])
    for (const s of [1, -1]) {
      const c = m.at(z, 3);
      rope(
        [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z],
        [to[0], to[1] * s, to[2]],
        0.075,
      );
    }

  // ---------- people, with Darwin in brown on the poop
  for (const [x, y, z, coat, hat] of [
    [-37.2, 6.8, POOP(-37), brown, 1],
    [-42, 7, POOP(-42), M.blue, 1],
    [-41, -4, POOP(-41), M.blue, 1],
    [-9, 8, DECK(-9), M.white],
    [1, 9, DECK(1), M.red],
    [23.5, 7, DECK(23), M.white],
    [31.5, 5, CASTLE(31), M.blue],
    [35.6, -2, CASTLE(35), M.white],
    [36.8, 4, CASTLE(37), M.red],
  ])
    man(x, y, z, coat, hat);

  // ---------- sails
  square(main, 42.8, 22, 20, 22.4, 5.6, 3.2, 1);
  square(main, 76.9, 17.4, 45.6, 23.2, 6.4, 4.4, 3);
  square(main, 96.5, 11.8, 79, 17.8, 4, 2.2);
  square(main, 109.2, 7.8, 98.2, 12.2, 2.6, 1.2);
  square(fore, 38, 20.2, 19.4, 20.4, 4.2, 2.8, 1);
  square(fore, 68, 16.2, 40.8, 21.4, 4.6, 4, 3);
  square(fore, 86.3, 11, 70.2, 16.6, 2.6, 2);
  square(fore, 97.6, 7.2, 88, 11.2, 2.2, 1.1);
  const on = (i, a, b) => {
    const [z, foot] = heads[i],
      head = fore.at(z, 2);
    return [lerp(foot, head, a), lerp(foot, head, b)];
  };
  triangle(
    lerp(mainTopmast[1], mainTopmast[0], 0.06),
    lerp(mainTopmast[1], mainTopmast[0], 0.7),
    [6, 9.5, 37],
    2.6,
    [[-3, 12.3, 9.8]],
  );
  triangle(...on(1, 0.05, 0.72), [41.4, 8.6, 24], 3.6, [
    [36, 12, 14],
    [30, 12.4, 11.8],
  ]);
  triangle(...on(2, 0.05, 0.76), [50, 9, 26.5], 4, [
    [41, 13, 17],
    [33, 12.6, 12],
  ]);
  triangle(...on(3, 0.05, 0.64), [60, 10, 31.5], 3.8, [
    [50, 15, 24],
    [40, 14, 15],
    [34.5, 12.4, 12.2],
  ]);
  {
    const sw = rad(14),
      d = [-cos(sw), sin(sw)],
      j = miz.at(18.6, -0.8),
      th = miz.at(33.5, -0.8),
      pk = [th[0] + d[0] * 19.5, th[1] + d[1] * 19.5, 47],
      ce = [j[0] + d[0] * 27.5, j[1] + d[1] * 26, 20.6];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(th, j, v), lerp(pk, ce, v), u),
          w =
            2.9 *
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
      22,
      1,
      false,
    );
    const end = lerp(th, pk, 1.07),
      boom = miz.at(17.2, -0.4),
      tip = lerp(boom, [ce[0], ce[1], 19.4], 1.08);
    tube(M.spar, miz.at(33.3), end, 0.32, 0.18);
    tube(M.spar, boom, tip, 0.42, 0.26);
    for (const t of [0.5, 0.98])
      rope(miz.at(miz.cap + 2), lerp(th, pk, t), 0.05);
    rope(ce, [ce[0] - 0.4, ce[1], 19.5], 0.07);
    rope(lerp(boom, tip, 0.72), [-44.6, 0, POOP(-44) + 0.3], 0.08);
    rope(tip, miz.at(miz.cap), 0.045);
    rope([pk[0] - 0.6, pk[1] + 0.4, pk[2]], tip, 0.03);
    flags.push({
      at: [pk[0] - 0.4, pk[1] + 0.5, pk[2] - 0.8],
      l: 17,
      h: 9,
      amp: 1.1,
      paint: ensign,
    });
  }
  flags.push({
    at: [main.at(115)[0] + 1.2, 0, 114.8],
    l: 30,
    h: 1.9,
    amp: 1.4,
    taper: 0.8,
    paint: pennant,
  });

  function ensign(g, W, H) {
    const red = '#9c2a22',
      white = '#e8e0cc',
      blue = '#1d2f52',
      w = W * 0.5,
      h = H * 0.5;
    g.fillStyle = red;
    g.fillRect(0, 0, W, H);
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.fillStyle = blue;
    g.fillRect(0, 0, w, h);
    const spoke = (x, y, off, col, width) => {
      // From the middle to a corner, moved sideways by off
      const l = Math.hypot(w, h) / 2,
        n = [(-y * h) / 2 / l, (x * w) / 2 / l];
      g.strokeStyle = col;
      g.lineWidth = h * width;
      g.beginPath();
      g.moveTo(w / 2 + n[0] * off * h, h / 2 + n[1] * off * h);
      g.lineTo(
        w / 2 + (x * w * 1.1) / 2 + n[0] * off * h,
        h / 2 + (y * h * 1.1) / 2 + n[1] * off * h,
      );
      g.stroke();
    };
    const corners = [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ];
    for (const [x, y] of corners) spoke(x, y, 0, white, 0.2);
    // St Patrick's cross, since 1801, turns about the middle.
    for (const [x, y] of corners) spoke(x, y, -0.033, red, 0.067);
    for (const [c, k] of [
      [white, 0.34],
      [red, 0.2],
    ]) {
      g.fillStyle = c;
      g.fillRect(w / 2 - (h * k) / 2, 0, h * k, h);
      g.fillRect(0, h / 2 - (h * k) / 2, w, h * k);
    }
    g.restore();
  }
  function pennant(g, W, H) {
    for (const [i, c] of ['#9c2a22', '#e8e0cc', '#1d2f52'].entries()) {
      g.fillStyle = c;
      g.fillRect(0, (H * i) / 3, W, H / 3 + 1);
    }
    g.fillStyle = '#e8e0cc';
    g.fillRect(0, 0, W * 0.15, H);
    g.fillStyle = '#9c2a22';
    g.fillRect(0, H * 0.36, W * 0.15, H * 0.28);
    g.fillRect(W * 0.06, 0, W * 0.014, H);
  }
  return kit.finish();
}
