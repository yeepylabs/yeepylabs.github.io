// Links, history and loading. Every page works on its own; with this file the change from one to the next is one continuous move.
import * as THREE from 'three';
import { agir, agirDunya, bekleyis, DOKUNMATIK, dokulariYukle, dunyaKur, dunyaSil, GECISTE, hizla, isindir, motor, nefes, nefesteBekle, netlestir, olcKare, parla, perdede, sabitMi, soluk, tart, tekTek, zayif } from './cekirdek.js';
import { ara, BEKLE, ciz, dur, isikGecir, maskeDerle, temizle, yazi, yaziDur, yaziHazirla, yaziKal } from './gecis.js';
import { cevir, degistir, dil, dondur, hazirla, isit, yalin } from './dil.js';
import * as film from './film.js';
import * as harita from './harita.js';

const HIZ = 0.62, YAVAS = 0.4;                // share of the line per second, and the last part of it, where the move settles
const sade = matchMedia('(prefers-reduced-motion: reduce)');
const yolu = (u) => new URL(u, location.href).pathname.replace(/index\.html$/, '');

const kok = document.documentElement; kok.dataset.acilis = 'yukleniyor';
/** Kept for this tab. */
const sakla = (ad, x) => { try { const y = sessionStorage.getItem(ad); if (x !== undefined) sessionStorage.setItem(ad, x); return y; } catch { return null; } };
/** The time the card was last taken away; `sade`: it happened twice within a minute, the plain page comes next. */
const kayip = (x) => sakla('kayip', x);
// `yuk`: worlds are being loaded. Still there at the start: the last visit did not end by itself, the phone had no room for all of them
if (DOKUNMATIK) { if (sakla('yuk') === '1') kayip(Date.now()); addEventListener('pagehide', () => sakla('yuk', '')); }
let r; try { if (kayip() === 'sade') { kayip(''); throw new Error('3D was lost twice'); } r = motor(); } catch (e) { yalin(); throw e; }
/** The whole site is loaded behind the opening screen and stays in memory. Not where that went wrong before: there only what lies near. */
const tumu = !kayip();
// Safari takes the card away from a page in the background, and everything on it is gone: the page is opened anew at the same stop, once it is seen
// A page that is left gives its memory back at once: Safari keeps it for long, and the whole site twice (after a reload) is too much for it
let birakildi = false;
addEventListener('pagehide', (e) => { if (e.persisted && !DOKUNMATIK) return; birakildi = true; for (const s of sayfalar.values()) if (s.dunya) dunyaSil(s.dunya); r.forceContextLoss(); });
addEventListener('pageshow', (e) => { if (e.persisted && birakildi) location.reload(); });
r.domElement.addEventListener('webglcontextlost', () => {
  if (birakildi) return;
  const n = Date.now(), son = Number(kayip()); kayip(son && n - son < 60000 ? 'sade' : n);
  const ac = () => { const id = !gecis && !simdi?.yollar && simdi?.haller?.[simdi.hal]?.id; if (id) history.replaceState(history.state, '', '#' + id); location.reload(); };
  if (document.hidden) document.addEventListener('visibilitychange', ac, { once: true }); else ac();
});
// path -> { yol, bicim, main, baslik, renk, dunya, hazir } and, for a page with a film, haller (the elements of its states), hal
// (the state on screen) and on the home page yollar (the product whose world a state shows, in order)
const sayfalar = new Map();
let simdi, gecis = null, kuyruk = null, onceki = null, varis = null; // `varis`: a stop asked for on a page not yet on screen

// ---- loading
async function belgeAl(yol) {
  const c = await fetch(yol); if (!c.ok) throw new Error(yol + ' ' + c.status);
  return new DOMParser().parseFromString(await c.text(), 'text/html');
}

function stil(belge) {
  return Promise.all([...belge.querySelectorAll('link[rel=stylesheet]')].map((l) => {
    const yol = l.getAttribute('href'); if (document.querySelector(`link[rel=stylesheet][href="${yol}"]`)) return null;
    const y = document.createElement('link'); y.rel = 'stylesheet'; y.href = yol;
    return new Promise((tamam, hata) => { y.onload = tamam; y.onerror = hata; document.head.append(y); });
  }));
}

