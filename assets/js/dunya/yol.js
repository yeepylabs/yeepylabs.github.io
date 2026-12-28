// The ring road into the city at dusk, seen from the car: sky, skyline, road and buildings in one shader, lights and cars on top.
// Nothing here is in focus: every edge is as soft as the lens makes it (BUL), worked out in the shader, without a blur pass.
import * as THREE from 'three';
import { rastgele } from '../cekirdek.js';
import { AGX, BASLIK, tur, yuzey } from '../yuzey.js';

export const ARALIK = 36, HIZ = 22; // metres between two street lamps, metres per second
const N = 9 * ARALIK, TUR = 200 * ARALIK; // the lights repeat after N, everything after TUR
export const ZEMIN = -1.065, LAMBALAR = [[5.6, 7.6], [-7, 8]]; // height of the road, x and height of the street lamps on the right and in the middle
const f = (x) => x.toFixed(4), GECIS = { transparent: true, depthWrite: false };
const EKLE = { ...GECIS, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };

const GOK = `
  uniform float yol, guc; const float BUL = 0.0021;
  float rnd(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gurultu(vec2 p) { vec2 i = floor(p), k = fract(p); k = k * k * (3.0 - 2.0 * k); return mix(mix(rnd(i), rnd(i + vec2(1, 0)), k.x), mix(rnd(i + vec2(0, 1)), rnd(i + 1.0), k.x), k.y); }
  float kutu(float x, float a, float b, float e) { return smoothstep(-e, e, x - a) - smoothstep(-e, e, x - b); }
  const vec3 PUS = vec3(0.043, 0.027, 0.036);
  vec3 gok(vec3 d) {
    float yan = atan(d.x, -d.z), h = max(d.y, 0.0), g = exp(-pow((yan - 0.06) / 0.42, 2.0));
    vec3 c = mix(vec3(0.034, 0.028, 0.058), vec3(0.36, 0.105, 0.032), g); // the last glow, night above it
    c = mix(c, mix(vec3(0.011, 0.015, 0.046), vec3(0.040, 0.023, 0.052), g), smoothstep(0.0, 0.105, h));
    c = mix(c, vec3(0.0026, 0.006, 0.025), smoothstep(0.05, 0.30, h));
    float b = gurultu(vec2(yan * 3.0, h * 26.0)) * 0.6 + gurultu(vec2(yan * 7.0 + 4.0, h * 60.0)) * 0.4; // long thin clouds, lit from below
    return c * (1.0 + 0.55 * (smoothstep(0.42, 0.8, b) - 0.3) * smoothstep(0.0, 0.07, h) * smoothstep(0.42, 0.1, h));
  }`;
