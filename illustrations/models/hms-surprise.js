// HMS Surprise. Her hull, ports, channels, masts and head are measured from the
// Admiralty's survey of the real ship, drawn at Plymouth in 1796
// (commons.wikimedia.org, "Plan of HMS Surprise.jpg"; positions are its
// pixels). It gives no colours, so those follow the ship used in the film
// Master and Commander. Neither shows how tall the real masts were, so the
// heights above the deck are estimates.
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
  V,
} from './kit.js';
const { sin, cos, PI, max, min } = Math;

/** Her outline at the water in GLSL, which must match half(), and where it ends. */
export const waterline = {
  bow: 59,
  stern: -66,
  hull: `float hull(float x) { return x > 8. ? 15.8*pow(max(0.,1.-pow(min(1.,(x-8.)/52.3),2.385)),.708) : 15.8*(1.-.528*pow(min(1.,(8.-x)/73.),3.)); }`,
};

// ---------- lines of the plan
const plan = (px, py) => [(px - 828) / 7.3, (215 - py) / 7.3];
const line = (...pts) => curve(pts.map((a) => plan(...a)));
const QUARTER = line([303, 72], [400, 82], [498, 89], [690, 97], [806, 98]);
const WAIST = line([806, 127], [1044, 127]);
const FORE = line([1044, 103], [1170, 100], [1295, 93]);
const TOP = line(
  [331, 117],
  [435, 122],
  [572, 130],
  [709, 136],
  [846, 138],
  [1051, 138],
  [1189, 136],
  [1290, 131],
);
const FOOT = line(
  [331, 150],
  [435, 158],
  [572, 165],
  [709, 169],
  [846, 171],
  [1051, 171],
  [1189, 168],
  [1290, 163],
);
const PORTS = line(
  [435, 137],
  [503, 141.5],
  [572, 145],
  [640, 147.5],
  [709, 149.5],
  [778, 150.5],
  [914, 151],
  [1051, 151],
  [1189, 149.5],
);
const BREAK = plan(806, 0)[0],
  BEAK = plan(1044, 0)[0];
const UPPER = [
  [QUARTER, -80, BREAK],
  [WAIST, BREAK, BEAK],
  [FORE, BEAK, 80],
];
const stem = (z) => 59.9 + min(z, 5) * 0.34 + max(z - 5, 0) * 0.17;
const sternx = (z) =>
  z < 6.8
    ? -64.8
    : z < 9.2
      ? -64.8 - (z - 6.8) * 1.33
      : -68 - (z - 9.2) * 0.375;
function half(x, z) {
  const zz = max(0, z),
    tumble =
      (1 - 0.11 * max(0, min(1, (zz - 6) / 12)) ** 1.3) *
      (z < 0 ? 1 - (z / 20) ** 2 : 1);
  if (x > 8) {
    const u = min(1, (x - 8) / (stem(zz) - 8));
    return (
      15.8 * tumble * max(0, 1 - u ** (2.3 + zz * 0.085)) ** (0.72 - 0.012 * zz)
    );
  }
  return (
    15.8 *
    tumble *
    (1 - (0.55 - 0.022 * min(zz, 14)) * min(1, (8 - x) / 73) ** 3)
  );
}
const side = (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z];

