import { Vector2, Vector3, Vector4, DataTexture, RGBAFormat, FloatType, NearestFilter } from 'three';
import { FINE, RICH } from './fineflag.js';

// The night. One lighting function for every material of the game.
//
// Use:  new ShaderMaterial({ uniforms: { ...lightUniforms, mine: { value } },
//                            fragmentShader: LIGHT_GLSL + `... gl_FragColor = vec4(finish(shade(...), wpos, gl_FragCoord.xy), 1.0);` })
// The spread copies references to the { value } objects, so all materials follow the Stage. Never clone or merge these uniforms.
// Everything is linear until finish(), which returns display values (sRGB): write them as they are.
//
// Optional defines, before LIGHT_GLSL:
//   LIT_PLAIN   no shadow lookup at all (particles, mist)         LIT_GROUND  flat ground: reads the ground shadow map once
//   LIT_ACTOR   characters: shadow of the walls, not of themselves   (none)      walls, sprites, loose things: both

export const MAX_FIRES = 5;            // lit at the same time; a pixel only pays for those that reach it
export const CAST_H = 2.8;            // height from which the gaze throws the shadow of bodies

const blank = (r, g, b, a) => {
  const t = new DataTexture(new Float32Array([r, g, b, a]), 1, 1, RGBAFormat, FloatType);
  t.minFilter = t.magFilter = NearestFilter; t.needsUpdate = true;
  return t;
};
export const NO_POLAR = blank(1e6, 0, 1e6, 0);
export const NO_CAST = blank(0, 0, 0, 0), ALL_LIT = blank(1, 1, 1, 1);

const array = (n, make) => Array.from({ length: n }, make);

export const lightUniforms = {
  uGazePos: { value: new Vector3(0, 1.35, 0) },
  uGazeAim: { value: new Vector2() },                // where its pool of light lies, xz from there: it can look elsewhere, the shadows do not turn
  uGazeRad: { value: 6.5 },                          // metres: nothing is lit beyond
  uGazeInt: { value: 1 },
  uGazeCol: { value: new Vector3(0.36, 1.0, 0.42) },
  uFirePos: { value: array(MAX_FIRES, () => new Vector4(0, -99, 0, 0)) },   // xyz, radius in metres (0: off)
  uFireCol: { value: array(MAX_FIRES, () => new Vector3(0, 0, 0)) },        // colour x intensity x flicker
  uFireRow: { value: new Float32Array(MAX_FIRES) },                         // row of the fire in uPolarFire (-1: it goes through everything)
  uFireChan: { value: array(MAX_FIRES, () => new Vector4(1, 0, 0, 0)) },    // its channel in uFireMap
  uFireMap: { value: ALL_LIT },                      // ground: what each fire of the place reaches
  uFireRect: { value: new Vector4(0, 0, 1, 1) },     // corner xz, 1 / size
  uSky: { value: new Vector3(0.055, 0.075, 0.095) },
  uUnder: { value: new Vector3(0.02, 0.028, 0.024) },
  uMoon: { value: new Vector3(0.1, 0.14, 0.2) },
  uMoonDir: { value: new Vector3(-0.52, 0.74, 0.43).normalize() },          // towards the moon: upper left
  uFog: { value: new Vector3(0.03, 0.045, 0.045) },
  uMist: { value: 0.35 },
  uDark: { value: 0 },                               // 1: only the gaze exists
  uExposure: { value: 1 },
  uTime: { value: 0 },
  uFocus: { value: new Vector3() },                  // what the camera follows, on the ground
  uView: { value: new Vector3(0, Math.sin(42 * Math.PI / 180), Math.cos(42 * Math.PI / 180)) },   // towards the camera
  uPolar: { value: NO_POLAR },                       // gaze: per angle, near distance and slope of a tall and of a low occluder
  uPolarFire: { value: NO_POLAR },                   // the same, one row per fire
  uCast: { value: NO_CAST },                         // ground map around the gaze. R bodies, G bodies from the nearest fire, B walls and props, A contact
  uCastW: { value: new Vector4(0, 0, 0, 0) },        // centre xz, 1 / size, on
  uCastF: { value: new Vector4(0, 0, 0, -1) },       // the same for the fire. w: index of the fire, or -1
  uShaft: { value: new Vector4(0, 0, 0, 0) },        // where the clouds let the light through: how far they have gone (metres xz), how much it takes to go through them (0.2 open, 1.2 nearly shut), how strong it is (0: nowhere)
  uDoor: { value: [new Vector4(0, 0, 0, 0), new Vector4(0, 0, 0, 0)] },         // inside a house of stone: where one leaves it, xz, and which way that is, xz. What lies behind is nearly black
  uHole: { value: new Vector4(0, 0, 0, 0) },         // where a vault has come down: centre xz and radius of the one beam that enters there, instead of those of the clouds (0: nowhere)
  uWell: { value: new Vector3(0, 0, 0) },            // the colour of it: under the ground there is no other moon
  uGale: { value: new Vector4(0, 1, 0, 0) },         // the gust (gale() below): its direction xz, how far its front has come that way, how strong it is
  uSnow: { value: 0 },                               // how much snow lies on what looks at the sky, 0 to 1
  uPale: { value: 0 },                               // how pale the walls are, 0 to 1: the hall of the scholars
  uEnds: { value: new Vector4(0, 0, 0, 0) },         // under the ground, the light stops there: north end z, south end z, metres it takes (0: nowhere)
  // The graphic trial (gfx/fine.js). All of it is still while FINE is false.
  uKey: { value: new Vector3() },                    // what comes straight from the moon, colour x strength
  uFall: { value: new Vector4(0.9, 0.6, 0, 0) },     // where a shadow goes: metres xz for each metre of height; z: how much the light breathes; w: 1 when there is a map
  uMoonMap: { value: NO_CAST },                      // the place seen along the moon, laid on the ground: what stands in its way under 1 m, from 1 to 3 m, and higher
  uMoonRect: { value: new Vector4(0, 0, 1, 1) },     // corner xz, 1 / size
  uGlassMap: { value: NO_CAST },                     // the colour of the panes it goes through, laid down in the same way
  uGlassK: { value: 0 },                             // how strong that is, 0: there is no window
  uDamp: { value: 0 },                               // how wet the ground is, 0 to 1
  uPool: { value: new Vector4(0, 0, 0, 0) },         // the water that throws its light around: centre xz, half axes (0: none)
  uPit: { value: array(2, () => new Vector4(0, 0, 0, 0)) },                 // what black magic opens in the ground: centre xz, radius (0: none), where in its own noise
};

