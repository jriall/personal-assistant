// Sky, sea, light and motion around the ship.
import * as T from 'three';
import { pace, rnd } from './kit.js';
const { sin, cos, PI, min, sqrt, floor } = Math;
const col = (h, k = 1) => new T.Color(h).multiplyScalar(k);
const dir = (x, y, z) => new T.Vector3(x, y, z).normalize();

export const MOODS = {
  evening: {
    name: 'Evening sun',
    sunDir: dir(-0.8, 0.3, 0.42),
    sun: col('#ffc48a', 5.0),
    through: col('#ffd9ac', 1.35),
    env: 0.95,
    exposure: 0.86,
    zenith: col('#2b6c8c', 0.72),
    horizon: col('#f2c08c', 0.95),
    glow: col('#ff9a50', 0.42),
    cloudLit: col('#ffc08c', 1.2),
    cloudDark: col('#54707f', 0.62),
    cover: 0.5,
    deep: col('#0b2026'),
    scatter: col('#2b6a64', 0.5),
    haze: 0.00042,
    lamp: 1.0,
    fill: col('#9fb4d0', 0.35),
    amb: col('#a9a0a0', 1.3),
    disc: 0,
  },
  moonlight: {
    name: 'Moonlight',
    sunDir: dir(-0.605, 0.205, -0.795),
    sun: col('#b4c8ea', 2.3),
    through: col('#b4c9ee', 2.0),
    env: 1.5,
    exposure: 1.05,
    zenith: col('#0a1320', 0.7),
    horizon: col('#2f4056', 0.55),
    glow: col('#a9c0dd', 0.38),
    cloudLit: col('#8399b5', 0.5),
    cloudDark: col('#141d2a', 0.6),
    cover: 0.53,
    deep: col('#050d13'),
    scatter: col('#1c3b46', 0.3),
    haze: 0.0005,
    lamp: 3.2,
    fill: col('#8fa9d0', 0.75),
    amb: col('#6c7f98', 0.9),
    disc: 1,
  },
  morning: {
    name: 'Daylight',
    sunDir: dir(0.42, 0.62, 0.66),
    sun: col('#fff1dc', 4.0),
    through: col('#fff0d8', 0.9),
    env: 0.85,
    exposure: 0.78,
    zenith: col('#3f74a8', 0.85),
    horizon: col('#bcd3e0', 1.0),
    glow: col('#ffffff', 0.35),
    cloudLit: col('#ffffff', 1.25),
    cloudDark: col('#8d9fb2', 0.85),
    cover: 0.5,
    deep: col('#07283a'),
    scatter: col('#2f8a86', 0.62),
    haze: 0.0003,
    lamp: 0,
    fill: col('#ffffff', 0),
    amb: col('#b8c8d6', 1.6),
    disc: 0,
  },
};

// What is seen behind her: dim haze, so that only the ship stands out. The brighter skies above still light her.
const HAZE = {
  evening: {
    uZenith: col('#4a5058', 0.61),
    uHorizon: col('#8a8078', 0.61),
    uGlow: col('#a08468', 0.1),
    uCloudLit: col('#94887c', 0.64),
    uCloudDark: col('#4c5259', 0.52),
    uDeep: col('#0b1417'),
    uScatter: col('#24403f', 0.3),
  },
  moonlight: {
    uZenith: col('#36424f', 0.52),
    uHorizon: col('#66778a', 0.52),
    uGlow: col('#8fa3b8', 0.09),
    uCloudLit: col('#708195', 0.55),
    uCloudDark: col('#364250', 0.46),
    uDeep: col('#060c11'),
    uScatter: col('#1c3540', 0.22),
  },
  morning: {
    uZenith: col('#56646f', 0.72),
    uHorizon: col('#8b99a3', 0.72),
    uGlow: col('#a9b4bb', 0.06),
    uCloudLit: col('#99a5ad', 0.75),
    uCloudDark: col('#596670', 0.64),
    uDeep: col('#0a1a22'),
    uScatter: col('#2a5358', 0.36),
  },
};

