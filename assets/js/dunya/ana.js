// Home: a raw sawn block hangs in the dark under one strip light. The brand name is HTML behind the canvas.
import * as THREE from 'three';
import { blok, darKayma, DOKUNMATIK, KAHRAMAN, kartZayif, katman, perspektif, rastgele, renk } from '../cekirdek.js';
import { studyo } from '../studyo.js';
import { yuzey } from '../yuzey.js';

/** Saw marks: long uneven lines with a few deeper scratches, used as bump and roughness. */
function testereIzi() {
  const c = document.createElement('canvas'); c.width = c.height = 1024;
  const x = c.getContext('2d'), z = rastgele(7);
  x.fillStyle = '#808080'; x.fillRect(0, 0, 1024, 1024);
  for (let i = 0; i < 2600; i++) {
    const v = z() < 0.5 ? 0 : 255, y = z() * 1024, w = 200 + z() * 900, a = z() * 1024 - 100;
    x.strokeStyle = `rgba(${v},${v},${v},${0.03 + z() * 0.1})`; x.lineWidth = 0.5 + z() * 2.2;
    x.beginPath(); x.moveTo(a, y); x.quadraticCurveTo(a + w / 2, y + 5, a + w, y); x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
  return t;
}

export const turler = ['metal'];
export const bicim = { kutu: [2.1, 1.0, 0.92], bakis: [0.54, 0.43, 0.72] };
export const fon = ['#1b1916', '#0a0a0b', '#060607'], yon = [-1, 0], karanlik = true; // `fon` repeats --fon in ana.css

let cevre = null;
export function kur(r) {
  cevre ??= studyo([
    [9, 0.9, 1.5, 6, -4.2, '#fff8ef', 9],
    [1.6, 2.2, -7, -2.2, 1.2, '#fff4e8', 7],
    [3, 3, -7, 4, 2.5, '#fff8ef', 12], // the edge between the front and the top
    [2.5, 2.5, -4, -7, -1.5, '#e8eaf0', 0.35],
    [1, 6, -7, 2, -2, '#fff0dd', 4],
    [1.6, 3, 6.5, 0.8, -4.5, '#dfe6f4', 1.1],
    [0.8, 6, 6.5, 1.5, 0, '#e4eaf6', 2.5],
  ], '#070708');
  const sahne = new THREE.Scene(), don = new THREE.Matrix3(), iz = testereIzi(); r.initTexture(iz);
  const b = new THREE.Mesh(blok(2.1, 1.0, 0.92, 0.02, 0.014, 4), yuzey('metal', { uRenk: renk('#d3d4d6'), uPM: new THREE.Vector2(0.52, 1), uIz: 0.5, tIz: iz, uUv: new THREE.Vector4(0.42, 0.42, 0.5, 0.5), uCevre: cevre, uDon: don }));
  b.rotation.set(0.5, -0.6, 0.09);
  sahne.add(katman(b, KAHRAMAN));
  const kamera = new THREE.PerspectiveCamera(26, 1, 0.1, 50); kamera.position.set(0, 0, 8.9);
  // Wide windows: the block starts under the line the name stands on, right of the tail of the "y", and ends above the list.
  // `ad` is the size of the letters (--boy in ortak.css); the list takes 113 px with two lines under a name, 88 with one.
  // `u` is the size of the picture: the back corner of the block lies 0.186 above and 0.143 left of its middle, its lowest one 0.214 below.
  const kadraj = (w, h) => {
    if (w < h) { perspektif(kamera, 26, 0.02, darKayma(0.06, w, h))(w, h); return; }
    const ad = Math.min(0.165 * w, 0.41 * h), ust = 0.37 * h + 0.38 * ad, u = Math.min(h, w / 1.6, (Math.max(h, 600) - (w < 1250 ? 113 : 88) - 20 - ust) / 0.4);
    perspektif(kamera, 26, (0.3 * ad + 0.143 * u) / w, (ust + 0.186 * u) / h - 0.5, w / u)(w, h);
  };
  const d = { sahne, kamera, kadraj, don, egim: 0, kahraman: { nesne: b, kutu: new THREE.Vector3(...bicim.kutu) }, atik: [] };
  if (!DOKUNMATIK) fareyiIzle(d);
  return d;
}

/** The mirrored studio follows the mouse a little (`egim`, radians), on a soft spring; at rest nothing runs. */
function fareyiIzle(d) {
  const EN_COK = 0.12, SERT = 7, ARALIK = 10.5, sade = matchMedia('(prefers-reduced-motion: reduce)'), son = new AbortController(); // the spring per second; ms at least between two frames
  let hedef = 0, hiz = 0, once = 0, calisiyor = false;
  const kare = (simdi) => {
    if (son.signal.aborted) return;
    if (simdi - once < ARALIK) { requestAnimationFrame(kare); return; }
    const dt = Math.min(0.05, (simdi - once) / 1000), x = d.egim - hedef, g = (hiz + SERT * x) * dt, e = Math.exp(-SERT * dt); once = simdi; // critically damped: never past its mark
    hiz = (hiz - SERT * g) * e; d.egim = hedef + (x + g) * e;
    calisiyor = Math.abs(d.egim - hedef) > 2e-4 || Math.abs(hiz) > 1e-3; if (!calisiyor) { d.egim = hedef; hiz = 0; }
    dispatchEvent(new CustomEvent('yansi', { detail: d })); if (calisiyor) requestAnimationFrame(kare);
  };
  const git = (x) => { hedef = sade.matches || kartZayif() ? 0 : x; if (!calisiyor && hedef !== d.egim) { calisiyor = true; once = performance.now(); requestAnimationFrame(kare); } };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') git(EN_COK * (2 * e.clientX / innerWidth - 1)); }, { passive: true, signal: son.signal });
  document.documentElement.addEventListener('pointerleave', () => git(0), { signal: son.signal });
  d.atik.push({ dispose: () => son.abort() });
}
