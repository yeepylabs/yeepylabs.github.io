// The light around an object: a studio of glowing panels, and the same picture blurred more and more, as surfaces of every
// roughness mirror it. three.js can do this for any scene (PMREMGenerator), with four shaders and 80-110 ms for each studio on a
// weak phone. For a few rectangles two shaders are enough, and a tenth of the time. The page never asks the card for a result
// here, so it does not wait for it either: which face is meant follows from the number of the corner, the rest lies in buffers.
import * as THREE from 'three';

// Size of a face, and its levels: level n is as rough as level n + 1 of three.js. Its first one, a perfect mirror, is seen nowhere.
const BOY = 256, PURUZ = [1, 2, 3, 4, 5, 6].map((n) => 1 - Math.sqrt(1 - n / 6)), ORNEK = matchMedia('(pointer: coarse)').matches ? [32, 48, 64] : [64, 64, 64];

const TEPE = `#version 300 es
  flat out int yuz; void main() { yuz = gl_VertexID / 3; int k = gl_VertexID % 3; gl_Position = vec4(k == 1 ? 3.0 : -1.0, k == 2 ? 3.0 : -1.0, 0.0, 1.0); }`;
const BAS = `#version 300 es
  precision highp float; precision highp int; precision highp samplerCube; flat in int yuz; layout(location = 0) out vec4 cikti;
  vec3 yonu(vec2 p) { return yuz == 0 ? vec3(1.0, -p.y, -p.x) : yuz == 1 ? vec3(-1.0, -p.y, p.x) : yuz == 2 ? vec3(p.x, 1.0, p.y) : yuz == 3 ? vec3(p.x, -1.0, -p.y) : yuz == 4 ? vec3(p.x, -p.y, 1.0) : vec3(-p.x, -p.y, -1.0); }`;
/** The studio itself. `p`, four for each panel: its middle and half its width, the direction across and half its height, the direction up, its colour. */
const PANEL = `${BAS} layout(std140) uniform Panel { vec4 zemin, p[32]; };
  void main() {
    vec3 t = vec3(0.0);
    for (int k = 0; k < 4; k++) { // four rays for each pixel
      vec3 d = yonu((gl_FragCoord.xy + vec2(k & 1, k >> 1) * 0.5 - 0.25) / ${BOY / 2}.0 - 1.0), c = zemin.rgb; float yakin = 1e9;
      for (int i = 0; i < int(zemin.a); i++) {
        vec4 m = p[i * 4], x = p[i * 4 + 1]; vec3 y = p[i * 4 + 2].xyz, z = cross(x.xyz, y); float u = dot(m.xyz, z) / dot(d, z); vec3 q = d * u - m.xyz;
        if (u > 0.0 && u < yakin && abs(dot(q, x.xyz)) < m.w && abs(dot(q, y)) < x.w) { yakin = u; c = p[i * 4 + 3].rgb; }
      }
      t += c;
    }
    cikti = vec4(t / 4.0, 1.0);
  }`;
/** One level. Smooth: a few readings `o` (direction, sharpness) where such a surface mirrors to; rough: every pixel of a small picture, weighted. */
const SUZ = `${BAS} uniform samplerCube kaynak; layout(std140) uniform Duzey { vec4 ayar, o[64]; }; // half the size, how many readings, alpha², rough
  void main() {
    vec3 N = normalize(yonu(gl_FragCoord.xy / ayar.x - 1.0)), c = vec3(0.0); float t = 0.0; int n = int(ayar.y);
    if (ayar.w > 0.0) {
      for (int f = 0; f < 3; f++) for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) {
        vec2 p = (vec2(x, y) + 0.5) * 2.0 / float(n) - 1.0; vec3 L = f == 0 ? vec3(1.0, p) : f == 1 ? vec3(p.x, 1.0, p.y) : vec3(p, 1.0); // of two opposite ones that on the side of N
        float i = inversesqrt(1.0 + dot(p, p)), s = dot(N, L), a = abs(s) * i, d = 1.0 + ayar.z + (ayar.z - 1.0) * a, w = a * i * i * i / (d * d);
        c += textureLod(kaynak, s < 0.0 ? -L : L, ayar.w).rgb * w; t += w;
      }
    } else {
      vec3 T = normalize(cross(abs(N.z) < 0.999 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), N)), B = cross(N, T);
      for (int i = 0; i < n; i++) { vec4 s = o[i]; c += textureLod(kaynak, N * s.z + T * s.x + B * s.y, s.w).rgb * s.z; t += s.z; }
    }
    cikti = vec4(c / t, 1.0);
  }`;

