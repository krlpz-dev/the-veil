import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, Mesh, Group, DynamicDrawUsage, DoubleSide, CustomBlending, AddEquation, ZeroFactor, OneMinusSrcAlphaFactor } from 'three';
import { clamp, damp, wrapPi, TAU } from '../../core/mathx.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';
import { SIN, COS } from '../camera.js';

// Rats, for the places that have a roof of earth. They eat what is left of somebody, they sit up and look, and they leave all together, one behind the other, at the foot of the wall.
// Where they go and why is said by game/vermin.js, the way they take by world/runs.js. All of them in one drawing, and a little dark under each of them in another.
const MAX = 28, SPEED = [2.9, 3.7], FEET = 0.46;                                       // how many; metres a second; metres they keep from the feet of whoever stands on their way
const R = Math.random, rr = (a, b) => a + (b - a) * Math.random();

const FUR = [0.092, 0.084, 0.077], PALE = [0.130, 0.116, 0.105], BARE = [0.200, 0.140, 0.126];                 // grey, with a dark ring round it: one sees it on stone as well as on earth
// A string of rings from the nose to the rump, two ears, a tail, four legs, two eyes.
// part: what it is (0 the body, 1 the tail, 2 a leg, 3 an eye), how far along it, which side, 1 in front.
function model() {
  const pos = [], part = [], tint = [], idx = [];
  const put = (x, y, z, col, k = 0, u = 0, s = 0, f = 0) => { pos.push(x, y, z); part.push(k, u, s, f); tint.push(...col); return pos.length / 3 - 1; };
  const rings = [[0.118, 0.030, 0.003, 0.003], [0.101, 0.032, 0.012, 0.012], [0.078, 0.038, 0.019, 0.019], [0.058, 0.042, 0.023, 0.023], [0.040, 0.042, 0.021, 0.022], [0.015, 0.044, 0.027, 0.028], [-0.020, 0.048, 0.031, 0.034], [-0.055, 0.046, 0.034, 0.035], [-0.082, 0.038, 0.026, 0.027], [-0.098, 0.030, 0.010, 0.012]], N = 7;
  let last = null;
  for (const [z, y, rx, ry] of rings) { const now = []; for (let i = 0; i < N; i++) { const a = (i / N) * TAU; now.push(put(Math.sin(a) * rx, y + Math.cos(a) * ry, z, Math.cos(a) < -0.5 ? PALE : FUR)); } if (last) for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(last[i], last[j], now[i], now[i], last[j], now[j]); } last = now; }
  for (const s of [-1, 1]) { const a = put(s * 0.010, 0.056, 0.064, BARE), b = put(s * 0.026, 0.052, 0.060, BARE), c = put(s * 0.030, 0.076, 0.053, BARE), d = put(s * 0.014, 0.080, 0.056, BARE); idx.push(a, b, c, a, c, d); }
  let was = null; for (let i = 0; i <= 8; i++) { const u = i / 8, w = 0.0065 * (1 - 0.72 * u), now = [put(-w, 0.030, -0.094 - u * 0.205, BARE, 1, u), put(w, 0.030, -0.094 - u * 0.205, BARE, 1, u)]; if (was) idx.push(was[0], was[1], now[0], now[0], was[1], now[1]); was = now; }
  for (const f of [1, 0]) for (const s of [-1, 1]) { const z = f ? 0.030 : -0.062, w = f ? 0.008 : 0.013, a = put(s * 0.020, 0.034, z - w, FUR, 2, 0, s, f), b = put(s * 0.022, 0.034, z + w, FUR, 2, 0, s, f), c = put(s * 0.025, 0.003, z + w * 0.9 + 0.008, BARE, 2, 1, s, f), d = put(s * 0.025, 0.003, z - w * 0.4, BARE, 2, 1, s, f), e = put(s * 0.034, 0.003, z + w + 0.004, BARE, 2, 1, s, f); idx.push(a, b, c, a, c, d, d, c, e); }
  for (const s of [-1, 1]) { const c = [0, 1, 2, 3].map((i) => put(s * 0.0175, 0.048, 0.083, [i === 1 ? 1 : i === 3 ? -1 : 0, i === 0 ? 1 : i === 2 ? -1 : 0, 0], 3)); idx.push(c[0], c[1], c[2], c[0], c[2], c[3]); }
  return { pos: new Float32Array(pos), part: new Float32Array(part), tint: new Float32Array(tint), idx };
}

