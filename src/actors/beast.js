import { Body } from './body.js';
import { SEG } from '../anim/skeleton.js';
import { qnlerp, qnorm, qrot } from '../anim/flat.js';
import { B, BONES, NB, Paws, UP, build } from '../anim/paws.js';
import { Flinch, Moves } from '../anim/moves.js';
import { clamp, smooth, wrapPi } from '../core/mathx.js';
import { bus } from '../core/bus.js';
import { BOAR, STRAY, WOLF } from '../data/beasts.js';
import { Carcass } from '../physics/carcass.js';
import { phys } from '../physics/phys.js';

// An animal one can strike, cut and bring down: the body of a man (body.js) with other bones, other movements and another way of falling.
export const BEASTS = { wolf: WOLF, boar: BOAR, dog: STRAY };
const LIGHT = { rim: 3.2, dim: 2.1, pool: 0.3 };
const V = new Float32Array(6), UPS = 0.6, TROT = 0.55;                          // seconds it takes to be up again from where it lay; how much lighter its step is than a man's
// The bones below what hangs from them: the nape comes before the head.
const ORDER = [...Array(NB).keys()].filter((i) => UP[i] >= 0).sort((a, b) => deep(a) - deep(b));
function deep(i) { let n = 0; while ((i = UP[i]) >= 0) n++; return n; }
// It has no hands: nothing of what a man does with them is ever asked of it.
const NONE = { state: 'none', away: false, mesh: null, tell: null, swung: false, strip() {}, step() {}, follow() {}, place() {}, strap() { return null; } };

// What it is made of, as a body wants it. geometry, maps: null in tests.
export function beastAsset(id, { geometry = null, maps = {} } = {}) {
  const data = BEASTS[id], k = build(data), { AT, T, F, H } = k, pos = new Float32Array(NB * 3), offs = new Float32Array(NB * 3), quat = new Float32Array(NB * 4), ibm = new Float32Array(NB * 16), capsules = [], eye = (e) => data.eye.map((v, i) => (i ? v : v * e) - T.head[i]);
  AT.forEach((p, i) => { const u = UP[i] < 0 ? [0, 0, 0] : AT[UP[i]], m = i * 16; for (let c = 0; c < 3; c++) { pos[i * 3 + c] = p[c]; offs[i * 3 + c] = p[c] - u[c]; ibm[m + 12 + c] = -p[c]; } quat[i * 4 + 3] = 1; ibm[m] = ibm[m + 5] = ibm[m + 10] = ibm[m + 15] = 1; });
  const add = (bone, seg, a, b, r) => { const j = B[bone], p = AT[j]; capsules.push({ seg, joint: j, a: a.map((v, i) => v - p[i]), b: b.map((v, i) => v - p[i]), r }); }, W = data.flesh, SEGS = { pelvis: SEG.pelvis, back: SEG.torso, chest: SEG.torso, neck: SEG.head, head: SEG.head };
  for (const n in SEGS) add(n, SEGS[n], ...W[n]);
  for (const [s, e, arm, thigh] of [['_l', 1, SEG.armL, SEG.thighL], ['_r', -1, SEG.armR, SEG.thighR]]) {
    const at = (p) => [p[0] * e, p[1], p[2]], part = (n, seg, a, b) => add(n + s, seg, at(a), at(b), W[n]);
    part('arm', arm, F[1], F[2]); part('fore', arm + 1, F[2], F[3]); part('wrist', arm + 1, F[3], F[5]); part('thigh', thigh, H[0], H[1]); part('shank', thigh + 1, H[1], H[2]); part('hock', thigh + 1, H[2], H[4]);
  }
  const skel = { pos: offs, quat, bindPos: pos, bindQuat: quat, ibm };
  return { id, data, kg: data.kg, height: data.height, geometry, maps, flesh: 'red', order: Int8Array.from({ length: NB }, (_, i) => i), ibm, pieces: new Map(), capsules, skel, names: BONES, rest: { names: BONES, parents: UP, pos, quat }, eyes: { bone: 'Head', l: eye(1), r: eye(-1) }, clips: null, stow: null };
}