const SAHNE = `${BASLIK} ${AGX} uniform vec3 cameraPosition; in vec3 yon; out vec4 cikti; ${GOK}
  /** Light of the street lamps on a point of the road (x across, z along). */
  vec3 lamba(float x, float z, float y) {
    float a = mod(z + ${f(ARALIK / 2)}, ${f(ARALIK)}) - ${f(ARALIK / 2)}, b = mod(z, ${f(ARALIK)}) - ${f(ARALIK / 2)};
    float p = x - ${f(LAMBALAR[0][0])}, q = x - ${f(LAMBALAR[1][0])};
    return vec3(1.0, 0.56, 0.24) * (1.0 / pow(1.0 + (a * a + p * p) / 55.0, 1.6) + 0.9 / pow(1.0 + (b * b + q * q) / 55.0, 1.6)) * (0.75 + 0.25 * y);
  }
  /** Skyline far ahead: two rows of towers, windows lit. */
  vec3 kent(vec3 c, float yan, float h) {
    for (int s = 0; s < 2; s++) {
      float en = s == 0 ? 0.021 : 0.034, boy = s == 0 ? 0.085 : 0.05, i0 = floor(yan / en), ort = 0.0, orta = exp(-pow((yan - 0.02) / 0.5, 2.0)), no = i0;
      for (float n = -1.0; n < 1.5; n++) {
        float i = i0 + n, r = rnd(vec2(i, 3.0 + float(s))), y = boy * (0.22 + r * r * r) * (0.35 + 0.65 * orta), sol = (i + 0.1 * rnd(vec2(i, 9.0))) * en;
        float m = kutu(yan, sol, sol + en * (0.55 + 0.5 * rnd(vec2(i, 5.0))), BUL) * smoothstep(BUL, -BUL, h - y);
        if (m > ort) { ort = m; no = i; }
      }
      vec2 w = vec2(yan / 0.0031, h / 0.0036), g = abs(fract(w) - 0.5); float zar = rnd(floor(w) + no * 7.0);
      float yanik = smoothstep(0.7, 1.0, zar) * smoothstep(0.55, 0.0, g.x) * smoothstep(0.55, 0.0, g.y) * smoothstep(0.004, 0.01, h);
      vec3 bina = mix(s == 0 ? vec3(0.030, 0.021, 0.036) : vec3(0.010, 0.009, 0.017), c, s == 0 ? 0.16 * exp(-h * 14.0) + 0.05 : 0.02);
      c = mix(c, bina + yanik * mix(vec3(1.0, 0.55, 0.22), vec3(0.8, 0.85, 1.0), step(0.93, zar)) * (s == 0 ? 0.42 : 0.75), ort);
    }
    return c;
  }
  /** Row of trees beside the road: the plane x = duvar. */
  vec3 sira(vec3 c, vec3 d, float duvar, float tohum) {
    float t = (duvar - cameraPosition.x) / d.x; if (t < 0.0 || t > 900.0) return c;
    float y = d.y * t - ${f(ZEMIN)}, z = mod(-d.z * t + yol, ${f(TUR)}), e = BUL * t + 0.25, ince = exp(-t / 160.0);
    if (y < 0.0 || y > 7.7 + e) return c; // no crown is higher; most of the picture ends here
    float boy = 1.4 + 1.2 * gurultu(vec2(z / 5.0, tohum)), i0 = floor(z / 6.0); // a hedge, and round crowns above it
    for (float n = -1.0; n < 1.5; n++) {
      float i = i0 + n, r = rnd(vec2(i, tohum)), k = (z / 6.0 - i - 0.5 - 0.5 * (rnd(vec2(i, tohum + 2.0)) - 0.5)) / (0.55 + 0.4 * r);
      boy = max(boy, (3.0 + 4.0 * r) * sqrt(max(1.0 - k * k, 0.0)));
    }
    boy += 0.9 * (gurultu(vec2(z * 1.1, y * 1.3 + tohum)) + 0.5 * gurultu(vec2(z * 2.9, y * 2.7 + tohum)) - 0.75) * ince;
    vec3 agac = vec3(0.0026, 0.0032, 0.0052) + lamba(0.0, z, 0.0) * 0.012 * smoothstep(5.0, 0.0, y) * (0.5 + gurultu(vec2(z * 1.7, y * 2.0)));
    return mix(c, mix(PUS * 0.5, agac, exp(-t / 300.0)), smoothstep(e, -e, y - boy) * step(0.0, y));
  }
  vec3 zeminde(vec3 d, vec3 goge) {
    float t = ${f(-ZEMIN)} / max(-d.y, 1e-4), x = cameraPosition.x + d.x * t, z = -d.z * t + yol, e = BUL * t, ez = min(e * t / ${f(-ZEMIN)}, 40.0);
    float asfalt = 0.8 + 0.4 * gurultu(vec2(x * 1.6, z * 0.05)) + 0.25 * (gurultu(vec2(x * 9.0, z * 1.3)) - 0.5) * exp(-t / 14.0), teker = 0.85 + 0.15 * cos((x - 0.05) * 3.59);
    vec3 zem = vec3(0.045, 0.045, 0.052) * asfalt * teker; float cizgi = 0.0, en = 0.075;
    float u = mod(z, 12.0), k = clamp(ez / 6.0, 0.0, 1.0), kesik = mix(kutu(u, 0.0, 4.0, max(ez, 0.03)) + kutu(u, 12.0, 16.0, max(ez, 0.03)), 0.333, k), g = max(e, 0.012);
    for (int s = -1; s < 2; s += 2) cizgi += kutu(x, 0.05 + float(s) * 1.78 - en, 0.05 + float(s) * 1.78 + en, g) * kesik;
    cizgi += kutu(x, -5.33, -5.13, g) + kutu(x, 5.23, 5.43, g);
    float disi = smoothstep(6.3, 7.4, x); zem = mix(zem, vec3(0.018, 0.022, 0.014), disi); // the verge
    zem += cizgi * 0.5;
    float far = smoothstep(3.0, 9.0, t) * exp(-t / 26.0) * exp(-pow((x - 0.35) / (1.6 + 0.09 * t), 2.0)); // our own headlights
    vec3 c = zem * (vec3(0.05, 0.045, 0.08) + lamba(x, z, 0.0) * 1.7 + vec3(1.0, 0.95, 0.86) * far * 2.2);
    float yalar = pow(1.0 - min(-d.y, 1.0), 24.0) * (1.0 - disi); // asphalt mirrors the sky at a flat angle
    c += goge * yalar * 0.34 * (0.7 + 0.3 * asfalt);
    return mix(c, PUS, 1.0 - exp(-t / 260.0));
  }
  /** Barrier in the middle (x = -6.1) and guard rail on the right (x = 6.9). */
  vec3 korkuluk(vec3 c, vec3 d) {
    float x = d.x < 0.0 ? -6.1 : 6.9, t = (x - cameraPosition.x) / d.x; if (t > 700.0) return c;
    float y = d.y * t - ${f(ZEMIN)}, z = -d.z * t + yol, e = BUL * t, ez = min(e / max(abs(d.x), 0.02), 30.0), u = mod(z, 4.0), m, p;
    if (y > 0.76 + e || y < -0.2 - e) return c;
    float dik = mix(kutu(u, 1.93, 2.07, max(ez, 0.02)), 0.035, clamp(ez / 2.0, 0.0, 1.0)) * kutu(y, -0.2, 0.7, e);
    m = kutu(y, 0.44, 0.76, e); p = 0.55 + 0.45 * cos((y - 0.6) * 39.0); // the W of the steel
    vec3 celik = vec3(0.16, 0.16, 0.18) * (vec3(0.05, 0.042, 0.07) + lamba(x, z, 1.0) * 1.5 + vec3(1.0, 0.95, 0.86) * exp(-t / 24.0) * 0.35) * mix(p, 0.6, clamp(e * 9.0, 0.0, 1.0));
    return mix(mix(c, vec3(0.02), dik), mix(celik, PUS, 1.0 - exp(-t / 260.0)), m);
  }
  void main() {
    vec3 d = normalize(yon); float yan = atan(d.x, -d.z);
    // the sky itself, or below the horizon the one the asphalt mirrors: worked out once, twice took a phone twice as long to build
    vec3 g = gok(d.y > 0.0 ? d : normalize(vec3(d.x, -d.y * 2.0 + 0.012, d.z)));
    vec3 ust = d.y > 0.11 ? g : d.y > -0.01 ? kent(g, yan, d.y) : vec3(0.0), alt = d.y < 0.01 ? zeminde(d, g) : vec3(0.0), c = mix(alt, ust, smoothstep(-BUL, BUL, d.y));
    c = sira(c, d, d.x < 0.0 ? -24.0 : 15.0, d.x < 0.0 ? 11.0 : 23.0);
    c = korkuluk(c, d);
    cikti = vec4(srgb(agx(c * guc)), 1.0);
  }`;
