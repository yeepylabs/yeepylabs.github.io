// Scroll films. The page itself never moves: `body` is pinned and only the scroll position is read. A film has the states
// 0 … `son`; what is shown is a change between two of them, `goster(a, b, t)`, a pure function like `ciz` in gecis.js.
// The picture follows the finger with a small delay and settles in the nearest state, in the direction of the last movement.
// Neither a finger nor the wheel is scrolled by the browser: one swipe or one notch leads to exactly one state further (or
// back), without momentum. Keys still scroll.
import { bekleyis, DOKUNMATIK, hizla, netlestir, olcKare, sabitMi, tuvalBoyu } from './cekirdek.js';

const PAY = 0.05, ESIK = 0.03;                 // part of a step in which a state holds still; movement that is enough to leave it
const SAKIN = 130;                             // ms without scrolling until the film settles by itself
const IZLE = 13, OTUR = 3.8, ACELE = 8;        // how closely it follows, settles, and hurries when the page is left
const PARMAK_IZLE = 30, PARMAK_OTUR = 5.5;     // the same under a finger: quicker
const EN_HIZLI = 2.4;                          // states per second
const YOL = 0.6, BASLA = 30, GERI = 24;        // screen heights for one state; pixels that make a swipe, and that take it back
const ARA = 160, YETER = 24;                   // ms of pause that end a movement of the wheel or on a pad; pixels that make one on a pad
const ARALIK = 10.5;                           // ms at least between two frames of a picture that moves by itself

const kok = document.documentElement, sade = matchMedia('(prefers-reduced-motion: reduce)');
const kis = (x, a, b) => Math.min(b, Math.max(a, x));

let film = null, p = 0, v = 0;                 // position shown and its speed: state number + fraction; inside a far jump 0 … 1
let atla = null;                               // a far jump { a, b, son }: one direct change instead of all those in between
let acele = null;                              // the page is being left: { k, tamam }
let calisiyor = false, once = 0, cizildi = 0, ek = 0, cizilen = '', dokunuyor = false, sonKaydirma = 0, yon = 1, bilinenY = 0, soluyor = false;
let parmak = null, parmakla = false, oynar = false; // the running swipe; the last move came from a finger; the picture is changing
let beklenen = false, sonuncu = null;          // the film waits for a world; what was drawn last
let cark = 0, ped = { zaman: 0 }, yer = 0;     // time of the last notch; the movement on a touch pad; the place last scrolled to
let perdeli = null;                            // the light of the opening still goes up: input counts already (this hears of it), the picture moves after it

const boy = () => tuvalBoyu()[1] * 0.9;   // pixels of scrolling from one state to the next
/** Where the page is scrolled to. Asking the browser makes it work out all styles at once, 6-14 ms on a phone; there it is known. */
const kayan = () => (DOKUNMATIK ? yer * boy() : scrollY);
const kaydir = (k) => { yer = k; scrollTo(0, k * boy()); bilinenY = kayan(); };
/** The picture has (all but) come to rest in state `k`: only from such an end does a scroll lead to the next page. */
const kenarda = (k) => Math.abs(p - k) < 0.15;
const payli = (x) =>{ const i = Math.floor(x); return i + kis((x - i - PAY) / (1 - 2 * PAY), 0, 1); };

/** Critically damped spring: arrives without swinging and keeps its speed when the target changes. */
function yay(hedef, w, dt) {
  const d = p - hedef, c = (v + w * d) * dt, e = Math.exp(-w * dt);
  const yeni = hedef + (d + c) * e; v = (v - w * c) * e;
  const en = EN_HIZLI * dt; p = kis(yeni, p - en, p + en); v = kis(v, -EN_HIZLI, EN_HIZLI);
}

function goster(a, b, t) {
  const x = a + (b - a) * t; if (film.isaret) film.isaret.style.translate = `${(x * 100).toFixed(2)}%`;
  dispatchEvent(new CustomEvent('yer', { detail: x })); // the map at the side follows
  cizilen = `${a} ${b} ${t} ${ek}`; sonuncu = [a, b, t, ek]; return film.goster(a, b, t, ek);
}