/** Starts loading a page once; `hazir` resolves when its world can be drawn, `tanim` as soon as its file is known. */
function sayfa(yol, belge) {
  if (sayfalar.has(yol)) return sayfalar.get(yol);
  const s = { yol }; sayfalar.set(yol, s);
  const oku = (async () => {
    const b = belge ?? await belgeAl(yol), main = b.querySelector('main[data-dunya]');
    const ad = b.querySelector('title'); s.baslik = { tr: ad.dataset.tr ?? ad.textContent, en: ad.dataset.en }; s.renk = b.querySelector('meta[name=theme-color]').content;
    const dosya = await import(`./dunya/${main.dataset.dunya}.js`);
    const urunler = [...main.querySelectorAll('.urunler a')].map((a) => a.getAttribute('href'));
    if (urunler.length) s.yollar = [null, ...urunler, urunler.at(-1)];
    s.bicim = dosya.bicim; s.yon = dosya.yon;
    return { b, main, dosya };
  })();
  s.tanim = oku.then(() => s);
  s.hazir = oku.then(async ({ b, main, dosya }) => {
    if (gecis) { await nefes(); await agir(); } // a new style sheet makes the browser work out the whole page again: 80 ms on a phone
    if (!belge) await stil(b);
    const m = belge ? main : document.importNode(main, true);
    await Promise.all([...document.fonts].map((f) => f.load().catch(() => {}))); // `ready` does not wait for a page that is not shown yet
    if (gecis) await agir();
    const d = await dunyaKur(r, dosya, m);
    if (!belge) { await derle(d); await ilkCizim(d, dosya.bicim); }
    const yeni = s.yollar ? film.vitrin(m) : [];
    for (const x of belge ? yeni : [m]) hazirla(x); // as late as possible: the language may have changed while the world was loading
    s.haller = [...m.querySelectorAll('.hal')]; s.dunya = d; s.main = m; d.dil?.(dil, true); sec(s, 0);
    return s;
  });
  s.hazir.catch(() => sayfalar.delete(yol));
  return s;
}

// ---- states of a film
/** What a page shows in state `k`: on the home page every state has its own layers and the world of a product. */
function kat(s, k = s.hal ?? 0) {
  if (!s.yollar) return s;
  const d = k ? sayfalar.get(s.yollar[k]) : s;
  return { bicim: d?.bicim, yon: d?.yon, renk: d?.renk, dunya: d?.dunya, main: d?.dunya && s.haller?.[k] };
}

/** Shows only these states; while two of them are changing, neither can be used. */
function goster(s, ...acik) { s.haller.forEach((el, i) => { const a = acik.includes(i); if (el.classList.contains('acik') !== a) { temizle(el); el.classList.toggle('acik', a); } el.inert = !a || acik.length > 1; }); }

/**
 * The states of a product's film in which it can be entered and left: those of the world, and always the last one, where a
 * scroll goes on to the next product.
 */
const uclar = (s) => [...(s.dunya.uclar ?? [0]), s.haller.length - 1];

/** Puts a page into state `k`, before it is seen, or into the nearest one in which it can be entered. */
function sec(s, k) {
  const son = s.haller.length - 1; if (son < 0) return;
  s.hal = s.yollar ? Math.min(k, son) : uclar(s).reduce((x, y) => (Math.abs(y - k) < Math.abs(x - k) ? y : x));
  goster(s, s.hal); if (!s.yollar) { s.dunya.film?.(s.hal, s.hal, 0, r); s.dunya.duran = null; durakta(s, s.hal); }
}

/** The line of stops on a product page: the mark, and which stop is the present one. */
const isareti = (s) => s.main.querySelector('.duraklar i');
function durakta(s, k) {
  const i = isareti(s); if (!i) return;
  i.style.translate = `${k * 100}%`; s.main.querySelectorAll('.duraklar a').forEach((a, n) => { if (n === k) a.ariaCurrent = 'step'; else a.ariaCurrent = null; });
}
/** The state a link like `#bilgi` means, or -1. */
const durakNo = (s, hash) => (hash && !s.yollar ? s.haller.findIndex((h) => '#' + h.id === hash) : -1);

/** A film asks in every frame for the worlds it needs: a download that failed is tried again only after a while. */
const istendi = new Map();
function iste(yol) { const n = performance.now(); if (yol && !sayfalar.has(yol) && n - (istendi.get(yol) ?? -1e4) > 3000) { istendi.set(yol, n); sayfa(yol); } }

function filmi(s) {
  const ev = !!s.yollar, son = s.haller.length - 1;
  const kullan = (a, b, t) => { s.haller[a].inert = t > 0.04; s.haller[b].inert = t < 0.96; }; // the last, hardly visible part of a change does not keep anyone waiting
  return {
    son, isaret: ev ? null : isareti(s), uclar: ev ? null : uclar(s), hazir: (k) => (ev && k ? sayfa(s.yollar[k]).hazir : Promise.resolve()),
    sinir: (a, b) => { if (!ev) return [0, 1]; iste(s.yollar[a]); iste(s.yollar[b]); const [x, y] = [kat(s, a), kat(s, b)]; return [x.dunya ? 0 : x.bicim ? 1 - BEKLE : 1, y.dunya ? 1 : y.bicim ? BEKLE : 0]; },
    goster(a, b, t, ek) {
      if (a === b) { goster(s, a); yaziDur(s.haller[a]); if (ev) { dur(r, kat(s, a).dunya); return false; } s.dunya.duran = null; } else if (ev) { // the picture of a move starts from this state
        const [x, y] = [kat(s, a), kat(s, b)]; goster(s, ...[x, y].flatMap((n, i) => (n.main ? [[a, b][i]] : [])));
        kullan(a, b, t); ciz(r, x, y, t, ek); return false;
      } else { goster(s, a, b); kullan(a, b, t); yazi(s.haller[a], 1 - t / 0.3, -10); yazi(s.haller[b], (t - 0.72) / 0.26, 16); }
      const x = s.dunya.film(a, b, t, r); dur(r, s.dunya, x); return !!x;
    },
    oturdu(k) { s.hal = k; kayit.hal = k; history.replaceState(kayit, ''); renkle(kat(s)); yazilar(); if (!ev) durakta(s, k); topla(); },
    disari: ev ? null : komsu,
  };
}

