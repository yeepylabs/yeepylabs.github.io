// Shared by every world: canvas, quality, pace of the loading, files, phone body.
import * as THREE from 'three';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { studyo, studyoIste, studyolariCiz } from './studyo.js';
import { esi, iste, yuzey } from './yuzey.js';

/** A phone or tablet: the picture is drawn coarser while it moves, and heavy work waits its turn. */
export const DOKUNMATIK = matchMedia('(pointer: coarse)').matches;
/** A small display: it gets smaller pictures, nobody could see more on it. */
export const KUCUK = DOKUNMATIK && Math.min(screen.width, screen.height) * devicePixelRatio < 1500;
/** Up to a full HD monitor: smaller are only light maps, the pictures of the house and its plan. The rest (wood, labels, screens) would look softer there. */
export const ORTA = KUCUK || Math.max(screen.width, screen.height) * devicePixelRatio < 2000;

let boyu = null;
/** Width and height of the canvas in the page. Asking for them makes the browser lay the page out, so they are kept until they change. */
export function tuvalBoyu() { if (!boyu) { const c = document.getElementById('tuval'); boyu = [c.clientWidth, c.clientHeight]; } return boyu; }
addEventListener('resize', () => { boyu = null; });
new ResizeObserver(() => { boyu = null; }).observe(document.getElementById('tuval'));

// ---- resolution: full at rest, lower while the picture moves, and lower still if frames keep coming late
const TAM_ORAN = Math.min(Math.max(devicePixelRatio, 2), 3); // at least 2x, so ordinary screens get supersampled edges
// the steps of a moving picture: on touch devices from 2x down, on a desktop from the screen's own pixels down
const KADEMELER = DOKUNMATIK ? [2, 1.75, 1.5, 1.25, 1] : [Math.min(Math.max(devicePixelRatio, 1), 2), Math.min(Math.max(devicePixelRatio * 0.75, 1), 1.5)];
let oranSimdi = TAM_ORAN, kademe = 0, bekleyen = 0, enKisa = 50, kare = 0, gec = 0, cokGec = 0, tartildi = false, sanilan = 0;
// a move that starts before the card of a touch device has been weighed (`tart`): the step of the last visit, the middle one on the first
if (DOKUNMATIK) try { sanilan = Math.min(KADEMELER.length - 1, +(localStorage.getItem('kademe') ?? 2) || 0); } catch { sanilan = 2; }
let ekBasamak = 0;
/** What comes next asks more of the card: a world with an `iner`, or `GECISTE`, a move between two pages. A weak phone draws it one step further down. */
export const agirDunya = (d) => { ekBasamak = d?.iner ?? 0; };
export const GECISTE = { iner: 1 };
const ogrenilen = () => Math.max(kademe, sanilan);
const basamak = (ek = ekBasamak) => { const k = ogrenilen(); return k > 1 ? Math.min(k + ek, KADEMELER.length - 1) : k; };
export const oran = () => oranSimdi;
/** The ratio the next movement will be drawn in; with `GECISTE.iner`, that of a move between two pages. */
export const hareketOrani = (ek) => Math.min(KADEMELER[basamak(ek)], TAM_ORAN);
/** The time between two frames of a moving picture. */
export function olcKare(ms) { if (ms <= 0) return; enKisa = Math.max(6, Math.min(enKisa, ms)); kare++; if (ms > enKisa * 1.6) gec++; if (ms > 25) cokGec++; }
/** To step `k` or further down. Below 1.5x a phone only goes (`COK`) when it misses 60 frames a second. What was learnt holds until the tab is closed. */
function kademeye(k) { if (k <= kademe) return; kademe = Math.min(k, KADEMELER.length - 1); if (DOKUNMATIK) try { sessionStorage.setItem('kademe', kademe); } catch { /* no storage: it is learnt again */ } }
if (DOKUNMATIK) try { kademeye(+sessionStorage.getItem('kademe') || 0); } catch { /* as above */ }
/** The picture starts to move. The step only changes here, never in the middle of a move. */
export function hizla() {
  clearTimeout(bekleyen);
  if (oranSimdi !== TAM_ORAN) return;
  if (kare > 30) {
    if (gec > kare / 4 && ogrenilen() < (DOKUNMATIK ? 2 : KADEMELER.length - 1)) kademeye(ogrenilen() + 1);
    if (DOKUNMATIK && cokGec > kare / 12) kademeye(ogrenilen() + (cokGec > kare / 4 ? 2 : 1));
    kare = gec = cokGec = 0;
  }
  oranSimdi = hareketOrani();
}
let tartilan = 0;                              // ms, what `tart` has found
/**
 * Before the first move: how long the card takes for `ciz`, an expensive moment of a move: on a touch device in full resolution, on a
 * computer as it moves. A weak one would otherwise only learn from its first moves, and those would stutter. Three at a time, as in a
 * move, where the page already works on the next frame while the card draws; the shortest counts, because chips that have little to
 * do run slowly. A card for which half a second is too short is a weak one.
 */
