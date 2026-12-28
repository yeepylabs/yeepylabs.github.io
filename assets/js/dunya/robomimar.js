// RoboMimar "Gün": the furnished house stands on the sheet that carries its own plan, in low morning sun.
import * as THREE from 'three';
import { darKayma, doku, DOKUNMATIK, isikHaritasi, KUCUK, malzeme, model, ORTA, perspektif, renk } from '../cekirdek.js';
import { dil } from '../dil.js';
import { ara } from '../gecis.js';
import { BASLIK, tur, yuzey } from '../yuzey.js';

const KESIT = 6.2;                             // section plane of the opening, x in metres

// The sheet: darkness of the drawing becomes ink; pale room fills disappear; the lines around the house end before the text on the left.
// `q`: where the piece with the names lies on the sheet (`KES` in plan.mjs); the old names go along a soft edge before the new come
tur('kagit', `${BASLIK} in vec3 position; in vec2 uv; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix; out vec2 u, e; out vec3 y; void main() { u = uv; y = (modelMatrix * vec4(position, 1.0)).xyz; vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; e = gl_Position.xw; }`,
  `${BASLIK} uniform sampler2D h, ad; uniform vec3 uRenk; uniform float arsa, gec; in vec2 u, e; in vec3 y; out vec4 cikti; void main() {
    vec2 q = (u * vec2(6864.0, 8192.0) - vec2(1792.0, 2816.0)) / vec2(3584.0, 2048.0), a = texture(ad, q).rg; float s = clamp((gec * 1.3 - q.x) / 0.3, 0.0, 1.0);
    float k = max(texture(h, u).r, a.r * smoothstep(0.5, 0.0, s) + a.g * smoothstep(0.5, 1.0, s)); vec2 d = abs(y.xz - vec2(5.0, -4.5)) - vec2(6.2, 5.7);
    cikti = vec4(uRenk, smoothstep(0.12, 0.6, k) * max(arsa * smoothstep(-0.5, -0.1, e.x / e.y), 1.0 - smoothstep(0.0, 0.3, max(d.x, d.y)))); }`, () => ({}));
export const turler = ['ev', 'evGolge', 'kagit', 'yer', 'duzKesik'];

/**
 * The real plan as ink on paper (`kaynak/plan.mjs` draws it from plan.svg), 56 megapixels; `ad` is a piece of the same grid
 * with nothing but the room names, Turkish in red and English in green. `-m` is half as wide, `-k` a quarter.
 */
const planDokusu = (r, ad, format) => doku(`/assets/img/robomimar/${ad}.webp`, true, { format, anisotropy: r.capabilities.getMaxAnisotropy() }), YARIM = DOKUNMATIK || ORTA ? '-m' : '';
const SURE = 1.05;                             // seconds from one language to the other, as the light of the text (dil.js)

const TAM = 11; // section plane beyond the last wall: the whole house stands

export const bicim = { kutu: [10, 3, 9], bakis: [0.39, 0.55, 0.73] };
export const fon = ['#e9dcc6', '#f3ebdd', '#fbf3e3'], fonAci = [115, 0.45], yon = [-0.8, -0.5]; // `fon` repeats --fon in robomimar.css

const kar = (a, b, k) => a + (b - a) * k, kar3 = (a, b, k) => a.map((x, i) => kar(x, b[i], k));
const YUKSEK = 3.4, YOK = -0.2;                // the planes that build the house: everything stands, nothing does
const SABAH = 560;                             // minutes: the sun of the opening, 09:20
const EN = DOKUNMATIK ? 2048 : 4096;           // the shadow map: it is drawn again in every frame of the film