/** A scroll past an end of a product's film leads on to the next product, or back to the end of the one before. */
function komsu(d) {
  const a = simdi.main.querySelector(d > 0 ? '[rel=next]' : '[rel=prev]');
  if (a) ac(yolu(a.href), d < 0, d < 0 ? 99 : 0); else if (d < 0) ac('/', true, simdi.yol); // the first product: its state on the home page
}

/** A new entry in the history, and the move to it. */
function ac(yol, ters, hal = 0) {
  kayit = { sira: kayit.sira + 1, ters, hal: 0 };
  history.pushState(kayit, '', yol); git(yol, ters, hal);
}

/** The page on screen comes to rest: its film can be scrolled, or its picture is drawn once. */
function yerinde() {
  harita.goster(simdi.yol, simdi.hal ?? 0); yazilar(); agirDunya(simdi.yollar ? null : simdi.dunya);
  if (simdi.haller.length) film.ac(filmi(simdi), simdi.hal); else { dur(r, simdi.dunya); netlestir(durgun, yenile); }
}
const durgun = () => !gecis && !aciliyor && !film.oynuyor();
/** On a phone the lines of the text get their pictures while the page rests: at a touch that takes the card 200 ms. */
let yazilacak = 0;
const yazilar = () => { if (!DOKUNMATIK) return; clearTimeout(yazilacak); yazilacak = setTimeout(() => { if (gecis || film.degisiyor() || film.dokunuluyor()) return; const { main } = kat(simdi); if (main) yaziHazirla(main); }, 300); };
// while a move between two loaded worlds plays, nothing else is loaded; a move that waits for its world is never held up
nefesteBekle(() => aciliyor || !!(gecis?.alt?.main && gecis.ust.main) || (DOKUNMATIK && (film.degisiyor() || film.dokunuluyor())), () => !!(gecis?.alt && !(gecis.alt.main && gecis.ust.main)) || film.bekleniyor());
const yenile = () => { if (perdeCiz) perdeCiz(); else if (simdi.haller.length) film.yenile(); else dur(r, simdi.dunya); };
/** What is on screen, once more in the same frame: the canvas keeps nothing after something else has been drawn on it. */
const ekrani = () => { if (gecis?.alt) ciz(r, gecis.alt, gecis.ust, gecis.t, gecis.ek); else if (film.oynuyor()) film.tekrar(); else yenile(); };
/** One hidden pixel of something, and the picture of the page over it. */
const gizli = (is) => { r.setScissorTest(true); r.setScissor(0, 0, 1, 1); is(); r.setScissorTest(false); ekrani(); };

/** The first drawing of a world hands its shapes to the card: on a phone that stops the picture, so it happens before the world is used. */
async function ilkCizim(d, bicim) {
  if (!DOKUNMATIK) return;
  d.film?.(0, 0, 0, r);
  for (const t of [0.5, 0.7, 0.95]) {
    await agir(); await soluk(); const bu = gecis?.alt ? (gecis.alt.main ? gecis.alt : gecis.ust) : kat(simdi); if (!bu?.dunya || bu.dunya === d) return;
    gizli(() => ciz(r, { bicim: bu.bicim, dunya: bu.dunya }, { bicim, dunya: d }, t, 0, true));
  }
}

const golgeHedefi = new THREE.WebGLRenderTarget(1, 1); // stands for the shadow map: shaders depend on where they draw

/**
 * Shaders are built without blocking, a few per frame, also those for the reflection of the studio strip and for the shadow
 * map, which three.js would only ask for (and wait for) at the first drawing. Then each is used for the first time.
 */
async function derle(d) {
  maskeDerle(r); const isler = [], golge = new Map();
  d.sahne.traverse((o) => {
    if (!o.material) return; const m = o.material; isler.push([o, m, null]);
    if (!o.castShadow) return;
    if (!golge.has(m)) golge.set(m, new THREE.MeshDepthMaterial({ side: [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide][m.side], map: m.map, alphaTest: m.alphaTest, clippingPlanes: m.clippingPlanes, clipShadows: m.clipShadows }));
    o.customDepthMaterial = golge.get(m); isler.push([o, golge.get(m), golgeHedefi]);
  });
  d.parilti?.forEach(([o, , m]) => isler.push([o, m, null]));
  for (const [o, m, hedef] of isler) {
    await agir(); const asil = o.material, n = r.info.programs.length; o.material = m; r.toneMapping = d.ton; r.setRenderTarget(hedef);
    r.compile({ traverse: (f) => f(o), traverseVisible() {} }, d.kamera, d.sahne); // this object without its children
    r.setRenderTarget(null); o.material = asil; await tekTek(r, n); await soluk();
  }
  const hepsi = r.info.programs;
  while (!hepsi.every((p) => p.isReady())) await new Promise((ok) => setTimeout(ok, 10));
  for (let i = 0; i < hepsi.length; i++) { hepsi[i].getUniforms(); await soluk(); }
  await dokulariYukle(r, d.sahne);
}

