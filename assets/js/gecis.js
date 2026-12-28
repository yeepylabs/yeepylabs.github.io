// One continuous move between two worlds. `ciz(alt, ust, t)` is a pure function of t: 0 is `alt` at rest, 1 is `ust` at rest.
// Going back plays the same line towards 0, so nothing here knows about direction; the pace belongs to `gezinme.js`.
// What the visitor sees: one calm camera path from the one resting picture to the other. The light of the old world goes down,
// a long studio strip glides over the object, and the light of the new world comes up behind it, softly, across the window.
import * as THREE from 'three';
import { DOKUNMATIK, GECISTE, hafif, hareketOrani, isindir, KAHRAMAN, oran, ORTAM, parla, tuvalBoyu, USTLUK, zayif } from './cekirdek.js';

const Y = new THREE.Vector3(0, 1, 0), Z = new THREE.Vector3(0, 0, 1);

/** 0 before a, 1 after b, smooth in between. */
export const ara = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return x * x * x * (x * (x * 6 - 15) + 10); };
/** The same with livelier ends, for the camera: the pace already eases them. */
const yol = (t, a, b) => { const x = Math.min(1, Math.max(0, (t - a) / (b - a))); return 0.35 * x + 0.65 * x * x * (3 - 2 * x); };

export const BEKLE = 0.3; // the sweep needs both worlds: until the other one is loaded, t stays below this (or above 1 - this)

/** Everything that happens on the line, in one place. */
const evre = (t) => ({
  git: yol(t, 0, 1 - BEKLE), gel: yol(t, BEKLE, 1),                    // camera: leaves one picture, arrives at the other
  altYazi: t / 0.16, altIsik: 1 - ara(t, 0.05, 0.38), altOda: ara(t, 0.03, 0.34),
  supur: Math.min(1, Math.max(0, (t - BEKLE) / (1 - 2 * BEKLE))),
  altSerit: ara(t, 0.12, 0.32) * (1 - ara(t, 0.38, 0.55)), ustSerit: ara(t, 0.4, 0.5) * (1 - ara(t, 0.54, 0.7)), kay: (t - 0.44) / 0.3,
  ustIsik: ara(t, 0.55, 0.8), ustOda: 1 - ara(t, 0.57, 0.95), ustYazi: (t - 0.87) / 0.12,
});

// ---- full-screen helpers: they write clip coordinates directly
const duz = new THREE.Camera(), ekran = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), TAM = 'void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }';
ekran.frustumCulled = false;
const bas = (r, m) => { ekran.material = m; r.render(ekran, duz); };

/** Lets the page behind the canvas show through as the room goes dark. */
const sondur = new THREE.ShaderMaterial({ vertexShader: TAM, fragmentShader: 'uniform float k; void main() { gl_FragColor = vec4(0.0, 0.0, 0.0, k); }', uniforms: { k: { value: 0 } },
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.OneMinusSrcAlphaFactor });

/**
 * Lays the finished picture of `alt` over that of `ust` along a very wide soft edge. It is a copy of what the canvas itself has
 * drawn, so colours and smooth edges stay those of the resting page. The page colour of `alt` is part of its picture: the real
 * page behind the canvas is already the one of `ust`. Only one copy: on a phone each one costs as much as a small world.
 */
const birlestir = new THREE.ShaderMaterial({ vertexShader: TAM, depthTest: false, depthWrite: false, toneMapped: false, transparent: true,
  blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  uniforms: { a: { value: null }, boy: { value: new THREE.Vector2() }, yon: { value: new THREE.Vector2() }, egim: { value: new THREE.Vector2() }, orta: { value: 0.55 }, s: { value: 0 }, fon: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] } },
  fragmentShader: `uniform sampler2D a; uniform vec2 boy, yon, egim; uniform float s, orta; uniform vec3 fon[3];
    void main() {
      vec2 p = gl_FragCoord.xy / boy; vec4 x = texture2D(a, p);
      float e = egim == vec2(0.0) ? length(vec2((p.x - 0.5) / 0.9, (1.0 - p.y) / 0.6)) // the page of the home world: radial-gradient(90% 60% at 50% 0%, …)
        : clamp(dot(p - 0.5, egim) + 0.5, 0.0, 1.0);                                   // linear-gradient(…)
      vec3 f = e < orta ? mix(fon[0], fon[1], e / orta) : mix(fon[1], fon[2], min(1.0, (e - orta) / (1.0 - orta)));
      const float EN = 0.95;                                        // width of the edge; the window is 1
      float yer = dot(p - 0.5, yon) / (abs(yon.x) + abs(yon.y)) + 0.5, k = clamp((s * (1.0 + EN) - yer) / EN, 0.0, 1.0);
      k = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
      float tane = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5; // hides steps in the dark
      gl_FragColor = vec4(max((x.rgb + f * (1.0 - x.a)) * (1.0 - k) + tane / 255.0, 0.0), 1.0 - k); // the blending adds k times what is there
    }` });
