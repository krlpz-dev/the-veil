import { BufferGeometry, BufferAttribute, ShaderMaterial, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, Mesh, Vector3, Vector4, Vector2 } from 'three';
import { clamp, damp, lerp, smoothstep, TAU } from '../../core/mathx.js';
import { noiseTexture } from './noise.js';
import { lightUniforms } from './lighting.js';

// The life of the player, and the only friend he has. A white grain, a slow flame, and seven threads of light that float
// like hair under water: as many as there is life left. They curl round it when it is afraid and are torn off by wounds.
const CORE = 0.064, HALF = 0.66;                       // metres: radius of the grain, half size of the quad

const VERT = /* glsl */`
attribute vec2 corner; uniform vec3 uAt; uniform vec2 uRes; varying vec2 vP; varying float vPx;
void main() {
  vec4 v = viewMatrix * vec4(uAt, 1.); v.z += .6;
  vec4 c = projectionMatrix * v; vec2 s = (c.xy / c.w * .5 + .5) * uRes; s = floor(s) + .5;         // whole pixels: it never shimmers
  c.xy = (s / uRes * 2. - 1.) * c.w;
  vP = corner * ${(HALF * 2).toFixed(3)};
  c.xy += vP * vec2(projectionMatrix[0][0], projectionMatrix[1][1]);
  vPx = 2. * c.w / (projectionMatrix[1][1] * uRes.y);
  gl_Position = c;
}`;
const FRAG = /* glsl */`
uniform sampler2D uNoise; uniform float uTime;
uniform vec4 uBody, uMood; uniform vec2 uTail, uTear; uniform vec3 uHue;   // size, life, breath, gulp | fear, torn, white, alpha
varying vec2 vP; varying float vPx;
float h(float n) { return fract(sin(n * 127.1 + 11.3) * 43758.5453); }
void main() {
  float t = uTime, s = ${CORE} * uBody.x, px = vPx / s;                         // px: one picture point, in core radii
  vec2 q = vP / s; float r = length(q), L = length(uTail), T = max(L, 1.2), move = clamp((L - 2.6) / 4., 0., 1.);
  vec2 w = L > .05 ? uTail / L : vec2(0., 1.), o = vec2(-w.y, w.x);
  float a = dot(q, w), b = dot(q, o), k = clamp(a / T, 0., 1.), fear = uMood.x;
  // the flame: leans back when it moves, climbs when it rests
  float n = texture2D(uNoise, vec2(a * .055 - t * .31, .3 + b * .03)).r - .5, m = texture2D(uNoise, vec2(a * .13 - t * .74, .7 + b * .07)).g - .5;
  float fb = b + (n * 2.6 + m * 1.2 + sin(a * .9 - t * 3.4) * .22) * k * (.6 + T * .10);
  float wide = a < 0. ? sqrt(max(0., 1. - a * a)) : pow(1. - k, .85) * (1. + m * 1.1 * k);
  float f = wide * 1.15 - abs(fb);
  vec3 c = vec3(0.); float al = 0.;
  // a breath of light on the air, two flat tones with a worn edge
  float haze = r + (texture2D(uNoise, q * .030 + vec2(3.1, -t * .04)).r - .5) * 3.4 + (texture2D(uNoise, q * .11).g - .5) * 1.6;
  c += uHue * (step(haze, 3.6 + .5 * uBody.z) * .085 + step(haze, 6.2 + .9 * uBody.z) * .045) * (.35 + .65 * uBody.y) * (1. - .5 * fear);
  // the threads: curves in polar coordinates round the grain
  float th = atan(b, a);
  for (int i = 0; i < 7; i++) {
    float fi = float(i), hi = h(fi + 1.), order = mod(fi * 3., 7.), alive = clamp(uBody.y * 6.2 - order + 1.4, 0., 1.);
    if (alive < .02) continue;
    float root = (fi - 3.) * .44 + (hi - .5) * .35; root *= mix(1., .30, move) * (1. + uBody.w * .5) * (1. - .25 * fear);
    vec2 dir = w * cos(root) + o * sin(root);
    float torn = 1. - uMood.y * smoothstep(-.2, .7, dot(dir, uTear)) * .8;
    float len = (4.4 + 4.4 * h(fi + 5.)) * (.40 + .60 * smoothstep(.0, .5, uBody.y)) * alive * torn * (1. + .10 * uBody.z * sin(fi) + .7 * move + .25 * uBody.w) * (1. - .45 * fear);
    if (r > len || r < .7) continue;
    float u = r / len, wave = (.07 + .30 * u) * (1. + 1.4 * uMood.y) * sin(r * .80 - t * (2.0 + .5 * hi) + fi * .62) + .11 * u * sin(r * 1.8 - t * 4.7 + fi * 2.3);
    float ang = root * (1. - .22 * u) + wave * (1. - .4 * move) + fear * u * u * (fi < 3. ? -2.6 : 2.6);
    float d = abs(mod(th - ang + 3.14159, 6.28318) - 3.14159) * r;
    float line = step(d, px * .62);
    float bead = step(abs(r - (.8 + fract(t * (.35 + .3 * hi) + hi * 5.) * len)), px * .9) * step(d, px * .7);
    float tone = u < .34 ? .72 : u < .70 ? .44 : .24;
    c = max(c, uHue * line * tone * (.55 + .45 * uBody.y)); c = max(c, bead * mix(uHue, vec3(1.), .55));
  }
  if (f > 0.) { c = uHue * .72; al = .75; }
  if (f > .36) { c = mix(uHue, vec3(.80, 1., .82), .55); al = .92; }
  if (r < .92 || (f > .74 && a > 0. && a < 1.1)) { c = mix(vec3(.92, 1., .93), vec3(1.), uMood.z); al = 1.; }
  if (uBody.w > .02) { float g = abs(r - (1.2 + (1. - uBody.w) * 5.)); c += uHue * step(g, px * .6) * step(.42, texture2D(uNoise, vec2(th * .32, t * .7)).g) * uBody.w * .6; }   // it swallows
  if (dot(c, vec3(1.)) + al < .012) discard;
  gl_FragColor = vec4(c, al) * uMood.w;
}`;

