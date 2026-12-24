import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, Mesh, DynamicDrawUsage, DoubleSide, CustomBlending, OneFactor, MaxEquation } from 'three';
import { clamp, damp, wrapPi, TAU } from '../../core/mathx.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// Crows. They stand where somebody died and on whatever is higher than the rest, and they leave before you do.
// A few black triangles each, drawn once for all of them, and once more flat in the map of the shadows: a bird that flies has one.
const MAX = 26, ROOT = 0.045, ARM = 0.27, HAND = 0.34, STAND = 0.15;
const R = Math.random, rr = (a, b) => a + (b - a) * Math.random();

// The body is a string of rings from the beak to the tail, the wings are two boards with a joint and five feathers at the end.
// wing: which side (0: the body), how far along (0 the shoulder, 1 the last feather), where across (1 the front edge, 0 the back).
function model() {
  const pos = [], wing = [], idx = [];
  const put = (x, y, z, s = 0, u = 0, c = 0) => { pos.push(x, y, z); wing.push(s, u, c); return pos.length / 3 - 1; };
  const rings = [[0.30, 0.004, 0.003, 0.003], [0.262, 0.016, 0.014, 0.018], [0.218, 0.022, 0.024, 0.028], [0.204, 0.032, 0.05, 0.046], [0.165, 0.038, 0.06, 0.058], [0.125, 0.026, 0.046, 0.052], [0.085, 0.004, 0.072, 0.074], [0.02, -0.006, 0.094, 0.094], [-0.06, -0.006, 0.084, 0.078], [-0.125, 0.002, 0.052, 0.044], [-0.17, 0.01, 0.036, 0.018]], N = 6;
  let last = null;
  for (const [z, y, rx, ry] of rings) { const now = []; for (let i = 0; i < N; i++) { const a = (i / N) * TAU; now.push(put(Math.sin(a) * rx, y + Math.cos(a) * ry, z)); } if (last) for (let i = 0; i < N; i++) { const j = (i + 1) % N; idx.push(last[i], last[j], now[i], now[i], last[j], now[j]); } last = now; }
  const t = [put(-0.036, 0.014, -0.15), put(0.036, 0.014, -0.15), put(-0.085, 0.006, -0.30), put(-0.03, 0.012, -0.335), put(0.03, 0.012, -0.335), put(0.085, 0.006, -0.30)]; idx.push(t[0], t[2], t[3], t[0], t[3], t[1], t[1], t[3], t[4], t[1], t[4], t[5]);
  for (const s of [-1, 1]) {
    const col = []; for (const u of [0, 0.22, 0.44, 0.62, 0.74]) col.push([put(0, 0, 0, s, u, 1), put(0, 0, 0, s, u, 0.5), put(0, 0, 0, s, u, 0)]);
    for (let i = 1; i < col.length; i++) for (let k = 0; k < 2; k++) idx.push(col[i - 1][k], col[i - 1][k + 1], col[i][k], col[i][k], col[i - 1][k + 1], col[i][k + 1]);
    for (let f = 0; f < 5; f++) { const a = put(0, 0, 0, s, 0.735, 1 - f / 5), b = put(0, 0, 0, s, 0.735, 1 - (f + 0.82) / 5), c = put(0, 0, 0, s, 1 - 0.045 * Math.abs(f - 1.2), 1.12 - f * 0.31); idx.push(a, b, c); }
  }
  for (const s of [-1, 1]) { const a = put(s * 0.026, -0.05, -0.02), b = put(s * 0.036, -0.05, -0.02), c = put(s * 0.034, -STAND, 0.03), d = put(s * 0.026, -STAND, 0.06); idx.push(a, b, c, a, c, d); }
  return { pos: new Float32Array(pos), wing: new Float32Array(wing), idx };
}

