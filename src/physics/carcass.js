// What is left of an animal: the same sixteen bodies as a man, hung the way four legs are. Its legs give way under it, those on the side where it goes first, and it ends on that side.
// Its bones are those of src/anim/paws.js, none of them turned at rest: every direction here is read straight from where its joints are.
import { AL, AR, BEL, CHE, FL, FR, HEA, HL, HR, NB, OL, OR, PEL, Ragdoll, SL, SR, TL, TR, add, at3, at4, between, cross, dot, mix, norm4, sub, unit } from './ragdoll.js';

const both = (f) => [...f('_l', 0), ...f('_r', 1)];
// carrying joint, segment, share of the mass
const PARTS = [['pelvis', 0, 0.15], ['back', 1, 0.19], ['chest', 1, 0.27], ['neck', 2, 0.13], ...both((s, i) => [['arm' + s, 3 + i * 2, 0.025], ['fore' + s, 4 + i * 2, 0.018], ['wrist' + s, 4 + i * 2, 0.01]]), ...both((s, i) => [['thigh' + s, 7 + i * 2, 0.045], ['shank' + s, 8 + i * 2, 0.02], ['hock' + s, 8 + i * 2, 0.012]])];
const OWNER = { pelvis: PEL, loin: BEL, back: BEL, chest: CHE, neck: HEA, nape: HEA, head: HEA, jaw: HEA, ear_l: HEA, ear_r: HEA, blade_l: CHE, blade_r: CHE, arm_l: AL, fore_l: FL, wrist_l: HL, paw_l: HL, arm_r: AR, fore_r: FR, wrist_r: HR, paw_r: HR, thigh_l: TL, shank_l: SL, hock_l: OL, foot_l: OL, thigh_r: TR, shank_r: SR, hock_r: OR, foot_r: OR, tail0: PEL, tail1: PEL, tail2: PEL, tail3: PEL };
const HALF = { loin: [PEL, BEL], neck: [CHE, HEA] };
// The same columns as for a man (ragdoll.js): torque, stiffness, seconds before it is dead, friction
const FRONT = [[40, 130, 0.3, 1, 1], [30, 90, 0.27, 0.5, 0.5], [8, 24, 0.2, 0.1, 0.15]], HIND = [[80, 260, 0.33, 1.6, 1.6], [70, 220, 0.29, 0.9, 0.9], [30, 90, 0.2, 0.3, 0.4]];
const JOINTS = [
  [PEL, BEL, 260, 900, 0.42, 7, 7], [BEL, CHE, 240, 850, 0.42, 7, 7], [CHE, HEA, 46, 150, 0.4, 1.4, 1.4],
  [CHE, AL, ...FRONT[0]], [AL, FL, ...FRONT[1]], [FL, HL, ...FRONT[2]], [CHE, AR, ...FRONT[0]], [AR, FR, ...FRONT[1]], [FR, HR, ...FRONT[2]],
  [PEL, TL, ...HIND[0]], [TL, SL, ...HIND[1]], [SL, OL, ...HIND[2]], [PEL, TR, ...HIND[0]], [TR, SR, ...HIND[1]], [SR, OR, ...HIND[2]],
];
const DEAD_F = [[4, 5], [2.6, 3], [0.9, 1.5]], DEAD_H = [[8, 9], [5, 6], [2, 3]], REST = [[18, 26], [17, 24], [2.6, 4], ...DEAD_F, ...DEAD_F, ...DEAD_H, ...DEAD_H];
const LIMIT = [2600, 2400, 200, 700, 1800, 120, 700, 1800, 120, 1400, 2600, 260, 1400, 2600, 260], LAX = [3, 3, 8, 6, 12, 22, 6, 12, 22, -8, 10, 12, -8, 10, 12];
const PAIRS = [[TL, TR], [SL, SR], [TL, SR], [SL, TR], [OL, SR], [SL, OR], [OL, OR], [AL, AR], [FL, FR], [HL, FR], [FL, HR], [HL, HR], [FL, CHE], [FR, CHE], [FL, BEL], [FR, BEL], [HL, BEL], [HR, BEL], [FL, HEA], [FR, HEA], [HL, HEA], [HR, HEA],
  [SL, BEL], [SR, BEL], [OL, BEL], [OR, BEL], [HL, SL], [HR, SR], [HL, SR], [HR, SL], [HL, OL], [HR, OR]];
