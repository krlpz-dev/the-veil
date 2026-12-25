import { InstancedBufferGeometry, InstancedBufferAttribute, BufferAttribute, ShaderMaterial, Mesh, Group, Quaternion, Vector3, Matrix4, DynamicDrawUsage, DoubleSide, CustomBlending, AddEquation, ZeroFactor, OneMinusSrcAlphaFactor } from 'three';
import { clamp, damp, TAU } from '../../core/mathx.js';
import { makeRng, hash } from '../../core/rng.js';
import { lightUniforms, LIGHT_GLSL } from './lighting.js';

// Moths, in the crypts: in one place out of two a few of them go round a flame, and now and then one sits down beside it. They are there to be looked at, nothing else: they warn of nothing and they sit on nobody.
const MAX = 14, NEAR = 0.13, SHY = 1.1, FAST = 2.9;                                    // how many; metres they keep from the flame; metres at which one that sits leaves; metres a second
const LIGHTS = { torch: [3, 6], brazier: [4, 6], candles: [2, 4], camp: [3, 5] }, ALONE = ['cierge'];            // how many to a flame; the scenes whose only light must stay as it is
const R = Math.random, rr = (a, b) => a + (b - a) * Math.random();

// Two pairs of wings and a body, a metre across. The upper wings have a spot, and a dark edge all round.
const DUST = [0.76, 0.72, 0.64], EDGE = [0.035, 0.028, 0.022], SPOT = [0.10, 0.08, 0.065], ROOT = [0.44, 0.40, 0.335], BODY = [0.22, 0.185, 0.15];
function model() {
  const pos = [], tint = [], wing = [], idx = [], put = (x, z, y, col, k) => { pos.push(x, y, z); tint.push(...col); wing.push(k); return pos.length / 3 - 1; };
  for (const s of [-1, 1]) {
    // each wing: a fan round a point inside it, then a thin dark rim
    for (const [k, mid, col, rim] of [
      [1, [0.27, 0.075], DUST, [[0.03, 0.085, ROOT], [0.17, 0.175, DUST], [0.34, 0.205, DUST], [0.47, 0.18, DUST], [0.455, 0.07, DUST], [0.385, -0.035, DUST], [0.20, -0.055, DUST], [0.03, -0.03, ROOT]]],
      [2, [0.17, -0.115], DUST, [[0.03, -0.01, ROOT], [0.20, -0.02, DUST], [0.335, -0.075, DUST], [0.31, -0.185, DUST], [0.215, -0.265, DUST], [0.10, -0.23, DUST], [0.03, -0.10, ROOT]]],
    ]) {
      const y = k === 1 ? 0.012 : 0, c = put(s * mid[0], mid[1], y, col, k), ring = rim.map(([x, z, t]) => put(s * x, z, y, t, k));
      const out = rim.map(([x, z, t]) => { const far = t === ROOT ? 0 : 0.062, d = Math.hypot(x - mid[0], z - mid[1]); return put(s * (x + ((x - mid[0]) / d) * far), z + ((z - mid[1]) / d) * far, y, t === ROOT ? ROOT : EDGE, k); });
      for (let i = 0; i < ring.length; i++) { const j = (i + 1) % ring.length; idx.push(c, ring[i], ring[j], ring[i], out[i], out[j], ring[i], out[j], ring[j]); }
      if (k === 1) { const q = [0, 1, 2, 3, 4].map((i) => put(s * (mid[0] + 0.04 + 0.042 * Math.cos((i / 5) * TAU)), mid[1] + 0.03 + 0.042 * Math.sin((i / 5) * TAU), y + 0.006, SPOT, k)); idx.push(q[0], q[1], q[2], q[0], q[2], q[3], q[0], q[3], q[4]); }
    }
  }
  const nose = put(0, 0.19, 0.02, BODY, 0), tail = put(0, -0.24, 0.015, BODY, 0), sides = [[-0.034, 0.06, 0.03], [0.034, 0.06, 0.03], [0, 0.05, 0.065]].map(([x, z, y]) => put(x, z, y, BODY, 0)); idx.push(nose, sides[0], sides[2], nose, sides[2], sides[1], tail, sides[2], sides[0], tail, sides[1], sides[2]);
  return { pos: new Float32Array(pos), tint: new Float32Array(tint), wing: new Float32Array(wing), idx };
}

