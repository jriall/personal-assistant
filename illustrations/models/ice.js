// Pack ice for a ship to sail through: floes that drift past, some emperor
// penguins on one of them, and icebergs far away.
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rnd } from './kit.js';
const { sin, cos, PI, abs, max, min, round, sqrt } = Math;

const between = (a, b) => a + (b - a) * rnd();

/** Triangles with flat faces, from a list of corners */
function faceted(points) {
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(points.flat(), 3));
  g.computeVertexNormals();
  return g;
}
/** A grid of points from f(u, v), with smooth shading */
function sheet(f, a, b) {
  const p = [],
    ix = [];
  for (let j = 0; j <= b; j++)
    for (let i = 0; i <= a; i++) p.push(...f(i / a, j / b));
  for (let j = 0; j < b; j++)
    for (let i = 0; i < a; i++) {
      const k = j * (a + 1) + i;
      ix.push(k, k + 1, k + a + 2, k, k + a + 2, k + a + 1);
    }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
  g.setIndex(ix);
  const flat = g.toNonIndexed();
  g.computeVertexNormals();
  flat.computeVertexNormals();
  const smooth = g.toNonIndexed();
  return { smooth, flat };
}

/** One floe about r feet across its middle, as snow on top and ice at its edge. The y axis is up. */
function floe(r) {
  const n = round(between(7, 11)),
    corners = Array.from({ length: n }, (_, i) => {
      const a = (2 * PI * (i + between(-0.3, 0.3))) / n,
        k = r * between(0.72, 1.1);
      return [k * cos(a), k * between(0.72, 0.8) * sin(a)];
    }),
    thick = between(1.1, 1.8) * min(1, 0.32 + r / 7) + min(0.8, r * 0.03),
    jag = Array.from({ length: n * 8 }, () => between(-0.025, 0.02) * r),
    hills = Array.from({ length: 5 }, () => [
      between(-0.6, 0.6) * r,
      between(-0.45, 0.45) * r,
      between(0.18, 0.45) * r,
      between(0.1, 0.55) * min(1, r / 6),
    ]);
  const rim = (u) => {
    const q = (((u % 1) + 1) % 1) * n,
      i = Math.floor(q) % n,
      t = q - Math.floor(q),
      [a, b] = [corners[i], corners[(i + 1) % n]],
      // The corners are worn down a little.
      s = t < 0.12 ? t * 0.8 : t > 0.88 ? 1 - (1 - t) * 0.8 : t,
      x = a[0] + (b[0] - a[0]) * s,
      z = a[1] + (b[1] - a[1]) * s,
      k = 1 + jag[round(q * 8) % jag.length] / max(1, Math.hypot(x, z));
    return [x * k, z * k];
  };
  const hill = (x, z) =>
    hills.reduce(
      (h, [a, b, w, k]) =>
        h + k * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / (w * w)),
      0,
    );
  const N = n * 8,
    snow = [
      sheet(
        (u, v) => {
          const [x, z] = rim(u),
            k = 1 - v;
          return [
            x * k,
            thick -
              0.35 * max(0, 1 - v * 9) +
              hill(x * k, z * k) * min(1, v * 5),
            z * k,
          ];
        },
        N,
        10,
      ).smooth,
    ],
    ice = [
      sheet(
        (u, v) => {
          const [x, z] = rim(u),
            // Worn in at the water, and wider again below
            k = 1 - 0.05 * sin(PI * min(1, v * 1.4)) * min(1, 8 / r);
          return [x * k, (thick - 0.35) * (1 - v) - 4 * v, z * k];
        },
        N,
        5,
      ).flat,
    ];
  // Blocks forced up by the pressure
  for (let i = 0; i < 1 + r / 5; i++) {
    const a = between(0, 2 * PI),
      d = between(0.25, 0.72),
      [x, z] = rim(a / (2 * PI)).map((q) => q * d),
      w = between(0.5, 1.15) * min(3, 1 + r * 0.1),
      h = w * between(0.5, 1.1),
      base = Array.from({ length: 5 }, (_, k) => {
        const b = (2 * PI * (k + between(-0.3, 0.3))) / 5;
        return [x + w * cos(b), thick - 0.3, z + w * 0.8 * sin(b)];
      }),
      lean = between(-0.35, 0.35) * w,
      top = base.map(([p, , q]) => [
        x + (p - x) * between(0.35, 0.75) + lean,
        thick + h * between(0.7, 1.1),
        z + (q - z) * between(0.35, 0.7),
      ]);
    const tri = [];
    for (let k = 0; k < 5; k++) {
      const m = (k + 1) % 5;
      tri.push(base[k], top[m], base[m], base[k], top[k], top[m]);
      if (k > 0 && k < 4) tri.push(top[0], top[m], top[k]);
    }
    (rnd() > 0.35 ? snow : ice).push(faceted(tri));
  }
  return { snow, ice, thick, rim };
}

