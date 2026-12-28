// FastCNC+ "Atölye": the real toolpath cuts the billet here, in the browser. Units are millimetres.
import * as THREE from 'three';
import { al, darKayma, model as modelAl, perspektif, rastgele, renk } from '../cekirdek.js';
import { ara } from '../gecis.js';
import { studyo } from '../studyo.js';
import { BASLIK, parcasi, tur, varsayilani, yuzey } from '../yuzey.js';
import { cizgiler, turler as kesimTurleri, kesimKur, saat } from './kesim.js';

const AN = 0.62;                               // the opening: how far into the last operation
const HIZ = 55;                                // millimetres of path per second while the cut plays by itself

// Curled chips, each with the time `dogum` at which the tool threw it. It lies on the surface as the height map (`kesim.js`) has it now,
// and is gone before that time, at a wall, and when the tool has cut that place again.
tur('talas', `${BASLIK} in vec3 position, normal; in float dogum; in mat4 instanceMatrix; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix; uniform mat3 normalMatrix;
  uniform sampler2D uSag, uSol; uniform vec4 uKutuk; uniform vec2 uT; uniform float uDuz, uBitis; out vec3 vP, vN, vD; out vec2 vUv;
  void main() {
    vec2 yeri = vec2(instanceMatrix[3].x, -instanceMatrix[3].z); ivec2 c = ivec2((yeri - uKutuk.xy) / 0.1 + 0.5), n = ivec2(uKutuk.zw) - 13;
    bool icerde = c.x > 12 && c.y > 12 && c.x < n.x && c.y < n.y; c = clamp(c, ivec2(12), n); bool solda = yeri.x < uDuz; vec4 yz = solda ? texelFetch(uSol, c, 0) : texelFetch(uSag, c, 0); float fark = 0.0;
    for (int i = 0; i < 4; i++) { ivec2 y = c + ivec2(i == 0 ? 12 : i == 1 ? -12 : 0, i == 2 ? 12 : i == 3 ? -12 : 0); fark = max(fark, abs((solda ? texelFetch(uSol, y, 0) : texelFetch(uSag, y, 0)).x - yz.x)); }
    float T = solda ? uT.x : uT.y, var = icerde && fark < 0.3 && yz.w < dogum ? smoothstep(0.0, 25.0, T - dogum) * smoothstep(0.0, 200.0, uBitis - T) : 0.0; // the finished part is clean
    vec4 yer = instanceMatrix * vec4(position * var, 1.0); yer.y += yz.x; vec4 p = modelViewMatrix * yer; vP = p.xyz; vD = (modelMatrix * yer).xyz; vUv = vec2(0.0); gl_Position = projectionMatrix * p;
    mat3 m = mat3(instanceMatrix); vN = normalize(normalMatrix * (m * (normal / vec3(dot(m[0], m[0]), dot(m[1], m[1]), dot(m[2], m[2])))));
  }`, parcasi('metalKesik'), () => varsayilani('metalKesik'));
export const turler = [...kesimTurleri, 'metal', 'metalKesik', 'duz', 'duzKesik', 'talas'];

const metal = (ortam, ton, puruz, ayar) => yuzey('metal', { ...ortam, uRenk: renk(ton), uPM: new THREE.Vector2(puruz, 1) }, ayar);

/**
 * Works out a three-flute end mill, tip at the origin, pointing up; the normals are those of three.js (`computeVertexNormals`). Only its
 * text is used, by a worker: on the page a phone would stand still for 400 ms, and the file of a worker would come after all models.
 */