/** Asks for the shaders of the two, which the first move would wait for. One for all worlds: they are not tone mapped. */
export const maskeDerle = (r) => { for (const m of [sondur, birlestir]) { ekran.material = m; r.compile(ekran, duz); } };

let kopya = null, kopyasi = null; // the texture; the world it shows and the moment, if it may be used once more
/** A copy of the canvas. `isinma`: a warm-up at rest makes it in the size of the coming move, not of the canvas as it is now. */
function kopyala(r, isinma) {
  const c = r.domElement, [w, h] = tuvalBoyu(), o = isinma && hareketOrani(GECISTE.iner), width = isinma ? Math.floor(w * o) : c.width, height = isinma ? Math.floor(h * o) : c.height;
  if (kopya?.image.width !== width || kopya.image.height !== height) { kopya?.dispose(); kopya = new THREE.FramebufferTexture(width, height); }
  r.copyFramebufferToTexture(kopya); return kopya;
}

// ---- camera. A picture is described from the object's own front face, in widths of the object, so it fits every world:
// q rotation, h height of the view, x y place of the object, f angle, sx sy shift of the lens.
const kam = new THREE.PerspectiveCamera(), m4 = new THREE.Matrix4();
const eksen = (q) => [new THREE.Vector3(1, 0, 0), Y.clone(), Z.clone()].map((v) => v.applyQuaternion(q));

function yuz({ nesne, kutu }) {
  nesne.updateWorldMatrix(true, false);
  return { C: nesne.localToWorld(new THREE.Vector3(0, 0, kutu.z / 2)), Q: nesne.getWorldQuaternion(new THREE.Quaternion()) };
}

/** The resting picture of a world. */
function duran(d, w, h) {
  if (d.duran?.w === w && d.duran.h0 === h) return d.duran;
  d.yaklas?.(0, 1); d.kadraj(w, h); const k = d.kamera; k.updateProjectionMatrix();
  const { C, Q } = yuz(d.kahraman), [sag, ust, geri] = eksen(k.quaternion), v = C.sub(k.position), D = -v.dot(geri), dik = k.isOrthographicCamera;
  const H = dik ? k.top - k.bottom : 2 * D * Math.tan(k.fov * Math.PI / 360);
  return d.duran = { w, h0: h, q: Q.invert().multiply(k.quaternion), h: H / d.kahraman.kutu.x, x: v.dot(sag) / H, y: v.dot(ust) / H, f: dik ? 0 : k.fov,
    sx: dik ? -(k.left + k.right) / 2 / (k.right - k.left) : -k.view.offsetX / w, sy: dik ? (k.top + k.bottom) / 2 / (k.top - k.bottom) : -k.view.offsetY / h };
}

const SAYI = ['x', 'y', 'f', 'sx', 'sy'];
function karistir(a, b, k) {
  if (k <= 0 || !b) return a; if (k >= 1 || !a) return b;
  const c = { q: a.q.clone().slerp(b.q, k), h: Math.exp(Math.log(a.h) * (1 - k) + Math.log(b.h) * k) };
  for (const n of SAYI) c[n] = a[n] + (b[n] - a[n]) * k;
  return c;
}

/** Closest point of the path: halfway between the two resting directions, so that neither side turns far. */
function yakin(a, b, w, h) {
  const yon = new THREE.Vector3(...a.bakis).normalize().add(new THREE.Vector3(...b.bakis).normalize()).normalize();
  return { q: new THREE.Quaternion().setFromRotationMatrix(m4.lookAt(yon, new THREE.Vector3(), Y)), h: ((1.6 * h / w) ** 6 + 0.95 ** 6) ** (1 / 6), x: 0, y: 0, f: 24, sx: 0, sy: 0 };
}