tur('yol', `${BASLIK} in vec3 position; uniform mat4 projectionMatrix, viewMatrix; out vec3 yon; void main() { vec4 p = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0); yon = (inverse(viewMatrix) * vec4(p.xyz / p.w, 0.0)).xyz; gl_Position = vec4(position.xy, 1.0, 1.0); }`, SAHNE, () => ({}));

tur('yolIsik', `${BASLIK} in vec3 position, yer, renk; in vec2 hiz; uniform mat4 projectionMatrix, viewMatrix; uniform float yol; out vec2 q; out vec3 c; out float ic;
      void main() {
        float z = mod(yer.z - yol * hiz.x, ${f(N)}) - 4.0; vec4 p = viewMatrix * vec4(yer.xy, -z, 1.0); float w = max(-p.z, 0.01), cekirdek = hiz.y * 0.5 + 0.0036 * w, r = cekirdek * 4.0;
        q = position.xy; ic = cekirdek / r; p.xy += q * r; gl_Position = z < 1.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * p;
        c = renk * smoothstep(${f(N - 4)}, ${f(N * 0.6)}, z) * smoothstep(1.5, 6.0, z) * mix(0.35, 1.0, exp(-z / 120.0));
      }`, `${BASLIK} ${AGX} uniform float guc; in vec2 q; in vec3 c; in float ic; out vec4 cikti;
      void main() {
        float d = length(q); if (d > 1.0) discard;
        cikti = vec4(srgb(c * guc * (smoothstep(ic * 1.25, ic * 0.75, d) + 0.11 * pow(1.0 - d, 3.0))), 0.0);
      }`, () => ({}));
