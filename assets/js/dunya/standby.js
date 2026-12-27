// StandBy+ "Gece": bedside table, lamp on, phone on the magnetic stand lighting the wood in front of it.
import * as THREE from 'three';
import { darKayma, isikHaritasi,KAHRAMAN, katman, model, perspektif, resim, studyo, telefon } from '../cekirdek.js';
import { ara } from '../gecis.js';
import { kabinKur } from './kabin.js';
import { yolKur } from './yol.js';

const LAMBA = 2.3574 * Math.PI, EKRAN = 0.6631 * Math.PI, GUN = 2.2559 * Math.PI;

export const poz = 1.15;
export const bicim = { kutu: [0.1585, 0.075, 0.008], bakis: [0.24, -0.25, 0.94] };
export const fon = ['#000'], yon = [0.8, 0.6], karanlik = true;

const isikli = (renk, guc) => new THREE.Color(renk).multiplyScalar(EKRAN * guc);
const GECE = isikli('#ff2a14', 1.5); // light of the red night screen on the table

/**
 * The film, a day on the charger, one entry for each state: place of the camera, the point it looks at, angle, shift of the
 * picture (part of the window, up and left are negative; `dar` is the upward one in a narrow window), the lamp, the room as a
 * whole, the car, the daylight, the screen by day and by night, and the light the day screen throws on the table.
 * `enaz`: down to this ratio of the window the picture keeps its height, below it its width (1.6 unless given).
 */
const TEL = [0.05, 0.082, 0.03], KARANLIK = new THREE.Color(0, 0, 0), gunes = (renk, guc) => new THREE.Color(renk).multiplyScalar(guc);
const ACILIS = { k: [0.07, 0.08, 0.63], b: [-0.085, 0.09, 0], aci: 30, sx: 0, sy: -0.14, lamba: 1, oda: 1, yol: 0, gun: KARANLIK, ekran: 'panel-2130', gece: 'gece-2130', isi: isikli('#fff0dc', 2.2) };
const GECELEYIN = { ...ACILIS, ekran: 'panel-2300', gece: 'gece-2300' };
const SAHNE = [ACILIS,
  { k: [0.235, 0.135, 0.4], b: [0.03, 0.079, 0.02], aci: 28, sx: 0, sy: -0.09, lamba: 0, oda: 1, yol: 0, gun: gunes('#ff9468', 0.16), ekran: 'dogum-0700', gece: 'gece-2300', isi: isikli('#ff8436', 4) },
  { k: [0.05, 0.172, 0.392], b: TEL, aci: 28, sx: 0, sy: -0.1, lamba: 0, oda: 1, yol: 0, gun: gunes('#ffffff', 1), ekran: 'masa-1300', gece: 'gece-2300', isi: isikli('#cfd8ff', 0.8) },
  { k: [-0.03, 0.135, 0.44], b: [0.022, 0.082, 0.03], aci: 36, sx: 0, sy: -0.03, enaz: 0.8, lamba: 0, oda: 0, yol: 1, gun: KARANLIK, ekran: 'surus-1900', gece: 'gece-2300', isi: isikli('#cfe0ff', 1.6) },
  GECELEYIN,
  { ...GECELEYIN, sx: -0.47, dar: -0.36 }];
const MASA = 2, YOLDA = 3, GECEDE = 4, SAATLER = ['dogum-0640', 'dogum-0645', 'dogum-0650', 'dogum-0655', 'dogum-0700'];
const kar = (a, b, k) => a + (b - a) * k, kar3 = (a, b, k) => a.map((x, i) => kar(x, b[i], k));
const sade = matchMedia('(prefers-reduced-motion: reduce)');
const MEHTAP = new THREE.Color('#a3b6de').multiplyScalar(0.3);
const AY = 'const vec3 AY = vec3(0.72, 0.4, 0.57);'; // where the moonlight comes from, seen from the camera: the window on the right
const BATIS = new THREE.Color('#ff7a34'), kis = (x) => Math.min(1, Math.max(0, x)), yumusa = (x) => { const k = kis(x); return k * k * (3 - 2 * k); };