function kamera(d, p, w, h) {
  const { C, Q } = yuz(d.kahraman), q = Q.multiply(p.q), [sag, ust, geri] = eksen(q), f = Math.max(0.1, p.f), H = p.h * d.kahraman.kutu.x, D = H / 2 / Math.tan(f * Math.PI / 360);
  kam.quaternion.copy(q); kam.position.copy(C).addScaledVector(sag, -p.x * H).addScaledVector(ust, -p.y * H).addScaledVector(geri, D);
  Object.assign(kam, { fov: f, aspect: w / h, near: Math.max(d.kamera.near, D - d.kamera.far / 2), far: D + d.kamera.far / 2 });
  kam.setViewOffset(w, h, -p.sx * w, -p.sy * h, w, h);
  return kam;
}

// ---- drawing
/** `uzak`: 0 at rest, 1 fully away from it; `isik`: light on the object; `oda`: 1 when the room is dark; `serit`: the studio strip, `don`: the studio turned around the object. */
function dunyaCiz(r, d, w, h, { poz = null, uzak = 0, isik = 1, oda = 0, serit = 0, aci = 0, don = 0 } = {}) {
  r.toneMapping = d.ton; r.toneMappingExposure = d.poz;
  if (!d.karanlik) isik = 1; // a bright world is not dimmed: the sweep itself is its light
  d.hafif?.(hafif()); d.yaklas?.(uzak, isik);
  let k = d.kamera;
  if (poz) k = kamera(d, poz, w, h); else { d.kadraj(w, h); k.updateProjectionMatrix(); }
  d.gorulen?.(k); // a world that leaves out what lies outside the picture
  // the studio travels with the camera, otherwise metal turns black as we go around it
  if (d.kahraman) d.sahne.environmentRotation.setFromQuaternion(k.quaternion.clone().multiply(d.kamera.quaternion.clone().invert()).multiply(new THREE.Quaternion().setFromAxisAngle(Y, don)));
  if (!d.karanlik) { k.layers.enableAll(); r.render(d.sahne, k); return; } // in one piece, so its sun and shadows reach everything
  if (oda < 1) {
    k.layers.set(ORTAM); r.render(d.sahne, k);
    if (oda > 0) { sondur.uniforms.k.value = oda; bas(r, sondur); }
  }
  if (!d.kahraman) return;
  k.layers.set(KAHRAMAN); r.toneMappingExposure = d.poz * isik; r.render(d.sahne, k);
  if (serit > 0) {
    // the strip stands where the front face mirrors it to the camera and moves past that point
    const { C, Q } = yuz(d.kahraman), [, dik, on] = eksen(Q), z = C.sub(k.position).normalize().reflect(on).applyAxisAngle(dik, aci), x = dik.clone().applyAxisAngle(on, -0.3).cross(z).normalize(); // leaning a little, as a lamp on a stand
    r.toneMappingExposure = d.poz * serit;
    parla(d, new THREE.Quaternion().setFromRotationMatrix(m4.makeBasis(x, z.clone().cross(x), z))); r.render(d.sahne, k); parla(d, null);
  }
  r.toneMappingExposure = d.poz;
  if (uzak < 1) { k.layers.set(USTLUK); r.render(d.sahne, k); }
}

export function boyut(r) {
  const [w, h] = tuvalBoyu(), s = r.getSize(new THREE.Vector2());
  if (r.getPixelRatio() !== oran()) r.setPixelRatio(oran());
  if (s.x !== w || s.y !== h) r.setSize(w, h, false);
  return [w, h];
}

export function dur(r, d, ek) { const [w, h] = boyut(r); r.clear(); dunyaCiz(r, d, w, h, ek); }

/**
 * The light of a language change on the object at rest: the strip on dark worlds, in the direction of the text, and turning
 * reflections in a bright metal world. An object lit by its own studio is bright already and needs less of the strip.
 */
export function isikGecir(r, d, p) {
  if (d.parilti) dur(r, d, { serit: 16 * p * p * (1 - p) * (1 - p) * (d.sahne.environment ? 0.28 : 1), aci: 0.7 * (p - 0.5) * Math.sign(d.yon[0]) });
  else if (d.sahne.environment) dur(r, d, { don: -0.45 * Math.sin(Math.PI * p) ** 2 });
  else return false;
  return true;
}