/** Where the film should be: the finger's place, or the state it settles in. */
function hedefBul(simdi) {
  if (acele) return [acele.k, true];
  const x = kis(kayan() / boy(), 0, film.son);
  if (parmak?.tuttu) return [x, false];
  if (dokunuyor || simdi - sonKaydirma < SAKIN) return [payli(x), false];
  const e = Math.abs(x - film.k) < 1 ? ESIK : 0.2; // a movement that went a little past the next state (Page Down) means that state
  const k = kis(yon > 0 ? Math.ceil(x - e) : Math.floor(x + e), 0, film.son);
  if (Math.abs(kayan() - k * boy()) > 1) kaydir(k); // nobody sees this: the page is pinned
  return [k, true];
}

/** A frame that fails must not stop the film for good: the next input starts it again. */
function kare(simdi) { try { adim(simdi); } catch (e) { calisiyor = false; throw e; } }

function adim(simdi) {
  if (!film) { calisiyor = false; return; }
  const dt = kis((simdi - once) / 1000, 0, 0.05); if (oynar) olcKare(simdi - once); once = simdi;
  let [h, sakin] = hedefBul(simdi), w = acele ? ACELE : sakin ? (parmakla ? PARMAK_OTUR : OTUR) : parmakla ? PARMAK_IZLE : IZLE, bekliyor = false;
  if (sade.matches) { oynar = false; sadeKare(h, sakin); return; }
  if (!atla && !parmakla && Math.abs(h - p) >= 1.5) {
    const m = Math.round(p); // to the nearest end of the change that is running, then there directly
    if (Math.abs(p - m) > 1e-3) { h = m; w = ACELE; } else if (sakin || h <= 0 || h >= film.son) {
      const k = Math.round(h); atla = { a: Math.min(m, k), b: Math.max(m, k), son: k > m ? 1 : 0 }; p = 1 - atla.son; v = 0;
    } else h = m;
  }
  let a, b;
  if (atla) { ({ a, b } = atla); h = atla.son; w = acele ? ACELE : parmakla ? PARMAK_OTUR : OTUR; } else { a = h >= p ? Math.floor(p + 1e-6) : Math.ceil(p - 1e-6) - 1; a = kis(a, 0, film.son - 1); b = a + 1; }
  // a world that is still loading: wait at the shared pose of the camera, turning a little
  const taban = atla ? 0 : a, [alt, ust] = film.sinir(a, b);
  if (h > taban + ust && ust < 1) { h = taban + ust; bekliyor = true; } else if (h < taban + alt && alt > 0) { h = taban + alt; bekliyor = true; }
  if (bekliyor) { w = ACELE; ek += bekleyis(dt, Math.abs(h - p) < 2e-3); if (sabitMi()) p = h, v = 0; } beklenen = bekliyor;
  yay(h, w, dt);
  if (!atla && p > 0 && p < film.son && !Number.isInteger(p) && Math.floor(p) !== a) { // a state was passed in this frame: the next world may be missing
    const i = Math.floor(p), [en, cok] = film.sinir(i, i + 1), y = kis(p, i + en, i + cok); if (y !== p) { p = y; v = 0; }
  }
  const vardi = Math.abs(h - p) < 5e-4 && Math.abs(v) < 5e-3; if (vardi) { p = h; v = 0; }
  if (atla && vardi && p === atla.son) { p = atla.son ? atla.b : atla.a; atla = null; }
  oynar = !vardi && !bekliyor;

  let canli;
  if (atla) canli = p === 0 ? goster(a, a, 0) : p === 1 ? goster(b, b, 0) : goster(a, b, p); // at an end the other world may still be missing
  else {
    p = kis(p, 0, film.son); const i = Math.floor(p), k = Number.isInteger(p);
    if (k) ek = 0;
    const yeni = k ? `${i} ${i} 0 0` : `${i} ${i + 1} ${p - i} ${ek}`;
    // a picture that only lives on by itself needs no more than 60-90 frames a second, whatever the screen can do
    if (yeni !== cizilen || (film.canli && simdi - cizildi >= ARALIK)) { canli = k ? goster(i, i, 0) : goster(i, i + 1, p - i); cizildi = simdi; } else canli = film.canli;
    if (k && vardi && sakin && p === hedefBul(simdi)[0]) {
      if (acele) { const { tamam } = acele; acele = null; film.k = p; calisiyor = false; tamam(); return; }
      if (film.k !== p) { film.k = p; film.oturdu(p); }
      film.canli = canli; if (!canli) { calisiyor = false; netlestir(durgun, yenile); return; }
    } else film.canli = canli;
  }
  requestAnimationFrame(kare);
}

