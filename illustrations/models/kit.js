// What every ship is built from: textures, timber, rigging, sails and flags.
// Units are feet: x forward, y starboard, z up from the water.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
const { sin, cos, tan, PI, abs, min, max } = Math;
export const rad = (d) => (d * PI) / 180;
export const V = (p) => new T.Vector3(p[0], p[2], p[1]);
export const lerp = (a, b, t) => a.map((p, i) => p + (b[i] - p) * t);
export const up = (f, d) => (x) => f(x) + d;
// Not Math.random, so that a ship looks the same each time.
let seed = 1799;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/**
 * Turns the speed of a movement, in radians a second, into the nearest that comes back to where it started after
 * period seconds, so that a video of it can repeat. Without a period, speeds stay as they are.
 */
export const pace = (period) => (speed) =>
  period ? (Math.round((speed * period) / (2 * PI)) * 2 * PI) / period : speed;

/** A smooth curve through points: the height for any x. */
export function curve(q) {
  return (x) => {
    const i = max(0, min(q.length - 2, q.filter((a) => x >= a[0]).length - 1));
    const [x0, y0] = q[i],
      [x1, y1] = q[i + 1],
      t = (x - x0) / (x1 - x0);
    if (t < 0 || t > 1) return y0 + (y1 - y0) * t;
    const g = (k) => {
      const a = q[min(k + 1, q.length - 1)],
        b = q[max(k - 1, 0)];
      return ((a[1] - b[1]) / (a[0] - b[0])) * (x1 - x0);
    };
    return (
      (2 * t ** 3 - 3 * t ** 2 + 1) * y0 +
      (t ** 3 - 2 * t ** 2 + t) * g(i) +
      (3 * t ** 2 - 2 * t ** 3) * y1 +
      (t ** 3 - t ** 2) * g(i + 1)
    );
  };
}

