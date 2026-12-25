import { ShaderMaterial, Color, Vector3, Vector4, DataTexture, RGBAFormat } from 'three';
import { lightUniforms, LIGHT_GLSL } from './light.js';

// Bodies, limbs, weapons, cloth: the same painting, the same night.

const flat = (r, g, b, a = 255) => { const t = new DataTexture(new Uint8Array([r, g, b, a]), 1, 1, RGBAFormat); t.needsUpdate = true; return t; };
const WHITE = flat(255, 255, 255), UP = flat(128, 128, 255), ROUGH = flat(255, 215, 0);

const VERT = /* glsl */`
#include <common>
#include <skinning_pars_vertex>
varying vec3 vPos, vNor, vRest; varying vec2 vUv1; varying float vCap, vGore;
#ifdef SEGMENTS
attribute float _seg; attribute float _cap;
uniform float uSegOn[12]; uniform float uGore[12]; uniform vec4 uSegAt[12];     // middle and radius of each segment, at rest
#endif
#ifdef USE_COLOR
varying vec3 vTone;
#endif
#ifdef LAYERS
attribute float _slot; uniform float uLayer[8]; uniform vec3 uDye[8];           // several garments, one body: which page each one is painted on, and its dye
flat varying float vLayer, vCloth; flat varying vec3 vDye;
#endif
#ifndef SEGMENTS
uniform float uTuck;                                                           // metres: the top of a cape lies under what covers the shoulders
#endif
void main() {
  vec3 transformed = position, objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0);
  vPos = w.xyz; vNor = mat3(modelMatrix) * objectNormal; vUv1 = uv; vRest = position; vCap = 0.0; vGore = 0.0;
#ifdef USE_COLOR
  vTone = color;
#endif
#ifdef LAYERS
  int slot = int(_slot + 0.5); vLayer = uLayer[slot]; vDye = uDye[slot]; vCloth = slot > 2 ? 1.0 : 0.0;       // SLOT of data/wear.js: flesh, hair and beard come first
#endif
  gl_Position = projectionMatrix * viewMatrix * w;
#ifndef SEGMENTS
  if (uTuck > 0.0) { vec4 v = viewMatrix * w; v.z -= uTuck * smoothstep(0.74, 0.86, uv.y); v = projectionMatrix * v; gl_Position.z = v.z / v.w * gl_Position.w; }
#endif
#ifdef SEGMENTS
  int s = int(_seg + 0.5), c = int(_cap + 0.5);
  vCap = _cap > 0.5 ? 1.0 : 0.0; vGore = 0.0;
  for (int i = 0; i < 12; i++) if (uGore[i] > 0.0) vGore = max(vGore, uGore[i] * (1.0 - smoothstep(0.55, 1.9, distance(position, uSegAt[i].xyz) / uSegAt[i].w)));   // wounds ignore the seams
  if (uSegOn[s] < 0.5 || (c > 0 && uSegOn[c - 1] > 0.5)) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
#endif
}`;

