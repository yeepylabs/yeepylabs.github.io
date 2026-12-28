// The inside of the car (kaynak/blender/kabin.py) around the phone: two baked lights, and the street lamps that go by.
import * as THREE from 'three';
import { agir, isikHaritasi, model, studyo } from '../cekirdek.js';

const GOK = 0.2627 * Math.PI, IC = 5.5273 * Math.PI; // scales of the two maps, printed by isik.py
// The opening of the windscreen, as in kabin.py: foot and header (height, z), middle and half widths.
const CAM = 'const vec3 AYAK = vec3(0.05, -0.005, -0.60), BAS = vec3(0.05, 0.475, 0.02); const vec2 YARI = vec2(0.765, 0.635);';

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
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.flipY = false; t.generateMipmaps = true;
  return t;
}

export async function kabinKur(r) {
  const [nesne, gok, ic] = await Promise.all([model('kabin.glb'), isikHaritasi('kabin-gok.webp'), isikHaritasi('kabin-ic.webp')]);
  await agir(); const cevre = studyo(r, [ // dusk through the windscreen, dark room behind
    [7, 1.1, 0.4, 0.5, -5, '#ffb08a', 1.5],
    [7, 2.2, 0, 2.2, -4.6, '#8f86a8', 0.6],
    [6, 3, 0, 5, -2, '#33466f', 0.5],
    [1.2, 1.6, -5, 1, 1, '#4a5a86', 0.5], [1.2, 1.6, 5, 1, 1, '#4a5a86', 0.5],
  ], '#040405');
  const u = { uGok: { value: new THREE.Color() }, uIc: { value: new THREE.Color() }, uIcHarita: { value: ic }, uSokak: { value: new THREE.Color() }, uLambalar: { value: Array.from({ length: 4 }, () => new THREE.Vector3()) } };
  const malzemeler = []; let saat;
  nesne.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === 'gosterge' || o.parent.name === 'gosterge') { saat = o.material = new THREE.MeshBasicMaterial({ map: gosterge(), toneMapped: false }); return; }
    const m = o.material = o.material.clone(); malzemeler.push(m);
    m.lightMap = gok; m.lightMapIntensity = 0; m.dithering = true; m.envMap = cevre;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vDunya;').replace('#include <project_vertex>', '#include <project_vertex>\nvDunya = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        uniform vec3 uGok, uIc, uSokak, uLambalar[4]; uniform sampler2D uIcHarita; varying vec3 vDunya; ${CAM}
        /** How much of a street lamp reaches this point: through the glass, between the pillars, under the roof, past the phone. */
        float camdan(vec3 y) {
          vec3 e = BAS - AYAK, n = normalize(vec3(0.0, -e.z, e.y)); float b = dot(y, n); vec3 a = AYAK - vDunya; float t = dot(a, n) / b; // n looks into the car
          if (t < 0.0 || b > -0.001) return 0.0;
          vec3 p = vDunya + y * t - AYAK; float v = dot(p, e) / dot(e, e), s = 0.012 + 0.03 * t;
          float acik = smoothstep(-s, s, v) * smoothstep(1.0 + s, 1.0 - s, v) * smoothstep(s, -s, abs(p.x) - mix(YARI.x, YARI.y, v));
          const vec3 TN = vec3(0.0, 0.2419, 0.9703), TU = vec3(0.0, 0.9703, -0.2419); // the phone: a leaning rectangle
          vec3 g = vec3(0.05, 0.082, 0.03) - vDunya; float k = dot(g, TN) / dot(y, TN); vec3 q = y * k - g; vec2 f = abs(vec2(q.x, dot(q, TU))) - vec2(0.079, 0.0375);
          if (k > 0.004) acik *= smoothstep(-0.05 * k, 0.05 * k + 0.0005, max(f.x, f.y));
          return acik;
        }`)
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
        for (int i = 0; i < 4; i++) {
          vec3 y = uLambalar[i] - vDunya; float d2 = dot(y, y); if (d2 > 1400.0) continue;
          y /= sqrt(d2); float acik = camdan(y); if (acik <= 0.0) continue;
          IncidentLight l; l.visible = true;
          l.direction = normalize((viewMatrix * vec4(y, 0.0)).xyz); l.color = uSokak * acik * smoothstep(1400.0, 300.0, d2) / (d2 + 6.0);
          RE_Direct(l, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
        }`)
        .replace('#include <lights_fragment_maps>', `vec3 gokten = texture2D(lightMap, vLightMapUv).rgb;
        irradiance += (gokten + 0.07) * uGok + texture2D(uIcHarita, vLightMapUv).rgb * uIc;
        #include <lights_fragment_maps>`)
        .replace('#include <aomap_fragment>', 'reflectedLight.indirectSpecular *= smoothstep(0.0, 0.3, dot(gokten, vec3(0.4, 0.4, 0.2)));'); // no sky mirrored where no sky is seen
    };
  });
  return { nesne, cevre, lambalar: u.uLambalar.value, atik: [cevre, gok, ic],
    /** `guc`: the whole cabin, 0 dark to 1; `ekran`: how bright the screen of the phone is. */
    ayarla: (guc, ekran) => {
      u.uGok.value.setRGB(0.2, 0.52, 1.1).multiplyScalar(GOK * guc); u.uIc.value.set('#dfe8ff').multiplyScalar(IC * 0.4 * guc * (0.6 + 0.4 * ekran)); u.uSokak.value.set('#ffa552').multiplyScalar(260 * guc);
      for (const m of malzemeler) m.envMapIntensity = 0.18 * guc; // more of it drowns the light of the lamps that go by
      saat.color.setScalar(0.8 * guc); nesne.visible = guc > 0.002;
    } };
}