export class Beast extends Body {
  // It stands low, in the dark of the ground: it takes more of the night to see it (src/gfx/shadows.js).
  get light() { return this.asset.data.light || LIGHT; }
  // How it moves, instead of all that a man has for that.
  limbs(asset, kg) {
    this.paws = new Paws(new Float32Array(NB * 16), asset.data, { pos: this.pos, quat: this.quat }); this.anim = new Moves(this.paws, asset.data.moves); this.anim.weight = Math.max(1, kg ** 0.25);
    this.react = new Flinch(); this.react.give = clamp(1 / Math.sqrt(kg), 0.4, 1.3); this.sheath = this.other = NONE; this.left = { w: 0 }; this.feet = null; this.aim = { dip: 0, sink: [0, 0] }; this.second = null; this.was = null; this.trod = null; this.gaze = { x: 0, y: 0, z: 0 };
    this.lands = (f) => { this.trod = f; this.onStep?.(f.side, this.paws.speed * TROT); };
  }
  hang() {}
  shrug() {}
  equip() {}
  bear() {}
  bring() {}

  update(dt) {
    if (dt <= 0) return; this.dt = dt; if (this.erased && this.stuck.length) this.keep(); if (this.loose.length) this.scatter(); if (this.erased || (this.rag && this.asleep())) return;
    const pp = this.prevPos, pq = this.prevQuat; pp.set(this.pos); pq.set(this.quat);
    if (this.rag) { this.rag.read(this.pos, this.quat); this.x = this.pos[0]; this.z = this.pos[2]; }
    else if (this.strings) { this.motion(dt); this.pulled(); }
    else if (this.tumble) { this.tumble.read(this.pos, this.quat); this.falling(dt); }
    else { this.motion(dt); this.treads(dt); }
    this.volumes(); if (!this.ready) { this.ready = true; pp.set(this.pos); pq.set(this.quat); this.volumes(); this.volumes(); } if (this.stuck.length) this.keep();
    this.sphere.center.set(this.pos[0], this.pos[1], this.pos[2]); this.show(dt);
  }
  // By itself, on its feet.
  treads(dt) {
    const { paws: p, anim: a, react: f, root: r, slip: s } = this; if (s.x || s.z) this.aside(dt); f.yaw = r.yaw; const on = a.update(dt), hit = f.step(dt);
    if (hit) { const m = (this.sum ||= {}); for (const k in m) m[k] = 0; for (const k in a.more) m[k] = a.more[k]; for (const k in f.x) m[k] = (m[k] || 0) + f.x[k]; p.more = m; } else p.more = on ? a.more : null;
    if (!this.ready) { const h = p.hold; p.place(r.x, r.z, r.yaw, h); }
    if (this.looking) { this.gaze.x = this.target[0]; this.gaze.y = this.target[1]; this.gaze.z = this.target[2]; p.look = this.gaze; } else p.look = null;
    p.step(dt, r.x + f.h[0], r.z + f.h[2], r.yaw, this.ready ? this.lands : null); if (this.y) for (let i = 1; i < NB * 3; i += 3) this.pos[i] += this.y;
    if (this.was) this.joins(dt);
  }
  // From the pose in which it was to the one it takes by itself: every bone turns, and stays as far from the next one as it is.
  joins(dt) {
    const w = this.was, { pos, quat } = this; w.t += dt; const k = smooth(clamp(w.t / UPS)); if (k >= 1) { this.was = null; return; }
    for (let i = 0; i < 3; i++) pos[i] = w.pos[i] + (pos[i] - w.pos[i]) * k; for (let i = 0; i < NB; i++) { qnlerp(quat, i * 4, w.quat, i * 4, quat, i * 4, k); qnorm(quat, i * 4); } this.strung();
  }
  // Where its bones are when one knows where its hips are and how each of them is turned.
  strung() { const { pos, quat } = this, off = this.skel.pos; for (const i of ORDER) { const u = UP[i], a = i * 3, b = u * 3; qrot(V, 0, quat, u * 4, off[a], off[a + 1], off[a + 2]); pos[a] = pos[b] + V[0]; pos[a + 1] = pos[b + 1] + V[1]; pos[a + 2] = pos[b + 2] + V[2]; } }
  // In somebody else's hands (src/net/strings.js): what is not said over there follows what is.
  pulled() {
    const o = this.strings.now, q = this.quat, r = this.root; r.x = this.x; r.y = this.y; r.z = this.z; r.yaw = this.yaw; if (o.t < 0) return; this.pos.set(o.hips); q.set(o.quat); const as = (i, j) => { for (let k = 0; k < 4; k++) q[i * 4 + k] = q[j * 4 + k]; };
    qnlerp(q, B.nape * 4, q, B.neck * 4, q, B.head * 4, 0.5); qnorm(q, B.nape * 4); as(B.jaw, B.head); as(B.ear_l, B.head); as(B.ear_r, B.head); as(B.paw_l, B.wrist_l); as(B.paw_r, B.wrist_r); for (let i = 0; i < 4; i++) as(B.tail0 + i, B.pelvis); this.strung();
  }
  untie() {
    if (!this.strings) return false; const held = this.strings.now.t >= 0; this.strings = null; this.anim.pose(null); if (!held || !this.ready || this.dead) return false;
    this.keeps(); this.paws.place(this.x, this.z, this.yaw); this.react.calm(); this.slip.x = this.slip.z = 0; this.lastX = this.x; this.lastZ = this.z; this.lastYaw = this.yaw; return this.pos[1] < 0.4 * this.paws.k.STAND.h;
  }
  keeps() { this.was = { pos: this.pos.slice(0, 3), quat: this.quat.slice(), t: 0 }; }

