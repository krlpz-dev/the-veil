import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector4, Vector3, Vector2, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from 'three';
import { lightUniforms, LIGHT_GLSL } from './light.js';
import { dataTexture } from './assets.js';
import { COT, HIGH } from '../world/draft.js';
import { BIOMES } from '../data/biomes.js';
import { GLASS, RINGS } from './mirror.js';

// The floor: one quad, four painted layers chosen by the splat map and torn apart by their own relief, plus everything flat painted on it.

const VERT = /* glsl */`
varying vec3 vPos;
void main() { vPos = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); }`;

const FRAG = (blood, eye) => /* glsl */`
#define LIT_GROUND
${LIGHT_GLSL}
varying vec3 vPos;
uniform sampler2DArray uGroundC, uGroundN;
uniform sampler2D uSplat, uZone, uNoise;
uniform vec4 uBounds, uZoneRect, uLayer, uGain, uLevel, uPunch, uTurn, uScale, uRelief, uWorn;
uniform float uAbyss, uVeil, uBuried, uTide; uniform vec2 uTile; uniform vec4 uVein, uLush, uWet;
uniform sampler2D uGlass; uniform vec3 uPane; uniform vec4 uRing[${RINGS}];
${blood || ''}
${eye || ''}
// Black in the ground, that gives nothing back: no light, no mist in front of it. uVein: where it comes from, how far it has come, how much of it stands there. uVeil: what is left of it everywhere.
float vein(vec2 p, vec4 big) {
  vec4 a = texture(uNoise, p * 0.071 + (big.xy - 0.5) * 0.05), b = texture(uNoise, p * 0.213 - 0.37);
  float far = min(uVein.z * 0.2, 1.0), d = distance(p, uVein.xy) + (a.b - 0.5) * 3.2 * far, k = clamp(1.0 - d / max(uVein.z, 0.01), 0.0, 1.0) * far;                   // it begins as a thread
  float w = 0.055 * k * sqrt(k) + 0.010 * uVeil * smoothstep(0.42, 0.62, big.a), r = min(abs(a.r - 0.5), abs(b.g - 0.5) * 0.62 + 0.012 * (1.0 - k));
  float ink = w > 0.001 ? 1.0 - smoothstep(w * 0.45, w, r) : 0.0;
  return uVein.w > 0.01 ? max(ink, 1.0 - smoothstep(uVein.w * 0.62, uVein.w, d + (b.r - 0.5) * 0.9)) : ink;
}
// What the sea has left on the strand gives back the sky, and upside down whoever stands there (gfx/mirror.js). c: the colour of the screen. lean: how the surface leans. wet: how much water there is.
vec3 glass(vec3 c, vec2 lean, float wet) {
  vec2 at = gl_FragCoord.xy * uPane.xy, q = vec2((at.x - 0.5) * uPane.y / uPane.x, at.y) + lean * 0.10; float t = uTime;
  // the sky is far away: it stays where it is on the screen, and the ground slides over it
  float a = texture(uNoise, q * vec2(0.30, 0.52) + vec2(t * 0.0021, 0.13)).r, b = texture(uNoise, q * vec2(0.85, 1.5) + vec2(t * 0.0046, -t * 0.0008)).g, light = smoothstep(0.33, 0.66, a * 0.68 + b * 0.32) * mix(0.42, 1.0, smoothstep(0.0, 0.8, at.y));
  vec3 sky = mix(vec3(0.165, 0.190, 0.205), vec3(0.68, 0.735, 0.75), light) * (1.0 - uDark);
  vec2 on = vec2(1.0 - at.x - lean.x * 0.05, at.y + lean.y * 0.07); vec4 r = vec4(0.0); float w = 0.0;
  for (int i = -2; i <= 2; i++) { float k = float(i), g = exp(-k * k * 0.30); r += texture(uGlass, on + vec2(0.0, k * 0.0036)) * g; w += g; }
  r *= uPane.z / w; sky = sky * (1.0 - r.a) + r.rgb * 0.9;
  return mix(c, sky, wet * mix(0.62, 0.93, smoothstep(0.0, 0.8, at.y)));
}
#ifdef RICH
// Rain that has stayed in the hollows: what stands behind it, upside down and out of focus, the more so the farther it is.
vec3 puddle(vec3 c, vec2 lean, float wet) {
  vec2 at = gl_FragCoord.xy * uPane.xy, on = vec2(1.0 - at.x - lean.x * 0.06, at.y + lean.y * 0.08); vec4 r = vec4(0.0); float w = 0.0;
  for (int i = -2; i <= 2; i++) { float k = float(i), g = exp(-k * k * 0.34); r += texture(uGlass, on + vec2(0.0, k * 0.0052)) * g; w += g; }
  r *= uPane.z / w; vec3 sky = sqrt(max(uSky * 0.42 + uMoon * 0.10, 0.0)) * (1.0 - uDark) * 0.55;
  return mix(c, sky * (1.0 - r.a) + r.rgb * 0.95, wet * mix(0.42, 0.72, smoothstep(0.0, 0.9, at.y)));       // the more one looks along it, the more it gives back
}
#endif
void main() {
  vec3 p = vPos;
  vec4 zone = texture(uZone, (p.xz - uZoneRect.xy) * uZoneRect.zw);
  if (uAbyss > 0.5 && zone.g < 0.36) discard;
  // Under the ground: a lip of earth round the floor, another one above the walls that face us, then nothing at all.
  float lip = 1.0;
  if (uBuried > 0.0) {
    vec4 torn = texture(uNoise, p.xz * 0.17 + 0.23); float over = texture(uZone, (p.xz + vec2(0.0, uBuried) - uZoneRect.xy) * uZoneRect.zw).a;
    vec2 far = (1.0 - vec2(zone.a, over)) * 7.0 + (torn.rg - 0.5) * vec2(0.9, 1.5); vec2 k = 1.0 - smoothstep(vec2(0.45, 0.2), vec2(1.35, 1.5), far); lip = max(k.x, k.y);
    if (lip <= 0.0) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  }
  vec2 xz = p.xz;
${eye ? '  xz = eyeBend(xz);' : ''}
  vec4 big = texture(uNoise, xz * 0.061);
  // the two strongest layers here
  vec2 past = uTide > 0.0 ? max(abs((xz - uBounds.xy) * uBounds.zw - 0.5) - 0.5, 0.0) / uBounds.zw : vec2(0.0), look = xz + (big.wz - 0.5) * 0.9; look.x += past.y > 0.0 ? (texture(uNoise, vec2(0.37, xz.y * 0.019)).r - 0.5) * past.y * 1.7 : 0.0;
  vec4 w = texture(uSplat, (look - uBounds.xy) * uBounds.zw);
  w += uWorn * smoothstep(0.5, 0.78, big.g * 0.6 + big.b * 0.4);             // a lawn is never whole
  if (uTide > 0.0) {                                                       // past what is painted: the flats, as far as one sees, and a bank of sand here and there. The way goes on, half under water
    float bar = smoothstep(0.50, 0.64, texture(uNoise, xz * vec2(0.021, 0.034) + 0.7).b); w = mix(w, vec4(0.9 * bar, 1.0 - 0.9 * bar, 0.0, 0.0), smoothstep(-0.2, 2.6, past.x + past.y * 0.12 + (big.r - 0.5) * 2.4));
  }
  int a = 0, b = 1; float wa = -1.0, wb = -1.0;
  for (int i = 0; i < 4; i++) {
    float v = w[i];
    if (v > wa) { wb = wa; b = a; wa = v; a = i; } else if (v > wb) { wb = v; b = i; }
  }
  if (a > b) { int t = a; a = b; b = t; float f = wa; wa = wb; wb = f; }
  // stones follow the walls, grass and earth stay as they were painted
  vec2 laid = vec2(xz.x * uTile.x - xz.y * uTile.y, xz.x * uTile.y + xz.y * uTile.x);
  vec2 ua = mix(xz, laid, uTurn[a]) * uScale[a], ub = mix(xz, laid, uTurn[b]) * uScale[b];
  float wind = gale(xz); vec2 lies = uGale.xy * wind; ua -= lies * uLush[a] * uScale[a] * 0.16; ub -= lies * uLush[b] * uScale[b] * 0.16;       // a gust lays the grass down
  if (uTide > 0.0) { vec2 bent = (big.wx - 0.5) * 0.62; ua += bent * uScale[a]; ub += bent * uScale[b]; }          // no two ripples are the same
  const float SHARP = -0.75;                                              // the camera moves by whole pixels: no shimmer to fear
  vec4 na = texture(uGroundN, vec3(ua, uLayer[a]), SHARP), nb = texture(uGroundN, vec3(ub, uLayer[b]), SHARP);
  // relief decides who shows: grass grows in the joints, earth fills the hollows
  float calm = 0.0; if (uTide > 0.0 && a == 0) { calm = smoothstep(0.44, 0.60, texture(uNoise, xz * vec2(0.013, 0.037) + 0.19).g + (big.r - 0.5) * 0.25); na.b = mix(na.b, 0.66, calm * 0.82); na.rg = mix(na.rg, vec2(0.5), calm * 0.72); }      // the first layer of the strand is its sand: the ripples come in bands, and between them it is as smooth as a sheet
  float sum = wa + wb + 1e-4;
  float k = smoothstep(-0.11, 0.11, (wb - wa) / sum * 0.75 + (nb.b - na.b) * 0.95);
  if (wb < 0.02) k = 0.0;
  if (wa < 0.02) k = 1.0;
  vec4 nh = mix(na, nb, k);
  vec3 one = texture(uGroundC, vec3(ua, uLayer[a]), SHARP).rgb; if (calm > 0.0) one = mix(one, textureLod(uGroundC, vec3(ua, uLayer[a]), 4.5).rgb, calm * 0.7);
  vec3 alb = mix(one * uGain[a], texture(uGroundC, vec3(ub, uLayer[b]), SHARP).rgb * uGain[b], k);
  alb *= pow(clamp(dot(alb, vec3(0.3, 0.55, 0.15)) * mix(uLevel[a], uLevel[b], k), 0.25, 2.2), mix(uPunch[a], uPunch[b], k));
  vec2 nxy = nh.rg * 2.0 - 1.0;                                            // image right, image up
  nxy = mix(nxy, vec2(nxy.x * uTile.x - nxy.y * uTile.y, nxy.x * uTile.y + nxy.y * uTile.x), mix(uTurn[a], uTurn[b], k));
  float h = nh.b, relief = mix(uRelief[a], uRelief[b], k);                 // blades and leaves are already painted with their shade
  nxy *= mix(0.45, 1.0, relief);

  float edge = 1.0;
  if (uAbyss > 0.5) {                                                     // stones hang over the void one by one
    float sd = (zone.g - 0.5) * 4.0 + (h - 0.6) * 0.42 + (big.z - 0.5) * 0.3 + 0.1;
    if (sd < 0.0) discard;
    edge = 1.0 + 0.55 * (1.0 - smoothstep(0.02, 0.13, sd)) - 0.35 * smoothstep(0.1, 0.2, sd) * (1.0 - smoothstep(0.2, 0.9, sd));
  }
  // nothing repeats: slow changes of value and of warmth
  float m = big.r * 0.65 + texture(uNoise, xz * 0.0137 + 0.31).g * 0.35;
  alb *= mix(0.62, 1.28, m) * edge;
  alb *= mix(vec3(1.05, 0.99, 0.92), vec3(0.94, 1.0, 1.06), big.g);
  vec3 n = normalize(vec3(nxy.x, 0.8 * sqrt(max(1.0 - dot(nxy, nxy), 0.05)), -nxy.y));
  float rough = nh.a, laid1 = wind * mix(uLush[a], uLush[b], k); if (laid1 > 0.0) { alb = paled(alb, h, laid1); n = normalize(n + vec3(uGale.x, 0.0, uGale.y) * laid1 * 0.5); }       // and it shows its pale side
  alb *= mix(1.0, mix(0.62, 1.22, smoothstep(0.12, 0.85, h)), relief);        // hollows sink, crests catch the eye
  float ao = mix(1.0, mix(0.42, 1.0, smoothstep(0.05, 0.75, h)), relief) * zone.r;
  if (uSnow > 0.0) { float s = snows(m * 0.75 + big.a * 0.35, h); alb = mix(alb, SNOW * (0.80 + 0.32 * m + 0.10 * h), s); n = normalize(mix(n, vec3((big.r - 0.5) * 0.5, 1.0, (big.b - 0.5) * 0.5), s * 0.8)); rough = mix(rough, 0.95, s); ao = mix(ao, zone.r, s * 0.7); }
  float spec = 0.0, wet = 0.0; vec2 lean = vec2(0.0);
  if (uTide > 0.0) {
    // the sand that carries him stands a hand above the flats. Out there water covers everything, in here it stays between the ripples
    float torn = (h - 0.5) * 0.30 + (big.z - 0.5) * 0.55 + 0.06, sd = (zone.g - 0.5) * 4.0 + torn, over = (texture(uZone, (p.xz - vec2(0.0, 0.19) - uZoneRect.xy) * uZoneRect.zw).g - 0.5) * 4.0 + torn, sea = smoothstep(0.03, -0.03, sd), bank = sea * smoothstep(-0.03, 0.03, over);
    float soak = mix(uWet[a], uWet[b], k), pool = smoothstep(0.34, 0.62, m), level = soak * mix(mix(0.30, 0.80, pool) * smoothstep(-0.1, 1.1, sd), 1.04, sea); wet = smoothstep(level + 0.05, level - 0.05, h + (big.a - 0.5) * 0.08) * uTide * (1.0 - bank); wet = max(wet, calm * (1.0 - k) * (1.0 - sea) * 0.34);
    vec2 s = (texture(uNoise, xz * vec2(0.21, 0.37) + vec2(uTime * 0.011, uTime * 0.007)).rg - 0.5) * 0.05;
    for (int i = 0; i < ${RINGS}; i++) {
      vec4 q = uRing[i]; if (q.w <= 0.0 || q.z > 4.0) continue; vec2 r = xz - q.xy; float l = max(length(r), 0.02), back = q.z * 0.62 - l;
      s += r / l * sin(back * 21.0) * q.w * smoothstep(-0.03, 0.08, back) * exp(-max(back, 0.0) * 1.6 - q.z * 0.9) * 0.6;
    }
    float brim = wet * (1.0 - wet) * 4.0; lean = s + n.xz * (0.10 + 0.5 * brim);                                    // the water climbs a little along what stands out of it
    alb *= mix(1.0, 0.52, max(wet, 0.55 * smoothstep(level + 0.30, level, h))) * mix(1.18, 0.92, pool); rough = mix(rough, 0.12, wet); ao = mix(ao, zone.r, wet * 0.8); n = normalize(mix(n, vec3(s.x, 1.0, s.y), wet * 0.86));
    alb *= (1.0 + 0.75 * (1.0 - sea) * smoothstep(0.22, 0.03, sd)) * mix(1.0, 0.34, bank);                          // salt on its edge, its own shade under it
  }
#ifdef RICH
  float pud = 0.0;
  if (uDamp > 0.0 && uTide <= 0.0) {
    vec4 far = texture(uNoise, xz * 0.043 + 0.61); float shore = uPool.z > 0.0 ? smoothstep(1.22, 0.98, length((xz - uPool.xy) / uPool.zw) + (big.a - 0.5) * 0.12) : 0.0;
    float film = clamp(uDamp * smoothstep(0.30, 0.66, far.g * 0.6 + big.b * 0.4) + shore * 0.9, 0.0, 1.0), level = uDamp * smoothstep(0.49, 0.62, far.r * 0.62 + big.g * 0.38) * 1.08 + shore * 0.25;
    pud = smoothstep(level + 0.05, level - 0.07, h + (big.a - 0.5) * 0.10) * smoothstep(0.10, 0.30, level) * smoothstep(0.2, 0.9, zone.a);
    vec2 s = (texture(uNoise, xz * vec2(0.34, 0.52) + vec2(uTime * 0.016, uTime * 0.009)).rg - 0.5) * 0.045;
    alb *= mix(1.0, 0.62, film) * mix(1.0, 0.45, pud); rough = mix(mix(rough, rough * 0.52, film), 0.17, pud); lean = s + n.xz * 0.05; n = normalize(mix(n, vec3(s.x, 1.0, s.y), pud * 0.9)); ao = mix(ao, zone.r, pud * 0.7);
  }
#endif
${blood ? '  bloodOn(xz, alb, n, rough, spec);' : ''}
  float light = 1.0;
${eye ? '  eyeOn(p.xz, alb, n, light);' : ''}
  gBias = 0.0;
  float inside = uBuried + uTide > 0.0 ? 1.0 : smoothstep(0.02, 0.86, zone.a);     // the land dies under the trees
  vec3 c = shade(alb * mix(0.55, 1.0, zone.r), n, p, clamp(rough - spec, 0.05, 1.0), 0.0, ao * zone.b * mix(0.3, 1.0, inside), 0.0);
  c *= light * mix(0.4, 1.0, inside);
  c = finish(c, p, gl_FragCoord.xy) * lip;
  if (wet > 0.0) c = glass(c, lean, wet);
#ifdef RICH
  if (pud > 0.01) c = puddle(c, lean, pud);
#endif
  if (uVein.z + uVeil > 0.0) c *= 1.0 - vein(xz, big);
  gl_FragColor = vec4(c, 1.0);
}`;