// x, y, z, metres across | how it is turned | the angle of its wings, how far they are folded back
const SHAPE = /* glsl */`
attribute vec4 iPos, iRot; attribute vec2 iWing; attribute float wing;
vec3 shape(vec3 p) {
  if (wing > .5) {
    float s = sign(p.x), f = iWing.y * (wing > 1.5 ? .18 : .74), a = iWing.x * (wing > 1.5 ? .86 : 1.); vec2 q = vec2(abs(p.x), p.z);
    q = vec2(q.x * cos(f) + q.y * sin(f), q.y * cos(f) - q.x * sin(f)); p = vec3(s * q.x * cos(a), p.y + q.x * sin(a), q.y);
  }
  p *= iPos.w; return p + 2. * cross(iRot.xyz, cross(iRot.xyz, p) + iRot.w * p) + iPos.xyz;
}`;
const VERT = /* glsl */`${SHAPE}
attribute vec3 tint; varying vec3 vPos, vTint;
void main() { vTint = tint; vPos = shape(position); gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.); }`;
// Their shadows, larger than they are: what the flame throws on the wall behind it, or on the ground round it. iLight: where it burns; iWall: the plane they fall on, a point's height along (x, y, z) and the direction.
const CAST = /* glsl */`${SHAPE}
attribute vec3 iLight; attribute vec4 iWall; varying float vDark;
void main() {
  vec3 p = shape(position); float h = dot(iLight, iWall.xyz) - iWall.w, d = h - (dot(p, iWall.xyz) - iWall.w), t = h / max(d, .001); vDark = smoothstep(4.6, 1.2, t) * step(.0005, d) * step(.01, h);
  p = iLight + (p - iLight) * min(t, 5.); gl_Position = vDark > 0. ? projectionMatrix * viewMatrix * vec4(p, 1.) : vec4(2., 2., 2., 1.);
}`;
// A flame that is so near would burn the picture white: the dust of the wings takes only so much of it.
const FRAG = /* glsl */`
#define LIT_PLAIN
${LIGHT_GLSL}
varying vec3 vPos, vTint;
void main() {
  vec3 n = normalize(cross(dFdx(vPos), dFdy(vPos))), l = lightAt(vPos); l /= 1. + .30 * max(l.r, max(l.g, l.b));
  gl_FragColor = vec4(finish(vTint * l * (.62 + .38 * abs(n.y)), vPos, gl_FragCoord.xy), 1.);
}`;