export async function kur(r, main) {
  const [{ mal, dugum }, gok, plan, adlar] = await Promise.all([model('ev', ORTA), isikHaritasi('ev-isik'), planDokusu(r, `plan${KUCUK ? '-k' : YARIM}`, THREE.RedFormat), planDokusu(r, `ad${YARIM}`, THREE.RGFormat)]);
  const gec = { value: +(dil === 'en') }; // 0: the names are Turkish, 1: English
  const sahne = new THREE.Scene(), bina = new THREE.Group(); bina.position.set(5, 1.5, -4.5); sahne.add(bina); // origin in the middle of the house
  // Planes (normal, constant): left of the section plane the house is built, right of it there is still only the drawing.
  // Each part of the house has one more plane of its own: walls and furniture rise from the sheet, the floor runs over it.
  const kesit = new THREE.Vector4(-1, 0, 0, KESIT), kendi = { duvar: new THREE.Vector4(0, -1, 0, YUKSEK), esya: new THREE.Vector4(0, -1, 0, YUKSEK), zemin: new THREE.Vector4(-1, 0, 0, TAM) };
  const bos = { value: 0 }, arsa = { value: 1 }; // `bos`: no furniture; `arsa`: the lines around the house are drawn too

  // The sun and its shadow, which only changes with the planes and the time of the day
  const gunKam = new THREE.OrthographicCamera(-13, 13, 11, -11, 1, 45), ayak = new THREE.Vector3(5, 0, -4.5), derin = new THREE.DepthTexture(EN, EN, THREE.UnsignedIntType), golgeSahne = new THREE.Scene();
  Object.assign(derin, { compareFunction: THREE.LessEqualCompare, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const golgeHedef = new THREE.WebGLRenderTarget(EN, EN, { format: THREE.RedFormat, depthTexture: derin, generateMipmaps: false }), gunes = new THREE.Color(), yon3 = new THREE.Vector3();
  const golgeli = { uGolge: derin, uGolgeEn: 2.5 / EN, uGolgeM: new THREE.Matrix4() }, gunlu = { uGunes: gunes, uGunYon: yon3 };

  // Windows and their curtains are both seen through. `onde`: share of the glass that is drawn over the curtains, as from outside; the rest comes before them.
  const camlar = [[], []], CAM = 0.16, camla = (onde) => camlar.forEach((l, i) => { for (const m of l) { m.uniforms.uOpak.value = CAM * (i ? onde : 1 - onde); m.visible = m.uniforms.uOpak.value > 0; } });
  for (const [ad, o] of Object.entries(dugum)) {
    const g = o.geometry, parcalar = g.groups, mallar = [], { sinif: [tekYuz, , , yaprak] } = o.userData; g.groups = []; // walls that are seen from one side, leaves
    const ekle = (start, count, m) => { g.addGroup(start, count, mallar.length); mallar.push(m); return m; }, duzlem = { uDuz0: kesit, uDuz1: kendi[ad] };
    const pencere = parcalar.filter((p) => ad === 'duvar' && mal[p.materialIndex].cam); // drawn twice, before and after the curtains
    for (const [n, { start, count, materialIndex }] of [...parcalar, ...pencere].entries()) {
      const m = mal[materialIndex], saydam = m.cam || m.opak; // clear glass has no backdrop on this canvas, so it is only a little paler; seen through from both sides it is drawn from the back first
      for (const side of saydam ? [THREE.BackSide, THREE.FrontSide] : [start < tekYuz ? THREE.FrontSide : THREE.DoubleSide]) {
        const y = ekle(start, count, yuzey('ev', { ...malzeme(m), ...duzlem, ...golgeli, ...gunlu, tIsik: gok, uIsikGuc: Math.PI * 1.05,
          uBos: ad === 'esya' ? 0 : bos, uOpak: m.cam ? CAM : m.opak ?? 1, uSaydam: saydam ? 1 : 0, uAlfa: m.alfa ?? 0, ...(m.kadife && { uKadife: new THREE.Vector4(...m.kadife) }), ...(m.f && { uF: new THREE.Vector2(...m.f) }), ...(m.isima && { uIsima: new THREE.Color(...m.isima) }) },
        { side, ...(saydam && { transparent: true, depthWrite: false }) }));
        if (ad === 'duvar' && m.cam) camlar[+(n >= parcalar.length)].push(y);
      }
    }
    if (tekYuz) ekle(0, tekYuz, yuzey('duzKesik', { uRenk: renk('#2d4a73'), ...duzlem }, { side: THREE.BackSide })); // the filling of the cut walls
    o.material = mallar;
    // the same shapes once more for the shadow, in as few pieces as possible; leaves need their picture
    const s = new THREE.BufferGeometry(), son = g.index.count - yaprak, golgeMal = [[0, tekYuz, THREE.BackSide], [tekYuz, son - tekYuz, THREE.DoubleSide], [son, yaprak, THREE.DoubleSide]].filter(([, n]) => n).map(([bas, n, side], i) => {
      const m = bas === son && mal[parcalar.at(-1).materialIndex]; s.addGroup(bas, n, i); return yuzey('evGolge', { ...duzlem, ...(m && { uUv: malzeme(m).uUv, tRenk: m.doku[0], uAlfa: m.alfa }) }, { side, colorWrite: false });
    });
    Object.assign(s, { attributes: g.attributes, index: g.index, boundingSphere: g.boundingSphere }); const golgesi = new THREE.Mesh(s, golgeMal); golgesi.position.copy(o.position); golgesi.scale.copy(o.scale); golgeSahne.add(golgesi);
    o.position.sub(bina.position); bina.add(o);
  }
  const cizim = new THREE.Mesh(new THREE.PlaneGeometry(23.25, 27.75), yuzey('kagit', { h: plan, ad: adlar, gec, arsa, uRenk: renk('#22406e').convertLinearToSRGB() }, { transparent: true, depthWrite: false }));
  cizim.rotation.x = -Math.PI / 2; cizim.position.set(-6.375 + 23.25 / 2, -0.03, -19.375 + 27.75 / 2);
  const golge = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), yuzey('yer', { ...golgeli, uRenk: renk('#4a3a2c'), uOpak: 0.42 }, { transparent: true }));
  golge.rotation.x = -Math.PI / 2; golge.position.set(5, -0.04, -4.5);
  sahne.add(golge, cizim);

  // ---- the film. `kes`: the section plane; `duvar`, `esya`: how high walls and furniture stand; `zemin`: how far the floor reaches;
  // `saat`: the sun, in minutes; `dar`: the shift and `enaz` the framing in a narrow window (see `perspektif`); `onde`: see `camla`.
  let secilen = SABAH;
  const ACILIS = { k: [17, 17.5, 18], b: [5, 0.6, -4.2], sx: 0.13, sy: 0.05, dar: 0.07, enaz: 1.25, kes: KESIT, duvar: YUKSEK, esya: YUKSEK, zemin: TAM, arsa: 1, onde: 1, saat: () => SABAH };
  const SAHNE = [ACILIS,
    { k: [5, 37, 1.2], b: [5, 0, -4.6], sx: 0.16, sy: 0.02, dar: 0.07, enaz: 0.95, kes: TAM, duvar: YOK, esya: YOK, zemin: -4, arsa: 0, onde: 0, saat: () => SABAH },
    { k: [-13, 20, 22], b: [5, 0.8, -4.5], sx: 0.16, sy: 0.04, dar: 0.08, enaz: 0.95, kes: TAM, duvar: YUKSEK, esya: YOK, zemin: TAM, arsa: 0, onde: 0, saat: () => 640 },
    { k: [6.8, 16.6, 7.6], b: [3.9, 0.4, -4.4], sx: 0.15, sy: 0.05, dar: 0.14, enaz: 0.8, kes: TAM, duvar: YUKSEK, esya: YUKSEK, zemin: TAM, arsa: 0, onde: 1, saat: () => 700 },
    { ...ACILIS, kes: TAM, saat: () => secilen },
    { k: [23.5, 19, 20.5], b: [5, 0.6, -4.5], sx: -0.25, sy: 0.02, dar: -0.28, enaz: 1.15, kes: TAM, duvar: YUKSEK, esya: YUKSEK, zemin: TAM, arsa: 0, onde: 1, saat: () => 600 }];
  const ISIK = 4, yer = { ...ACILIS, saat: SABAH }, kamera = new THREE.PerspectiveCamera(24, 1, 0.5, 120); camla(yer.onde);
  const kadraj = (w, h) => { kamera.position.set(...yer.k); kamera.lookAt(...yer.b); const dar = w < h; perspektif(kamera, 24, dar ? 0 : yer.sx, dar ? darKayma(yer.dar, w, h) : yer.sy, dar ? yer.enaz : 1.6)(w, h); arsa.value = dar ? 0 : yer.arsa; }; // in a narrow window those lines would cross the text
  // what is taken away goes in the reverse order of what is built: floor, walls, furniture
  const KURAR = { zemin: [0.08, 0.46], duvar: [0.2, 0.84], esya: [0.4, 0.96] }, SOKER = { esya: [0.04, 0.46], duvar: [0.2, 0.8], zemin: [0.5, 0.9] };
  const film = (a, b, t) => {
    const A = SAHNE[a], B = SAHNE[b], x = 0.35 * t + 0.65 * t * t * (3 - 2 * t); if (a !== ISIK && b !== ISIK && secilen !== SABAH) ayarla(SABAH);
    Object.assign(yer, { k: kar3(A.k, B.k, x), b: kar3(A.b, B.b, x), kes: kar(A.kes, B.kes, ara(t, 0.06, 0.7)), saat: kar(A.saat(), B.saat(), x) });
    for (const n of ['sx', 'sy', 'dar', 'enaz', 'arsa']) yer[n] = kar(A[n], B[n], x); camla(kar(A.onde, B.onde, x));
    for (const n of ['duvar', 'esya', 'zemin']) yer[n] = kar(A[n], B[n], ara(t, ...(B[n] > A[n] ? KURAR : SOKER)[n]));
  };
  /** The sun on its way from east to west; low it is weak and orange, high it is white. */
  let cizilen = '';
  const SARI = new THREE.Color('#ffd2a0'), ALCAK = new THREE.Color('#ff9a56'), OGLE = new THREE.Color('#fff1dd');
  const gunesli = (dk) => {
    const q = 0.607 + (dk - SABAH) / 720 * Math.PI, y = 0.12 + 0.72 * Math.sin(q), n = (y - 0.53) / (y > 0.53 ? 0.31 : -0.41);
    yon3.set(0.813 * Math.cos(q), y, 0.53).normalize(); gunes.copy(SARI).lerp(y > 0.53 ? OGLE : ALCAK, n).multiplyScalar(kar(4.6, y > 0.53 ? 5 : 3, n));
  };
  /** Seen up close the house is whole; stepping back, the section opens and uncovers the plan it was built from. */
  const yaklas = (k) => {
    const x = yer.kes + (TAM - yer.kes) * k * k * (3 - 2 * k), ad = [x, yer.duvar, yer.esya, yer.zemin, yer.saat].join(); if (ad === cizilen) return; cizilen = ad;
    kesit.w = x; for (const n of ['duvar', 'esya', 'zemin']) kendi[n].w = yer[n];
    bos.value = 1 - Math.min(1, Math.max(0, yer.esya / 1.2));
    gunesli(yer.saat); golgesiz = true;
    if (!hafifte || kareNo++ % 2 === 0) golgeCiz();
  };
  /** While the picture moves on a phone, the shadow is drawn in every other frame; at rest always the one that belongs to it. */
  let hafifte = false, golgesiz = false, kareNo = 0;
  const golgeCiz = () => {
    gunKam.position.copy(ayak).addScaledVector(yon3, 18); gunKam.lookAt(ayak); gunKam.updateMatrixWorld(); golgesiz = false;
    golgeli.uGolgeM.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(gunKam.projectionMatrix).multiply(gunKam.matrixWorldInverse); // from the world to a place in the map
    r.setRenderTarget(golgeHedef); r.clear(); r.render(golgeSahne, gunKam); r.setRenderTarget(null);
  };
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
  const d = { sahne, kamera, kadraj, kahraman: { nesne: bina, kutu: new THREE.Vector3(...bicim.kutu) }, hazirla: () => yaklas(0), yaklas, film, hafif, iner: 1, uclar: [0, ISIK], yak: () => ayarla(SABAH), dil: cevirAd, atik: [golgeHedef] };
  return d;
}