/** An emperor penguin about 3.8 feet high, whose feet are at x, y, z */
function penguin(x, y, z, turn) {
  const ball = (cx, cy, cz, a, b, c, tilt = 0) => {
    const g = new T.SphereGeometry(1, 14, 10);
    g.scale(a, b, c);
    g.rotateZ(tilt);
    g.translate(cx, cy, cz);
    g.rotateY(turn);
    g.translate(x, y, z);
    const flat = g.toNonIndexed();
    flat.deleteAttribute('uv');
    return flat;
  };
  return {
    black: [
      ball(-0.08, 1.75, 0, 0.66, 1.62, 0.64, 0.05),
      ball(0.06, 3.45, 0, 0.34, 0.4, 0.31),
      ball(0.45, 3.5, 0, 0.32, 0.07, 0.07, -0.1),
      ball(-0.1, 1.95, 0.62, 0.22, 1.0, 0.1, -0.06),
      ball(-0.1, 1.95, -0.62, 0.22, 1.0, 0.1, -0.06),
      ball(0.2, 0.08, 0.25, 0.34, 0.1, 0.16),
      ball(0.2, 0.08, -0.25, 0.34, 0.1, 0.16),
    ],
    white: [ball(0.12, 1.65, 0, 0.6, 1.42, 0.53, 0.05)],
    gold: [
      ball(0.13, 3.1, 0.13, 0.26, 0.24, 0.2),
      ball(0.13, 3.1, -0.13, 0.26, 0.24, 0.2),
    ],
  };
}

/** An iceberg with a flat top, w feet long, d feet deep and h feet high */
function iceberg(w, d, h) {
  const n = 60,
    bumps = Array.from({ length: n + 1 }, () => between(-1, 1));
  bumps[n] = bumps[0];
  const edge = (u) => {
    // A rectangle with worn corners, broken into slabs
    const a = 2 * PI * u,
      k = (abs(cos(a)) ** 5 + abs(sin(a)) ** 5) ** -0.2,
      j = 1 + 0.028 * bumps[round(u * n)];
    return [(w / 2) * cos(a) * k * j, (d / 2) * sin(a) * k * j];
  };
  const lie = (x) => 1 + 0.07 * sin((x / w) * 4 + 1) + 0.02 * sin((x / w) * 23);
  return {
    snow: [
      sheet(
        (u, v) => {
          const [x, z] = edge(u);
          return [
            x * (1 - v),
            h * lie(x * (1 - v)) + h * 0.03 * v,
            z * (1 - v),
          ];
        },
        n,
        4,
      ).smooth,
    ],
    ice: [
      sheet(
        (u, v) => {
          const [x, z] = edge(u),
            k = 1 - 0.025 * sin(PI * v) + 0.03 * v ** 6;
          return [x * k, h * lie(x) * (1 - v) - 6 * v, z * k];
        },
        n,
        8,
      ).flat,
    ],
  };
}

/**
 * wave(x, z, t) is the height of the sea, and speed is how fast she sails, in feet a second. The floes repeat every
 * lap feet, so that they are back where they started when she has sailed that far.
 */
