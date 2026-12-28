// Home: a raw sawn block hangs in the dark under one strip light. The brand name is HTML behind the canvas.
import * as THREE from 'three';
import { blok, darKayma, KAHRAMAN, katman, perspektif, rastgele, renk } from '../cekirdek.js';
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
    [2.2, 3, -7, -3.2, 2.4, '#fff0dd', 1.5],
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
  const kadraj = (w, h) => perspektif(kamera, 26, 0.02, w < h ? darKayma(0.06, w, h) : 0.15)(w, h);
  return { sahne, kamera, kadraj, don, kahraman: { nesne: b, kutu: new THREE.Vector3(...bicim.kutu) } };
}