/** `alt` and `ust` are { bicim, dunya, main }; `dunya` and `main` may still be missing on the side the sweep has not reached. */
export function ciz(r, alt, ust, t, ek = 0, isinma = false) {
  if (alt.dunya && alt.dunya === ust.dunya) { ayniDunya(r, alt, ust, t); return; }
  const [w, h] = boyut(r), e = evre(t), A = alt.dunya, B = ust.dunya, s = A && B ? e.supur : Math.round(e.supur);
  const poz = karistir(karistir(A && duran(A, w, h), yakin(alt.bicim, ust.bicim, w, h), e.git), B && duran(B, w, h), e.gel);
  // while waiting for a download the camera keeps breathing; at both ends this is gone
  const nefes = Math.sin(ek * 3) * e.git * (1 - e.gel), yol = { ...poz, q: new THREE.Quaternion().setFromAxisAngle(Y, 0.12 * nefes).multiply(poz.q) };
  const ortak = { poz: t > 0 && t < 1 ? yol : null, aci: 0.34 * e.kay + 0.2 * nefes };
  isindir(isinma); r.clear();
  // A weak phone cannot draw two worlds in one frame: the one that goes is drawn in every other, in between its last copy is good enough
  const eski = zayif() && !isinma && s > 0 && s < 1 && kopyasi?.d === A && Math.abs(kopyasi.t - t) < 0.03 && kopya.image.width === r.domElement.width && kopya.image.height === r.domElement.height;
  if (s < 1 && !eski) dunyaCiz(r, A, w, h, { ...ortak, uzak: e.git, isik: e.altIsik, oda: e.altOda, serit: e.altSerit });
  if (s > 0 && s < 1 && !eski) { birlestir.uniforms.a.value = kopyala(r, isinma); r.clear(); }
  kopyasi = s > 0 && s < 1 && !eski && !isinma ? { d: A, t } : null;
  if (s > 0) dunyaCiz(r, B, w, h, { ...ortak, uzak: 1 - e.gel, isik: e.ustIsik, oda: e.ustOda, serit: e.ustSerit });
  if (s > 0 && s < 1) {
    const u = birlestir.uniforms; u.boy.value.set(r.domElement.width, r.domElement.height); u.yon.value.set(...B.yon); u.s.value = s;
    u.fon.value.forEach((v, i) => { const c = new THREE.Color(A.fon[i] ?? A.fon[0]).convertLinearToSRGB(); v.set(c.r, c.g, c.b); });
    if (A.fonAci) { // the angle and length of a CSS gradient line
      const q = A.fonAci[0] * Math.PI / 180, x = w * Math.sin(q), y = h * Math.cos(q); u.egim.value.set(x, y).divideScalar(Math.abs(x) + Math.abs(y));
    } else u.egim.value.set(0, 0);
    u.orta.value = A.fonAci?.[1] ?? 0.55;
    bas(r, birlestir);
  }
  isindir(false);
  if (alt.main) yazi(alt.main, 1 - e.altYazi, -10);
  if (ust.main) { ust.main.style.visibility = s > 0 ? '' : 'hidden'; yazi(ust.main, e.ustYazi, 16); }
}

/** From a state of the home page to the product's own page: the picture is the same, the light passes over it once and the text changes. */
function ayniDunya(r, alt, ust, t) {
  if (!isikGecir(r, alt.dunya, t)) dur(r, alt.dunya);
  if (!alt.main || !ust.main) return;
  const ayni = (el, l) => el.matches('h1, h2, .ust-ad, .dil') && l.some((x) => x.matches('h1, h2, .ust-ad, .dil')&& x.textContent === el.textContent);
  const a = satir(alt.main), b = satir(ust.main); // what stands on both pages in the same place stays: one takes over from the other unseen
  ust.main.style.visibility = '';
  yazi(alt.main, 1 - t / 0.4, -10, (el) => (ayni(el, b) ? Number(t < 0.5) : null));
  yazi(ust.main, (t - 0.5) / 0.45, 16, (el) => (ayni(el, a) ? Number(t >= 0.5) : null));
}