const FRAG = /* glsl */`
#define LIT_ACTOR
${LIGHT_GLSL}
varying vec3 vPos, vNor, vRest; varying vec2 vUv1; varying float vCap, vGore;
#ifdef USE_COLOR
varying vec3 vTone;
#endif
uniform sampler2D uNoise;
#ifdef LAYERS
uniform sampler2DArray map, normalMap, ormMap;
flat varying float vLayer, vCloth; flat varying vec3 vDye;
#define AT vec3(vUv1, vLayer)
#else
uniform sampler2D map, normalMap, ormMap;
#define AT vUv1
#endif
#ifdef SEGMENTS
#define LOD -0.6                                                          // painted faces must stay sharp at 70 pixels high
#else
#define LOD 0.0
#endif
uniform vec3 uTint; uniform float uSteel, uDim, uFlash, uVoid, uBurn, uDry, uShine, uRim, uBlood, uAlpha, uHatch, uStars, uApart, uEdge;
#ifdef SEGMENTS
uniform vec4 uArm; uniform vec3 uArmTo;                                           // his left arm at rest, from the shoulder to the end of the fingers, and how much of it has gone black
#endif
vec3 tangentNormal(vec3 N, vec3 m) {
  vec3 p1 = dFdx(vPos), p2 = dFdy(vPos); vec2 u1 = dFdx(vUv1), u2 = dFdy(vUv1);
  vec3 a = cross(p2, N), b = cross(N, p1);
  vec3 T = a * u1.x + b * u2.x, B = a * u1.y + b * u2.y;
  float k = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20));
  return normalize(T * k * m.x - B * k * m.y + N * m.z);
}
float chance(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
// Another night, seen through what he wears: it is far behind him, and it follows him only a little.
vec3 beyond(vec2 dot_) {
  dot_ = floor(dot_ + vec2(uFocus.x, -uFocus.z * 0.67) * 21.0);
  vec2 cell = floor(dot_ / 6.0), at = dot_ - cell * 6.0, home = floor(vec2(chance(cell), chance(cell + 7.7)) * 5.0); float big = step(0.93, chance(cell + 3.1)), on = step(0.42, chance(cell + 1.3));
  vec2 far = abs(at - home - 0.5 * big); float star = on * step(max(far.x, far.y), 0.5 * big + 0.01), cloud = texture(uNoise, dot_ * vec2(0.0052, 0.0083)).r * 0.65 + texture(uNoise, dot_ * vec2(0.021, 0.027)).g * 0.35;
  return mix(vec3(0.012, 0.014, 0.022), vec3(0.075, 0.085, 0.115), step(bayer4(dot_) * 0.22 + 0.52, cloud)) + star * mix(vec3(0.36, 0.38, 0.42), vec3(0.86, 0.90, 0.95), max(big, chance(cell + 5.9)));
}
void main() {
  vec3 N = normalize(gl_FrontFacing ? vNor : -vNor);
#ifndef SEGMENTS
  if (uShine < 0.01) N = normalize(dot(vNor, uView) < 0.0 ? -vNor : vNor);       // cloth: we always look at the side that faces us
#endif
  vec4 tex = texture(map, AT, LOD);
  vec3 alb = tex.rgb * uTint, orm = texture(ormMap, AT).rgb;
#ifdef LAYERS
  alb *= vDye;
#endif
#ifdef USE_COLOR
  alb *= vTone;
#endif
  vec3 n = tangentNormal(N, (texture(normalMap, AT, LOD * 0.6).xyz * 2.0 - 1.0) * vec3(2.0, 2.0, 1.0));       // seen from far away: relief is pushed
  float ao = orm.r, rough = orm.g, metal = orm.b, thick = 0.0;
  if (uSteel > 0.5) {                                                     // no metal map: steel is what is grey and light in the painting
    float hi = max(tex.r, max(tex.g, tex.b)), sat = (hi - min(tex.r, min(tex.g, tex.b))) / max(hi, 0.001);
    float k = max((1.0 - smoothstep(0.16, 0.38, sat)) * smoothstep(0.03, 0.14, hi), smoothstep(0.2, 0.4, hi) * step(tex.b, tex.g));                  // and gold is what is yellow and light
    k *= min(uShine, 1.0); metal = k; rough = mix(rough, 0.34, k);
  }
  vec2 q = vec2(vRest.x + vRest.z * 0.8, vRest.y);
  vec4 ns = texture(uNoise, q * vec2(1.35, 0.42)), nf = texture(uNoise, q * vec2(2.9, 2.6) + 0.37);
  float gore = max(vGore, uBlood);

  if (vCap > 0.5) {                                                       // the inside: skin, fat, muscle, bone, marrow
    vec2 c = vUv1 - 0.5; float r = length(c) * 2.0, a = atan(c.y, c.x);
    r += (texture(uNoise, vec2(a * 0.32, 0.7)).b - 0.5) * 0.16;
    float fib = texture(uNoise, vec2(a * 1.9, r * 0.35)).a;
    vec3 meat = mix(vec3(0.17, 0.012, 0.01), vec3(0.34, 0.035, 0.025), fib), fat = vec3(0.46, 0.27, 0.12), bone = vec3(0.62, 0.52, 0.38), skin = vec3(0.16, 0.05, 0.04);
    meat = mix(meat, vec3(0.022, 0.018, 0.017) * (0.6 + fib), uDry); fat = mix(fat, vec3(0.05, 0.042, 0.036), uDry); bone = mix(bone, vec3(0.30, 0.27, 0.23), uDry); skin = mix(skin, vec3(0.03), uDry);
    alb = mix(vec3(0.10, 0.006, 0.006) * (1.0 - uDry * 0.8), bone, smoothstep(0.13, 0.19, r));
    alb = mix(alb, meat, smoothstep(0.30, 0.36, r));
    alb = mix(alb, fat, smoothstep(0.80, 0.86, r) * (1.0 - uDry * 0.5));
    alb = mix(alb, skin, smoothstep(0.91, 0.96, r));
    n = normalize(N + vec3(fib - 0.5, 0.0, nf.r - 0.5) * 0.7);
    rough = mix(0.22, 0.8, uDry); metal = 0.0; ao = mix(1.0, 0.75, smoothstep(0.2, 0.5, r));
  } else if (gore > 0.004) {                                              // blood that has run down the cloth
    float run = ns.g * 0.62 + nf.b * 0.38;
    float k = smoothstep(1.02 - gore * 0.95, 1.10 - gore * 0.80, run + 0.1);
    vec3 red = mix(vec3(0.078, 0.004, 0.004), vec3(0.014, 0.011, 0.010), uDry);
    alb = mix(alb, mix(red, red * alb * 5.0, 0.35), k * 0.93);
    rough = mix(rough, 0.28, k * (1.0 - uDry * 0.6)); metal *= 1.0 - k * 0.8;
  }
#ifdef SEGMENTS
  if (uArm.w > 0.0) {                                                     // what he has read and called climbs in him, from the fingers up; its roots are a little ahead of it
    vec3 v = uArmTo - uArm.xyz, o = vRest - uArm.xyz; float s = dot(o, v) / dot(v, v), up = s - 1.0 + uArm.w * 1.12;
    if (s > -0.14 && up > -0.2 && length(o - v * s) < 0.17) {
      float root = texture(uNoise, vec2(vRest.y * 5.5 + vRest.z * 4.0, s * 0.85)).b, k = max(smoothstep(-0.02, 0.03, up + (nf.r - 0.5) * 0.10), smoothstep(-0.2, 0.0, up) * smoothstep(0.52, 0.62, root));
      alb = mix(alb, vec3(0.0035, 0.0035, 0.005) + vec3(0.05, 0.055, 0.06) * smoothstep(0.66, 0.74, root) * step(0.05, up), k); rough = mix(rough, 0.42, k); metal *= 1.0 - k;
    }
  }
#endif
  float ember = 0.0;
  if (uBurn > 0.001) {                                                    // fire eats the cloth from its edges
    float f = nf.g * 0.55 + nf.r * 0.25 + texture(uNoise, q * vec2(7.0, 6.1)).b * 0.2 + (1.0 - uBurn * 1.4);
    ember = smoothstep(0.62, 0.57, f) * smoothstep(0.47, 0.56, f) + smoothstep(0.5, 0.3, f) * smoothstep(0.62, 0.8, nf.b) * 0.35;
    alb = mix(alb, vec3(0.006), smoothstep(0.66, 0.54, f));
  }
  if (uAlpha < 0.995 && uAlpha < bayer8(gl_FragCoord.xy) + 0.01) discard;

  gBias = 0.55; gWrap = 0.0; gGaze = 1.4; gOwn = 0.5; gKey = 1.0;
  float low = 1.0;
#ifdef SEGMENTS
  // painted like the rest: black hearts, pale tips, dark creases, feet in the dark. Bodies stay darker than the ground they stand on.
  low = mix(0.5, 1.0, smoothstep(0.1, 1.2, vPos.y));
  float pale = dot(alb, vec3(0.3, 0.59, 0.11));
  if (vCap < 0.5) alb = max(mix(vec3(pale), alb, 1.3), 0.0) / (1.0 + 2.8 * pale);      // linen and bone never outshine the ground, blades do
  alb *= mix(0.62, 1.32, smoothstep(0.006, 0.2, pale)) * mix(0.58, 1.0, ao) * (0.45 - 0.13 * metal) * low;
#else
  float wool = step(uShine, 0.01), undyed = 0.0;                          // dyed cloth keeps its colour, whatever the light
  if (wool > 0.5) {
    float l = dot(alb, vec3(0.3, 0.59, 0.11));
    undyed = smoothstep(0.06, 0.24, l);                                    // pale wool turns into the dark, it does not go black
    alb = alb * mix(vec3(0.8, 1.0, 1.05) * 1.9, vec3(1.52, 1.5, 1.66), undyed) / (1.0 + l * 14.0) * mix(mix(0.3, 0.72, undyed), 1.0, smoothstep(0.45 - 0.25 * undyed, 0.97 - 0.2 * undyed, dot(N, uView)));
    n = normalize(uView + (n - uView) * (1.9 + 0.2 * undyed));                             // folds are pushed, as a painter would
    gOwn = 0.85; gKey = mix(0.75, 0.55, undyed); gGaze = mix(0.35, 1.25, undyed); gWrap = 0.45 * undyed;
  }
#endif
#ifndef SEGMENTS
  if (metal > 0.01) { vec3 dn = fwidth(n); rough = sqrt(min(rough * rough + min(dot(dn, dn) * 0.5, 0.3), 1.0)); }          // a glint narrower than a dot comes and goes: it spreads instead
#endif
  float nv = clamp(dot(n, uView), 0.0, 1.0), turn = 1.0 - clamp(dot(N, uView), 0.0, 1.0);
  float bend = length(fwidth(N)), round_ = smoothstep(0.02, 0.16, bend) * (1.0 - smoothstep(0.7, 1.3, bend)), rim = smoothstep(0.4, 0.8, turn) * round_;      // flat cloth and tangled hair have no edge of light
#ifndef SEGMENTS
  round_ *= 1.0 - 0.7 * undyed;
#endif
  vec3 c = shade(alb * uDim * mix(1.0, 0.3, smoothstep(0.35, 0.8, turn) * round_), n, vPos, clamp(rough, 0.12, 1.0), metal, ao, thick);
#ifndef SEGMENTS
  if (undyed > 0.0) c = mix(c, max(c, 0.56 * shade(alb * uDim, normalize(uView * 0.9 + n * 0.75 + vec3(-0.3, 0.2, 0.0)), vPos, 0.95, 0.0, 1.0, 0.0)), undyed);      // the side that turns its back on the moon is still the colour of the hood
#endif
  // silhouettes come off the ground by a line of ink, and off the dark by a cold line from the sky, a green one on the side of the gaze, a warm one near a fire
  vec3 lw = uGazePos - vPos; float d2 = dot(lw, lw), fall = min(gazeFall(lw), 2.6);
  vec3 left = normalize(uMoonDir - uView * dot(uMoonDir, uView));
  vec3 cold = mix(uMoon, dot(uMoon, vec3(0.4, 0.4, 0.2)) * vec3(0.8, 1.0, 1.3), 0.6);
#ifndef SEGMENTS
  rim *= 1.0 - 0.6 * wool;
#endif
  c += uRim * rim * (cold * clamp(dot(N, left) * 1.5 - 0.15, 0.0, 1.0) * (1.0 - uDark) + uGazeCol * fall * 0.35 * clamp(dot(N, lw * inversesqrt(d2 + 1e-4)) * 1.3 - 0.1, 0.0, 1.0) + gEdge * 0.3) * (0.32 + alb * 2.0);
#ifdef RICH
  {                                                                       // what turns away from us gives back the light that comes from behind: thin on cloth, sharp on steel
    float f = turn * turn * turn * (1.0 - 0.6 * rough) * round_, v = moonVis(vPos) * breathes(landsAt(vPos)); vec3 k = normalize(vec3(-uFall.x, 1.0, -uFall.y));
    c += uKey * v * (1.0 - uDark) * f * smoothstep(-0.35, 0.55, dot(N, k)) * (0.42 + alb * 3.0) + panes(vPos) * f * 0.30 + gEdge * f * 0.22;
  }
#endif
#ifdef SEGMENTS
  // what lives and wants you (uRim over 1): the night lies on its head and shoulders, whatever the ground is
  if (uRim > 1.01) c += cold * (uRim - 1.0) * (1.0 - uDark) * smoothstep(0.25, 0.95, dot(n, normalize(left + vec3(0.0, 0.9, 0.0)))) * (0.055 + alb * 2.6) * low * (1.0 - vCap);
#endif
  // steel holds whatever light there is
  if (metal > 0.05) {
    float e = dot(reflect(-uView, n), vec3(-0.53, 0.84, 0.1));
#ifdef SEGMENTS
    e = (0.12 + 1.1 * smoothstep(0.35, 0.97, e)) * low;                     // armour is dark, and shines by its edges
#else
    e = 0.3 + 0.7 * smoothstep(-0.2, 0.9, e);
#endif
    c += uShine * metal * (alb * 1.6 + 0.05) * e * ((uSky * 2.4 + uMoon * 1.2) * (1.0 - uDark) + mix(uGazeCol, vec3(0.8, 1.0, 0.8), 0.4) * fall * 0.5) * ao;
  }
  c += ember * vec3(2.6, 0.62, 0.09) * (0.7 + 0.3 * sin(uTime * 23.0 + vRest.y * 40.0));
  c += uFlash * (pow(1.0 - nv, 1.6) * vec3(1.5, 1.6, 1.45) + alb * 0.5);
  vec3 o = finish(c, vPos, gl_FragCoord.xy);
  if (uVoid > 0.0) {                                                      // taken away: no light, then no edge, then nothing
    float hole = smoothstep(0.32, 1.0, uVoid) * 1.12;
    if (hole > 0.0 && pow(nv, 0.7) * 0.72 + nf.g * 0.28 < hole) discard;
    o *= 1.0 - smoothstep(0.0, 0.3, uVoid);
  }
  if (uEdge > 0.0) o += uEdge * vec3(0.36, 0.40, 0.44) * smoothstep(0.50, 0.85, turn) * round_ * smoothstep(0.30, 0.55, nf.b);                 // black before black: a line around it, broken here and there, is all that tells it apart
#ifdef LAYERS
  float worn = vCloth;
#elif defined(SEGMENTS)
  const float worn = 0.0;
#else
  float worn = wool;
#endif
  if (uStars * worn > 0.0) {                                              // what he wears opens, from his shoulders down
    float down = clamp(1.0 - vPos.y / 1.7, 0.0, 1.0) * 0.75 + nf.r * 0.25, open_ = uStars * 1.12 - down;
    if (open_ > 0.0) o = beyond(gl_FragCoord.xy) + vec3(0.34, 0.38, 0.44) * smoothstep(0.55, 0.9, turn) * round_ + vec3(0.50, 0.47, 0.39) * (1.0 - smoothstep(0.0, 0.035, open_)) * step(uStars, 0.999);
  }
  if (uHatch > 0.0) {                                                     // struck out: what is between the strokes is not him any more
    vec2 g = floor(gl_FragCoord.xy); float along = g.x + g.y * 0.5, k = g.y - g.x * 0.5 + floor(2.2 * sin(along * 0.045) + 1.4 * sin(along * 0.19)), n = floor(k / 6.0), at = k - n * 6.0 + floor(chance(vec2(n, floor(along / 23.0))) * 2.0);
    if (chance(vec2(n, 4.0)) < uHatch * 1.05) { if (at > 3.5) { if (bayer4(g) < uHatch * 1.05) discard; } else o = at > 2.5 ? vec3(0.50, 0.47, 0.39) * (0.55 + 0.7 * chance(vec2(floor(along / 5.0), n))) : vec3(0.0); }
  }
  gl_FragColor = vec4(o, 1.0 - uApart);                                   // uApart: nothing that is done to the picture is done to him (fx/post.js)
}`;