// Nothing in nature stops on a line: the weights are spread over half a metre, the relief of the paintings does the rest.
function soften({ data, w, h }, passes) {
  let a = new Uint8Array(data), b = new Uint8Array(data.length);
  for (let n = 0; n < passes * 2; n++) {
    const row = n & 1, step = row ? w * 4 : 4, last = row ? h - 1 : w - 1;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 4; c++, i++) {
      const at = row ? y : x; b[i] = (a[at ? i - step : i] + 2 * a[i] + a[at < last ? i + step : i] + 2) >> 2;
    }
    [a, b] = [b, a];
  }
  return a;
}

export class Ground {
  constructor(stage) {
    this.stage = stage;
    this.uniforms = {
      ...lightUniforms, uGroundC: { value: null }, uGroundN: { value: null }, uSplat: { value: null }, uZone: { value: null }, uNoise: { value: null },
      uBounds: { value: new Vector4() }, uZoneRect: { value: new Vector4() }, uLayer: { value: new Vector4() }, uGain: { value: new Vector4(1, 1, 1, 1) }, uLevel: { value: new Vector4(1, 1, 1, 1) }, uPunch: { value: new Vector4() },
      uTile: { value: new Vector2() }, uTurn: { value: new Vector4() }, uScale: { value: new Vector4() }, uRelief: { value: new Vector4() }, uWorn: { value: new Vector4() }, uLush: { value: new Vector4() }, uAbyss: { value: 0 }, uBuried: { value: 0 }, uVein: { value: new Vector4() }, uVeil: { value: 0 }, uTide: { value: 0 }, uWet: { value: new Vector4() }, ...GLASS,
    };
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-0.5, 0, -0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, 0.5]), 3));
    g.setIndex([0, 1, 2, 2, 1, 3]);
    const { blood, eye, shared } = stage.chunks;
    this.material = new ShaderMaterial({ uniforms: Object.assign(this.uniforms, shared), vertexShader: VERT, fragmentShader: FRAG(blood, eye) });
    this.mesh = new Mesh(g, this.material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 30; this.mesh.name = 'ground';
  }
  build(zone, map, kit) {
    const b = zone.bounds, u = this.uniforms, abyss = !!(zone.floor && zone.floor.abyss);
    const grow = abyss ? 1 : 24, w = b.maxX - b.minX + grow * 2, h = b.maxZ - b.minZ + grow * 2;
    this.mesh.scale.set(w, 1, h);
    this.mesh.position.set((b.minX + b.maxX) / 2, 0, (b.minZ + b.maxZ) / 2);
    this.mesh.updateMatrixWorld();
    if (u.uSplat.value) u.uSplat.value.dispose();
    const s = zone.splat && zone.splat.data ? zone.splat : { w: 1, h: 1, data: new Uint8Array([255, 0, 0, 0]) };
    u.uSplat.value = dataTexture(soften(s, abyss ? 1 : 2), s.w, s.h);
    u.uBounds.value.set(b.minX, b.minZ, 1 / (b.maxX - b.minX), 1 / (b.maxZ - b.minZ));
    u.uZone.value = map.texture; u.uZoneRect.value.fromArray(map.rect);
    u.uAbyss.value = abyss ? 1 : 0; u.uBuried.value = zone.floor?.under ? HIGH * COT : 0;
    u.uGroundC.value = kit.groundC.texture; u.uGroundN.value = kit.groundN.texture; u.uNoise.value = kit.noise;
    kit.layersOf(zone.biome, u, zone); u.uTide.value = BIOMES[zone.biome]?.tide || 0;
    const turn = zone.turn ?? (zone.biome === 'cour' ? Math.PI / 4 : 0);
    u.uTile.value.set(Math.cos(turn), Math.sin(turn));
  }
}

