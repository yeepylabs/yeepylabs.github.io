// Stok+ "Depo": isometric racks in the app's layout; the phone reads a real label and shows it live.
import * as THREE from 'three';
import { agir, darKayma, dokulariYukle, golgele, isikHaritasi, KAHRAMAN, katman, model, nefes, soluk as ara1, studyo, telefon, USTLUK } from '../cekirdek.js';
import { dil } from '../dil.js';
import { ara } from '../gecis.js';

const RAF = { A: [1.8, 2.8], B: [5.35, 1.7], C: [8.1, 2.1], D: [10.5, 2.8] }; // sign centres: x, y
const HEDEF = new THREE.Vector3(2.5, 1.45, 0); // the label closest to this point is the one being read
const KEHRIBAR = '#F59E0B';
// what is printed on the labels, by cell of their picture (kaynak/blender/etiket.mjs)
const ETIKET = [['FLT-20452', 'A · 2 · 6'], ['8690123400062', 'A · 4 · 7'], ['BRG-6204-2RS', 'A · 3 · 2'], ['8690123400048', 'A · 1 · 3'], ['FLT-20450', 'A · 2 · 5'], ['8690123400055', 'B · 3'], ['HRT-1180', 'B · 6'], ['KYS-6PK-1750', 'B · 1'],
  ['SPR-33-118', 'C · 5'], ['SGT-M8-40', 'C · 9'], ['CNT-25-7', 'C · 2'], ['FLT-20451', 'D · 1'], ['BLT-0450', 'D · 4'], ['YAG-5W30-4L', 'D · 2'], ['SGK-0021', 'Soğuk Oda'], ['SGK-0034', 'Soğuk Oda']];
const kis = (x) => Math.min(1, Math.max(0, x)), kar = (a, b, k) => a + (b - a) * k, sade = matchMedia('(prefers-reduced-motion: reduce)');

function tabela(harf) {
  const c = document.createElement('canvas'); c.width = 420; c.height = 300;
  const x = c.getContext('2d'); x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = '700 260px "Inter"'; x.fillText(harf, 210, 244);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false }));
  m.position.set(RAF[harf][0], RAF[harf][1], -0.0035);
  return m;
}

/** Labels are separate quads inside one mesh: returns all of them with size and atlas cell, the one nearest to `hedef` first. */
function etiketBul(depo, hedef) {
  const hepsi = [];
  depo.traverse((o) => {
    if (!o.isMesh || !o.material.name.startsWith('etiket')) return;
    const p = o.geometry.attributes.position, uv = o.geometry.attributes.uv, v = new THREE.Vector3();
    for (let i = 0; i + 3 < p.count; i += 4) {
      const k = new THREE.Box3(); let a = 0, b = 0;
      for (let j = 0; j < 4; j++) { k.expandByPoint(v.fromBufferAttribute(p, i + j).applyMatrix4(o.matrixWorld)); a += uv.getX(i + j) / 4; b += uv.getY(i + j) / 4; }
      const m = k.getCenter(new THREE.Vector3()), d = m.distanceTo(hedef);
      hepsi.push({ d, m, w: k.max.x - k.min.x, h: k.max.y - k.min.y, no: Math.floor(b * 4) * 4 + Math.floor(a * 4) });
    }
  });
  return hepsi.sort((x, y) => x.d - y.d);
}

/**
 * Takes the carton behind the label out of the merged racks: the piece of cardboard the label sits on, then every triangle
 * (tape, label) that lies inside its box. Returns a group whose origin is the centre of the carton; baked light is kept.
 */
