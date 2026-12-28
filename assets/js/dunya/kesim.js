// The billet of the FastCNC+ world, cut on the graphics card. Every move of the real toolpath is drawn into a height map, so the
// surface is a pure function of time and can be wound forwards and backwards. Millimetres; time is the length of the path.
import * as THREE from 'three';
import { DOKUNMATIK, golgele, zayif } from '../cekirdek.js';

const H = 0.1, KABA = [2, 4];                  // grid step; the cells of the surface in a moving picture on a phone and on a weak phone, in steps
const RAPID = 5, DEGISIM = 160;                // how much faster a rapid move is; pause between two tools

/** The path with a clock: `t[i]` is when point i is reached. `an(T)` gives the place of the tool at any time. */
export function saat(yol) {
  const { nokta, operasyon } = yol, t = new Float64Array(nokta.length), bas = operasyon.map(() => 0);
  for (let i = 1; i < nokta.length; i++) {
    const a = nokta[i - 1], b = nokta[i], yeni = operasyon[a[5]].takim !== operasyon[b[5]].takim;
    t[i] = t[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / (b[3] ? RAPID : 1) + (yeni ? DEGISIM : 0);
    if (a[5] !== b[5]) bas[b[5]] = t[i];
  }
  const son = t.at(-1);
  return { t, bas, son, an(T) {
    let x = 1, y = nokta.length - 1; while (x < y) { const o = (x + y) >> 1; if (t[o] < T) x = o + 1; else y = o; }
    const a = nokta[x - 1], b = nokta[x], sure = t[x] - t[x - 1], k = sure ? Math.min(1, Math.max(0, (T - t[x - 1]) / sure)) : 1, yeni = operasyon[a[5]].takim !== operasyon[b[5]].takim;
    if (yeni) { const p = k < 0.5 ? a : b; return { p, op: p[5], satir: p[4], kalk: Math.sin(Math.PI * k) }; } // one tool goes up, the other comes down
    return { p: [0, 1, 2].map((n) => a[n] + (b[n] - a[n]) * k), op: b[5], satir: b[4], kalk: 0 };
  } };
}

/** Attributes shared by the cut and by the lines of the path: one instance for each move. */
function hamleler(yol, s, hangi) {
  const A = [], B = [], P = [], L = []; let boy = 0;
  for (let i = 1; i < yol.nokta.length; i++) {
    const a = yol.nokta[i - 1], b = yol.nokta[i], op = yol.operasyon[b[5]];
    if (hangi(a, b)) { A.push(a[0], a[1], a[2]); B.push(b[0], b[1], b[2]); P.push(op.cap / 2, s.t[i - 1], s.t[i], b[3] ? 2 : op.tur === 'face' ? 1 : 0); L.push(boy); }
    boy += Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const g = new THREE.InstancedBufferGeometry(); g.instanceCount = L.length;
  g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  for (const [ad, d, n] of [['sa', A, 3], ['sb', B, 3], ['sp', P, 4], ['sl', L, 1]]) g.setAttribute(ad, new THREE.InstancedBufferAttribute(new Float32Array(d), n));
  return g;
}

export function kesimKur(r, yol, s) {
  const [x0, y0, taban, x1, y1] = yol.kutuk, nx = Math.round((x1 - x0) / H) + 1, ny = Math.round((y1 - y0) / H) + 1;
  const tur = r.extensions.has('EXT_color_buffer_float') ? THREE.FloatType : THREE.HalfFloatType;
  const harita = () => new THREE.WebGLRenderTarget(nx, ny, { type: tur, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, generateMipmaps: false });
  // Two cuts are kept, one for either side of the plane of light, so nothing has to be cut while it runs through the stock.
  // `T`: the time a cut shows; `yuzey`: height, slope of the tool marks, when it was cut; `kenar`: distance to the nearest tool edge (+ 9) and its direction
  const haritalar = [0, 1].map(() => ({ yuzey: harita(), kenar: harita(), T: Infinity }));
  const an = { uSimdi: { value: 0 }, uOnce: { value: 0 } }; // the time to cut up to, and the time up to which the map is cut already
  const hamle = hamleler(yol, s, (a, b) => !b[3] && Math.min(a[2], b[2]) < 0), sahne = new THREE.Scene(), kam = new THREE.Camera();
  const boya = (govde) => new THREE.ShaderMaterial({ uniforms: an, blending: THREE.NoBlending, depthFunc: THREE.LessEqualDepth, side: THREE.DoubleSide, // of two equal heights the later one stays
    vertexShader: `attribute vec3 sa, sb; attribute vec4 sp; attribute float sl; uniform float uSimdi, uOnce; flat varying vec3 a, b; flat varying vec4 o; flat varying float once;
      void main() {
        a = sa; b = sb; o = sp; once = sl; vec2 d = vec2(sp.x + ${(1.5 * H).toFixed(3)}), m = mix(min(sa.xy, sb.xy) - d, max(sa.xy, sb.xy) + d, position.xy * 0.5 + 0.5);
        gl_Position = sp.y >= uSimdi || sp.z <= uOnce ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(((m - vec2(${x0.toFixed(3)}, ${y0.toFixed(3)})) / ${H.toFixed(3)} + 0.5) / vec2(${nx}.0, ${ny}.0) * 2.0 - 1.0, 0.0, 1.0);
      }`,
    fragmentShader: `uniform float uSimdi; flat varying vec3 a, b; flat varying vec4 o; flat varying float once;
      void main() {
        vec2 m = vec2(${x0.toFixed(3)}, ${y0.toFixed(3)}) + (gl_FragCoord.xy - 0.5) * ${H.toFixed(3)};
        float k = clamp((uSimdi - o.y) / max(o.z - o.y, 1e-5), 0.0, 1.0); if (k <= 0.0) discard;
        vec3 c = mix(a, b, k); vec2 yol = c.xy - a.xy, p = m - a.xy; float L = length(yol), R = o.x; vec2 t = L > 1e-5 ? yol / L : vec2(1.0, 0.0);
        float u = dot(p, t), v = p.y * t.x - p.x * t.y, q = clamp(u, 0.0, L); vec2 e = q * t - p; float d = length(e), z = L > 1e-5 ? mix(a.z, c.z, q / L) : c.z;
        ${govde}
      }` });
  const yuzeyBoya = boya(`if (d >= R) discard;
        // the trailing edge leaves the last arc on the floor: its centre is ahead by sqrt(R² - v²)
        float w = sqrt(max(R * R - v * v, 0.02)), g = clamp(-v / w, -3.0, 3.0), K = o.w > 0.5 ? 5.712 : 8.976, i = -(o.w > 0.5 ? 0.0011 : 0.0013) * K * sin(K * (once + min(u + w, L)));
        gl_FragColor = vec4(z, i * (t.x - t.y * g), i * (t.y + t.x * g), mix(o.y, o.z, k)); gl_FragDepth = (floor(z * 1000.0 + 0.5) / 1000.0 + 30.0) / 32.0;`); // whole micrometres: a move that is drawn again further on must win
  const kenarBoya = boya(`if (o.w > 0.5 || d > R + ${(1.5 * H).toFixed(3)}) discard;
        gl_FragColor = vec4(R - d + 9.0, e / max(d, 1e-4), 1.0); gl_FragDepth = (floor(z * 10.0 + 0.5) / 10.0 + 30.0) / 32.0 - (R - d + 0.2) / 30.0 * 0.002;`);
  const cizer = new THREE.Mesh(hamle, yuzeyBoya); cizer.frustumCulled = false; sahne.add(cizer);
  const boyalar = [['yuzey', yuzeyBoya], ['kenar', kenarBoya]], ortak = { uSag: { value: null }, uSagKenar: { value: null }, uSol: { value: null }, uSolKenar: { value: null }, uDuz: { value: -1e3 }, uT: { value: new THREE.Vector2() }, uIsik: { value: 0 }, uYakin: { value: H } }; // `uYakin`: how near to a tool edge a corner moves onto it
  /** The map cut up to `T`; never the one in `kalsin`. One that is not as far yet only gets the moves that are missing. */
  const hazirla = (T, kalsin) => {
    const ileri = (h) => (h.T <= T ? h.T : -1), h = haritalar.filter((x) => x !== kalsin).reduce((x, y) => (ileri(y) > ileri(x) ? y : x)), onceki = r.getRenderTarget();
    an.uSimdi.value = T; an.uOnce.value = ileri(h);
    for (const [ad, m] of boyalar) { cizer.material = m; r.setRenderTarget(h[ad]); if (ileri(h) < 0) r.clear(); r.render(sahne, kam); }
    r.setRenderTarget(onceki); h.T = T; return h;
  };
  /** Cuts the billet: up to `sol` left of the plane `duz` and up to `sag` right of it. */
  const kes = (sol, sag, duz) => {
    const bul = (T) => haritalar.find((h) => h.T === T); let a = bul(sol), b = bul(sag);
    a ??= hazirla(sol, b); b ??= sol === sag ? a : hazirla(sag, a);
    ortak.uSol.value = a.yuzey.texture; ortak.uSolKenar.value = a.kenar.texture; ortak.uSag.value = b.yuzey.texture; ortak.uSagKenar.value = b.kenar.texture;
    ortak.uT.value.set(sol, sag); ortak.uDuz.value = duz;
  };
  /** Builds the shaders of the cut without blocking; they depend on the target they draw to. */
  const derle = async () => { for (const [, m] of boyalar) { cizer.material = m; await golgele(r, sahne, kam, haritalar[0].yuzey); } };

  // the surface: one small tile, repeated; its corners are lifted by the height map
  /** `adim`: how many steps of the grid one cell of the surface takes, 1, 2 or 4; twice as many mean a quarter of the triangles. */
  const yuzeyKur = (adim) => {
    const TX = 20 / adim, TY = 20 / adim, cx = (nx - 1) / 20, cy = (ny - 1) / 20, P = [], N = [], I = [], K = [];
    for (let j = 0; j <= cy; j++) for (let i = 0; i <= cx; i++) { P.push(i * adim, j * adim, 0); N.push(0, 1, 0); if (i < cx && j < cy) { const a = j * (cx + 1) + i, c = a + cx + 1; I.push(a, a + 1, c + 1, a, c + 1, c); } }
    for (let j = 0; j < TY; j++) for (let i = 0; i < TX; i++) K.push(i * cx * adim, j * cy * adim);
    const ust = new THREE.InstancedBufferGeometry(); ust.instanceCount = TX * TY;
    ust.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); ust.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); ust.setAttribute('kose', new THREE.InstancedBufferAttribute(new Float32Array(K), 2)); ust.setIndex(I);
    ust.userData = { hepsi: K, en: cx * adim * H, boy: cy * adim * H, ad: '' }; ust.attributes.kose.setUsage(THREE.DynamicDrawUsage);
    return ust;
  };
  const yp = [], yn = [], yi = [], serit = (n, hucre, x, z, ters) => {
    const v = yp.length / 3;
    for (let i = 0; i < n; i++) { const c = hucre(i), q = v + i * 2; yp.push(...c, 0, ...c, 1); yn.push(x, 0, z, x, 0, z); if (i) yi.push(...(ters ? [q - 2, q, q - 1, q, q + 1, q - 1] : [q - 2, q - 1, q, q, q - 1, q + 1])); }
  };
  serit(nx, (i) => [i, 0], 0, 1, false); serit(nx, (i) => [i, ny - 1], 0, -1, true); serit(ny, (j) => [0, j], -1, 0, true); serit(ny, (j) => [nx - 1, j], 1, 0, false);
  const yan = new THREE.InstancedBufferGeometry(); yan.instanceCount = 1;
  yan.setAttribute('position', new THREE.Float32BufferAttribute(yp, 3)); yan.setAttribute('normal', new THREE.Float32BufferAttribute(yn, 3)); yan.setAttribute('kose', new THREE.InstancedBufferAttribute(new Float32Array(2), 2)); yan.setIndex(yi);

  const metal = new THREE.MeshStandardMaterial({ color: '#c9cccf', metalness: 1, roughness: 0.3 });
  metal.onBeforeCompile = (g) => {
    Object.assign(g.uniforms, ortak);
    // The triangles are about as small as the pixels, so every pixel is shaded several times, and the large shader of three.js takes
    // a weak graphics card three times as long as all the rest. Here is only what it works out for a bare metal: the reflection.
    // Floors get it once for each corner, walls for each pixel. Where the normal turns within a pixel a surface counts as rougher:
    // that shows the borders between the tool marks. So a floor has two colours, `vRenk` and, rougher by 0.1, `vMat`.
    const yansi = `uniform vec3 diffuse; uniform float roughness, envMapIntensity; uniform mat3 envMapRotation; uniform samplerCube envMap; uniform sampler2D dfgLUT;
      vec3 yansi(vec3 V, vec3 N, float R) {
        vec3 Y = normalize(mix(reflect(-V, N), N, R * R * R * R)); vec2 f = textureLod(dfgLUT, vec2(R, clamp(dot(N, V), 0.0, 1.0)), 0.0).rg;
        vec3 F = diffuse * f.x + f.y, O = diffuse + (1.0 - diffuse) * 0.047619; float E = 1.0 - f.x - f.y;
        return textureLod(envMap, envMapRotation * normalize((vec4(Y, 0.0) * viewMatrix).xyz), ${g.envMapMaxLod.toFixed(1)} * R * (2.0 - R)).rgb * envMapIntensity * F * (1.0 + O * E / (1.0 - E * O));
      }`;
    g.vertexShader = g.vertexShader.replace('#include <common>', `#include <common>
      attribute vec2 kose; uniform sampler2D uSag, uSagKenar, uSol, uSolKenar; uniform float uDuz, uIsik, uYakin; varying vec3 vYan, vRenk, vMat; varying float vIsik;
      ${yansi}`).replace('#include <beginnormal_vertex>', `
      ivec2 hucre = ivec2(position.xy + kose + 0.5); vec2 yeri = vec2(${x0.toFixed(3)}, ${y0.toFixed(3)}) + vec2(hucre) * ${H.toFixed(3)}; vec4 yz, kn; bool ustte = normal.y > 0.5;
      if (yeri.x < uDuz) { yz = texelFetch(uSol, hucre, 0); kn = texelFetch(uSolKenar, hucre, 0); } else { yz = texelFetch(uSag, hucre, 0); kn = texelFetch(uSagKenar, hucre, 0); }
      kn.x -= 9.0;
      // corners next to a wall move onto the exact tool edge, so walls stay smooth
      if (abs(kn.x) < uYakin && hucre.x > 0 && hucre.y > 0 && hucre.x < ${nx - 1} && hucre.y < ${ny - 1}) yeri += kn.yz * ((kn.x > 0.0 ? 0.004 : -0.004) - kn.x);
      vec3 objectNormal = ustte ? normalize(vec3(-yz.y, 1.0, yz.z)) : normal; vYan = ustte ? vec3(kn.y, 0.0, -kn.z) : normal;
      float uzak = abs(yeri.x - uDuz); vIsik = uIsik * (1.6 * exp(-uzak * 2.2) + 0.25 * exp(-uzak * 0.22)); // the light that changes it`)
      .replace('#include <begin_vertex>', `vec3 transformed = vec3(yeri.x, position.z > 0.5 ? ${taban.toFixed(3)} : yz.x, -yeri.y);`).replace('#include <project_vertex>', `#include <project_vertex>
      vRenk = vMat = vec3(0.0); if (ustte) { vec3 V = normalize(-mvPosition.xyz); vRenk = yansi(V, vNormal, roughness); vMat = yansi(V, vNormal, roughness + 0.1); }`);
    g.fragmentShader = `varying vec3 vViewPosition, vNormal, vYan, vRenk, vMat; varying float vIsik;
      ${yansi}
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        vec3 don = max(abs(dFdx(vNormal)), abs(dFdy(vNormal))); float puruz = max(max(don.x, don.y), don.z);
        vec3 yuzey = cross(dFdx(vViewPosition), dFdy(vViewPosition)), renk = mix(vRenk, vMat, min(puruz * 10.0, 3.0)); float dik = dot(yuzey, viewMatrix[1].xyz);
        if (dik * dik < 0.5625 * dot(yuzey, yuzey) && dot(vYan, vYan) > 0.01) renk = yansi(normalize(vViewPosition), normalize((viewMatrix * vec4(vYan, 0.0)).xyz), min(roughness + puruz, 1.0));
        gl_FragColor = vec4(renk + vIsik * vec3(1.0, 0.97, 0.92), 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`;
  };
  const nesne = new THREE.Group(), [tam, , ...kabalar] = [yuzeyKur(1), yan, ...(DOKUNMATIK ? KABA.map(yuzeyKur) : [])].map((g) => { const m = new THREE.Mesh(g, metal); m.frustumCulled = false; nesne.add(m); return m; });
  for (const m of kabalar) m.visible = false;
  let acik = tam;
  /** On a phone the full surface (1.4 million triangles) takes 30 ms: while the picture moves it has fewer, on a weak one again a quarter of them. */
  const hafif = (k) => {
    const n = !k ? -1 : zayif() ? 1 : 0, yeni = kabalar[n] ?? tam; if (yeni === acik) return;
    acik.visible = false; acik = yeni; acik.visible = true; ortak.uYakin.value = n < 0 ? H : 0.75 * KABA[n] * H; // half the diagonal of a cell
  };
  // Close up only a part of the surface is in the picture: the other tiles are not drawn at all.
  const koni = new THREE.Frustum(), m4 = new THREE.Matrix4(), kutu = new THREE.Box3();
  /** Keeps the tiles which the camera `k` sees. */
  const gorulen = (k) => {
    const { geometry: g } = acik, a = g.attributes.kose, { hepsi, en, boy } = g.userData; let n = 0, ad = '';
    k.updateMatrixWorld(); nesne.updateWorldMatrix(true, false); koni.setFromProjectionMatrix(m4.multiplyMatrices(k.projectionMatrix, k.matrixWorldInverse).multiply(nesne.matrixWorld));
    for (let i = 0; i < hepsi.length; i += 2) {
      const x = x0 + hepsi[i] * H, y = y0 + hepsi[i + 1] * H; kutu.min.set(x - 1, taban, -(y + boy) - 1); kutu.max.set(x + en + 1, 1, -y + 1);
      if (koni.intersectsBox(kutu)) { a.array[n++] = hepsi[i]; a.array[n++] = hepsi[i + 1]; ad += i + ','; }
    }
    if (g.userData.ad !== ad) { g.userData.ad = ad; a.needsUpdate = true; g.instanceCount = n / 2; }
  };
  return { nesne, metal, kes, hafif, gorulen, derle, ortak, sinir: { x0, y0, x1, y1, taban, nx, ny, H }, atik: [...haritalar.flatMap((h) => [h.yuzey, h.kenar]), yuzeyBoya, kenarBoya, hamle] };
}