// A gust that goes over the land. It falls on a place at once, stays there a second and leaves; inside it the grass runs in waves. gale() says the same as the shaders, for whoever stands in it.
export const GUST = 11.5;                              // metres from its front to its tail
// How much of the rock is left above the spray that climbs along it: torn, and never still. Needs uNoise.
export const SPRAYED = /* glsl */`
float sprayed(vec3 p) {
  vec2 q = vec2(p.x + p.z * 0.6, p.y * 0.8 - p.z * 0.3); float w = texture(uNoise, q * vec2(0.07, 0.11) + vec2(uTime * 0.006, -uTime * 0.004)).r * 0.7 + texture(uNoise, q * 0.31 + vec2(uTime * 0.011, 0.0)).g * 0.3;
  return smoothstep(-4.4, -1.3, p.y + (w - 0.5) * 5.2);
}`;
export const GALE_GLSL = /* glsl */`
uniform vec4 uGale;
float gale(vec2 p) {
  if (uGale.w <= 0.0) return 0.0;
  float a = dot(p, vec2(uGale.y, -uGale.x)), d = uGale.z - dot(p, uGale.xy) + 0.8 * sin(a * 0.43) + 0.35 * sin(a * 1.3 + 1.0); if (d <= 0.0 || d >= ${GUST.toFixed(1)}) return 0.0;
  return smoothstep(0.0, 1.1, d) * (1.0 - smoothstep(${(GUST * 0.35).toFixed(3)}, ${GUST.toFixed(1)}, d)) * (0.62 + 0.38 * sin(d * 1.9 + 1.6 * sin(a * 0.55) + 0.6 * sin(a * 1.7))) * uGale.w;
}
// Grass that is laid down shows its pale side.
vec3 paled(vec3 c, float h, float k) { return mix(c, vec3(dot(c, vec3(0.3, 0.55, 0.15))) * vec3(0.94, 1.04, 1.0), k * 0.6) * (1.0 + k * (0.7 + 2.2 * h)); }`;
const ease = (a, b, x) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
export function gale(g, x, z) {
  if (!g || !(g.k > 0)) return 0; const a = x * g.z - z * g.x, d = g.far - x * g.x - z * g.z + 0.8 * Math.sin(a * 0.43) + 0.35 * Math.sin(a * 1.3 + 1);
  return d <= 0 || d >= GUST ? 0 : ease(0, 1.1, d) * (1 - ease(GUST * 0.35, GUST, d)) * g.k;
}