async function koliAyir(depo, et) {
  const agler = []; depo.traverse((o) => { if (o.isMesh && o.material.name !== 'zemin') agler.push(o); });
  const v = new THREE.Vector3(), yer = new Map(); // 130 ms on a phone in one piece
  for (const o of agler) {
    const p = o.geometry.attributes.position, d = new Float32Array(p.count * 3); yer.set(o, d);
    for (let i = 0; i < p.count; i++) { if (i % 1536 === 0) await ara1(); v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).toArray(d, i * 3); }
  }
  const ic = et.m.clone(); ic.z -= 0.05;
  let kutu = null;
  for (const o of agler) {
    if (!o.material.name.startsWith('koli')) continue;
    // corners at the same place belong together: follow the parents to find separate cartons
    const d = yer.get(o), ix = o.geometry.index.array, ana = new Map(), ad = (i) => `${Math.round(d[i * 3] * 5e3)},${Math.round(d[i * 3 + 1] * 5e3)},${Math.round(d[i * 3 + 2] * 5e3)}`;
    const kok = (a) => { while (ana.get(a) !== a) a = ana.get(a); return a; };
    for (let i = 0; i < d.length / 3; i++) ana.set(ad(i), ad(i));
    for (let i = 0; i < ix.length; i += 3) { if (i % 1536 === 0) await ara1(); const a = kok(ad(ix[i])); ana.set(kok(ad(ix[i + 1])), a); ana.set(kok(ad(ix[i + 2])), a); }
    const kutular = new Map();
    for (let i = 0; i < d.length / 3; i++) { if (i % 1536 === 0) await ara1(); const k = kok(ad(i)); if (!kutular.has(k)) kutular.set(k, new THREE.Box3()); kutular.get(k).expandByPoint(v.fromArray(d, i * 3)); }
    for (const b of kutular.values()) if (b.containsPoint(ic)) kutu = b;
  }
  const grup = new THREE.Group(), merkez = kutu.getCenter(new THREE.Vector3()), boy = kutu.getSize(new THREE.Vector3()), genis = kutu.clone().expandByScalar(0.012);
  for (const o of agler) {
    const d = yer.get(o), ix = o.geometry.index.array, al = [], kal = [];
    await ara1(); for (let i = 0; i < ix.length; i += 3) ([0, 1, 2].every((j) => genis.containsPoint(v.fromArray(d, ix[i + j] * 3))) ? al : kal).push(ix[i], ix[i + 1], ix[i + 2]);
    if (!al.length) continue;
    const g = new THREE.BufferGeometry();
    for (const [ad, a] of Object.entries(o.geometry.attributes)) {
      const n = a.itemSize, w = new Float32Array(al.length * n);
      al.forEach((i, j) => { if (ad === 'position') v.fromArray(d, i * 3).sub(merkez).toArray(w, j * 3); else for (let c = 0; c < n; c++) w[j * n + c] = a.getComponent(i, c); });
      g.setAttribute(ad, new THREE.BufferAttribute(w, n));
    }
    grup.add(new THREE.Mesh(g, o.material.clone()));
    o.geometry.setIndex(kal);
  }
  grup.position.copy(merkez);
  return { grup, boy };
}

export const ton = THREE.NeutralToneMapping;
export const bicim = { kutu: [0.386, 0.279, 0.468], bakis: [-0.62, 0.62, 1] }; // the scanned carton, measured
export const fon = ['#eef0ec'], yon = [1, 0];