export async function tart(ciz, serbest) {
  if (tartildi) return; tartildi = true; const son = performance.now() + 400; await bitsin(); let enAz = Infinity;
  if (!DOKUNMATIK) oranSimdi = hareketOrani();
  for (let i = 0; i < 3 && enAz > 10 && (!i || performance.now() < son); i++) {
    await new Promise(requestAnimationFrame); if (!serbest()) { tartildi = false; return; }
    const bas = performance.now(); for (let j = 0; j < 3; j++) ciz(); await bitsin(1); enAz = Math.min(enAz, (performance.now() - bas) / 3);
  }
  tartilan = enAz; sanilan = 0; kademeye(enAz > 15 ? 3 : enAz > 10 ? 2 : 0); // 18-25 ms on a Redmi Note 8 Pro, which cannot hold 60 frames a second above 1.25x
  if (!DOKUNMATIK) { oranSimdi = TAM_ORAN; return; }
  try { localStorage.setItem('kademe', kademe); } catch { /* the next visit starts in the middle */ }
}
/** A moment after the picture has come to rest (`serbest` still true) it is drawn once more in full resolution. */
export function netlestir(serbest, ciz) {
  clearTimeout(bekleyen); bekleyen = setTimeout(() => { if (oranSimdi !== TAM_ORAN && serbest()) { oranSimdi = TAM_ORAN; ciz(); } }, 120);
}

/** The card was clearly too slow in the weighing. A strong one that was asleep comes up to 10 ms, the AMD Radeon needs 13. */
export const kartZayif = () => tartilan > 12;
/** A phone whose frames have come late in spite of a coarser picture. */
export const zayif = () => DOKUNMATIK && basamak() > 1;
let isinan = false;
/** While a warm-up draws at rest, everything is drawn as in the coming move. */
export const isindir = (f) => { isinan = f; };
/** A touch device or a weak computer draws a picture that moves: a world then leaves out what is only seen at rest (its `hafif(k)`). */
export const hafif = () => (DOKUNMATIK || kademe > 0) && (isinan || oranSimdi !== TAM_ORAN);

// ---- pace. Behind the opening screen nothing on the page needs the main thread: everything is done as it comes, and the page only
// takes its messages in between. Later a move may be playing while something is still being loaded: then it goes on in small pieces.
let perde = false, cizici = null, isci = null; // behind the opening screen; the renderer; the worker for pictures
export const perdede = (f) => { perde = f; isci?.postMessage({ tam: f }); };

let mesgul = () => false, donuyor = () => false;
/** While `f` is true, the loading of worlds waits: a page move is playing, or a film is moving on a touch device. `g`: a move waits for its world. */
export const nefesteBekle = (f, g) => { mesgul = () => f() || (DOKUNMATIK && yolda && g()); donuyor = g; }; // on a phone not even such a move is disturbed on its way to the pose in which it waits
const sira = [], kanal = new MessageChannel(); kanal.port1.onmessage = () => sira.shift()();
/** Lets the page breathe between two pieces of heavy work: behind the opening screen it takes its messages, later a frame passes. */
export const nefes = () => new Promise((ok) => { if (perde) { sira.push(ok); kanal.port2.postMessage(0); return; } let n = 0; const f = () => requestAnimationFrame(() => (mesgul() && n++ < 300 ? f() : setTimeout(ok))); f(); });
let dilim = 0; // the end of the time that such work may take of this frame, shared by everything that does it
/** Breathes once the work since the last time has taken a few milliseconds; more on a phone when nothing on the screen moves. */
export const soluk = async () => { if (performance.now() > dilim) { await nefes(); dilim = performance.now() + (perde ? 24 : !DOKUNMATIK ? 4 : donuyor() ? (sabit ? 30 : 4) : mesgul() ? 4 : 12); } };