/** Loads ahead of time and draws one hidden pixel, so that buffers and textures are already on the graphics card. */
async function onden(yol) {
  const s = await sayfa(yol).hazir.catch(() => null);
  const bu = kat(simdi); if (!s?.dunya || s.isindi || gecis || film.oynuyor() || !bu.dunya || bu.dunya === s.dunya) return;
  s.isindi = true;
  await tart(() => { ciz(r, { bicim: bu.bicim, dunya: bu.dunya }, { bicim: s.bicim, dunya: s.dunya }, 0.6, 0, true); ekrani(); }, () => durgun() && !film.dokunuluyor() && s.dunya && sayfalar.get(yol) === s && kat(simdi).dunya === bu.dunya);
  // a few frames of the move itself (without the pages), so the mask and the tool are ready too
  const [a, b] = [bu, s].map(({ bicim, dunya }) => ({ bicim, dunya }));
  const isler = [() => dur(r, s.dunya), ...[0.1, 0.25, 0.5, 0.8, 0.9].map((t) => () => ciz(r, a, b, t, 0, true))];
  // one per frame, each followed by the picture of the page: the canvas keeps nothing from one frame to the next
  for (const is of isler) {
    await nefes(); if (gecis || film.oynuyor() || film.dokunuluyor() || sayfalar.get(yol) !== s || !s.dunya || kat(simdi).dunya !== a.dunya) { s.isindi = false; return; }
    gizli(is);
  }
}

/** The browser needs up to 70 ms for the first gradient of its kind: let it paint two pixels of the page background, at rest (while everything loads it skips them). */
async function boyat(yol) {
  const s = sayfalar.get(yol); if (!s?.main || s.boyandi || gecis) return; s.boyandi = true;
  const arka = s.main.querySelector('.arka'), iz = arka.parentNode.cloneNode(); iz.append(arka.cloneNode()); iz.setAttribute('aria-hidden', 'true');
  iz.style.cssText = 'position: fixed; inset: 0 auto auto 0; width: 2px; height: 2px; min-height: 0; opacity: 0.01; z-index: 3; pointer-events: none';
  document.body.append(iz); await new Promise((ok) => setTimeout(ok, 200)); iz.remove();
}

/**
 * What is still missing is loaded while the page rests, the nearest first. Where not everything has room (`tumu`), at most three
 * worlds stay in memory, not counting the small one of the home page: this one, the one before it, and as many of the
 * neighbours on the line as possible, the next one first. On the home page: this state, then the nearest ones.
 */
function topla() {
  const kalan = new Set(), al = (yol) => { if (yol && yol !== '/' && (tumu || kalan.size < 3)) kalan.add(yol); };
  if (simdi.yollar) { const k = simdi.hal, y = simdi.yollar; for (const i of [k, k + 1, k - 1, k + 2, k + 3]) al(y[i]); } else {
    const bul = (s) => { const a = simdi.main.querySelector(s); return a && yolu(a.href); };
    for (const yol of [simdi.yol, onceki?.yol, onceki?.yollar?.[onceki.hal], bul('[rel=next]'), bul('[rel=prev]')]) al(yol);
  }
  if (tumu) { sayfalar.get('/')?.yollar?.forEach(al); kalan.add('/'); }
  const bu = simdi, hal = simdi.hal, liste = [...kalan].filter((yol) => yol !== simdi.yol);
  if (!tumu) for (const [yol, s] of sayfalar) if (s.dunya && !kalan.has(yol) && yol !== '/') { dunyaSil(s.dunya); sayfalar.delete(yol); }
  (window.requestIdleCallback ?? setTimeout)(async () => {
    // on a phone the building of a world can hold up a tap for 400 ms: whoever only passes through goes on without it
    if (DOKUNMATIK && !bu.yollar && onceki) await new Promise((ok) => setTimeout(ok, 1000));
    for (const yol of liste) { if (gecis || simdi !== bu || simdi.hal !== hal) return; await onden(yol); await boyat(yol); }
    if (tumu || DOKUNMATIK) for (const s of tumu ? [bu, ...liste.map((yol) => sayfalar.get(yol))] : [bu]) { await filmeIsin(s); if (gecis || simdi !== bu) return; }
    if (DOKUNMATIK) sakla('yuk', '');
  });
}

/**
 * What only shows up later in the film of a page is drawn once ahead of time, hidden: three.js hands a shape to the card when it is
 * first seen, and a phone takes 80-160 ms for that. Afterwards the world is back in the state it was in.
 */
