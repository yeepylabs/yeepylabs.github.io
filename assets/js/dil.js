// Language. The HTML is Turkish and carries its English in `data-en` (text) and `data-en-label` (aria-label).
// The change is one line as well: p = 0 is Turkish, p = 1 is English, and the light of the page travels between them.
const SURE = 1.05;                             // seconds from one end to the other
const sakla = { oku: () => { try { return localStorage.getItem('dil'); } catch { return null; } }, yaz: (d) => { try { localStorage.setItem('dil', d); } catch { /* private window */ } } };

export let dil = sakla.oku() === 'en' ? 'en' : 'tr';

/** Puts everything inside `kok` into the language `d`. */
export function cevir(kok, d = dil) {
  for (const el of kok.querySelectorAll('[data-en]')) { el.dataset.tr ??= el.textContent; if (el.textContent !== el.dataset[d]) el.textContent = el.dataset[d]; }
  for (const el of kok.querySelectorAll('[data-en-label]')) { el.dataset.trLabel ??= el.ariaLabel; el.ariaLabel = el.dataset[d + 'Label']; }
  for (const a of kok.querySelectorAll('a[href*="hl="]')) a.href = a.href.replace(/hl=\w+/, 'hl=' + d);
}

/** A page as it is needed on screen: with the language button (it only works with JavaScript, so it is not in the HTML). */
export function hazirla(main) {
  for (const ust of main.querySelectorAll('.ust')) if (!ust.querySelector('.dil')) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dil'; b.textContent = 'EN'; b.ariaLabel = 'Switch to English';
    b.dataset.en = 'TR'; b.dataset.enLabel = 'Türkçeye geç';
    ust.append(b);
  }
  cevir(main);
}

// ---- the light
let is = null; // the change that is running
const yazili = (kok) => [...kok.querySelectorAll('*')].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim()));
const yumusa = (x) => 0.5 * x + 0.5 * x * x * (3 - 2 * x);

/** Both languages lie on top of each other, each in its own layout; whatever is the same in both stays as it is. */
function kur(main, yon) {
  const asil = main.querySelector('.on'), ikiz = asil.cloneNode(true), eski = asil.querySelector('.dil').textContent === 'EN' ? 'tr' : 'en';
  cevir(ikiz, eski === 'tr' ? 'en' : 'tr');
  const asillar = yazili(asil), y = yazili(ikiz), ayni = (a, b) => ['left', 'top', 'width', 'height'].every((n) => Math.abs(a[n] - b[n]) < 0.5), parca = [];
  ikiz.inert = true; ikiz.ariaHidden = 'true'; ikiz.style.cssText = 'visibility: hidden; pointer-events: none'; asil.after(ikiz);
  asillar.forEach((a, i) => {
    const b = y[i]; if (a.closest('.hal:not(.acik)')) return; // another state of the film
    if (a.textContent === b.textContent && ayni(a.getBoundingClientRect(), b.getBoundingClientRect())) return;
    b.style.visibility = 'visible'; parca.push({ el: a, en: eski === 'en' }, { el: b, en: eski === 'tr' });
  });
  for (const x of parca) x.dolu = x.el.classList.contains('dugme');
  // the light travels towards `yon` (right, up), as it does between two worlds
  const n = Math.hypot(...yon), u = [yon[0] / n, -yon[1] / n], s = { main, asil, ikiz, parca, u, aci: Math.atan2(u[0], -u[1]), eski };
  const ikizler = ikiz.querySelectorAll('*'); s.cift = [...asil.querySelectorAll('*')].map((a, i) => [a, a.ikizi = ikizler[i]]); // `ikizi`: a phone fades lines in another way (gecis.js)
  // the button may be far from the text: it turns with the nearest end of it, so the light has no empty way to go
  const uc = olc(s).flatMap(({ orta, L }, i) => (parca[i].el.matches('.dil') ? [] : [orta - L / 2, orta + L / 2]));
  s.bas = Math.min(...uc); s.son = Math.max(...uc); s.en = Math.min(150, Math.max(70, (s.son - s.bas) * 0.12));
  return s;
}

