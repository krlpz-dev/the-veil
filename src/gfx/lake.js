import { Mesh, BufferGeometry, BufferAttribute, ShaderMaterial, Vector4, Vector3, Vector2, CustomBlending, OneFactor, OneMinusSrcAlphaFactor } from 'three';
import { SHORE_GLSL } from '../world/shore.js';
import { fetchImage, dataTexture } from './assets.js';
import { SIN, COS } from './camera.js';
import { BIOMES } from '../data/biomes.js';
import { lightUniforms, LIGHT_GLSL } from './light.js';
import { Mirror, GLASS, RINGS } from './mirror.js';
import { FINE, RICH } from './fineflag.js';

// Black water in the forest, and the White Lady who stands on it. Both are there only where the place has a lake (zone.lake, src/world/lac.js).
//   stage.lake.brings()            her picture, asked for before one sees her
//   stage.lake.lady                { x, z, k, sinks }: where she stands, how much of her one sees (0..1), how far she has gone down, 0..1. What moves her: src/game/lake.js
//   stage.lake.falls(x, z, k)      something touches the water: rings go out from there. k: how hard
// Her reflection is not a second picture: every point of the water asks what stands above it, seen from the camera.
// Under a vault there is no sky and nobody stands on the water. It is black, and shows whatever is lit round it (zone.lake.mirror, gfx/mirror.js), or white with lime, and shows nothing (zone.lake.milk).
export const TALL = 1.62;                                                     // metres of the picture, from her feet to the top of her veil
const WIDE = 305 / 288;

const VERT = 'varying vec3 vPos; void main() { vPos = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }';
// Who stands at uLady.xy, seen through a point of her picture: r.x metres to her left or right, r.y metres above her feet, in the plane of the picture.
const LADY_GLSL = /* glsl */`
uniform sampler2D uHer; uniform vec4 uLady;                                    // x, z, how much of her one sees, how far she has gone down
vec4 her(vec2 r, float lod) {
  float up = r.y / ${TALL.toFixed(3)}, h = clamp(up, 0.0, 1.0), s = uTime;
  r.x += (sin(s * 0.9 + h * 3.1) * 0.020 + sin(s * 1.7 + h * 6.0 + r.x * 3.0) * 0.009) * smoothstep(0.75, 0.1, h) * smoothstep(0.12, 0.6, abs(r.x));        // only her veil moves, and least at her head
  vec2 uv = vec2(r.x / ${(TALL * WIDE).toFixed(3)} + 0.5, 1.0 - up - uLady.w); if (uv.x < 0.004 || uv.x > 0.996 || uv.y < 0.004 || up < 0.0 || uv.y > 0.996) return vec4(0.0);
  return textureLod(uHer, uv, lod);
}`;

// p: where it is. d: metres to the shore, less than 0 in the water. s: how the surface leans there. crest: what stands out of it.
const FACE = /* glsl */`
#define LIT_GROUND
${LIGHT_GLSL}
varying vec3 vPos; uniform sampler2D uNoise; uniform vec4 uRing[${RINGS}];     // where something has touched it, since when, how hard
${SHORE_GLSL}`;
const MOVES = /* glsl */`
  vec2 p = vPos.xz; float t = uTime; vec4 n0 = texture(uNoise, p * 0.31 + 0.17); float d = shore(p) + (n0.r - 0.5) * 0.16 + sin(t * 0.55 + p.x * 0.8) * 0.012; if (d > 0.10) discard;
  // two slow swells that cross, and the rings
  vec2 a = texture(uNoise, p * ${FINE ? 'vec2(0.085, 0.075)' : 'vec2(0.085, 0.16)'} + vec2(t * 0.0065, t * 0.0040)).rg - 0.5, b = texture(uNoise, p * ${FINE ? 'vec2(0.23, 0.20)' : 'vec2(0.23, 0.41)'} + vec2(-t * 0.011, t * 0.008)).gb - 0.5; vec2 s = (a * 0.7 + b * 0.5) * 0.10; float crest = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 q = uRing[i]; if (q.w <= 0.0 || q.z > 9.0) continue; vec2 r = p - q.xy; float l = max(length(r), 0.02), back = q.z * 0.62 - l;
    float w = q.w * smoothstep(-0.03, 0.10, back) * exp(-max(back, 0.0) * 0.9 - q.z * 0.42) / (1.0 + l * 0.35); float v = sin(back * 17.0) * w; s += r / l * v * 0.16; crest += max(v, 0.0);
  }`;