const VERT = /* glsl */`
attribute vec4 part, iPos, iAct; attribute vec3 tint;    // x, y, z, yaw | the step of the gallop, how much of it, how far it sits up (under zero: how far the head is down), size
uniform vec3 uEyeAt; varying vec3 vPos, vTint; varying float vEye;
void main() {
  vec3 p = position; float f = iAct.x, g = iAct.y, up = max(iAct.z, 0.), low = max(-iAct.z, 0.), s = sin(f), c = cos(f), feet = part.x == 2. ? part.y : 0.;
  if (part.x == 1.) { float u = part.y; p.x += (sin(u * 4.4 - f * .5) * .026 * g + (sin(u * 2.6 + f * .11 + iAct.w * 23.) + .6 * sin(iAct.w * 61.)) * .050 * (1. - g)) * u; p.y = mix(mix(p.y, .007, smoothstep(0., .4, u)), p.y + .016 * u + .014 * s * u, g); }
  if (part.x == 2.) { float w = f + (part.w > .5 ? 0. : 2.6) + part.z * .45; p.z += sin(w) * .046 * part.y * g; p.y += max(cos(w), 0.) * .020 * part.y * g; }
  float a = g * .20 * c * smoothstep(.1, .0, abs(p.z) - .1) + up * 1.05 * smoothstep(-.085, .02, p.z) - low * .32 * smoothstep(.0, .09, p.z); if (part.x == 1.) a = 0.;      // the back rises and falls; it sits up; the head goes down to what it eats
  if (part.x != 1.) { vec2 h = vec2(-.066, .030), q = vec2(p.z, p.y) - h; float ca = cos(a), sa = sin(a); q = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca) + h; p.z = mix(q.x, p.z, feet * (1. - up)); p.y = mix(q.y, p.y, feet * (1. - up)); }
  p.y += (1. - feet) * g * (.007 + .009 * s); p.z *= 1. + .13 * s * g;                                                   // it gathers itself, it stretches
  float y = iPos.w, cy = cos(y), sy = sin(y); vTint = tint; vEye = 0.;
  vPos = vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy) * iAct.w + iPos.xyz;
  if (part.x == 3.) {                                                               // two points in the dark, when it looks at the light he carries
    vec2 l = uEyeAt.xz - iPos.xz; float d = length(l); vEye = smoothstep(.15, .8, dot(l / max(d, .01), vec2(sy, cy))) * smoothstep(12., 7., d) * (1. - .15 * g);
    vPos += vec3(tint.x, tint.y * ${COS.toFixed(4)}, -tint.y * ${SIN.toFixed(4)}) * mix(.005, .0145, vEye); vPos += vec3(0., ${SIN.toFixed(4)}, ${COS.toFixed(4)}) * .012 * vEye;
  }
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.);
}`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec3 vPos, vTint; varying float vEye;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); if (dot(n, uView) < 0.) n = -n;
  vec3 l = lightAt(vPos + vec3(0., .1, 0.)); float eye = vEye * smoothstep(.55, .12, l.r + l.g + l.b);          // by a flame its eyes are black, like the rest of it
  vec3 c = vEye > 0. ? mix(vec3(.004), vec3(.95, .70, .42), eye * .9) * (1. - uDark) : max(vTint, 0.) * l * (.30 + .85 * max(n.y, 0.)) + l * .045 * pow(clamp(dot(n, normalize(uView + vec3(0., 1., 0.))), 0., 1.), 9.);
  gl_FragColor = vec4(finish(c, vPos, gl_FragCoord.xy), 1.);
}`;
const FLAT = /* glsl */`
attribute vec4 iPos, iAct; varying vec2 vAt;
void main() { vAt = position.xy; float cy = cos(iPos.w), sy = sin(iPos.w); vec2 p = vec2(position.x * .100, position.y * (.178 - .075 * max(iAct.z, 0.)) - .01 - .04 * max(iAct.z, 0.)) * iAct.w; gl_Position = projectionMatrix * viewMatrix * vec4(p.x * cy + p.y * sy + iPos.x, iPos.y + .012, p.y * cy - p.x * sy + iPos.z, 1.); }`;

const REST = 0, RUN = 1;
export class Rats {
  constructor() {
    const m = model(), g = this.g = new InstancedBufferGeometry(); this.P = new Float32Array(MAX * 4); this.A = new Float32Array(MAX * 4);
    g.setAttribute('position', new BufferAttribute(m.pos, 3)); g.setAttribute('part', new BufferAttribute(m.part, 4)); g.setAttribute('tint', new BufferAttribute(m.tint, 3)); g.setIndex(m.idx);
    this.p = new InstancedBufferAttribute(this.P, 4).setUsage(DynamicDrawUsage); this.a = new InstancedBufferAttribute(this.A, 4).setUsage(DynamicDrawUsage); g.setAttribute('iPos', this.p); g.setAttribute('iAct', this.a); g.instanceCount = 0;
    const h = this.h = new InstancedBufferGeometry(); h.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); h.setIndex([0, 1, 2, 0, 2, 3]); h.setAttribute('iPos', this.p); h.setAttribute('iAct', this.a); h.instanceCount = 0;
    this.eye = lightUniforms.uGazePos; this.mesh = new Group(); this.mesh.name = 'rats'; this.mesh.visible = false;
    const body = new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...lightUniforms, uEyeAt: this.eye }, side: DoubleSide })); body.renderOrder = 0;
    const dark = new Mesh(h, new ShaderMaterial({ vertexShader: FLAT, fragmentShader: 'varying vec2 vAt; void main() { float a = clamp(1. - dot(vAt, vAt), 0., 1.); gl_FragColor = vec4(0., 0., 0., a * (1.6 - .6 * a) * .66); }', transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor })); dark.renderOrder = 3;
    for (const q of [body, dark]) { q.frustumCulled = false; this.mesh.add(q); }
    this.list = []; this.late = []; this.onBolt = null;                                 // onBolt(rat): somebody makes a sound of it
  }
  clear() { this.list.length = 0; this.late.length = 0; this.show(0); }
  show(n) { this.g.instanceCount = this.h.instanceCount = n; this.mesh.visible = n > 0; }
  rat(x, z, yaw, state) { return { x, z, yaw, to: yaw, state, t: 0, wait: 0, f: R() * TAU, gait: state === RUN ? 1 : 0, up: 0, act: rr(0.2, 2.6), eats: true, size: rr(1.38, 1.75), v: rr(...SPEED), side: rr(0, 1), ox: 0, oz: 0, s: 0, stop: 0 }; }
  // spots: { x, z, yaw }. Where they are when he comes in.
  settle(spots) { this.clear(); for (const s of spots.slice(0, MAX - 14)) this.list.push(this.rat(s.x, s.z, s.yaw, REST)); }
  get resting() { let n = 0; for (const c of this.list) if (c.state === REST && !c.wait) n++; return n; }
  get running() { return this.list.length - this.list.filter((c) => c.state === REST).length + this.late.length; }
  // Those who sit there leave, nearly at the same time, by that way (runs.js).
  bolt(way, slow = 0.4) { for (const c of this.list) if (c.state === REST && !c.way) { c.way = way; c.wait = 0.02 + R() * slow; } }
  // n of them, one behind the other, from the beginning of that way to its end. gap: seconds between two of them.
  stream(n, way, gap = 0.16, fast = 1.12) { let t = 0; for (let i = 0; i < n && this.list.length + this.late.length < MAX; i++) { this.late.push({ t, way, fast: fast * rr(0.94, 1.08) }); t += gap * rr(0.35, 1.7); } }
  // They stop eating and look over there.
  heeds(x, z) { for (const c of this.list) if (c.state === REST && !c.seen) { c.seen = rr(0.05, 0.9); c.sx = x; c.sz = z; } }
  off(c) { const w = c.way.pts, l = Math.min(w.length - 1, 14); let b = 0, bd = 1e9; for (let i = 0; i <= l; i++) { const d = Math.hypot(w[i].x - c.x, w[i].z - c.z) + i * 0.02; if (d < bd) { bd = d; b = i; } } c.s = b * c.way.step; const p = w[b]; c.ox = c.x - p.x; c.oz = c.z - p.z; c.state = RUN; c.t = 0; c.burst = rr(0.8, 2.4); this.onBolt?.(c); }
  // hero: { x, z }, or null. shy: whoever stands in their way.
  step(dt, hero) {
    const L = this.list; for (let i = this.late.length - 1; i >= 0; i--) { const q = this.late[i]; if ((q.t -= dt) > 0) continue; this.late.splice(i, 1); const p = q.way.pts[0], c = this.rat(p.x, p.z, 0, RUN); c.way = q.way; c.v *= q.fast; c.rush = true; c.burst = 99; const n = q.way.pts[1]; c.yaw = Math.atan2(n.x - p.x, n.z - p.z); L.push(c); this.onBolt?.(c); }
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]; c.t += dt;
      if (c.state === REST) {
        if (c.wait && (c.wait -= dt) <= 0) { c.wait = 0; this.off(c); continue; }
        if (c.seen > 0 && (c.seen -= dt) <= 0) { c.seen = -1; c.to = Math.atan2(c.sx - c.x, c.sz - c.z) + rr(-0.25, 0.25); c.act = rr(2.5, 6); c.eats = false; }
        if ((c.act -= dt) < 0) { const k = R(); if (k < 0.62) { c.eats = true; c.act = rr(0.7, 2.6); c.to = c.home ?? c.yaw; } else if (k < 0.86) { c.eats = false; c.act = rr(0.6, 1.8); } else { c.eats = true; c.act = rr(0.4, 1); c.to = c.yaw + rr(-0.9, 0.9); } c.home ??= c.yaw; }
        c.yaw = wrapPi(c.yaw + clamp(wrapPi(c.to - c.yaw), -8 * dt, 8 * dt)); c.up = damp(c.up, c.eats ? -0.75 - 0.25 * Math.sin(c.t * 31 + c.size * 9) : c.seen === -1 ? 0.62 : 0.85, c.eats ? 9 : 7, dt); c.gait = 0; continue;
      }
      // in bursts, when nothing presses them: they run, they stop, they listen, they run
      if (!c.rush && (c.burst -= dt) < 0 && !c.stop) { c.stop = rr(0.16, 0.5); } if (c.stop && (c.stop -= dt) <= 0) { c.stop = 0; c.burst = rr(0.9, 2.6); }
      const go = c.stop ? 0 : 1; c.gait = damp(c.gait, go, go ? 16 : 22, dt); c.up = damp(c.up, c.stop ? 0.12 : 0, 12, dt); const v = c.v * c.gait * (0.86 + 0.14 * Math.sin(c.f)); c.f += dt * (go ? 15 + c.v * 2.6 : 2); c.s += v * dt;
      const w = c.way.pts, u = c.s / c.way.step, k = Math.floor(u); if (k >= w.length - 1) { L.splice(i, 1); continue; }
      const a = w[k], b = w[k + 1], q = u - k, out = c.side * Math.min(a.wide + (b.wide - a.wide) * q, 0.24) + 0.02 * Math.sin(c.s * 2.3 + c.size * 40); let x = a.x + (b.x - a.x) * q + (a.ox + (b.ox - a.ox) * q) * out, z = a.z + (b.z - a.z) * q + (a.oz + (b.oz - a.oz) * q) * out;
      const e = Math.exp(-v * dt * 2.2); c.ox *= e; c.oz *= e; x += c.ox; z += c.oz;
      if (hero) { const dx = x - hero.x, dz = z - hero.z, d = Math.hypot(dx, dz); if (d < FEET) { const m = (FEET - d) / Math.max(d, 0.01); c.ox += dx * m; c.oz += dz * m; x += dx * m; z += dz * m; } }          // between his feet, no: round them
      const mx = x - c.x, mz = z - c.z; if (mx * mx + mz * mz > 1e-7) { const y = Math.atan2(mx, mz); c.yaw = wrapPi(c.yaw + clamp(wrapPi(y - c.yaw), -16 * dt, 16 * dt)); } c.x = x; c.z = z; c.end = clamp((w.length - 1 - u) * c.way.step / 0.5);
    }
  }
  // Where those who run are, taken together: { x, z, n }.
  middle() { let x = 0, z = 0, n = 0; for (const c of this.list) if (c.state === RUN) { x += c.x; z += c.z; n++; } return n ? { x: x / n, z: z / n, n } : null; }
  draw() {
    const L = this.list, n = Math.min(MAX, L.length), P = this.P, A = this.A; if (!n) { if (this.mesh.visible) this.show(0); return; }
    for (let i = 0; i < n; i++) { const c = L[i], k = i * 4; P[k] = c.x; P[k + 1] = 0; P[k + 2] = c.z; P[k + 3] = c.yaw; A[k] = c.f; A[k + 1] = c.gait; A[k + 2] = c.up; A[k + 3] = c.size * (c.end ?? 1); }
    this.show(n); this.p.needsUpdate = this.a.needsUpdate = true;
  }
  dispose() { this.g.dispose(); this.h.dispose(); for (const m of this.mesh.children) m.material.dispose(); }
}