/** Round, soft images of the lights. `hiz`: 1 stands still beside the road, 2 comes towards us, 0 drives along with us. */
function isiklar(u) {
  const z = rastgele(11), yer = [], renk = [], hiz = [];
  const ekle = (x, y, s, c, guc, v, boy) => { const r = new THREE.Color(c).multiplyScalar(guc); yer.push(x, y + ZEMIN, s); renk.push(r.r, r.g, r.b); hiz.push(v, boy); };
  for (let i = 0; i < 9; i++) LAMBALAR.forEach(([x, y], j) => { ekle(x, y - ZEMIN + 0.1, (i + j / 2) * ARALIK, '#ffa552', 1.5, 1, 0.24); if (j) ekle(x - 1.8, y - ZEMIN + 0.1, (i + j / 2) * ARALIK, '#ffa552', 1.2, 1, 0.24); });
  for (let i = 0; i < 5; i++) { const s = (i + z() * 0.6) * N / 5, x = i % 2 ? -13.4 : -9.7; for (const d of [-0.68, 0.68]) ekle(x + d, 0.78, s, '#e6eeff', 1.7, 2.1, 0.17); }
  return sprite(yer, renk, hiz, u);
}
function sprite(yer, renk, hiz, u) {
  const g = new THREE.InstancedBufferGeometry(), d = new THREE.PlaneGeometry(2, 2);
  g.index = d.index; g.setAttribute('position', d.attributes.position); g.instanceCount = hiz.length / 2;
  g.setAttribute('yer', new THREE.InstancedBufferAttribute(new Float32Array(yer), 3)); g.setAttribute('renk', new THREE.InstancedBufferAttribute(new Float32Array(renk), 3)); g.setAttribute('hiz', new THREE.InstancedBufferAttribute(new Float32Array(hiz), 2));
  const m = new THREE.Mesh(g, yuzey('yolIsik', u, EKLE));
  m.frustumCulled = false; m.renderOrder = 3;
  return m;
}

tur('yolLevha', `${BASLIK} in vec3 position, yer; in vec2 boy; in float tur; uniform mat4 projectionMatrix, viewMatrix; uniform float yol; out vec2 q, b; out float t, uzak, e;
      void main() {
        float z = tur < 0.5 ? mod(yer.z - yol, ${f(N)}) - 4.0 : yer.z + (2.0 + tur) * sin(yol * ${f(2 * Math.PI / TUR)} * (9.0 + 4.0 * tur) + tur);
        e = 0.0021 * max(z, 0.0); vec2 pay = boy * 0.5 + e + (tur < 0.5 ? 0.02 : 0.5); q = position.xy * 2.0 * pay; b = boy * 0.5; t = tur; uzak = z;
        gl_Position = z < 2.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(yer.xy + q, -z, 1.0);
      }`, `${BASLIK} ${AGX} ${GOK} in vec2 q, b; in float t, uzak, e; out vec4 cikti;
      float yuvar(vec2 p, vec2 b, float r) { vec2 k = abs(p) - b + r; return length(max(k, 0.0)) + min(max(k.x, k.y), 0.0) - r; }
      void main() {
        vec3 c; float a;
        if (t < 0.5) { a = kutu(q.x, -b.x, b.x, e) * kutu(q.y, -b.y, b.y, e); c = vec3(0.022, 0.02, 0.026); }
        else {
          float g = max(e, 0.01), y = q.y + b.y, x = abs(q.x); // y above the road
          float govde = smoothstep(g, -g, yuvar(vec2(q.x, y - 0.62), vec2(b.x, 0.38), 0.17)), kabin = smoothstep(g, -g, yuvar(vec2(q.x, y - 1.12), vec2(b.x * (0.93 - 0.28 * smoothstep(0.95, 2.0 * b.y, y)), 2.0 * b.y - 1.12), 0.16));
          float teker = kutu(x, b.x - 0.3, b.x - 0.06, g) * kutu(y, 0.0, 0.4, g), golge = 0.75 * smoothstep(b.x + 0.4, b.x - 0.25, x) * smoothstep(0.3, 0.0, abs(y - 0.03));
          a = max(max(govde, kabin), max(teker, golge));
          c = vec3(0.008) * govde + vec3(0.016, 0.017, 0.024) * govde * smoothstep(0.55, 0.98, y); // the lid takes some of the sky
          c = mix(c, vec3(0.012, 0.014, 0.026), smoothstep(g, -g, yuvar(vec2(q.x, y - 1.17), vec2(b.x * 0.72, 0.17), 0.08)));
          float lamba = kutu(x, b.x - 0.46, b.x - 0.07, g) * kutu(y, 0.74, 0.88, g), serit = kutu(x, -1.0, b.x - 0.4, g) * kutu(y, 0.80, 0.83, g);
          c += vec3(1.0, 0.045, 0.02) * (lamba * 1.9 + serit * (t > 1.5 && t < 2.5 ? 0.0 : 0.9)) + vec3(0.5, 0.5, 0.46) * 0.28 * kutu(x, -1.0, 0.26, g) * kutu(y, 0.5, 0.61, g);
          float yayilan = exp(-7.0 * length(vec2(x - b.x + 0.27, (y - 0.81) * 1.4))); c += vec3(1.0, 0.05, 0.02) * 0.4 * yayilan; a = max(a, yayilan * 0.5);
        }
        cikti = vec4(srgb(agx(mix(PUS, c, exp(-uzak / 260.0)) * guc)), a);
      }`, () => ({}));