const NOWHERE = Array.from({ length: 12 }, () => new Vector4(0, 1, 0, 9));
// Middle and radius of every segment of a body at rest, measured once per geometry.
export function segmentsAt(geometry) {
  const known = geometry.userData.segmentsAt; if (known) return known;
  const p = geometry.attributes.position, s = geometry.attributes._seg, out = Array.from({ length: 12 }, () => new Vector4(0, 0, 0, 0)), n = new Float32Array(12);
  if (!p || !s) return NOWHERE;
  for (let i = 0; i < p.count; i++) { const k = Math.round(s.getX(i)), o = out[k]; o.x += p.getX(i); o.y += p.getY(i); o.z += p.getZ(i); n[k]++; }
  for (let k = 0; k < 12; k++) if (n[k]) { out[k].x /= n[k]; out[k].y /= n[k]; out[k].z /= n[k]; }
  for (let i = 0; i < p.count; i++) { const k = Math.round(s.getX(i)), o = out[k]; o.w += Math.hypot(p.getX(i) - o.x, p.getY(i) - o.y, p.getZ(i) - o.z); }
  for (let k = 0; k < 12; k++) out[k].w = Math.max(0.05, n[k] ? (out[k].w / n[k]) * 1.35 : 0.05);
  return (geometry.userData.segmentsAt = out);
}
const NOISE = { value: null };
export const setNoise = (t) => { NOISE.value = t; };