const WATER = /* glsl */`
${FACE}
${LADY_GLSL}
void main() {
${MOVES}
  float deep = smoothstep(0.0, 1.5, -d), far = smoothstep(4.0, 0.2, -d);
  // the sky, between black trees: it is lighter in the middle, and the wood closes over the edge
  vec3 n = normalize(vec3(s.x * 2.4, 1.0, s.y * 2.4)); float open = smoothstep(0.4, 4.6, -d + (s.x + s.y) * 9.0);
  vec3 c = (uSky * 0.20 + uMoon * 0.15) * mix(0.08, 1.0, open) * (0.45 + 0.95 * smoothstep(0.35, 0.75, texture(uNoise, p * 0.045 + s * 1.5).g));
  c += (uMoon * 1.3 + uSky * 0.4) * (pow(max(dot(n, normalize(uMoonDir + uView)), 0.0), 90.0) * 0.50 * open + crest * 0.9);
  // the fires and the eye of the night lie on it as long, thin lights
  for (int i = 0; i < FIRES; i++) { vec4 f = uFirePos[i]; if (f.w <= 0.0) continue; vec2 r = p - f.xz + s * 3.0; c += uFireCol[i] * exp(-r.x * r.x * 2.6) * smoothstep(-0.2, 0.7, r.y) * smoothstep(f.w * 0.8, 0.3, r.y) * 0.045; }
  // her, upside down. A point that lies dz in front of her feet shows what is dz * tan(42 degrees) above them.
  if (uLady.z > 0.0) {
    vec2 r = p - uLady.xy + s * vec2(2.2, 1.3) * smoothstep(0.0, 1.6, p.y - uLady.y); float up = r.y * ${SIN.toFixed(5)}; vec4 h = her(vec2(r.x, up), 1.0 + up * 1.4);
    float glow = exp(-dot(r * vec2(1.0, 0.75), r * vec2(1.0, 0.75)) * 0.9); c += vec3(0.75, 0.93, 1.0) * glow * 0.030 * uLady.z; c = mix(c, h.rgb * h.rgb * vec3(0.62, 0.74, 0.76) * 0.62, h.a * uLady.z * 0.80 * (1.0 - 0.45 * up / ${TALL.toFixed(3)}));
  }
  float foot = uCastW.w > 0.5 ? texture(uCast, castUv(uGazePos, vPos, uCastW)).a : 0.0; c *= 1.0 - 0.5 * foot;
  c *= (1.0 - uDark) * mix(1.0, 0.75, far);
  float line = smoothstep(0.09, 0.0, abs(d + 0.05 + (n0.g - 0.5) * 0.05)) * smoothstep(0.45, 0.75, texture(uNoise, p * 0.9 + t * 0.012).b); c += (uMoon + uSky) * line * 0.16;                         // the thread of light where it touches the earth
  float alpha = smoothstep(0.10, -0.34, d) * 0.94 + 0.05 * deep;
  gl_FragColor = vec4(finish(c, vPos, gl_FragCoord.xy) * alpha, alpha);
}`;