// Flat paintings on the ground: medallion, cracks, stains. All in one draw call.
const D_VERT = /* glsl */`
attribute vec2 uv2; attribute vec3 aSpin; attribute vec4 aRect;
varying vec3 vPos, vSpin; varying vec2 vUv2; varying vec4 vRect;
void main() { vPos = position; vUv2 = uv2; vSpin = aSpin; vRect = aRect; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
const D_FRAG = (blood, eye) => /* glsl */`
#define LIT_GROUND
${LIGHT_GLSL}
varying vec3 vPos, vSpin; varying vec2 vUv2; varying vec4 vRect;
uniform sampler2D uDecalC, uDecalN, uZone;
uniform vec4 uZoneRect;
${blood || ''}
${eye || ''}
void main() {
  vec2 uv = vUv2;
${eye ? `  if (uEyeB.w >= 0.001) { uv = eyeBendUv(vPos.xz, uv); if (any(lessThan(uv, vRect.xy)) || any(greaterThan(uv, vRect.zw))) discard; }   // carved lines follow the lids` : ''}
  vec4 c = texture(uDecalC, uv);
  float alpha = c.a * vSpin.z;
  if (alpha < 0.02) discard;
  vec4 nh = texture(uDecalN, uv);
  vec2 t = nh.rg * 2.0 - 1.0; t.y = -t.y;                                  // image up is towards -Z
  t = vec2(t.x * vSpin.x - t.y * vSpin.y, t.x * vSpin.y + t.y * vSpin.x);
  vec3 n = normalize(vec3(t.x, 0.8 * sqrt(max(1.0 - dot(t, t), 0.05)), t.y));
  vec4 zone = texture(uZone, (vPos.xz - uZoneRect.xy) * uZoneRect.zw);
  vec3 alb = c.rgb * 0.9; float rough = clamp(nh.b, 0.1, 1.0), spec = 0.0, light = 1.0;
${blood ? '  bloodOn(vPos.xz, alb, n, rough, spec);' : ''}
${eye ? '  eyeOn(vPos.xz, alb, n, light);' : ''}
  gBias = 0.0;
  vec3 lin = shade(alb * mix(0.55, 1.0, zone.r), n, vPos, clamp(rough - spec, 0.05, 1.0), 0.0, zone.r * zone.b, 0.0) * light;
  gl_FragColor = vec4(finish(lin, vPos, gl_FragCoord.xy) * alpha, alpha);
}`;

export class Decals {
  constructor(stage) {
    const { blood, eye, shared } = stage.chunks;
    this.uniforms = Object.assign({ ...lightUniforms, uDecalC: { value: null }, uDecalN: { value: null }, uZone: { value: null }, uZoneRect: { value: new Vector4() } }, shared);
    this.material = new ShaderMaterial({
      uniforms: this.uniforms, vertexShader: D_VERT, fragmentShader: D_FRAG(blood, eye), transparent: true, depthWrite: false,
      blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
    });
    this.mesh = new Mesh(new BufferGeometry(), this.material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 1; this.mesh.name = 'decals'; this.mesh.visible = false;
  }
  build(zone, map, kit) { this.map = map; this.kit = kit; this.list = (zone.decals || []).filter((d) => kit.decals[d.id]); this.fill(); }
  // One more, while somebody is there: the black that a fire leaves. dims(k): how much of it is seen, 0 to 1.
  add(d) {
    if (!this.kit?.decals[d.id]) return null; const list = this.list; list.push(d); this.fill();
    return { dims: (k) => { d.alpha = k; const i = this.list.indexOf(d), a = this.mesh.geometry.getAttribute('aSpin'); if (i < 0 || !a) return; for (let j = 0; j < 4; j++) a.setZ(i * 4 + j, k); a.needsUpdate = true; }, remove: () => { const i = list.indexOf(d); if (i < 0) return; list.splice(i, 1); if (list === this.list) this.fill(); } };
  }
  fill() {
    const { list, map, kit } = this;
    this.mesh.geometry.dispose();
    const g = this.mesh.geometry = new BufferGeometry(), n = list.length;
    this.mesh.visible = n > 0;
    if (!n) return;
    const pos = new Float32Array(n * 12), uv = new Float32Array(n * 8), spin = new Float32Array(n * 12), rect = new Float32Array(n * 16), idx = [];
    list.forEach((d, i) => {
      const r = kit.decals[d.id], size = (d.size || r.size || 2) / 2, c = Math.cos(d.rot || 0), s = Math.sin(d.rot || 0), y = 0.004 + i * 0.0004;
      const hw = size, hh = size * (r.h / r.w);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([x, z], j) => {
        const lx = x * hw, lz = z * hh;
        pos.set([d.x + lx * c - lz * s, y, d.z + lx * s + lz * c], (i * 4 + j) * 3);
        uv.set([x < 0 ? r.u0 : r.u1, z < 0 ? r.v0 : r.v1], (i * 4 + j) * 2);
        spin.set([c, s, d.alpha ?? 1], (i * 4 + j) * 3); rect.set([r.u0, r.v0, r.u1, r.v1], (i * 4 + j) * 4);
      });
      idx.push(i * 4, i * 4 + 2, i * 4 + 1, i * 4 + 1, i * 4 + 2, i * 4 + 3);
    });
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setAttribute('uv2', new BufferAttribute(uv, 2));
    g.setAttribute('aSpin', new BufferAttribute(spin, 3));
    g.setAttribute('aRect', new BufferAttribute(rect, 4));
    g.setIndex(idx);
    const u = this.uniforms;
    u.uDecalC.value = kit.decalC; u.uDecalN.value = kit.decalN; u.uZone.value = map.texture; u.uZoneRect.value.fromArray(map.rect);
  }
}

// What there is under the ruins: nothing, slowly. Under the cliffs: the sea, grey, a long way down.
const A_FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform sampler2D uNoise, uSea; uniform vec3 uEye, uRight, uUp, uAhead, uWalls; uniform float uDeep;    // uWalls: of a house, the one on the left, the one on the right, and whether it is one
varying vec2 vNdc;
// Two copies of the same water that go their own way. Where one gives way to the other a crest breaks, and another one closes.
vec3 sea(vec2 p) {
  vec4 w = texture(uNoise, p * 0.011 + vec2(uTime * 0.0016, -uTime * 0.0007)); vec2 u = p * vec2(0.165, 0.215) + (w.xy - 0.5) * 0.26;
  vec3 a = texture(uSea, u + vec2(uTime * 0.011, uTime * 0.017)).rgb, b = texture(uSea, vec2(-u.x, u.y) * 1.27 + vec2(uTime * 0.013, uTime * 0.021) + 0.37).rgb;
  float t = texture(uNoise, p * 0.031 + vec2(-uTime * 0.006, uTime * 0.004)).g, k = smoothstep(0.36, 0.64, t + (a.g - b.g) * 0.9), far = texture(uNoise, p * 0.0063 + 0.17).r;
  vec3 c = mix(a, b, k); c *= c; c *= mix(0.55, 1.35, smoothstep(0.3, 0.7, far));                    // the wind darkens it by large stretches
  return c * (uSky * 1.7 + uMoon * (2.6 + 3.2 * shaft(vec3(p.x, -uDeep, p.y))));
}
// Torn banks of cloud, combed by a wind that never stops. x: how much there is, y: how lit its back is.
float mass(vec2 p, float t) {
  vec4 f = texture(uNoise, p * vec2(0.071, 0.145) + vec2(-t * 0.0022, t * 0.0009));
  return texture(uNoise, p * vec2(0.026, 0.047) + vec2(t * 0.0017, -t * 0.0006)).r * 0.70 + f.g * 0.21 + f.b * 0.09;
}
vec2 bank(vec2 q, float t, float lo, float hi) {
  vec4 w = texture(uNoise, q * 0.019 + vec2(t * 0.0007, 0.0));
  vec2 p = q + (w.xy - 0.5) * 5.0;
  float d = mass(p, t), up = mass(p - vec2(0.55, 0.9), t);                     // its back is lit from the upper left
  return vec2(smoothstep(lo, hi, d), clamp((d - lo) * 1.5 + (d - up) * 2.2 + 0.12, 0.0, 1.0));
}
void main() {
  vec3 d = uAhead + uRight * vNdc.x + uUp * vNdc.y; vec2 f = gl_FragCoord.xy;
  if (uDeep > 0.0) {
    vec2 q0 = (uEye + d * ((-uDeep - uEye.y) / d.y)).xz, q8 = (uEye + d * ((-7.0 - uEye.y) / d.y)).xz; vec2 spray = bank(q8 + vec2(uTime * 0.35, uTime * 0.2), uTime * 2.4, 0.42, 0.72);
    vec3 s = mix(sea(q0) * 1.3, (uFog + uMoon * 0.22) * mix(0.5, 1.75, spray.y), 0.16 + spray.x * 0.62); float air = 0.0;          // paler than the land: the water gives the sky back, and what hangs over it shows
    if (uShaft.w > 0.0) { for (int i = 0; i < 5; i++) { float h = -2.0 - 5.0 * (float(i) + bayer4(f)); air += shaft(vec3(0.0, h, 0.0) + vec3(1.0, 0.0, 1.0) * (uEye + d * ((h - uEye.y) / d.y))); } s += (uMoon + uSky * 0.4) * air * 0.008; }     // one sees them in the spray
    s *= 1.0 + (bayer4(f) - 0.5) * 0.24;
    gl_FragColor = vec4(max(toScreen(s * (1.0 - uDark)) + (bayer8(f) - 0.5) * (1.6 / 255.0), 0.0), 1.0); return;
  }
  vec3 q1 = uEye + d * ((-8.0 - uEye.y) / d.y), q2 = uEye + d * ((-26.0 - uEye.y) / d.y);
  vec2 low = bank(q2.xz * 0.7 + 41.0, uTime * 0.8, 0.36, 0.60), high = bank(q1.xz, uTime * 1.3, 0.42, 0.64);
  vec3 c = uFog * 0.07;                                                       // the bottom, if there is one
  c = mix(c, uFog * mix(0.10, 0.42, low.y), low.x);
  c = mix(c, uFog * mix(0.16, 0.66, high.y), high.x * 0.9);
  if (uSnow > 0.0) c = mix(c, uFog * (1.5 + 1.5 * low.x * low.y + 2.4 * high.x * high.y), uSnow);         // it snows: mist, and nothing under it
  c *= 1.0 + (bayer4(f) - 0.5) * 0.3;                                        // the painter's cross-hatching
  if (uWalls.z > 0.0) { float x = uEye.x - d.x * uEye.y / d.y; c *= 1.0 - smoothstep(-3.6, 0.1, max(uWalls.x - x, x - uWalls.y)); }     // a phone held sideways sees more than the room: the mist is gone where its walls stand, and there is nothing behind them
  gl_FragColor = vec4(max(toScreen(c * (1.0 - uDark)) + (bayer8(f) - 0.5) * (1.6 / 255.0), 0.0), 1.0);
}`;