async function filmeIsin(s) {
  const d = s?.dunya, bu = simdi; if (!d?.film || d.filmeIsindi) return;
  for (let i = d.isinan ?? 0; i < s.haller.length - 1; i = ++d.isinan) {
    d.isinan = i; if (!perdeCiz) await new Promise((ok) => setTimeout(ok, 150)); await nefes();
    if (aciliyor || s.dunya !== d || sayfalar.get(s.yol) !== s) return;
    if (!perdeCiz && (gecis || dilde || simdi !== bu || (DOKUNMATIK ? film.degisiyor() : film.oynuyor()) || film.dokunuluyor())) return; // goes on from here when the film rests again
    gizli(() => {
      const k = s.hal, say = (a, b, t) => { const ek = d.film(a, b, t, r); d.duran = null; return ek; };
      const disarida = []; d.sahne.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; disarida.push(o); } }); // also what only passes through the picture between these moments
      isindir(true); for (const t of [0.5, 0.9]) dur(r, d, say(i, i + 1, t)); isindir(false);
      for (const o of disarida) o.frustumCulled = true;
      if (k < s.haller.length - 1) say(k, k + 1, 0.05); // the lamp of StandBy+ belongs to the film there: it is set at once, and does not come on again by itself
      const ek = say(k, k, 0); if (i === s.haller.length - 2) dur(r, d, ek); // also as it is at rest
      d.duran = null;
    });
  }
  d.filmeIsindi = true;
}

// ---- moving
/**
 * `ters`: the target is the earlier world, so the line is played from 1 to 0; `hal`: the state of its film in which it is
 * entered, on the home page also the path of the product whose state is meant.
 */
async function git(yol, ters, hal = 0) {
  if (gecis) {
    if (yol === gecis.hedef.yol) { kuyruk = null; return; }
    if (yol === gecis.kaynak.yol) { // turned back halfway: the same line, the other way
      [gecis.hedef, gecis.kaynak] = [gecis.kaynak, gecis.hedef]; gecis.son = 1 - gecis.son; kuyruk = null; baslik(gecis.hedef); return;
    }
    kuyruk = { yol, ters, hal }; return;
  }
  if (yol === simdi.yol) return;
  const kaynak = simdi, g = gecis = { kaynak, son: ters ? 0 : 1, t: ters ? 1 : 0, hiz: 0, ek: 0 };
  const hedef = g.hedef = sayfa(yol);
  try {
    if (!DOKUNMATIK) kaynak.main.inert = true; await film.birak(yol === '/' ? 0 : undefined); if (kaynak.haller.length) kaynak.hal = film.durum();
    await hedef.tanim; baslik(hedef); if (!DOKUNMATIK) harita.goster(yol, 0); // the mark is on its way there
    // the world to arrive in: that of the page, or on the home page that of the state which was left
    const no = !hedef.yollar ? hal : typeof hal === 'string' ? Math.max(0, hedef.yollar.indexOf(hal)) : Math.min(hal, hedef.yollar.length - 1), dunyali = hedef.yollar?.[no] ? sayfa(hedef.yollar[no]) : hedef; await dunyali.tanim;
    const hazir = Promise.all([hedef.hazir, dunyali.hazir]).then(() => { if (gecis === g) sec(hedef, no); });
    if (sade.matches) { await hazir; await karis(hedef); return; }
    const gelen = { bicim: dunyali.bicim }, giden = kat(kaynak); g.tempo = dunyali.dunya && dunyali.dunya === giden.dunya ? 1.4 : 1;
    g.alt = ters ? gelen : giden; g.ust = ters ? giden : gelen; film.kapat();
    hazir.then(() => {
      if (gecis !== g) return;
      Object.assign(gelen, { dunya: dunyali.dunya, main: kat(hedef).main }); if (hedef.yollar) dunyali.dunya.yak?.(); // the home page has no lamp switch
      yanina(hedef, ters); hedef.main.style.visibility = '';
    }).catch(cik);
    let once = performance.now(); agirDunya(GECISTE); hizla();
    const adim = (simdiki) => {
      const dt = Math.min(0.05, (simdiki - once) / 1000); olcKare(simdiki - once); once = simdiki;
      ilerle(g, dt);
      // a phone paints for both of these: not in the first frames nor while two worlds are drawn
      if (DOKUNMATIK && !g.gecti && Math.abs(g.son - g.t) < 0.35) { g.gecti = true; harita.goster(g.hedef.yol, 0); g.kaynak.main.inert = true; }
      if (g.t === g.son && g.kaynak.main) { bitir(g); return; }
      if (!sabitMi()) ciz(r, g.alt, g.ust, g.t, g.ek); // the card is left to the work the move is waiting for
      requestAnimationFrame(adim);
    };
    requestAnimationFrame(adim);
  } catch { cik(); }
}

/** Puts a page beside the one on screen. Same layers, so the later one in the document lies on top: that must be `ust`. */
function yanina(s, ters) {
  s.main.classList.add('gecen'); s.main.inert = true;
  if (s.main.isConnected && !(simdi.main.compareDocumentPosition(s.main) & Node.DOCUMENT_POSITION_FOLLOWING) === ters) return; // it is there since the finger came down
  if (ters) simdi.main.before(s.main); else simdi.main.after(s.main);
}

const cik = () => location.reload(); // the address is already the new one: open it as an ordinary page