const BIRD = /* glsl */`
attribute vec3 wing; attribute vec4 iPos, iAct;   // xyz, yaw | flap (radians), how closed the wings are, how far the head is down, size
vec3 bird() {
  vec3 p = position; float f = iAct.y;
  if (wing.x != 0.) {
    float u = wing.y, c = wing.z, up = sin(iAct.x) * .85 + .10, over = sin(iAct.x - .95) * 1.05 + .06;
    float arm = min(u, .44) / .44 * ${ARM.toFixed(2)}, hand = max(u - .44, 0.) / .56 * ${HAND.toFixed(2)};
    float front = .10 + .055 * sin(u * 2.6) - .15 * u * u, back = -.10 - .055 * sin(u * 2.9) - .02 * u;
    vec3 open = vec3(${ROOT.toFixed(3)} + arm * cos(up) + hand * cos(over), .03 + arm * sin(up) + hand * sin(over), mix(back, front, c) - hand * .18);
    vec3 shut = vec3(.098 - .074 * u * u, .036 + (c - .5) * .11 * (1. - .75 * u) - .01 * u, .07 - .33 * u);
    p = mix(open, shut, f); p.x *= wing.x;
  } else if (position.y < -.04 && f < .5) p.y = -.05;                              // the legs go under the feathers
  float a = iAct.z, ca, sa; bool leg = wing.x == 0. && position.y < -.045;
  if (position.z > .11) { float h = f * (max(a, 0.) * .9 - min(a, 0.)); ca = cos(h); sa = sin(h); p.yz -= vec2(.01, .11); p.yz = vec2(p.y * ca - p.z * sa, p.y * sa + p.z * ca) + vec2(.01, .11); }      // the head stays level when the back does not
  ca = cos(a); sa = sin(a); if (!leg) p.yz = vec2(p.y * ca - p.z * sa, p.y * sa + p.z * ca);
  float y = iPos.w, cy = cos(y), sy = sin(y); return vec3(p.x * cy + p.z * sy, p.y, p.z * cy - p.x * sy) * iAct.w + iPos.xyz;
}`;
const VERT = /* glsl */`${BIRD}
varying vec3 vPos;
void main() { vPos = bird(); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`;
const SHADE = /* glsl */`${BIRD}
uniform vec3 uMoonDir, uMap; varying float vK;
void main() { vec3 p = bird(); vK = .9 / (1. + max(p.y - .3, 0.) * .2); p -= uMoonDir * (p.y / max(uMoonDir.y, .3)); gl_Position = vec4((p.xz - uMap.xy) * uMap.z * 2., 0., 1.); }`;
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
uniform float uPlume; varying vec3 vPos;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))); if (dot(n, uView) < 0.) n = -n;
  float moon = clamp(dot(n, uMoonDir), 0., 1.), rim = pow(1. - clamp(dot(n, uView), 0., 1.), 2.);
  vec3 c = lightAt(vPos) * (.004 + .012 * moon) + uMoon * (.010 * moon + .34 * pow(moon, 12.) + .05 * rim) * (1. - uDark);      // black, and blue where it is lit
  if (uPlume > 0.) c += lightAt(vPos) * uPlume * (.35 + .65 * moon);
  gl_FragColor = vec4(finish(c, vec3(vPos.x, max(vPos.y, .6), vPos.z), gl_FragCoord.xy), 1.);
}`;

const REST = 0, OFF = 1, COMES = 2;
export class Crows {
  constructor() {
    const m = model(), g = new InstancedBufferGeometry(); this.P = new Float32Array(MAX * 4); this.A = new Float32Array(MAX * 4);
    g.setAttribute('position', new BufferAttribute(m.pos, 3)); g.setAttribute('wing', new BufferAttribute(m.wing, 3)); g.setIndex(m.idx);
    this.p = new InstancedBufferAttribute(this.P, 4).setUsage(DynamicDrawUsage); this.a = new InstancedBufferAttribute(this.A, 4).setUsage(DynamicDrawUsage); g.setAttribute('iPos', this.p); g.setAttribute('iAct', this.a); g.instanceCount = 0;
    this.flat = null; this.material = new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { ...lightUniforms, uPlume: { value: 0 } }, side: DoubleSide });
    this.mesh = new Mesh(g, this.material); this.mesh.frustumCulled = false; this.mesh.renderOrder = 22; this.mesh.name = 'crows'; this.mesh.visible = false;
    this.list = []; this.at = null; this.onLeave = null;                                             // onLeave(crow): somebody makes a sound of it
  }
  // Their shadows, for the map of what moves (uMap: where it lies). The higher the bird, the fainter.
  shade(uMap) {
    this.flat = new Mesh(this.mesh.geometry, new ShaderMaterial({
      vertexShader: SHADE, fragmentShader: 'varying float vK; void main() { gl_FragColor = vec4(vK, 0., 0., 0.); }', uniforms: { uMap, uMoonDir: lightUniforms.uMoonDir },
      side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor,
    }));
    this.flat.frustumCulled = false; this.flat.visible = false; return this.flat;
  }
  clear() { this.list.length = 0; this.at = null; this.show(0); }
  show(n) { this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (this.flat) this.flat.visible = n > 0; }
  // spots: { x, y, z, yaw?, eats? }. Where they are when he comes in.
  settle(spots) { this.clear(); for (const s of spots.slice(0, MAX - 12)) this.list.push(this.bird(s, REST)); }
  bird(s, state) { const yaw = s.yaw ?? R() * TAU; return { x: s.x, y: s.y ?? 0, z: s.z, yaw, to: yaw, vx: 0, vy: 0, vz: 0, state, t: 0, wait: 0, flap: R() * TAU, beat: rr(21, 27), shut: state === REST ? 1 : 0, down: 0, eats: !!s.eats, act: rr(0.3, 3), size: rr(0.92, 1.16), shy: rr(2.5, 3.9), left: 9, hop: 0, y0: s.y ?? 0, call: 0, late: 0 }; }
  get perched() { let n = 0; for (const c of this.list) if (c.state === REST) n++; return n; }
  // One of those that sit there and are not eating calls. Which one: null when there is none.
  calls() { const l = this.list.filter((c) => c.state === REST && !c.wait && !c.peck && !c.call), c = l[Math.floor(R() * l.length)] || null; if (c) { c.call = 0.0001; c.act = Math.max(c.act, 1); } return c; }
  // They all look that way, one after the other, and nobody moves any more. null: it was nothing.
  heeds(at) { if (at) for (const c of this.list) if (!this.at) c.late = rr(0.1, 1.9); this.at = at; }
  // Something frightens those that are less than r from (x, z). They go away from it, and up.
  scare(x, z, r = 7, slow = 0.35) { let n = 0; for (const c of this.list) if (c.state === REST && !c.wait && Math.hypot(c.x - x, c.z - z) < r) { c.wait = 0.02 + R() * slow; c.fx = x; c.fz = z; n++; } return n; }
  // Many of them, all from the same side, over his head: they have seen what is behind him. ax, az: where they go.
  flight(n, x, z, ax = 0, az = -1) {
    for (let i = 0; i < n && this.list.length < MAX; i++) {
      const u = (i + R()) / n, side = rr(-4.6, 4.6), v = rr(6.4, 8.8), c = this.bird({ x: x - ax * (1 + u * 9) - az * side, y: rr(1.7, 4.4), z: z - az * (1 + u * 9) + ax * side, yaw: Math.atan2(ax, az) }, OFF);
      c.vx = ax * v + rr(-0.8, 0.8); c.vz = az * v + rr(-0.6, 0.6); c.vy = rr(0, 0.35); c.left = 6; c.cruise = true; c.yaw = Math.atan2(c.vx, c.vz); this.list.push(c);
    }
  }
  // One more, down from the top of the picture, to (x, z).
  land(x, z, y = 0) {
    if (this.list.length >= MAX) return; const a = rr(-2.2, 2.2), c = this.bird({ x: x + a * 1.9, y: y + 5, z: z - rr(6.5, 8.5), eats: true }, COMES);
    c.sx = c.x; c.sz = c.z; c.ex = x; c.ez = z; c.y0 = y; c.dur = rr(1.5, 1.9); c.shy = 0; this.list.push(c);
  }
  leave(c) {
    let dx = c.x - (c.fx ?? c.x), dz = c.z - (c.fz ?? c.z + 1); const l = Math.hypot(dx, dz) || 1, a = Math.atan2(dx / l, dz / l * 0.6 - 0.75) + rr(-0.5, 0.5), v = rr(4.2, 6);           // rather towards the top of the picture
    c.state = OFF; c.t = 0; c.wait = 0; c.vx = Math.sin(a) * v; c.vz = Math.cos(a) * v; c.vy = rr(2.3, 3.4); c.to = a; c.left = 4.5; c.flap = 1.2; this.onLeave?.(c);
  }
  step(dt, hero) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const c = L[i]; c.t += dt;
      if (c.state === REST) {
        const d = hero ? Math.hypot(hero.x - c.x, hero.z - c.z) : 99;
        if (!c.wait && d < c.shy) this.scare(hero.x, hero.z, c.shy + 0.4, 0.3);
        if (c.wait && (c.wait -= dt) <= 0) { this.leave(c); continue; }
        if (this.at && (c.late -= dt) <= 0) { c.to = Math.atan2(this.at.x - c.x, this.at.z - c.z); c.act = Math.max(c.act, 0.6); c.peck = 0; }
        if ((c.act -= dt) < 0) {                                                     // the head goes down, the head comes up; now and then a hop
          c.act = c.eats ? rr(0.25, 1.4) : rr(0.8, 4); const k = R();
          if (c.eats && k < 0.6) c.peck = 0.0001; else if (k < 0.8) c.to = c.yaw + rr(-1.3, 1.3); else if (c.y0 < 0.05) { c.hop = 0.0001; c.hx = Math.sin(c.yaw) * 0.16; c.hz = Math.cos(c.yaw) * 0.16; }
          if (d < c.shy + 2.2) c.to = Math.atan2(hero.x - c.x, hero.z - c.z) + rr(-0.3, 0.3);                                                  // it has seen you
        }
        c.yaw = wrapPi(c.yaw + clamp(wrapPi(c.to - c.yaw), -9 * dt, 9 * dt));
        if (c.peck) { c.peck += dt / 0.34; if (c.peck >= 1) c.peck = 0; } if (c.hop) { c.hop += dt / 0.26; c.x += c.hx * dt / 0.26; c.z += c.hz * dt / 0.26; if (c.hop >= 1) c.hop = 0; }
        if (c.call) { c.call += dt / 0.42; if (c.call >= 1) c.call = 0; }                                                                 // it leans over and says it with its whole body
        c.down = damp(c.down, c.peck ? Math.sin(Math.PI * c.peck) * 1.5 - 0.62 : c.call ? Math.sin(Math.PI * Math.min(1, c.call * 1.2)) * 0.95 - 0.62 : this.at && c.late <= 0 ? -0.8 : -0.62, 22, dt); c.y = c.y0 + (c.hop ? Math.sin(Math.PI * c.hop) * 0.09 : 0); c.shut = 1;
      } else if (c.state === COMES) {                                                // it glides, it stands up on its tail, it is there
        const u = Math.min(1, c.t / c.dur), q = 1 - (1 - u) ** 1.7, end = u > 0.72 ? (u - 0.72) / 0.28 : 0; c.x = c.sx + (c.ex - c.sx) * q; c.z = c.sz + (c.ez - c.sz) * q; c.y = c.y0 + 5 * (1 - u) ** 1.35;
        c.flap = end > 0 ? c.flap + dt * 30 : 1.25 + Math.sin(c.t * 5) * 0.12; c.yaw = Math.atan2(c.ex - c.sx, c.ez - c.sz); c.down = damp(c.down, end > 0 ? -0.85 : 0.18, 9, dt); c.shut = end > 0.9 ? (end - 0.9) * 10 : 0;
        if (u >= 1) { c.state = REST; c.t = 0; c.act = rr(0.2, 0.7); c.to = c.yaw + rr(-0.6, 0.6); c.shut = 1; }
      } else {
        const v = Math.hypot(c.vx, c.vz), go = c.cruise ? 0 : 1; c.flap += dt * c.beat * (c.cruise ? 0.72 : c.t < 0.7 ? 1.25 : 0.85); c.shut = damp(c.shut, 0, 14, dt);
        if (go) { c.vx *= 1 + dt * 0.5; c.vz *= 1 + dt * 0.5; c.vy = damp(c.vy, 0.9, 1.1, dt); }
        c.x += c.vx * dt; c.z += c.vz * dt; c.y = Math.max(c.y + c.vy * dt + Math.sin(c.flap) * 0.012, 0.05); c.down = damp(c.down, -Math.atan2(c.vy, v) * 0.8, 6, dt);
        c.yaw = wrapPi(c.yaw + clamp(wrapPi(Math.atan2(c.vx, c.vz) - c.yaw), -10 * dt, 10 * dt)); if ((c.left -= dt) < 0) L.splice(i, 1);
      }
    }
  }
  draw() {
    const L = this.list, n = L.length, P = this.P, A = this.A; if (!n) { if (this.mesh.visible) this.show(0); return; }
    for (let i = 0; i < n; i++) {
      const c = L[i], s = c.size, k = i * 4; P[k] = c.x; P[k + 1] = c.y + STAND * s; P[k + 2] = c.z; P[k + 3] = c.yaw; A[k] = c.flap; A[k + 1] = c.shut; A[k + 2] = c.down; A[k + 3] = s;
    }
    this.show(n); this.p.needsUpdate = this.a.needsUpdate = true;
  }
}

// The birds of the cliffs. They face the wind and hang there, over the sea, wings open. They never beat them, and nobody has seen them come down.
export class Hung extends Crows {
  constructor() { super(); this.material.uniforms.uPlume.value = 0.3; this.mesh.name = 'hung'; this.t = 0; }
  // spots: { x, y, z, yaw } from the land itself (world/falaises.js).
  settle(spots) { this.clear(); for (const s of (spots || []).slice(0, MAX)) { const c = this.bird(s, REST); c.shut = 0; c.size *= 1.12; c.x0 = c.x; c.z0 = c.z; c.yaw0 = c.yaw; c.slow = rr(0.7, 1.2); this.list.push(c); } }
  // blows(x, z): how much of a gust is there. They give a little and come back to the same place.
  step(dt, blows) {
    this.t += dt; const { t } = this;
    this.list.forEach((c, i) => {
      const w = blows(c.x0, c.z0), k = t * c.slow + i * 2.4; c.sunk = damp(c.sunk || 0, w, w > (c.sunk || 0) ? 5 : 1.1, dt);
      c.x = c.x0 + 0.1 * Math.sin(k * 0.31); c.z = c.z0 + 0.08 * Math.sin(k * 0.43) + 0.5 * c.sunk; c.y = c.y0 + 0.12 * Math.sin(k * 0.37 + 1) - 0.3 * c.sunk;
      c.yaw = c.yaw0 + 0.07 * Math.sin(k * 0.29); c.flap = 0.16 + 0.05 * Math.sin(k * 0.8) + 0.16 * c.sunk; c.down = -0.05 - 0.12 * c.sunk;
    });
  }
}