const frezeHesabi = ({ data: { no, R, agiz } }) => {
  const T = 288, Z = 220, tan = Math.tan(38 * Math.PI / 180) / R, m = (T + 1) * (Z + 1), P = new Float32Array((m + 1) * 3), N = new Float32Array(P.length), I = new Uint32Array(T * Z * 6 + T * 3);
  let n = 0, k = 0;
  for (let j = 0; j <= Z; j++) {
    const y = agiz * j / Z, cikis = Math.max(0, (y - agiz * 0.82) / (agiz * 0.18));
    for (let i = 0; i <= T; i++) {
      const u = (i / T * 3) % 1;
      let q = u < 0.1 ? 1 : u < 0.16 ? 1 - (u - 0.1) * 1.2 : u < 0.8 ? 0.93 - 0.4 * Math.sin(Math.min(1, (u - 0.16) / 0.5) * Math.PI / 2) ** 1.4 : 0.53 + 0.47 * ((u - 0.8) / 0.2) ** 2.2;
      q += (1 - q) * cikis * cikis;
      const a = -(i / T) * Math.PI * 2 + y * tan;
      P[n++] = Math.cos(a) * R * q; P[n++] = y; P[n++] = Math.sin(a) * R * q;
      if (i < T && j < Z) { const c = j * (T + 1) + i; I.set([c, c + T + 1, c + 1, c + 1, c + T + 1, c + T + 2], k); k += 6; }
    }
  }
  P[n + 1] = 0.25;
  for (let i = 0; i < T; i++) { I.set([m, i, i + 1], k); k += 3; }
  for (let i = 0; i < I.length; i += 3) {
    const [a, b, c] = [I[i] * 3, I[i + 1] * 3, I[i + 2] * 3], ux = P[c] - P[b], uy = P[c + 1] - P[b + 1], uz = P[c + 2] - P[b + 2], vx = P[a] - P[b], vy = P[a + 1] - P[b + 1], vz = P[a + 2] - P[b + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    for (const d of [a, b, c]) { N[d] += x; N[d + 1] += y; N[d + 2] += z; }
  }
  for (let i = 0; i < N.length; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
  // every second corner both ways: a quarter of the triangles, for a picture that moves on a phone
  const A = new Uint32Array(T / 2 * (Z / 2) * 6 + T / 2 * 3), s = 2 * (T + 1); k = 0;
  for (let j = 0; j < Z; j += 2) for (let i = 0; i < T; i += 2) { const c = j * (T + 1) + i; A.set([c, c + s, c + 2, c + 2, c + s, c + s + 2], k); k += 6; }
  for (let i = 0; i < T; i += 2) { A.set([m, i, i + 2], k); k += 3; }
  postMessage({ no, P, N, I, A }, [P.buffer, N.buffer, I.buffer, A.buffer]);
};

/** The end mills, one for each [radius, length of the edge, whole length]. */
async function frezeler(ortam, olculer) {
  const metin = URL.createObjectURL(new Blob([`onmessage = ${frezeHesabi}`], { type: 'text/javascript' })), isci = new Worker(metin);
  try {
    const gelen = await new Promise((tamam, olmadi) => {
      const l = []; isci.onerror = () => olmadi(new Error('frezeHesabi'));
      isci.onmessage = ({ data }) => { l[data.no] = data; if (Object.keys(l).length === olculer.length) tamam(l); };
      olculer.forEach(([R, agiz], no) => isci.postMessage({ no, R, agiz }));
    });
    return olculer.map(([R, agiz, boy], i) => freze(ortam, gelen[i], R, agiz, boy));
  } finally { isci.terminate(); URL.revokeObjectURL(metin); }
}

function freze(ortam, { P, N, I, A }, R, agiz, boy) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setIndex(new THREE.BufferAttribute(I, 1));
  g.userData = { tam: g.index, az: new THREE.BufferAttribute(A, 1) };
  const m = metal(ortam, '#8f9298', 0.2, { side: THREE.DoubleSide });
  const sap = new THREE.Mesh(new THREE.CylinderGeometry(R, R, boy - agiz, 96, 1), m); sap.position.y = agiz + (boy - agiz) / 2;
  const o = new THREE.Group(); o.add(new THREE.Mesh(g, m), sap);
  return o;
}

/** Face mill: a dark steel body with bright inserts. */
function tarama(ortam, R) {
  const govde = metal(ortam, '#4a4d52', 0.38), uc = metal(ortam, '#c9a24a', 0.3);
  const o = new THREE.Group(), e = new THREE.Mesh(new THREE.LatheGeometry([[0, 1.5], [R - 5, 1.5], [R - 1.5, 5], [R - 1.5, 13], [R - 7, 22], [R * 0.55, 26], [R * 0.55, 60], [R * 0.45, 60], [R * 0.45, 110], [0, 110]].map((p) => new THREE.Vector2(...p)), 96), govde); o.add(e);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2, u = new THREE.Mesh(new THREE.BoxGeometry(8, 8, 2.6), uc); u.position.set(Math.cos(a) * (R - 4), 4, Math.sin(a) * (R - 4)); u.rotation.y = -a; o.add(u); }
  return o;
}