function ilerle(g, dt) {
  const yon = g.son ? 1 : -1, tam = (g.alt.main && g.ust.main), acele = kuyruk ? 2 : 1;
  // a prompt start and a long settle, the same in both directions: the speed depends on what is left
  let istek = yon * HIZ * g.tempo * acele * (0.02 + 0.98 * Math.min(1, Math.abs(g.son - g.t) / YAVAS) ** 0.6);
  if (!tam) {
    // the other world is still loading: slow down at the shared pose and keep turning around the object
    const kalan = g.alt.main ? BEKLE - g.t : g.t - (1 - BEKLE), uzak = Math.sign(yon) === (g.alt.main ? 1 : -1);
    if (uzak) { const f = Math.min(1, Math.max(0, kalan) / 0.08); istek *= f; g.ek += (1 - f) * bekleyis(dt, kalan < 2e-3); if (sabitMi()) { g.hiz = 0; return; } }
  }
  g.hiz += (istek - g.hiz) * (1 - Math.exp(-dt / 0.13)); // turning back halfway slows down first, it does not jump
  g.t = Math.min(1, Math.max(0, g.t + g.hiz * dt));
  if (!tam) g.t = g.alt.main ? Math.min(g.t, BEKLE) : Math.max(g.t, 1 - BEKLE);
}

function bitir(g) {
  yerles(g.hedef, g.kaynak); gecis = null;
  yerinde();
  if (!kuyruk && simdi.haller.length) { kayit.hal = simdi.hal; history.replaceState(kayit, ''); } // entered in a state that no scroll has reached
  if (!kuyruk && varis?.yol === simdi.yol) film.sec(Math.max(0, durakNo(simdi, varis.hash)));
  if (!kuyruk) varis = null;
  if (kuyruk) { const k = kuyruk; kuyruk = null; git(k.yol, k.ters, k.hal); } else topla();
}

function yerles(hedef, kaynak) {
  if (!hedef.main.isConnected) document.body.append(hedef.main);
  kaynak.main?.remove();
  yaziKal(hedef.main, hedef.haller); if (kaynak.main) { temizle(kaynak.main); kaynak.haller.forEach(temizle); }
  for (const s of [hedef, kaynak]) if (s.main) { s.main.classList.remove('gecen'); s.main.inert = false; }
  if (!kaynak.yollar && kaynak.dunya) { kaynak.dunya.yak?.(); if (kat(hedef).dunya !== kaynak.dunya) sec(kaynak, 0); } // its world may be seen next on the home page, which shows the opening
  onceki = kaynak; simdi = hedef;
  hedef.main.tabIndex = -1; hedef.main.focus({ preventScroll: true });
}

const renkle = ({ renk }) => { if (renk) document.querySelector('meta[name=theme-color]').content = renk; };
function baslik(s) { document.title = s.baslik[dil]; renkle(kat(s)); }

/** Reduced motion: a short plain fade. */
async function karis(hedef) {
  const b = document.body, sol = (a, z, ms) => b.animate({ opacity: [a, z] }, { duration: ms, fill: 'forwards' });
  await sol(1, 0, 140).finished; film.kapat();
  yerles(hedef, simdi); gecis = null; yerinde();
  const a = sol(0, 1, 200); await a.finished; b.getAnimations().forEach((x) => x.cancel());
  if (kuyruk) { const k = kuyruk; kuyruk = null; git(k.yol, k.ters, k.hal); } else topla();
}

// ---- links and history. Each entry keeps its place in the line and how it was reached, so back and forward replay it.
let kayit = history.state?.sira === undefined ? { sira: 0, ters: false } : history.state;

function icLink(e) {
  const a = e.target.closest?.('a[href]');
  if (!a || a.target || a.origin !== location.origin || a.hasAttribute('download')) return null;
  return { a, yol: yolu(a.href) };
}

function baglan() {
  history.replaceState(kayit, ''); history.scrollRestoration = 'manual';
  addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const l = icLink(e); if (!l) return;
    e.preventDefault();
    if (l.yol === yolu(location.href)) {
      if (!gecis && simdi.haller.length) film.sec(Math.max(0, durakNo(simdi, l.a.hash)));
      return;
    }
    varis = l.a.hash ? { yol: l.yol, hash: l.a.hash } : null;
    ac(l.yol, l.a.rel === 'prev' || l.yol === '/' || l.a.dataset.ters === '1');
  });
  addEventListener('popstate', (e) => {
    if (!e.state) return;
    const geri = e.state.sira < kayit.sira, ters = geri ? !kayit.ters : e.state.ters;
    kayit = e.state; git(yolu(location.href), ters, kayit.hal);
  });
  addEventListener('pointerover', (e) => { const l = e.pointerType === 'mouse' && icLink(e); if (l && !gecis) onden(l.yol); });
}