// Direction, height and length of each wave, in feet.
const WAVES = [
  [0.86, 0.51, 2.1, 190],
  [0.62, 0.78, 1.35, 118],
  [0.98, -0.18, 0.95, 74],
  [0.45, 0.89, 0.62, 46],
  [0.99, 0.12, 0.3, 29],
  [0.72, -0.69, 0.2, 19],
  [0.8, 0.6, 0.13, 12.5],
];
const SPEED = 13;
// How fast ripples run before the wind, and foam runs past the ship, in feet a second.
const WIND = [0.86, 0.51];
const FOAM = [SPEED * 0.8, 0];
// How fast each wave passes the ship, in radians a second.
const PASSING = WAVES.map(([dx, , , l]) => {
  const k = (2 * PI) / l;
  return k * SPEED * dx - sqrt(32.2 * k);
});

function noises() {
  // everything that tiles, made once
  let s = 7;
  const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647,
    N = 512;
  const value = (p) => {
    const g = Float32Array.from({ length: p * p }, rnd);
    return (x, y) => {
      x *= p;
      y *= p;
      const i = floor(x),
        j = floor(y),
        f = x - i,
        h = y - j,
        u = f * f * (3 - 2 * f),
        v = h * h * (3 - 2 * h),
        q = (a, b) => g[((b + p) % p) * p + ((a + p) % p)];
      return (
        (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) +
        (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v
      );
    };
  };
  const fbm = (p) => {
    const o = [0, 1, 2, 3, 4, 5].map((k) => value(p * 2 ** k));
    return (x, y) =>
      o.reduce((a, f, k) => a + f(x, y) * 0.5 ** (k + 1), 0) / 0.984;
  };
  const cells = (p) => {
    const g = Float32Array.from({ length: p * p * 2 }, rnd);
    return (x, y) => {
      x = (((x % 1) + 1) % 1) * p;
      y = (((y % 1) + 1) % 1) * p;
      const i = floor(x),
        j = floor(y);
      let a = 9,
        b = 9;
      for (let m = -1; m < 2; m++)
        for (let n = -1; n < 2; n++) {
          const k = (((j + m + p) % p) * p + ((i + n + p) % p)) * 2,
            d = Math.hypot(i + n + g[k] - x, j + m + g[k + 1] - y);
          if (d < a) {
            b = a;
            a = d;
          } else if (d < b) b = d;
        }
      return b - a;
    };
  };
  const f1 = fbm(4),
    f2 = fbm(5),
    c1 = cells(9),
    c2 = cells(23),
    d = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const u = x / N,
        v = y / N,
        i = (y * N + x) * 4,
        wx = (f1(u, v) - 0.5) * 0.16,
        wy = (f2(u, v) - 0.5) * 0.16;
      d[i] = 255 * f1(u, v);
      d[i + 1] =
        255 *
        (1 -
          min(1, 0.62 * c1(u + wx, v + wy) * 1.5 + 0.45 * c2(u + wx, v + wy)));
      d[i + 2] = 255 * f2(u, v);
      d[i + 3] = 255;
    }
  const H = 256,
    h = new Float32Array(H * H),
    w = [];
  for (let i = 0; i < 70; i++) {
    const l = 2 + rnd() ** 1.4 * 26,
      a = 0.5 + (rnd() + rnd() - 1) * 1.5,
      kx = Math.round(l * cos(a)),
      ky = Math.round(l * sin(a)),
      k = Math.hypot(kx, ky);
    if (k) w.push([kx, ky, rnd() * 7, 1 / k ** 1.25]);
  }
  for (let y = 0; y < H; y++)
    for (let x = 0; x < H; x++) {
      let q = 0;
      for (const [a, b, p, m] of w) {
        const e = sin((2 * PI * (a * x + b * y)) / H + p);
        q += m * (1 - Math.abs(e)) * 1.5 + m * e * 0.5;
      }
      h[y * H + x] = q;
    }
  const m = new Float32Array(H * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < H; x++) {
      const i = (y * H + x) * 4;
      m[i] = (h[y * H + ((x + 1) % H)] - h[y * H + ((x + H - 1) % H)]) * 3;
      m[i + 1] = (h[((y + 1) % H) * H + x] - h[((y + H - 1) % H) * H + x]) * 3;
      m[i + 3] = 1;
    }
  const T1 = new T.DataTexture(d, N, N),
    half = new Uint16Array(m.length);
  for (let i = 0; i < m.length; i++) half[i] = T.DataUtils.toHalfFloat(m[i]);
  const T2 = new T.DataTexture(half, H, H, T.RGBAFormat, T.HalfFloatType);
  for (const t of [T1, T2]) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 8;
    t.needsUpdate = true;
  }
  return [T1, T2];
}