const BLACK = /* glsl */`
${FACE}
uniform sampler2D uGlass; uniform vec3 uPane;                                  // the place seen from under the water; 1 / the points of the picture, and whether there is one
void main() {
${MOVES}
  float deep = smoothstep(0.0, 0.9, -d); vec2 at = gl_FragCoord.xy * uPane.xy; at.x = 1.0 - at.x;
  // It is never quite still: what stands in it is drawn out towards us, and breaks where a drop has fallen.
  at += vec2(-s.x * 0.055, s.y * 0.075); vec3 r = vec3(0.0); float w = 0.0;
  for (int i = -2; i <= 2; i++) { float k = float(i), g = exp(-k * k * 0.32); r += texture(uGlass, at + vec2(0.0, k * 0.0036 + s.x * k * 0.01)).rgb * g; w += g; }
  r *= uPane.z / w;
  // What fires lay on it by themselves: the crest of a ring, the thread of light along the shore.
  // And the path of a flame, broken by the swell, a long way towards us.
  vec3 lit = vec3(0.0), path = vec3(0.0); float torn = smoothstep(0.48, 0.74, texture(uNoise, vec2(p.x * 0.34 + s.x * 1.5, p.y * 0.92 - t * 0.016)).g) * smoothstep(0.30, 0.62, texture(uNoise, vec2(p.x * 0.12 + 0.4, p.y * 0.31 + t * 0.007)).r);${FINE ? ' torn = 0.22 + torn * 0.30;' : ''}
  for (int i = 0; i < FIRES; i++) {
    vec4 f = uFirePos[i]; if (f.w <= 0.0) continue; lit += uFireCol[i] * pow(max(1.0 - distance(p, f.xz) / (f.w * 1.25), 0.0), 2.0);
    vec2 q = p - f.xz + s * vec2(2.4, 1.0); float w = 0.08 + max(q.y, 0.0) * 0.040; path += uFireCol[i] * exp(-q.x * q.x / (w * w)) * smoothstep(1.0, 2.0, q.y) * exp(-max(q.y - 1.6, 0.0) * 0.55);
  }
  lit += uGazeCol * uGazeInt * 0.10 * pow(max(1.0 - distance(p, uGazePos.xz) / max(uGazeRad, 0.1), 0.0), 2.0);
  float line = smoothstep(0.10, 0.0, abs(d + 0.05 + (n0.g - 0.5) * 0.06)) * smoothstep(0.35, 0.75, texture(uNoise, p * 0.9 + t * 0.012).b);
  vec3 c = vec3(0.0002, 0.0004, 0.0005) + lit * (crest * 0.22 + line * 0.045) + path * torn * deep * 0.060; c *= 1.0 - uDark;
  vec3 o = finish(c, vPos, gl_FragCoord.xy); o = 1.0 - (1.0 - o) * (1.0 - r * mix(0.40, 0.80, deep));
  float alpha = smoothstep(0.10, -0.42, d) * 0.965; gl_FragColor = vec4(o * alpha, alpha);
}`;