export const LIGHT_GLSL = /* glsl */`
${FINE ? '#define FINE' : ''}
${RICH ? '#define RICH' : ''}
#define FIRES ${MAX_FIRES}
uniform vec3 uGazePos, uGazeCol, uSky, uUnder, uMoon, uMoonDir, uFog, uFocus, uView;
uniform vec2 uGazeAim;
uniform float uGazeRad, uGazeInt, uMist, uDark, uExposure, uTime, uSnow, uPale;
uniform vec4 uShaft, uHole, uDoor[2];
uniform vec3 uWell;
uniform vec4 uFirePos[FIRES];
uniform vec3 uFireCol[FIRES];
uniform float uFireRow[FIRES];
#ifndef LIT_PLAIN
uniform highp sampler2D uPolar, uPolarFire;
uniform sampler2D uCast;
uniform vec4 uCastW, uCastF;
#ifdef FINE
uniform sampler2D uMoonMap, uGlassMap;
#endif
#ifdef LIT_GROUND
uniform sampler2D uFireMap; uniform vec4 uFireRect, uFireChan[FIRES];
#endif
#endif

float gBias = 0.12;       // set before shade(): metres a surface is moved towards the light for the shadow test
vec2 gSpan = vec2(0.0);   // set before shade(): how much of a long thing there is on the left of this point and on its right, metres. It does not lie in its own shadow
float gWrap = 0.18;       // set before shade(): how far the light turns round a volume
float gGaze = 1.0;        // set before shade(): share of the light of the gaze this surface takes
float gKey = 0.0;         // set before shade(): 1 = the moon models the volume, the rest of the night steps back (bodies)
float gOwn = 0.0;         // set before shade(): how much a surface keeps its own hue against the colour of the lights (bodies)
#ifdef LIT_ACTOR
vec3 gEdge = vec3(0.0);   // what shade() has found: light of the fires on this side of the body, for its edge
#endif
#define HAS_GBODY
float gBody = 1.0;        // set before shade(): how much the shadows of bodies count on the ground
#ifdef LIT_GROUND
vec4 gCast = vec4(0.0);   // what shade() has read in uCast: bodies, fire, walls, contact
vec4 gFires = vec4(-1.0); // and in uFireMap, once for all the fires
#endif

#ifdef FINE
uniform vec3 uKey; uniform vec4 uFall, uMoonRect, uPool; uniform float uGlassK, uDamp;
// Clouds go by, high up and slowly: the light of the moon is never twice the same. No texture: it is asked for everywhere, and in the air.
float breathes(vec2 g) {
  vec2 q = g * 0.16 + vec2(uTime * 0.045, uTime * 0.021); float a = sin(q.x + 1.3 * sin(q.y * 0.7 + 0.4)) + 0.7 * sin(q.y * 1.3 - q.x * 0.6 + 1.9 + 0.8 * sin(q.x * 1.7)) + 0.35 * sin(q.x * 2.9 + q.y * 2.3);
  return mix(1.0, 0.30 + 0.85 * smoothstep(-1.2, 1.1, a), uFall.z);
}
vec2 landsAt(vec3 p) { return p.xz + uFall.xy * max(p.y, 0.0); }
#ifndef LIT_PLAIN
// Part of the moon that reaches p. What stands in the same slice of height as p is left out: a painted thing does not lie in its own shadow.
float moonVis(vec3 p) {
  if (uFall.w < 0.5) return 1.0;
  vec2 g = landsAt(p); vec4 m = textureLod(uMoonMap, (g + sin(uTime * vec2(0.7, 0.9) + g.yx * 0.8) * 0.035 - uMoonRect.xy) * uMoonRect.zw, 0.0);
  vec3 k = 1.0 - m.rgb * vec3(1.0 - smoothstep(0.02, 0.30, p.y), 1.0 - smoothstep(0.55, 1.0, p.y), 1.0 - smoothstep(2.2, 3.0, p.y)) * vec3(0.94);
  return k.x * k.y * k.z;
}
vec3 panes(vec3 p) { return uGlassK <= 0.0 || p.y > 3.2 ? vec3(0.0) : textureLod(uGlassMap, (landsAt(p) - uMoonRect.xy) * uMoonRect.zw, 0.0).rgb * uGlassK * (1.0 - smoothstep(2.0, 3.2, p.y)); }
#endif
// What moving water throws on all that stands round it: a net of light, drawn by arithmetic.
float nearWater(vec3 p) { if (uPool.z <= 0.0) return 0.0; vec2 q = (p.xz - uPool.xy) / uPool.zw; return smoothstep(1.75, 0.80, length(q)) * exp(-max(p.y, 0.0) * 0.55); }
float net(vec3 p) {
  vec2 q = (p.xz + vec2(p.y * 0.9, -p.y * 0.7)) * 1.55, i = q; float t = uTime * 0.42, c = 0.0;
  for (int n = 0; n < 3; n++) { float a = t * (1.0 - 0.29 * float(n)); i = q + vec2(cos(a - i.x) + sin(a + i.y), sin(a - i.y) + cos(a + i.x)); c += 1.0 / length(vec2(1.0 / (sin(i.x + a) + 1.0001), 1.0 / (cos(i.y + a) + 1.0001)) + 1e-3); }
  c *= 0.3333; return pow(clamp(c, 0.0, 1.4), 5.0);
}
#endif
// Ordered 8x8 pattern, 0..1.
float bayer2(vec2 a) { a = floor(a); return fract(a.x * 0.5 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(a * 0.5) * 0.25 + bayer2(a); }
float bayer8(vec2 a) { return bayer4(a * 0.5) * 0.25 + bayer2(a); }

// l: from the point to the gaze.
float gazeFall(vec3 l) {
  l.xz += uGazeAim; float d2 = dot(l, l);
  float w = clamp(1.0 - d2 / (uGazeRad * uGazeRad), 0.0, 1.0);
  return uGazeInt * w * w * (4.2 / (0.75 + d2) + 0.6);
}
float fireFall(float d2, float r) {
  float w = clamp(1.0 - d2 / (r * r), 0.0, 1.0);
  return w * w * 7.0 / (0.9 + d2);
}

#ifndef LIT_PLAIN
float behind(vec4 o, float d, float y, float ly) {
  vec2 top = ly * (1.0 - d * o.yw) - y;                                       // how far the shadow rises above the point
  vec2 s = step(o.xz, vec2(d)) * smoothstep(-0.1, 0.14, top);
  return max(s.x, s.y);
}
// Part of a light at l that reaches p past walls, trunks and stones.
float polarVis(highp sampler2D map, int row, vec3 l, vec3 p) {
  vec2 q = p.xz - l.xz;
  float r = length(q), d = max(r - max(gBias, abs(q.x) / max(r, 0.01) * (q.x > 0.0 ? gSpan.x : gSpan.y)), 0.0);
  int n = textureSize(map, 0).x;
  float u = (atan(q.y, q.x) * 0.15915494 + 0.5) * float(n);
  float w = float(n) * 0.0032, j = bayer4(gl_FragCoord.xy) - 0.5, s = 0.0;
  for (int i = 0; i < 4; i++) {
    int k = int(floor(u + (float(i) - 1.5 + j) * w)) & (n - 1);
    s += behind(texelFetch(map, ivec2(k, row), 0), d, p.y, l.y);
  }
  return 1.0 - s * 0.25;
}
// Shadow of the bodies, thrown by a light at l raised to CAST_H, read on the ground where the ray through p lands.
vec2 castUv(vec3 l, vec3 p, vec4 map) {
  float k = ${CAST_H.toFixed(2)} / max(${CAST_H.toFixed(2)} - p.y, 0.4);
  return clamp((l.xz + (p.xz - l.xz) * k - map.xy) * map.z + 0.5, 0.0, 1.0);
}
#endif

float gazeVis(vec3 p) {
#if defined(LIT_PLAIN)
  return 1.0;
#elif defined(LIT_GROUND)
  return (1.0 - gCast.r * 0.86) * (1.0 - gCast.b);
#elif defined(LIT_ACTOR)
  return polarVis(uPolar, 0, uGazePos, p);
#else
  float v = polarVis(uPolar, 0, uGazePos, p);
  if (uCastW.w > 0.5) v *= 1.0 - texture(uCast, castUv(uGazePos, p, uCastW)).r;
  return v;
#endif
}
float fireVis(int i, vec3 p) {
#if defined(LIT_PLAIN)
  return 1.0;
#else
  if (uFireRow[i] < 0.0) return 1.0;                                           // somebody's own light: nothing stands in its way
#ifdef LIT_GROUND
  if (gFires.x < 0.0) gFires = textureLod(uFireMap, (p.xz - uFireRect.xy) * uFireRect.zw, 0.0);
  float v = dot(gFires, uFireChan[i]);
#else
  float v = polarVis(uPolarFire, int(uFireRow[i] + 0.5), uFirePos[i].xyz, p);
#endif
#ifndef LIT_ACTOR
  if (int(uCastF.w + 0.5) == i && uCastF.w > -0.5) v *= 1.0 - texture(uCast, castUv(uFirePos[i].xyz, p, uCastF)).g;
#endif
  return v;
#endif
}

// Hard light: what long clouds let through between them, steeper than the moon shines. Each beam is cut up there, once: it goes over the grass, a face of rock and the sea with the same edges.
const vec3 BEAM = vec3(-0.50, 0.84, -0.20);
float shaft(vec3 p) {
  if (uShaft.w <= 0.0) return 0.0;
  vec2 g = p.xz - BEAM.xz * (p.y / BEAM.y); float s = g.x * 0.87 - g.y * 0.49 + uShaft.x, t = g.x * 0.49 + g.y * 0.87 + uShaft.y;          // across them, along them: nearly the way one looks, so that they stay sharp in the air
  if (uHole.z > 0.0) { vec2 o = g - uHole.xy; float a = atan(o.y, o.x); return (1.0 - smoothstep(0.7, 1.0, length(o) / (uHole.z * (1.0 + 0.11 * sin(a * 3.0 + 1.0) + 0.07 * sin(a * 7.0))))) * uShaft.w; }
  float f = sin(s * 0.47 + 1.1 * sin(t * 0.083)) + 0.62 * sin(s * 1.13 + 1.7 + 0.7 * sin(t * 0.127 + 1.0)) + 0.42 * sin(s * 2.7 + t * 0.06) + 0.24 * sin(s * 6.1 - t * 0.09) - 0.45 * (1.0 + sin(t * 0.21 + s * 0.35));
  return smoothstep(0.0, 0.16, f - uShaft.z) * uShaft.w;
}
${GALE_GLSL}
vec3 ambient(vec3 n, float ao) {
  float c = dot(n, uMoonDir), m = mix(clamp((c + 0.15) / 1.15, 0.0, 1.0), smoothstep(0.1, 0.95, c) * 2.0, gKey);
  vec3 a = (mix(uUnder, uSky, n.y * 0.5 + 0.5) * ao * (1.0 - 0.6 * gKey) + uMoon * m * mix(ao, 1.0, 0.4)) * (1.0 - uDark);
  return mix(a, dot(a, vec3(0.3, 0.5, 0.2)) * vec3(1.28, 1.0, 0.82), gOwn);
}

// One point light on a surface: x diffuse, y specular.
vec2 lit(vec3 n, vec3 l, float rough, float thick) {
  float nl = dot(n, l);
  float w = gWrap + thick * 0.45;
  float d = clamp((nl + w) / (1.0 + w), 0.0, 1.0);
  d += thick * 0.35 * clamp(-nl, 0.0, 1.0);                                    // light coming through leaves and cloth
  float g = mix(120.0, 10.0, sqrt(rough));
  float s = pow(clamp(dot(n, normalize(l + uView)), 0.0, 1.0), g) * (1.0 - rough) * (1.0 - rough) * 2.5 * step(0.0, nl);
  return vec2(d, s);
}

// How much light there is behind the ways out: hardly any. One does not see the next room from this one.
float behindDoor(vec2 p) {
  float k = 1.0;
  for (int i = 0; i < 2; i++) { vec2 d = p - uDoor[i].xy, u = uDoor[i].zw; k *= 1.0 - 0.96 * smoothstep(-0.6, 0.8, dot(d, u)) * (1.0 - smoothstep(2.6, 3.6, abs(d.x * u.y - d.y * u.x))); }
  return k;
}
// albedo: linear. n: world normal. ao: 0..1. thick: 0 stone .. 1 leaf (how much light goes through).
#ifndef RICH
vec3 shade(vec3 albedo, vec3 n, vec3 wpos, float rough, float metal, float ao, float thick) {
#ifdef LIT_GROUND
  if (uCastW.w > 0.5) gCast = texture(uCast, castUv(uGazePos, wpos, uCastW));
  gCast.ra *= gBody;
  albedo *= 1.0 - gCast.a * 0.4; ao *= 1.0 - gCast.a * 0.45;
#endif
  vec3 dif = albedo * (1.0 - metal * 0.75);
  vec3 spc = mix(vec3(0.25), albedo * 2.2, metal);
  vec3 sum = dif * ambient(n, ao), warm = vec3(0.0), l;
#if defined(FINE) && !defined(LIT_PLAIN)
  // the moon itself, cut out by all that stands before it, and what it takes from the windows it goes through
  if (uKey.b > 0.0 && uDark < 1.0) {
    float v = moonVis(wpos) * breathes(landsAt(wpos));
#ifdef LIT_GROUND
    v *= 1.0 - gCast.r * 0.72;
#endif
    vec2 k = lit(n, normalize(vec3(-uFall.x, 1.0, -uFall.y)), rough, thick); sum += (dif * k.x * mix(ao, 1.0, 0.25) + spc * k.y * 0.25) * uKey * v * (1.0 - uDark);
    if (uGlassK > 0.0) sum += dif * mix(k.x, 1.0, 0.45) * panes(wpos) * (1.0 - uDark);
  }
#endif
  float open = shaft(wpos); if (open > 0.0) sum += dif * (uMoon + uWell) * open * smoothstep(-0.05, 0.9, dot(n, BEAM)) * mix(ao, 1.0, 0.3) * (1.0 - uDark);
  float d2, heat = 0.0;
  vec3 red = mix(vec3(dot(dif, vec3(0.3, 0.5, 0.2))), dif, 0.7);               // green grass turns to rust
  for (int i = 0; i < FIRES; i++) {
    l = uFirePos[i].xyz - wpos;
    d2 = dot(l, l);
    float r = uFirePos[i].w;
    if (d2 < r * r) {
      float f = fireFall(d2, r) * fireVis(i, wpos) * (1.0 - uDark);
      l.y += 0.35;
      l = normalize(l);
      vec2 k = lit(n, l, rough, thick);
#ifdef LIT_ACTOR
      gEdge += uFireCol[i] * f * clamp(dot(n, l) * 1.3 - 0.1, 0.0, 1.0);
#endif
      warm += (red * k.x * mix(ao, 1.0, 0.35) + spc * k.y) * uFireCol[i] * f;
      heat += f * uFireCol[i].r;
    }
  }
  l = uGazePos - wpos;
  float a = gazeFall(l);
  if (a > 0.002) {
    l.y += 0.3;                                                                // far ground still catches it
    vec2 k = lit(n, normalize(l), rough, thick);
    float vis = gazeVis(wpos);
#ifndef LIT_ACTOR
    sum *= 1.0 - 0.5 * (1.0 - vis) * smoothstep(0.0, 0.5, a);                  // a shadow is darker than the night around it
#endif
    a *= gGaze * vis * (1.0 - 0.62 * clamp(heat * 0.7, 0.0, 1.0));             // a small light next to a fire
#ifdef LIT_ACTOR
    float shine = min(a, 1.2);                                                 // he carries the light: steel at arm's length from it would burn white, and blink
#else
    float shine = a;
#endif
    sum += (dif * k.x * mix(ao, 1.0, 0.35) * a + spc * k.y * shine) * mix(uGazeCol, vec3(0.72, 0.95, 0.66), gOwn * 0.7);
  }
  sum += warm;
  return sum * behindDoor(wpos.xz);
}
#else
// The same night, modelled further. Its light comes from one side and from behind, and what stands there stops it; surfaces shine by how rough they are and by how much they turn away from us; leaves, cloth and flesh let some of it through.
vec4 surface(vec3 n, vec3 l, float rough, float thick, vec3 f0) {             // rgb: diffuse, a: how much of f0 comes back
  float nl = dot(n, l), w = gWrap + thick * 0.45; vec3 d = vec3(clamp((nl + w) / (1.0 + w), 0.0, 1.0));
#ifdef LIT_ACTOR
  d = mix(clamp((nl + vec3(0.42, 0.16, 0.08)) / (1.0 + vec3(0.42, 0.16, 0.08)), 0.0, 1.0), d, step(0.01, gWrap)) * mix(1.0, 0.92, gKey);       // red goes farther under the skin than the rest
#endif
  d += thick * (0.30 + 0.70 * pow(clamp(dot(-l, uView) * 0.5 + 0.62, 0.0, 1.0), 3.0)) * clamp(0.35 - nl, 0.0, 1.0) * vec3(0.95, 1.05, 0.55);
  vec3 h = normalize(l + uView); float r = max(rough, 0.16), a = r * r, nh = clamp(dot(n, h), 0.0, 1.0), lh = clamp(dot(l, h), 0.0, 1.0), q = nh * nh * (a * a - 1.0) + 1.0001;
  return vec4(d, min(a * a / (q * q * max(0.1, lh * lh) * (r * 4.0 + 2.0)), 9.0) * smoothstep(-0.02, 0.18, nl));
}
vec3 shade(vec3 albedo, vec3 n, vec3 wpos, float rough, float metal, float ao, float thick) {
#ifdef LIT_GROUND
  if (uCastW.w > 0.5) gCast = texture(uCast, castUv(uGazePos, wpos, uCastW));
  gCast.ra *= gBody; albedo *= 1.0 - gCast.a * 0.4; ao *= 1.0 - gCast.a * 0.45;
#endif
  float turned = 1.0 - clamp(dot(n, uView), 0.0, 1.0), t2 = turned * turned, fres = t2 * t2 * turned, awake = 1.0 - uDark;
  vec3 dif = albedo * (1.0 - metal * 0.75), f0 = mix(vec3(0.045), albedo * 2.2, metal), F = f0 + (1.0 - f0) * fres * (1.0 - rough * 0.75), l; F *= 0.9;
  vec3 sum = dif * ambient(n, ao) * vec3(0.74, 0.76, 0.80), warm = vec3(0.0); float d2, heat = 0.0;
  // the moon itself, cut out by all that stands before it
#ifndef LIT_PLAIN
  if (uKey.b > 0.0 && uDark < 1.0) {
    float v = moonVis(wpos) * breathes(landsAt(wpos)); l = normalize(vec3(-uFall.x, 1.0, -uFall.y));
#ifdef LIT_GROUND
    v *= 1.0 - gCast.r * 0.72;
#endif
    vec4 k = surface(n, l, rough, thick, F); vec3 key = uKey * v * awake;
    sum += (dif * k.rgb * mix(ao, 1.0, 0.25) + F * k.a * ao) * key;
#ifndef LIT_GROUND
    sum += key * (0.018 + albedo * 0.55) * t2 * smoothstep(-0.25, 0.65, dot(n, l)) * ao;                                           // the edge that turns towards it
#endif
    if (uGlassK > 0.0) { vec3 g = panes(wpos) * awake; sum += (dif * mix(k.rgb, vec3(1.0), 0.45) + F * k.a * 0.6) * g; }
  }
#endif
  float open = shaft(wpos); if (open > 0.0) sum += dif * (uMoon + uWell) * open * smoothstep(-0.05, 0.9, dot(n, BEAM)) * mix(ao, 1.0, 0.3) * awake;
  vec3 red = mix(vec3(dot(dif, vec3(0.3, 0.5, 0.2))), dif, 0.7);
  for (int i = 0; i < FIRES; i++) {
    l = uFirePos[i].xyz - wpos; d2 = dot(l, l); float r = uFirePos[i].w;
    if (d2 < r * r) {
      float f = fireFall(d2, r) * fireVis(i, wpos) * awake; l.y += 0.35; l = normalize(l); vec4 k = surface(n, l, rough, thick, F);
#ifdef LIT_ACTOR
      gEdge += uFireCol[i] * f * clamp(dot(n, l) * 1.3 - 0.1, 0.0, 1.0);
#endif
      warm += (red * k.rgb * mix(ao, 1.0, 0.35) + F * k.a * ao) * uFireCol[i] * f; heat += f * uFireCol[i].r;
    }
  }
  l = uGazePos - wpos; float a = gazeFall(l);
  if (a > 0.002) {
    l.y += 0.3; vec4 k = surface(n, normalize(l), rough, thick, F); float vis = gazeVis(wpos);
#ifndef LIT_ACTOR
    sum *= 1.0 - 0.42 * (1.0 - vis) * smoothstep(0.0, 0.5, a);
#endif
    a *= gGaze * vis * (1.0 - 0.62 * clamp(heat * 0.7, 0.0, 1.0));
#ifdef LIT_ACTOR
    float shine = min(a, 1.2);
#else
    float shine = a;
#endif
    sum += (dif * k.rgb * mix(ao, 1.0, 0.35) * a + F * k.a * ao * shine) * mix(uGazeCol, vec3(0.72, 0.95, 0.66), gOwn * 0.7);
  }
  sum += warm;
  float w = nearWater(wpos); if (w > 0.01) sum *= 1.0 + w * (net(wpos) * 1.7 - 0.18);
  sum /= 1.0 + 0.55 * max(max(sum.r, max(sum.g, sum.b)) - 0.55, 0.0);                                                                  // nothing beside a flame turns white
  return sum * behindDoor(wpos.xz);
}
#endif

// All the light arriving at a point, whatever the direction: for particles, mist, drops.
vec3 lightAt(vec3 wpos) {
  vec3 l = uGazePos - wpos;
  vec3 sum = (uSky + uUnder + uMoon * 0.5 + (uMoon + uWell) * shaft(wpos) * 0.6) * 0.6 * (1.0 - uDark) + uGazeCol * gazeFall(l) * 0.6;
  for (int i = 0; i < FIRES; i++) {
    l = uFirePos[i].xyz - wpos;
    if (uFirePos[i].w > 0.0) sum += uFireCol[i] * fireFall(dot(l, l), uFirePos[i].w) * 0.6 * (1.0 - uDark);
  }
  return sum;
}

vec3 toScreen(vec3 c) {
  c = 1.0 - exp(-max(c, 0.0) * uExposure * 1.12);
  return mix(c * 12.92, 1.055 * pow(max(c, vec3(1e-5)), vec3(0.41666)) - 0.055, step(vec3(0.0031308), c));
}
// A place where the picture has no ground any more. Its edge is the one of torn paper, broken lines with a little bare fibre, and whoever stands in it has no feet.
uniform vec4 uPit[2];
float jag(vec2 p) {
  vec2 i = floor(p), f = p - i; vec4 h = fract(sin(vec4(dot(i, vec2(12.99, 78.23)), dot(i + vec2(1.0, 0.0), vec2(12.99, 78.23)), dot(i + vec2(0.0, 1.0), vec2(12.99, 78.23)), dot(i + 1.0, vec2(12.99, 78.23)))) * 4375.85);
  return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y) - 0.5;
}
vec3 pits(vec3 c, vec3 p) {
  const vec3 BARE = vec3(0.50, 0.47, 0.39);
  for (int i = 0; i < 2; i++) {
    vec2 q = p.xz - uPit[i].xy; float r = uPit[i].z, d = length(q); if (r <= 0.0 || d > r + 1.3) continue;
    vec2 u = p.xz + uPit[i].w; float fine = jag(u * 7.0) * 0.20 + jag(u * 23.0) * 0.075, up = max(p.y, 0.0), edge = r - d + (jag(u * 1.9 + uTime * 0.11) * 0.62 + fine) * min(1.0, r);      // over zero: inside
    float e = up < 0.05 ? edge : min(edge, smoothstep(0.0, 0.8, edge) * 0.40 + 0.05 + fine * 0.8 - up), bare = 0.016 + 0.075 * max(jag(u * 29.0) + 0.14, 0.0);
    if (e <= 0.0) { c = e > -bare ? BARE * (0.46 + 1.8 * dot(c, vec3(0.333))) : c * mix(0.45, 1.0, smoothstep(0.0, 0.7, max(-edge, up * 1.5))); continue; }
    c = vec3(0.0); if (up > 0.05) continue;
    // far under the ground, something round is still there, and it turns its back on us
    float a = atan(q.y, q.x) + uTime * 0.05, w = d - r * 0.42 - jag(vec2(a * 5.0, 3.0)) * 0.05, thin = 0.022 + 0.05 * max(jag(vec2(a * 9.0 + 40.0, uTime * 0.2)), 0.0);
    c = BARE * step(abs(w), thin) * (0.34 + 0.62 * jag(vec2(a * 3.0, uTime * 0.13 + 9.0))) * smoothstep(0.75, 1.0, r / 2.3);
  }
  return max(c, 0.0);
}
// Snow. drift: from the noise of the ground, 0..1: where the wind has left it. h: relief, what stands out of it. Gives back how much of it lies there.
float snows(float drift, float h) { return uSnow * smoothstep(0.20, 0.52, drift + (0.55 - h) * 0.42); }
const vec3 SNOW = vec3(0.50, 0.53, 0.57);
uniform vec4 uEnds;
// Mist, tone curve, sRGB, and a little ordered noise so that the dark never bands.
vec3 finish(vec3 lin, vec3 wpos, vec2 frag) {
  float deep = 1.0 - exp(min(wpos.y, 0.0) * 0.42);                             // what falls sinks in the clouds
  float far = smoothstep(6.0, 18.0, distance(wpos.xz, uFocus.xz)) * exp(-max(wpos.y, 0.0) * 0.55) * 0.3 * uMist;
  lin = mix(lin, uFog * mix(0.8, 0.3, step(far, deep)) * (1.0 - uDark), clamp(max(deep, far), 0.0, 1.0));
  if (uEnds.z > 0.0) lin *= smoothstep(uEnds.x, uEnds.x + uEnds.z, wpos.z) * (1.0 - smoothstep(uEnds.y - uEnds.z, uEnds.y, wpos.z));
  vec3 c = max(toScreen(lin) + (bayer8(frag) - 0.5) * (1.6 / 255.0), 0.0);
  return uPit[0].z + uPit[1].z > 0.0 ? pits(c, wpos) : c;
}
`;