let h = null; // the shaders, the picture they start from, the buffers of the levels: once for all studios
function kur(g) {
  const program = (parca) => { const p = g.createProgram(); for (const [t, m] of [[g.VERTEX_SHADER, TEPE], [g.FRAGMENT_SHADER, parca]]) { const s = g.createShader(t); g.shaderSource(s, m); g.compileShader(s); g.attachShader(p, s); } g.linkProgram(p); return p; };
  const tampon = (d) => { const b = g.createBuffer(); g.bindBuffer(g.UNIFORM_BUFFER, b); g.bufferData(g.UNIFORM_BUFFER, d, g.STATIC_DRAW); return b; };
  return { panel: program(PANEL), suz: program(SUZ), kaynak: kup(g, Math.log2(BOY) + 1), cerceve: g.createFramebuffer(), paneller: g.createBuffer(), duzeyler: PURUZ.map((r, i) => {
    const a2 = r ** 4, n = ORNEK[i], d = new Float32Array(260), boy = BOY >> i; if (!n) { d.set([boy / 2, 8, a2, Math.log2(BOY / 8)]); return tampon(d); }
    let say = 0; // the reflected directions of a rough surface seen from the front; each reads the picture as blurred as its share of the light is wide
    for (let k = 0; k < n; k++) {
      const x = (k + 0.5) / n, q = 1 / (1 - x + a2 * x), z = (1 - x - a2 * x) * q, s = 2 * r * r * Math.sqrt(x * (1 - x)) * q, f = k * 2.399963229728653; if (z <= 0) continue;
      d.set([Math.cos(f) * s, Math.sin(f) * s, z, Math.max(0, Math.log2(a2 * q) + Math.log2(BOY) + 0.5 * Math.log2(6 / (n * a2)))], 4 + 4 * say++);
    }
    d.set([boy / 2, say, a2, 0]); return tampon(d);
  }) };
}
function kup(g, duzey) {
  const t = g.createTexture(); g.bindTexture(g.TEXTURE_CUBE_MAP, t); g.texStorage2D(g.TEXTURE_CUBE_MAP, duzey, g.RGBA16F, BOY, BOY);
  for (const [ad, x] of [[g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_CUBE_MAP, ad, x);
  return t;
}

/** Asks the card for the two shaders. */
export function studyoIste(r) { if (h) return; const g = r.getContext(); g.activeTexture(g.TEXTURE0); h = kur(g); r.resetState(); }

const bekleyen = [];
/**
 * A studio of glowing panels: [width, height, x, y, z, colour, strength]. They face the origin. The texture is there at once and gets
 * its picture from `studyolariCiz`. It stays for good: all studios together are smaller than one light map.
 */
export function studyo(paneller, zemin = '#000000') {
  const d = new Float32Array(132), m = new THREE.Matrix4(), c = new THREE.Color(zemin), sifir = new THREE.Vector3(), ust = new THREE.Vector3(0, 1, 0), t = new THREE.CubeTexture(); d.set([c.r, c.g, c.b, paneller.length]);
  paneller.forEach(([en, boy, x, y, z, renk, guc], i) => { const e = m.lookAt(sifir, new THREE.Vector3(x, y, z), ust).elements; c.set(renk).multiplyScalar(guc); d.set([x, y, z, en / 2, e[0], e[1], e[2], boy / 2, e[4], e[5], e[6], 0, c.r, c.g, c.b, 0], 4 + 16 * i); });
  bekleyen.push([t, d]); return t;
}

/** Draws the studios that have no picture yet. The shaders must be ready by now, or the page waits for them here. */
export function studyolariCiz(r) {
  if (!bekleyen.length) return; studyoIste(r); const g = r.getContext();
  g.activeTexture(g.TEXTURE0); g.bindVertexArray(null); g.colorMask(true, true, true, true); for (const x of [g.BLEND, g.DEPTH_TEST, g.STENCIL_TEST, g.CULL_FACE, g.SCISSOR_TEST, g.SAMPLE_ALPHA_TO_COVERAGE]) g.disable(x);
  const yuzler = (doku, duzey) => { g.viewport(0, 0, BOY >> duzey, BOY >> duzey); for (let y = 0; y < 6; y++) { g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_CUBE_MAP_POSITIVE_X + y, doku, duzey); g.drawArrays(g.TRIANGLES, y * 3, 3); } };
  for (const [t, d] of bekleyen.splice(0)) {
    const hedef = kup(g, PURUZ.length); r.properties.get(t).__webglTexture = hedef; // three.js only binds it
    g.bindFramebuffer(g.FRAMEBUFFER, h.cerceve); g.drawBuffers([g.COLOR_ATTACHMENT0]);
    g.useProgram(h.panel); g.bindBuffer(g.UNIFORM_BUFFER, h.paneller); g.bufferData(g.UNIFORM_BUFFER, d, g.STREAM_DRAW); g.bindBufferBase(g.UNIFORM_BUFFER, 0, h.paneller); yuzler(h.kaynak, 0);
    g.bindTexture(g.TEXTURE_CUBE_MAP, h.kaynak); g.generateMipmap(g.TEXTURE_CUBE_MAP);
    g.useProgram(h.suz); h.duzeyler.forEach((b, i) => { g.bindBufferBase(g.UNIFORM_BUFFER, 0, b); yuzler(hedef, i); });
  }
  g.bindFramebuffer(g.FRAMEBUFFER, null); r.resetState();
}