export class Abyss {
  constructor() {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
    this.uniforms = { ...lightUniforms, uNoise: { value: null }, uEye: { value: new Vector3() }, uRight: { value: new Vector3() }, uUp: { value: new Vector3() }, uAhead: { value: new Vector3() }, uSea: { value: dataTexture(new Uint8Array([40, 44, 48, 255]), 1, 1) }, uDeep: { value: 0 }, uWalls: { value: new Vector3() } };
    this.material = new ShaderMaterial({
      uniforms: this.uniforms, depthWrite: false, fragmentShader: A_FRAG,
      vertexShader: 'varying vec2 vNdc; void main() { vNdc = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }',
    });
    this.mesh = new Mesh(g, this.material);
    this.mesh.frustumCulled = false; this.mesh.renderOrder = 40; this.mesh.visible = false; this.mesh.name = 'abyss';
  }
  // What this land shows down there, once its picture is here.
  dress(kit, id, snow = 0) { const s = snow ? null : kit.sea(id), u = this.uniforms; u.uDeep.value = s ? s.deep : 0; if (s) u.uSea.value = s.texture; }
  update(camera) {
    const u = this.uniforms, t = Math.tan((camera.fov * Math.PI) / 360), e = camera.matrixWorld.elements;
    u.uEye.value.setFromMatrixPosition(camera.matrixWorld);
    u.uRight.value.set(e[0], e[1], e[2]).multiplyScalar(t * camera.aspect);
    u.uUp.value.set(e[4], e[5], e[6]).multiplyScalar(t);
    u.uAhead.value.set(-e[8], -e[9], -e[10]);
  }
}
