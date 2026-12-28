// The shaders of all surfaces. three.js writes a long shader of its own for every combination of pictures and settings: there were
// 61, and a weak phone built them for seven seconds on its first visit. Here one shader serves a whole world: what differs between
// two materials is a number, not a program, and the light is worked out exactly as in the standard material of three.js (r188).
// Their text is known before any file has arrived, so the card can build them while the world is still on its way (`iste`).
import * as THREE from 'three';

export const BASLIK = 'precision highp float; precision highp int; precision highp sampler2D; precision highp samplerCube; precision highp sampler2DShadow;\n';

// ---- from light to the colour of the screen
export const SRGB = 'vec3 srgb(vec3 c) { return mix(pow(c, vec3(0.41666)) * 1.055 - 0.055, c * 12.92, vec3(lessThanEqual(c, vec3(0.0031308)))); }';
export const AGX = `uniform float toneMappingExposure; ${SRGB}
  const mat3 GIRIS = mat3(0.856627153315983, 0.137318972929847, 0.11189821299995, 0.0951212405381588, 0.761241990602591, 0.0767994186031903, 0.0482516061458583, 0.101439036467562, 0.811302368396859)
      * mat3(0.6274, 0.0691, 0.0164, 0.3293, 0.9195, 0.0880, 0.0433, 0.0113, 0.8956),
    CIKIS = mat3(1.1271005818144368, -0.1413297634984383, -0.14132976349843826, -0.11060664309660323, 1.157823702216272, -0.11060664309660294, -0.016493938717834573, -0.016493938717834257, 1.2519364065950405),
    EKRANA = mat3(1.6605, -0.1246, -0.0182, -0.5876, 1.1329, -0.1006, -0.0728, -0.0083, 1.1187);
  vec3 agx(vec3 c) {
    c = clamp((log2(max(GIRIS * (c * toneMappingExposure), 1e-10)) + 12.47393) / 16.499999, 0.0, 1.0); vec3 d = c * c, e = d * d;
    c = CIKIS * (15.5 * e * d - 40.14 * e * c + 31.96 * e - 6.868 * d * c + 0.4298 * d + 0.1191 * c - 0.00232);
    return clamp(EKRANA * pow(max(c, 0.0), vec3(2.2)), 0.0, 1.0);
  }`;
const NOTR = `vec3 notr(vec3 c) {
    float x = min(c.r, min(c.g, c.b)); c -= x < 0.08 ? x - 6.25 * x * x : 0.04;
    float t = max(c.r, max(c.g, c.b)); if (t < 0.76) return c;
    float y = 1.0 - 0.0576 / (t - 0.52); return mix(c * (y / t), vec3(y), 1.0 - 1.0 / (0.15 * (t - y) + 1.0));
  }`;
/** The same grain as the `dithering` of three.js: hides steps in the dark. */
const KUM = `float kum(vec2 p) { return fract(sin(mod(dot(p, vec2(12.9898, 78.233)), 3.141592653589793)) * 43758.5453); }
  vec3 kumla(vec3 c, float z) { return c + vec3(0.25, -0.25, 0.25) / 255.0 * (2.0 - 4.0 * z); }`;

// ---- the light on a surface
/** `yansitma`: what a surface of the reflectance `f` mirrors, all bounces counted; `g`: its entry in the table of three.js. */
const ISIK = `uniform mat4 viewMatrix; uniform bool isOrthographic; uniform sampler2D dfgLUT; uniform vec3 uRenk; uniform float uOpak; uniform vec2 uPM; in vec3 vP, vN; in vec2 vUv; layout(location = 0) out vec4 cikti;
  const float PI = 3.141592653589793; const vec3 F0 = vec3(0.04);
  float enCok(vec3 v) { return max(max(v.x, v.y), v.z); }
  vec3 yansitma(vec3 f, float f90, vec2 g) { vec3 a = f * g.x + f90 * g.y, o = f + (1.0 - f) * 0.047619; float e = 1.0 - g.x - g.y; return a + a * o / (1.0 - e * o) * e; }`;