// Work that cannot be cut into pieces: a move that waits for its world turns around the object meanwhile. Before such work the
// turning comes to rest, and goes on after it.
let agirSonu = 0, donus = 1, sabit = false, yolda = false;
/** Called in every frame of a waiting move: how much further it turns. `vardi`: it has arrived at the pose in which it waits. */
export function bekleyis(dt, vardi) {
  const son = performance.now() < agirSonu ? 0 : 1; donus += (son - donus) * (1 - Math.exp(-dt / 0.1)); if (!son && donus < 0.03) donus = 0;
  sabit = vardi && donus === 0; yolda = !vardi; return dt * 0.35 * donus;
}
/** The waiting picture stands still: there is nothing to draw. */
export const sabitMi = () => sabit && donuyor();
/** Before a piece of work that may take long. */
export async function agir() {
  if (perde || !DOKUNMATIK) return;
  for (let n = 0; donuyor() && n < 150; n++) { agirSonu = performance.now() + 250; if (sabit) return; await new Promise(requestAnimationFrame); }
  if (!donuyor()) { sabit = false; if (mesgul()) await nefes(); }
}
/** Until the card has finished what it was given (looks every `ms`): asked for a result before that, the page would stand still and wait for it. */
export async function bitsin(ms = 4) {
  const g = cizici.getContext(), s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
  for (const son = performance.now() + 15000; performance.now() < son;) { await new Promise((ok) => setTimeout(ok, ms)); if (g.getSyncParameter(s, g.SYNC_STATUS) === g.SIGNALED) break; }
  g.deleteSync(s);
}

// ---- shaders
/** Asks the card for every shader of these worlds, without waiting: their text is known before any of their files has arrived. */
export function golgeleriIste(r, ...dunyalar) { studyoIste(r); for (const d of dunyalar) iste(r, ...d.turler); }
/** Until all shaders that were asked for are built. A card that builds them in the foreground (most Android phones) is done with them when it is done with everything; then the studios get their pictures. */
export async function golgelerHazir(r) {
  const l = r.info.programs; if (r.extensions.has('KHR_parallel_shader_compile')) while (!l.every((p) => p.isReady())) await new Promise((ok) => setTimeout(ok, 4)); else await bitsin();
  for (const p of [...l]) { p.getUniforms(); await soluk(); }
  studyolariCiz(r);
}

// ---- files
let onde = false; // the files of the world on screen come before those of the others
let istenen = 0, gelen = 0, duyur = null;
/** `f` hears with every file and picture that arrives which part of all of them is there. */
export const sayilsin = (f) => { duyur = f; };
const say = (is) => { istenen++; is.then(() => duyur?.(++gelen / istenen), () => {}); return is; };
export const al = (yol) => say(indir(yol));
/** How the list in the head of a page asks for its files. Safari only takes over what is asked for in just the same way, anything else it loads twice. */
export const AYNI = { mode: 'no-cors', credentials: 'include' };
const indir = async (yol) => { const c = await fetch(yol, { ...AYNI, priority: onde ? 'high' : 'low' }); if (!c.ok) throw new Error(`${yol} ${c.status}`); return c; };

let sayac = 0, bekledi = 0; const beklenen = new Map(), seritler = []; // open jobs of the worker; pictures on their way to the card; frames they have waited, with the same limit as in `nefes`
/** Hands pictures to the graphics card: at once behind the opening screen, otherwise strip by strip, a few milliseconds per frame. */
function bosalt() {
  if (perde) { while (seritler.length) seritler.shift()(); return; }
  if (!mesgul()) bekledi = 0; else if (bekledi++ < 300) { requestAnimationFrame(bosalt); return; }
  const son = performance.now() + 4;
  while (seritler.length) { seritler.shift()(); if (performance.now() > son || (DOKUNMATIK && !sabitMi())) break; } // the card of a phone needs as long again for what it is handed
  if (seritler.length) requestAnimationFrame(bosalt);
}

function isciAl() {
  isci = new Worker('/assets/js/acici.js'); isci.postMessage({ tam: perde });
  isci.onmessage = ({ data }) => beklenen.get(data.no)?.(data);
  isci.onerror = () => { for (const f of [...beklenen.values()]) f({ hata: 'acici.js' }); isci = null; };
}
isciAl(); // now: its file would otherwise wait behind those of the worlds, and with it all pictures
/**
 * A picture as a texture that already lies on the graphics card. `kaynak`: its address or the file itself, `ters`: flipped, `ayar`: its
 * properties. A worker opens it (`acici.js`); it arrives whole behind the opening screen, later in strips: a transition may be playing
 * meanwhile.
 */