// The same water as WATER, for the graphic trial: it gives back what truly stands round it, its bed shows near the shore, and there is something in it that is not in the sky.
const POND = /* glsl */`
${FACE}
uniform sampler2D uGlass; uniform vec3 uPane;
${LADY_GLSL}
void main() {
${MOVES}
  float deep = smoothstep(0.05, 2.1, -d); vec2 at = gl_FragCoord.xy * uPane.xy, on = vec2(1.0 - at.x - s.x * 0.075, at.y + s.y * 0.10); vec4 r = vec4(0.0); float w = 0.0, soft = 0.0024 + 0.0040 * deep;
  for (int i = -2; i <= 2; i++) { float k = float(i), g = exp(-k * k * 0.32); r += texture(uGlass, on + vec2(s.x * k * 0.012, k * soft)) * g; w += g; }
  r *= uPane.z / w; vec3 seen = r.rgb / max(r.a, 0.02); seen = -log(1.0 - min(seen * seen * (0.55 + 0.45 * seen), 0.96)) / 1.12;         // back to light
  // the sky: no more than a little less black between the trees
  vec2 q = vec2((at.x - 0.5) * uPane.y / uPane.x, at.y - 0.5) + vec2(s.x, s.y) * 0.11; float cloud = texture(uNoise, q * vec2(0.55, 0.9) + vec2(t * 0.0016, 0.21)).r * 0.65 + texture(uNoise, q * vec2(1.6, 1.5) + vec2(t * 0.0031, 0.0)).g * 0.35;
  vec3 sky = (uSky * 0.20 + uMoon * 0.13) * (0.35 + 1.5 * smoothstep(0.38, 0.72, cloud));
  // a black sun. Nobody who looks up sees it; it is as far as the moon is, and it stays where it is while he walks
  vec2 e = q - vec2(0.045, 0.165); float l = length(e), ang = atan(e.y, e.x), R = 0.040, rays = texture(uNoise, vec2(ang * 0.31831, t * 0.004)).b * 0.6 + texture(uNoise, vec2(ang * 0.95493 + 0.3, 0.5 - t * 0.006)).a * 0.4;
  float disc = smoothstep(R + 0.0025, R - 0.005, l), out_ = max(l - R, 0.0), ring = exp(-out_ * 210.0) * (0.75 + 0.5 * rays) + exp(-out_ * 30.0) * 0.22 * smoothstep(0.30, 0.72, rays);
  sky = sky * (1.0 - disc * 0.96) * (1.0 - 0.55 * exp(-out_ * 22.0)) + vec3(0.80, 0.90, 0.96) * ring * (1.0 - disc) * 0.46 * smoothstep(0.20, 0.55, cloud + 0.15);
  float F = 0.34 + 0.66 * pow(1.0 - clamp(dot(normalize(vec3(s.x * 1.6, 1.0, s.y * 1.6)), uView), 0.0, 1.0), 2.4); vec3 c = mix(sky, seen, min(r.a, 1.0)) * mix(0.45, 1.0, deep) * (0.62 + F * 0.75);
  // the way of the moon on it, broken by the swell, and the crest of the rings
  vec3 n = normalize(vec3(s.x * 3.4, 1.0, s.y * 3.4)), key = uKey * moonVis(vPos) * breathes(p); float g = pow(max(dot(n, normalize(normalize(vec3(-uFall.x, 1.0, -uFall.y)) + uView)), 0.0), 220.0);
  c += key * (g * 0.45 + crest * 0.13) + uGazeCol * uGazeInt * crest * 0.05;
  for (int i = 0; i < FIRES; i++) { vec4 f = uFirePos[i]; if (f.w <= 0.0) continue; vec2 v = p - f.xz + s * 3.0; c += uFireCol[i] * exp(-v.x * v.x * 2.6) * smoothstep(-0.2, 0.7, v.y) * smoothstep(f.w * 0.8, 0.3, v.y) * 0.045; }
  if (uLady.z > 0.0) {
    vec2 v = p - uLady.xy + s * vec2(2.2, 1.3) * smoothstep(0.0, 1.6, p.y - uLady.y); float up = v.y * ${SIN.toFixed(5)}; vec4 h = her(vec2(v.x, up), 1.0 + up * 1.4);
    c = mix(c, h.rgb * h.rgb * vec3(0.62, 0.74, 0.76) * 0.42, h.a * uLady.z * 0.80 * (1.0 - 0.45 * up / ${TALL.toFixed(3)}));
  }
  float foot = uCastW.w > 0.5 ? texture(uCast, castUv(uGazePos, vPos, uCastW)).a : 0.0; c *= 1.0 - 0.5 * foot; c *= 1.0 - uDark;
  float line = smoothstep(0.07, 0.0, abs(d + 0.05 + (n0.g - 0.5) * 0.05)) * smoothstep(0.45, 0.75, texture(uNoise, p * 0.9 + t * 0.012).b); c += (key * 0.5 + uSky) * line * 0.16;
  float alpha = smoothstep(0.10, -0.10, d) * mix(0.42, 0.985, smoothstep(0.0, 1.35, -d)); gl_FragColor = vec4(finish(c, vPos, gl_FragCoord.xy) * alpha, alpha);
}`;