// ---- text: line after line, a short way and never scaled
// not `.adres`: its world shows and hides it (`stok.js`)
const SATIR = '.arka > *, .ust > *, h1, h2, .on p:not(.adres), .on tr, .dugme, .ikinci, .lamba, .urunler a, .on li, .duraklar', satirlar = new WeakMap();
/** The lines on screen: not those in other states of a film. */
const satir = (main) => { if (!satirlar.has(main)) satirlar.set(main, [...main.querySelectorAll(SATIR)].filter((el) => { const h = el.closest('.hal'); return !h || h === main || h.classList.contains('acik'); })); return satirlar.get(main); };

/**
 * A phone paints the whole text again for every frame in which a line fades (10 ms). As the place in a stopped animation the same
 * values only move finished pictures of the lines; nothing is scaled, so they stay sharp. `y`: 0 hidden … 1 in its place, `null`: as in the style sheet.
 */
const canlar = new WeakMap();
function canlandir(el, y, yol) {
  if (el.ikizi) canlandir(el.ikizi, y, yol); // its twin in the other language, while that is changing
  let c = canlar.get(el); if (y === null) { if (c) { c.a.cancel(); canlar.delete(el); } return; }
  if (c?.yol !== yol) { // by whole pixels of the screen: a line that stands between two of them is painted again
    const n = Math.max(1, Math.round(Math.abs(yol) * devicePixelRatio)), kareler = { opacity: [0, 1], ...(yol && { translate: [`0 ${Math.sign(yol) * n / devicePixelRatio}px`, '0 0'], easing: `steps(${n})` }) };
    if (c) c.a.effect.setKeyframes(kareler); else { c = { a: el.animate(kareler, { duration: 1000, fill: 'both' }) }; c.a.pause(); canlar.set(el, c); }
    c.yol = yol;
  }
  if (c.y !== y) c.a.currentTime = (c.y = y) * 1000;
}

const yolu = (el, yol) => (el.parentNode.classList.contains('arka') ? 0 : yol);
/** The pictures of the lines on screen, before a move takes them away: made all at once they would hold up its first frames. */
export function yaziHazirla(main) { for (const el of satir(main)) canlandir(el, 1, yolu(el, -10)); satirlar.delete(main); } // another state of its film may be on screen when it is asked for next
/** The lines of `main` in their place. A phone keeps their pictures for the next move. */
export function yaziDur(main) { if (DOKUNMATIK) { yazi(main, 1, -10); satirlar.delete(main); } else temizle(main); }

/** A page has arrived: like `temizle`, but on a phone the lines keep the pictures of the move. Made anew they would hold up the next one. */
export function yaziKal(main, haller) {
  if (!DOKUNMATIK) { temizle(main); haller.forEach(temizle); return; }
  for (const h of haller) if (!h.classList.contains('acik')) temizle(h);
  satirlar.delete(main); for (const el of [main, ...satir(main)]) for (const p of ['visibility', 'opacity', 'translate']) el.style.removeProperty(p);
  yaziHazirla(main);
}

/** `k`: 0 nothing, 1 everything; `yol`: pixels the lines come from (or go to); `sabit(el)`: 0 or 1 for a line that does not take part. */
export function yazi(main, k, yol, sabit) {
  const l = satir(main), SIRA = 0.5; // share of the time given to the lines starting one after another
  l.forEach((el, i) => {
    const s = sabit?.(el) ?? null; if (s !== null) { canlandir(el, null); el.style.opacity = s ? '' : '0'; return; }
    const x = Math.min(1, Math.max(0, (k - SIRA * i / Math.max(1, l.length - 1)) / (1 - SIRA))), y = 1 - (1 - x) ** 3;
    if (DOKUNMATIK) { if (x > 0 || canlar.has(el)) canlandir(el, y, yolu(el, yol)); el.style.visibility = x > 0 ? '' : 'hidden'; return; } // a picture for each line that shows, made when it comes
    el.style.opacity = x < 1 ? y.toFixed(4) : '';
    if (!el.parentNode.classList.contains('arka')) el.style.translate = x < 1 ? `0 ${((1 - y) * yol).toFixed(2)}px` : ''; // the background is placed with it
    el.style.visibility = x > 0 ? '' : 'hidden';
  });
}

/** Removes everything `ciz` has set on a page. */
export function temizle(main) {
  for (const el of [main, ...satir(main)]) { canlandir(el, null); for (const p of ['visibility', 'opacity', 'translate']) el.style.removeProperty(p); }
  satirlar.delete(main);
}
