// What most ships carry on and around the hull: painted planking, mouldings,
// boats, anchors and flags. kit.js has the rigging and sails.
import * as T from 'three';
import { V, canvas, lerp, rnd, tex } from './kit.js';
const { sin, cos, PI, abs, max, min, hypot } = Math;

export const clamp = (v) => max(0, min(1, v));

/** Paints the side of a hull, as a picture that reaches from x0 to x1 along her and from z0 to z1 above the water. */
export function painter(x0, x1, z0, z1, base) {
  const W = 4096,
    H = 1024,
    [c, g] = canvas(W, H),
    [b, h] = canvas(W, H);
  const X = (x) => ((x - x0) / (x1 - x0)) * W,
    Y = (z) => ((z1 - z) / (z1 - z0)) * H;
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, W, H);
  const trace = (k, f, back, a = x0, e = x1) => {
    for (let i = 0; i <= 160; i++) {
      const x = back ? e - ((e - a) * i) / 160 : a + ((e - a) * i) / 160;
      k.lineTo(X(x), Y(f(x)));
    }
  };
  /** Fills between two heights. */
  const band = (f0, f1, col, a, e, k = g) => {
    k.fillStyle = col;
    k.beginPath();
    trace(k, f0, false, a, e);
    trace(k, f1, true, a, e);
    k.fill();
  };
  const rule = (f, col, w, a, e, k = g) => {
    k.strokeStyle = col;
    k.lineWidth = w;
    k.beginPath();
    trace(k, f, false, a, e);
    k.stroke();
  };
  /** n rows of planks between two heights, no two the same shade, with dark seams and ends. */
  const planks = (f0, f1, n, { vary = 1, seam = 0.5, length = 18 } = {}) => {
    for (let k = 0; k < n; k++) {
      const row = (t) => (x) => f0(x) + ((f1(x) - f0(x)) * t) / n,
        lo = row(k),
        hi = row(k + 1);
      let x = x0 - rnd() * length;
      while (x < x1) {
        const l = length * (0.75 + rnd() * 0.5),
          light = rnd();
        band(
          lo,
          hi,
          light > 0.5
            ? `rgba(255,232,196,${(light - 0.5) * 0.2 * vary})`
            : `rgba(16,8,2,${(0.5 - light) * 0.36 * vary})`,
          max(x0, x),
          min(x1, x + l),
        );
        if (x > x0) {
          const y0 = Y(hi(x)),
            y1 = Y(lo(x));
          g.fillStyle = `rgba(0,0,0,${seam})`;
          g.fillRect(X(x), y0, 2, y1 - y0);
          h.fillStyle = '#404040';
          h.fillRect(X(x), y0, 3, y1 - y0);
        }
        x += l;
      }
      rule(lo, `rgba(0,0,0,${seam})`, 2);
      rule(lo, '#383838', 3.5, x0, x1, h);
    }
  };
  /** Copper or yellow metal sheets four feet long, laid like bricks, below a height. */
  const sheets = (z, [r, gr, bl]) => {
    const top = Y(z),
      l = X(4) - X(0),
      d = Y(0) - Y(1.17);
    for (let row = 0, y = top; y < H; row++, y += d)
      for (let x = row % 2 ? -l / 2 : 0; x < W; x += l) {
        const q = rnd(),
          wet = max(0, 1 - (y - top) / 110);
        g.fillStyle = `rgb(${r + q * 42 - wet * 8},${gr + q * 24 + wet * 3},${bl + q * 14 + wet * 4})`;
        g.fillRect(x, y, l, d);
        g.fillStyle = 'rgba(25,12,6,.5)';
        g.fillRect(x, y, l, 2);
        g.fillRect(x, y, 2, d);
        h.fillStyle = '#6a6a6a';
        h.fillRect(x, y, l, 2.5);
        h.fillRect(x, y, 2.5, d);
      }
  };
  /** Rust, salt and rain that have run down between two heights. */
  const weather = (lo, hi, n = 800, strength = 1) => {
    for (let i = 0; i < n; i++) {
      const x = rnd() * W,
        y = Y(lo + rnd() * (hi - lo)),
        l = 20 + rnd() * 110,
        k = rnd(),
        gr = g.createLinearGradient(0, y, 0, y + l),
        col = k < 0.25 ? '120,62,26' : k < 0.6 ? '225,220,205' : '10,8,6';
      gr.addColorStop(0, `rgba(${col},${(0.04 + rnd() * 0.1) * strength})`);
      gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr;
      g.fillRect(x, y, 1 + rnd() * 5, l);
    }
  };
  /** A pale bloom of dried salt that fades out upwards. */
  const salt = (lo, hi, strength = 0.17) => {
    const s = g.createLinearGradient(0, Y(hi), 0, Y(lo));
    s.addColorStop(0, 'rgba(205,205,190,0)');
    s.addColorStop(1, `rgba(205,205,190,${strength})`);
    g.fillStyle = s;
    g.fillRect(0, Y(hi), W, Y(lo) - Y(hi));
  };
  return {
    g,
    h,
    X,
    Y,
    band,
    rule,
    planks,
    sheets,
    weather,
    salt,
    uv: (q) => [(q[0] - x0) / (x1 - x0), (q[2] - z0) / (z1 - z0)],
    done: () => ({ map: tex(c), bumpMap: tex(b, false) }),
  };
}