/** Reduced motion: a short plain fade from one state to the other. */
async function sadeKare(h, sakin) {
  if (!sakin) { requestAnimationFrame(kare); return; }
  if (h !== p && !soluyor) {
    soluyor = true; const bu = film, sol = (x, y, ms) => document.body.animate({ opacity: [x, y] }, { duration: ms, fill: 'forwards' });
    await film.hazir(h).catch(() => {}); await sol(1, 0, 120).finished;
    if (film === bu) { p = h; v = 0; atla = null; goster(p, p, 0); film.k = p; if (!acele) film.oturdu(p); }
    const x = sol(0, 1, 180); await x.finished; document.body.getAnimations().forEach((y) => y.cancel()); soluyor = false;
    if (film === bu) requestAnimationFrame(kare); else calisiyor = false;
    return;
  }
  calisiyor = false;
  if (acele) { const { tamam } = acele; acele = null; tamam(); }
}

function calistir() { if (!film || calisiyor || perdeli) return; calisiyor = true; once = performance.now(); if (!sade.matches) hizla(); requestAnimationFrame(kare); }
const durgun = () => film && !calisiyor;

/**
 * Opens a film at state `k`. `tanim`: `son` (last state), `goster(a, b, t, ek)` (returns true when the picture lives on by
 * itself), `sinir(a, b)` (how far the change may go while a world is loading), `oturdu(k)`, `hazir(k)`, `uclar`, the
 * states in which the page may be left (all when missing), `disari(d)`, a scroll past the start (-1) or the end (1), and
 * `isaret`, the mark in the page's own line of stops: it moves by its own width from one stop to the next.
 */
export function ac(tanim, k = 0) {
  film = tanim; film.k = p = k; v = ek = 0; atla = acele = null; cizilen = ''; yon = 1; sonKaydirma = 0; parmak = null; parmakla = oynar = false;
  olcule(); kaydir(k);
  kok.style.touchAction = 'pinch-zoom'; // a finger is read below, not scrolled
  film.canli = goster(k, k, 0); if (film.canli) calistir(); else netlestir(durgun, yenile);
}

/** Holds the picture of the film still while the light of the opening goes up. `f` is called when somebody scrolls meanwhile; `null`: the light is there, the film goes where it was asked to. */
export function beklet(f) { perdeli = f; if (!f && film && (film.canli || Math.abs(kayan() / boy() - p) > 1e-3)) calistir(); }

/** The page is left: the scroll length goes, the picture stays. */
export function kapat() {
  film = null; parmak = null; oynar = false;
  if (DOKUNMATIK) return; // a change on the root element paints every line again, in the first frame of a move; a finger cannot scroll here, and the next film measures anew
  kok.style.removeProperty('--film'); kok.style.removeProperty('touch-action'); scrollTo(0, 0);
}

/** Brings the film quickly into a state in which the page may be left: `yer`, or the nearest one. The home page shows the opening of a product. */
export function birak(yer) {
  if (!film) return Promise.resolve();
  const simdiki = atla ? (p > 0.5 ? atla.b : atla.a) : p, k = (yer !== undefined ? [yer] : film.uclar ?? [Math.round(simdiki)]).reduce((x, y) => (Math.abs(y - simdiki) < Math.abs(x - simdiki) ? y : x));
  if (!atla && p === k) return Promise.resolve();
  return new Promise((tamam) => { acele = { k, tamam }; calistir(); });
}

/** To a state from a link. */
export function sec(k) { yon = Math.sign(k - p) || 1; kaydir(k); sonKaydirma = 0; parmakla = false; calistir(); }

/** Draws the state on screen once more. */
export function yenile() { if (film && !calisiyor) goster(film.k, film.k, 0); }
export const durum = () => film?.k ?? 0;
export const oynuyor = () => calisiyor;
export const degisiyor = () => calisiyor && oynar; // false while it waits for a world, or only lives on by itself
export const dokunuluyor = () => dokunuyor;
export const bekleniyor = () => calisiyor && beklenen; // a change waits for its world
/** The picture on screen once more, in the same frame: something else has been drawn on the canvas. */
export const tekrar = () => { if (film && sonuncu) film.goster(...sonuncu); };

