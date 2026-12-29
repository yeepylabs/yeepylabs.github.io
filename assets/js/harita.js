// The map at the side: the home page, every product and the stops of the product on screen, on one vertical line. A click or a
// drag leads there. Names and stops are read from the pages themselves, so a new product appears by itself. The mark is the
// length of a row's line: it passes from row to row as the film does.
import { cevir } from './dil.js';

const TELEFON = matchMedia('(max-width: 760px), (max-aspect-ratio: 1/1), (hover: none)'); // where a tap has to open the names first

const nav = document.createElement('nav'); nav.className = 'harita'; nav.ariaLabel = 'Site haritası'; nav.dataset.enLabel = 'Site map';
let ana, urunler = [];   // the home row; { yol, a, grup, duraklar } of every product
let yol = '/', k = 0;    // the page on screen and the place in its film

/** A row for the page `href`, named as `kaynak` is. */
function satir(href, kaynak, sinif) {
  const a = document.createElement('a'), s = document.createElement('span'); a.href = href; a.className = sinif; a.draggable = false;
  s.textContent = kaynak.textContent; if (kaynak.dataset.en) s.dataset.en = kaynak.dataset.en; a.append(s);
  return a;
}

/** `oku(path)` gives the HTML of a page. */
export async function kur(oku) {
  const ev = await oku('/'), yollar = [...ev.querySelectorAll('.urunler a')].map((a) => [a.getAttribute('href'), a.querySelector('b')]);
  const sayfalar = await Promise.all(yollar.map(([y]) => oku(y)));
  ana = satir('/', ev.querySelector('.marka'), 'urun'); nav.append(ana);
  urunler = yollar.map(([y, ad], i) => {
    const grup = document.createElement('div'), a = satir(y, ad, 'urun'), dis = document.createElement('div'), ic = document.createElement('div');
    const duraklar = [...sayfalar[i].querySelectorAll('.duraklar a')].slice(1).map((d) => satir(y + d.getAttribute('href'), d, 'durak')); // the first stop is the product itself
    grup.className = 'grup'; dis.className = 'duraklari'; ic.append(...duraklar); dis.append(ic); grup.append(a, dis); nav.append(grup);
    return { yol: y, a, grup, duraklar };
  });
  document.body.append(nav); cevir(nav);
}

export const dilDegisti = () => cevir(nav);

/**
 * The first page move froze Edge for up to 80 ms, once as the text began to fade and once as the stops of the map opened with their names
 * hidden: let it paint both at rest, unseen, with a copy. The first only counts in a layer of its own, the second only without one (measured).
 */
export async function isit() {
  if (!ana) return; const iz = nav.cloneNode(true), bekle = (ms) => new Promise((ok) => setTimeout(ok, ms)), gruplar = [...iz.querySelectorAll('.grup')], acik = gruplar.findIndex((g) => g.classList.contains('acik'));
  iz.inert = true; iz.ariaHidden = 'true'; iz.style.cssText = 'opacity: 0.004; will-change: opacity; pointer-events: none'; iz.classList.add('acik'); document.body.append(iz); await bekle(400); // names and line in one half transparent row: painted like a button that fades
  iz.classList.remove('acik'); iz.style.willChange = ''; await bekle(400);
  gruplar.forEach((g, i) => g.classList.toggle('acik', i === (acik + 1) % gruplar.length)); await bekle(700); iz.remove();
}

/** The rows the states of the film on screen stand for, in order. */
function sira() {
  if (yol === '/') return [ana, ...urunler.map((u) => u.a), urunler.at(-1).a];
  const u = urunler.find((u) => u.yol === yol);
  return u ? [u.a, ...u.duraklar] : [ana];
}

/** The page `y` is on screen (or on the way), in state `n`. */
export function goster(y, n = 0) {
  yol = y; if (!ana) return;
  const no = urunler.findIndex((u) => u.yol === y);
  urunler.forEach((u, i) => { u.grup.classList.toggle('acik', i === no); u.a.ariaCurrent = i === no ? 'page' : null; u.a.dataset.ters = no > i ? '1' : ''; });
  konum(n);
}

function konum(n) {
  k = n; if (!ana) return;
  const l = sira(), i = Math.min(l.length - 1, Math.max(0, Math.floor(k))), f = Math.min(1, Math.max(0, k - i)), sonraki = l[Math.min(l.length - 1, i + 1)];
  for (const a of nav.querySelectorAll('a[style]')) a.removeAttribute('style');
  if (sonraki === l[i]) l[i].style.setProperty('--o', 1);
  else { l[i].style.setProperty('--o', 1 - f); sonraki.style.setProperty('--o', f); }
  // the colours of what is on screen
  const main = document.querySelector('main:not(.gecen)'), el = main.querySelector('.hal.acik[data-dunya]') ?? main;
  nav.dataset.dunya = el.dataset.dunya;
  for (const ad of ['lamba', 'gece']) if (main.dataset[ad] === undefined) delete nav.dataset[ad]; else nav.dataset[ad] = main.dataset[ad];
}
// a phone paints the map again whenever a line changes its length: there it goes in tenths, half a millimetre in all
const DOKUNMATIK = matchMedia('(pointer: coarse)').matches;
addEventListener('yer', (e) => { const n = DOKUNMATIK ? Math.round(e.detail * 10) / 10 : e.detail; if (!DOKUNMATIK || n !== k) konum(n); });
addEventListener('ciz', () => konum(k)); // the lamp has been switched: other colours

// ---- clicking is what links do anyway. A drag shows the states of this page as it passes them; let go over another page, it goes there.
let sur = null;
/** The row nearest to the height `y`, of those which can be seen. */
const altinda = (y) => [...nav.querySelectorAll('a')].map((a) => [a, a.getBoundingClientRect()]).filter(([a]) => getComputedStyle(a).visibility === 'visible')
  .reduce((x, b) => (Math.abs(b[1].top + b[1].height / 2 - y) < Math.abs(x[1].top + x[1].height / 2 - y) ? b : x))[0];
const burada = (a) => a.pathname === location.pathname;

nav.addEventListener('pointerdown', (e) => { if (!e.button) sur = { y: e.clientY, tuttu: false, a: null }; });
addEventListener('pointermove', (e) => {
  if (!sur) return;
  if (!sur.tuttu) { if (Math.abs(e.clientY - sur.y) < 6) return; sur.tuttu = true; nav.setPointerCapture(e.pointerId); nav.classList.add('tutuldu'); }
  const a = altinda(e.clientY); if (a === sur.a) return;
  sur.a?.classList.remove('ustunde'); sur.a = a; a.classList.add('ustunde'); if (burada(a)) a.click();
});
for (const ad of ['pointerup', 'pointercancel']) addEventListener(ad, () => {
  if (!sur) return;
  const { a, tuttu } = sur; sur = null; a?.classList.remove('ustunde'); nav.classList.remove('tutuldu');
  if (ad === 'pointerup' && tuttu && a && !burada(a)) { a.click(); nav.classList.remove('acik'); }
});
// without a mouse only the lines are seen: the first tap opens the names
nav.addEventListener('click', (e) => {
  if (e.isTrusted && TELEFON.matches && !nav.classList.contains('acik')) { e.preventDefault(); e.stopPropagation(); nav.classList.add('acik'); }
  else if (e.isTrusted) nav.classList.remove('acik');
});
addEventListener('pointerdown', (e) => { if (!nav.contains(e.target)) nav.classList.remove('acik'); });