/** The studio around an object (studyo.js), `y` as the camera sees it; `lod`: how blurred, 0 … 6 as in three.js, whose first level is left out. */
export const STUDYO = `uniform samplerCube uCevre; uniform mat3 uDon; uniform float uCevreGuc;
  vec3 studyo(vec3 y, float lod) { return textureLod(uCevre, uDon * normalize((vec4(y, 0.0) * viewMatrix).xyz), lod - 1.0).rgb * uCevreGuc; }
  vec3 aynada(vec3 V, vec3 N, float R) { return studyo(normalize(mix(reflect(-V, N), N, R * R * R * R)), 6.0 * R * (2.0 - R)); }`;
/** Light from one direction `L`; `D`: the colour of the surface by PI, `F`, `FB`, `f90`: its reflectance for what it scatters and for what it mirrors. */
const DOGRUDAN = `vec3 dogrudan(vec3 L, vec3 isik, vec3 N, vec3 V, float R, vec3 D, vec3 F, vec3 FB, float f90, vec2 g) {
    vec3 H = normalize(L + V); float NL = clamp(dot(N, L), 0.0, 1.0), NV = clamp(dot(N, V), 0.0, 1.0), NH = clamp(dot(N, H), 0.0, 1.0), VH = clamp(dot(V, H), 0.0, 1.0),
      a2 = R * R * R * R, fr = exp2((-5.55473 * VH - 6.98316) * VH), n = NH * NH * (a2 - 1.0) + 1.0, v = 0.5 / max(NL * sqrt(a2 + (1.0 - a2) * NV * NV) + NV * sqrt(a2 + (1.0 - a2) * NL * NL), 1e-6);
    return NL * isik * ((FB * (1.0 - fr) + f90 * fr) * (v * a2 / (PI * n * n)) * (1.0 + FB * (1.0 / (g.x + g.y) - 1.0)) + D * (1.0 - F * (1.0 - fr) - f90 * fr));
  }`;

// The start of every lit shader: colour, roughness `R`, metalness `M`, normal `N`. `uVar`: which pictures there are.
const RESIMLER = 'uniform vec2 uVar, uNormal; uniform sampler2D tRenk, tPuruz, tNormal;';
const BASLA = 'float yuz = gl_FrontFacing ? 1.0 : -1.0, R = uPM.x, M = uPM.y; vec4 renk = vec4(uRenk, uOpak); vec3 N = normalize(vN) * yuz, Ng = N;';
const RESIMDEN = `if (uVar.x > 0.0) renk *= texture(tRenk, vUv);
    if (uVar.y > 0.0) { vec2 t = texture(tPuruz, vUv).gb; R *= t.x; M *= t.y; }`;
const EGIM = `if (uNormal.x != 0.0) { // the directions of the picture on the surface follow from how both change from pixel to pixel
      vec3 a = cross(dFdy(vP), N), b = cross(N, dFdx(vP)), n = texture(tNormal, vUv).xyz * 2.0 - 1.0; vec2 s = dFdx(vUv), w = dFdy(vUv);
      vec3 T = a * s.x + b * w.x, B = a * s.y + b * w.y; float d = max(dot(T, T), dot(B, B)), k = d == 0.0 ? 0.0 : inversesqrt(d) * yuz;
      N = normalize(T * k * n.x * uNormal.x + B * k * n.y * uNormal.y + N * n.z);
    }`;
// `R` grows where the surface turns within a pixel; `D`: what is scattered; `irr`, `ayna`: light that arrives from everywhere and from the mirrored side
const HAZIRLA = `vec3 V = isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vP); R = min(max(R, 0.045) + enCok(max(abs(dFdx(Ng)), abs(dFdy(Ng)))), 1.0);
    vec2 g = textureLod(dfgLUT, vec2(R, clamp(dot(N, V), 0.0, 1.0)), 0.0).rg; vec3 D = renk.rgb * (1.0 - M) / PI, irr = vec3(0.0), ayna = vec3(0.0), c = vec3(0.0);`;
const TOPLA = 'c += irr * D * (1.0 - yansitma(F0, 1.0, g)) + ayna * mix(yansitma(F0, 1.0, g), yansitma(renk.rgb, 1.0, g), M);';