// A finger comes down: what a phone needs 50 ms each for happens now, and not in the first frame of a move. The canvas changes its
// size (`film.js` brings the full picture back after a touch that led to nothing), and the page the touch may lead to is laid out, unseen.
let aday = null;
const birakAday = () => { if (aday && aday !== simdi && gecis?.hedef !== aday) { aday.main.remove(); aday.main.classList.remove('gecen'); aday.main.style.visibility = ''; } aday = null; };
if (DOKUNMATIK) {
  addEventListener('touchstart', (e) => {
    if (gecis || dilde || !simdi.dunya || !simdi.haller.length || e.touches.length > 1) return;
    const l = icLink(e), k = film.durum(), a = !l && !simdi.yollar && simdi.main.querySelector(k === simdi.haller.length - 1 ? '[rel=next]' : k === 0 ? '[rel=prev]' : 'none');
    const yol = l ? l.yol : a ? yolu(a.href) : k === 0 && !simdi.yollar ? '/' : null, s = yol !== simdi.yol && sayfalar.get(yol);
    if (durgun()) { agirDunya(yol && yol !== simdi.yol ? GECISTE : simdi.yollar ? null : simdi.dunya); hizla(); yenile(); }
    if (!s?.dunya || !s.main) return;
    birakAday(); aday = s; if (!s.main.isConnected) { s.main.style.visibility = 'hidden'; yanina(s, l ? l.a.rel === 'prev' || yol === '/' || l.a.dataset.ters === '1' : k === 0); }
  }, { passive: true });
  for (const ad of ['touchend', 'touchcancel']) addEventListener(ad, () => setTimeout(birakAday, 600), { passive: true });
}

// ---- language
/** The light passes over the object as well, unless a move is playing or the world is not there yet. */
let dilde = false, dilKare = false;
const isik = (p) => {
  dilde = p !== null; if (gecis || film.oynuyor() || !simdi.dunya) return;
  const d = kat(simdi).dunya;
  if (p === null) { yenile(); netlestir(durgun, yenile); return; }
  hizla(); if (zayif() && (dilKare = !dilKare)) return; // the lines alone keep a weak phone busy: they and the object take turns
  if (!isikGecir(r, d, p)) dur(r, d);
  return zayif();
};
addEventListener('click', (e) => {
  const main = e.target.closest?.('.dil')?.closest('.hal, main'); if (!main) return;
  degistir(main, kat(simdi).yon ?? [1, 0], sade.matches, isik); baslik(simdi); harita.dilDegisti();
  // what a world shows in words of its own (the live binding `dil` is the new language now); unseen worlds change at once
  for (const s of sayfalar.values()) s.dunya?.dil?.(dil, s.dunya !== kat(simdi).dunya);
  // everything that is not on screen changes at once
  for (const s of sayfalar.values()) if (s.main) for (const x of s.main.contains(main) ? s.haller.filter((h) => h !== main && !h.classList.contains('acik')) : [s.main]) cevir(x);
});

/** A world at rest has changed something in its picture. A page move or a language change draws every frame anyway. */
addEventListener('ciz', (e) => { if (gecis || dilde || !simdi.dunya || kat(simdi).dunya !== e.detail?.() || film.oynuyor()) return; hizla(); yenile(); netlestir(durgun, yenile); });

// ---- start: the whole site is loaded behind the brand name (`.acilis`, dil.js), then the light goes up
const EN_COK = 10000, ACILIS = 1.7;           // ms after which the site opens with what is there; seconds the opening takes
const perde = document.querySelector('.acilis'), harfler = [...(perde?.querySelectorAll('i') ?? [])];
/** `x`: how much is loaded, 0 … 1. */
const ilerledi = (x) => harfler.forEach((h, i) => { h.style.opacity = 0.16 + 0.84 * Math.min(1, Math.max(0, x * harfler.length - i)); });

/** Everything the site can show, the nearest first and one after the other: worlds share the settings of the one renderer. First every page, then every stop of their films. */
async function hepsiniYukle() {
  const ev = sayfa('/'); await ev.tanim; const urunler = ev.yollar.slice(1, -1), bu = urunler.indexOf(simdi.yol), uzak = (yol) => { const n = urunler.indexOf(yol) - bu; return n > 0 ? n - 0.5 : -n; };
  const liste = ['/', ...urunler.sort((a, b) => uzak(a) - uzak(b))].filter((yol) => yol !== simdi.yol), isler = [() => filmeIsin(simdi), ...liste.flatMap((yol) => [() => sayfa(yol).hazir, () => onden(yol)]), ...liste.map((yol) => () => filmeIsin(sayfalar.get(yol)))], adim = 1 + isler.length; let n = 1; ilerledi(n / adim);
  for (const is of isler) {
    if (!perdeCiz || aciliyor) return; // time is up: `topla` goes on
    await is().catch(() => {}); if (perdeCiz && !aciliyor) ilerledi(++n / adim); // a world that did not come is asked for again when it is needed
  }
}