function olcule() { kok.style.setProperty('--film', `${film.son * boy()}px`); }

addEventListener('scroll', () => {
  if (!film || Math.abs(scrollY - bilinenY) < 1.5) return;
  yer = scrollY / boy(); yon = Math.sign(scrollY - bilinenY); bilinenY = scrollY; sonKaydirma = performance.now(); parmakla = false; perdeli?.(); calistir();
}, { passive: true });

// ---- wheel. A notch of a mouse is one state; past an end only a new turn of the wheel leads on, not the rest of a long one.
// A touch pad sends a stream of small steps: one movement (until it stops, or starts anew) is one state.
/** Past an end the page decides where it goes on. */
const disari = (d) => { if (perdeli) perdeli(); else film.disari?.(d); };
/** To state `k`, without waiting for anything. */
function gotur(k) {
  if (k < 0 || k > film.son) { disari(k < 0 ? -1 : 1); return; }
  perdeli?.(); k = sinirli(k); yon = Math.sign(k - p) || yon; kaydir(k); sonKaydirma = 0; calistir();
}
function centik(d, n) {
  const bas = Math.round(yer), k = bas + d, yeni = n - cark > ARA; cark = n;
  if ((k >= 0 && k <= film.son) || (yeni && kenarda(bas))) gotur(k);
}
addEventListener('wheel', (e) => {
  if (!film || e.ctrlKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return; // zoom and sideways stay with the browser
  e.preventDefault(); if (acele || atla) return; // during a far jump `p` does not count states
  const d = Math.sign(e.deltaY), a = Math.abs(e.deltaY), n = e.timeStamp; parmakla = false;
  if (e.deltaMode || (a >= 40 && e.wheelDeltaY % 120 === 0)) { centik(d, n); return; } // a mouse
  if (n - ped.zaman > ARA || d !== ped.yon || (ped.oldu && n - ped.ilk > 500 && a > 20 && a > 3 * ped.onceki)) ped = { ilk: n, yon: d, toplam: 0, oldu: false, kenarda: kenarda(Math.round(yer)) };
  if (ped.toplam) ped.sik = Math.min(ped.sik ?? ARA, n - ped.zaman);
  ped.zaman = n; ped.onceki = a; ped.toplam += a; clearTimeout(tekCentik);
  if (ped.oldu) return;
  if (ped.toplam >= YETER) { pedle(d); return; }
  // a slow notch of a mouse on a Mac is 4 pixels and nothing after it, while a pad sends a step every 8-17 ms
  if (MAC && ped.toplam >= 3 && (ped.sik ?? ARA) > 30) tekCentik = setTimeout(() => { if (film && !acele && !atla) pedle(d); }, ARA);
}, { passive: false });
const MAC = /Mac/.test(navigator.platform); let tekCentik = 0;
function pedle(d) { ped.oldu = true; const k = Math.round(yer) + d; if ((k >= 0 && k <= film.son) || ped.kenarda) gotur(k); }

// ---- swipes. The scroll position still holds the place, so the loop reads a finger like everything else.
/** The furthest a swipe may lead: the state after the next one that is on screen. */
const sinirli = (k) => kis(k, Math.max(0, Math.ceil(p - 1e-3) - 2), Math.min(film.son, Math.floor(p + 1e-3) + 2));
/** Lets go of the swipe in state `k`, without momentum and without waiting. */
function birakParmak(k) {
  const { bas } = parmak; parmak = null; k = sinirli(k); yon = Math.sign(k - p) || Math.sign(k - bas) || 1;
  kaydir(k); sonKaydirma = 0; calistir();
}
addEventListener('touchstart', (e) => {
  dokunuyor = true;
  // on the touched element itself: should it be taken out of the page during the swipe, the window would hear nothing more
  e.target.addEventListener('touchmove', oynadi, { passive: false });
  e.target.addEventListener('touchend', bitti); e.target.addEventListener('touchcancel', bitti);
  if (parmak?.tuttu) birakParmak(parmak.bas); // a second finger: the swipe does not count
  parmak = null; if (!film || acele || atla || e.touches.length > 1 || e.target.closest?.('input, .harita')) return;
  const t = e.touches[0], bas = Math.round(scrollY / boy()); parmak = { x: t.clientX, y: t.clientY, bas, kenarda: kenarda(bas), tuttu: false, yol: 0, uc: 0 };
}, { passive: true });
// there from the start: Safari does not ask a listener that is only added while the finger is already down, and would pull the page along
addEventListener('touchmove', (e) => { if (film && parmak && e.cancelable) e.preventDefault(); }, { passive: false });
function oynadi(e) {
  if (e.currentTarget !== e.target || !film || !parmak) return; // an outer element of an earlier touch hears it too: once is enough
  if (e.cancelable) e.preventDefault(); // the browser must not take the movement over
  const t = e.touches[0], dy = parmak.y - t.clientY;
  if (!parmak.tuttu) {
    const dx = t.clientX - parmak.x; if (Math.max(Math.abs(dx), Math.abs(dy)) < 8) return;
    if (Math.abs(dx) > Math.abs(dy)) { parmak = null; return; } // sideways
    parmak.tuttu = true; parmakla = true; perdeli?.();
  }
  parmak.yol = dy; if (Math.abs(dy) > Math.abs(parmak.uc) || Math.sign(dy) !== Math.sign(parmak.uc)) parmak.uc = dy;
  const k = parmak.bas + kis(dy / (YOL * tuvalBoyu()[1]), -1, 1);
  yon = Math.sign(k - p) || yon; kaydir(sinirli(k)); sonKaydirma = performance.now(); calistir();
}
function bitti(e) {
  if (e.currentTarget !== e.target) return;
  dokunuyor = e.touches.length > 0;
  if (film && parmak?.tuttu) {
    const { bas, yol, uc, kenarda } = parmak, gider = e.type === 'touchend' && Math.abs(yol) > BASLA && Math.abs(uc - yol) < GERI;
    const k = bas + (gider ? Math.sign(yol) : 0); birakParmak(k);
    if (kenarda && (k < 0 || k > film.son)) disari(Math.sign(yol));
  } else { parmak = null; sonKaydirma = performance.now(); calistir(); }
}
addEventListener('resize', () => { if (film) { olcule(); kaydir(Math.round(yer)); calistir(); } }); // where it was going, not where it is

// ---- the states of the home page
const parca = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content.firstElementChild; };