export function doku(kaynak, ters, ayar) {
  if (!isci) isciAl();
  return say(new Promise((tamam, olmadi) => {
    const no = sayac++, bu = isci, bitti = (t) => { bu.postMessage({ bitti: no }); tamam(t); }; let t;
    beklenen.set(no, ({ w, h, y, parca, son, hata }) => {
      if (hata || son) beklenen.delete(no);
      if (hata) { olmadi(new Error(`${kaynak}: ${hata}`)); return; }
      seritler.push(() => {
        if (!w) { t.generateMipmaps = son; cizici.copyTextureToTexture(new THREE.Texture(parca), t, null, new THREE.Vector2(0, y)); parca.close(); if (son) { t.source.dataReady = true; bitti(t); } return; }
        t = Object.assign(new THREE.Texture(parca ?? { width: w, height: h }), { flipY: false, ...ayar, needsUpdate: true }); if (!parca) t.source.dataReady = false; // only takes the space
        cizici.initTexture(t); if (parca) { t.source.data = { width: w, height: h }; parca.close(); bitti(t); }
      });
      if (perde) bosalt(); else if (seritler.length === 1) requestAnimationFrame(bosalt);
    });
    isci.postMessage({ no, kaynak, ters, once: onde, serit: DOKUNMATIK ? 4e5 : 0 });
  }));
}

/** Baked light map: second UV set, not flipped; half as large up to full HD (`paket.mjs kucuk`). */
export const isikHaritasi = (ad) => doku(`/assets/3d/${ad}${ORTA ? '-k' : ''}.webp`, false, { colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });
export const resim = (yol) => doku(yol, true, { colorSpace: THREE.SRGBColorSpace, anisotropy: 16 });

const DIZI = { Int16: Int16Array, Uint16: Uint16Array, Float32: Float32Array };
if (DOKUNMATIK) MeshoptDecoder.useWorkers(1);
/**
 * A model as `kaynak/paket.mjs` has packed it: { mal, dugum, … }. `mal`: its materials as numbers, with their pictures in `doku`; `dugum`: a mesh
 * for each of its parts, whose groups count through `mal`: the world makes the materials. `kucuk`: its pictures in half size; `null`: it has none.
 */
export async function model(ad, kucuk = KUCUK) {
  const resimler = kucuk !== null ? al(`/assets/3d/${ad}-${kucuk ? 'k' : 'r'}.bin`).then((c) => c.arrayBuffer()).then((b) => {
    const d = new DataView(b), n = d.getUint32(0, true); let yer = 4 + 4 * n;
    return Promise.all(Array.from({ length: n }, (_, i) => { const x = d.getUint32(4 + 4 * i, true), boy = x & 0x7fffffff, p = new Blob([new Uint8Array(b, yer, boy)], { type: 'image/webp' }); yer += boy; return doku(p, false, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, colorSpace: x >>> 31 ? THREE.SRGBColorSpace : THREE.NoColorSpace }); }));
  }) : [];
  const acik = al(`/assets/3d/${ad}.bin`).then((c) => new Response(c.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
  const b = await acik, boy = new DataView(b).getUint32(0, true), bas = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, boy))), govde = new Uint8Array(b, 4 + boy);
  const coz = async ([yer, n], say, adim, kip, suzgec) => { const x = await MeshoptDecoder.decodeGltfBufferAsync(say, adim, govde.subarray(yer, yer + n), kip, suzgec); return x.byteLength === x.buffer.byteLength ? x.buffer : x.slice().buffer; };
  await Promise.all(Object.entries(bas.dugum).map(async ([no, d]) => {
    const g = new THREE.BufferGeometry(), [, , n, adim] = d.sira;
    await Promise.all([coz(d.sira, n, adim, 'TRIANGLES').then((x) => g.setIndex(new THREE.BufferAttribute(adim === 4 ? new Uint32Array(x) : new Uint16Array(x), 1))),
      ...Object.entries(d.nitelik).map(async ([a, [y, u, say, en, suzgec, T, e]]) => { const x = new DIZI[T](await coz([y, u], say, en, 'ATTRIBUTES', suzgec)); g.setAttribute(a, new THREE.BufferAttribute(x, x.length / say, T !== 'Float32')); })]); // corners of 8 bytes: the fourth number is empty
    for (const x of d.grup) g.addGroup(...x);
    g.boundingBox = new THREE.Box3(new THREE.Vector3(...d.kutu), new THREE.Vector3(...d.kutu.slice(3))); g.boundingSphere = g.boundingBox.getBoundingSphere(new THREE.Sphere());
    const m = bas.dugum[no] = new THREE.Mesh(g, []); m.name = no; m.position.set(...d.yer); m.scale.setScalar(d.boy); m.userData = d; m.updateMatrixWorld();
  }));
  const l = await resimler; for (const m of bas.mal) m.doku = (m.resim ?? [-1, -1, -1]).map((i) => l[i] ?? null);
  return bas;
}
/** The uniforms of a material of a model (`yuzey.js`): colour, roughness and metalness, its pictures and how they lie. */
export function malzeme({ renk, pm, uv = [1, 1, 0, 0], egim = 0, doku: [a, b, c] }) {
  return { uRenk: new THREE.Color(...renk), uPM: new THREE.Vector2(...pm), uUv: new THREE.Vector4(...uv), uVar: new THREE.Vector2(+!!a, +!!b), uNormal: new THREE.Vector2(c ? egim : 0, c ? -egim : 0), tRenk: a, tPuruz: b, tNormal: c };
}