/** Where each text lies on the way of the light: its middle and its length, in pixels. */
const olc = (s) => s.parca.map(({ el }) => { const k = el.getBoundingClientRect(); return { orta: (k.left + k.width / 2) * s.u[0] + (k.top + k.height / 2) * s.u[1], L: Math.abs(k.width * s.u[0]) + Math.abs(k.height * s.u[1]) }; });

const BOYA = ['background-image', 'background-color', '-webkit-background-clip', '-webkit-text-fill-color'];
/** `durum`: 1 ordinary text, 0 nothing to see, 2 the light is on it. */
function durumla(x, durum) {
  if (x.durum === durum) return; x.durum = durum; const { el, dolu } = x;
  for (const n of BOYA) el.style.removeProperty(n);
  if (durum === 1) return;
  if (dolu) el.style.backgroundColor = 'transparent';
  if (durum) el.style.webkitBackgroundClip = dolu ? 'text, border-box' : 'text'; else el.style.webkitTextFillColor = 'transparent';
}

/** A pure function of p, like `ciz` in gecis.js. A line that the light does not touch is ordinary text or gone, and is not painted again. */
function boya(s, p) {
  const E = s.en, F = s.bas - 3 * E + (s.son - s.bas + 6 * E) * yumusa(p), yer = olc(s);
  s.parca.forEach((x, i) => {
    const { el, en, dolu } = x;
    const { L } = yer[i], orta = Math.min(s.son - L / 2, Math.max(s.bas + L / 2, yer[i].orta)), f = F - orta + L / 2, d = (x) => (f + x * E).toFixed(1) + 'px', g = (...r) => `linear-gradient(${s.aci}rad, ${r.join(', ')})`;
    // letters painted with a gradient are a little thinner than ordinary ones. While the light is still away from a line it is
    // ordinary text (k = 1) and changes over as the light comes near. In the middle both have 70%: with more the letters turn
    // bold for a moment, with less they turn pale
    const k = Math.min(1, Math.max(0, ((en ? f - L : -f) - 2 * E) / E)), renk = (a) => `color-mix(in srgb, currentcolor ${(Math.min(1, a) * 100).toFixed(1)}%, transparent)`;
    if (k >= 1) { durumla(x, 1); return; } if (en ? f <= -E : f >= L + E) { durumla(x, 0); return; } durumla(x, 2);
    el.style.webkitTextFillColor = renk(1.4 * k);
    // the letters take the colour of the light before they go and keep it for a moment when they come
    const yazi = k > 0 ? `linear-gradient(${renk(1.4 - 1.4 * k)} 0 0)` : en ? g(`currentcolor ${d(-2)}`, `var(--isik) ${d(-0.8)}`, `transparent ${d(0)}`) : g(`transparent ${d(0)}`, `var(--isik) ${d(0.8)}`, `currentcolor ${d(2)}`);
    // a filled button never opens a gap: the new one is there before the old one goes
    const zemin = en ? g(`var(--dugme) ${d(0)}`, `transparent ${d(1)}`) : g(`transparent ${d(-1)}`, `var(--dugme) ${d(0)}`);
    el.style.backgroundImage = dolu ? `${yazi}, ${zemin}` : yazi;
  });
  // the page may already be leaving: its lines go together with their twins
  for (const [a, b] of s.cift) for (const n of ['opacity', 'translate']) if (a.style[n] !== b.style[n]) b.style[n] = a.style[n];
}

function kaldir(s) {
  s.ikiz.remove();
  for (const [a] of s.cift) delete a.ikizi;
  for (const x of s.parca) durumla(x, 1);
  cevir(s.main);
  if (is === s) is = null;
}

/**
 * The browser needs about 100 ms for its first text painted with a gradient. A copy of the page, too faint to be seen, goes
 * through a few moments of the change now; two hidden pixels are not enough, the letters themselves must be painted.
 */