/**
 * One state for every link in `.urunler`, and a closing one in the world of the last product. A state has the layers of a
 * page and uses the style of the product's own page, so its name stays where it is when that page opens.
 */
export function vitrin(main) {
  const ilk = main.querySelector('.hal'), baglar = [...ilk.querySelectorAll('.urunler a')], dunyasi = (a) => a.getAttribute('href').split('/')[1];
  const yap = (dunya, ic) => { const s = parca(`<section class="hal" data-dunya="${dunya}" inert><div class="arka"></div><div class="on"><header class="ust"><a class="ust-ad" href="/">YeePyLabs</a></header></div></section>`); s.lastElementChild.append(ic); return s; };
  const satir = (a) => { const y = a.querySelector('span').cloneNode(true); y.textContent = y.dataset.tr ?? y.textContent; delete y.dataset.tr; return y; };
  const yeni = baglar.map((a) => {
    const ic = parca(`<div class="yazi sol"><h2></h2><div class="yan"><p></p><a class="dugme" href="${a.getAttribute('href')}" data-en="Explore">Keşfet</a></div></div>`), p = ic.querySelector('p'), y = satir(a);
    ic.querySelector('h2').textContent = a.querySelector('b').textContent; p.textContent = y.textContent; p.dataset.en = y.dataset.en;
    return yap(dunyasi(a), ic);
  });
  const son = parca(`<div class="yazi kapanis"><ul></ul><p class="iletisim"><a class="dugme" data-en="See on Google Play" href="${ilk.querySelector('.ust .dugme').getAttribute('href')}" target="_blank" rel="noopener">Google Play'de gör</a><a class="posta" href="mailto:destek@yeepylabs.com">destek@yeepylabs.com</a></p></div>`);
  for (const a of baglar) { const li = document.createElement('li'), k = a.cloneNode(false), b = document.createElement('b'); b.textContent = a.querySelector('b').textContent; k.append(b, satir(a)); li.append(k); son.firstElementChild.append(li); }
  yeni.push(yap(dunyasi(baglar.at(-1)), son));
  main.append(...yeni);
  return yeni;
}
