// Shared by every world: canvas, quality, loaders, studio light, phone body.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/** A phone or tablet: the picture is drawn coarser while it moves, and heavy work waits its turn. */
export const DOKUNMATIK = matchMedia('(pointer: coarse)').matches;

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
/**
 * At rest, before the first move: how long the card of a touch device takes for `ciz`, the most expensive moment of a move in
 * full resolution. A weak phone would otherwise only learn from its first moves, and those would stutter.
 */
export async function tart(ciz, serbest) {
  if (!DOKUNMATIK || tartildi) return; tartildi = true;
  const g = cizici.getContext(); let enAz = Infinity;
  for (let i = 0; i < 6; i++) { // a card at rest runs slowly: the shortest counts
    await new Promise(requestAnimationFrame); if (!serbest()) { tartildi = false; return; }
    const bas = performance.now(); ciz(); const isaret = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
    while (g.getSyncParameter(isaret, g.SYNC_STATUS) !== g.SIGNALED && performance.now() - bas < 400) await new Promise((ok) => setTimeout(ok, 1));
    g.deleteSync(isaret); enAz = Math.min(enAz, performance.now() - bas);
  }
  sanilan = 0; kademeye(enAz > 18 ? 3 : enAz > 12 ? 2 : 0); try { localStorage.setItem('kademe', kademe); } catch { /* the next visit starts in the middle */ } // 24 ms on a Redmi Note 8 Pro, which cannot hold 60 frames a second above 1.25x
}
/** A moment after the picture has come to rest (`serbest` still true) it is drawn once more in full resolution. */
export function netlestir(serbest, ciz) {
  clearTimeout(bekleyen); bekleyen = setTimeout(() => { if (oranSimdi !== TAM_ORAN && serbest()) { oranSimdi = TAM_ORAN; ciz(); } }, 120);
}

/** A phone whose frames have come late in spite of a coarser picture. */
export const zayif = () => DOKUNMATIK && basamak() > 1;
let isinan = false;
/** While a warm-up draws at rest, everything is drawn as in the coming move. */
export const isindir = (f) => { isinan = f; };
/** A touch device draws a picture that moves: a world then leaves out what is only seen at rest (its `hafif(k)`). */
export const hafif = () => DOKUNMATIK && (isinan || oranSimdi !== TAM_ORAN);

let perde = false;
/** The site is still behind its loading screen: nothing on it needs the main thread, so work may take most of every frame. */
export const perdede = (f) => { perde = f; };

let mesgul = () => false, donuyor = () => false;
/** While `f` is true, the loading of worlds waits: a page move is playing, or a film is moving on a touch device. `g`: a move waits for its world. */
export const nefesteBekle = (f, g) => { mesgul = () => f() || (DOKUNMATIK && yolda && g()); donuyor = g; }; // on a phone not even such a move is disturbed on its way to the pose in which it waits
/** Lets a frame through between two pieces of heavy work: a transition may be playing while a world is built. */
export const nefes = () => new Promise((ok) => { let n = 0; const f = () => requestAnimationFrame(() => (mesgul() && n++ < 300 ? f() : setTimeout(ok))); f(); });

let cizici = null, acici = null, sayac = 0; const beklenen = new Map(), seritler = []; // the renderer; the worker; its open jobs; strips on their way to the card

/** Hands strips to the graphics card, a few milliseconds per frame. */
let bekledi = 0; // frames the strips have waited; the same limit as in `nefes`
function bosalt() {
  if (!mesgul()) bekledi = 0; else if (bekledi++ < 300) { requestAnimationFrame(bosalt); return; }
  const son = performance.now() + (perde ? 16 : 4);
  do seritler.shift()(); while (seritler.length && performance.now() < son && (!DOKUNMATIK || sabitMi())); // the card of a phone needs as long again for what it is handed
  if (seritler.length) requestAnimationFrame(bosalt);
}

/**
 * A picture as a texture that already lies on the graphics card; `ayar`: its properties, `ters`: flipped. It is opened in a
 * worker and arrives in strips (`acici.js`): a transition may be playing meanwhile. With `hazir`, a texture that has its
 * picture already (from a model) goes to the card the same way; `yol` then only names it. `enCok`: no wider than this.
 */