export async function kur(r, main) {
  const adlar = [...new Set([...SAHNE.flatMap((s) => [s.ekran, s.gece]), ...SAATLER, 'cam-1300'])];
  const [kabin, oda, lamba, ekran, gunluk, ...ekranlar] = await Promise.all([kabinKur(r), model('oda.glb'), ...['lamba', 'ekran', 'gun'].map((ad) => isikHaritasi(`oda-${ad}.webp`)), ...adlar.map((ad) => resim(`/assets/img/standby/${ad}.webp`))]);
  const doku = Object.fromEntries(adlar.map((ad, i) => [ad, ekranlar[i]]));
  const sahne = new THREE.Scene(); // the black behind it is the page
  const cevre = studyo(r, [
    [5, 4, -1.5, 1, -4, '#b98249', 0.8],
    [1.6, 4, -4.5, 1.5, 3, '#ffb870', 1.1],
    [0.5, 4, 2.6, 2.2, 4, '#9db2e0', 1.3],
    [9, 3, 0, -4, 2, '#5a2e16', 0.55],
  ], '#0b0705');
  const geceCevre = studyo(r, [ // the window on the right and the red screen
    [1.4, 5, 5, 1.5, 2, '#a3b6de', 0.5],
    [6, 2, 1, 5, -2, '#a3b6de', 0.05],
    [3, 1.2, 1.5, -1, 4, '#ff2a14', 0.25],
  ], '#010102');
  const gunCevre = studyo(r, [ // the window on the right by day, and the bright room
    [1.6, 3.2, 4.4, 1.6, 2, '#fff3e0', 2.4],
    [9, 5, -1, 1, 6, '#cfc5b6', 0.4],
    [9, 4, 0, -4, 2, '#6b4a33', 0.5],
  ], '#2a2622');
  // the light maps are added; the smooth sampling hides 8-bit steps in the dark
  const isik = { lamba: { value: new THREE.Color() }, ekran: { value: new THREE.Color() }, ekranHarita: { value: ekran }, gun: { value: new THREE.Color() }, gunHarita: { value: gunluk }, ay: { value: new THREE.Color() } };
  const ampul = new THREE.Color(1, 1, 1), yansiyan = [], abajur = new THREE.Box3();
  oda.updateMatrixWorld(true); // the box below is measured in the world
  oda.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === 'abajur' || o.parent.name === 'abajur') {
      abajur.expandByObject(o);
      // lit opal glass: brightest where the bulb is, softer towards the outline and the top
      o.material = new THREE.ShaderMaterial({ uniforms: { guc: { value: ampul }, ay: isik.ay, gun: isik.gun },
        vertexShader: 'varying vec3 n, g; varying float y; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; g = -p.xyz; y = (modelMatrix * vec4(position, 1.0)).y; gl_Position = projectionMatrix * p; }',
        fragmentShader: `uniform vec3 guc, ay, gun; varying vec3 n, g; varying float y; ${AY} void main() {
          float f = max(dot(normalize(n), normalize(g)), 0.0), k = mix(0.42, 1.0, pow(f, 0.8)) * mix(1.0, 0.5, smoothstep(0.185, 0.275, y));
          gl_FragColor = vec4(mix(vec3(0.8, 0.22, 0.03), vec3(1.7, 0.78, 0.22), k) * k * guc + ay * 0.07 * pow(max(dot(normalize(n), AY), 0.0), 1.5)
            + gun * vec3(0.27, 0.25, 0.21) * (0.18 + 0.6 * pow(max(dot(normalize(n), AY) * 0.8 + 0.2, 0.0), 1.3)), 1.0); // unlit opal glass by day: white, soft
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
      return;
    }
    const m = o.material = o.material.clone();
    m.lightMap = lamba; m.lightMapIntensity = 0; m.dithering = true;
    if (m.metalness > 0.5) { m.envMap = cevre; m.envMapIntensity = 1; yansiyan.push(m); }
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uLamba: isik.lamba, uEkran: isik.ekran, uEkranHarita: isik.ekranHarita, uGun: isik.gun, uGunHarita: isik.gunHarita, uAy: isik.ay });
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uLamba, uEkran, uGun, uAy; uniform sampler2D uEkranHarita, uGunHarita; ${AY}
        vec3 yumusak(sampler2D h, vec2 uv) {
          vec2 t = 1.0 / vec2(textureSize(h, 0)); vec3 c = vec3(0.0); float a = rand(gl_FragCoord.xy) * 6.2832;
          for (int i = 0; i < 12; i++) { float q = sqrt((float(i) + 0.5) / 12.0) * 2.2, b = a + float(i) * 2.39996; c += texture2D(h, uv + vec2(cos(b), sin(b)) * q * t).rgb; }
          return c / 12.0;
        }`).replace('#include <lights_fragment_maps>', `#include <lights_fragment_maps>
        vec3 lambali = yumusak(lightMap, vLightMapUv);
        irradiance += lambali * uLamba + yumusak(uEkranHarita, vLightMapUv) * uEkran;
        if (uGun.r > 0.0) irradiance += yumusak(uGunHarita, vLightMapUv) * uGun; // not read at all while it is dark
        // the moon has no map of its own: the root of the lamp map keeps the corners dark, and it fades away from the window
        irradiance += uAy * sqrt(lambali.g) * (0.25 + max(dot(normal, AY), 0.0)) * smoothstep(-0.7, 0.6, -vViewPosition.x);`);
    };
  });
  sahne.add(oda);
  const tel = telefon(doku['panel-2130'], cevre), { govde, cam, ekran: { material: goster } } = tel.userData;
  yansiyan.push(govde.material, cam.material);
  Object.assign(goster, doku); // kept on the material, so that they are uploaded and disposed of like the first picture
  // The screen: an old and a new pair of pictures, each by day and by night. `pay`: share of day and night; `dogum`: how far the
  // sun has risen on the old and the new one; `cam`: the turn to the glass theme, `camli`: which of the two has it.
  const yuzey = { uGun0: { value: null }, uGece0: { value: null }, uGun1: { value: null }, uGece1: { value: null }, uCamli: { value: doku['cam-1300'] },
    uSil: { value: 1 }, uPay: { value: new THREE.Vector2(1, 0) }, uDogum: { value: new THREE.Vector2() }, uCamliMi: { value: new THREE.Vector2() }, uCam: { value: 0 } };
  goster.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, yuzey);
    s.fragmentShader = s.fragmentShader.replace('#include <map_pars_fragment>', `#include <map_pars_fragment>
      uniform sampler2D uGun0, uGece0, uGun1, uGece1, uCamli; uniform float uSil, uCam; uniform vec2 uPay, uDogum, uCamliMi;
      // the sunrise of the app (Wake.kt), in display colours as the app draws it: a round light that climbs from below the screen
      vec3 gunDogumu(vec3 c, float l) {
        vec2 p = vec2((vMapUv.x - 0.5) * ${(3164 / 1458).toFixed(5)}, 1.0 - vMapUv.y - (1.25 - 0.45 * l)); float d = length(p) / (${(3164 / 1458).toFixed(5)} * (0.55 + 0.75 * l));
        vec4 a = vec4(1.0, 0.867, 0.627, 0.85), b = vec4(1.0, 0.561, 0.227, 0.7), e = vec4(0.659, 0.165, 0.078, 0.45), f = vec4(e.rgb, 0.0);
        vec4 k = d < 0.35 ? mix(a, b, d / 0.35) : d < 0.7 ? mix(b, e, (d - 0.35) / 0.35) : mix(e, f, min(1.0, (d - 0.7) / 0.3));
        vec3 s = sRGBTransferOETF(vec4(c, 1.0)).rgb; // the light lies behind the digits, which are white on black: their brightness is their cover
        return sRGBTransferEOTF(vec4(s + k.rgb * k.a * l * (1.0 - max(s.r, max(s.g, s.b))), 1.0)).rgb;
      }
      vec3 birEkran(sampler2D gun, sampler2D gece, float camli, float dogum) {
        vec3 g = texture2D(gun, vMapUv).rgb; if (dogum > 0.0) g = gunDogumu(g, dogum);
        g = mix(g, texture2D(uCamli, vMapUv).rgb, camli * smoothstep(0.0, 1.0, clamp((uCam * 1.5 - vMapUv.x) / 0.5, 0.0, 1.0)));
        return g * uPay.x + texture2D(gece, vMapUv).rgb * uPay.y;
      }`)
      .replace('#include <map_fragment>', `float kenar = clamp((uSil * 1.3 - vMapUv.x) / 0.3, 0.0, 1.0); // the old one goes dark before the new one comes, so they never lie on each other
        vec3 yeni = birEkran(uGun1, uGece1, uCamliMi.y, uDogum.y);
        diffuseColor.rgb *= uSil >= 1.0 ? yeni : birEkran(uGun0, uGece0, uCamliMi.x, uDogum.x) * smoothstep(0.5, 0.0, kenar) + yeni * smoothstep(0.5, 1.0, kenar);`);
  };
  sahne.add(katman(tel, KAHRAMAN));
  const kamera = new THREE.PerspectiveCamera(30, 1, 0.01, 700);
  const yol = yolKur(); sahne.add(yol.nesne, kabin.nesne);

  // What the film sets: `yer` is the present mixture of two entries of SAHNE.
  // `sil`: how far the screen of `yeni` has moved over that of `eski`, along a soft edge; `dogum`: the sunrise on the two of them.
  const yer = { ...ACILIS, kabin: 0, dar: ACILIS.sy, enaz: 1.6, gun: new THREE.Color(), eski: ACILIS, yeni: ACILIS, sil: 1, uyanik: 1, dogum: [0, 0] };
  const kadraj = (w, h) => { kamera.position.set(...yer.k); kamera.lookAt(...yer.b); const dar = w < h; perspektif(kamera, yer.aci, dar ? 0 : yer.sx, dar ? darKayma(yer.dar, w, h) : yer.sy, yer.enaz)(w, h); };
  tel.position.set(...TEL); tel.rotation.x = -14 * Math.PI / 180; let sonKare = 0;
  /** The film from state `a` to `b`, a function of t; only the road also knows the time. Returns what `dur` needs besides. */
  const film = (a, b, t) => {
    // Always a <= b (film.js), so the day only runs forward: `biner` into the car, `iner` out of it. The phone never leaves its place
    // (user, 2026-12-24), only the world around it changes. A far jump follows the same rules as a neighbour.
    const A = SAHNE[a], B = SAHNE[b], x = 0.35 * t + 0.65 * yumusa(t), sabah = b === 1 && a !== 1, biner = !A.yol && !!B.yol, iner = !!A.yol && !B.yol;
    const sil = a === b ? 1 : iner ? +(t >= 0.5) : sabah ? ara(t, 0.12, 0.46) : biner ? ara(t, 0.26, 0.7) : ara(t, 0.2, 0.72); // at once while the screen sleeps
    Object.assign(yer, { k: kar3(A.k, B.k, x), b: kar3(A.b, B.b, x), aci: kar(A.aci, B.aci, x), sx: kar(A.sx, B.sx, x), sy: kar(A.sy, B.sy, x), dar: kar(A.dar ?? A.sy, B.dar ?? B.sy, x), enaz: kar(A.enaz ?? 1.6, B.enaz ?? 1.6, x), eski: A, yeni: B, sil, uyanik: 1 });
    const sirayla = (n, gider, gelir) => (A[n] === B[n] ? A[n] : A[n] ? 1 - ara(t, ...gider) : ara(t, ...gelir));
    yer.lamba = sirayla('lamba', [0, 0.5], [0.42, 1]); tel.position.set(...TEL); // the road shakes it a little, below
    // room and car are never seen together; the road comes before the cabin around it, and stays a little longer
    yer.oda = sirayla('oda', [0.08, 0.44], [0.46, 1]); yer.yol = sirayla('yol', [0.1, 0.44], [0.46, 0.82]); yer.kabin = sirayla('yol', [0, 0.34], [0.6, 1]);
    yer.dogum = [a === 1 ? 1 : 0, b === 1 ? (sabah ? kis((t - 0.42) / 0.54) : 1) : 0]; // twenty minutes: 06:40 comes up dark, 07:00 stands in full light
    yer.gun.copy(A.gun).lerp(B.gun, x);
    if (A.gun.r > 0 && B.gun.r === 0) { // the sun sets, as bright as it was; into the car the room itself goes dark
      yer.gun.copy(BATIS).multiplyScalar(A.gun.r).lerp(A.gun, 1 - ara(t, 0, biner ? 0.28 : 0.42)); if (!biner) yer.gun.multiplyScalar(1 - ara(t, 0.14, 0.66));
    }
    main.toggleAttribute('data-gun', yer.gun.g * yer.oda > 0.3); // the wall is bright: dark text at the top
    let isilti; // the dark glass mirrors a strip of light, as in a page change
    if (biner) isilti = { serit: 0.5 * ara(t, 0.14, 0.36) * (1 - ara(t, 0.46, 0.6)), aci: 1.3 * (t - 0.37) };
    else if (iner) { // the screen sleeps in between and wakes up red
      yer.uyanik = 1 - ara(t, 0.12, 0.4) + ara(t, 0.76, 0.97);
      isilti = { serit: 0.5 * ara(t, 0.28, 0.44) * (1 - ara(t, 0.72, 0.92)), aci: 0.8 * (t - 0.56) };
    }
    camda(a, b, t);
    const yakin = t < 0.04 ? a : t > 0.96 ? b : -1, uc = yakin === 0 || yakin === GECEDE; // the switch works from there on
    if (uc) { durak = yakin; delete main.dataset.film; otur(); } else { main.dataset.film = ''; filmde(a, b, t); }
    if (yer.yol < 0.001) { sonKare = 0; return isilti; }
    const n = performance.now(); if (!sade.matches) yol.sur(sonKare ? Math.min(0.05, (n - sonKare) / 1000) : 0); sonKare = n;
    yol.lambalar(kabin.lambalar);
    const s = yol.u.yol.value, sars = sade.matches ? 0 : 0.00028 * yer.kabin; // the road shakes the car a little, and the phone with it
    kabin.nesne.position.set(sars * 0.5 * Math.sin(s * 0.61), sars * (Math.sin(s * 0.83) + 0.6 * Math.sin(s * 1.97 + 1)), 0); tel.position.add(kabin.nesne.position);
    const f = yol.evre(), gecen = biner ? ara(t, 0.6, 0.9) : iner ? 1 - ara(t, 0.04, 0.28) : 1; // a street lamp goes by: its reflection glides over metal and glass
    return gecen > 0 ? { serit: 0.55 * gecen * Math.sin(Math.PI * f) ** 2, aci: 0.9 * (f - 0.5) } : isilti; // one strip at a time: they change places while both are dark
  };

  // The visitor's moment. `hal` runs from 1 (lamp on, day screen) to 0 (lamp off, red night screen); the screen follows the lamp.
  // The film opens with the lamp on and its night is dark; `secim` holds that for both evenings, until the visitor uses the switch.
  const hal = { lamba: 1, ekran: 1 }, secim = { 0: 1, [GECEDE]: 0, get [GECEDE + 1]() { return this[GECEDE]; } }; let durak = 0, oynuyor = false, once = 0, tur = 0, fark = null;
  /** The phone stays on its stand; its screen falls asleep and wakes up, and the light it throws on the table goes with it. */
  const yaklas = (_, guc) => {
    const l = hal.lamba, gun = yumusa(hal.ekran * 2 - 1), kirmizi = yumusa(1 - hal.ekran * 2);
    ampul.setRGB(l ** 1.2, l ** 1.8, l ** 3); // a filament turns red as it cools
    const film = yer.lamba * yer.oda; if (film < 1) ampul.multiply(new THREE.Color(film ** 1.1, film ** 1.35, film ** 1.8)); // dimmed by the film: warmer as it goes down
    isik.lamba.value.copy(ampul).multiplyScalar(LAMBA * 0.62);
    isik.ay.value.copy(MEHTAP).multiplyScalar((1 - l) * yer.oda);
    isik.gun.value.copy(yer.gun).multiplyScalar(GUN * yer.oda);
    // four studios for the metal; where two of them are equally strong they are dark, so nobody sees them change places
    const [ilk, iki] = [[cevre, l * film], [gunCevre, yer.gun.r * yer.oda], [geceCevre, kirmizi * yer.oda], [kabin.cevre, 0.8 * yer.kabin]].sort((x, y) => y[1] - x[1]);
    for (const m of yansiyan) { m.envMap = ilk[0]; m.envMapIntensity = ilk[1] - iki[1]; }
    const { eski, yeni, dogum } = yer, resmi = (s, d) => doku[d > 0 || s === SAHNE[1] ? SAATLER[Math.floor(d * 4 + 1e-6)] : s.ekran];
    yuzey.uGun0.value = resmi(eski, dogum[0]); yuzey.uGece0.value = doku[eski.gece]; yuzey.uGun1.value = resmi(yeni, dogum[1]); yuzey.uGece1.value = doku[yeni.gece];
    yuzey.uSil.value = yer.sil; yuzey.uDogum.value.set(...dogum); yuzey.uCamliMi.value.set(eski === SAHNE[MASA] ? 1 : 0, yeni === SAHNE[MASA] ? 1 : 0); yuzey.uCam.value = saydam;
    yuzey.uPay.value.set(gun * yer.uyanik, kirmizi * yer.uyanik); goster.color.setScalar(guc);
    const isi = (s, d, n) => s.isi[n] * (s === SAHNE[1] ? d : 1);
    for (const n of ['r', 'g', 'b']) isik.ekran.value[n] = (kar(isi(eski, dogum[0], n), isi(yeni, dogum[1], n), yer.sil) * gun + GECE[n] * kirmizi) * yer.uyanik * guc * yer.oda;
    oda.visible = yer.oda > 0.002; yol.nesne.visible = yer.yol > 0.002; yol.u.guc.value = yer.yol; kabin.ayarla(yer.kabin, yer.uyanik * guc);
  };
  const ciz = () => dispatchEvent(new CustomEvent('ciz', { detail: () => d })); // `gezinme.js` draws, unless a move is drawing already
  // At 13:00 the page turns to the glass theme once, a moment after the film has come to rest there. On the way out it stays
  // as it is, also halfway: the whole screen changes then. It starts anew when the film has been somewhere else.
  let saydam = 0, bekleyen = 0;
  const camda = (a, b, t) => {
    clearTimeout(bekleyen); bekleyen = 0; if (a !== MASA && b !== MASA) saydam = 0;
    if (new URLSearchParams(location.search).has('cam')) { saydam = 1; return; } // ?film=3&cam shows the glass theme, for checking
    if (a !== MASA || b !== MASA || saydam === 1 || sade.matches) return;
    let once = 0; const no = bekleyen = setTimeout(() => requestAnimationFrame(function don(simdi) {
      if (bekleyen !== no) return;
      saydam = Math.min(1, saydam + (once ? Math.min(0.05, (simdi - once) / 1000) / 1.6 : 0)); once = simdi; ciz();
      if (saydam < 1) requestAnimationFrame(don);
    }), saydam ? 0 : 1400);
  };
  const adim = (no) => (simdi) => {
    if (no !== tur) return; // the film has taken over
    const dt = Math.min(0.05, Math.max(0, simdi - once) / 1000), h = secim[durak]; once = simdi;
    hal.lamba += (h - hal.lamba) * (1 - Math.exp(-dt / 0.15)); if (Math.abs(h - hal.lamba) < 0.004) hal.lamba = h;
    if (Math.abs(h - hal.lamba) < 0.15) hal.ekran = Math.min(1, Math.max(0, hal.ekran + (h ? dt : -dt) / 1.1));
    oynuyor = hal.lamba !== h || hal.ekran !== h; ciz();
    if (oynuyor) requestAnimationFrame(adim(no));
  };
  const dugme = main.querySelector('.lamba');
  const isle = (h) => { const x = h ? 'acik' : 'kapali'; if (main.dataset.lamba !== x) { main.dataset.lamba = x; dugme.ariaChecked = String(!!h); } };
  /** At an end of the film: the lamp goes to what was chosen there, in its own time. */
  const otur = () => {
    const h = secim[durak]; isle(h); fark = null; if (oynuyor || (hal.lamba === h && hal.ekran === h)) return;
    if (sade.matches) { hal.lamba = hal.ekran = h; return; }
    oynuyor = true; once = performance.now(); requestAnimationFrame(adim(++tur));
  };
  /** Between two states the lamp belongs to the film, a function of t. It goes out first, then the screen falls asleep and turns red. */
  const filmde = (a, b, t) => {
    const x = secim[a] ?? 1, y = secim[b] ?? 1, k = y < x ? t : 1 - t, l = x === y ? x : 1 - ara(k, 0.05, 0.4), e = x === y ? x : 1 - ara(k, 0.08, 0.62);
    if (oynuyor) { oynuyor = false; tur++; fark = { t, l: hal.lamba - l, e: hal.ekran - e }; } // the switch was still at work: its rest fades on the way
    const pay = fark ? Math.max(0, 1 - Math.abs(t - fark.t) / 0.25) : 0; if (!pay) fark = null;
    hal.lamba = l + (fark?.l ?? 0) * pay; hal.ekran = e + (fark?.e ?? 0) * pay; isle(l > 0.5);
  };
  const cevirLamba = () => { secim[durak] = 1 - secim[durak]; otur(); if (!oynuyor) ciz(); else isle(secim[durak]); };
  /** The page has been left, or its world is shown on the home page: the lamp is on again, and each end of the film as at first. */
  const yak = () => { durak = 0; secim[0] = 1; secim[GECEDE] = 0; otur(); };
  // the lamp itself works too, where it is in the picture
  const isin = new THREE.Raycaster(), uzerinde = (e) => {
    if (e.target.closest('a, button') || 'film' in main.dataset) return false;
    const k = main.getBoundingClientRect(); isin.setFromCamera(new THREE.Vector2((e.clientX - k.left) / k.width * 2 - 1, 1 - (e.clientY - k.top) / k.height * 2), kamera);
    return isin.ray.intersectsBox(abajur);
  };
  main.addEventListener('click', (e) => { if (e.target.closest('.lamba') || uzerinde(e)) cevirLamba(); });
  main.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') main.style.cursor = uzerinde(e) ? 'pointer' : ''; });
  const d = { sahne, kamera, kadraj, kahraman: { nesne: tel, kutu: new THREE.Vector3(...bicim.kutu) }, yaklas, film, yak, uclar: [0, GECEDE], atik: [cevre, geceCevre, gunCevre, ekran, gunluk, ...kabin.atik] };
  if (new URLSearchParams(location.search).get('lamba') === '0') { secim[0] = hal.lamba = hal.ekran = 0; isle(0); } // ?lamba=0 opens the page in the dark, for checking
  return d;
}