  volumes() {
    const { pos, quat } = this; for (const c of this.capsules) { const j = c.joint, k = j * 4, x = pos[j * 3], y = pos[j * 3 + 1], z = pos[j * 3 + 2]; qrot(V, 0, quat, k, c.la[0], c.la[1], c.la[2]); qrot(V, 3, quat, k, c.lb[0], c.lb[1], c.lb[2]); move(c, V[0] + x, V[1] + y, V[2] + z, V[3] + x, V[4] + y, V[5] + z); }
    // its mouth, its tusks: what a man has at the end of his arm
    const f = this.fists.R, [a, b, r] = this.asset.data.bite, T = this.paws.k.T.head, h = B.head, x = pos[h * 3], y = pos[h * 3 + 1], z = pos[h * 3 + 2]; f.on = !(this.missing & (1 << SEG.head)); f.r = r;
    qrot(V, 0, quat, h * 4, a[0] - T[0], a[1] - T[1], a[2] - T[2]); qrot(V, 3, quat, h * 4, b[0] - T[0], b[1] - T[1], b[2] - T[2]); move(f, V[0] + x, V[1] + y, V[2] + z, V[3] + x, V[4] + y, V[5] + z);
  }
  step(side, speed) { const f = this.trod; bus.emit('foot', { who: this.owner || this, x: f?.x ?? this.x, z: f?.z ?? this.z, side: side ? 'R' : 'L', speed, yaw: this.root.yaw, paw: true }); }

  // ---- brought down
  limp(missing = this.missing) {
    if (!this.pos[1]) { const m = this.missing; this.missing = missing = 0; this.update(this.dt); this.missing = missing = m; } const a = this.asset;
    return phys.addRagdoll({ rest: a.rest, pos: this.pos, quat: this.quat, prevPos: this.prevPos, prevQuat: this.prevQuat, dt: this.dt, missing, mass: a.kg, ref: this.owner || this, capsules: a.capsules, mat: 'flesh' }, Carcass);
  }
  falling(dt) { const P = this.pos, h = this.paws.k.STAND.h; this.fallT += dt; const settled = P[1] < this.y + 0.62 * h && this.prevPos[1] - P[1] < 0.8 * dt; if (this.fallT > 0.78 && (settled || this.fallT > 1.3)) this.gather(dt); }
  // It gets up from where it lies: first on its belly, then on its feet.
  gather() {
    const P = this.pos, o = this.owner, c = B.chest * 3, dx = P[c] - P[0], dz = P[c + 2] - P[2], yaw = Math.hypot(dx, dz) > 0.08 ? Math.atan2(dx, dz) : this.yaw, back = this.paws.k.T.pelvis[2], x = P[0] - Math.sin(yaw) * back, z = P[2] - Math.cos(yaw) * back;
    this.tumble.remove(); this.tumble = null; this.keeps(); this.react.calm(); this.anim.stop(); o?.onRise?.(x, z, yaw); this.slip.x = x - (o?.x ?? x); this.slip.z = z - (o?.z ?? z); this.slip.yaw = 0;
    this.x = this.lastX = o?.x ?? x; this.z = this.lastZ = o?.z ?? z; this.yaw = this.lastYaw = wrapPi(yaw); this.vx = this.vz = this.ax = this.az = this.spin = 0; this.paws.place(this.x + this.slip.x, this.z + this.slip.z, this.yaw, 'lie'); this.paws.holds('stand', 0.85);
  }
  die(dir = null, power = 1, point = null, result = null) {
    if (this.dead) { if (this.rag && point) this.rag.impulse(point.x, point.y, point.z, dir.x, dir.y || 0, dir.z, power); return; }
    this.dead = true; this.looking = false; if (result?.void) { this.erased = true; return; } this.collapse(dir, power, point);
  }
}

function move(s, ax, ay, az, bx, by, bz) { s.px = s.ax; s.py = s.ay; s.pz = s.az; s.qx = s.bx; s.qy = s.by; s.qz = s.bz; s.ax = ax; s.ay = ay; s.az = az; s.bx = bx; s.by = by; s.bz = bz; }