// Water full of lime: it hides its bottom at an arm's length, and gives back all the light that falls on it. A flight of steps can go on under it (zone.lake.stairs, tools/env_steps.py).
const UP = 0.3256, DOWN = 0.1769;                                             // of the width of the flight: how far its picture goes above the foot of the dry one, and below
const MILK = /* glsl */`
${FACE}
uniform sampler2D uDrowned; uniform vec3 uStairs;                                // where the dry steps end: x, z; metres across, 0 when there are none
void main() {
${MOVES}
  float cloud = texture(uNoise, p * 0.10 + s * 0.8 + vec2(t * 0.0021, -t * 0.0014)).g, thin = texture(uNoise, p * vec2(0.42, 0.75) + s * 1.5 - t * 0.004).r, fine = texture(uNoise, p * vec2(1.3, 2.4) + s * 0.6).g;
  vec3 alb = vec3(0.58, 0.88, 1.28) * (0.58 + 0.46 * smoothstep(0.30, 0.68, cloud) - 0.16 * smoothstep(0.62, 0.38, thin) + 0.34 * (fine - 0.5));      // white under a flame: whiter than the stone beside it
  if (uStairs.z > 0.0) {
    vec2 u = vec2((p.x - uStairs.x) / uStairs.z + 0.5, (${UP.toFixed(4)} - (uStairs.y - p.y) * ${SIN.toFixed(5)} / uStairs.z) / ${(UP + DOWN).toFixed(4)}) + s * vec2(0.05, 0.10);
    if (u.x > 0.0 && u.x < 1.0 && u.y > 0.0 && u.y < 1.0) { vec4 c = texture(uDrowned, u); alb = mix(alb, c.rgb * vec3(0.98, 1.05, 1.12), c.a); }
  }
  gBias = 0.0; vec3 n = normalize(vec3(s.x * 1.8, 1.0, s.y * 1.8)), c = shade(alb, n, vPos, 0.34, 0.0, 1.0, 0.0), lit = lightAt(vec3(p.x, 0.25, p.y));
  float line = smoothstep(0.10, 0.0, abs(d + 0.05 + (n0.g - 0.5) * 0.06)) * smoothstep(0.35, 0.75, texture(uNoise, p * 0.9 + t * 0.012).b); c = c * (1.0 - 0.45 * smoothstep(-0.34, 0.02, d)) + lit * (crest * 0.16 + line * 0.05);
  if (uStairs.z > 0.0) { float far = p.y - uStairs.y, off = (p.x - uStairs.x + s.x * 0.9 + (fine - 0.5) * 0.24) / (uStairs.z * 0.27); c += lightAt(vec3(uStairs.x, 1.5, uStairs.y + 0.3)) * vec3(0.9, 1.0, 1.1) * exp(-off * off) * smoothstep(0.35, 1.0, far) * smoothstep(3.7, 1.0, far) * (0.35 + 1.3 * smoothstep(0.40, 0.72, texture(uNoise, vec2(p.x * 0.35, p.y * 1.5) + s * 0.5 + t * 0.006).b)) * 0.075; }      // the flight on the surface
  float alpha = smoothstep(0.10, -0.26, d); gl_FragColor = vec4(finish(c, vPos, gl_FragCoord.xy) * alpha, alpha);
}`;