const J_NECK = 2, SHOULDER = [3, 6], ELBOW = [4, 7], WRIST = [5, 8], HIP = [9, 12], KNEE = [10, 13], HOCK = [11, 14];
// How far each bone of a leg goes from where it is at rest, in degrees: backwards, forwards, inwards, outwards, and round itself.
const GOES = { arm: [35, 70, 25, 45, 25], fore: [36, 95, 6, 6, 12], wrist: [100, 25, 14, 14, 12], thigh: [75, 60, 25, 50, 25], shank: [65, 55, 5, 5, 10], hock: [42, 75, 6, 6, 10] };
const BEAST = { parts: PARTS, owner: OWNER, halves: HALF, joints: JOINTS, rest: REST, limit: LIMIT, lax: LAX, pairs: PAIRS, bends: [...ELBOW, ...WRIST, ...KNEE, ...HOCK], built: (rest, fit) => buildOf(rest, fit), pivot: (j, J) => (j === 0 ? mix(J('loin'), J('back'), 0.5) : j === 1 ? J('chest') : j === J_NECK ? mix(J('neck'), J('nape'), 0.5) : null) };

const rad = Math.PI / 180, sin = (d) => Math.sin(d * rad), cos = (d) => Math.cos(d * rad), ROOM = 0.92;

// Everything that depends only on the animal at rest. fit: its capsules, which are what a blade meets too (src/anim/paws.js).
const builds = new WeakMap();
function buildOf(rest, fit) {
  const known = builds.get(rest); if (known && known.fit === fit) return known;
  const id = {}, P = {}, Q = {}; rest.names.forEach((n, i) => { id[n] = i; P[n] = at3(rest.pos, i); Q[n] = norm4(at4(rest.quat, i)); });
  const s = (P.chest[2] - P.pelvis[2]) / 0.75, com = [], axis = [], I = [], S = [], K = [], thick = Array.from({ length: NB }, () => []);
  for (const c of fit) thick[OWNER[rest.names[c.joint]]].push([add(at3(rest.pos, c.joint), c.a), add(at3(rest.pos, c.joint), c.b), c.r]);
  for (let b = 0; b < NB; b++) {
    for (const [A, E, r] of thick[b]) { const l = Math.hypot(...sub(E, A)), R = r * ROOM; S.push([b, A, R], [b, E, R]); if (l > 3.5 * R) S.push([b, mix(A, E, 0.5), R]); }
    const first = thick[b][0], last = thick[b].at(-1), A = first[0], E = last[1], r = Math.min(...thick[b].map((e) => e[2])), d = sub(E, A), t = dot(d, d) / 12 + (first[2] * first[2]) / 4;
    K[b] = [A, E, r * 0.9]; com[b] = mix(A, E, 0.48); axis[b] = unit(d); I[b] = [t, Math.max((first[2] * first[2]) / 2, 0.4 * t)];
  }
  const planes = [], first = [0], tw = [], dir = [], hinge = [];
  const joint = (d, twist, list, ax = null) => { dir.push(unit(d)); tw.push([-twist, twist]); hinge.push(ax); for (const [n, c] of list) planes.push([unit(n), c]); first.push(planes.length); };
  const cone = (down, up, side) => [[[0, 1, 0], -sin(down)], [[0, -1, 0], -sin(up)], [[1, 0, 0], -sin(side)], [[-1, 0, 0], -sin(side)]], ahead = [0, 0, 1];
  joint(ahead, 16, cone(20, 26, 24)); joint(ahead, 16, cone(20, 22, 24)); joint(sub(P.head, P.neck), 40, cone(62, 48, 55));
  // A bone of a leg: between two directions seen from its side, and little out of that plane. way: 1 when it folds forwards.
  const goes = (from, to, what, e, way) => {
    const [bk, fw, inside, out, twist] = GOES[what], d = unit(sub(to, from)), front = unit(cross(d, [1, 0, 0])), side = [e, 0, 0], x = d[0] * e;
    joint(d, twist, [[add([d[0] * sin(bk), d[1] * sin(bk), d[2] * sin(bk)], front, cos(bk)), 0], [add([d[0] * sin(fw), d[1] * sin(fw), d[2] * sin(fw)], front, -cos(fw)), 0], [side, Math.min(x, 0) - sin(inside)], [[-side[0], 0, 0], -Math.max(x, 0) - sin(out)]], way ? [-way, 0, 0] : null);
  };
  for (const [n, e] of [['_l', 1], ['_r', -1]]) { goes(P['arm' + n], P['fore' + n], 'arm', e, 0); goes(P['fore' + n], P['wrist' + n], 'fore', e, 1); goes(P['wrist' + n], P['paw' + n], 'wrist', e, -1); }
  for (const [n, e] of [['_l', 1], ['_r', -1]]) { goes(P['thigh' + n], P['shank' + n], 'thigh', e, 0); goes(P['shank' + n], P['hock' + n], 'shank', e, -1); goes(P['hock' + n], P['foot' + n], 'hock', e, 1); }
  const slack = PAIRS.map(([a, b]) => Math.max(0, K[a][2] + K[b][2] - between(K[a], K[b]) + 0.004)), flat = K[PEL][2];
  const order = [], seen = new Set(), visit = (i) => { if (seen.has(i)) return; if (rest.parents[i] >= 0) visit(rest.parents[i]); seen.add(i); order.push(i); }; rest.names.forEach((_, i) => visit(i));
  const B = { fit, id, s, flat, slack, order, P, Q, com, axis, I, S, K, planes, first, tw, dir, hinge, names: rest.names.slice(), parents: Array.from(rest.parents), tail: ['tail0', 'tail1', 'tail2', 'tail3'].map((n) => id[n]) };
  builds.set(rest, B); return B;
}