export function packIce({ uni, wave, speed, lap }) {
  const group = new T.Group(),
    floes = [];
  const material = (color, roughness, fade, haze = 1.3) => {
    const m = new T.MeshStandardMaterial({
      color,
      roughness,
      side: T.DoubleSide,
    });
    m.onBeforeCompile = (s) => {
      for (const k of ['uRes', 'uFade', 'uHorizon', 'uHaze'])
        s.uniforms[k] = uni[k];
      s.fragmentShader = s.fragmentShader
        .replace(
          'void main() {',
          'uniform vec2 uRes; uniform float uFade, uHaze; uniform vec3 uHorizon; void main() {',
        )
        .replace(
          '#include <tonemapping_fragment>',
          `gl_FragColor.rgb = mix(uHorizon * .8, gl_FragColor.rgb, exp(-max(length(vViewPosition) - 300., 0.) * uHaze * ${haze.toFixed(2)}));
          #include <tonemapping_fragment>`,
        )
        // Fades to the colour of the page, like the sea or sky around it
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
          vec2 at = (gl_FragCoord.xy - .5 * uRes) / (uRes.y * vec2(.5745, .5));
          gl_FragColor.rgb = mix(vec3(.1098, .1059, .1020), gl_FragColor.rgb, mix(1., ${fade}, uFade));`,
        );
    };
    m.customProgramCacheKey = () => fade + haze;
    return m;
  };
  const onSea =
      '(1. - smoothstep(.45, 1., abs(at.x))) * smoothstep(-1., -.66, at.y)',
    inSky =
      '1. - smoothstep(.3, 1.02, length((at + vec2(0., .12)) * vec2(1., .92)))',
    snow = material('#a3adb4', 0.95, onSea),
    ice = material('#4d6a77', 0.45, onSea),
    looks = {
      snow,
      ice,
      black: material('#17191d', 0.6, onSea),
      white: material('#d8d2c2', 0.8, onSea),
      gold: material('#d08f2c', 0.7, onSea),
    };
  const mesh = (parts, m) => {
    const g = mergeGeometries(
      parts.map((p) => {
        p.deleteAttribute('uv');
        return p;
      }),
    );
    const o = new T.Mesh(g, m);
    o.receiveShadow = true;
    return o;
  };

  const placed = [];
  /** Adds a floe unless another is in its way. Floes keep clear of the water that she sails through. */
  function add(x, z, r, birds = 0) {
    const near = z > 0 ? 29 : 23;
    if (abs(z) < near + r * 0.85) return;
    for (const [a, b, q] of placed) {
      const dx = ((((x - a) % lap) + lap * 1.5) % lap) - lap / 2;
      if (Math.hypot(dx, (z - b) * 1.25) < (r + q) * 1.02 + 0.6) return;
    }
    placed.push([x, z, r]);
    const f = floe(r),
      parts = { snow: f.snow, ice: f.ice, black: [], white: [], gold: [] };
    for (let i = 0; i < birds; i++) {
      const p = penguin(
        [-5.4, -3.6, 0.2, 4.4, 6][i],
        f.thick + 0.12,
        [2.2, 4.2, 3.2, 1.6, 3.6][i],
        [-0.5, -0.2, 0.3, 2.7, 3.4][i],
      );
      for (const k of ['black', 'white', 'gold']) parts[k].push(...p[k]);
    }
    // Enough copies to fill the picture, which is wider further away
    const reach = 150 + max(0, -z) * 0.45,
      copies = Math.ceil(reach / lap);
    const meshes = Object.entries(parts)
      .filter(([, p]) => p.length)
      .map(([k, p]) => mesh(p, looks[k]));
    for (let k = -copies; k <= copies; k++) {
      const one = new T.Group();
      for (const m of k === -copies ? meshes : meshes.map((m) => m.clone()))
        one.add(m);
      group.add(one);
      floes.push({ one, x: x + k * lap, z, r });
    }
  }
  add(-34, 70, 13, 5);
  add(26, 92, 11);
  add(-2, 45, 7.5);
  for (let i = 0; i < 26; i++)
    add(between(0, lap), between(34, 135), between(3, 8.5));
  // Small pieces between them
  for (let i = 0; i < 46; i++)
    add(between(0, lap), between(31, 135), between(0.8, 2.2));
  for (let i = 0; i < 260; i++) {
    const z = -22 - 620 * rnd() ** 1.7;
    add(between(0, lap), z, between(2.5, 11) * (1 + -z / 420));
  }
  // Too far away to move much in the length of a video
  const snowFar = material('#e6edf1', 0.9, inSky, 0.4),
    iceFar = material('#a9bfca', 0.8, inSky, 0.4);
  for (const [x, z, w, d, h, turn] of [
    [-1690, -2700, 330, 220, 56, 0.35],
    [-2130, -2900, 240, 180, 48, 0.1],
    [-1290, -3600, 300, 200, 70, 0.7],
  ]) {
    const b = iceberg(w, d, h),
      one = new T.Group();
    one.add(mesh(b.snow, snowFar), mesh(b.ice, iceFar));
    one.position.set(x, 0, z);
    one.rotation.y = turn;
    group.add(one);
  }

  function update(t) {
    const gone = (speed * t) % lap;
    for (const { one, x, z, r } of floes) {
      const at = x - gone,
        d = r * 0.8,
        far = Math.exp(-Math.hypot(at, z) / 1500),
        // A large floe lies across several waves, so it moves less.
        calm = far / (1 + r / 14),
        [a, b, c, e] = [
          wave(at + d, z, t),
          wave(at - d, z, t),
          wave(at, z + d, t),
          wave(at, z - d, t),
        ];
      one.position.set(at, ((a + b + c + e) / 4) * sqrt(calm) + 0.25, z);
      one.rotation.set(
        -((c - e) / (2 * d)) * calm * 0.8,
        0,
        ((a - b) / (2 * d)) * calm * 0.8,
      );
    }
  }
  return { group, update };
}