const HER = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec3 vPos; ${LADY_GLSL}
void main() {
  vec2 r = vec2(vPos.x - uLady.x, vPos.y * ${COS.toFixed(5)}); vec4 h = her(r, 0.0); float up = r.y / ${TALL.toFixed(3)};
  // she comes and goes as a print does, dot by dot
  float a = h.a * smoothstep(0.0, 0.05, up + 0.01); if (uLady.z < 0.995) a *= smoothstep(-0.25, 0.25, uLady.z * 1.5 - 0.25 - bayer8(gl_FragCoord.xy)); if (a < 0.02) discard;
  float l = h.r; vec3 c = vec3(0.86, 0.98, 0.97) * l * l * mix(0.50, 0.92, smoothstep(0.0, 0.7, up)); c *= 1.0 - uDark * 0.6;
  gl_FragColor = vec4(finish(c, vec3(uFocus.x, 0.0, uFocus.z), gl_FragCoord.xy) * a, a);
}`;

const quad = () => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(12), 3)); g.setIndex([0, 2, 1, 1, 2, 3]); return g; };

export class Lake {
  constructor(stage) {
    this.stage = stage; this.next = 0; this.lady = { x: 0, z: 0, k: 0, sinks: 0 };
    this.uniforms = { ...lightUniforms, uNoise: { value: null }, uLake: { value: new Vector4(0, 0, 1, 1) }, uWaves: { value: new Vector2() }, ...GLASS, uHer: { value: dataTexture(new Uint8Array(4), 1, 1) }, uLady: { value: new Vector4() }, uDrowned: { value: dataTexture(new Uint8Array(4), 1, 1) }, uStairs: { value: new Vector3() } }; this.mirror = new Mirror(stage);
    const make = (fragmentShader, o) => new ShaderMaterial({ uniforms: this.uniforms, vertexShader: VERT, fragmentShader, transparent: true, depthWrite: false, side: 2, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, ...o });
    this.water = make(RICH ? POND : WATER); this.black = make(BLACK); this.milk = make(MILK); this.mesh = new Mesh(quad(), this.water); this.her = new Mesh(quad(), make(HER)); this.mesh.name = 'lake'; this.her.name = 'white lady'; this.mesh.renderOrder = 2; this.her.renderOrder = 3; for (const m of [this.mesh, this.her]) { m.frustumCulled = false; m.visible = false; }
  }
  build(zone, kit) {
    const l = zone.lake, u = this.uniforms; this.mesh.visible = !!l; this.lady = { x: 0, z: 0, k: 0, sinks: 0 }; this.her.visible = false; for (const q of u.uRing.value) q.set(0, 0, 0, 0); this.mirror.build(l, !!BIOMES[zone.biome]?.tide, zone.pictures || zone.biome); if (!l) return; this.mesh.material = l.milk ? this.milk : l.mirror ? this.black : this.water;
    u.uNoise.value = kit.noise; u.uLake.value.set(l.x, l.z, l.rx, l.rz); u.uWaves.value.set(l.a, l.b); const w = l.rx * 1.2, h = l.rz * 1.2; this.lays(this.mesh, [[-w, -h], [w, -h], [-w, h], [w, h]].map(([x, z]) => [l.x + x, 0.008, l.z + z])); if (l.stairs) this.sinks(l.stairs); else u.uStairs.value.set(0, 0, 0); if (!l.mirror && !l.milk) this.brings();
  }
  // The steps under the water: without their picture there is only the water.
  sinks(q) {
    const { stage } = this, url = `${stage.kit?.base ?? 'assets/env/'}under.webp`, get = () => fetchImage(url); this.uniforms.uStairs.value.set(q.x, q.z, 0);
    (this.under ||= get().then((img) => stage.painting(img, { pack: false, aniso: 1 }, get)).then((t) => { this.uniforms.uDrowned.value = t; return true; }).catch(() => (this.under = null))).then((ok) => { if (ok && this.stage.zone?.lake?.stairs === q) this.uniforms.uStairs.value.z = q.w; });
  }
  lays(m, points) { const a = m.geometry.getAttribute('position'); points.forEach((p, i) => a.setXYZ(i, ...p)); a.needsUpdate = true; }
  brings() {
    const { stage } = this, url = `${stage.kit?.base ?? 'assets/env/'}lady.webp`, get = () => fetchImage(url);
    return (this.asked ||= get().then((img) => stage.painting(img, { srgb: false, pack: false, aniso: 1 }, get)).then((t) => { this.uniforms.uHer.value = t; this.here = true; }).catch(() => { this.asked = null; }));
  }
  // Before the picture itself: what the water shows of it.
  reflects(renderer, scene, camera, target) { const u = this.uniforms, on = this.mirror.on && this.mirror.render(renderer, scene, camera, target.width, target.height); u.uPane.value.set(1 / target.width, 1 / target.height, on ? 1 : 0); u.uGlass.value = on ? this.mirror.target.texture : u.uHer.value; }
  falls(x, z, k = 1) { this.uniforms.uRing.value[this.next].set(x, z, 0, k); this.next = (this.next + 1) % RINGS; }
  update(dt) {
    for (const q of GLASS.uRing.value) q.z += dt; if (!this.mesh.visible) return;
    const { lady: q, her } = this, on = this.here && q.k > 0.004; this.uniforms.uLady.value.set(q.x, q.z, on ? q.k : 0, q.sinks); if (!(her.visible = !!on)) return;
    const w = (TALL * WIDE) / 2 + 0.05, h = TALL / COS; this.lays(her, [[q.x - w, h, q.z], [q.x + w, h, q.z], [q.x - w, 0.015, q.z], [q.x + w, 0.015, q.z]]);
  }
}