export const turler = ['yol', 'yolIsik', 'yolLevha'];
/** Poles with their arms, and the cars that drive the same way: flat pictures that face us, drawn in the shader. */
function levhalar(u) {
  const yer = [], boy = [], tur = [];
  const ekle = (x, y, z, w, h, t) => { yer.push(x, y + ZEMIN, z); boy.push(w, h); tur.push(t); };
  for (let i = 0; i < 9; i++) LAMBALAR.forEach(([x, y], j) => { const s = (i + j / 2) * ARALIK, h = y - ZEMIN + 0.1, d = j ? -0.9 : 2.1; ekle(x + d, h / 2, s, 0.16, h, 0); ekle(x + d / 2, h, s, Math.abs(d), 0.11, 0); if (j) ekle(x + 1.5 * d, h, s, Math.abs(d), 0.11, 0); });
  ekle(3.6, 0.76, 27, 1.84, 1.52, 1); ekle(-3.45, 0.74, 41, 1.8, 1.48, 2); ekle(0.1, 0.82, 66, 1.86, 1.64, 3);
  const g = new THREE.InstancedBufferGeometry(), d = new THREE.PlaneGeometry(1, 1);
  g.index = d.index; g.setAttribute('position', d.attributes.position); g.instanceCount = tur.length;
  g.setAttribute('yer', new THREE.InstancedBufferAttribute(new Float32Array(yer), 3)); g.setAttribute('boy', new THREE.InstancedBufferAttribute(new Float32Array(boy), 2)); g.setAttribute('tur', new THREE.InstancedBufferAttribute(new Float32Array(tur), 1));
  const m = new THREE.Mesh(g, yuzey('yolLevha', u, GECIS));
  m.frustumCulled = false; m.renderOrder = 2;
  return m;
}

/** `yol`: metres driven, `guc`: how far the picture has come up. Set both with `sur` and `u.guc`. */
export function yolKur() {
  const u = { yol: { value: 0 }, guc: { value: 0 } }, nesne = new THREE.Group();
  const arka = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), yuzey('yol', u, { depthWrite: false }));
  arka.frustumCulled = false; arka.renderOrder = 1; // at the far end of the depth and after the cabin: what the car hides is not worked out
  nesne.add(arka, levhalar(u), isiklar(u));
  return { nesne, u,
    sur: (dt) => { u.yol.value = (u.yol.value + dt * HIZ) % TUR; },
    /** The two next lamps of each row, from 4 m behind the eye on; the cabin takes their light. */
    lambalar: (hedef) => { for (let i = 0; i < 4; i++) { const [x, y] = LAMBALAR[i % 2], s = u.yol.value - (i % 2) * ARALIK / 2; hedef[i].set(x, y, -((((-s % ARALIK) + ARALIK) % ARALIK) - 4 + (i >> 1) * ARALIK)); } },
    /** 0..1 between two lamps on the right, a half when one is overhead. */
    evre: () => (u.yol.value / ARALIK + 0.5 + 3 / ARALIK) % 1 };
}