export function doku(yol, ters, ayar, hazir, enCok = 0) {
  if (!acici) {
    acici = new Worker('/assets/js/acici.js');
    acici.onmessage = ({ data }) => beklenen.get(data.no)?.(data);
    acici.onerror = () => { for (const f of [...beklenen.values()]) f({ hata: 'acici.js' }); acici = null; };
  }
  return new Promise((tamam, olmadi) => {
    const no = sayac++; let t;
    beklenen.set(no, ({ w, h, y, parca, son, hata }) => {
      if (hata || son) beklenen.delete(no);
      if (hata) { olmadi(new Error(`${yol}: ${hata}`)); return; }
      seritler.push(w ? () => {
        t = hazir ?? Object.assign(new THREE.Texture({ width: w, height: h }), { flipY: false, ...ayar, needsUpdate: true });
        t.source.dataReady = false; cizici.initTexture(t); // only takes the space
      } : () => {
        t.generateMipmaps = son; cizici.copyTextureToTexture(new THREE.Texture(parca), t, null, new THREE.Vector2(0, y)); parca.close();
        if (son) { t.source.dataReady = true; tamam(t); }
      });
      if (seritler.length === 1) requestAnimationFrame(bosalt);
    });
    const resim = hazir?.image; if (resim) hazir.image = { width: resim.width, height: resim.height };
    acici.postMessage({ no, yol, ters, resim, enCok, serit: DOKUNMATIK ? 4e5 : 0 }, resim ? [resim] : []); // handed over: a copy of a large picture takes 50 ms
  });
}

/** Sends the textures of a scene to the graphics card, a few milliseconds per frame: a transition may be playing meanwhile. */
export async function dokulariYukle(r, sahne) {
  const hepsi = new Set(); let son = performance.now() + 4;
  sahne.traverse((o) => { for (const m of [o.material ?? []].flat()) for (const v of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map((u) => u.value)]) if (v?.isTexture && !v.isRenderTargetTexture) hepsi.add(v); });
  for (const t of hepsi) {
    if (mesgul() || performance.now() > son) { await nefes(); son = performance.now() + 4; }
    // a large picture of a model would stop the picture for several frames if it went up in one piece
    if (t.image instanceof ImageBitmap && t.image.width * t.image.height > (DOKUNMATIK ? 6e5 : 4e6) && !r.properties.get(t).__webglTexture) await doku(t.name, false, null, t);
    else r.initTexture(t);
  }
}

/**
 * Builds the shaders of `sahne` as `kamera` draws it into `hedef`, without blocking. A card that cannot compile in the
 * background (most Android phones) stops the picture for every shader asked for: there they are built a few milliseconds per frame.
 */
export async function golgele(r, sahne, kamera, hedef) {
  const onceki = r.getRenderTarget();
  if (r.extensions.has('KHR_parallel_shader_compile')) { r.setRenderTarget(hedef); const is = r.compileAsync(sahne, kamera); r.setRenderTarget(onceki); await is; return; }
  const hepsi = []; sahne.traverse((o) => { if (o.material) hepsi.push(o); });
  for (const o of hepsi) {
    await agir(); const n = r.info.programs.length;
    r.setRenderTarget(hedef); r.compile({ traverse: (f) => f(o), traverseVisible() {} }, kamera, sahne); r.setRenderTarget(onceki);
    await tekTek(r, n);
  }
}

let dilim = 0; // the end of the time that shaders may take of this frame, shared by everything that builds them
/** Lets a frame through once the work of this one has taken a few milliseconds; more on a phone when nothing on the screen moves. */
export const soluk = async () => { if (performance.now() > dilim) { await nefes(); dilim = performance.now() + (perde ? 30 : !DOKUNMATIK ? 4 : donuyor() ? (sabit ? 30 : 4) : mesgul() ? 4 : 12); } };

// ---- work that cannot be cut into pieces. A phone builds shaders in the foreground, one can stop the picture for 400 ms. A move
// that waits for its world turns around the object meanwhile: before such work the turning comes to rest, and goes on after it.
let agirSonu = 0, donus = 1, sabit = false, yolda = false, dolu = false; // `dolu`: a studio keeps the card busy
/** Called in every frame of a waiting move: how much further it turns. `vardi`: it has arrived at the pose in which it waits. */
export function bekleyis(dt, vardi) {
  const son = performance.now() < agirSonu ? 0 : 1; donus += (son - donus) * (1 - Math.exp(-dt / 0.1)); if (!son && donus < 0.03) donus = 0;
  sabit = vardi && donus === 0; yolda = !vardi; return dt * 0.35 * donus;
}
/** The waiting picture stands still: there is nothing to draw. */
export const sabitMi = () => sabit && donuyor();
/** Lets the card finish what it was given: asked for a result before that, the browser would stand still and wait for it. */
async function bitsin() {
  const g = cizici.getContext(), s = g.fenceSync(g.SYNC_GPU_COMMANDS_COMPLETE, 0); g.flush();
  for (let n = 0; n < 400; n++) { await new Promise((ok) => setTimeout(ok, 4)); if (g.getSyncParameter(s, g.SYNC_STATUS) === g.SIGNALED) break; }
  g.deleteSync(s);
}
/** Before a piece of work that may take long. */
export async function agir() {
  if (!DOKUNMATIK || cizici.extensions.has('KHR_parallel_shader_compile')) return;
  if (dolu) { dolu = false; await bitsin(); }
  for (let n = 0; donuyor() && n < 150; n++) { agirSonu = performance.now() + 250; if (sabit) return; await new Promise(requestAnimationFrame); }
  if (!donuyor()) { sabit = false; if (mesgul()) await nefes(); }
}