/** Vertex shader of everything lit: `isik`: it has the second set of coordinates for baked light, `dunya`: its place in the world is needed. */
export const TEPE = ({ isik = false, dunya = false, ek = '', son = '' } = {}) => `${BASLIK}
  in vec3 position, normal; in vec2 uv; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform mat3 normalMatrix; uniform vec4 uUv; uniform float uYuz; out vec3 vP, vN; out vec2 vUv;
  ${isik ? 'in vec2 uv1; out vec2 vIsik;' : ''} ${dunya ? 'out vec3 vD;' : ''} ${ek}
  void main() {
    vec4 p = modelViewMatrix * vec4(position, 1.0); vec3 n = normalMatrix * normal * uYuz; vP = p.xyz; vN = normalize(n); vUv = uv * uUv.xy + uUv.zw; ${isik ? 'vIsik = uv1;' : ''}
    ${dunya ? 'vec4 d = modelMatrix * vec4(position, 1.0); vD = d.xyz;' : ''} gl_Position = projectionMatrix * p; ${son}
  }`;

/** Planes (normal, constant) that cut in the world: what lies behind one is not drawn. Only where they are needed: a shader that can leave pixels out is slower. */
export const KES = (n) => `if (${Array.from({ length: n }, (_, i) => `dot(vD, uDuz${i}.xyz) + uDuz${i}.w < 0.0`).join(' || ')}) discard;`;
export const DUZLEM = (n) => (n ?`in vec3 vD; uniform vec4 ${Array.from({ length: n }, (_, i) => 'uDuz' + i).join(', ')};` : '');

/** Bare materials in a studio: the block of the home page, the phone and the strip of light on it, tools. `uIz`: saw marks as bump and roughness; `uNotr`: the tone of Stok+. */
const METAL = (duzlem) => `${BASLIK} ${ISIK} ${AGX} ${NOTR} ${STUDYO} ${DUZLEM(duzlem)} uniform float uIz, uNotr; uniform sampler2D tIz;
  void main() {
    ${duzlem ? KES(duzlem) : ''} ${BASLA}
    if (uIz > 0.0) {
      vec2 t = texture(tIz, vUv).rg, e = uIz * (vec2(texture(tIz, vUv + dFdx(vUv)).r, texture(tIz, vUv + dFdy(vUv)).r) - t.r); R *= t.g;
      vec3 a = normalize(dFdx(vP)), b = cross(normalize(dFdy(vP)), N), d = cross(N, a); float k = dot(a, b) * yuz; N = normalize(abs(k) * N - sign(k) * (e.x * b + e.y * d));
    }
    ${HAZIRLA} if (M < 1.0) irr = PI * studyo(N, 6.0); ayna = aynada(V, N, R); ${TOPLA}
    cikti = vec4(srgb(uNotr > 0.0 ? notr(c * toneMappingExposure) : agx(c)), renk.a);
  }`;

/** StandBy+, the room: three baked lights and the moon, which has no map of its own. */
export const AY = 'const vec3 AY = vec3(0.72, 0.4, 0.57);'; // where the moonlight comes from, seen from the camera: the window on the right
const ODA = `${BASLIK} ${ISIK} ${AGX} ${STUDYO} ${KUM} ${RESIMLER} ${AY}
  in vec2 vIsik; uniform sampler2D tIsik, uEkranHarita, uGunHarita; uniform vec3 uLamba, uEkran, uGun, uAy; uniform int uOrnek;
  void main() {
    ${BASLA} ${RESIMDEN} ${EGIM} ${HAZIRLA}
    float z = kum(gl_FragCoord.xy); vec2 t = 1.0 / vec2(textureSize(tIsik, 0)); vec3 l = vec3(0.0), e = l, u = l; // read several times around the place: it hides 8-bit steps in the dark
    vec2 X = dFdx(vIsik), Y = dFdy(vIsik); // how the place itself changes: the places that are read jump from pixel to pixel, and from those alone the card would filter each reading at more than twice the cost
    for (int i = 0; i < uOrnek; i++) {
      float q = sqrt((float(i) + 0.5) / float(uOrnek)) * 2.2, b = z * 6.2832 + float(i) * 2.39996; vec2 y = vIsik + vec2(cos(b), sin(b)) * q * t;
      l += textureGrad(tIsik, y, X, Y).rgb; e += textureGrad(uEkranHarita, y, X, Y).rgb; if (uGun.r > 0.0) u += textureGrad(uGunHarita, y, X, Y).rgb; // the day is not read at all while it is dark
    }
    // the root of the lamp map keeps the corners dark in the moonlight, and it fades away from the window
    irr = (l * uLamba + e * uEkran + u * uGun + uAy * sqrt(l.g * float(uOrnek)) * (0.25 + max(dot(N, AY), 0.0)) * smoothstep(-0.7, 0.6, vP.x)) / float(uOrnek);
    if (uCevreGuc > 0.0) { irr += PI * studyo(N, 6.0); ayna = aynada(V, N, R); }
    ${TOPLA} cikti = vec4(kumla(srgb(agx(c)), z), 1.0);
  }`;