/** The chips, of aluminium: where and when the tool threw each of them. */
function talas(s, { ortak, uKutuk }, T0, ortam, duzlem) {
  const z = rastgele(21), P = [], I = [], S = 40, adet = 620, SON = 90;
  for (let i = 0; i <= S; i++) { const t = i / S, a = t * 5.2, q = 1 + t * 0.5, e = 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.15 + 0.05)) ** 0.5; P.push(Math.cos(a) * q, Math.sin(a) * q, t * 0.9 - e, Math.cos(a) * q * 1.04, Math.sin(a) * q * 1.04, t * 0.9 + e); if (i < S) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
  g.userData = { tam: g.index, az: new THREE.Uint16BufferAttribute(Array.from({ length: S / 4 }, (_, i) => [0, 1, 8, 1, 9, 8].map((k) => i * 8 + k)).flat(), 1) }; // for a picture that moves on a phone
  const { uSag, uSol, uT, uDuz } = ortak, dogum = new Float32Array(adet);
  const mal = yuzey('talas', { ...ortam, uSag, uSol, uT, uDuz, uKutuk, uBitis: s.son, uRenk: renk('#d5d7da'), uPM: new THREE.Vector2(0.28, 1), uDuz0: duzlem }, { side: THREE.DoubleSide });
  const m = new THREE.InstancedMesh(g, mal, adet), o = new THREE.Object3D(), bas = s.bas[1];
  for (let i = 0; i < adet; i++) {
    const ilk = i < SON; let T = ilk ? T0 - z() * 60 : bas + z() * (s.son - bas); if (!ilk && T > T0 - 700 && T <= T0) T = T0 + z() * (s.son - T0); // the opening keeps its own
    const { p, op } = s.an(T), a = z() * 6.283, R = [25, 8, 8, 6][op], b = 0.45 + z() * 0.65;
    o.position.set(p[0] + Math.cos(a) * (R + 1.5 + z() ** 1.7 * 34), b * 0.95, -p[1] - Math.sin(a) * (R + 1.5 + z() ** 1.7 * 34));
    o.rotation.set(z() * 6, z() * 6, z() * 6); o.scale.setScalar(b); o.updateMatrix(); m.setMatrixAt(i, o.matrix); dogum[i] = T;
  }
  g.setAttribute('dogum', new THREE.InstancedBufferAttribute(dogum, 1)); m.frustumCulled = false;
  return m;
}

export const bicim = { kutu: [94, 27, 74], bakis: [-0.46, 0.45, 0.76] };
export const fon = ['#b4babf', '#8d949b', '#5d646b'], fonAci = [180, 0.48], yon = [0, -1]; // `fon` repeats --fon in fastcnc.css

const kis = (x) => Math.min(1, Math.max(0, x)), kar = (a, b, k) => a + (b - a) * k, kar3 = (a, b, k) => a.map((x, i) => kar(x, b[i], k));
const sade = matchMedia('(prefers-reduced-motion: reduce)');