const V = [0, 0, 0], HANGS = 0.55, CLEAR = 0.03, ASIDE = 22;

export class Carcass extends Ragdoll {
  get kind() { return BEAST; }

  // Which side it goes to, and how its legs fold: nothing that has four of them falls on its nose.
  plan() {
    const l = Math.hypot(this.lx, this.lz); if (l > 1) { this.lx /= l; this.lz /= l; } const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), k = this.luck, f = this.fold, go = this.tone;
    let S = this.lx * cy - this.lz * sy; if (Math.abs(S) < 0.35) S = (Math.abs(S) > 0.08 ? S : k[0]) > 0 ? 0.35 : -0.35; this.side = S; this.kneel = 0;
    const set = (j, x, y, z) => { f[j * 3] = x * rad; f[j * 3 + 1] = y * rad; f[j * 3 + 2] = z * rad; };
    set(0, 0, 9 * k[1], 0); set(1, 3, 9 * k[2], 0); set(J_NECK, 14, 32 * Math.sign(S) + 10 * k[3], 0);                              // its head goes where it falls: straight down, its nose would hold it up
    for (let i = 0; i < 2; i++) {
      const e = i ? -1 : 1, here = Math.max(0, S * e), there = Math.max(0, -S * e), odd = 9 * k[4] * e;
      set(SHOULDER[i], (10 + 18 * here - 6 * there + odd) * go, 0, 0); set(ELBOW[i], 36 + 34 * here - 14 * there + odd, 0, 0); set(WRIST[i], 22 + 34 * here, 0, 0);
      set(HIP[i], -(14 + 16 * here - 6 * there - odd) * go, 0, 0); set(KNEE[i], 30 + 26 * here - 12 * there - odd, 0, 0); set(HOCK[i], 24 + 18 * here, 0, 0);
    }
    for (let j = 0; j < JOINTS.length; j++) this.life[j] = JOINTS[j][4];
  }

  // Its weight takes it over, round its own length, until it lies on its side.
  falls(dt, t) {
    const r = this.rig, q = r.q; if (t > 2.4) return; const S = Math.sign(this.side), x = Math.cos(this.yaw) * S, z = -Math.sin(this.yaw) * S;
    if (t > 0.2 && t < 1.4 && r.on[HEA] && Math.abs(r.u[HEA * 3 + 1]) > 0.4) { r.v[HEA * 3] += x * ASIDE * dt; r.v[HEA * 3 + 2] += z * ASIDE * dt; }          // its nose is in the ground and holds it up
    for (let b = 0; b < 3; b++) {
      if (!r.on[b]) continue; const i = b * 3, k = b * 4, up = 1 - 2 * (q[k] * q[k] + q[k + 2] * q[k + 2]); if (up < 0.22 && t > 0.15) continue;
      const u = r.u, w = r.w, have = w[i] * u[i] + w[i + 1] * u[i + 1] + w[i + 2] * u[i + 2], want = -S * (t < 0.7 ? 4.2 : 2.6) * Math.min(1, t * 9), most = (t < 0.7 ? 34 : 20) * dt, d = Math.max(-most, Math.min(most, want - have)); if (d * S > 0) continue;
      w[i] += u[i] * d; w[i + 1] += u[i + 1] * d; w[i + 2] += u[i + 2] * d;
      if (t < 0.55) { const a = this.pull * 0.6 * Math.abs(this.side) * dt * (1 - t / 0.55); r.v[i] += x * a; r.v[i + 2] += z * a; }
    }
  }

  // The tail weighs nothing: it hangs, and lies where the ground is.
  read(pos, quat) {
    super.read(pos, quat); const { tail, names, P } = this.build, w = Math.min(1, this.rig.age / 0.35) * HANGS; if (!this.rig.on[PEL] || names.length < 32) return;
    for (let n = 0; n < tail.length; n++) {
      const i = tail[n], a = i * 3, k = i * 4, next = tail[n + 1], o = next === undefined ? sub(P.tail3, P.tail2) : sub(P[names[next]], P[names[i]]), qx = quat[k], qy = quat[k + 1], qz = quat[k + 2], qw = quat[k + 3];
      if (n) { const p = tail[n - 1] * 3; pos[a] = pos[p] + V[0]; pos[a + 1] = pos[p + 1] + V[1]; pos[a + 2] = pos[p + 2] + V[2]; }
      const tx = 2 * (qy * o[2] - qz * o[1]), ty = 2 * (qz * o[0] - qx * o[2]), tz = 2 * (qx * o[1] - qy * o[0]), l = Math.hypot(...o) || 1, d = [(o[0] + qw * tx + qy * tz - qz * ty) / l, (o[1] + qw * ty + qz * tx - qx * tz) / l, (o[2] + qw * tz + qx * ty - qy * tx) / l];
      let e = unit([d[0], d[1] - w * (0.6 + 0.5 * n), d[2]]); const low = (CLEAR - pos[a + 1]) / l; if (e[1] < low) { const h = Math.min(0.98, Math.max(-0.98, low)), m = Math.hypot(e[0], e[2]) || 1, f = Math.sqrt(1 - h * h) / m; e = [e[0] * f, h, e[2] * f]; }
      // the shortest turn from d to e, before what it was
      const c = cross(d, e), W = 1 + dot(d, e), m = 1 / (Math.hypot(c[0], c[1], c[2], W) || 1), X = c[0] * m, Y = c[1] * m, Z = c[2] * m, O = W * m;
      quat[k] = O * qx + X * qw + Y * qz - Z * qy; quat[k + 1] = O * qy + Y * qw + Z * qx - X * qz; quat[k + 2] = O * qz + Z * qw + X * qy - Y * qx; quat[k + 3] = O * qw - X * qx - Y * qy - Z * qz;
      V[0] = e[0] * l; V[1] = e[1] * l; V[2] = e[2] * l;
    }
  }
}