/** StandBy+, the inside of the car: two baked lights, and the street lamps that go by. The opening of the windscreen is that of kabin.py: foot and header (height, z), middle and half widths. */
const KABIN = `${BASLIK} ${ISIK} ${AGX} ${STUDYO} ${KUM} ${RESIMLER}
  in vec2 vIsik; in vec3 vD; uniform sampler2D tIsik, uIcHarita; uniform vec3 uGok, uIc, uSokak, uLambalar[4]; const vec3 AYAK = vec3(0.05, -0.005, -0.60), BAS = vec3(0.05, 0.475, 0.02); const vec2 YARI = vec2(0.765, 0.635);
  /** How much of a street lamp reaches this point: through the glass, between the pillars, under the roof, past the phone. */
  float camdan(vec3 y) {
    vec3 e = BAS - AYAK, n = normalize(vec3(0.0, -e.z, e.y)); float b = dot(y, n); vec3 a = AYAK - vD; float t = dot(a, n) / b; // n looks into the car
    if (t < 0.0 || b > -0.001) return 0.0;
    vec3 p = vD + y * t - AYAK; float v = dot(p, e) / dot(e, e), s = 0.012 + 0.03 * t;
    float acik = smoothstep(-s, s, v) * smoothstep(1.0 + s, 1.0 - s, v) * smoothstep(s, -s, abs(p.x) - mix(YARI.x, YARI.y, v));
    const vec3 TN = vec3(0.0, 0.2419, 0.9703), TU = vec3(0.0, 0.9703, -0.2419); // the phone: a leaning rectangle
    vec3 g = vec3(0.05, 0.082, 0.03) - vD; float k = dot(g, TN) / dot(y, TN); vec3 q = y * k - g; vec2 f = abs(vec2(q.x, dot(q, TU))) - vec2(0.079, 0.0375);
    if (k > 0.004) acik *= smoothstep(-0.05 * k, 0.05 * k + 0.0005, max(f.x, f.y));
    return acik;
  }
  void main() {
    ${BASLA} ${RESIMDEN} ${EGIM} ${HAZIRLA} vec3 gok = texture(tIsik, vIsik).rgb;
    irr = (gok + 0.07) * uGok + texture(uIcHarita, vIsik).rgb * uIc + PI * studyo(N, 6.0);
    ayna = aynada(V, N, R) * smoothstep(0.0, 0.3, dot(gok, vec3(0.4, 0.4, 0.2))); // no sky mirrored where no sky is seen
    if (uSokak.r > 0.0) for (int i = 0; i < 4; i++) { // the lamps only tint what they pass, they are not mirrored: bright spots that race over the leather would draw the eye
      vec3 y = uLambalar[i] - vD; float d2 = dot(y, y); if (d2 > 1400.0) continue;
      y /= sqrt(d2); vec3 L = normalize((viewMatrix * vec4(y, 0.0)).xyz); float NL = dot(N, L); if (NL <= 0.0) continue;
      float acik = camdan(y), VH = clamp(dot(V, normalize(L + V)), 0.0, 1.0); c += min(NL, 1.0) * acik * smoothstep(1400.0, 300.0, d2) / (d2 + 6.0) * (1.0 - exp2((-5.55473 * VH - 6.98316) * VH)) * uSokak;
    }
    c *= 0.96 * D; ${TOPLA} cikti = vec4(kumla(srgb(agx(c)), kum(gl_FragCoord.xy)), 1.0);
  }`;