const SKY = `uniform sampler2D uNoise; uniform vec3 uSunDir, uZenith, uHorizon, uGlow, uCloudLit, uCloudDark, uSun; uniform float uCover, uTime, uDrift, uDisc, uFade; uniform vec2 uRes;
  // Fades to the colour of the page. The ship herself never fades.
  vec2 place() { return (gl_FragCoord.xy-.5*uRes)/(uRes.y*vec2(.5745,.5)); }
  vec3 toPage(vec3 c, float k) { return mix(vec3(.1098,.1059,.1020),c,mix(1.,k,uFade)); }
  vec3 skyBase(vec3 d) { float h = max(d.y,0.), g = max(dot(d,uSunDir),0.);
    vec3 c = mix(uHorizon,uZenith,1.-exp(-h*6.)); float az = max(0.,dot(normalize(d.xz+1e-4),normalize(uSunDir.xz)));
    return c + uGlow*(pow(g,6.)*.45+pow(g,60.)*.5+pow(az,3.)*exp(-h*7.)*.4); }
  float cloudAt(vec2 p) { vec2 q = p+vec2(uTime*uDrift,0.); float n = texture2D(uNoise,q*vec2(.55,1.15)).r*.62+texture2D(uNoise,q*vec2(1.7,3.1)+.3).b*.26+texture2D(uNoise,q*vec2(4.9,8.3)+.7).r*.12; return n; }
  vec3 sky(vec3 d) { vec3 c = skyBase(d); float el = max(d.y,0.); vec2 p = vec2(atan(d.x,-d.z)*.75,el*1.35);
    vec2 s = normalize(vec2(uSunDir.x,uSunDir.y+.35))*.02;
    float n = cloudAt(p), a = smoothstep(uCover,uCover+.17,n), l = clamp(.5+(n-cloudAt(p+s))*5.5,0.,1.);
    float g = max(dot(d,uSunDir),0.);
    if (uDisc > .5) { float e = acos(clamp(dot(d,uSunDir),-1.,1.)); c += vec3(1.,.98,.92)*smoothstep(.0128,.0120,e)*(.55+1.5*smoothstep(.32,.62,texture2D(uNoise,d.xy*7.+.2).r)); }
    vec3 k = mix(uCloudDark,uCloudLit,l)+uGlow*pow(g,24.)*(1.-a)*1.2; a *= smoothstep(0.,.05,el)*.93;
    return mix(c,mix(k,uHorizon,exp(-el*11.)*.75),a); }`;

/**
 * ship is the module of one ship, with its build() and waterline, and its size beside HMS Surprise, which decides how
 * close the camera is. ride lifts a ship clear of the waves, in feet. centre is where along her the camera looks, and height is
 * how far above the water. surroundings makes what else is in the sea, such as ice. With a period, everything
 * repeats after that many seconds, for a video.
 */