const _red = new Vector3(1, 0.1, 0.05), _v = new Vector3();

export class Wisp {
  constructor(stage) {
    this.stage = stage;
    this.light = { pos: new Vector3(0, 1.45, 0), radius: 7.2, intensity: 1, color: new Vector3(0.36, 1, 0.42) };
    this.pos = new Vector3(0, 1.5, 0); this.vel = new Vector3(); this.home = new Vector3(); this.was = new Vector3(); this.pace = new Vector3(); this.owner = null;
    this.life = this.shown = 1; this.fear = this.fearNow = 0; this.white = this.whiteNow = 0; this.dead = 0; this.dying = false; this.torn = 0; this.gulp = 0; this.pull = 0; this.time = 0; this.visible = true; this.trailAcc = 0; this.gut = 0;
    this.tornDir = new Vector3(-1, 0, 0); this.perch = { x: 0.42, y: 0, z: -0.12, t: 0 };
    const g = new BufferGeometry(); g.setAttribute('corner', new BufferAttribute(new Float32Array([-0.5, -0.5, 0.5, -0.5, 0.5, 0.5, -0.5, 0.5]), 2)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.uniforms = { uTime: lightUniforms.uTime, uNoise: { value: noiseTexture() }, uAt: { value: this.pos }, uRes: { value: new Vector2(540, 1170) }, uBody: { value: new Vector4(1, 1, 0, 0) }, uMood: { value: new Vector4(0, 0, 0, 1) }, uTail: { value: new Vector2(0, 2.6) }, uTear: { value: new Vector2(1, 0) }, uHue: { value: new Vector3(0.3, 1, 0.45) } };
    this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: this.uniforms, transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 60; this.mesh.name = 'wisp'; stage?.scene?.add(this.mesh);
  }
  // owner: anything with x, z, yaw (y, height, vx, vz optional). The wisp lives near its shoulder.
  follow(owner, snap = false) { this.owner = owner; if (snap && owner) { this._home(0); this.pos.copy(this.home); this.was.copy(this.home); this.vel.set(0, 0, 0); this.pace.set(0, 0, 0); } }
  set(life) { this.life = clamp(life); if (this.life > 0 && this.dying) this.revive(this.life); }
  setWhite(k) { this.white = +k; }
  // Pieces of it are torn off in the direction of the blow.
  wound(amount = 0.3, dir) {
    this.torn = Math.min(1, this.torn + 0.45 + amount); if (dir) { const l = Math.hypot(dir.x, dir.z) || 1; this.tornDir.set(dir.x / l, 0, dir.z / l); this.vel.addScaledVector(this.tornDir, 4 + amount * 6); }
    this.stage?.fx?._tear?.(this.pos, this.tornDir, amount, this.uniforms.uHue.value);
  }
  feed(amount = 0.05) { this.gulp = Math.min(1, this.gulp * 0.6 + 0.45 + amount * 2); }
  // A clean dodge: it is drawn out like a thread, then comes back.
  stretch(x, z, k = 1) { this.vel.x += x * 8 * k; this.vel.z += z * 8 * k; this.pull = 1; }
  die() { if (!this.dying) { this.dying = true; this.dead = 0; } }
  revive(life = 1) { this.dying = false; this.dead = 0; this.life = this.shown = life; this.torn = 0; this.gut = 0; }
  static radiusOf(life) { return life <= 0 ? 0 : 2.6 + (7.2 - 2.6) * Math.pow(life, 0.8); }

  _home(dt) {
    const o = this.owner, h = o.height ?? 1.8, y = o.y ?? 0, yaw = o.yaw ?? 0, s = Math.sin(yaw), c = Math.cos(yaw), t = this.time, p = this.perch, f = this.fearNow, calm = 1 - f;
    if ((p.t -= dt) < 0) { p.t = 2.2 + Math.random() * 4; const a = Math.random() * TAU; p.tx = 0.38 + Math.cos(a) * 0.12; p.ty = Math.sin(a) * 0.10; p.tz = -0.10 + Math.sin(a * 2) * 0.16; }   // it changes its mind now and then
    p.x += ((p.tx ?? 0.42) - p.x) * Math.min(1, dt * 1.8); p.y += ((p.ty ?? 0) - p.y) * Math.min(1, dt * 1.8); p.z += ((p.tz ?? -0.12) - p.z) * Math.min(1, dt * 1.8);
    const side = lerp(p.x, 0.17, f), back = lerp(p.z, -0.20, f), up = h * lerp(0.99, 0.90, f) + p.y * calm;                                            // afraid: it hides against the neck
    this.home.set(o.x + c * side + s * back + Math.sin(t * 0.9) * 0.05 * calm, y + up + Math.sin(t * 1.7) * 0.045 * calm, o.z - s * side + c * back + Math.cos(t * 1.1) * 0.04 * calm);
  }

  update(dt, time = this.time + dt) {
    this.time = time; const L = this.light, d = Math.min(dt, 0.05), U = this.uniforms, B = U.uBody.value, M = U.uMood.value;
    this.shown = damp(this.shown, this.life, this.life < this.shown ? 9 : 3.5, d); this.fearNow = damp(this.fearNow, clamp(this.fear), this.fear > this.fearNow ? 16 : 5, d); this.whiteNow = damp(this.whiteNow, this.white, 5, d);
    this.torn = damp(this.torn, 0, 1.5, d); this.gulp = damp(this.gulp, 0, 5.5, d); this.pull = damp(this.pull, 0, 3, d);
    if (this.owner) {
      this._home(d); const go = this.pace, f = 1 - Math.exp(-d * 9);
      if (d > 0) { _v.copy(this.home).sub(this.was); if (_v.lengthSq() < 0.36) go.lerp(_v.divideScalar(d), f); this.was.copy(this.home); }           // it learns the pace of its owner, and is never far behind
      const n = Math.max(1, Math.ceil(d * 90)), e = d / n, k = lerp(34, 14, this.pull), c = lerp(8.6, 5, this.pull);
      for (let i = 0; i < n; i++) { this.vel.x += ((this.home.x - this.pos.x) * k - (this.vel.x - go.x * 0.68) * c) * e; this.vel.y += ((this.home.y - this.pos.y) * k - this.vel.y * c) * e; this.vel.z += ((this.home.z - this.pos.z) * k - (this.vel.z - go.z * 0.68) * c) * e; this.pos.addScaledVector(this.vel, e); }
    }
    if (this.dying) this.dead = Math.min(1, this.dead + dt / 2);
    const x = this.dead, end = this.dying ? smoothstep(0.1, 0.62, x) : 0, ember = this.dying ? smoothstep(0.42, 0.6, x) : 0;                 // a last surge, the hairs fall, a red point, nothing
    const surge = this.dying ? Math.sin(clamp(x / 0.12) * Math.PI) * 0.35 : 0;
    const low = clamp((0.3 - this.shown) / 0.26), g = Math.sin(time * 9.1) * Math.sin(time * 5.3 + 1) + 0.5 * Math.sin(time * 23.7); this.gut = low * smoothstep(0.1, 1.1, g) * (1 - end);
    const breath = Math.sin(time * 1.75 + 0.35 * Math.sin(time * 0.61)), shake = this.fearNow * (Math.sin(time * 67) * 0.6 + Math.sin(time * 91) * 0.4), alive = 1 - end;
    const pulse = ember > 0 ? 0.75 + 0.25 * Math.sin((x - 0.5) * 38) : 1;
    B.set((lerp(0.58, 1.08, Math.pow(this.shown, 0.7)) * (1 - 0.22 * this.fearNow) * (1 + 0.28 * this.gulp + surge) * (1 - 0.45 * this.gut)) * lerp(1, 0.3 * pulse, end), this.shown * alive * (1 - this.gut * 0.8), breath * (1 - this.fearNow), this.gulp * this.gulp);
    M.set(this.fearNow, clamp(this.torn), this.whiteNow, x >= 0.97 ? 0 : 1);
    // tail: up when it rests, behind when it moves (view plane: x right, y up the screen)
    const vx = -this.vel.x, vy = -this.vel.y * 0.743 + this.vel.z * 0.669, sp = Math.hypot(vx, vy), m = clamp(sp / 5), rest = 2.6 * (1 - 0.45 * this.fearNow) * (1 - 0.6 * this.gut) * (1 + 0.12 * breath) * (1 - 1.6 * end);
    U.uTail.value.set(vx * 0.95 * (1 + this.pull) + shake * 0.9, rest * (1 - m) + vy * 0.95 * (1 + this.pull)); if (U.uTail.value.length() > 8.5) U.uTail.value.setLength(8.5);
    U.uTear.value.set(this.tornDir.x, -this.tornDir.z * 0.669).normalize();
    U.uHue.value.set(lerp(0.26, 0.9, this.whiteNow), lerp(1, 0.96, this.whiteNow), lerp(0.42, 0.9, this.whiteNow)).lerp(_red, ember);
    if (this.stage?.fx) { const F = this.stage.fx.batch.uniforms.uRes.value; U.uRes.value.copy(F); this._trail(d, sp); }
    L.pos.copy(this.pos); if (this.fearNow > 0.05) { L.pos.x += shake * 0.02; L.pos.y += shake * 0.015; }
    L.radius = Wisp.radiusOf(this.shown) * (1 - 0.10 * this.fearNow + this.gulp * 0.05) * (1 - this.gut * 0.3) * lerp(1, 0.22, end) + 1e-3;
    L.intensity = Math.max(0, (1 + breath * 0.045 + this.gulp * 0.30 + surge - this.torn * 0.40 * (0.5 + 0.5 * Math.sin(time * 47)) + shake * 0.07) * (1 - this.gut * 0.8) * (1 - smoothstep(0.55, 0.97, x)) * (this.visible ? 1 : 0));
    L.color.set(lerp(0.36, 0.92, this.whiteNow), 1, lerp(0.42, 0.95, this.whiteNow)); if (ember > 0) L.color.lerp(_red, ember);
    this.mesh.visible = this.visible && x < 0.97;
  }
  // Motes it leaves behind: a few when it rests, more when it runs.
  _trail(dt, speed) {
    if (this.dying || dt <= 0 || !this.visible) return;
    this.trailAcc += dt * (1.6 + Math.min(speed, 6) * 3.2) * (0.35 + 0.65 * this.shown);
    while (this.trailAcc > 1) { this.trailAcc -= 1; this.stage.fx._mote(this.pos, this.vel, this.uniforms.uHue.value); }
  }
}
