// RoboMimar "Gün": the furnished house stands on the sheet that carries its own plan, in low morning sun.
import * as THREE from 'three';
import { darKayma, doku, DOKUNMATIK, isikHaritasi, model, perspektif, soluk } from '../cekirdek.js';
import { dil } from '../dil.js';
import { ara } from '../gecis.js';

const KESIT = 6.2;                             // section plane of the opening, x in metres

/**
 * The real plan as ink on paper (`kaynak/plan.mjs` draws it from plan.svg), 56 megapixels; `ad` is a piece of the same grid
 * with nothing but the room names, Turkish in red and English in green.
 */
const planDokusu = (r, ad, format) => doku(`/assets/img/robomimar/${ad}${DOKUNMATIK ? '-m' : ''}.webp`, true, { format, anisotropy: r.capabilities.getMaxAnisotropy() });
const SURE = 1.05;                             // seconds from one language to the other, as the light of the text (dil.js)

const TAM = 11; // section plane beyond the last wall: the whole house stands

export const bicim = { kutu: [10, 3, 9], bakis: [0.39, 0.55, 0.73] };
export const fon = ['#e9dcc6', '#f3ebdd', '#fbf3e3'], fonAci = [115, 0.45], yon = [-0.8, -0.5]; // `fon` repeats --fon in robomimar.css

const kar = (a, b, k) => a + (b - a) * k, kar3 = (a, b, k) => a.map((x, i) => kar(x, b[i], k));
const YUKSEK = 3.4, YOK = -0.2;                // the planes that build the house: everything stands, nothing does
const SABAH = 560;                             // minutes: the sun of the opening, 09:20

/** The shapes of several meshes as one, in the space of `kok`. */
async function tekParca(kok, agler) {
  const ters = kok.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), say = (f) => agler.reduce((x, o) => x + f(o.geometry), 0);
  const P = new Float32Array(say((g) => g.attributes.position.count) * 3), I = new Uint32Array(say((g) => g.index.count)); let n = 0, k = 0;
  for (const o of agler) {
    const p = o.geometry.attributes.position, ix = o.geometry.index.array; m.multiplyMatrices(ters, o.matrixWorld); const ayna = m.determinant() < 0;
    for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m).toArray(P, (n + i) * 3); if (i % 4096 === 4095) await soluk(); }
    for (let i = 0; i < ix.length; i += 3) { I[k++] = n + ix[i]; I[k++] = n + ix[i + (ayna ? 2 : 1)]; I[k++] = n + ix[i + (ayna ? 1 : 2)]; }
    n += p.count; await soluk();
  }
  return new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)).setIndex(new THREE.BufferAttribute(I, 1));
}