/**
 * After a compile: where it runs in the foreground, waits for the shaders that are new since there were `n`, a few milliseconds
 * per frame. There they also outlive their world: coming back to it must not build them again.
 */
export async function tekTek(r, n) {
  if (r.extensions.has('KHR_parallel_shader_compile')) return;
  const yeni = r.info.programs.slice(n); if (yeni.length) await bitsin();
  for (const p of yeni) { p.usedTimes++; p.getUniforms(); await soluk(); }
}

if (DOKUNMATIK) MeshoptDecoder.useWorkers(1); // on the page itself the house takes several frames of a phone
export const model = async (ad) => (await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('/assets/3d/' + ad)).scene;

/** Baked light map: second UV set, not flipped. */
export const isikHaritasi = (ad) => doku('/assets/3d/' + ad, false, { channel: 1, colorSpace: THREE.SRGBColorSpace, anisotropy: 8 });

// The pictures of a phone screen are 3164 pixels wide. On a small display none of them is ever seen in more than half of that.
const KUCUK = DOKUNMATIK && Math.min(screen.width, screen.height) * devicePixelRatio < 1500;
export const resim = (yol) => doku(yol, true, { colorSpace: THREE.SRGBColorSpace, anisotropy: 16 }, null, KUCUK ? 1582 : 0);

let suzgec = null, kalip = null; // shared, never disposed: their shaders would be built again for every world, which blocks

/**
 * The filter of three.js reads a studio 256 times for every pixel, which keeps the card of a weak phone busy for 200 ms each. On touch
 * devices a quarter of that, each reading over four times the area (one mip further up): the panels are large and soft anyway.
 */
function suzgecKur(r) {
  const g = new THREE.PMREMGenerator(r); let m = null;
  if (DOKUNMATIK) Object.defineProperty(g, '_ggxMaterial', { get: () => m, set(x) { m = x; if (x) x.fragmentShader = x.fragmentShader.replace(/GGX_SAMPLES \d+u/, 'GGX_SAMPLES 64u').replace('+ lodBias', '+ lodBias + 1.0'); } });
  return g;
}

/** Environment made of glowing panels: [width, height, x, y, z, colour, strength]. Panels face the origin. */
export function studyo(r, paneller, zemin = '#000000') {
  const s = new THREE.Scene(); s.background = new THREE.Color(zemin);
  for (const [w, h, x, y, z, renk, guc] of paneller) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(renk).multiplyScalar(guc), side: THREE.DoubleSide }));
    p.position.set(x, y, z); p.lookAt(0, 0, 0); s.add(p);
  }
  dolu = true; suzgec ??= suzgecKur(r); kalip ??= s.children[0].material;
  const hedef = suzgec.fromScene(s, 0, 0.1, 100, { size: 512 }), t = hedef.texture;
  t.userData.hedef = hedef; // only disposing the target frees it, and this kind of texture does not know its target
  suzgec._sourceTarget.dispose(); // over 16 MB; it comes back by itself when it is needed again
  s.traverse((o) => { o.geometry?.dispose(); if (o.material !== kalip) o.material?.dispose(); });
  return t;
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

let govdeSekli = null; // the same in every world; it takes a phone 50 ms to work out
/** Phone in landscape, metres, front face towards +z. The screen texture is stretched over the whole display. */
export function telefon(ekranDokusu, cevre) {
  const g = new THREE.Group();
  const govde = new THREE.Mesh(govdeSekli ??= blok(0.1585, 0.075, 0.008, 0.0125, 0.0018), new THREE.MeshStandardMaterial({ color: '#4b4c50', metalness: 1, roughness: 0.32, envMap: cevre }));
  const cam = new THREE.Mesh(new THREE.ShapeGeometry(yuvarlak(0.1562, 0.0727, 0.0115), 24), new THREE.MeshStandardMaterial({ color: '#050506', roughness: 0.12, envMap: cevre }));
  cam.position.z = 0.00403;
  const w = 0.1536, h = w * 1458 / 3164, e = new THREE.ShapeGeometry(yuvarlak(w, h, 0.0098), 24), p = e.attributes.position, uv = e.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  const ekran = new THREE.Mesh(e, new THREE.MeshBasicMaterial({ map: ekranDokusu, toneMapped: false }));
  ekran.position.z = 0.0041;
  g.add(govde, cam, ekran);
  g.userData = { govde, cam, ekran };
  return g;
}