/** Stok+: where text stands the warehouse fades into the page: all of it (x), what lies right of rack A (y), what lies left of rack C (z). */
export const SOLUK = 'uniform vec3 uSoluk, uSayfa; float solukluk(float x) { return max(uSoluk.x, max(uSoluk.y * clamp((x - 3.8) / 0.3, 0.0, 1.0), uSoluk.z * clamp((6.8 - x) / 0.3, 0.0, 1.0))); }';
/** Racks and cartons. `uSolar`: 0 for the carton that is read, it always stays; `uHam`: 1 while the picture on the phone is made, which gets its tone later. */
const RAF = `${BASLIK} ${ISIK} ${SRGB} ${NOTR} ${STUDYO} ${RESIMLER} ${SOLUK} in vec2 vIsik; in vec3 vD; uniform sampler2D tIsik; uniform float uIsikGuc, uSolar, uHam, toneMappingExposure;
  void main() {
    ${BASLA} ${RESIMDEN} ${EGIM} ${HAZIRLA} irr = texture(tIsik, vIsik).rgb * uIsikGuc + PI * studyo(N, 6.0); ayna = aynada(V, N, R); ${TOPLA}
    cikti = vec4(uHam > 0.0 ? c : mix(srgb(notr(c * toneMappingExposure)), uSayfa, uSolar * solukluk(vD.x)), 1.0);
  }`;

/** The shadow of the sun over the house, five soft readings (as PCFShadowMap); `p`: place in the shadow map. */
export const GOLGE = `uniform sampler2DShadow uGolge; uniform float uGolgeEn;
  float golgede(vec3 p) {
    p.z -= 0.0004; if (p.x < 0.0 || p.x > 1.0 || p.y < 0.0 || p.y > 1.0 || p.z > 1.0) return 1.0;
    float a = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.283185307179586; mat2 d = mat2(cos(a), sin(a), -sin(a), cos(a)) * uGolgeEn;
    return 0.2 * (textureLod(uGolge, vec3(p.xy + d * vec2(0.316227766, 0.0), p.z), 0.0) + textureLod(uGolge, vec3(p.xy + d * vec2(-0.403873568, 0.369981272), p.z), 0.0) + textureLod(uGolge, vec3(p.xy + d * vec2(0.061819323, -0.704399298), p.z), 0.0)
      + textureLod(uGolge, vec3(p.xy + d * vec2(0.509056474, 0.663974026), p.z), 0.0) + textureLod(uGolge, vec3(p.xy + d * vec2(-0.934181237, -0.165243507), p.z), 0.0));
  }`;
/**
 * RoboMimar, the house: baked light of the sky, the sun with its shadow, two planes that build it. `uKadife`: sheen of cloth (colour,
 * roughness), `uF`: reflectance seen straight and from the side, `uSaydam`: it lets light through, `uAlfa`: leaves are cut out of
 * their picture. The baked light has the shade of the furniture in it: `uBos` fills the dark patches while the rooms are empty.
 */
const EV = `${BASLIK} ${ISIK} ${AGX} ${DOGRUDAN} ${RESIMLER} ${GOLGE} ${DUZLEM(2)}
  in vec2 vIsik; in vec3 vG; uniform sampler2D tIsik; uniform vec3 uGunes, uGunYon, uIsima; uniform vec4 uKadife; uniform vec2 uF; uniform float uIsikGuc, uBos, uSaydam, uAlfa;
  float kadife(float x, float r) { float t = 1.0 / (r + 0.1); return clamp(exp((-1.9362 + 1.0678 * r + 0.4573 * r * r - 0.8469 * t) * x - 0.6014 + 0.5538 * r - 0.4670 * r * r - 0.1255 * t), 0.0, 1.0); }
  void main() {
    ${KES(2)} ${BASLA} ${RESIMDEN} if (renk.a < uAlfa) discard; ${EGIM} ${HAZIRLA}
    vec3 L = (viewMatrix * vec4(uGunYon, 0.0)).xyz, F = vec3(uF.x), isik = texture(tIsik, vIsik).rgb; float NL = clamp(dot(N, L), 0.0, 1.0), NV = clamp(dot(N, V), 0.0, 1.0), f90 = mix(uF.y, 1.0, M), kv = 0.0, ks = enCok(uKadife.rgb);
    irr = (isik + max(vec3(0.5, 0.49, 0.47) - isik, 0.0) * uBos) * uIsikGuc; if (ks > 0.0) kv = kadife(NV, uKadife.a);
    if (NL > 0.0) {
      vec3 gun = uGunes * golgede(vG); float kayip = 1.0;
      if (ks > 0.0) {
        float r = 1.0 / (uKadife.a * uKadife.a), h = clamp(dot(N, normalize(L + V)), 0.0, 1.0); kayip = 1.0 - ks * max(kv, kadife(NL, uKadife.a));
        c += NL * gun * uKadife.rgb * (2.0 + r) * pow(max(1.0 - h * h, 0.0078125), r * 0.5) / (2.0 * PI) * clamp(1.0 / (4.0 * (NL + NV - NL * NV)), 0.0, 1.0);
      }
      c += dogrudan(L, gun * kayip, N, V, R, D, F, mix(F, renk.rgb, M), f90, g);
    }
    c += irr * (D * (1.0 - yansitma(F, f90, g)) * (1.0 - ks * kv) + uKadife.rgb * kv / PI) + uIsima;
    cikti = vec4(srgb(agx(c)), mix(1.0, renk.a, uSaydam));
  }`;