const at = new Matrix4(), turn = new Quaternion(), ax = new Vector3(), ay = new Vector3(), az = new Vector3();
export class Moths {
  constructor() {
    const m = model(), g = this.g = new InstancedBufferGeometry(), own = (name, n) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * n), n).setUsage(DynamicDrawUsage); g.setAttribute(name, a); return a; };
    g.setAttribute('position', new BufferAttribute(m.pos, 3)); g.setAttribute('tint', new BufferAttribute(m.tint, 3)); g.setAttribute('wing', new BufferAttribute(m.wing, 1)); g.setIndex(m.idx);
    this.p = own('iPos', 4); this.r = own('iRot', 4); this.w = own('iWing', 2); this.f = own('iLight', 3); this.k = own('iWall', 4); g.instanceCount = 0; this.mesh = new Group(); this.mesh.name = 'moths'; this.mesh.visible = false;
    const dark = new Mesh(g, new ShaderMaterial({ vertexShader: CAST, fragmentShader: 'varying float vDark; void main() { gl_FragColor = vec4(0., 0., 0., vDark * .5); }', transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: ZeroFactor, blendDst: OneMinusSrcAlphaFactor })); dark.renderOrder = 3;
    for (const q of [new Mesh(g, new ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: lightUniforms, side: DoubleSide })), dark]) { q.frustumCulled = false; this.mesh.add(q); }
    this.list = [];
  }
  clear() { this.list.length = 0; this.g.instanceCount = 0; this.mesh.visible = false; }
  // zone: the place. flames: what burns in it (flames.js), each with the number of its light.
  settle(zone, flames) {
    this.clear(); if (zone?.biome !== 'crypte' || ALONE.includes(zone.scene)) return;
    const r = makeRng(hash(zone.seed, 1771)); if (!r.chance(0.5)) return;
    const lit = (zone.lights || []).map((l, i) => ({ l, own: flames.filter((f) => f.index === i) })).filter((q) => LIGHTS[q.l.kind] && !q.l.far && q.own.length);
    for (const { l, own } of r.shuffle(lit).slice(0, r.int(1, 2))) {
      const top = own.reduce((a, f) => (f.y > a.y ? f : a)), hung = (zone.props || []).find((p) => p.wall !== undefined && Math.hypot(p.x - l.x, p.z - l.z) < 0.5), high = (l.y ?? 0) > 0.8 && !hung;
      const home = { flame: top, x: top.x, y: top.y + 0.06, z: top.z, wall: hung ? { x: hung.x, z: hung.z, a: hung.wall } : null, ledge: high && l.kind === 'candles' };
      for (let n = r.int(...LIGHTS[l.kind]); n > 0 && this.list.length < MAX; n--) this.list.push(this.moth(home));
    }
    for (let i = 0; i < 40; i++) this.step(0.05);                                    // when he comes in they have been there for a long time
  }
  moth(home) { const a = R() * TAU; return { home, x: home.x + Math.sin(a) * 0.3, y: home.y + rr(0, 0.4), z: home.z + 0.2 + Math.abs(Math.cos(a)) * 0.2, vx: 0, vy: 0, vz: 0, a, w: rr(3, 7) * (R() < 0.5 ? -1 : 1), q: 0.3, h: 0.1, t: 0, jolt: 0, beat: R() * TAU, rate: rr(41, 52), size: rr(0.155, 0.205), sits: null, to: null, stay: rr(3, 24), yaw: R() * TAU, bank: 0, nose: 0, wing: 0, fold: 0, gone: 0 }; }
  // Where one of them sits down: on the wall beside the torch, or on the ground in the light.
  spot(m) {
    const h = m.home, s = R() < 0.5 ? -1 : 1; if (h.ledge) return null;
    if (h.wall) { const u = s * rr(0.17, 0.33); return { x: h.wall.x + u * Math.cos(h.wall.a), y: h.y + rr(-0.5, 0.34), z: h.wall.z - u * Math.sin(h.wall.a), wall: h.wall.a, turn: rr(-0.9, 0.9) }; }
    const a = rr(-1.9, 1.9), q = rr(0.42, 0.85); return { x: h.x + Math.sin(a) * q, y: 0.018, z: h.z + Math.cos(a) * q, turn: R() * TAU };
  }
  // hero: whoever walks there ({ x, z }), or nothing.
  step(dt, hero = null) {
    const L = this.list;
    for (let i = L.length - 1; i >= 0; i--) {
      const m = L[i], h = m.home, dark = h.flame.power < 0.3; m.stay -= dt; m.beat += dt * m.rate;
      if (m.sits) {
        if (m.stay < 0 || dark || (hero && Math.hypot(hero.x - m.x, hero.z - m.z) < SHY)) { m.sits = m.to = null; m.stay = rr(8, 30); m.vy = rr(0.7, 1.3); m.vx = rr(-0.6, 0.6); m.vz = rr(0.2, 0.8); m.t = 0; continue; }
        m.wing = damp(m.wing, 0.13 + 0.12 * Math.sin(m.beat * 0.045), 9, dt); m.fold = damp(m.fold, 1, 7, dt); continue;
      }
      if (dark && !m.gone) m.gone = 0.001; if (m.gone) { m.gone += dt; if (m.gone > 4) { L.splice(i, 1); continue; } }
      if (m.stay < 0 && !m.to && !m.gone) { m.to = this.spot(m); if (!m.to) m.stay = 20; }
      if ((m.t -= dt) < 0) { m.t = rr(0.22, 1.2); m.q = R() < 0.2 ? rr(0.5, 0.85) : rr(0.17, 0.42); m.w = (rr(0.9, 1.9) / Math.max(m.q, 0.24)) * (R() < 0.3 ? -1 : 1) * Math.sign(m.w); m.h = rr(-0.16, 0.44); }
      m.a += m.w * dt; const side = Math.sin(m.a) * m.q, out = Math.cos(m.a) * m.q, w = h.wall; let x = h.x + side, y = h.y + m.h, z = h.z + out, k = 58, c = 7;
      if (w) { const n = 0.05 + (0.5 + 0.5 * Math.cos(m.a)) * m.q; x = h.x + side * Math.cos(w.a) + n * Math.sin(w.a); z = h.z - side * Math.sin(w.a) + n * Math.cos(w.a); } else if (h.ledge) z = h.z + 0.08 + (0.5 + 0.5 * Math.cos(m.a)) * m.q;
      if (m.gone) { y = h.y + m.gone * 1.1; k = 16; } if (m.to) { ({ x, y, z } = m.to); k = 34; c = 9; }
      m.vx += ((x - m.x) * k - m.vx * c) * dt; m.vy += ((y - m.y) * k - m.vy * c) * dt; m.vz += ((z - m.z) * k - m.vz * c) * dt;
      if ((m.jolt -= dt) < 0) { const j = m.to ? 0.4 : 1.15; m.jolt = rr(0.05, 0.15); m.vx += rr(-j, j); m.vy += rr(-j * 0.7, j); m.vz += rr(-j, j); }
      const dx = m.x - h.x, dy = m.y - h.y, dz = m.z - h.z, d = Math.hypot(dx, dy, dz) || 1; if (d < NEAR && !m.gone) { const u = ((NEAR - d) / d) * 300 * dt; m.vx += dx * u; m.vy += dy * u; m.vz += dz * u; }
      const v = Math.hypot(m.vx, m.vy, m.vz); if (v > FAST) { const u = FAST / v; m.vx *= u; m.vy *= u; m.vz *= u; }
      m.x += m.vx * dt; m.y = Math.max(m.y + m.vy * dt, 0.02); m.z += m.vz * dt;
      if (m.to && Math.hypot(m.x - m.to.x, m.y - m.to.y, m.z - m.to.z) < 0.055) { m.sits = m.to; ({ x: m.x, y: m.y, z: m.z } = m.to); m.vx = m.vy = m.vz = 0; m.stay = rr(3, 12); }
      // it does not look where it goes, not quite
      const flat = Math.hypot(m.vx, m.vz), want = Math.atan2(m.vx, m.vz), off = ((want - m.yaw + Math.PI * 3) % TAU) - Math.PI, near = 1 - Math.exp(-11 * dt);
      if (flat > 0.12) { m.yaw += off * near; m.bank += (clamp(-off * 1.1, -0.9, 0.9) - m.bank) * near; } m.nose += (clamp(m.vy * 0.5, -0.5, 0.9) - m.nose) * near; m.fold = damp(m.fold, 0, 12, dt); m.wing = 0.34 + 0.86 * Math.sin(m.beat);
    }
  }
  draw() {
    const L = this.list, n = L.length; this.g.instanceCount = n; this.mesh.visible = n > 0; if (!n) return;
    L.forEach((m, i) => {
      this.p.setXYZW(i, m.x, m.y, m.z, m.size); this.w.setXY(i, m.wing, m.fold); const s = m.sits, h = m.home, w = h.wall;
      if (w) { const u = Math.sin(w.a), v = Math.cos(w.a); this.f.setXYZ(i, h.x + u * 0.16, h.y, h.z + v * 0.16); this.k.setXYZW(i, u, 0, v, w.x * u + w.z * v); } else { this.f.setXYZ(i, h.x, h.y, h.z); this.k.setXYZW(i, 0, 1, 0, h.ledge ? 99 : 0.012); }
      if (s) {                                                                        // its back to us on the wall, or flat on the ground
        if (s.wall !== undefined) { az.set(Math.sin(s.turn) * Math.cos(s.wall), Math.cos(s.turn), -Math.sin(s.turn) * Math.sin(s.wall)); ay.set(Math.sin(s.wall), 0, Math.cos(s.wall)); } else { az.set(Math.sin(s.turn), 0, Math.cos(s.turn)); ay.set(0, 1, 0); }
        turn.setFromRotationMatrix(at.makeBasis(ax.crossVectors(ay, az), ay, az));
      } else { const c = Math.cos(m.nose); az.set(Math.sin(m.yaw) * c, Math.sin(m.nose), Math.cos(m.yaw) * c); ax.set(Math.cos(m.yaw), 0, -Math.sin(m.yaw)); ay.crossVectors(az, ax); ax.multiplyScalar(Math.cos(m.bank)).addScaledVector(ay, Math.sin(m.bank)); ay.crossVectors(az, ax); turn.setFromRotationMatrix(at.makeBasis(ax, ay, az)); }
      this.r.setXYZW(i, turn.x, turn.y, turn.z, turn.w);
    });
    for (const a of [this.p, this.r, this.w, this.f, this.k]) a.needsUpdate = true;
  }
}