/** half(x, z) is half her width, and stem(z) and stern(z) are where she ends at each height. */
export function createFittings(kit, { half, stem, stern }) {
  const { M, D, put, grid, tube, box, blob, pipe, rope } = kit;
  const side = (x, z, s = 1, o = 0) => [x, s * (half(x, z) + o), z];
  /** The point at u along a line from a to e, which stops where she does. */
  const along = (f, u, a = -999, e = 999) => {
    let x = 0,
      z = f(0);
    for (let i = 0; i < 8; i++) {
      const x0 = max(a, stern(z)),
        x1 = min(e, stem(z));
      // Closer together at the bow, where it curves most
      x = x0 + (x1 - x0) * (e > 900 ? 1 - (1 - u) ** 1.6 : u);
      z = f(x);
    }
    return [x, z];
  };
  /** The side between two heights. */
  const wall = (m, s, f0, f1, { a, e, o = 0, cols = 60, rows = 4, uv } = {}) =>
    grid(
      m,
      (u, v) => {
        const [x, z] = along((x) => f0(x) + (f1(x) - f0(x)) * v, u, a, e);
        return side(x, z, s, o);
      },
      cols,
      rows,
      uv,
    );
  /** A moulding or rail along the side, high feet high, from inner to outer feet beyond the planking. */
  const strip = (
    m,
    s,
    f,
    high,
    outer,
    { a, e, inner = -0.05, cols = 80, uv } = {},
  ) => {
    const face = (p, q) =>
      grid(
        m,
        (u, v) => {
          const [x, z] = along(f, u, a, e);
          return side(
            x,
            z + (p[1] + (q[1] - p[1]) * v) * high,
            s,
            p[0] + (q[0] - p[0]) * v,
          );
        },
        cols,
        1,
        uv,
      );
    face([inner, 0.5], [outer, 0.5]);
    face([outer, 0.5], [outer, -0.5]);
    face([outer, -0.5], [inner, -0.5]);
    if (inner < -0.1) face([inner, -0.5], [inner, 0.5]);
  };
  const deck = (f, a, e, inset = 0.3, m = M.deck) =>
    grid(
      m,
      (u, v) => {
        const [x, z] = along(f, u, a, e);
        return [x, max(0, half(x, z) - inset) * (2 * v - 1), z];
      },
      40,
      4,
      (q) => [q[0] / 12, q[1] / 12],
    );
  /** A wall across her, from one side to the other. */
  const bulkhead = (m, x, z0, z1, inset = 0.3) =>
    grid(
      m,
      (u, v) => {
        const z = z0 + (z1 - z0) * v;
        return [x, (half(x, z) - inset) * (2 * u - 1), z];
      },
      8,
      2,
    );
  /** A flat piece against the side, on both sides of her. */
  const onSide = (m, x, z, w, h, o, t = 0.24) => {
    const sl = (half(x + 0.5, z) - half(x - 0.5, z)) / 1;
    for (const s of [1, -1])
      box(m, [x, s * (half(x, z) + o), z], w, t, h, -s * Math.atan(sl));
  };
  /** A sail rolled up on its yard, which is centred on c and h feet long each way. */
  const furled = (m, c, h, r, wood = M.spar) => {
    const e = (t) => [c[0] + D[0] * h * t, c[1] + D[1] * h * t, c[2]];
    for (const s of [1, -1]) tube(wood, e(0), e(s), r, r * 0.45);
    grid(
      m,
      (u, v) => {
        const t = 1.72 * u - 0.86,
          p = e(t),
          a = 2 * PI * v,
          k =
            r *
            (2.1 - 1.1 * abs(t)) *
            (1 + 0.12 * sin(26 * t + 2) + 0.08 * sin(61 * t));
        return [
          p[0] + D[1] * k * cos(a),
          p[1] - D[0] * k * cos(a),
          p[2] + r * 1.3 + k * 0.8 * sin(a),
        ];
      },
      70,
      10,
    );
    for (let t = -0.8; t < 0.81; t += 0.16) {
      const p = e(t),
        k = r * (2.35 - 1.1 * abs(t));
      for (let i = 0; i < 8; i++) {
        const q = (j) => {
          const a = (2 * PI * j) / 8;
          return [
            p[0] + D[1] * k * cos(a),
            p[1] - D[0] * k * cos(a),
            p[2] + r * 0.9 + k * 0.95 * sin(a),
          ];
        };
        rope(q(i), q(i + 1), 0.06);
      }
    }
  };

  /** A smooth body through points, each with half its width and half its depth, for carved figures. */
  const loft = (m, pts, cols = 16, rows = 8 * pts.length) => {
    const path = new T.CatmullRomCurve3(pts.map(([x, y, z]) => V([x, y, z]))),
      n = pts.length - 1;
    grid(
      m,
      (u, v) => {
        const c = path.getPoint(v),
          d = path.getTangent(v),
          // Across her, and at right angles to both
          across = new T.Vector3(0, 0, 1),
          deep = new T.Vector3().crossVectors(d, across).normalize(),
          i = min(n - 1, Math.floor(v * n)),
          t = v * n - i,
          k = t * t * (3 - 2 * t),
          size = (j) => pts[i][j] + (pts[i + 1][j] - pts[i][j]) * k,
          a = 2 * PI * u;
        c.addScaledVector(across, size(3) * cos(a));
        c.addScaledVector(deep, size(4) * sin(a));
        return [c.x, c.z, c.y];
      },
      cols,
      rows,
    );
  };

  const brown = new T.MeshStandardMaterial({
    color: '#4a3524',
    roughness: 0.6,
    side: T.DoubleSide,
  });
  /**
   * A boat built of planks that lap over each other. z is the height of her side amidships. She is sharp at both ends,
   * unless she has a flat stern.
   */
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
  /** An anchor with a wooden stock near its ring, on the side s. */
  function anchor(ring, crown, s, stock = M.spar) {
    tube(M.iron, ring, crown, 0.24, 0.38);
    const c = lerp(ring, crown, 0.1);
    for (const k of [-1, 1]) {
      tube(
        stock,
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
  return {
    side,
    along,
    wall,
    strip,
    deck,
    bulkhead,
    onSide,
    furled,
    loft,
    clinker,
    anchor,
  };
}

// ---------- flags
const RED = '#9c2a22',
  WHITE = '#e8e0cc',
  BLUE = '#1d2f52';
/** The Union Flag, with St Patrick's cross only from 1801. */
export function union(g, w, h, patrick = true) {
  g.save();
  g.beginPath();
  g.rect(0, 0, w, h);
  g.clip();
  g.fillStyle = BLUE;
  g.fillRect(0, 0, w, h);
  const spoke = (x, y, off, col, width) => {
    // From the middle to a corner, moved sideways by off
    const l = hypot(w, h) / 2,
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
  for (const [x, y] of corners) spoke(x, y, 0, WHITE, 0.2);
  // St Patrick's cross turns about the middle.
  if (patrick) for (const [x, y] of corners) spoke(x, y, -0.033, RED, 0.067);
  for (const [c, k] of [
    [WHITE, 0.34],
    [RED, 0.2],
  ]) {
    g.fillStyle = c;
    g.fillRect(w / 2 - (h * k) / 2, 0, h * k, h);
    g.fillRect(0, h / 2 - (h * k) / 2, w, h * k);
  }
  g.restore();
}
/** Paints an ensign, whose colour is that of everything but its corner. */
export const ensign =
  (color, patrick = true) =>
  (g, W, H) => {
    g.fillStyle = color;
    g.fillRect(0, 0, W, H);
    union(g, W * 0.5, H * 0.5, patrick);
  };
export const redEnsign = ensign(RED);
/** The long flag of a ship in the king's service. */
export function pennant(g, W, H) {
  for (const [i, c] of [RED, WHITE, BLUE].entries()) {
    g.fillStyle = c;
    g.fillRect(0, (H * i) / 3, W, H / 3 + 1);
  }
  g.fillStyle = WHITE;
  g.fillRect(0, 0, W * 0.15, H);
  g.fillStyle = RED;
  g.fillRect(0, H * 0.36, W * 0.15, H * 0.28);
  g.fillRect(W * 0.06, 0, W * 0.014, H);
}
/** St George's cross */
export function george(g, W, H) {
  g.fillStyle = WHITE;
  g.fillRect(0, 0, W, H);
  g.fillStyle = RED;
  g.fillRect(W * 0.42, 0, W * 0.16, H);
  g.fillRect(0, H * 0.38, W, H * 0.24);
}