/**
 * Without light: a colour, a picture, colours of the corners (`uKose`: only where the shape has them, a missing attribute has the
 * value that was last set for any other shape). `uNotr`: with the tone of Stok+; `uHam`: see RAF.
 */
const DUZ = (duzlem) => `${BASLIK} ${SRGB} ${NOTR} ${DUZLEM(duzlem)} in vec2 vUv; in vec4 vC; uniform vec3 uRenk; uniform float uOpak, uResim, uKose, uNotr, uHam, toneMappingExposure; uniform sampler2D tRenk; layout(location = 0) out vec4 cikti;
  void main() { ${duzlem ? KES(duzlem) : ''} vec4 c = vec4(uRenk, uOpak); if (uKose > 0.0) c *= vC; if (uResim > 0.0) c *= texture(tRenk, vUv); cikti = vec4(uHam > 0.0 ? c.rgb : srgb(uNotr > 0.0 ? notr(c.rgb * toneMappingExposure) : c.rgb), c.a); }`;
const DUZ_TEPE = (dunya) => `${BASLIK} in vec3 position; in vec2 uv; in vec4 color; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix; out vec2 vUv; out vec4 vC; ${dunya ? 'out vec3 vD;' : ''}
  void main() { vUv = uv; vC = color; ${dunya ? 'vD = (modelMatrix * vec4(position, 1.0)).xyz;' : ''} vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; }`;

/** The shadow map of the house: only depth, under the same planes. */
const EV_GOLGE = `${BASLIK} ${DUZLEM(2)} in vec2 vUv; uniform sampler2D tRenk; uniform float uAlfa; layout(location = 0) out vec4 cikti;
  void main() { ${KES(2)} if (uAlfa > 0.0 && texture(tRenk, vUv).a < uAlfa) discard; cikti = vec4(1.0); }`;
/** The ground that only shows the shadow. */
const YER = `${BASLIK} ${AGX} ${GOLGE} in vec3 vG; uniform vec3 uRenk; uniform float uOpak; layout(location = 0) out vec4 cikti; void main() { cikti = vec4(srgb(agx(uRenk)), uOpak * (1.0 - golgede(vG))); }`;
const GOLGEYE = (n) => `uniform mat4 uGolgeM; out vec3 vG;|vG = (uGolgeM * (d + vec4(normalize((vec4(${n}, 0.0) * viewMatrix).xyz) * 0.02, 0.0))).xyz;`.split('|');

