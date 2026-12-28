// The inside of the car (kaynak/blender/kabin.py) around the phone: two baked lights, and the street lamps that go by (`kabin` in yuzey.js).
import * as THREE from 'three';
import { isikHaritasi, malzeme, model } from '../cekirdek.js';
import { studyo } from '../studyo.js';
import { yuzey } from '../yuzey.js';

const GOK = 0.2627 * Math.PI, IC = 5.5273 * Math.PI; // scales of the two maps, printed by isik.py

/** The instruments: speed, range, gear. Drawn once, on the size of the glass in the model (204 x 50 mm). */
function gosterge() {
  const c = document.createElement('canvas'); c.width = 1140; c.height = 280;
  const x = c.getContext('2d'), yaz = (s, px, a, b, renk, kalin = 300, yer = 'center') => { x.font = `${kalin} ${px}px -apple-system, Inter, sans-serif`; x.textAlign = yer; x.fillStyle = renk; x.fillText(s, a, b); };
  x.fillStyle = '#020304'; x.fillRect(0, 0, 1140, 280);
  for (const [cx, oran, renk] of [[300, 0.71, '#e9edf5'], [840, 0.36, '#e9edf5']]) {
    x.lineCap = 'round'; x.lineWidth = 7;
    x.strokeStyle = '#2a2f38'; x.beginPath(); x.arc(cx, 158, 118, Math.PI * 0.86, Math.PI * 2.14); x.stroke();
    x.strokeStyle = renk; x.beginPath(); x.arc(cx, 158, 118, Math.PI * 0.86, Math.PI * (0.86 + 1.28 * oran)); x.stroke();
  }
  yaz('412', 76, 300, 182, '#ffffff'); yaz('km', 26, 300, 222, '#8d95a3', 400);
  yaz('80', 100, 840, 186, '#ffffff'); yaz('km/h', 26, 840, 226, '#8d95a3', 400); // the speed on the right: only this dial is seen beside the wheel; 80 km/h is HIZ in yol.js
  yaz('D', 66, 570, 150, '#ffffff', 400); yaz('21°C', 28, 570, 222, '#8d95a3', 400);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false;
  return t;
}

let cevre = null;
export async function kabinKur(r) {
  const dosyalar = Promise.all([model('kabin'), isikHaritasi('kabin-gok'), isikHaritasi('kabin-ic')]);
  cevre ??= studyo([ // dusk through the windscreen, dark room behind
    [7, 1.1, 0.4, 0.5, -5, '#ffb08a', 1.5],
    [7, 2.2, 0, 2.2, -4.6, '#8f86a8', 0.6],
    [6, 3, 0, 5, -2, '#33466f', 0.5],
    [1.2, 1.6, -5, 1, 1, '#4a5a86', 0.5], [1.2, 1.6, 5, 1, 1, '#4a5a86', 0.5],
  ], '#040405');
  const [{ dugum, mal }, gok, ic] = await dosyalar, nesne = new THREE.Group();
  const u = { uGok: { value: new THREE.Color() }, uIc: { value: new THREE.Color() }, uSokak: { value: new THREE.Color() }, uLambalar: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) }, uCevreGuc: { value: 0 } };
  const mallar = mal.map((m) => yuzey('kabin', { ...malzeme(m), ...u, uCevre: cevre, tIsik: gok, uIcHarita: ic }, { side: THREE.DoubleSide })), yazi = gosterge(); r.initTexture(yazi);
  const saat = yuzey('duz', { uResim: 1, tRenk: yazi });
  for (const [ad, o] of Object.entries(dugum)) { o.material = ad === 'gosterge' ? saat : mallar; nesne.add(o); }
  return { nesne, cevre, lambalar: u.uLambalar.value,
    /** `guc`: the whole cabin, 0 dark to 1; `ekran`: how bright the screen of the phone is. */
    ayarla: (guc, ekran) => {
      u.uGok.value.setRGB(0.2, 0.52, 1.1).multiplyScalar(GOK * guc); u.uIc.value.set('#dfe8ff').multiplyScalar(IC * 0.4 * guc * (0.6 + 0.4 * ekran)); u.uSokak.value.set('#ffa552').multiplyScalar(260 * guc);
      u.uCevreGuc.value = 0.18 * guc; // more of it drowns the light of the lamps that go by
      saat.uniforms.uRenk.value.setScalar(0.8 * guc); nesne.visible = guc > 0.002;
    } };
}