/** The path as lines of light with the same width on every screen; what lies after `uSon` is not there yet, a pulse runs along it. */
export function cizgiler(yol, s, duzlem) {
  const g = hamleler(yol, s, () => true), u = { uSon: { value: 0 }, uNabiz: { value: -1e4 }, uEkran: { value: new THREE.Vector2(1, 1) }, uEn: { value: 1 } };
  const m = new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, clippingPlanes: [duzlem], toneMapped: false,
    vertexShader: `attribute vec3 sa, sb; attribute vec4 sp; uniform vec2 uEkran; uniform float uSon, uEn; varying float t, hizli, yan;
      #include <clipping_planes_pars_vertex>
      void main() {
        float k = clamp((uSon - sp.y) / max(sp.z - sp.y, 1e-5), 0.0, 1.0), e = position.x * 0.5 + 0.5; vec3 b = mix(sa, sb, k), p = mix(sa, b, e);
        vec4 A = projectionMatrix * modelViewMatrix * vec4(sa.x, sa.z + 0.3, -sa.y, 1.0), B = projectionMatrix * modelViewMatrix * vec4(b.x, b.z + 0.3, -b.y, 1.0);
        vec2 y = (B.xy / B.w - A.xy / A.w) * uEkran; y = length(y) > 1e-4 ? normalize(y) : vec2(1.0, 0.0);
        vec4 mvPosition = modelViewMatrix * vec4(p.x, p.z + 0.3, -p.y, 1.0); gl_Position = projectionMatrix * mvPosition; hizli = step(1.5, sp.w); yan = position.y;
        float en = uEn * mix(3.4, 1.4, hizli); gl_Position.xy += (vec2(-y.y, y.x) * position.y + y * position.x) * en / uEkran * gl_Position.w;
        t = mix(sp.y, mix(sp.y, sp.z, k), e); if (k <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `uniform float uNabiz, uSon; varying float t, hizli, yan;
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        float d = uNabiz - t, n = d > 0.0 ? exp(-d / 90.0) : 0.0, uc = exp(-(uSon - t) / 60.0), k = max(n, uc), kenar = 1.0 - smoothstep(0.55, 1.0, abs(yan));
        vec3 c = hizli > 0.5 ? vec3(1.0, 0.72, 0.3) : mix(vec3(0.36, 0.83, 1.0), vec3(1.0), k);
        gl_FragColor = vec4(c, kenar * mix(mix(0.78, 1.0, k), 0.4, hizli));
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 3;
  return { nesne: o, u };
}