/** The light goes up: a dark world comes out of the night under the studio strip, a bright one out of the colour of its page. */
async function isigiAc() {
  const s = simdi, d = s.dunya, { main } = kat(s), karanlik = d.karanlik && !s.hal, tuval = r.domElement, sol = (el, k, ms) => el?.animate({ opacity: k }, { duration: ms, easing: 'ease-in-out', fill: 'both' });
  ilerledi(1); await Promise.allSettled(perde.getAnimations({ subtree: true }).map((a) => a.finished)); // the last letters
  aciliyor = true; perdede(false);
  if (sade.matches) { await sol(document.body, [1, 0], 140).finished; perde.remove(); kok.dataset.acik = '1'; perdeCiz(); await sol(document.body, [0, 1], 200).finished; document.body.getAnimations().forEach((x) => x.cancel()); return; }
  s.main.inert = true; if (s.yollar) perde.querySelector('b').remove(); // the real one stands in the same place, behind the canvas
  const solan = [sol(perde, [1, 0], s.yollar ? 300 : 700), sol(document.querySelector('.harita'), [0, 1], 900)], duran = perdeCiz;
  if (!karanlik) solan.push(sol(tuval, [0, 1], 1100)); else { agirDunya(d); hizla(); }
  let t = 0, once = performance.now();
  if (karanlik) perdeCiz = () => dur(r, d, { isik: ara(t, 0.12, 0.8), oda: 1 - ara(t, 0.2, 0.95), serit: ara(t, 0.02, 0.3) * (1 - ara(t, 0.4, 0.75)), aci: (0.75 * t - 0.25) * Math.sign(d.yon[0]) });
  const metin = () => yazi(main, (t - 0.45) / 0.55, 16, (el) => (el.matches('.marka') ? 1 : null));
  metin(); perdeCiz(); kok.dataset.acik = '1';
  while (t < 1) {
    const simdiki = await new Promise(requestAnimationFrame); t = Math.min(1, t + Math.min(0.05, Math.max(0, simdiki - once) / 1000) / ACILIS); once = simdiki;
    metin(); if (karanlik) perdeCiz();
  }
  perdeCiz = duran; yaziDur(main); perde.remove(); solan.forEach((x) => x?.cancel()); s.main.inert = false;
}

/** From the first world to a page that can be used. */
async function basla() {
  const donus = () => location.reload(); addEventListener('popstate', donus); // back while the site loads: the page of that address
  const s = simdi, d = s.dunya, k = Math.max(0, durakNo(s, location.hash));
  s.hal = kayit.hal = k; if (!s.yollar) { goster(s, k); durakta(s, k); } const ek = d.film?.(k, k, 0, r); d.duran = null; perdeCiz = () => dur(r, d, ek);
  await derle(d); perdeCiz();
  const yan = harita.kur().then(() => harita.goster(s.yol, k)).catch(() => {});
  if (tumu) { if (DOKUNMATIK) sakla('yuk', '1'); await Promise.race([hepsiniYukle().catch(() => {}), new Promise((ok) => setTimeout(ok, EN_COK - performance.now()))]); }
  await Promise.race([yan, new Promise((ok) => setTimeout(ok, 1000))]);
  await isigiAc(); perdeCiz = null; aciliyor = false;
  removeEventListener('popstate', donus); yerinde(); baglan(); topla(); isit(kat(s).main, s.yon); // not earlier: while everything loads, its frames are skipped
}

let perdeCiz = null, aciliyor = false; // draws the page while its film is not open yet; the light is going up
perdede(!!perde);
const ilk = simdi = sayfa(yolu(location.href), document);
try { await ilk.hazir; } catch (e) { yalin(); throw e; }
const p = new URLSearchParams(location.search), deneme = p.get('gecis');
if (p.has('film') || deneme !== null) { perdede(false); perde?.remove(); kok.dataset.acik = '1'; }
const tazele = () => (gecis ? gecis.alt && ciz(r, gecis.alt, gecis.ust, gecis.t, gecis.ek) : yenile());
addEventListener('resize', tazele);
if (p.has('film')) { // ?film=1.5 freezes the film halfway between two states; `dene(a, b, t)` shows any change, also a far one
  const f = filmi(simdi), x = Number(p.get('film')), a = Math.min(Math.floor(x), f.son - 1); if (simdi.yollar) kayit = {};
  await derle(simdi.dunya);
  globalThis.dene = async (a, b, t) => { await Promise.all([f.hazir(a), f.hazir(b)]); if (t === 0 || t === 1) f.goster(t ? b : a, t ? b : a, 0, 0); else f.goster(a, b, t, 0); };
  await dene(a, a + 1, x - a); if (!simdi.yollar) durakta(simdi, Math.round(x));
} else if (deneme === 'dil') { // ?gecis=dil&t=0.5 freezes the change of language
  globalThis.dene = (t) => { dur(r, simdi.dunya); dondur(kat(simdi).main, simdi.yon, t); isikGecir(r, simdi.dunya, t); };
  await derle(simdi.dunya); dene(Number(p.get('t')));
} else if (deneme !== null) { // ?gecis=stok&t=0.5 freezes the move from this page to that one, for checking
  const s = await sayfa(deneme === 'ana' ? '/' : `/${deneme}/`).hazir;
  s.main.classList.add('gecen'); simdi.main.after(s.main);
  gecis = { alt: kat(simdi), ust: kat(s), kaynak: simdi, hedef: s, t: Number(p.get('t')), ek: 0 }; tazele();
  globalThis.dene = (t) => { gecis.t = t; tazele(); };
} else try { await basla(); } catch (e) { yalin(); throw e; }
kok.dataset.hazir = '1';