function make(o, segments) {
  const uniforms = {
    ...lightUniforms, uNoise: NOISE,
    map: { value: o.map || WHITE }, normalMap: { value: o.normalMap || UP }, ormMap: { value: o.ormMap || ROUGH },
    uTint: { value: new Vector3(1, 1, 1) }, uDim: { value: o.dim ?? (segments ? 0.8 : 1) }, uFlash: { value: 0 }, uVoid: { value: 0 }, uBurn: { value: 0 }, uAlpha: { value: 1 }, uHatch: { value: 0 }, uStars: { value: 0 }, uApart: { value: 0 }, uEdge: { value: 0 },
    uSteel: { value: !segments && o.map && !o.ormMap ? 1 : 0 }, uDry: { value: o.flesh === 'black' ? 1 : 0 }, uShine: { value: o.shine ?? 1 }, uRim: { value: o.rim ?? 1 }, uBlood: { value: 0 },
  };
  if (segments) { uniforms.uSegOn = { value: new Float32Array(12).fill(1) }; uniforms.uGore = { value: new Float32Array(12) }; uniforms.uSegAt = { value: NOWHERE }; uniforms.uArm = { value: new Vector4() }; uniforms.uArmTo = { value: new Vector3(1, 0, 0) }; }
  else uniforms.uTuck = { value: 0 };
  if (o.layers) { uniforms.uLayer = { value: o.layers }; uniforms.uDye = { value: o.dyes }; }
  if (o.tint) { const t = o.tint; if (t.isColor) uniforms.uTint.value.set(t.r, t.g, t.b); else if (typeof t === 'number' || typeof t === 'string') { const c = new Color(t); uniforms.uTint.value.set(c.r, c.g, c.b); } else uniforms.uTint.value.fromArray(t.isVector3 ? t.toArray() : t); }
  const m = new ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: FRAG, defines: segments ? (o.layers ? { SEGMENTS: '', LAYERS: '' } : { SEGMENTS: '' }) : {}, side: o.side ?? (segments ? 0 : 2), vertexColors: !!o.vertexColors });
  m.name = segments ? 'body' : 'rigid';
  return m;
}
// Skinned bodies cut in segments. layers, dyes: a dressed one, its maps are arrays (see src/gfx/wardrobe.js).
export const charMaterial = (o) => make(o, true);
// Weapons, capes, loose things. Same uniforms without the segments; uBlood is the blood on it (0..1).
export const rigidMaterial = (o) => make(o, false);