export function rastgele(tohum) {
  return () => { tohum = (tohum + 0x6d2b79f5) | 0; let t = Math.imul(tohum ^ (tohum >>> 15), 1 | tohum); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function yuvarlak(w, h, k) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + k, y); s.lineTo(x + w - k, y); s.absarc(x + w - k, y + k, k, -Math.PI / 2, 0);
  s.lineTo(x + w, y + h - k); s.absarc(x + w - k, y + h - k, k, 0, Math.PI / 2);
  s.lineTo(x + k, y + h); s.absarc(x + k, y + h - k, k, Math.PI / 2, Math.PI);
  s.lineTo(x, y + k); s.absarc(x + k, y + k, k, Math.PI, Math.PI * 1.5);
  return s;
}

/** Block with rounded edges, centred on the origin. */
export function blok(w, h, d, kose, pah, adim = 6) {
  const g = new THREE.ExtrudeGeometry(yuvarlak(w - 2 * pah, h - 2 * pah, Math.max(kose - pah, 1e-5)), { depth: d - 2 * pah, bevelSize: pah, bevelThickness: pah, bevelSegments: adim, curveSegments: 24 });
  g.translate(0, 0, -(d - 2 * pah) / 2);
  return g;
}

export const renk = (x) => new THREE.Color(x);
let govdeSekli = null; // the same in every world; it takes a phone 50 ms to work out
/** Phone in landscape, metres, front face towards +z. `ekranMal`: the material of its screen, whose picture is stretched over the whole display; `ortak`: the studio it stands in. */
export function telefon(ekranMal, ortak) {
  const g = new THREE.Group();
  const govde = new THREE.Mesh(govdeSekli ??= blok(0.1585, 0.075, 0.008, 0.0125, 0.0018), yuzey('metal', { ...ortak, uRenk: renk('#4b4c50'), uPM: new THREE.Vector2(0.32, 1) }));
  const cam = new THREE.Mesh(new THREE.ShapeGeometry(yuvarlak(0.1562, 0.0727, 0.0115), 24), yuzey('metal', { ...ortak, uRenk: renk('#050506'), uPM: new THREE.Vector2(0.12, 0) }));
  cam.position.z = 0.00403;
  const w = 0.1536, h = w * 1458 / 3164, e = new THREE.ShapeGeometry(yuvarlak(w, h, 0.0098), 24), p = e.attributes.position, uv = e.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  const ekran = new THREE.Mesh(e, ekranMal);
  ekran.position.z = 0.0041;
  g.add(govde, cam, ekran);
  g.userData = { govde, cam, ekran };
  return g;
}