export function createScene(
  canvas,
  {
    build,
    waterline,
    size = 1,
    ride = 0,
    centre = 16 * size,
    height = 66 * size,
    surroundings,
  },
  { period } = {},
) {
  const rate = pace(period),
    passing = PASSING.map(rate);
  const wave = (x, z, t) =>
    WAVES.reduce(
      (h, [dx, dz, a, l], i) =>
        h + a * sin(((2 * PI) / l) * (dx * x + dz * z) + passing[i] * t),
      0,
    );
  // GLSL for where to read a repeating texture that is w by h feet and moves at vx, vy feet a second.
  const scroll = (p, [vx, vy], [w, h]) => {
    const turns = [vx / w, vy / h].map((n) => rate(n * 2 * PI) / (2 * PI));
    return `(${p})/vec2(${w.toFixed(1)},${h.toFixed(1)})+vec2(${turns.map((n) => n.toFixed(7)).join()})*uTime`;
  };
  const BOW = waterline.bow.toFixed(1),
    STERN = waterline.stern.toFixed(1);
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'low-power',
  });
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  const [noise, ripples] = noises(),
    u = (v) => ({ value: v });
  const uni = {
    uNoise: u(noise),
    uRipples: u(ripples),
    uTime: u(0),
    // Clouds move too little to notice in the length of a video, so they stay still in one.
    uDrift: u(period ? 0 : 0.0009),
    uPeriod: u(period ?? 0),
    uPassing: u(passing),
    uRes: u(new T.Vector2()),
    uSunDir: u(new T.Vector3()),
    uSun: u(new T.Color()),
    uThrough: u(new T.Color()),
    uAmb: u(new T.Color()),
    uZenith: u(new T.Color()),
    uHorizon: u(new T.Color()),
    uGlow: u(new T.Color()),
    uCloudLit: u(new T.Color()),
    uCloudDark: u(new T.Color()),
    uDeep: u(new T.Color()),
    uScatter: u(new T.Color()),
    uCover: u(0.5),
    uDisc: u(0),
    uFade: u(1),
    uHaze: u(0),
    uMirror: u(null),
    uMirrorPV: u(new T.Matrix4()),
    uPitch: u(0),
    uW: u(WAVES.map((w) => new T.Vector4(...w))),
  };
  const scene = new T.Scene(),
    world = new T.Group(),
    { ship, update, M } = build(uni, rate);
  world.add(ship);
  scene.add(world);
  const light = new T.DirectionalLight(0xffffff, 1);
  light.castShadow = true;
  light.shadow.mapSize.set(4096, 4096);
  light.shadow.bias = -0.0045;
  light.shadow.radius = 2;
  Object.assign(light.shadow.camera, {
    left: -125 * size,
    right: 125 * size,
    top: 100 * size,
    bottom: -100 * size,
    near: 50,
    far: 550,
  });
  light.target.position.set(10 * size, 62 * size, 0);
  const fill = new T.DirectionalLight(0xffffff, 1);
  fill.position.set(160, 70, 240);
  scene.add(light, light.target, fill);

  const domeMat = new T.ShaderMaterial({
    uniforms: uni,
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.); gl_Position = p.xyww; }',
    fragmentShader: `${SKY} varying vec3 vD; void main(){ gl_FragColor = vec4(sky(normalize(vD)),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      vec2 e = place()+vec2(0.,.12); float k = 1.-smoothstep(.3,1.02,length(e*vec2(1.,.92))); gl_FragColor.rgb = toPage(gl_FragColor.rgb,k);
      }`,
  });
  const dome = new T.Mesh(new T.SphereGeometry(10, 48, 32), domeMat);
  dome.frustumCulled = false;
  dome.renderOrder = -1;
  scene.add(dome);

  // Fine squares near the ship, and coarse ones out to the horizon.
  const n = 320,
    pos = [],
    ix = [],
    // Reaches further for a large ship, so that her bow wave is smooth.
    near = 190 * Math.max(1, size),
    warp = (s) => near * s + 5200 * Math.sign(s) * Math.abs(s) ** 6;
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++)
      pos.push(warp((2 * i) / n - 1), 0, warp((2 * j) / n - 1));
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const k = j * (n + 1) + i;
      ix.push(k, k + n + 1, k + 1, k + 1, k + n + 1, k + n + 2);
    }
  const sg = new T.BufferGeometry();
  sg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  sg.setIndex(ix);
  const HULL = `${waterline.hull}
    // How strongly the bow wave stands at a point, as a ridge that spreads from the stem.
    float ridge(vec2 p){ float b = ${BOW}-p.x, d = abs(p.y)-hull(p.x)*step(${STERN},p.x); if (b < -7.) return 0.; b = max(b,0.); float w = 2.2+b*.05; float e = (d-b*.2-.6)/w; return exp(-e*e)*exp(-b/46.)*smoothstep(-7.,3.,${BOW}-p.x); }`;
  const sea = new T.Mesh(
    sg,
    new T.ShaderMaterial({
      uniforms: uni,
      vertexShader: `uniform vec4 uW[7]; uniform float uPassing[7], uTime, uPitch; varying vec3 vP; varying vec2 vQ; varying float vH; ${HULL}
      void main(){ vec3 p = position; vQ = p.xz; vec3 o = p; float far = exp(-length(p.xz)/1500.);
        for (int i = 0; i < 7; i++) { float k = 6.28318/uW[i].w, a = k*dot(uW[i].xy,p.xz)+uPassing[i]*uTime; o.y += uW[i].z*sin(a)*far; o.xz += uW[i].xy*uW[i].z*.7*cos(a)*far; }
        o.y += ridge(p.xz)*(4.2+uPitch*30.)*${size.toFixed(2)}; vH = o.y; vP = o; gl_Position = projectionMatrix*viewMatrix*vec4(o,1.); }`,
      fragmentShader: `${SKY} ${HULL} uniform sampler2D uRipples, uMirror; uniform mat4 uMirrorPV; uniform vec4 uW[7]; uniform vec3 uDeep, uScatter, uAmb; uniform float uPassing[7], uHaze, uPitch; varying vec3 vP; varying vec2 vQ; varying float vH;
      void main(){ vec3 view = cameraPosition-vP; float dist = length(view); view /= dist; vec2 g = vec2(0.);
        for (int i = 0; i < 7; i++) { float k = 6.28318/uW[i].w, a = k*dot(uW[i].xy,vQ)+uPassing[i]*uTime; g += uW[i].xy*k*uW[i].z*cos(a)*exp(-dist/(uW[i].w*42.)); }
        float e = .45; vec2 rg = vec2(ridge(vQ+vec2(e,0.))-ridge(vQ-vec2(e,0.)),ridge(vQ+vec2(0.,e))-ridge(vQ-vec2(0.,e)))/(2.*e)*2.2; g += rg;
        vec2 r = texture2D(uRipples,${scroll('vQ', [SPEED - WIND[0] * 5, -WIND[1] * 5], [46, 46])}).xy*.085+texture2D(uRipples,${scroll('vQ.yx*vec2(1.,-1.)', [-WIND[1] * 3, -SPEED - WIND[0] * 3], [21, 21])}).yx*.07+texture2D(uRipples,${scroll('vQ', [SPEED - WIND[0] * 7, -WIND[1] * 7], [131, 131])}).xy*.10; float calm = exp(-dist/1500.); g += r*mix(.35,1.,calm);
        vec3 N = normalize(vec3(-g.x,1.,-g.y)); float nv = max(dot(N,view),.02), F = .02+.98*pow(1.-nv,5.); F *= mix(.72,1.,calm);
        vec3 R = reflect(-view,N); R.y = abs(R.y)+.03; R = normalize(R); vec3 refl = skyBase(R)*.92;
        float cl = smoothstep(uCover,uCover+.2,cloudAt(vec2(atan(R.x,-R.z)*.75,R.y*1.35))); refl = mix(refl,mix(uCloudDark,uCloudLit,.45),cl*.5*smoothstep(0.,.1,R.y));
        vec4 m = uMirrorPV*vec4(vP.x,0.,vP.z,1.); vec2 uv = m.xy/m.w*.5+.5; vec2 off = (g-rg*.6)*vec2(.05,.22); vec4 im = vec4(0.);
        for (int i = 0; i < 5; i++) { float t = float(i)*.25-.5; im += min(texture2D(uMirror,uv+off*(1.+t)+vec2(0.,t*.022)),vec4(3.)); } im /= 5.; vec2 ed = smoothstep(vec2(0.),vec2(.05),uv)*smoothstep(vec2(0.),vec2(.05),1.-uv); im *= ed.x*ed.y; refl = refl*(1.-im.a)+im.rgb;
        float back = pow(max(dot(-view,uSunDir),0.),3.); vec3 body = uDeep+uScatter*(smoothstep(-2.,3.6,vH)*.42+back*.5)*(.35+.65*(1.-nv));
        vec3 c = mix(body,refl,F);
        vec3 h = normalize(uSunDir+view); float sh = mix(90.,420.,calm); c += uSun*pow(max(dot(N,h),0.),sh)*mix(.5,2.,calm)*(1.-im.a*.8);
        // Foam: at the bow, along the side, in the wake, and where waves break.
        float b = ${BOW}-vQ.x, inside = step(${STERN},vQ.x), d = abs(vQ.y)-hull(vQ.x)*inside; float bow = exp(-max(b,0.)/22.)*step(-5.,b);
        float along = inside*step(-3.,b)*exp(-max(d,0.)/(2.4+6.5*bow+max(b,0.)*.035))*(.86+.4*bow);
        float ast = max(0.,${STERN}+4.-vQ.x), wake = step(.01,ast)*exp(-ast/120.)*smoothstep(1.35,.55,abs(vQ.y)/(9.+ast*.09))*.95;
        float rd = ridge(vQ+r*3.)*(1.15+uPitch*6.); float f = max(max(along,wake),rd);
        float churn = smoothstep(0.,1.,exp(-max(d-1.,0.)/(5.+max(b,0.)*.12))*inside*step(0.,b))*.48; f = min(max(f,churn),.68);
        vec2 fl = vec2(vQ.x,vQ.y+sin(vQ.x*.11+uTime*${rate(0.6).toFixed(7)})*.7); float lace = texture2D(uNoise,${scroll('fl', FOAM, [52, 30])}).g*.62+texture2D(uNoise,${scroll('fl', FOAM, [19, 12])}+.37).g*.38, soft = texture2D(uNoise,${scroll('fl', FOAM, [75, 34])}).r;
        float foam = smoothstep(1.03-f,1.38-f,lace*.72+soft*.42);
        float crest = smoothstep(2.1,4.2,vH+(texture2D(uNoise,${scroll('vQ', [SPEED, 0], [160, 160])}).b-.5)*6.)*smoothstep(.56,.86,texture2D(uNoise,${scroll('vQ', [SPEED - WIND[0] * 4, -WIND[1] * 4], [43, 60])}).g*.75+soft*.3); foam = max(foam,crest*.75*exp(-dist/2200.));
        vec3 white = (uAmb*.42+uSun*.17*clamp(dot(N,uSunDir)*.8+.3,0.,1.))*(.45+.75*lace); c = mix(c,mix(c,uScatter*1.3+uAmb*.12,.5),clamp(f*.75,0.,.6)); c = mix(c,white,clamp(foam,0.,1.)*.93);
        c = mix(skyBase(normalize(vec3(-view.x,.012,-view.z))),c,exp(-max(dist-250.,0.)*uHaze)); gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        vec2 at = place(); gl_FragColor.rgb = toPage(gl_FragColor.rgb,(1.-smoothstep(.45,1.,abs(at.x)))*smoothstep(-1.,-.66,at.y));
      }`,
    }),
  );
  sea.frustumCulled = false;
  scene.add(sea);
  const around = surroundings?.({ uni, wave, speed: SPEED, lap: SPEED * 10 });
  if (around) scene.add(around.group);

  // Spray thrown up by the bow. Each drop follows a path worked out from the time.
  const K = 3200,
    sd = new Float32Array(K * 4);
  for (let i = 0; i < K * 4; i++) sd[i] = rnd();
  const pg = new T.BufferGeometry();
  pg.setAttribute(
    'position',
    new T.Float32BufferAttribute(new Float32Array(K * 3), 3),
  );
  pg.setAttribute('s', new T.BufferAttribute(sd, 4));
  const spray = new T.Points(
    pg,
    new T.ShaderMaterial({
      uniforms: uni,
      transparent: true,
      depthWrite: false,
      vertexShader: `attribute vec4 s; uniform float uTime, uPeriod, uPitch; uniform vec2 uRes; varying float vA; ${HULL}
      void main(){ float T = .9+s.y*1.1; if (uPeriod > 0.) T = uPeriod/floor(uPeriod/T+.5); float a = fract(uTime/T+s.x), t = a*T, side = s.z > .32 ? 1. : -1., x0 = ${BOW}+2.-pow(s.w,1.6)*20.; float pw = clamp(.8+uPitch*13.,.5,1.7), v = fract(s.x*37.+s.w*11.);
        vec3 p = vec3(x0-t*(9.+6.*s.y),1.4+(5.+13.*v*v)*pw*t-16.*t*t,side*(hull(x0)+.6+t*(4.+9.*fract(s.z*13.)))); vec4 m = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*m;
        gl_PointSize = (.22+.7*fract(s.y*17.)+a*1.5*step(.6,fract(s.w*23.)))*projectionMatrix[1][1]*uRes.y*.5/-m.z; vA = sin(3.1416*min(1.,a*1.1))*.55*pw*(1.-.6*a); }`,
      fragmentShader: `uniform vec3 uSun, uAmb; varying float vA; void main(){ float r = length(gl_PointCoord-.5)*2.; gl_FragColor = vec4(uAmb*.45+uSun*.13,vA*smoothstep(1.,.1,r));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`,
    }),
  );
  spray.frustumCulled = false;
  spray.renderOrder = 6;
  scene.add(spray);

  const mirror = new T.WebGLRenderTarget(900, 780, {
    type: T.HalfFloatType,
    samples: 2,
  });
  uni.uMirror.value = mirror.texture;
  const camera = new T.PerspectiveCamera(24, 1, 20, 9000),
    twin = new T.PerspectiveCamera(),
    look = new T.Vector3(centre, height, 0),
    az = (27 * PI) / 180,
    D = 440 * size;
  camera.position.set(look.x + sin(az) * D, 24 * size, cos(az) * D);
  camera.lookAt(look);
  const clip = [new T.Plane(new T.Vector3(0, 1, 0), 0.6)],
    pm = new T.PMREMGenerator(renderer);
  let env;
  function mood(name) {
    const m = MOODS[name];
    for (const [k, v] of Object.entries({
      uSunDir: m.sunDir,
      uSun: m.sun,
      uThrough: m.through,
      uAmb: m.amb,
      uZenith: m.zenith,
      uHorizon: m.horizon,
      uGlow: m.glow,
      uCloudLit: m.cloudLit,
      uCloudDark: m.cloudDark,
      uDeep: m.deep,
      uScatter: m.scatter,
    }))
      uni[k].value.copy(v);
    uni.uCover.value = m.cover;
    uni.uHaze.value = m.haze;
    uni.uDisc.value = m.disc;
    renderer.toneMappingExposure = m.exposure;
    light.color.copy(m.sun);
    fill.color.copy(m.fill);
    light.position.copy(light.target.position).addScaledVector(m.sunDir, 300);
    M.glass.emissiveIntensity = m.lamp * 0.35;
    M.lamp.emissiveIntensity = m.lamp;
    const s = new T.Scene();
    uni.uDisc.value = uni.uFade.value = 0;
    s.add(new T.Mesh(dome.geometry, domeMat));
    s.children[0].frustumCulled = false;
    env?.dispose();
    env = pm.fromScene(s, 0, 0.1, 100);
    uni.uFade.value = 1;
    for (const [k, v] of Object.entries(HAZE[name])) uni[k].value.copy(v);
    scene.environment = env.texture;
    scene.environmentIntensity = m.env;
  }
  function resize(w, h, ratio, crop) {
    if (crop)
      camera.setViewOffset(
        w * crop[2],
        h * crop[2],
        w * crop[2] * crop[0],
        h * crop[2] * crop[1],
        w,
        h,
      );
    else camera.clearViewOffset();
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    renderer.getDrawingBufferSize(uni.uRes.value);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function render(t) {
    uni.uTime.value = t;
    update(t);
    around?.update(t);
    const bow = wave(48, 0, t),
      aft = wave(-48, 0, t),
      pitch = ((bow - aft) / 96) * 0.62;
    world.rotation.set(
      0.075 +
        0.016 * sin(t * rate(0.62)) +
        ((wave(0, 12, t) - wave(0, -12, t)) / 24) * 0.22,
      0,
      pitch,
      'ZXY',
    );
    world.position.y = ((bow + aft + wave(0, 0, t)) / 3) * 0.55 - 0.3 + ride;
    uni.uPitch.value = -pitch + 0.02 * sin(t * rate(1.3));
    twin.copy(camera);
    twin.position.set(camera.position.x, -camera.position.y, camera.position.z);
    twin.up.set(0, 1, 0);
    twin.lookAt(look.x, -look.y, look.z);
    twin.updateMatrixWorld();
    uni.uMirrorPV.value.multiplyMatrices(
      twin.projectionMatrix,
      twin.matrixWorldInverse,
    );
    const tone = renderer.toneMapping;
    sea.visible = dome.visible = spray.visible = false;
    uni.uFade.value = 0;
    renderer.clippingPlanes = clip;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(mirror);
    renderer.clear();
    renderer.render(scene, twin);
    renderer.setRenderTarget(null);
    renderer.clippingPlanes = [];
    sea.visible = dome.visible = spray.visible = true;
    uni.uFade.value = 1;
    renderer.toneMapping = tone;
    renderer.shadowMap.autoUpdate = false;
    renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = true;
  }
  return { mood, resize, render, renderer };
}