export function isit(main, yon) {
  const iz = document.createElement('div'); iz.className = 'kare ' + main.className; iz.dataset.dunya = main.dataset.dunya; iz.inert = true; iz.ariaHidden = 'true';
  iz.style.cssText = 'position: absolute; inset: 0 0 auto; opacity: 0.004; z-index: 3; pointer-events: none; zoom: 0.94'; // a little smaller, or browsers take it for the largest text of the page, painted late
  iz.append(main.querySelector('.on').cloneNode(true)); document.body.append(iz);
  const s = kur(iz, yon), anlar = [0.08, 0.16, 0.24, 0.32, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9];
  const adim = () => { if (!anlar.length) { iz.remove(); return; } boya(s, anlar.shift()); setTimeout(adim, 80); };
  setTimeout(adim, 300); // frames that follow each other closely, or the busy first ones, may be skipped without being painted
}

/** Freezes the change at `p`, for checking. */
export function dondur(main, yon, p) { is ??= kur(main, yon); boya(is, p); }

/**
 * The other language for the page on screen. `kare(p)` is called for every frame, so that the light can pass over the
 * object too, and with `null` at the end; when it returns true, this frame belongs to the object alone. Pressed again halfway, the light slows down and goes back.
 */
export function degistir(main, yon, sade, kare) {
  dil = dil === 'tr' ? 'en' : 'tr'; sakla.yaz(dil); document.documentElement.lang = dil;
  if (is && is.main === main) return;
  if (is) kaldir(is);
  if (sade) { // reduced motion: a short plain fade
    const on = main.querySelector('.on'); on.getAnimations().forEach((x) => x.cancel());
    on.animate({ opacity: [1, 0] }, { duration: 120 }).finished.then(() => { cevir(main); on.animate({ opacity: [0, 1] }, { duration: 180 }); }, () => {}); return;
  }
  const s = is = kur(main, yon); let p = s.eski === 'en' ? 1 : 0, hiz = 0, once = performance.now();
  const adim = (simdi) => {
    if (is !== s) return;
    const dt = Math.min(0.05, Math.max(0, simdi - once) / 1000), son = dil === 'en' ? 1 : 0; once = simdi;
    hiz += ((son ? 1 : -1) / SURE - hiz) * (1 - Math.exp(-dt / 0.06)); p = Math.min(1, Math.max(0, p + hiz * dt));
    if (p === son) { kaldir(s); kare(null); return; }
    if (!kare(p)) boya(s, p); requestAnimationFrame(adim);
  };
  boya(s, p); requestAnimationFrame(adim);
}

// ---- first page: runs before the first paint (`blocking=render`), so nobody sees the wrong language
const kok = document.documentElement; kok.lang = dil;

/** No 3D here (or its files did not come): the plain page with all its text, as without JavaScript. */
export function yalin() { document.querySelector('link[href$="yalin.css"]').media = 'all'; document.querySelector('.acilis')?.remove(); kok.dataset.acik = '1'; }

// The site is loaded as a whole behind this: the brand name in its place on the home page, whose letters light up (gezinme.js)
const arka = document.querySelector('main[data-dunya] .arka');
if (arka) {
  const perde = document.createElement('div'); perde.className = 'acilis'; perde.setAttribute('role', 'status');
  perde.innerHTML = `<b aria-hidden="true">${[...'YeePyLabs'].map((h) => `<i>${h}</i>`).join('')}</b><p data-en="Getting ready">Hazırlanıyor</p>`;
  arka.after(perde); kok.dataset.acilis = 'bekliyor'; // gezinme.js takes over from here; should it or one of its files not come, nobody is left waiting
  addEventListener('error', (e) => { if (kok.dataset.acilis === 'bekliyor' && (e.target.src ?? e.filename ?? '').startsWith(location.origin)) yalin(); }, true);
}
for (const el of document.querySelectorAll('main')) hazirla(el);
const ad = document.querySelector('title'); ad.dataset.tr = ad.textContent; ad.textContent = ad.dataset[dil];