/** The one renderer of the site. Nothing clears by itself: a frame is put together from several passes. */
export function motor() {
  const r = new THREE.WebGLRenderer({ canvas: document.getElementById('tuval'), antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(oran()); r.setSize(...tuvalBoyu(), false); // now: once the card has shaders to build, a phone would wait 340 ms for it
  r.autoClear = false; r.setClearColor(0, 0); // the first clear is opaque black unless told otherwise
  r.debug.checkShaderErrors = false; // asking for the log waits for the whole driver; a broken shader still shows up in the console
  return cizici = r;
}

/** Render layers: the room, the object that changes hands between worlds, and what is drawn over that object. */
export const ORTAM = 0, KAHRAMAN = 1, USTLUK = 2;
export const katman = (o, no) => { o.traverse((c) => c.layers.set(no)); return o; };

let serit = null; // black studio with one long soft strip (at +z) and a thin one beside it
const m4 = new THREE.Matrix4();
/** Turns a studio around its object by `q`; `don`: the matrix its materials share. */
export const cevir = (don, q) => don.setFromMatrix4(m4.makeRotationFromQuaternion(q)).transpose();

/** Second set of materials for the object, which only add the reflection of the strip to what is already drawn. */
function pariltiKur(d) {
  serit ??= studyo([[1.2, 9, 0, 0, 5, '#fff1e0', 0.25], [0.7, 9, 0, 0, 4.98, '#fff1e0', 0.8], [0.36, 9, 0, 0, 4.96, '#fff4e8', 2.2], [0.12, 9, 0, 0, 4.94, '#fff8f0', 6], [0.16, 9, -3, 0, 4, '#eaf0ff', 2]]);
  const cam = d.kahraman.nesne.userData.cam?.material, don = new THREE.Matrix3(), ayar = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  d.parilti = []; d.parilti.don = don;
  d.kahraman.nesne.traverse((o) => {
    if (!o.isMesh) return;
    const m = o.material.name === 'metal' ? o.material : cam, { x: puruz, y: metal } = m.uniforms.uPM.value; // a lit screen mirrors like the glass around it
    d.parilti.push([o, o.material, esi(m, { uCevre: serit, uDon: don, uCevreGuc: metal ? 1 : 0.45, ...(metal && { uPM: new THREE.Vector2(puruz * 0.62, metal) }) }, ayar)]); // a clear band on the metal, only a thin streak on the glass
  });
}

/** Puts the strip materials on, with the strip turned by `q`, or takes them off again (`null`). */
export function parla(d, q) {
  if (q) cevir(d.parilti.don, q); for (const [o, asil, m] of d.parilti) o.material = q ? m : asil;
}

/**
 * Builds a world from its file in `dunya/`. The file exports `turler` (the shaders it uses, by name), `poz` (exposure), `bicim` (size of its
 * object and `bakis`, the direction it is seen from at rest), for the move also `fon` (page colours), `fonAci` (angle and middle stop
 * when they are a linear gradient), `yon` (where its light comes in: right, up), `karanlik` (its light can go out; only then layers
 * matter), and `kur(r, main)`, which returns { sahne, kamera, kadraj, kahraman, yaklas, don, atik }. `once`: it is the world on screen.
 */
export async function dunyaKur(r, dosya, main, once) {
  const { poz = 1, bicim, fon, fonAci, yon, karanlik = false } = dosya;
  onde = once; const is = dosya.kur(r, main); onde = false; // it asks for its files at once
  const d = await is; if (d.kahraman && karanlik) pariltiKur(d);
  return Object.assign(d, { poz, bicim, fon, fonAci, yon, karanlik });
}

export function dunyaSil(d) {
  const mallar = new Set(d.parilti?.map(([, , m]) => m)); d.sahne.traverse((o) => { o.geometry?.dispose(); if (o.isInstancedMesh) o.dispose(); for (const m of [o.material ?? []].flat()) mallar.add(m); });
  for (const m of mallar) { for (const [ad, { value: t }] of Object.entries(m.uniforms)) if (t?.isTexture && ad !== 'dfgLUT' && !t.isCubeTexture) t.dispose(); m.dispose(); } // studios stay
  for (const x of d.atik ?? []) x.dispose();
}

let olcu = '', gorunen = 0;
/** Upright, an object hangs by the small viewport (the height of .on), not by the taller canvas: with the address bar shown it
 * would slide down onto the text. Turns `dar`, the downward shift as a fraction of the visible height, into one of the canvas. */
export function darKayma(dar, w, h) {
  if (olcu !== w + 'x' + h) {
    gorunen = document.querySelector('.on')?.clientHeight;
    if (gorunen) olcu = w + 'x' + h; // read once per size
  }
  return (0.5 + dar) * (gorunen || h) / h - 0.5;
}

/** Perspective framing: keeps the same width in view on narrow windows, then shifts the picture (fractions of the window). */
export function perspektif(kamera, aci, sx = 0, sy = 0, enaz = 1.6) {
  return (w, h) => {
    const o = w / h, t = Math.tan(aci * Math.PI / 360);
    kamera.aspect = o; kamera.fov = 2 * Math.atan(o < enaz ? t * enaz / o : t) * 180 / Math.PI;
    kamera.setViewOffset(w, h, -sx * w, -sy * h, w, h);
  };
}