let cevre = null;
export async function kur(r, main) {
  cevre ??= studyo([
    [9, 4.5, -1, 6, -4, '#ffffff', 5],
    [1.6, 7, -7, 1.5, 2.5, '#eaf1ff', 7],
    [1.2, 6, 6, 1.5, 4.5, '#fff1de', 4.5],
    [5, 4, 1.5, 0.5, 9, '#c3cad2', 0.9],
    [6, 4, -8, 0.5, -6, '#aeb6bf', 0.9],
  ], '#454b52');
  const don = new THREE.Matrix3(), ortam = { uCevre: cevre, uDon: don };
  const [yol, { dugum: { parca: model } }, [em16, em12]] = await Promise.all([al('/assets/data/takimyolu.json').then((c) => c.json()), modelAl('parca', null), frezeler(ortam, [[8, 36, 110], [6, 30, 110]])]);
  const s = saat(yol), op = yol.operasyon.length - 1, ilk = yol.nokta.findIndex((p) => p[5] === op);
  let son = Math.round(ilk + (yol.nokta.length - 1 - ilk) * AN); while (yol.nokta[son][3] || yol.nokta[son][2] > -2) son--;
  const T0 = s.t[son], T3 = s.bas[1] + 90, nokta = yol.nokta[son];

  // Between two states a plane of light runs through the stock from left to right. What lies behind these planes (normal, constant) is not there: the billet, the model.
  const sahne = new THREE.Scene(), duzMetal = new THREE.Vector4(1, 0, 0, 1e3), duzModel = new THREE.Vector4(-1, 0, 0, 1e3);
  const kesim = kesimKur(r, yol, s, ortam, duzMetal), [x0, y0, taban, x1, y1] = yol.kutuk, orta = new THREE.Vector3((x0 + x1) / 2, taban / 2, -(y0 + y1) / 2);
  const parca = new THREE.Group(); parca.position.copy(orta); kesim.nesne.position.copy(orta).negate(); parca.add(kesim.nesne); // origin in the middle of the stock

  // the model inside the stock it will be cut from
  model.material = yuzey('metalKesik', { ...ortam, uRenk: renk('#39424b'), uPM: new THREE.Vector2(0.42, 0.15), uDuz0: duzModel }, { side: THREE.DoubleSide });
  model.position.set(2, -21, -2); // it lies 2 mm inside the stock and 1 mm below its top, and is 20 mm high
  const kutu = new THREE.BoxGeometry(x1 - x0, -taban, y1 - y0), cam = new THREE.Mesh(kutu, yuzey('metalKesik', { ...ortam, uRenk: renk('#dfe9f2'), uPM: new THREE.Vector2(0.06, 0), uOpak: 0.16, uDuz0: duzModel }, { transparent: true, depthWrite: false }));
  const kenarlar = new THREE.LineSegments(new THREE.EdgesGeometry(kutu), yuzey('duzKesik', { uRenk: renk('#f4f8fb'), uOpak: 0.75, uDuz0: duzModel }, { transparent: true }));
  cam.position.copy(orta); kenarlar.position.copy(orta); cam.renderOrder = 2;
  const cizgi = cizgiler(yol, s, duzModel), hayalet = new THREE.Group(); hayalet.add(model, cam, kenarlar, cizgi.nesne);
  // the frame of the plane
  const isikli = yuzey('duz', {}, { transparent: true }), cerceve = new THREE.Group(), D = y1 - y0 + 3, Y = -taban + 3;
  for (const [h, d, y, z] of [[0.3, D, Y / 2, 0], [0.3, D, -Y / 2, 0], [Y, 0.3, 0, D / 2], [Y, 0.3, 0, -D / 2]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.3, h, d), isikli); c.position.set(0, y, z); cerceve.add(c); }
  cerceve.position.copy(orta);

  const takimlar = { FM50: tarama(ortam, 25), EM16: em16, EM12: em12 }, takim = new THREE.Group(); takim.add(...Object.values(takimlar));
  const kirik = talas(s, kesim, T0, ortam, duzMetal);
  sahne.add(parca, hayalet, cerceve, takim, kirik);

  // ---- the film. `T`: time of the cut in this state, `tur`: raw stock being cut, or the model in it; `kod`: G-code is shown.
  const sahip = { canli: T3, sar: s.son }, hx = nokta[0], hz = -nokta[1], M = [47, -12, -37], uzak = (x, y, z, d) => { const l = Math.hypot(x, y, z); return [M[0] + x / l * d, M[1] + y / l * d, M[2] + z / l * d]; };
  const ACILIS = { k: [hx - 62, 62, hz + 104], b: [hx + 1, 1, hz], sx: 0.05, sy: 0.11, dar: 0.13, darx: 0.25, enaz: 1.6 }; // `dar`, `darx`: the shift in a narrow window, where the tool stands beside the text
  const SAHNE = [
    { ...ACILIS, tur: 1, kod: 1, T: () => T0 },
    { k: uzak(-0.5, 0.5, 0.74, 330), b: M, sx: 0.16, sy: 0.05, dar: 0.1, enaz: 1, tur: 0, kod: 0, T: () => 0 },
    { k: uzak(-0.16, 0.86, 0.5, 340), b: M, sx: 0.16, sy: 0.03, dar: 0.1, enaz: 1.15, tur: 0, kod: 0, T: () => s.son },
    { k: uzak(-0.42, 0.52, 0.76, 310), b: [47, -4, -37], sx: 0.17, sy: 0.12, dar: 0.12, darx: 0.05, enaz: 1.2, tur: 1, kod: 1, T: () => sahip.canli },
    { ...ACILIS, tur: 1, kod: 1, T: () => sahip.sar },
    { k: uzak(-0.62, 0.55, 0.68, 330), b: M, sx: -0.22, sy: 0, dar: -0.3, enaz: 1.3, tur: 1, kod: 0, T: () => s.son }];
  const CANLI = 3, SARILAN = 4, yer = { ...ACILIS, T: T0, sol: T0, sag: T0, duz: -1e3, kalk: 0 };
  const kamera = new THREE.PerspectiveCamera(24, 1, 1, 2000);
  const kadraj = (w, h) => { kamera.position.set(...yer.k); kamera.lookAt(...yer.b); const dar = w < h; perspektif(kamera, 24, dar ? yer.darx : yer.sx, dar ? darKayma(yer.dar, w, h) : yer.sy, dar ? yer.enaz : 1.6)(w, h); cizgi.u.uEkran.value.set(w, h); };
  const kalkik = (T) => Math.max(kis(1 - (s.son - T) / 60), s.an(T).kalk); // the finished part stands alone

  const liste = main.querySelector('#gkod'), satirlar = Array.from({ length: 8 }, (_, i) => { const e = document.createElement('li'); if (i === 5) e.className = 'simdi'; return e; }); liste.append(...satirlar);
  let yazili = -1;
  const kodYaz = (n) => { if (n === yazili) return; yazili = n; satirlar.forEach((e, i) => { e.textContent = yol.satir[n - 5 + i] ?? ''; }); };

  let sonKare = 0, nabiz = 0;
  const film = (a, b, t) => {
    const A = SAHNE[a], B = SAHNE[b], x = 0.35 * t + 0.65 * t * t * (3 - 2 * t), simdi = performance.now(), dt = sonKare ? Math.min(0.05, (simdi - sonKare) / 1000) : 0;
    const canli = a === b && (a === CANLI || a === 2) && !sade.matches; sonKare = canli ? simdi : 0;
    if (canli && a === CANLI) sahip.canli = Math.min(s.son, sahip.canli + dt * HIZ); else if (a !== CANLI && b !== CANLI) sahip.canli = T3; // it starts anew when the film has been somewhere else
    if (a !== SARILAN && b !== SARILAN && sahip.sar !== s.son) sarildi(s.son);
    Object.assign(yer, { k: kar3(A.k, B.k, x), b: kar3(A.b, B.b, x) }); for (const n of ['sx', 'sy', 'dar', 'darx', 'enaz']) yer[n] = kar(A[n] ?? 0, B[n] ?? 0, x);
    const TA = A.T(), TB = B.T(), gec = a !== b && (A.tur !== B.tur || (A.tur && TA !== TB)), k = gec ? ara(t, 0.2, 0.84) : 1, pay = a === 2 || b === 2 ? 30 : 3, duz = kar(x0 - pay, x1 + pay, k); // the lines of the path reach beyond the stock
    const metal = A.tur || B.tur, hayal = !A.tur || !B.tur; kesim.nesne.visible = kirik.visible = !!metal; hayalet.visible = hayal;
    yer.sol = B.tur ? TB : TA; yer.sag = A.tur ? TA : TB; yer.duz = gec ? duz : -1e3; if (!gec) yer.sol = yer.sag = TB;
    const birak = (d, solda, hepsi) => { d.x = solda ? -1 : 1; d.w = hepsi ? 1e3 : solda ? duz : -duz; };
    birak(duzMetal, !!B.tur, !gec || (A.tur && B.tur)); birak(duzModel, !B.tur, !gec || (!A.tur && !B.tur));
    const parla = gec ? ara(t, 0.16, 0.3) * (1 - ara(t, 0.74, 0.88)) : 0; kesim.ortak.uIsik.value = parla; isikli.uniforms.uOpak.value = parla; cerceve.visible = parla > 0.001; cerceve.position.x = duz;
    cizgi.u.uSon.value = a === 1 && b === 2 ? s.son * ara(t, 0.12, 0.96) : a === 2 || b === 2 ? s.son : 0;
    nabiz = a === 2 && b === 2 && canli ? (nabiz + dt * 900) % (s.son + 1500) : 0; cizgi.u.uNabiz.value = nabiz || -1e4;
    // the tool leaves along its own axis before the light comes, and turns down into the cut after it
    const ilkYari = t < 0.5, S = ilkYari ? A : B; yer.T = ilkYari ? TA : TB;
    yer.kalk = Math.max(S.tur ? kalkik(yer.T) : 1, gec ? (ilkYari ? ara(t, 0, 0.36) : 1 - ara(t, 0.66, 1)) : 0);
    liste.style.opacity = A.kod && B.kod ? '' : A.kod ? 1 - ara(t, 0, 0.24) : B.kod ? ara(t, 0.76, 1) : 0; liste.inert = !(A.kod && B.kod);
    kodYaz(s.an(yer.T).satir);
    return canli && !(a === CANLI && sahip.canli >= s.son) ? {} : undefined;
  };
  /** The tool leaves along its own axis, as a spindle does, and turns down into the cut on the way back. */
  const yaklas = (k) => {
    kesim.kes(yer.sol, yer.sag, yer.duz);
    const { p, op: no } = s.an(yer.T), ad = yol.operasyon[no].takim; for (const [n, o] of Object.entries(takimlar)) o.visible = n === ad;
    takim.position.set(p[0], p[2] + 130 * k * k + 260 * yer.kalk * yer.kalk, -p[1]); takim.rotation.y = 0.5 + 5 * k + 3 * yer.kalk + (yer.T - T0) * 0.35; takim.visible = yer.kalk < 0.999;
  };

  // The visitor's moment: the cut is wound forwards and backwards by hand.
  const kol = main.querySelector('#kesim'), sarildi = (T) => { sahip.sar = T; kol.value = Math.round(T / s.son * 1000); };
  kol.addEventListener('input', () => { sahip.sar = kol.valueAsNumber / 1000 * s.son; dispatchEvent(new CustomEvent('ciz', { detail: () => d })); });
  /** The picture moves on a phone: fewer triangles for the cut, the mills and the chips, all from the same corners. */
  const seyrek = []; takim.traverse((o) => { const { tam, az } = o.geometry?.userData ?? {}; if (az) seyrek.push([o.geometry, tam, az]); }); seyrek.push([kirik.geometry, kirik.geometry.userData.tam, kirik.geometry.userData.az]);
  let az = false; const hafif = (k) => { kesim.hafif(k); if (k !== az) { az = k; for (const [g, a, b] of seyrek) g.setIndex(k ? b : a); } };
  film(0, 0, 0);
  const hazirla = () => { kesim.kes(T0, s.son, -1e3); yaklas(0); }; // both maps of the cut are there from the start
  const d = { sahne, kamera, kadraj, kahraman: { nesne: parca, kutu: new THREE.Vector3(...bicim.kutu) }, don, hazirla, yaklas, film, hafif, gorulen: (k) => { if (kesim.nesne.visible) kesim.gorulen(k); }, uclar: [0, SARILAN], yak: () => sarildi(s.son), atik: kesim.atik };
  return d;
}