/** The one renderer of the site. Nothing clears by itself: a frame is put together from several passes. */
export function motor() {
  const r = new THREE.WebGLRenderer({ canvas: document.getElementById('tuval'), antialias: true, alpha: true, powerPreference: 'high-performance' });
  r.setPixelRatio(oran());
  r.autoClear = false; r.setClearColor(0, 0); r.localClippingEnabled = true; // the first clear is opaque black unless told otherwise
  r.debug.checkShaderErrors = false; // asking for the log waits for the whole driver; a broken shader still shows up in the console
  r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
  return cizici = r;
}

/** Render layers: the room, the object that changes hands between worlds, and what is drawn over that object. */
export const ORTAM = 0, KAHRAMAN = 1, USTLUK = 2;
export const katman = (o, no) => { o.traverse((c) => c.layers.set(no)); return o; };

let serit = null; // black studio with one long soft strip (at +z) and a thin one beside it; shared, never disposed

/** Second set of materials for the object, which only add the reflection of the strip to what is already drawn. */
function pariltiKur(r, d) {
  serit ??= studyo(r, [[1.2, 9, 0, 0, 5, '#fff1e0', 0.25], [0.7, 9, 0, 0, 4.98, '#fff1e0', 0.8], [0.36, 9, 0, 0, 4.96, '#fff4e8', 2.2], [0.12, 9, 0, 0, 4.94, '#fff8f0', 6], [0.16, 9, -3, 0, 4, '#eaf0ff', 2]]);
  const cam = d.kahraman.nesne.userData.cam?.material, ek = { envMap: serit, envMapIntensity: 1, lightMap: null, transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor };
  d.parilti = [];
  d.kahraman.nesne.traverse((o) => {
    if (!o.isMesh) return;
    const m = (o.material.isMeshStandardMaterial ? o.material : cam).clone(); m.setValues(ek); // a lit screen mirrors like the glass around it
    if (m.metalness) m.roughness *= 0.62; else m.envMapIntensity = 0.45; // a clear band on the metal, only a thin streak on the glass
    d.parilti.push([o, o.material, m]);
  });
}

/** Puts the strip materials on, with the strip turned by `q`, or takes them off again (`null`). */
export function parla(d, q) {
  for (const [o, asil, m] of d.parilti) { o.material = q ? m : asil; if (q) m.envMapRotation.setFromQuaternion(q); }
}

/**
 * Builds a world from its file in `dunya/`. The file exports `ton`, `poz`, `bicim` (size of its object and `bakis`, the
 * direction it is seen from at rest), for the move also `fon` (page colours), `fonAci` (angle and middle stop when they are a
 * linear gradient), `yon` (where its light comes in: right, up), `karanlik` (its light can go out; only then layers matter),
 * and `kur(r, main)`, which returns { sahne, kamera, kadraj, kahraman, yaklas, atik }.
 */
export async function dunyaKur(r, dosya, main) {
  const { ton = THREE.AgXToneMapping, poz = 1, bicim, fon, fonAci, yon, karanlik = false } = dosya;
  r.toneMapping = ton; r.toneMappingExposure = poz;
  const d = await dosya.kur(r, main);
  if (d.kahraman && karanlik) pariltiKur(r, d);
  return Object.assign(d, { ton, poz, bicim, fon, fonAci, yon, karanlik });
}

export function dunyaSil(d) {
  const at = (t) => (t?.userData?.hedef ?? t)?.dispose();
  const doku = (o) => { for (const v of Object.values(o)) if (v?.isTexture) at(v); };
  d.sahne.traverse((o) => {
    o.geometry?.dispose(); o.customDepthMaterial?.dispose(); if (o.isInstancedMesh || o.isLight) o.dispose();
    for (const m of [o.material].flat()) if (m) { doku(m); if (m.uniforms) doku(Object.values(m.uniforms).map((u) => u.value)); m.dispose(); }
  });
  at(d.sahne.environment); (d.atik ?? []).forEach(at); d.parilti?.forEach(([, , m]) => m.dispose());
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