// ---------- the planking and copper
const X0 = -76,
  X1 = 76,
  Z0 = -12,
  Z1 = 24;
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
  const rule = (k, f, col, w, a = -80, e = 80) => {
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
  g.fillStyle = '#1d1a18';
  g.fillRect(0, 0, W, H);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, W, H);
  // Copper sheets, green where the water washes them.
  const cu = Y(1.5);
  for (let row = 0, y = cu; y < H; row++, y += 34)
    for (let x = row % 2 ? -52 : 0; x < W; x += 104) {
      // laid like bricks
      const q = rnd(),
        wet = max(0, 1 - (y - cu) / 110);
      g.fillStyle = `rgb(${100 + q * 42 - wet * 8},${57 + q * 22 + wet * 3},${32 + q * 14 + wet * 4})`;
      g.fillRect(x, y, 103, 33);
      g.fillStyle = 'rgba(25,12,6,.5)';
      g.fillRect(x, y, 104, 1.6);
      g.fillRect(x, y, 1.6, 34);
      h.fillStyle = '#6a6a6a';
      h.fillRect(x, y, 104, 2);
      h.fillRect(x, y, 2, 34);
    }
  band(g, FOOT, TOP, '#c08a34');
  band(g, up(FOOT, -0.9), FOOT, '#151311');
  // Planks: each a slightly different shade, with caulked seams and butts.
  for (let k = -11; k < 17; k++) {
    const f = up(FOOT, k * 0.82),
      f1 = up(FOOT, (k + 1) * 0.82);
    let x = X0 - rnd() * 20;
    while (x < X1) {
      const l = 16 + rnd() * 12,
        light = rnd();
      g.save();
      g.beginPath();
      g.rect(X(x), 0, X(x + l) - X(x), cu);
      g.clip();
      band(
        g,
        f,
        f1,
        light > 0.5
          ? `rgba(255,226,170,${(light - 0.5) * 0.2})`
          : `rgba(20,10,0,${(0.5 - light) * 0.34})`,
      );
      g.restore();
      const y0 = Y(f1(x)),
        y1 = Y(f(x));
      if (y1 < cu) {
        g.fillStyle = 'rgba(0,0,0,.45)';
        g.fillRect(X(x), y0, 1.6, y1 - y0);
        h.fillStyle = '#404040';
        h.fillRect(X(x), y0, 2.5, y1 - y0);
      }
      x += l;
    }
    g.save();
    g.beginPath();
    g.rect(0, 0, W, cu);
    g.clip();
    rule(g, f, 'rgba(0,0,0,.5)', 1.7);
    g.restore();
    h.save();
    h.beginPath();
    h.rect(0, 0, W, cu);
    h.clip();
    rule(h, f, '#383838', 3);
    h.restore();
  }
  // Wales and mouldings stand proud.
  for (const z of [-0.2, -1.6, -3]) {
    rule(h, up(FOOT, z), '#d8d8d8', 9);
    rule(g, up(FOOT, z + 0.16), 'rgba(150,145,135,.35)', 2);
  }
  rule(g, up(TOP, 0.1), '#8b6322', 6);
  rule(h, up(TOP, 0.1), '#ffffff', 8);
  for (const [a, e] of [
    [-80, BREAK],
    [BEAK, 80],
  ]) {
    rule(g, up(TOP, 2.3), '#8e3527', 8, a, e);
    rule(h, up(TOP, 2.3), '#f0f0f0', 8, a, e);
  }
  for (const [r, a, e] of UPPER) rule(g, up(r, -0.15), '#c3923d', 7, a, e);
  // Rust, salt and rain have run down it.
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W,
      z = 2 + rnd() * 17,
      l = 20 + rnd() * 110,
      y = Y(z),
      k = rnd();
    const gr = g.createLinearGradient(0, y, 0, y + l),
      col = k < 0.25 ? '120,62,26' : k < 0.6 ? '225,220,205' : '10,8,6';
    gr.addColorStop(0, `rgba(${col},${0.05 + rnd() * 0.13})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x, y, 1 + rnd() * 5, l);
  }
  const salt = g.createLinearGradient(0, Y(5), 0, cu);
  salt.addColorStop(0, 'rgba(205,205,190,0)');
  salt.addColorStop(1, 'rgba(205,205,190,.17)');
  g.fillStyle = salt;
  g.fillRect(0, Y(5), W, cu - Y(5));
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
        const [x, z] = at((x) => -11 + (TOP(x) + 11) * v, ease(u), -80, 80);
        return side(x, z, s);
      },
      110,
      26,
      uvh,
    );
    for (const [r, a, e] of UPPER) {
      const wall = (o) => (u, v) => {
        const [x, z] = at(
          (x) => TOP(x) + (r(x) - TOP(x)) * v,
          e > 70 ? ease(u) : u,
          a,
          e,
        );
        return side(x, z, s, o);
      };
      grid(M.hull, wall(0), 40, 4, uvh);
      grid(M.red, wall(-0.7), 40, 2);
      grid(
        M.ochre,
        (u, v) => {
          const [x, z] = at(r, e > 70 ? ease(u) : u, a, e);
          return side(x, z + 0.12, s, 0.3 - 1.25 * v);
        },
        40,
        1,
      );
      grid(
        M.ochre,
        (u, v) => {
          const [x, z] = at(r, e > 70 ? ease(u) : u, a, e);
          return side(x, z + 0.12 - 0.35 * v, s, 0.3);
        },
        40,
        1,
      );
    }
    // Hammocks, rolled and stowed in the nettings.
    for (const [r, x0, x1] of [
      [QUARTER, -64, BREAK - 1],
      [WAIST, BREAK + 1.5, BEAK - 1.5],
      [FORE, BEAK + 1, 54],
    ]) {
      // One canvas cover over them all, slightly uneven from what is underneath, between iron stanchions.
      grid(
        M.hammock,
        (u, v) => {
          const x = x0 + (x1 - x0) * u,
            z = r(x),
            a = PI * v,
            end = min(1, min(x - x0, x1 - x) / 0.7) ** 0.5,
            h = (1.12 + 0.05 * sin(x * 2.3) + 0.035 * sin(x * 5.1 + 1)) * end;
          return [
            x,
            s * (half(x, z) - 0.35 + 0.52 * cos(a) * (0.6 + 0.4 * end)),
            z + 0.1 + h * sin(a) ** 0.6,
          ];
        },
        Math.round((x1 - x0) * 3),
        10,
      );
      for (let x = x0 + 2; x < x1; x += 5) {
        const z = r(x),
          y = half(x, z) + 0.22;
        tube(M.iron, [x, s * y, z], [x, s * y, z + 1.15], 0.07, 0.07, 5);
      }
    }
  }
  grid(
    M.hull,
    (u, v) => {
      const z = -11 + (QUARTER(-70) + 11) * v,
        x = sternx(z);
      return [x, half(x, z) * (2 * u - 1), z];
    },
    8,
    24,
    uvh,
  );
  const deck = (a, e, zf) =>
    grid(
      M.deck,
      (u, v) => {
        const x = a + (min(e, stem(12) - 0.6) - a) * u,
          z = zf(x);
        return [x, (half(x, z) - 0.4) * (2 * v - 1), z];
      },
      40,
      4,
      (q) => [q[0] / 16, q[1] / 16],
    );
  deck(-69, BREAK, up(TOP, 1.2));
  deck(BREAK, BEAK, up(TOP, -4));
  deck(BEAK, 60, up(TOP, 1.2));
  grid(
    M.red,
    (u, v) => [
      BREAK,
      (half(BREAK, 14) - 0.4) * (2 * u - 1),
      TOP(BREAK) - 4 + 5.2 * v,
    ],
    2,
    1,
  );
  grid(
    M.red,
    (u, v) => [
      BEAK,
      (half(BEAK, 14) - 0.4) * (2 * u - 1),
      TOP(BEAK) - 4 + 5.2 * v,
    ],
    2,
    1,
  );
  for (const x of [BREAK, BEAK]) {
    for (let y = -11; y <= 11; y += 2.2)
      tube(M.ochre, [x, y, TOP(x) + 1.2], [x, y, TOP(x) + 4], 0.16);
    box(M.dark, [x, 0, TOP(x) + 4.1], 0.5, 23, 0.3);
  }

  // ---------- guns and ports
  function gun(x, zf, w, h, lid, s) {
    const z = zf(x),
      o = half(x, z),
      sl = (half(x + 1, z) - half(x - 1, z)) / 2;
    box(M.hole, [x, s * (o - 0.32), z], w, 0.8, h, -s * sl);
    for (const [dx, dz, l, k] of [
      [0, h / 2, w + 0.5, 0.24],
      [0, -h / 2, w + 0.5, 0.24],
      [-w / 2, 0, 0.24, h],
      [w / 2, 0, 0.24, h],
    ])
      box(
        lid ? M.red : M.ochre,
        [x + dx, s * (o + 0.03 + sl * dx), z + dz],
        l,
        0.22,
        k,
        -s * sl,
      );
    if (lid) {
      const y = o + 0.15,
        t = z + h / 2 + 0.3,
        q = [
          [x - w / 2, s * y, t],
          [x + w / 2, s * (y + sl * w), t],
          [x + w / 2, s * (y + 2.25 + sl * w), t + 0.75],
          [x - w / 2, s * (y + 2.25), t + 0.75],
        ];
      for (const [m, d] of [
        [M.red, 0],
        [M.ochre, 0.16],
      ])
        grid(
          m,
          (u, v) => {
            const p = lerp(lerp(q[0], q[1], u), lerp(q[3], q[2], u), v);
            p[2] += d;
            return p;
          },
          1,
          1,
        );
      for (const k of [0.2, 0.8])
        rope(
          [x - w / 2 + w * k, s * (o + 2.1), t + 0.8],
          [x - w / 2 + w * k, s * (o + 0.1), t + 2],
          0.04,
        );
    }
    const L = lid ? 3 : 1.9,
      r = lid ? 0.46 : 0.36;
    tube(
      M.iron,
      [x, s * (o - 1.5), z - 0.25],
      [x, s * (o + L), z],
      r * 1.12,
      r * 0.84,
    );
    tube(
      M.iron,
      [x, s * (o + L - 0.45), z],
      [x, s * (o + L), z],
      r * 0.86,
      r * 1.16,
    );
    tube(M.hole, [x, s * (o + L), z], [x, s * (o + L + 0.02), z], r * 0.62);
  }
  for (const s of [1, -1]) {
    for (const px of [
      435, 503, 572, 640, 709, 778, 846, 914, 983, 1051, 1121, 1189,
    ])
      gun(plan(px, 0)[0], PORTS, 2.5, 2.5, true, s);
    for (const [px, py] of [
      [413.5, 94],
      [539, 102],
      [602.5, 105.5],
      [717, 108.5],
      [777.5, 109.5],
      [1117.5, 113.5],
      [1182, 111],
    ]) {
      const [x, z] = plan(px, py),
        r = px < 806 ? QUARTER : FORE;
      gun(x, up(r, z - r(x)), 2.2, 2.3, false, s);
    }
    for (let i = 0; i < 8; i++) {
      const [x, z] = plan(814, 136 + 8 * i);
      box(M.ochre, [x, s * (half(x, z) + 0.3), z], 2.3, 0.8, 0.22);
    }
  }

  // ---------- quarter gallery
  const slab = (m, pts, o) => {
    const f = (p, k) => {
        const [x, z] = plan(...p);
        return side(
          x,
          z,
          1,
          k * (o + 2.4 - (1.9 * max(0, p[0] - 331)) / 78) - (k ? 0 : 0.4),
        );
      },
      n = pts.length;
    const mid = pts.reduce(
      (a, p) => [a[0] + p[0] / n, a[1] + p[1] / n],
      [0, 0],
    );
    pts.forEach((p, i) => {
      const q = pts[(i + 1) % n];
      grid(m, (u, v) => lerp(f(mid, 1), lerp(f(p, 1), f(q, 1), u), v), 1, 1);
      grid(
        m,
        (u, v) => lerp(lerp(f(p, 1), f(q, 1), u), lerp(f(p, 0), f(q, 0), u), v),
        1,
        1,
      );
    });
  };
  slab(
    M.ochre,
    [
      [346, 151],
      [401, 157],
      [396, 165],
      [387, 173],
      [374, 168],
      [360, 163],
    ],
    0,
  );
  slab(
    M.black,
    [
      [338, 149],
      [405, 155],
      [401, 160],
      [352, 156],
    ],
    0.12,
  );
  slab(
    M.slate,
    [
      [320, 97],
      [327, 94],
      [336, 97],
      [382, 103],
      [392, 108],
      [399, 116],
      [337, 113],
    ],
    0,
  );
  slab(
    M.ochre,
    [
      [320, 113],
      [399, 116],
      [409, 144],
      [404, 156],
      [331, 148],
    ],
    0,
  );
  slab(
    M.gold,
    [
      [318, 111],
      [399, 115],
      [400, 118],
      [320, 115],
    ],
    0.2,
  );
  slab(
    M.gold,
    [
      [329, 143],
      [409, 147],
      [406, 151],
      [331, 147],
    ],
    0.2,
  );
  for (const q of [
    [
      [339, 119],
      [352, 119.5],
      [363, 141],
      [350, 140],
    ],
    [
      [358, 120],
      [372, 120.5],
      [382, 142.5],
      [369, 141.5],
    ],
    [
      [378, 121],
      [390, 121.5],
      [400, 144],
      [388, 143],
    ],
  ]) {
    slab(M.white, q, 0.5);
    const g = (a, b) => {
      const l = (p, r, t) => [
        p[0] + (r[0] - p[0]) * t,
        p[1] + (r[1] - p[1]) * t,
      ];
      return l(l(q[0], q[1], a), l(q[3], q[2], a), b);
    };
    for (let i = 0; i < 2; i++)
      for (let j = 0; j < 3; j++)
        slab(
          M.glass,
          [
            g(0.08 + i * 0.46, 0.05 + j * 0.31),
            g(0.46 + i * 0.46, 0.05 + j * 0.31),
            g(0.46 + i * 0.46, 0.32 + j * 0.31),
            g(0.08 + i * 0.46, 0.32 + j * 0.31),
          ],
          0.6,
        );
  }
  for (const y of [-5, 0, 5]) {
    tube(M.iron, [-71, y, 20], [-73.5, y, 23], 0.12);
    tube(M.lamp, [-73.5, y, 23], [-73.5, y, 25.2], 0.5, 0.8, 6);
    tube(M.iron, [-73.5, y, 25.2], [-73.5, y, 26.2], 0.85, 0.1, 6);
  }

  // ---------- head
  const hd = (px, py, y) => {
    const [x, z] = plan(px, py),
      t = max(0, min(1, (px - 1262) / 112));
    return [x, y ?? 0.6 + 7.5 * (1 - t) ** 1.25, z];
  };
  const knee = new T.Shape();
  [
    [1250, 214],
    [1290, 212],
    [1302, 203],
    [1322, 188],
    [1342, 179],
    [1360, 167],
    [1372, 153],
    [1379, 141],
    [1366, 138],
    [1350, 150],
    [1325, 158],
    [1262, 163],
  ].forEach((p, i) => knee[i ? 'lineTo' : 'moveTo'](...plan(...p)));
  {
    const g = new T.ExtrudeGeometry(knee, {
      depth: 1,
      bevelEnabled: true,
      bevelSize: 0.2,
      bevelThickness: 0.2,
      bevelSegments: 2,
    });
    g.translate(0, 0, -0.5);
    put(M.black, g);
  }
  const RAILS = [
    [
      [1262, 125],
      [1280, 139],
      [1305, 143],
      [1335, 140],
      [1355, 130],
      [1372, 117],
    ],
    [
      [1283, 146],
      [1305, 149],
      [1330, 147],
      [1354, 137],
      [1372, 123],
    ],
    [
      [1284, 155],
      [1305, 156],
      [1330, 153],
      [1356, 143],
      [1371, 130],
    ],
    [
      [1274, 166],
      [1300, 166],
      [1330, 161],
      [1352, 151],
      [1366, 140],
    ],
    [
      [1274, 178],
      [1305, 174],
      [1338, 166],
      [1358, 155],
      [1372, 143],
    ],
  ];
  for (const s of [1, -1]) {
    RAILS.forEach((r, i) =>
      pipe(
        M.ochre,
        r.map((p) => {
          const q = hd(...p);
          q[1] *= s;
          return q;
        }),
        i ? 0.2 : 0.32,
      ),
    );
    for (const [x, a, b] of [
      [1284, 140, 166],
      [1298, 142, 164],
      [1313, 143, 163],
      [1328, 141, 161],
      [1344, 136, 156],
      [1357, 129, 148],
    ]) {
      const p = hd(x, a),
        q = hd(x, b);
      p[1] *= s;
      q[1] *= s;
      tube(M.dark, p, q, 0.2);
    }
    tube(M.dark, [57.5, s * 8.5, 13.4], [59.5, s * 14.5, 15.4], 0.62, 0.56, 4);
  }
  // The warrior in his crested helmet
  const F = (px, py) => {
    const [x, z] = plan(px, py);
    return [x, 0, z];
  };
  pipe(M.gold, [F(1342, 160), F(1358, 153), F(1370, 143), F(1375, 134)], 0.75);
  blob(M.gold, F(1373, 131), 1.15, 1.05, 1.5, -0.35);
  blob(M.gold, F(1378, 121), 0.72, 0.68, 0.95);
  blob(M.gold, F(1379, 108), 0.72, 0.6, 0.62);
  blob(M.skin, F(1380, 112), 0.55, 0.5, 0.7);
  blob(M.gold, F(1378, 106), 0.8, 0.68, 0.55, 0.2);
  pipe(M.red, [F(1371, 116), F(1371, 104), F(1377, 97), F(1387, 97)], 0.32);
  for (const y of [1, -1])
    pipe(
      M.gold,
      [
        [...F(1372, 124)].map((v, i) => (i === 1 ? y : v)),
        [...F(1364, 134)].map((v, i) => (i === 1 ? y * 1.5 : v)),
        [...F(1352, 147)].map((v, i) => (i === 1 ? y : v)),
      ],
      0.38,
    );

  // ---------- anchor
  {
    const o = (x, z, k) => [x, half(x, z) + k, z],
      ring = [58, 14, 12.6],
      crown = o(43.4, 11.4, 3);
    tube(M.iron, ring, crown, 0.34, 0.52);
    const stock = (k) => {
      const c = lerp(ring, crown, 0.09);
      return [c[0], c[1] + k * 0.67 * 5.2, c[2] + k * 0.74 * 5.2];
    };
    for (const s of [-1, 1]) {
      tube(M.spar, stock(0), stock(s), 0.66, 0.38, 4);
      const a = [0, 1, 2, 3, 4, 5, 6].map((t) => [
        crown[0] + 4.4 * (t / 6) ** 2,
        crown[1] + (s * 0.74 * 5 * t) / 6,
        crown[2] - (s * 0.67 * 5 * t) / 6,
      ]);
      pipe(M.iron, a, 0.42, 12);
      blob(M.iron, a[5], 1.2, 0.5, 0.8);
    }
    rope([59.5, 14.5, 15.4], ring, 0.16);
    rope(o(45.6, 15, 0.6), crown, 0.14);
    const g = new T.TorusGeometry(0.8, 0.13, 6, 16);
    g.translate(...V(ring).toArray());
    put(M.iron, g);
  }

  const fore = mast(47, 0, 53, 63, 96, 111, 124),
    main = mast(-5.2, 1.2, 62, 74, 115, 132, 148),
    miz = mast(-45.2, 3, 47, 56, 83, 96, 107);
  const channel = (ends, sh, bs) => {
    const f = line(...ends),
      g = (v) => v.map((p) => plan(p, 0)[0]);
    return {
      f,
      ends: ends.map((e) => plan(...e)[0]),
      sh: g(sh),
      bs: g(bs),
      at: (x, s, o = 1.5, dz = 0) => [x, s * (half(x, f(x)) + o), f(x) + dz],
    };
  };
  const mizChannel = channel(
      [
        [417, 120],
        [502, 126],
      ],
      [492, 480, 468, 458, 450],
      [423],
    ),
    mainChannel = channel(
      [
        [601, 132],
        [803, 137],
      ],
      [792, 763, 750, 739, 728, 692, 681, 668],
      [658, 626, 614],
    ),
    foreChannel = channel(
      [
        [1037, 137],
        [1180, 135],
      ],
      [1173, 1160, 1145, 1136, 1103, 1094, 1084],
      [1070, 1063, 1041],
    );
  rig(miz, mizChannel, [
    [48, 23, 0.5],
    [76.6, 16.5, 0.42],
    [92.6, 11, 0.3],
    [103.5, 7.4, 0.22],
  ]);
  rig(main, mainChannel, [
    [59.3, 38, 0.82],
    [104.7, 27.5, 0.62],
    [127.6, 18.3, 0.42],
    [143.5, 12, 0.28],
  ]);
  rig(fore, foreChannel, [
    [51.2, 31, 0.72],
    [88.2, 22.5, 0.54],
    [107.6, 15, 0.38],
    [120.5, 9.8, 0.25],
  ]);
  const BS = [56, 0, 9.4],
    CAPB = [86.6, 0, 22.8],
    JB = [111, 0, 33.6],
    STR = [87, 0, 11.5],
    st = (t) => lerp(BS, CAPB, t);
  tube(M.spar, lerp(BS, CAPB, -0.2), CAPB, 1.25, 0.9);
  tube(
    M.spar,
    [...lerp(BS, CAPB, 0.72)].map((v, i) => (i === 2 ? v + 1.1 : v)),
    [JB[0], 0, JB[2] + 0.6],
    0.62,
    0.3,
  );
  tube(M.dark, [86.2, 0, 24.2], STR, 0.26, 0.14);
  box(M.dark, [86.4, 0, 23.6], 1.2, 1.6, 2.8);
  for (const t of [0.36, 0.42, 0.72, 0.76])
    tube(M.black, st(t), st(t + 0.02), 1.35, 1.34);
  for (const [a, b, r] of [
    [STR, JB, 0.07],
    [STR, [68, 0, 4], 0.07],
    [CAPB, [66.5, 0, 2.6], 0.13],
    [st(0.8), [65, 0, 1.6], 0.12],
    [CAPB, [57, 10, 12], 0.07],
    [CAPB, [57, -10, 12], 0.07],
  ])
    rope(a, b, r);
  // Netting under the bowsprit
  for (let i = 0; i < 9; i++)
    for (const s of [-1, 1]) {
      rope(
        lerp(st(0.5), CAPB, i / 9),
        [
          ...lerp(
            [66, s * 4.5, 12.5],
            [85, s * 2.6, 21.2],
            min(1, (i + 1) / 9),
          ),
        ],
        0.025,
      );
    }
  for (const s of [-1, 1]) {
    rope([66, s * 4.5, 12.5], [86, s * 2.6, 21.8], 0.06);
  }
  stay(miz.at(miz.top), main.at(20, -1));
  stay(miz.at(miz.tm - 5), main.at(main.top - 1), 0.07);
  stay(miz.at(miz.tg), main.at(main.cap), 0.055);
  stay(main.at(main.top), fore.at(19, 2), 0.16);
  stay(main.at(main.tm - 6, 1.5), fore.at(fore.top - 1), 0.1);
  stay(main.at(main.tg), fore.at(fore.tm - 6), 0.07);
  stay(main.at(main.truck - 2.6, 2.6), fore.at(fore.tg), 0.055);
  for (const [z, b, q] of [
    [fore.top, st(0.62), 0.15],
    [fore.tm - 6, CAPB, 0.1],
    [fore.tm - 4, lerp(CAPB, JB, 0.62), 0.08],
    [fore.tg, JB, 0.07],
  ])
    rope(fore.at(z, 2.6), b, q, 0.25); // drawn tight, clear of the sails
  // Braces lead to blocks on the stays, ahead of the sails on the mast behind, so that they never go through one.
  for (const s of [1, -1])
    for (const [m, z, h, to] of [
      [main, 59, 38, [-52, s * 14, 19]],
      [
        main,
        104.5,
        27,
        onStay(miz.at(miz.tm - 5), main.at(main.top - 1), 0.36),
      ],
      [main, 127.5, 18, onStay(miz.at(miz.tg), main.at(main.cap), 0.3)],
      [fore, 51, 31, onStay(main.at(main.top), fore.at(19, 2), 0.42)],
      [fore, 88, 22, onStay(main.at(main.tm - 7), fore.at(fore.top - 1), 0.42)],
      [fore, 107.5, 15, onStay(main.at(main.tg), fore.at(fore.tm - 6), 0.35)],
    ])
      rope(arm(m, z, h, s), to, 0.055, 1.5);
  for (const [m, z, h, to] of [
    [fore, 23, 28, [30, 15.5, 14]],
    [main, 24.5, 34.5, [-30, 15, 16]],
  ])
    for (const s of [1, -1]) {
      const c = m.at(z, 3);
      rope(
        [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z],
        [to[0], to[1] * s, to[2]],
        0.09,
      );
    }

  for (const [x, y, l] of [
    [14, -4.6, 24],
    [15, 4.4, 21],
  ])
    boat(x, y, l);
  for (const x of [8, 20]) box(M.spar, [x, 0, 13.6], 1, 24, 0.9);
  for (const [x, y, b, h] of [
    [-52, 7, M.blue, 1],
    [-55.5, 6, M.blue, 1],
    [-38, 5, M.red, 1],
    [-33, 3, M.white],
    [-28, 8, M.blue],
    [33, 3, M.white],
    [38, 6, M.red],
    [43, -3, M.blue],
    [52, 4, M.white],
  ])
    man(x, y, TOP(x) + 1.2, b, h);
  man(...main.at(main.top + 0.2, -2.4, 3.6).slice(0, 3), M.white);
  man(...fore.at(fore.top + 0.2, -2, 3.4).slice(0, 3), M.blue);

  // ---------- sails
  square(miz, 75.8, 15, 50, 21.5, 6, 4, 2);
  square(miz, 92, 10, 77.5, 14.5, 4, 1.8);
  square(miz, 103, 6.6, 93.2, 9.6, 2.8, 1.2);
  square(main, 58.5, 34, 23, 35, 9, 4.5, 1);
  square(main, 104, 25.5, 61.5, 34.5, 10, 6, 3);
  square(main, 127, 17, 105.8, 24.5, 6, 2.6);
  square(main, 143, 11, 128.6, 16.3, 4, 1.6);
  square(fore, 50.5, 28, 21.5, 28.5, 5.8, 4, 1);
  square(fore, 87.5, 20.5, 53.5, 28.5, 6.4, 5, 3);
  square(fore, 107, 13.7, 89.2, 19.6, 3.3, 2.2);
  square(fore, 120, 8.8, 108.4, 13, 3.4, 1.4);
  const j0 = lerp(CAPB, JB, 0.62);
  triangle(
    lerp(CAPB, fore.at(90, 2.6), 0.05),
    lerp(CAPB, fore.at(90, 2.6), 0.8),
    [58, 9, 24],
    5,
    [[52, 12.5, 15.5]],
  );
  triangle(
    lerp(j0, fore.at(92), 0.05),
    lerp(j0, fore.at(92), 0.86),
    [68, 11, 27.5],
    6,
    [[52, 12.5, 15.5]],
  );
  triangle(
    lerp(JB, fore.at(111), 0.05),
    lerp(JB, fore.at(111), 0.72),
    [80, 13, 36],
    5,
    [
      [74, 19, 30],
      [56, 16, 17],
      [52, 13.5, 15.5],
    ],
  );
  {
    const sw = rad(11),
      d = [-cos(sw), sin(sw)],
      j = miz.at(24, -1),
      th = miz.at(43, -1),
      pk = [th[0] + d[0] * 29, th[1] + d[1] * 36, 60],
      ce = [j[0] + d[0] * 39, j[1] + d[1] * 39, 25];
    sail(
      (u, v, t) => {
        const p = lerp(lerp(th, [j[0], 0, 24], v), lerp(pk, ce, v), u),
          w =
            4.2 *
              4 *
              u *
              (1 - u) *
              sin(PI * (0.15 + 0.7 * v)) *
              (1 + 0.05 * sin(t * rate(1))) +
            u * (1 - u) * 0.5 * sin(9 * u + 5 * v - t * rate(3));
        return [p[0], p[1] + w, p[2] + 1.6 * 4 * u * (1 - u) * v ** 4];
      },
      24,
      20,
      36,
      28,
      1,
      false,
    );
    tube(
      M.dark,
      miz.at(43, 0),
      [th[0] + d[0] * 31.5, th[1] + d[1] * 38, 61.6],
      0.52,
      0.3,
    );
    tube(
      M.dark,
      miz.at(23, 0),
      [j[0] + d[0] * 43, j[1] + d[1] * 43, 24.2],
      0.62,
      0.4,
    );
    for (const t of [0.55, 0.98]) rope(miz.at(miz.cap), lerp(th, pk, t), 0.06);
    rope([ce[0] + 2, ce[1], 25.5], [-69, 3, 19.5], 0.08);
    rope([ce[0] + 1, ce[1], 25], miz.at(miz.cap), 0.05);
    rope([pk[0] - 0.6, pk[1] + 0.8, pk[2]], [pk[0] - 4, pk[1] + 3, 25], 0.035);
    flags.push({
      at: [pk[0] - 0.5, pk[1] + 0.6, pk[2] - 1],
      l: 25,
      h: 13.5,
      amp: 1.5,
      paint: ensign,
    });
  }
  flags.push({
    at: [main.at(148)[0] + 1.4, 0, 147.6],
    l: 48,
    h: 2.4,
    amp: 2,
    taper: 0.85,
    paint: pennant,
  });

  function ensign(g, W, H) {
    g.fillStyle = '#9c2a22';
    g.fillRect(0, 0, W, H);
    const w = W * 0.46,
      h = H * 0.5;
    g.save();
    g.beginPath();
    g.rect(0, 0, w, h);
    g.clip();
    g.fillStyle = '#1d2f52';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#e8e0cc';
    g.lineWidth = h * 0.2;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h);
    g.moveTo(0, h);
    g.lineTo(w, 0);
    g.stroke();
    for (const [c, k] of [
      ['#e8e0cc', 0.34],
      ['#9c2a22', 0.2],
    ]) {
      g.fillStyle = c;
      g.fillRect(w / 2 - (h * k) / 2, 0, h * k, h);
      g.fillRect(0, h / 2 - (h * k) / 2, w, h * k);
    }
    g.restore();
  } // before 1801 there was no St Patrick
  function pennant(g, W, H) {
    g.fillStyle = '#9c2a22';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#e8e0cc';
    g.fillRect(0, 0, W * 0.14, H);
    g.fillStyle = '#9c2a22';
    g.fillRect(0, H * 0.36, W * 0.14, H * 0.28);
    g.fillRect(W * 0.05, 0, W * 0.012, H);
  }
  return kit.finish();
}