// ---------- textures, painted in the browser
export function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}
export function tex(c, srgb = true) {
  const t = new T.CanvasTexture(c);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = T.SRGBColorSpace;
  return t;
}
function sailTextures(w, ht, reefs, square) {
  const S = 15,
    W = min(1024, Math.round(w * S)),
    H = min(1024, Math.round(ht * S)),
    [c, g] = canvas(W, H),
    [b, h] = canvas(W, H);
  g.fillStyle = '#e3d8bf';
  g.fillRect(0, 0, W, H);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, W, H);
  const n = Math.round(w / 2.1),
    cw = W / n;
  for (let i = 0; i < n; i++) {
    // cloths two feet wide, no two bleached alike
    const q = rnd();
    g.fillStyle =
      q > 0.5
        ? `rgba(255,250,235,${(q - 0.5) * 0.42})`
        : `rgba(128,98,56,${(0.5 - q) * 0.24})`;
    g.fillRect(i * cw, 0, cw, H);
    g.fillStyle = 'rgba(95,72,40,.30)';
    g.fillRect(i * cw - 1, 0, 2, H);
    g.fillStyle = 'rgba(95,72,40,.10)';
    g.fillRect(i * cw - 3, 0, 6, H);
    const gr = h.createLinearGradient(i * cw, 0, (i + 1) * cw, 0);
    gr.addColorStop(0, '#686868');
    gr.addColorStop(0.18, '#8c8c8c');
    gr.addColorStop(0.5, '#a0a0a0');
    gr.addColorStop(0.82, '#8c8c8c');
    gr.addColorStop(1, '#686868');
    h.fillStyle = gr;
    h.fillRect(i * cw, 0, cw, H);
  }
  for (let i = 0; i < 90; i++) {
    // weather stains
    const x = rnd() * W,
      y = rnd() * H,
      r = 20 + rnd() * W * 0.16,
      gr = g.createRadialGradient(x, y, 0, x, y, r),
      q = rnd();
    const col = q > 0.5 ? '255,248,230' : '120,92,52';
    gr.addColorStop(0, `rgba(${col},${0.03 + 0.07 * rnd()})`);
    gr.addColorStop(1, `rgba(${col},0)`);
    g.fillStyle = gr;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
  }
  // Creases that spread from the corners.
  const crease = (x, y, a0, a1, k, len) => {
    for (let i = 0; i < k; i++) {
      const a = a0 + ((a1 - a0) * (i + 0.5 + rnd() * 0.4 - 0.2)) / k,
        l = len * (0.5 + rnd() * 0.6);
      for (const [k2, col, d, lw] of [30, 24, 18, 12, 6].flatMap((q) => [
        [h, 'rgba(255,255,255,.055)', 0, q],
        [h, 'rgba(0,0,0,.055)', 20, q],
        [g, 'rgba(100,78,46,.009)', 14, q],
      ])) {
        k2.strokeStyle = col;
        k2.lineWidth = lw;
        k2.lineCap = 'round';
        k2.beginPath();
        k2.moveTo(x - sin(a) * d, y + cos(a) * d);
        k2.quadraticCurveTo(
          x + cos(a) * l * 0.5 - sin(a) * d + 6,
          y + sin(a) * l * 0.5 + cos(a) * d,
          x + cos(a) * l - sin(a) * d,
          y + sin(a) * l + cos(a) * d,
        );
        k2.stroke();
      }
    }
  };
  if (square) {
    crease(0, H, -1.35, -0.25, 7, H * 0.6);
    crease(W, H, PI + 0.25, PI + 1.35, 7, H * 0.6);
    crease(0, 0, 0.3, 1.2, 4, H * 0.3);
    crease(W, 0, PI - 1.2, PI - 0.3, 4, H * 0.3);
    for (let i = 0; i < n * 2; i++) {
      h.fillStyle = 'rgba(0,0,0,.32)';
      h.fillRect((i * cw) / 2, 0, 3, H * (0.04 + 0.09 * rnd()));
    }
  } else crease(W, H, PI + 0.12, PI + 1.3, 9, H * 0.55);
  for (let r = 0; r < reefs; r++) {
    const y = H * (0.12 + 0.12 * r);
    g.fillStyle = 'rgba(110,84,46,.17)';
    g.fillRect(0, y - 5, W, 10);
    h.fillStyle = 'rgba(255,255,255,.45)';
    h.fillRect(0, y - 5, W, 10);
    for (let i = 1; i < n * 2; i++) {
      const x = (i * cw) / 2,
        l = 14 + rnd() * 9,
        d = rnd() * 5 - 1;
      g.strokeStyle = 'rgba(82,60,32,.85)';
      g.lineWidth = 1.9;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + d, y + l);
      g.stroke();
    }
  }
  g.strokeStyle = 'rgba(96,72,40,.55)';
  g.lineWidth = 9;
  g.strokeRect(0, 0, W, H);
  g.strokeStyle = '#6b5230';
  g.lineWidth = 4;
  g.strokeRect(0, 0, W, H);
  h.strokeStyle = '#fff';
  h.lineWidth = 7;
  h.strokeRect(0, 0, W, H);
  return { map: tex(c), bumpMap: tex(b, false) };
}
function woodTexture(base, planks) {
  const [c, g] = canvas(512, 512);
  g.fillStyle = base;
  g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = rnd() > 0.5 ? 'rgba(255,235,190,.07)' : 'rgba(40,20,0,.10)';
    g.fillRect(rnd() * 512, rnd() * 512, 60 + rnd() * 200, 1 + rnd() * 2);
  }
  if (planks)
    for (let y = 0; y < 512; y += 32) {
      g.fillStyle = `rgba(30,18,6,${rnd() * 0.2})`;
      g.fillRect(0, y, 512, 32);
      g.fillStyle = 'rgba(15,10,6,.8)';
      g.fillRect(0, y, 512, 2.5);
      g.fillRect(rnd() * 512, y, 2, 32);
    }
  const t = tex(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  return t;
}