export async function kur(r, main) {
  await document.fonts.load('700 260px "Inter"');
  const [depo, isik, zemin] = await Promise.all([model('depo.glb'), isikHaritasi('depo-isik.webp'), isikHaritasi('depo-zemin.webp')]);
  const sahne = new THREE.Scene(); depo.updateMatrixWorld(true); await agir();
  const isikGucu = 1.4531 * Math.PI * 1.12, cevre = studyo(r, [[8, 8, 0, 6, 2, '#ffffff', 2], [3, 6, -6, 1, 3, '#ffffff', 2.5]], '#b9bab6');
  // Where text stands the warehouse fades into the page: all of it (x), what lies right of rack A (y), what lies left of rack C (z).
  const soluk = { uSoluk: { value: new THREE.Vector3() }, uSayfa: { value: new THREE.Vector3(0.9333, 0.9412, 0.9255) } }, SOLUK = `uniform vec3 uSoluk, uSayfa; float solukluk(float x) { return max(uSoluk.x, max(uSoluk.y * clamp((x - 3.8) / 0.3, 0.0, 1.0), uSoluk.z * clamp((6.8 - x) / 0.3, 0.0, 1.0))); }`;
  depo.traverse((o) => {
    if (!o.isMesh) return;
    let q = o; while (q && q.name !== 'zemin' && q.name !== 'depo') q = q.parent;
    if (q?.name === 'zemin') {
      // the floor only darkens the page colour, so the scene has no edge
      o.material = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { h: { value: zemin }, ...soluk },
        vertexShader: 'attribute vec2 uv1; varying vec2 u; varying float dx; void main() { u = uv1; dx = (modelMatrix * vec4(position, 1.0)).x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
        fragmentShader: SOLUK + 'uniform sampler2D h; varying vec2 u; varying float dx; void main() { float acik = max(texture2D(h, vec2(0.5, 0.93)).g, texture2D(h, vec2(0.5, 0.07)).g), g = clamp(1.0 - texture2D(h, u).g / acik - 0.05, 0.0, 1.0); vec2 k = smoothstep(0.0, 0.12, min(u, 1.0 - u)); gl_FragColor = vec4(vec3(0.13, 0.17, 0.17), g * 0.8 * k.x * k.y * (1.0 - solukluk(dx))); }' });
    } else {
      o.material = o.material.clone(); o.material.lightMap = isik; o.material.lightMapIntensity = isikGucu; o.material.envMap = cevre; o.material.envMapIntensity = o.material.metalness > 0.5 ? 1 : 0.12;
      o.material.onBeforeCompile = (g) => { // the read carton is a copy without this: it always stays
        Object.assign(g.uniforms, soluk);
        g.vertexShader = g.vertexShader.replace('#include <common>', '#include <common>\nvarying float dx;').replace('#include <project_vertex>', '#include <project_vertex>\ndx = (modelMatrix * vec4(transformed, 1.0)).x;');
        g.fragmentShader = g.fragmentShader.replace('#include <common>', `#include <common>\n${SOLUK} varying float dx;`).replace('#include <dithering_fragment>', '#include <dithering_fragment>\ngl_FragColor.rgb = mix(gl_FragColor.rgb, uSayfa, solukluk(dx));');
      };
    }
  });
  const tabelalar = Object.keys(RAF).map(tabela); sahne.add(depo, ...tabelalar);
  await nefes(); const etiketler = etiketBul(depo, HEDEF), et = etiketler[0]; document.documentElement.dataset.etiket = et.no;
  const koli = await koliAyir(depo, et); sahne.add(katman(koli.grup, KAHRAMAN));

  const goz = new THREE.PerspectiveCamera(20, 3164 / 1458, 0.05, 30); // what the phone sees, turned to portrait
  goz.position.set(et.m.x, et.m.y, et.m.z + et.w * 3); goz.up.set(-1, 0, 0); goz.lookAt(et.m);
  const hedef = new THREE.WebGLRenderTarget(2048, 944, { samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, type: THREE.HalfFloatType, anisotropy: 16 });

  await nefes(); await agir(); const tel = telefon(hedef.texture, cevre), B = 15, dik = new THREE.Group();
  tel.rotation.z = Math.PI / 2; dik.add(tel); dik.scale.setScalar(B);
  dik.position.set(et.m.x + 1.7, et.m.y - 0.1, 2.3); dik.rotation.set(-0.12, -0.38, 0, 'YXZ');
  const { ekran } = tel.userData; ekran.material.toneMapped = true; ekran.material.color.setScalar(1.25);
  const cizgi = (w, h, x, y, renk) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: renk, toneMapped: false })); m.position.set(x, y, 0.0044); dik.add(m); };
  const kx = 0.0325, ky = 0.0225, kl = 0.009, kk = 0.0012;
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { cizgi(kl, kk, sx * (kx - kl / 2), sy * ky, '#fff'); cizgi(kk, kl, sx * (kx - kk / 2), sy * (ky - kl / 2 + kk / 2), '#fff'); }
  cizgi(0.05, 0.0009, 0, -0.003, KEHRIBAR);

  // light fan from the back camera to the label
  dik.updateMatrixWorld(true);
  const uc = dik.localToWorld(new THREE.Vector3(-0.022, 0.058, -0.0045)), s = et.m.clone(); s.z += 0.006; s.y -= et.h * 0.05;
  const sol = s.clone(), sag = s.clone(); sol.x -= et.w * 0.62; sag.x += et.w * 0.62;
  const yel = new THREE.BufferGeometry().setFromPoints([uc, sol, sag]);
  yel.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 0.75, 1, 1, 1, 0.22, 1, 1, 1, 0.22], 4));
  const isin = new THREE.Mesh(yel, new THREE.MeshBasicMaterial({ color: KEHRIBAR, vertexColors: true, transparent: true, side: THREE.DoubleSide, depthWrite: false, toneMapped: false }));
  const iz = new THREE.Mesh(new THREE.PlaneGeometry(et.w * 1.24, 0.013), new THREE.MeshBasicMaterial({ color: KEHRIBAR, transparent: true, toneMapped: false })); iz.position.copy(s);
  sahne.add(dik, katman(isin, USTLUK), katman(iz, USTLUK));

  await nefes(); goz.layers.enableAll();
  await golgele(r, sahne, goz, hedef); await dokulariYukle(r, sahne);
  dik.visible = isin.visible = iz.visible = false;
  r.setClearColor('#dfe3e0', 1); r.setRenderTarget(hedef); r.clear(); r.render(sahne, goz); r.setRenderTarget(null); r.setClearColor(0, 0);
  dik.visible = isin.visible = iz.visible = true;

  // the frame around the label that is meant: four amber corners
  const secili = new THREE.Group(), sariMal = new THREE.MeshBasicMaterial({ color: KEHRIBAR, transparent: true, toneMapped: false, depthTest: false });
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const [w, h] of [[0.26, 0.045], [0.045, 0.26]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sariMal); m.position.set(x * (0.5 - w / 2), y * (0.5 - h / 2), 0); m.renderOrder = 4; secili.add(m); }
  sahne.add(katman(secili, USTLUK));
  const sec = (e, k) => { secili.position.copy(e.m); secili.position.z += 0.02; secili.scale.set(e.w * 1.35, e.h * 1.6, 1).multiplyScalar(1 + 0.5 * (1 - k)); };

  // ---- the film. `bak`: the point in the middle of the picture, `boy`: half its height in metres, sx sy its shift; `tel`: 1 the
  // phone of the opening, 2 close to the label, 0 none; `gece`: the warehouse is dark; `adr`: the address is shown; `lis`: the list is shown.
  const ACILIS = { bak: [3.5, 1.15, 0.6], boy: 2.75, sx: 0.18, sy: 0.01, dar: 0.02, enaz: 1.25, tel: 1, gece: 0, adr: 0, lis: 1 };
  const SAHNE = [ACILIS,
    { bak: [et.m.x + 0.42, et.m.y - 0.02, et.m.z + 0.3], boy: 0.82, sx: 0.15, sy: 0, dar: 0.02, enaz: 1.05, tel: 2, gece: 0, adr: 0, lis: 1, sol: [0.86, 0, 0] },
    { bak: [9.1, 1.2, 0.3], boy: 2.4, sx: 0.17, sy: 0.02, dar: 0.03, sol: [0, 0, 1], enaz: 1.2, tel: 0, gece: 0, adr: 1, lis: 0 },
    { bak: [et.m.x, et.m.y - 0.1, et.m.z], boy: 1.5, sx: 0.17, sy: -0.02, dar: 0.02, enaz: 1.1, tel: 0, gece: 1, adr: 1, lis: 0 },
    ACILIS,
    { bak: [1.8, 1.25, 0.3], boy: 2.5, sx: -0.25, sy: 0, dar: -0.29, enaz: 1.5, sol: [0, 1, 0], tel: 0, gece: 0, adr: 0, lis: 0 }];
  const YERLESTIR = 2, AKTAR = 4, yer = { ...ACILIS, tel: [dik.position.clone(), B, 0], isin: 1, sec: 0, gece: 0, cizgi: 0 };
  const TEL1 = dik.position.clone(), TEL2 = new THREE.Vector3(et.m.x + 0.6, et.m.y - 0.03, et.m.z + 0.95), KUCUK = 6.4;
  const kamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 80), bakis = new THREE.Vector3(-0.62, 0.62, 1).multiplyScalar(22), bak = new THREE.Vector3();
  const kadraj = (w, h) => {
    const dar = w < h, y = yer.boy * Math.max(1, (dar ? yer.enaz : 1.6) / (w / h)), x = y * w / h, sx = dar ? yer.darx : yer.sx, sy = dar ? darKayma(yer.dar, w, h) : yer.sy;
    kamera.position.copy(bak.set(...yer.bak)).add(bakis); kamera.lookAt(bak);
    Object.assign(kamera, { left: -x * (1 + 2 * sx), right: x * (1 - 2 * sx), top: y * (1 + 2 * sy), bottom: -y * (1 - 2 * sy) });
  };

  const maller = []; depo.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) maller.push([o.material, o.material.lightMapIntensity, o.material.envMapIntensity]); });
  const zeminMal = main.querySelector('.arka'), adres = main.querySelector('.adres'), okunan = main.querySelector('.okunan'), ACIK = [0xee, 0xf0, 0xec], KOYU = [0x0b, 0x1a, 0x19];
  let adresli = null;
  const adresYaz = (e) => { if (adresli === e) return; adresli = e; const [kod, y] = ETIKET[e.no]; adres.firstChild.textContent = e.no > 13 && dil === 'en' ? 'Cold room' : y; adres.lastChild.textContent = kod; };
  const raflar = etiketler.filter((e) => Math.abs(e.m.y - et.m.y) < 0.75);
  const film = (a, b, t) => {
    const A = SAHNE[a], B = SAHNE[b], x = 0.35 * t + 0.65 * t * t * (3 - 2 * t), canli = a === b && a === 1 && !sade.matches;
    yer.bak = A.bak.map((v, i) => kar(v, B.bak[i], x)); for (const n of ['boy', 'sx', 'sy', 'dar', 'enaz']) yer[n] = kar(A[n], B[n], x); yer.darx = kar(A === ACILIS ? 0.08 : 0, B === ACILIS ? 0.08 : 0, x);
    // the phone: close to the label and back in one move, otherwise it leaves to the right and comes from there
    const yakin = kar(+(A.tel === 2), +(B.tel === 2), x), disari = A.tel && B.tel ? 0 : A.tel ? ara(t, 0, 0.5) : B.tel ? 1 - ara(t, 0.5, 1) : 1, ikinci = A.tel && B.tel ? yakin : +((A.tel || B.tel) === 2);
    yer.tel = [TEL1.clone().lerp(TEL2, ikinci), kar(15, KUCUK, ikinci), disari]; yer.isin = disari ? 1 - kis(disari * 8) : 1;
    yer.cizgi = canli ? 0.32 * Math.sin(performance.now() / 420) : 0;
    yer.gece = kar(A.gece, B.gece, ara(t, 0.18, 0.7));
    soluk.uSoluk.value.fromArray([0, 1, 2].map((i) => kar(A.sol?.[i] ?? 0, B.sol?.[i] ?? 0, ara(t, 0.3, 0.75))));
    // the address follows the racks as they go by
    const adr = A.adr && B.adr ? (yer.gece > 0 ? Math.max(1 - ara(t, 0, 0.3), ara(t, 0.7, 1)) : 1) : A.adr ? 1 - ara(t, 0, 0.25) : B.adr ? ara(t, 0.12, 0.35) : 0;
    const bul = b === 3 && (a === 3 || t > 0.5) || a === 3 && t < 0.5, px = yer.bak[0] - (b === YERLESTIR && a !== b ? 0.2 : 0);
    const e = bul ? et : raflar.reduce((p, q) => (Math.abs(q.m.x - px) + 0.3 * Math.abs(q.m.y - 1.3) < Math.abs(p.m.x - px) + 0.3 * Math.abs(p.m.y - 1.3) ? q : p));
    yer.sec = a === b ? A.adr : A.adr || B.adr ? adr : 0; if (yer.sec) { sec(e, 1); adresYaz(e); }
    if (a === b && a === AKTAR && dokunulan) { sec(dokunulan, 1); yer.sec = 1; }
    adres.style.opacity = adr || ''; // the style sheet hides it
    okunan.style.opacity = A.lis && B.lis ? '' : A.lis ? 1 - ara(t, 0, 0.25) : B.lis ? ara(t, 0.75, 1) : 0;
    const renk = ACIK.map((v, i) => Math.round(kar(v, KOYU[i], yer.gece))); zeminMal.style.background = yer.gece ? `rgb(${renk.join(' ')})` : ''; soluk.uSayfa.value.fromArray(renk).divideScalar(255);
    main.toggleAttribute('data-gece', yer.gece > 0.5);
    if (a !== AKTAR && b !== AKTAR) bosalt();
    return canli ? {} : undefined;
  };
  /** The scanner light goes out and the phone leaves the frame; the carton stays on its shelf. */
  const uclar3 = yel.attributes.position, ucYeri = new THREE.Vector3(-0.022, 0.058, -0.0045), v3 = new THREE.Vector3();
  const yaklas = (k) => {
    const [p, olcek, disari] = yer.tel, acik = Math.max(0, 1 - k * 8) * yer.isin;
    isin.material.opacity = iz.material.opacity = acik; isin.visible = iz.visible = acik > 0; iz.position.y = s.y + et.h * yer.cizgi;
    dik.position.copy(p); dik.position.x += 4 * k * k + 6 * disari * disari; dik.scale.setScalar(olcek); dik.visible = disari < 1; dik.updateMatrixWorld(true);
    if (acik) { dik.localToWorld(v3.copy(ucYeri)); uclar3.setXYZ(0, v3.x, v3.y, v3.z); uclar3.setY(1, iz.position.y); uclar3.setY(2, iz.position.y); uclar3.needsUpdate = true; }
    const g = 1 - 0.93 * yer.gece; for (const [m, l, c] of maller) { m.lightMapIntensity = l * g; m.envMapIntensity = c * g; } for (const t of tabelalar) { const { x, y, z } = soluk.uSoluk.value, u = t.position.x; t.material.color.setScalar(1 - 0.75 * yer.gece); t.material.opacity = 1 - Math.max(x, u > 3.8 ? y : 0, u < 6.8 ? z : 0); }
    sariMal.opacity = yer.sec * (1 - k); secili.visible = sariMal.opacity > 0.01;
  };

  // The visitor's moment: cartons on the shelves can be scanned by touching them. What was read moves to the top of the list.
  let dokunulan = null, sira = 0; const ilkListe = [...okunan.children], adetler = new Map();
  const say = () => { adetler.clear(); for (const li of ilkListe) adetler.set(li.firstElementChild.textContent, { n: parseInt(li.lastElementChild.textContent), li }); }; say();
  const bosalt = () => { if (!dokunulan) return; dokunulan = null; sira = 0; say(); okunan.replaceChildren(...ilkListe); };
  const okut = (e) => {
    dokunulan = e; const [kod, y] = ETIKET[e.no], n = (adetler.get(kod)?.n ?? 0) + 1, li = document.createElement('li'); adetler.get(kod)?.li.remove(); adetler.set(kod, { n, li });
    for (const [tr, en] of [[kod], [y, y === 'Soğuk Oda' ? 'Cold room' : y], [`${n} adet`, `${n} pcs`]]) { const h = document.createElement('span'); h.textContent = dil === 'en' && en ? en : tr; if (en && en !== tr) Object.assign(h.dataset, { tr, en }); li.append(h); }
    okunan.prepend(li); while (okunan.children.length > 3) okunan.lastElementChild.remove();
    if (!sade.matches) li.animate({ opacity: [0, 1], translate: ['0 -12px', '0 0'] }, { duration: 260, easing: 'ease-out' });
    dispatchEvent(new CustomEvent('ciz', { detail: () => d }));
  };
  const isik2 = new THREE.Raycaster(), kutu = new THREE.Box3(), koliBul = (o) => {
    if (o.target.closest('a, button') || !main.querySelector('#aktar.acik')) return null;
    const c = main.getBoundingClientRect(); isik2.setFromCamera(new THREE.Vector2((o.clientX - c.left) / c.width * 2 - 1, 1 - (o.clientY - c.top) / c.height * 2), kamera);
    return etiketler.filter((e) => isik2.ray.intersectsBox(kutu.setFromCenterAndSize(e.m, v3.set(e.w * 1.9, e.h * 2, 0.05)))).sort((p, q) => q.m.z - p.m.z)[0] ?? null;
  };
  main.addEventListener('click', (o) => { if (o.target.closest('#okutucu')) okut(etiketler[++sira * 7 % etiketler.length]); else { const e = koliBul(o); if (e) okut(e); } });
  main.addEventListener('pointermove', (o) => { if (o.pointerType === 'mouse') main.style.cursor = koliBul(o) ? 'pointer' : ''; });

  const d = { sahne, kamera, kadraj, kahraman: { nesne: koli.grup, kutu: koli.boy }, yaklas, film, uclar: [0, AKTAR], yak: () => bosalt(), atik: [hedef, cevre] };
  return d;
}