const BIRIM = new THREE.Matrix3(), D4 = (...x) => new THREE.Vector4(...x);
/** [vertex shader, fragment shader, what its uniforms are unless something else is said] */
const YALIN = () => ({ uRenk: new THREE.Color(1, 1, 1), uOpak: 1, uPM: new THREE.Vector2(1, 0), uUv: D4(1, 1, 0, 0), uYuz: 1, dfgLUT: null });
const RESIM = () => ({ uVar: new THREE.Vector2(), uNormal: new THREE.Vector2(), tRenk: null, tPuruz: null, tNormal: null, tIsik: null }), ORTAM = () => ({ uCevre: null, uDon: BIRIM, uCevreGuc: 1 });
const [gEk, gSon] = GOLGEYE('n'), TURLER = {
  metal: [TEPE(), METAL(0), () => ({ ...YALIN(), ...ORTAM(), uIz: 0, tIz: null, uNotr: 0 })],
  metalKesik: [TEPE({ dunya: true }), METAL(1), () => ({ ...YALIN(), ...ORTAM(), uIz: 0, tIz: null, uNotr: 0, uDuz0: D4(0, 0, 0, 1) })],
  oda: [TEPE({ isik: true }), ODA, () => ({ ...YALIN(), ...RESIM(), ...ORTAM(), uCevreGuc: 0 })],
  kabin: [TEPE({ isik: true, dunya: true }), KABIN, () => ({ ...YALIN(), ...RESIM(), ...ORTAM() })],
  raf: [TEPE({ isik: true, dunya: true }), RAF, () => ({ ...YALIN(), ...RESIM(), ...ORTAM(), uIsikGuc: 1, uSolar: 1 })],
  ev: [TEPE({ isik: true, dunya: true, ek: gEk, son: gSon }), EV, () => ({ ...YALIN(), ...RESIM(), uIsikGuc: 1, uKadife: D4(0, 0, 0, 1), uF: new THREE.Vector2(0.04, 1), uIsima: new THREE.Color(0, 0, 0), uSaydam: 0, uAlfa: 0 })],
  duz: [DUZ_TEPE(false), DUZ(0), () => ({ uRenk: new THREE.Color(1, 1, 1), uOpak: 1, uResim: 0, uKose: 0, tRenk: null, uNotr: 0, uHam: 0 })],
  duzKesik: [DUZ_TEPE(true), DUZ(2), () => ({ uRenk: new THREE.Color(1, 1, 1), uOpak: 1, uResim: 0, uKose: 0, tRenk: null, uNotr: 0, uHam: 0, uDuz0: D4(0, 0, 0, 1), uDuz1: D4(0, 0, 0, 1) })],
  evGolge: [`${BASLIK} in vec3 position; in vec2 uv; uniform mat4 modelMatrix, viewMatrix, projectionMatrix; uniform vec4 uUv; out vec3 vD; out vec2 vUv; void main() { vec4 d = modelMatrix * vec4(position, 1.0); vD = d.xyz; vUv = uv * uUv.xy + uUv.zw; gl_Position = projectionMatrix * viewMatrix * d; }`,
    EV_GOLGE, () => ({ uUv: D4(1, 1, 0, 0), tRenk: null, uAlfa: 0 })],
  yer: [`${BASLIK} in vec3 position, normal; uniform mat4 modelMatrix, modelViewMatrix, projectionMatrix, viewMatrix; uniform mat3 normalMatrix; ${gEk} void main() { vec4 d = modelMatrix * vec4(position, 1.0); vec3 n = normalMatrix * normal; ${gSon} gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    YER, () => ({ uRenk: new THREE.Color(), uOpak: 1 })],
};

/** Another shader from the same parts: a world of its own, or a different vertex shader. */
export const tur = (ad, tepe, parca, varsayilan) => { TURLER[ad] = [tepe, parca, varsayilan]; };
/** The fragment shader of a kind. */
export const parcasi = (ad) => TURLER[ad][1];
export const varsayilani = (ad) => TURLER[ad][2]();

/** A material of one kind. `u`: its uniforms; what is given as `{ value }` is shared with others. `ayar`: side, blending and the like. */
export function yuzey(ad, u = {}, ayar = {}) {
  const [vertexShader, fragmentShader, varsayilan] = TURLER[ad], uniforms = {};
  for (const [k, v] of Object.entries({ ...varsayilan(), ...u })) uniforms[k] = v && typeof v === 'object' && 'value' in v && !v.isTexture ? v : { value: v };
  const m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader, fragmentShader, uniforms, ...ayar }); m.name = ad;
  if (m.side === THREE.BackSide && uniforms.uYuz) uniforms.uYuz.value = -1; // the normals of a face that is seen from behind
  return m;
}

/** A second material like `m`, with other values for some of its uniforms. Everything else stays shared: its pictures are not copied. */
export function esi(m, u, ayar = {}) {
  const uniforms = { ...m.uniforms }; for (const [k, v] of Object.entries(u)) uniforms[k] = { value: v };
  const y = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: m.vertexShader, fragmentShader: m.fragmentShader, uniforms, side: m.side, ...ayar }); y.name = m.name;
  return y;
}

const istenen = new Map(), nokta = new THREE.BufferGeometry(), kam = new THREE.Camera();
/** Asks the card for the shaders of these kinds (or of ready materials) before anything is drawn with them. They stay for good: coming back to a world must not build them again. */
export function iste(r, ...hepsi) {
  for (const x of hepsi) {
    const m = typeof x === 'string' ? istenen.get(x) ?? yuzey(x) : x; if (typeof x === 'string') { if (istenen.has(x)) continue; istenen.set(x, m); }
    r.compile(new THREE.Mesh(nokta, m), kam);
  }
}