/**
 * Collects the parts of one ship. side(x, z, s, out) is a point on her hull,
 * hull is the textures of its planking, and brace is how far her yards are
 * swung round.
 */
export function createKit({ uni, side, hull, brace, rate = pace() }) {
  const ship = new T.Group(),
    parts = new Map(),
    ropes = [],
    sails = [],
    flags = [];
  const std = (o) =>
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.7, ...o });
  const M = {
    hull: std({ ...hull, bumpScale: 2.2, roughness: 0.52 }),
    red: std({ color: '#7c2c20', roughness: 0.75 }),
    black: std({ color: '#171513', roughness: 0.5 }),
    ochre: std({ color: '#b98530', roughness: 0.5 }),
    gold: std({ color: '#d9a441', roughness: 0.35, metalness: 0.45 }),
    iron: std({ color: '#26241f', roughness: 0.45, metalness: 0.5 }),
    spar: std({ map: woodTexture('#b9853f'), roughness: 0.5 }),
    dark: std({ color: '#2b241b', roughness: 0.55 }),
    deck: std({ map: woodTexture('#b49a70', true), roughness: 0.8 }),
    hammock: std({ color: '#a3967a', roughness: 0.95 }),
    hole: std({ color: '#050404', roughness: 1 }),
    white: std({ color: '#d8d0bd' }),
    glass: std({
      color: '#26343c',
      roughness: 0.12,
      metalness: 0.3,
      emissive: '#ffa64a',
      emissiveIntensity: 0,
    }),
    lamp: std({ color: '#5a4a2a', emissive: '#ffb050', emissiveIntensity: 0 }),
    blue: std({ color: '#1c2740' }),
    skin: std({ color: '#b98a68' }),
    slate: std({ color: '#2f3a42', roughness: 0.5 }),
  };
  const put = (m, g) => {
    g = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(g.attributes))
      if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    (parts.get(m) ?? parts.set(m, []).get(m)).push(g);
    return g;
  };
  function grid(m, f, a, b, uv) {
    const p = [],
      t = [],
      ix = [];
    for (let j = 0; j <= b; j++)
      for (let i = 0; i <= a; i++) {
        const q = f(i / a, j / b),
          v = V(q);
        p.push(v.x, v.y, v.z);
        const w = uv ? uv(q, i / a, j / b) : [i / a, j / b];
        t.push(...w);
      }
    for (let j = 0; j < b; j++)
      for (let i = 0; i < a; i++) {
        const k = j * (a + 1) + i;
        ix.push(k, k + 1, k + a + 2, k, k + a + 2, k + a + 1);
      }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(t, 2));
    g.setIndex(ix);
    g.computeVertexNormals();
    if (m) put(m, g);
    return g;
  }
  function tube(m, a, b, r0, r1 = r0, seg = 12) {
    const A = V(a),
      B = V(b),
      d = B.clone().sub(A),
      g = new T.CylinderGeometry(r1, r0, d.length(), seg, 1);
    g.applyQuaternion(
      new T.Quaternion().setFromUnitVectors(
        new T.Vector3(0, 1, 0),
        d.normalize(),
      ),
    );
    g.translate(...A.add(B).multiplyScalar(0.5).toArray());
    return put(m, g);
  }
  function box(m, c, l, w, h, turn = 0) {
    const g = new T.BoxGeometry(l, h, w);
    g.rotateY(turn);
    const v = V(c);
    g.translate(v.x, v.y, v.z);
    return put(m, g);
  }
  function blob(m, c, rx, ry, rz, tilt = 0) {
    const g = new T.SphereGeometry(1, 16, 12);
    g.scale(rx, rz, ry);
    g.rotateZ(tilt);
    const v = V(c);
    g.translate(v.x, v.y, v.z);
    return put(m, g);
  }
  const pipe = (m, pts, r, k = 40) =>
    put(m, new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V)), k, r, 7));
  const rope = (a, b, r = 0.07, sag = 0) => {
    const k = sag ? 8 : 1;
    for (let i = 0; i < k; i++) {
      const f = (t) => {
        const p = lerp(a, b, t);
        p[2] -= sag * sin(PI * t);
        return p;
      };
      ropes.push([f(i / k), f((i + 1) / k), r]);
    }
  };
  /** A rope that hangs a little, such as between two masts. */
  const stay = (a, b, r = 0.1) => rope(a, b, r, 1.1);
  /** A point on a stay, such as for the block that a brace leads to. */
  const onStay = (a, b, t) => {
    const p = lerp(a, b, t);
    p[2] -= 1.1 * sin(PI * t);
    return p;
  };

  // ---------- masts, yards and rigging
  /**
   * Its heights are those of the top, cap, topmast head, topgallant head and truck. A mast without a topgallant has
   * the same height for its head as for the topmast's. size is how thick it is beside the masts of HMS Surprise.
   */
  const mast = (x, rake, top, cap, tm, tg, truck, size = 1) => ({
    x,
    rake,
    top,
    cap,
    tm,
    tg,
    truck,
    size,
    at: (z, dx = 0, y = 0) => [x - (z - 10) * tan(rad(rake)) + dx, y, z],
  });
  const D = [-sin(brace), cos(brace)],
    N = [cos(brace), sin(brace)];
  const arm = (m, z, h, s) => {
    const c = m.at(z, 2.2);
    return [c[0] + D[0] * h * s, c[1] + D[1] * h * s, z];
  };
  /**
   * ch is the ledge that spreads the shrouds. Each yard has a height, half length and radius. A platform is the kind of
   * top that most ships have, where the lower mast ends. Hoops bind the lower mast.
   */
  function rig(
    m,
    ch,
    yards,
    {
      lower = M.spar,
      upper = M.spar,
      yard = M.dark,
      platform = true,
      hoops = true,
      ledge = true,
    } = {},
  ) {
    const k = m.size,
      topgallant = m.tg > m.tm;
    tube(lower, m.at(6), m.at(m.cap), 1.3 * k, k);
    if (topgallant) {
      tube(
        upper,
        m.at(m.top - 1, 1.4 * k),
        m.at(m.tm, 1.2 * k),
        0.78 * k,
        0.5 * k,
      );
      tube(
        upper,
        m.at(m.tm - 6 * k, 1.9 * k),
        m.at(m.truck, 1.4 * k),
        0.46 * k,
        0.18 * k,
      );
    } else
      tube(
        upper,
        m.at(m.top - 1, 1.4 * k),
        m.at(m.truck, 1.4 * k),
        0.78 * k,
        0.2 * k,
      );
    blob(M.gold, m.at(m.truck, 1.4 * k), 0.42 * k, 0.42 * k, 0.25 * k);
    for (let z = 25 * k; hoops && z < m.top - 3; z += 4.4)
      tube(M.black, m.at(z), m.at(z + 0.55), 1.34 * k);
    for (const [z, l, w] of [
      [m.cap, 3.6, 1.8],
      ...(topgallant ? [[m.tm, 2.8, 1.1]] : []),
    ])
      box(M.dark, m.at(z, 0.8 * k), l * k, w * k, 0.8 * k);
    if (platform) {
      grid(
        M.dark,
        (u, v) =>
          m.at(
            m.top + 0.1 * v,
            (-5 + 9 * u) * k,
            (2 * v - 1) * 6.2 * k * (1 - 0.28 * u ** 3),
          ),
        8,
        6,
      );
      grid(
        M.dark,
        (u, v) =>
          m.at(
            m.top - 0.1 - 2 * v * k,
            (-5 * (1 - v) + 4 * u * (1 - v) * 2.2) * k,
            0,
          ),
        2,
        2,
      );
    }
    for (const y of [-1, 1]) {
      box(
        M.dark,
        m.at(m.top - 0.5, -0.5 * k, y * 1.7 * k),
        9 * k,
        0.5 * k,
        0.7 * k,
      );
      if (!topgallant) continue;
      box(
        M.dark,
        m.at(m.tm - 6.4 * k, 0.3 * k, y * k),
        3.6 * k,
        0.3 * k,
        0.35 * k,
      );
      tube(
        M.dark,
        m.at(m.tm - 6.4 * k, -0.9 * k, 0),
        m.at(m.tm - 6.4 * k, -0.9 * k, y * 2.6 * k),
        0.14 * k,
      );
    }
    for (const s of [1, -1]) {
      const head = m.at(m.top - 1.5 * k, -0.3 * k, s * 0.9 * k),
        [a, b] = ch.ends;
      if (ledge) {
        grid(M.black, (u, v) => ch.at(a + (b - a) * u, s, 2 * v), 12, 1);
        grid(M.black, (u, v) => ch.at(a + (b - a) * u, s, 2, -0.5 * v), 12, 1);
      }
      const feet = ch.sh.map((x) => ch.at(x, s, 1.8, 2.7));
      for (const p of feet) rope(p, head, 0.115);
      for (const x of [...ch.sh, ...ch.bs]) {
        const p = ch.at(x, s, 1.8);
        for (const dz of [0.5, 2.5])
          blob(M.black, [x, p[1], p[2] + dz], 0.42, 0.24, 0.42);
        for (const dx of [-0.2, 0, 0.2])
          rope([x + dx, p[1], p[2] + 0.5], [x + dx, p[1], p[2] + 2.5], 0.04);
        const q = side(x - 1, p[2] - 3.9, s, 0.15);
        rope(p, q, 0.13);
      }
      const steps = Math.floor((head[2] - feet[0][2]) / 1.25);
      for (let j = 2; j < steps - 1; j++)
        for (let i = 1; i < feet.length; i++)
          rope(
            lerp(feet[i - 1], head, j / steps),
            lerp(feet[i], head, j / steps),
            0.035,
          );
      const th = m.at(m.tm - 7 * k, 0.6 * k),
        tf = [0.5, 2, 3.5, 5].map((dx) =>
          m.at(m.top + 0.3, -dx * k, s * 5.6 * k),
        );
      for (const p of tf) {
        rope(p, th, 0.08);
        rope(p, m.at(m.top - 5 * k, -0.4 * k, s * 1.1 * k), 0.07);
      }
      for (let j = 1; j < 24; j++)
        for (let i = 1; i < 4; i++)
          rope(lerp(tf[i - 1], th, j / 26), lerp(tf[i], th, j / 26), 0.03);
      if (topgallant)
        for (const dx of [0.3, 1.8])
          rope(
            m.at(m.tm - 6.4 * k, -dx * k, s * 2.5 * k),
            m.at(m.tg, 1.2 * k),
            0.05,
          );
      ch.bs.forEach((x, i) =>
        rope(
          ch.at(x, s, 1.8, 2.7),
          m.at([m.tm - 6 * k, m.tg, m.truck - 3 * k][i], 0.8 * k),
          0.085 - 0.012 * i,
        ),
      );
    }
    for (const [z, h, r] of yards) {
      for (const s of [-1, 1]) {
        tube(yard, arm(m, z, 0, 0), arm(m, z, h * 0.5, s), r, r * 0.88);
        tube(yard, arm(m, z, h * 0.5, s), arm(m, z, h, s), r * 0.88, r * 0.42);
        rope(
          arm(m, z, h * 0.96, s),
          m.at(min(z + h * 0.42, m.truck - 1), 1),
          0.055,
        );
        const foot = (t) => {
          const p = arm(m, z, h * t, s);
          return [p[0] - 0.6, p[1], z - 2.4 - 0.6 * sin(PI * ((t * 3) % 1))];
        }; // footropes
        for (let i = 0; i < 9; i++)
          rope(
            foot((i / 9) * 0.95 + 0.02),
            foot(((i + 1) / 9) * 0.95 + 0.02),
            0.045,
          );
        for (const t of [0.33, 0.66, 0.96])
          rope(arm(m, z, h * t, s), foot(t), 0.035);
      }
      tube(M.black, arm(m, z, 1, -1), arm(m, z, 1, 1), r * 1.18);
    }
  }

  // ---------- boats and people
  /** White below, ochre sides and a black top strake. No source gives one official scheme. z is the height of her side. */
  function boat(x, y, l, z = 17) {
    const shell = (m, a0, a1, o = 0) =>
      grid(
        m,
        (u, v) => {
          const s = 2 * u - 1,
            w = (3.1 + o) * max(0, 1 - abs(s) ** 2.6) ** 0.6,
            a = a0 + (a1 - a0) * v;
          return [
            x + s * (l / 2 + o),
            y + w * cos(a),
            z - (3 + o) * sin(a) * (1 - 0.35 * s ** 4) + 1.1 * s ** 4,
          ];
        },
        24,
        8,
      );
    shell(M.white, 0.62, PI - 0.62);
    for (const f of [(a) => a, (a) => PI - a]) {
      shell(M.ochre, f(0.24), f(0.62));
      shell(M.black, f(0), f(0.25), 0.06);
    }
    grid(
      M.spar,
      (u, v) => {
        const s = 2 * u - 1,
          w = 3 * max(0, 1 - abs(s) ** 2.6) ** 0.6;
        return [x + (s * l) / 2, y + w * (2 * v - 1), z - 0.6 + 1.1 * s ** 4];
      },
      24,
      2,
    );
    for (const k of [-0.3, -0.05, 0.2])
      box(M.spar, [x + k * l, y, z - 0.2], 0.8, 5, 0.18);
  }
  const man = (x, y, z, coat, hat) => {
    tube(M.white, [x, y, z], [x, y, z + 2.8], 0.42, 0.5, 8);
    blob(coat, [x, y, z + 3.7], 0.62, 0.8, 1.25);
    blob(M.skin, [x, y, z + 5.35], 0.38, 0.36, 0.46);
    if (hat) blob(M.black, [x, y, z + 5.85], 0.4, 1, 0.32);
    else blob(M.dark, [x, y, z + 5.6], 0.43, 0.42, 0.35);
  };

  // ---------- sails
  const cloth = (t) => {
    const m = std({
      ...t,
      bumpScale: 1.5,
      roughness: 0.92,
      envMapIntensity: 0.85,
    });
    m.onBeforeCompile = (s) => {
      s.uniforms.uThrough = uni.uThrough;
      s.fragmentShader = s.fragmentShader.replace(
        '#include <lights_physical_pars_fragment>',
        `#include <lights_physical_pars_fragment>
        uniform vec3 uThrough;
        // Light from behind shows through the cloth.
        void RE_Direct_Cloth(const in IncidentLight l, const in vec3 p, const in vec3 n, const in vec3 v, const in vec3 c, const in PhysicalMaterial m, inout ReflectedLight r) {
          RE_Direct_Physical(l, p, n, v, c, m, r);
          r.directDiffuse += (0.26 + 0.74 * clamp(dot(-n, l.direction), 0.0, 1.0)) * l.color * uThrough * BRDF_Lambert(m.diffuseColor * m.diffuseColor);
        }
        #undef RE_Direct
        #define RE_Direct RE_Direct_Cloth`,
      );
    };
    return m;
  };
  function sail(f, a, b, w, h, reefs = 0, sq = true) {
    const g = grid(
        null,
        (u, v) => f(u, v, 0),
        a,
        b,
        (q, u, v) => [u, 1 - v],
      ),
      mesh = new T.Mesh(g, cloth(sailTextures(w, h, reefs, sq)));
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    ship.add(mesh);
    sails.push({ f, a, b, g });
  }
  let count = 0;
  function square(m, zt, ht, zb, hb, depth, roach, reefs = 0) {
    const c0 = m.at(zt, 3),
      c1 = m.at(zb, 3),
      ph = count++ * 1.7;
    const f = (u, v, t) => {
      const s = 2 * u - 1,
        h = (ht + (hb - ht) * v) * (1 - 0.05 * sin(PI * v)),
        z = zt + (zb - zt) * v + roach * (1 - s * s) * v ** 3;
      const br =
          1 +
          0.055 * sin(t * rate(0.9) + ph) +
          0.03 * sin(t * rate(2.1) + ph * 2),
        free = sin(PI * min(1, v * 0.95)) * (1 - s ** 8);
      let belly =
        1.25 *
          depth *
          br *
          (1 - abs(s) ** 2.2) *
          sin(PI * min(1, v * 0.62 + 0.03)) +
        depth * 0.25 * v * (1 - (1 - br) * 0);
      belly +=
        free *
          (0.16 * sin(9 * u + 5 * v - t * rate(2.6) + ph) +
            0.1 * sin(17 * u - 7 * v + t * rate(3.7))) *
          min(1, ht / 14) +
        0.22 * abs(sin(PI * ht * u * 0.5)) * Math.exp(-v * 9);
      return [
        c0[0] + (c1[0] - c0[0]) * v + D[0] * h * s + N[0] * belly,
        D[1] * h * s + N[1] * belly,
        z - 0.5 * v ** 0 * (1 - v),
      ];
    };
    sail(f, Math.round(16 + ht * 0.6), 24, 2 * max(ht, hb), zt - zb, reefs);
    for (const s of [0, 1]) rope(f(s, 1, 0), m.at(zb + 2, 1), 0.05);
  }
  /** A sail on a stay. sheet is the points that the rope from its corner leads through. */
  function triangle(tack, head, clew, depth, sheet) {
    const ph = count++ * 1.7;
    sail(
      (u, v, t) => {
        const p = lerp(lerp(head, tack, v), lerp(head, clew, v), u),
          w =
            v *
              depth *
              4 *
              u *
              (1 - u) *
              (1 - 0.3 * v) *
              (1 + 0.06 * sin(t * rate(1.1) + ph)) +
            v *
              sin(PI * min(1, u * 1.02)) *
              (0.12 * sin(8 * v + 7 * u - t * rate(3.4) + ph) +
                0.07 * sin(15 * u - t * rate(5)));
        return [
          p[0] + 0.35 * w,
          p[1] + w + 1.2 * sin(PI * v) * (1 - u),
          p[2] - 6.6 * 4 * u * (1 - u) * max(0, v - 0.75),
        ];
      },
      22,
      26,
      30,
      62,
      0,
      false,
    );
    rope(tack, head, 0.09);
    [clew, ...sheet].reduce((a, b) => {
      rope(a, b, 0.08);
      return b;
    });
  }

  /** Puts everything together, once all of the ship has been added. */
  function finish() {
    for (const fl of flags) {
      const [c, g] = canvas(1024, fl.taper ? 64 : 512);
      fl.paint(g, c.width, c.height);
      const f = (u, v, t) => {
        const s = u * 8.5 + 0.6,
          a = s - t * rate(5),
          w =
            fl.amp *
            (sin(a + v * 0.5) + 0.3 * sin(s * 1.9 - t * rate(9.5) + v * 1.4)) *
            u ** 0.7,
          k = 1 - (fl.taper ?? 0) * u;
        return [
          fl.at[0] + 0.86 * fl.l * u * 0.96 - 0.51 * w,
          fl.at[1] + 0.51 * fl.l * u * 0.96 + 0.86 * w,
          fl.at[2] -
            fl.h * (0.5 + (v - 0.5) * k) -
            u * u * fl.h * 0.24 -
            0.3 * sin(s * 0.5 - t * rate(2.5)) * u,
        ];
      };
      const geo = grid(
          null,
          (u, v) => f(u, v, 0),
          48,
          8,
          (q, u, v) => [u, 1 - v],
        ),
        m = new T.Mesh(geo, cloth({ map: tex(c) }));
      m.castShadow = m.receiveShadow = true;
      m.frustumCulled = false;
      ship.add(m);
      sails.push({ f, a: 48, b: 8, g: geo });
    }

    for (const [m, g] of parts) {
      const mesh = new T.Mesh(mergeGeometries(g), m);
      mesh.castShadow = mesh.receiveShadow = true;
      ship.add(mesh);
    }
    // ---------- ropes: ribbons that never get thinner than a pixel, but fade instead
    const n = ropes.length,
      A = new Float32Array(n * 3),
      B = new Float32Array(n * 3),
      R = new Float32Array(n);
    ropes.forEach(([a, b, r], i) => {
      V(a).toArray(A, i * 3);
      V(b).toArray(B, i * 3);
      R[i] = r;
    });
    const rg = new T.InstancedBufferGeometry();
    rg.setAttribute(
      'position',
      new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3),
    );
    rg.setIndex([0, 1, 2, 0, 2, 3]);
    rg.setAttribute('a', new T.InstancedBufferAttribute(A, 3));
    rg.setAttribute('b', new T.InstancedBufferAttribute(B, 3));
    rg.setAttribute('r', new T.InstancedBufferAttribute(R, 1));
    rg.instanceCount = n;
    const ribbon = new T.Mesh(
      rg,
      new T.ShaderMaterial({
        uniforms: uni,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        vertexShader: `attribute vec3 a, b; attribute float r; uniform vec2 uRes; uniform vec3 uSunDir; varying float vA, vS, vL;
      void main() { vec4 p = projectionMatrix*modelViewMatrix*vec4(a,1.), q = projectionMatrix*modelViewMatrix*vec4(b,1.), c = mix(p,q,position.x);
        vec2 d = normalize((q.xy/q.w-p.xy/p.w)*uRes+1e-5); float px = r*projectionMatrix[1][1]*uRes.y*.5/c.w, w = max(px,.62); vA = clamp(px/w,.22,1.); vS = position.y;
        vec3 t = normalize(mat3(modelMatrix)*(b-a)); vL = sqrt(max(0.,1.-pow(dot(t,uSunDir),2.)));
        c.xy += vec2(-d.y,d.x)*position.y*w*2./uRes*c.w; gl_Position = c; }`,
        fragmentShader: `uniform vec3 uSun, uAmb; varying float vA, vS, vL; void main() { vec3 c = vec3(.085,.062,.04)*(uAmb*1.1+uSun*vL*.30*(1.-.4*vS*vS)); gl_FragColor = vec4(c,vA);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
      }),
    );
    ribbon.frustumCulled = false;
    ribbon.renderOrder = 5;
    ship.add(ribbon);
    const thick = ropes.filter((r) => r[2] > 0.05),
      ghost = new T.InstancedMesh(
        new T.CylinderGeometry(1, 1, 1, 5),
        new T.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
        thick.length,
      ),
      o = new T.Object3D();
    thick.forEach(([a, b, r], i) => {
      const p = V(a),
        q = V(b),
        d = q.clone().sub(p);
      o.position.copy(p).add(q).multiplyScalar(0.5);
      o.scale.set(r * 1.3, d.length(), r * 1.3);
      o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
      o.updateMatrix();
      ghost.setMatrixAt(i, o.matrix);
    });
    ghost.castShadow = true;
    ghost.frustumCulled = false;
    ship.add(ghost);

    function update(t) {
      for (const { f, a, b, g } of sails) {
        const p = g.attributes.position;
        let i = 0;
        for (let y = 0; y <= b; y++)
          for (let x = 0; x <= a; x++) {
            const q = f(x / a, y / b, t);
            p.setXYZ(i++, q[0], q[2], q[1]);
          }
        p.needsUpdate = true;
        g.computeVertexNormals();
      }
    }
    return { ship, update, M, ropes, sails };
  }
  return {
    M,
    D,
    ropes,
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
    finish,
  };
}