export async function kur(r, main) {
  const [ev, gok, plan, adlar] = await Promise.all([model('ev.glb'), isikHaritasi('ev-isik.webp'), planDokusu(r, 'plan', THREE.RedFormat), planDokusu(r, 'ad', THREE.RGFormat)]);
  const gec = { value: +(dil === 'en') }; // 0: the names are Turkish, 1: English
  const sahne = new THREE.Scene();
  // left of the section plane the house is built, right of it there is still only the drawing
  // each part of the house has one more plane of its own: walls and furniture rise from the sheet, the floor runs over it
  const kesit = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), KESIT)], asagi = new THREE.Vector3(0, -1, 0);
  const kendi = { duvar: new THREE.Plane(asagi, YUKSEK), esya: new THREE.Plane(asagi, YUKSEK), zemin: new THREE.Plane(new THREE.Vector3(-1, 0, 0), TAM) };
  const dolgu = new THREE.MeshBasicMaterial({ color: '#2d4a73', side: THREE.BackSide, clippingPlanes: [kesit[0], kendi.duvar], toneMapped: false });
  const duvarlar = [], bos = { value: 0 }, arsa = { value: 1 }; // `bos`: no furniture; `arsa`: the lines around the house are drawn too
  ev.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = true;
    let g = o; while (g && !kendi[g.name]) g = g.parent;
    o.material = o.material.clone(); o.material.clippingPlanes = [kesit[0], kendi[g?.name ?? 'esya']]; o.material.clipShadows = true;
    if (o.geometry.attributes.uv1) { o.material.lightMap = gok; o.material.lightMapIntensity = Math.PI * 1.05; }
    // the baked light has the shade of the furniture in it: as long as the rooms are empty, the dark patches are filled
    if (g && g.name !== 'esya' && o.material.lightMap) o.material.onBeforeCompile = (q) => {
      q.uniforms.uBos = bos;
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uBos;').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\nirradiance += max(vec3(0.0), vec3(0.5, 0.49, 0.47) - lightMapTexel.rgb) * lightMapIntensity * uBos;');
    };
    // transmission needs an opaque backdrop, the canvas has none: plain clear glass instead
    if (o.material.transmission) Object.assign(o.material, { transmission: 0, transparent: true, opacity: 0.16, depthWrite: false });
    if (g?.name === 'duvar' && !o.material.transparent && !o.material.transmission) { o.material.side = THREE.FrontSide; duvarlar.push(o); }
  });
  // Every mesh on its own costs a phone about as much time as its triangles, and the house has 61 of them, each drawn for the shadow
  // too: the filling of the cut walls is one piece, and so are all things that cast a shadow under the same planes.
  ev.updateMatrixWorld(true); ev.add(new THREE.Mesh(await tekParca(ev, duvarlar), dolgu));
  const golgeler = new Map();
  ev.traverse((o) => {
    if (!o.castShadow) return; const m = o.material; if (m.alphaTest || m.alphaMap) return; // leaves need their picture
    const ad = m.clippingPlanes.map((p) => Object.values(kendi).indexOf(p)).join() + m.side; if (!golgeler.has(ad)) golgeler.set(ad, []); golgeler.get(ad).push(o);
  });
  for (const agler of golgeler.values()) {
    const g = await tekParca(ev, agler), { side, clippingPlanes } = agler[0].material, m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ side, clippingPlanes, clipShadows: true, colorWrite: false, depthWrite: false }));
    for (const o of agler) o.castShadow = false;
    m.castShadow = true; g.setDrawRange(0, 0); m.onBeforeShadow = () => g.setDrawRange(0, Infinity); m.onAfterShadow = () => g.setDrawRange(0, 0); // nothing of it in the picture itself
    ev.add(m);
  }
  const bina = new THREE.Group(); bina.position.set(5, 1.5, -4.5); ev.position.sub(bina.position); bina.add(ev); // origin in the middle of the house
  sahne.add(bina);
  const cizim = new THREE.Mesh(new THREE.PlaneGeometry(23.25, 27.75), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: plan }, ad: { value: adlar }, gec, arsa, renk: { value: new THREE.Color('#22406e').convertLinearToSRGB() } },
    vertexShader: 'varying vec2 u; varying vec3 y; varying vec2 e; void main() { u = uv; y = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); e = gl_Position.xw; }',
    // darkness of the drawing becomes ink; pale room fills disappear; the lines around the house end before the text on the left.
    // `q`: where the piece with the names lies on the sheet (`KES` in plan.mjs); the old names go along a soft edge before the new come
    fragmentShader: `uniform sampler2D h, ad; uniform vec3 renk; uniform float arsa, gec; varying vec2 u; varying vec3 y; varying vec2 e; void main() {
      vec2 q = (u * vec2(6864.0, 8192.0) - vec2(1792.0, 2816.0)) / vec2(3584.0, 2048.0), a = texture2D(ad, q).rg; float s = clamp((gec * 1.3 - q.x) / 0.3, 0.0, 1.0);
      float k = max(texture2D(h, u).r, a.r * smoothstep(0.5, 0.0, s) + a.g * smoothstep(0.5, 1.0, s)); vec2 d = abs(y.xz - vec2(5.0, -4.5)) - vec2(6.2, 5.7); gl_FragColor = vec4(renk, smoothstep(0.12, 0.6, k) * max(arsa * smoothstep(-0.5, -0.1, e.x / e.y), 1.0 - smoothstep(0.0, 0.3, max(d.x, d.y)))); }` }));
  cizim.rotation.x = -Math.PI / 2; cizim.position.set(-6.375 + 23.25 / 2, -0.03, -19.375 + 27.75 / 2);
  const golge = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), new THREE.ShadowMaterial({ color: '#4a3a2c', opacity: 0.42 }));
  golge.rotation.x = -Math.PI / 2; golge.position.set(5, -0.04, -4.5); golge.receiveShadow = true;
  sahne.add(golge, cizim);
  const gunes = new THREE.DirectionalLight('#ffd2a0', 4.6);
  gunes.position.set(17, 9.5, 5); gunes.target.position.set(5, 0, -4.5); gunes.castShadow = true;
  gunes.shadow.mapSize.setScalar(DOKUNMATIK ? 2048 : 4096); // the shadow is drawn again in every frame of the film
  gunes.shadow.bias = -0.0004; gunes.shadow.normalBias = 0.02; gunes.shadow.radius = 2.5;
  Object.assign(gunes.shadow.camera, { left: -13, right: 13, top: 11, bottom: -11, near: 1, far: 45 });
  gunes.shadow.autoUpdate = false; gunes.shadow.needsUpdate = true; // the shadow only changes with the planes and the sun
  sahne.add(gunes, gunes.target);

  // ---- the film. `kes`: the section plane; `duvar`, `esya`: how high walls and furniture stand; `zemin`: how far the floor reaches;
  // `saat`: the sun, in minutes; `dar`: the shift and `enaz` the framing in a narrow window (see `perspektif`).
  let secilen = SABAH;
  const ACILIS = { k: [17, 17.5, 18], b: [5, 0.6, -4.2], sx: 0.13, sy: 0.05, dar: 0.07, enaz: 1.25, kes: KESIT, duvar: YUKSEK, esya: YUKSEK, zemin: TAM, arsa: 1, saat: () => SABAH };
  const SAHNE = [ACILIS,
    { k: [5, 37, 1.2], b: [5, 0, -4.6], sx: 0.16, sy: 0.02, dar: 0.07, enaz: 0.95, kes: TAM, duvar: YOK, esya: YOK, zemin: -4, arsa: 0, saat: () => SABAH },
    { k: [-13, 20, 22], b: [5, 0.8, -4.5], sx: 0.16, sy: 0.04, dar: 0.08, enaz: 0.95, kes: TAM, duvar: YUKSEK, esya: YOK, zemin: TAM, arsa: 0, saat: () => 640 },
    { k: [6.8, 16.6, 7.6], b: [3.9, 0.4, -4.4], sx: 0.15, sy: 0.05, dar: 0.14, enaz: 0.8, kes: TAM, duvar: YUKSEK, esya: YUKSEK, zemin: TAM, arsa: 0, saat: () => 700 },
    { ...ACILIS, kes: TAM, saat: () => secilen },
    { k: [23.5, 19, 20.5], b: [5, 0.6, -4.5], sx: -0.25, sy: 0.02, dar: -0.28, enaz: 1.15, kes: TAM, duvar: YUKSEK, esya: YUKSEK, zemin: TAM, arsa: 0, saat: () => 600 }];
  const ISIK = 4, yer = { ...ACILIS, saat: SABAH }, yon3 = new THREE.Vector3(), kamera = new THREE.PerspectiveCamera(24, 1, 0.5, 120);
  const kadraj = (w, h) => { kamera.position.set(...yer.k); kamera.lookAt(...yer.b); const dar = w < h; perspektif(kamera, 24, dar ? 0 : yer.sx, dar ? darKayma(yer.dar, w, h) : yer.sy, dar ? yer.enaz : 1.6)(w, h); arsa.value = dar ? 0 : yer.arsa; }; // in a narrow window those lines would cross the text
  // what is taken away goes in the reverse order of what is built: floor, walls, furniture
  const KURAR = { zemin: [0.08, 0.46], duvar: [0.2, 0.84], esya: [0.4, 0.96] }, SOKER = { esya: [0.04, 0.46], duvar: [0.2, 0.8], zemin: [0.5, 0.9] };
  const film = (a, b, t) => {
    const A = SAHNE[a], B = SAHNE[b], x = 0.35 * t + 0.65 * t * t * (3 - 2 * t); if (a !== ISIK && b !== ISIK && secilen !== SABAH) ayarla(SABAH);
    Object.assign(yer, { k: kar3(A.k, B.k, x), b: kar3(A.b, B.b, x), kes: kar(A.kes, B.kes, ara(t, 0.06, 0.7)), saat: kar(A.saat(), B.saat(), x) });
    for (const n of ['sx', 'sy', 'dar', 'enaz', 'arsa']) yer[n] = kar(A[n], B[n], x);
    for (const n of ['duvar', 'esya', 'zemin']) yer[n] = kar(A[n], B[n], ara(t, ...(B[n] > A[n] ? KURAR : SOKER)[n]));
  };
  /** The sun on its way from east to west; low it is weak and orange, high it is white. */
  let cizilen = '';
  const SARI = new THREE.Color('#ffd2a0'), ALCAK = new THREE.Color('#ff9a56'), OGLE = new THREE.Color('#fff1dd');
  const gunesli = (dk) => {
    const q = 0.607 + (dk - SABAH) / 720 * Math.PI, y = 0.12 + 0.72 * Math.sin(q), n = (y - 0.53) / (y > 0.53 ? 0.31 : -0.41);
    gunes.position.copy(gunes.target.position).addScaledVector(yon3.set(0.813 * Math.cos(q), y, 0.53).normalize(), 18);
    gunes.color.copy(SARI).lerp(y > 0.53 ? OGLE : ALCAK, n); gunes.intensity = kar(4.6, y > 0.53 ? 5 : 3, n);
  };
  /** Seen up close the house is whole; stepping back, the section opens and uncovers the plan it was built from. */
  const yaklas = (k) => {
    const x = yer.kes + (TAM - yer.kes) * k * k * (3 - 2 * k), ad = [x, yer.duvar, yer.esya, yer.zemin, yer.saat].join(); if (ad === cizilen) return; cizilen = ad;
    kesit[0].constant = x; for (const n of ['duvar', 'esya', 'zemin']) kendi[n].constant = yer[n];
    bos.value = 1 - Math.min(1, Math.max(0, yer.esya / 1.2));
    gunesli(yer.saat); golgesiz = true;
    if (!hafifte || kareNo++ % 2 === 0) golgeCiz();
  };
  /** While the picture moves on a phone, the shadow is drawn in every other frame; at rest always the one that belongs to it. */
  let hafifte = false, golgesiz = false, kareNo = 0;
  const golgeCiz = () => { gunes.shadow.needsUpdate = true; golgesiz = false; };
  const hafif = (k) => { hafifte = k; if (!k && golgesiz) golgeCiz(); };

  // The visitor's moment: the sun is moved through the day, and the shadows walk through the house.
  const kol = main.querySelector('#gunes'), saat = main.querySelector('#saat'), yazdir = () => { saat.value = `${String(Math.floor(secilen / 60)).padStart(2, '0')}:${String(secilen % 60).padStart(2, '0')}`; };
  const ayarla = (dk) => { secilen = dk; kol.value = dk; yazdir(); };
  kol.addEventListener('input', () => { secilen = kol.valueAsNumber; yazdir(); dispatchEvent(new CustomEvent('ciz', { detail: () => d })); });
  yazdir();
  // The room names go over to the other language with the light of the text, and back if the button is pressed again halfway.
  let adim = 0;
  const ciz = () => dispatchEvent(new CustomEvent('ciz', { detail: () => d }));
  const cevirAd = (kod, hemen) => {
    const son = +(kod === 'en'); cancelAnimationFrame(adim);
    if (hemen || matchMedia('(prefers-reduced-motion: reduce)').matches) { gec.value = son; ciz(); return; }
    let once = performance.now();
    const git = (simdi) => {
      const dt = Math.min(0.05, Math.max(0, simdi - once) / 1000); once = simdi;
      gec.value = son ? Math.min(1, gec.value + dt / SURE) : Math.max(0, gec.value - dt / SURE); ciz();
      if (gec.value !== son) adim = requestAnimationFrame(git);
    };
    adim = requestAnimationFrame(git);
  };
  const d = { sahne, kamera, kadraj, kahraman: { nesne: bina, kutu: new THREE.Vector3(...bicim.kutu) }, yaklas, film, hafif, iner: 1, uclar: [0, ISIK], yak: () => ayarla(SABAH), dil: cevirAd };
  return d;
}
