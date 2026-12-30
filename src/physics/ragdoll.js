// A corpse: sixteen rigid bodies with human joints, born from the animated pose and its speed.
// The muscles hold for an instant, then give way one after the other, the knees first.
// The sixteen are the same for whatever has a trunk, a head and four limbs, always in this order; what they are on a man is written here, on an animal in carcass.js.
import { Rig, gap, capsules } from './rig.js';

// carrying joint, segment (its bit in `missing`), share of the mass
const PARTS = [
  ['Hips', 0, 0.145], ['Spine02', 1, 0.125], ['Spine', 1, 0.2], ['Head', 2, 0.078],
  ['LeftArm', 3, 0.029], ['LeftForeArm', 4, 0.02], ['LeftHand', 4, 0.011], ['RightArm', 5, 0.029], ['RightForeArm', 6, 0.02], ['RightHand', 6, 0.011],
  ['LeftUpLeg', 7, 0.107], ['LeftLeg', 8, 0.05], ['LeftFoot', 8, 0.019], ['RightUpLeg', 9, 0.107], ['RightLeg', 10, 0.05], ['RightFoot', 10, 0.019],
];
export const PEL = 0, BEL = 1, CHE = 2, HEA = 3, AL = 4, FL = 5, HL = 6, AR = 7, FR = 8, HR = 9, TL = 10, SL = 11, OL = 12, TR = 13, SR = 14, OR = 15;
export const NB = 16;
const OWNER = { Hips: PEL, Spine02: BEL, Spine01: BEL, Spine: CHE, neck: CHE, Head: HEA, head_end: HEA, headfront: HEA, LeftShoulder: CHE, LeftArm: AL, LeftForeArm: FL, LeftHand: HL, RightShoulder: CHE, RightArm: AR, RightForeArm: FR, RightHand: HR, LeftUpLeg: TL, LeftLeg: SL, LeftFoot: OL, LeftToeBase: OL, RightUpLeg: TR, RightLeg: SR, RightFoot: OR, RightToeBase: OR };
const HALF = { Spine01: [BEL, CHE], neck: [CHE, HEA] }; // these joints turn half way between two bodies
const UP_OF = [-1, PEL, BEL, CHE, CHE, AL, FL, CHE, AR, FR, PEL, TL, SL, PEL, TR, SR];
// joint order: trunk, arms, legs. torque (Nm for 70 kg), stiffness, seconds before it is dead, viscous and dry friction
const JOINTS = [
  [PEL, BEL, 260, 900, 0.4, 7, 7], [BEL, CHE, 230, 800, 0.4, 7, 7], [CHE, HEA, 34, 110, 0.46, 0.9, 1.1],
  [CHE, AL, 42, 130, 0.3, 1.0, 1.0], [AL, FL, 24, 70, 0.26, 0.42, 0.45], [FL, HL, 5, 14, 0.2, 0.06, 0.1],
  [CHE, AR, 42, 130, 0.3, 1.0, 1.0], [AR, FR, 24, 70, 0.26, 0.42, 0.45], [FR, HR, 5, 14, 0.2, 0.06, 0.1],
  [PEL, TL, 240, 800, 0.36, 4, 4], [TL, SL, 230, 700, 0.3, 2.2, 2], [SL, OL, 110, 400, 0.2, 0.6, 1],
  [PEL, TR, 240, 800, 0.36, 4, 4], [TR, SR, 230, 700, 0.3, 2.2, 2], [SR, OR, 110, 400, 0.2, 0.6, 1],
];
// what is left in dead flesh: torque, stiffness, and the angle where it rests (degrees round the axis of the joint, from the rest pose)
const REST = [[16, 22], [14, 20], [1.6, 3], [1.4, 1.6], [1, 1.2], [0.4, 0.8], [1.4, 1.6], [1, 1.2], [0.4, 0.8], [17, 17], [11, 9], [3, 5], [17, 17], [11, 9], [3, 5]];
const LIMIT = [2600, 2400, 160, 320, 2600, 30, 320, 2600, 30, 2600, 9000, 220, 2600, 9000, 220]; // Nm per radian beyond what a joint allows. Knees and elbows: bone against bone
const LAX = [4, 4, 6, 0, 14, 0, 0, 14, 0, -12, 8, 0, -12, 8, 0], X = [1, 0, 0];
const J_WAIST = 0, J_RIBS = 1, J_NECK = 2, J_HIP = [9, 12], J_KNEE = [10, 13], J_ANKLE = [11, 14];
const NJ = JOINTS.length;
const PAIRS = [[TL, TR], [SL, SR], [TL, SR], [SL, TR], [OL, SR], [SL, OR], [OL, OR], [FL, BEL], [FL, CHE], [FL, PEL], [HL, BEL], [HL, CHE], [HL, PEL], [FL, TL], [HL, TL], [HL, TR], [FL, TR],
  [FR, BEL], [FR, CHE], [FR, PEL], [HR, BEL], [HR, CHE], [HR, PEL], [FR, TR], [HR, TR], [HR, TL], [FR, TL], [FL, FR], [HL, FR], [HR, FL], [FL, HEA], [FR, HEA], [HL, HEA], [HR, HEA], [AL, BEL], [AR, BEL]];

// The tables of a man, in one piece. half: a joint that turns half way between two bodies has its pivot there too.
const MAN = { parts: PARTS, owner: OWNER, halves: HALF, joints: JOINTS, rest: REST, limit: LIMIT, lax: LAX, pairs: PAIRS, bends: [J_KNEE[0], J_KNEE[1]], built: (rest, fit) => buildOf(rest, fit), pivot: (j, J) => (j === 1 ? mix(J('Spine01'), J('Spine'), 0.5) : j === 2 ? mix(J('neck'), J('Head'), 0.5) : null) };

const rad = Math.PI / 180;
export const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const turn = (q, v) => { const t = cross(q, v), x = 2 * t[0], y = 2 * t[1], z = 2 * t[2]; return [v[0] + q[3] * x + q[1] * z - q[2] * y, v[1] + q[3] * y + q[2] * x - q[0] * z, v[2] + q[3] * z + q[0] * y - q[1] * x]; };
const back = (q, v) => turn([-q[0], -q[1], -q[2], q[3]], v);
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2], a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const conj = (q) => [-q[0], -q[1], -q[2], q[3]];
export const norm4 = (q) => { const l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; return [q[0] / l, q[1] / l, q[2] / l, q[3] / l]; };
export const at3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]];
export const at4 = (A, i) => [A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3]];

// Knees and elbows: a hinge that opens to `away` only, between lo and hi degrees from the line of the bone before it.
export function oneWay(sDir, d0, away, lo, hi, dev) {
  const sin = (d) => Math.sin(d * rad), a = unit(cross(sDir, away)), f = cross(a, sDir), c = dot(unit(d0), a), h = hi - 90;
  return { ax: a, list: [[a, Math.min(c, 0) - sin(dev)], [[-a[0], -a[1], -a[2]], -Math.max(c, 0) - sin(dev)], [f, sin(lo)], [add([sDir[0] * Math.cos(h * rad), sDir[1] * Math.cos(h * rad), sDir[2] * Math.cos(h * rad)], f, Math.sin(h * rad)), 0]] };
}

// Everything that depends only on the skeleton at rest (and on the fitted capsules), once per kind of creature.
const builds = new WeakMap();
function buildOf(rest, fit) {
  const known = builds.get(rest); if (known && known.fit === fit) return known;
  const id = {}; rest.names.forEach((n, i) => (id[n] = i));
  const P = {}, Q = {}; for (const n of rest.names) { P[n] = at3(rest.pos, id[n]); Q[n] = norm4(at4(rest.quat, id[n])); }
  const s = (P.neck[1] - (P.LeftFoot[1] + P.RightFoot[1]) / 2) / 1.29; // 1 for a body of 1.8 m
  const hip = mix(P.LeftUpLeg, P.RightUpLeg, 0.5), fwd = [0, 0, 1], up = [0, 1, 0];
  const com = [], axis = [], I = [], S = [], K = [];
  const body = (b, c, ax, it, ia) => { com[b] = c; axis[b] = unit(ax); I[b] = [it, ia]; };
  const ball = (b, c, r) => S.push([b, c, r]);
  const o = (p, x, y, z) => [p[0] + x * s, p[1] + y * s, p[2] + z * s];
  body(PEL, o(hip, 0, 0.055, -0.012), [1, 0, 0], 0.0125 * s * s, 0.0095 * s * s);
  ball(PEL, o(hip, 0.085, 0.02, -0.035), 0.105 * s); ball(PEL, o(hip, -0.085, 0.02, -0.035), 0.105 * s); ball(PEL, o(hip, 0, 0.07, 0.022), 0.1 * s);
  K[PEL] = [o(hip, 0.08, 0.03, -0.01), o(hip, -0.08, 0.03, -0.01), 0.11 * s];
  const waist = P.Spine02, mid = mix(P.Spine01, P.Spine, 0.5);
  body(BEL, mix(waist, mid, 0.5), up, 0.0105 * s * s, 0.0105 * s * s);
  ball(BEL, mix(waist, mid, 0.5), 0.115 * s); K[BEL] = [mix(waist, mid, 0.15), mix(waist, mid, 0.85), 0.112 * s];
  body(CHE, o(P.Spine, 0, 0.012, -0.012), [1, 0, 0], 0.0175 * s * s, 0.012 * s * s);
  ball(CHE, o(P.Spine, 0.085, 0.03, -0.035), 0.115 * s); ball(CHE, o(P.Spine, -0.085, 0.03, -0.035), 0.115 * s); ball(CHE, o(P.Spine, 0, -0.01, 0.03), 0.11 * s);
  K[CHE] = [o(P.Spine, 0.075, 0.015, -0.01), o(P.Spine, -0.075, 0.015, -0.01), 0.125 * s];
  body(HEA, o(P.Head, 0, 0.1, 0.012), up, 0.0072 * s * s, 0.0055 * s * s);
  ball(HEA, o(P.Head, 0, 0.135, -0.004), 0.096 * s); ball(HEA, o(P.Head, 0, 0.045, 0.055), 0.06 * s); ball(HEA, o(P.Head, 0, 0.12, 0.05), 0.07 * s);
  K[HEA] = [o(P.Head, 0, 0.03, 0.01), o(P.Head, 0, 0.14, 0.005), 0.088 * s];
  const rod = (b, a, e, c, r) => { const d = sub(e, a), L2 = dot(d, d), t = L2 / 12 + (r * r) / 4; body(b, mix(a, e, c), d, t, Math.max((r * r) / 2, 0.4 * t)); };
  for (const L of [1, 0]) {
    const N = L ? 'Left' : 'Right', a = L ? AL : AR, f = L ? FL : FR, h = L ? HL : HR, t = L ? TL : TR, n = L ? SL : SR, k = L ? OL : OR;
    const sh = P[N + 'Arm'], el = P[N + 'ForeArm'], wr = P[N + 'Hand'], fingers = turn(Q[N + 'Hand'], up);
    rod(a, sh, el, 0.46, 0.05 * s); ball(a, mix(sh, el, 0.06), 0.058 * s); ball(a, el, 0.046 * s); K[a] = [mix(sh, el, 0.15), mix(sh, el, 0.95), 0.046 * s];
    rod(f, el, wr, 0.45, 0.04 * s); ball(f, mix(el, wr, 0.95), 0.036 * s); K[f] = [mix(el, wr, 0.05), wr, 0.038 * s];
    rod(h, wr, add(wr, fingers, 0.18 * s), 0.48, 0.03 * s); ball(h, add(wr, fingers, 0.075 * s), 0.034 * s); ball(h, add(wr, fingers, 0.155 * s), 0.02 * s); K[h] = [add(wr, fingers, 0.03 * s), add(wr, fingers, 0.15 * s), 0.028 * s];
    const hj = P[N + 'UpLeg'], kn = P[N + 'Leg'], an = P[N + 'Foot'], toe = P[N + 'ToeBase'];
    rod(t, hj, kn, 0.42, 0.08 * s); ball(t, mix(hj, kn, 0.3), 0.084 * s); ball(t, kn, 0.057 * s); K[t] = [mix(hj, kn, 0.12), mix(hj, kn, 0.95), 0.07 * s];
    rod(n, kn, an, 0.42, 0.05 * s); ball(n, mix(kn, an, 0.24), 0.054 * s); ball(n, mix(kn, an, 0.96), 0.04 * s); K[n] = [mix(kn, an, 0.05), mix(kn, an, 0.95), 0.05 * s];
    const along = unit([toe[0] - an[0], 0, toe[2] - an[2]]), heel = [an[0] - along[0] * 0.055 * s, 0.036 * s, an[2] - along[2] * 0.055 * s], ball1 = [toe[0], 0.032 * s, toe[2]], tip = [toe[0] + along[0] * 0.075 * s, 0.024 * s, toe[2] + along[2] * 0.075 * s];
    rod(k, heel, tip, 0.45, 0.04 * s); com[k][1] = 0.05 * s; ball(k, heel, 0.036 * s); ball(k, ball1, 0.031 * s); ball(k, tip, 0.023 * s); K[k] = [heel, tip, 0.032 * s];
  }
  if (fit) fitted(fit, rest, id, S, K, s);
  const headless = !!fit && !fit.some((c) => OWNER[c.bone] === HEA); // the abomination: only a stump between the shoulders
  if (headless) { for (let i = S.length - 1; i >= 0; i--) if (S[i][0] === HEA) S.splice(i, 1); K[HEA] = [P.Spine, P.neck, 0.02 * s]; }
  // joints
  const planes = [], first = [0], tw = [], dir = [], hinge = [], pivot = [];
  const joint = (b, piv, d0, twist, list, ax) => { pivot.push(piv); dir.push(unit(d0)); tw.push(twist); hinge.push(ax || null); for (const [n, c] of list) planes.push([unit(n), c]); first.push(planes.length); };
  const sin = (d) => Math.sin(d * rad);
  const cone = (f, bk, side) => [[[0, 0, 1], -sin(bk)], [[0, 0, -1], -sin(f)], [[1, 0, 0], -sin(side)], [[-1, 0, 0], -sin(side)]];
  joint(BEL, null, up, [-22, 22], cone(42, 16, 22));
  joint(CHE, null, up, [-24, 24], cone(36, 14, 20));
  if (headless) joint(HEA, null, up, [-3, 3], cone(4, 4, 4)); else joint(HEA, null, up, [-62, 62], cone(52, 42, 38));
  for (const L of [1, 0]) {
    const N = L ? 'Left' : 'Right', x = L ? 1 : -1, sh = P[N + 'Arm'], el = P[N + 'ForeArm'], wr = P[N + 'Hand'], u = unit(sub(el, sh)), f = unit(sub(wr, el)), fi = turn(Q[N + 'Hand'], up);
    joint(0, null, u, [-60, 60], [[[x, 0, 0], -0.3], [[0, 0, 1], -0.72], [[x * 0.6, 0, 0.8], -0.38], [[0, -1, 0], -0.9], [[x * 0.8, -0.3, 0.5], -0.55]]);
    const bend = sub(f, [u[0] * dot(f, u), u[1] * dot(f, u), u[2] * dot(f, u)]), e = oneWay(u, f, unit(add([0, 0, 0.3], bend)), 2, 148, 9);
    joint(0, null, f, [-75, 75], e.list, e.ax);
    const side = unit(cross(f, turn(Q[N + 'Hand'], [1, 0, 0]))), flat = unit(cross(side, f)); // the hand folds towards the palm and back, little sideways
    joint(0, null, fi, [-14, 14], [[flat, -sin(64)], [[-flat[0], -flat[1], -flat[2]], -sin(64)], [side, -sin(26)], [[-side[0], -side[1], -side[2]], -sin(26)]]);
  }
  for (const L of [1, 0]) {
    const N = L ? 'Left' : 'Right', x = L ? 1 : -1, hj = P[N + 'UpLeg'], kn = P[N + 'Leg'], an = P[N + 'Foot'], toe = P[N + 'ToeBase'], u = unit(sub(kn, hj)), f = unit(sub(an, kn));
    const down = [0, -1, 0];
    joint(0, null, u, [-38, 38], [[[0, 0, 1], -sin(20)], [[0, -Math.cos(28 * rad), Math.sin(28 * rad)], 0], [[-x, 0, 0], -sin(48)], [[x, 0, 0], -sin(14)]]);
    const e = oneWay(u, f, [0, 0, -1], 1.5, 142, 4);
    joint(0, null, f, [-14, 14], e.list, e.ax);
    const ft = unit(sub(toe, an)), pitch = unit([ft[0], 0, ft[2]]), sidew = unit(cross(f, pitch)), front = unit(cross(sidew, f));
    // the foot: toes down 48, up 22 from where they are at rest
    const a0 = Math.atan2(dot(ft, f), dot(ft, front)), dn = a0 + 48 * rad, uu = a0 - 22 * rad;
    joint(0, null, ft, [-16, 16], [[add([front[0] * Math.sin(dn), front[1] * Math.sin(dn), front[2] * Math.sin(dn)], f, -Math.cos(dn)), 0], [add([-front[0] * Math.sin(uu), -front[1] * Math.sin(uu), -front[2] * Math.sin(uu)], f, Math.cos(uu)), 0], [sidew, -sin(20)], [[-sidew[0], -sidew[1], -sidew[2]], -sin(20)]]);
  }
  // two thighs that already touch in the rest pose have the right to
  const slack = PAIRS.map(([a, b]) => Math.max(0, K[a][2] + K[b][2] - between(K[a], K[b]) + 0.004));
  const flat = Math.max(...S.filter((e) => e[0] === PEL).map((e) => e[2])); // height of the hips when it lies down
  const order = [], seen = new Set(), visit = (i) => { if (seen.has(i)) return; if (rest.parents[i] >= 0) visit(rest.parents[i]); seen.add(i); order.push(i); }; rest.names.forEach((_, i) => visit(i));
  const B = { fit, id, s, flat, slack, order, P, Q, com, axis, I, S, K, planes, first, tw, dir, hinge, names: rest.names.slice(), parents: Array.from(rest.parents) };
  builds.set(rest, B);
  return B;
}

// Distance between the axes of two capsules, by sampling: only used once per creature.
export function between([a, b], [c, d]) {
  let best = 1e9; for (let i = 0; i <= 12; i++) { const p = mix(a, b, i / 12), u = sub(d, c), L = dot(u, u) || 1e-9, t = Math.min(1, Math.max(0, dot(sub(p, c), u) / L)); best = Math.min(best, Math.hypot(...sub(p, mix(c, d, t)))); }
  return best;
}

// Capsules measured on the mesh (chars.json) replace the default thicknesses.
function fitted(fit, rest, id, S, K, s) {
  const by = new Map();
  for (const c of fit) {
    const j = id[c.bone]; if (j === undefined) continue;
    let b = OWNER[c.bone]; if (c.seg === 2 && b !== HEA) continue; // a skull carried in the chest belongs to the chest
    const p = at3(rest.pos, j), q = at4(rest.quat, j), A = add(p, turn(q, c.a)), E = add(p, turn(q, c.b));
    if (!by.has(b)) by.set(b, []); by.get(b).push([A, E, c.r]);
  }
  for (const [b, list] of by) {
    if (b === OL || b === OR) continue; // soles are better guessed than measured
    // a skirt or an apron makes thighs look twice too thick: on the ground the leg would float
    let most = 1e9; if (b >= TL) { most = 0; for (const e of S) if (e[0] === b && e[2] > most) most = e[2]; most *= 1.2 + 1.5 * Math.max(0, s - 1); }
    for (let i = S.length - 1; i >= 0; i--) if (S[i][0] === b) S.splice(i, 1);
    let big = null;
    for (const [A, E, r] of list) {
      const l = Math.hypot(...sub(E, A)), R = Math.min(r * 0.9, most);
      S.push([b, A, R]); if (l > 0.02) S.push([b, E, R]); if (l > 3.5 * R) S.push([b, mix(A, E, 0.5), R]);
      if (!big || l + 2 * r > big[3]) big = [A, E, Math.min(r * 0.88, most), l + 2 * r];
    }
    K[b] = big;
  }
}

const SPHERES_MAT = { flesh: [0.85, 0, 0.5], bone: [0.6, 0.22, 0.12] }; // friction, bounce, rolling resistance

const GOES = [1.1, 0.55, 1.5, 4.5, 2.6], HUGE = 140;            // m/s: how fast a blow of no power and each unit of power may carry a whole body, how fast upwards, how fast down, how fast at most somebody who was running already; kg
export class Ragdoll {
  get kind() { return MAN; }
  constructor(phys, o) {
    const { rest, pos, quat, prevPos, prevQuat, dt = 1 / 120, missing = 0, mass = 70, ref = null, capsules: fit = null, mat = 'flesh', tone = missing & 4 ? 0.12 : 1 } = o; // no head: the strings are cut, it drops
    const { parts: PARTS, owner: OWNER, halves: HALF, joints: JOINTS, rest: REST, limit: LIMIT, pairs: PAIRS, built, pivot } = this.kind, B = (this.build = built(rest, fit)), n = B.names.length;
    this.phys = phys; this.ref = ref; this.mass = mass; this.mat = mat; this.missing = missing; this.what = 'body'; this.gone = false;
    const ns = B.S.length, r = (this.rig = new Rig(NB, NJ, B.planes.length, ns, NB, PAIRS.length));
    r.owner = this;
    // bodies, from the pose
    const qb = [], pb = [];
    const place = (PP, QQ, b, outP, outQ) => { const j = B.id[PARTS[b][0]], q = norm4(mul(norm4(at4(QQ, j)), conj(B.Q[PARTS[b][0]]))), p = add(at3(PP, j), turn(q, sub(B.com[b], B.P[PARTS[b][0]]))); outP[b] = p; outQ[b] = q; };
    const old = prevPos && prevQuat && dt > 0, pp = [], qq = [];
    for (let b = 0; b < NB; b++) {
      const m = PARTS[b][2] * mass;
      place(pos, quat, b, pb, qb);
      r.m[b] = m; r.im[b] = 1 / m; r.it[b] = 1 / (m * B.I[b][0]); r.ia[b] = 1 / (m * B.I[b][1]);
      r.p.set(pb[b], b * 3); r.q.set(qb[b], b * 4); r.ax.set(B.axis[b], b * 3); r.u.set(turn(qb[b], B.axis[b]), b * 3);
      if (old) {
        place(prevPos, prevQuat, b, pp, qq);
        let v = sub(pb[b], pp[b]).map((x) => x / dt), l = Math.hypot(...v); if (l > 9) v = v.map((x) => (x * 9) / l);
        const d = mul(qb[b], conj(qq[b])), g = d[3] < 0 ? -2 / dt : 2 / dt; let w = [d[0] * g, d[1] * g, d[2] * g]; l = Math.hypot(...w); if (l > 16) w = w.map((x) => (x * 16) / l);
        r.v.set(v, b * 3); r.w.set(w, b * 3);
      } else if (o.vel) r.v.set(o.vel, b * 3);
    }
    B.S.forEach(([b, c, R], i) => { r.sB[i] = b; r.so.set(sub(c, B.com[b]), i * 3); r.sr[i] = R; [r.sMu[i], r.sE[i], r.sRoll[i]] = SPHERES_MAT[mat === 'bone' ? 'bone' : 'flesh']; if (b >= TL) r.sMu[i] *= b === OL || b === OR ? 1.15 : 0.7; }); // soles grip, cloth and skin slide
    this.mu = r.sMu.slice(); this.slip = 1; this.give = new Float64Array(PAIRS.length);
    B.K.forEach(([a, b, R], i) => { r.cB[i] = i; r.ca.set(sub(a, B.com[i]), i * 3); r.cb.set(sub(b, B.com[i]), i * 3); r.cr[i] = R; });
    PAIRS.forEach(([a, b], i) => { r.xA[i] = a; r.xB[i] = b; });
    // joints
    const J = (name) => at3(pos, B.id[name]), pow = (mass / 70) * B.s;
    r.jP.set(B.first); B.planes.forEach(([v, c], i) => { r.pn.set(v, i * 3); r.pc0[i] = c; });
    this.t0 = new Float64Array(NJ); this.mq0 = new Float64Array(NJ * 4); this.life = new Float64Array(NJ); this.t1 = new Float64Array(NJ); this.k1 = new Float64Array(NJ);
    for (let j = 0; j < NJ; j++) {
      const [a, b, T, k, life, jv, jf] = JOINTS[j], piv = pivot(j, J) || J(PARTS[b][0]);
      r.jA[j] = a; r.jB[j] = b; r.ja.set(back(qb[a], sub(piv, pb[a])), j * 3); r.jb.set(back(qb[b], sub(piv, pb[b])), j * 3); r.jd.set(B.dir[j], j * 3);
      const rel = mul(conj(qb[a]), qb[b]); if (rel[3] < 0) for (let i = 0; i < 4; i++) rel[i] = -rel[i];
      const d = turn(rel, B.dir[j]);
      for (let i = B.first[j]; i < B.first[j + 1]; i++) r.pc[i] = Math.min(r.pc0[i], dot(d, B.planes[i][0]) - 0.004); // a pose out of the limits comes back slowly
      const t = dot(rel, B.dir[j]) / Math.max(rel[3], 1e-6); r.tl0[j] = Math.tan((B.tw[j][0] * rad) / 2); r.th0[j] = Math.tan((B.tw[j][1] * rad) / 2);
      r.tl[j] = Math.min(r.tl0[j], t - 0.004); r.th[j] = Math.max(r.th0[j], t + 0.004);
      this.mq0.set(rel, j * 4); r.mq.set(rel, j * 4); this.t0[j] = T * pow * tone; this.t1[j] = REST[j][0] * pow; this.k1[j] = REST[j][1] * pow; r.mk[j] = k * pow; r.lk[j] = LIMIT[j] * pow; this.life[j] = life; r.jv[j] = jv * pow; r.jf[j] = jf * pow;
    }
    // where it wants to go: its own speed, or the side where a leg is gone. A blow adds to it.
    this.tall = Math.max(0.3, pb[CHE][1]); this.slow = Math.max(1, Math.sqrt(B.s)); this.fold = new Float64Array(NJ * 3); this.tone = tone; this.yaw = Math.atan2(2 * (qb[PEL][0] * qb[PEL][2] + qb[PEL][3] * qb[PEL][1]), 1 - 2 * (qb[PEL][0] ** 2 + qb[PEL][1] ** 2));
    const rnd = (k) => { const x = Math.sin(phys.seq * 12.9898 + k * 78.233 + 1.7) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }; phys.seq++; this.luck = [0, 1, 2, 3, 4, 5].map(rnd);
    const legL = (missing >> 7) & 3, legR = (missing >> 9) & 3, sd = legL && !legR ? 0.9 : legR && !legL ? -0.9 : 0, cy = Math.cos(this.yaw), sy = Math.sin(this.yaw);
    this.legs = !((missing >> 7) & 15); this.lx = r.v[CHE * 3] * 0.3 + cy * sd; this.lz = r.v[CHE * 3 + 2] * 0.3 - sy * sd; this.pull = 4.5;
    if (Math.hypot(this.lx, this.lz) < 0.35 && !((missing >> 2) & 1)) { const a = this.yaw + this.luck[3] * 2; this.lx = Math.sin(a) * 0.7; this.lz = Math.cos(a) * 0.7; } // nobody faints straight down
    this.plan();
    // how the 24 joints hang from the bodies
    this.n = n; this.own = new Int8Array(n); this.lo = new Float64Array(n * 3); this.lq = new Float64Array(n * 4); this.half = [];
    B.names.forEach((name, i) => { this.own[i] = OWNER[name] ?? PEL; if (HALF[name]) this.half.push([i, ...HALF[name]]); });
    this.wp = Float32Array.from(pos); this.wq = Float32Array.from(quat);
    this.hq = new Float64Array(this.half.length * 8);
    this.half.forEach(([i, a, b], k) => { const q = norm4(at4(quat, i)); this.hq.set(mul(conj(qb[a]), q), k * 8); this.hq.set(mul(conj(qb[b]), q), k * 8 + 4); });
    this.off = new Float64Array(n * 3); // from a joint to its child: bones keep their length whatever happens
    for (let i = 0; i < n; i++) { const a = B.parents[i]; if (a >= 0) this.off.set(back(norm4(at4(quat, a)), sub(at3(pos, i), at3(pos, a))), i * 3); }
    this.setMissing(missing, true);
    capsules(r);
    for (let i = 0; i < PAIRS.length; i++) r.xs[i] = Math.max(B.slack[i], -gap(r, r.xA[i], r, r.xB[i]) + 0.002);
    this.prepare(0);
  }

  get asleep() { return this.rig.asleep; }
  get x() { return this.rig.cx; } get y() { return this.rig.cy; } get z() { return this.rig.cz; }
  wake() { this.phys.wake(this.rig); }
  // Something goes through this segment at (x, y, z) and into what is behind it, at `to`. It hangs from there until it is loosened, or until that part of it is cut off.
  nail(seg, x, y, z, to, v = 6) {
    const r = this.rig, PARTS = this.kind.parts; let b = -1, best = 1e9; for (let i = 0; i < NB; i++) { if (PARTS[i][1] !== seg || !r.on[i]) continue; const d = Math.hypot(r.p[i * 3] - x, r.p[i * 3 + 1] - y, r.p[i * 3 + 2] - z); if (d < best) { best = d; b = i; } }
    if (b < 0) return false; r.nail = { b, a: back(at4(r.q, b), sub([x, y, z], at3(r.p, b))), to, v }; this.wake(); return true;
  }
  loosen() { if (this.rig.nail) { this.rig.nail = null; this.wake(); } }
  remove() { this.phys.drop(this); }

  setMissing(mask, birth = false) {
    if (!birth && mask === this.missing) return;
    if (!birth) this.read(this.wp, this.wq);
    this.missing = mask; const r = this.rig, { parts: PARTS, owner: OWNER } = this.kind;
    for (let b = 0; b < NB; b++) r.on[b] = (mask >> PARTS[b][1]) & 1 ? 0 : 1;
    for (let j = 0; j < NJ; j++) r.jOn[j] = r.on[r.jA[j]] && r.on[r.jB[j]] ? 1 : 0;
    // joints of a missing part follow the nearest one that is left
    for (let i = 0; i < this.n; i++) {
      let b = OWNER[this.build.names[i]] ?? PEL;
      if (!r.on[b]) b = this.nearest(b);
      const h = this.half.find((e) => e[0] === i); if (!birth && this.own[i] === b && (!h || (r.on[h[1]] && r.on[h[2]]))) continue;
      this.own[i] = b;
      const q = conj(at4(r.q, b)); this.lo.set(turn(q, sub(at3(this.wp, i), at3(r.p, b))), i * 3); this.lq.set(mul(q, norm4(at4(this.wq, i))), i * 4);
    }
    if (!birth) this.wake();
  }
  nearest(b) {
    const on = this.rig.on; for (let c = UP_OF[b]; c >= 0; c = UP_OF[c]) if (on[c]) return c;
    for (let c = 0; c < NB; c++) if (on[c]) return c; return PEL;
  }

  // How it folds: a dying body bends towards the side it falls on, one knee before the other.
  // Struck from behind it often goes down on its knees first, arched, then falls on its face like a plank. A giant always does.
  plan() {
    let l = Math.hypot(this.lx, this.lz); if (l > 1) { this.lx /= l; this.lz /= l; l = 1; }
    const cy = Math.cos(this.yaw), sy = Math.sin(this.yaw), S = this.lx * cy - this.lz * sy, D = this.lx * sy + this.lz * cy, k = this.luck, f = this.fold, limp = 1 - this.tone;
    const fr = Math.max(0, D), bk = Math.max(0, -D), set = (j, x, y, z) => { f[j * 3] = x * rad; f[j * 3 + 1] = y * rad; f[j * 3 + 2] = z * rad; };
    const K = (this.kneel = this.legs && this.tone > 0.5 && fr > 0.55 && (this.slow > 1.12 || k[2] > -0.1) ? Math.min(1, (fr - 0.55) * 4) : 0), I = 1 - K, B = Math.min(1, (this.slow - 1) * 6);
    set(J_WAIST, (6 + 20 * fr - 12 * bk + 10 * limp) * I + (18 * B - 7) * K, 12 * k[0], -15 * S); set(J_RIBS, (8 + 16 * fr - 14 * bk + 14 * limp) * I + (20 * B - 9) * K, 10 * k[0], -13 * S); set(J_NECK, 8 * bk - 6 * fr - 16 * K, 0, 0);
    for (let i = 0; i < 2; i++) { // left, right
      const side = i ? -1 : 1, here = Math.max(0, S * side), there = Math.max(0, -S * side), odd = 16 * k[1] * side;
      set(J_HIP[i], -(18 + 2 * fr + 6 * bk + 12 * here + 24 * limp + odd * 0.6) * I + (4 - 14 * B - odd * 0.3) * K, 0, 0); f[J_KNEE[i] * 3] = ((48 + 4 * fr - 6 * bk + 26 * here - 18 * there + 24 * limp + odd) * I + (84 - 14 * B + odd * 0.7) * K) * rad;
    }
    for (let j = 0; j < NJ; j++) this.life[j] = JOINTS[j][4] * (j < 2 || j === J_HIP[0] || j === J_HIP[1] ? 1 + (1.1 + 1.3 * B) * K : 1);
  }

  // Before each step: limits come back to normal, muscles fold the body, then die.
  prepare(dt) {
    const r = this.rig, t = r.age / this.slow; // giants take their time
    this.yield(dt); if (t > 2.5) return;
    this.muscles(dt, t); this.falls(dt, t);
  }
  muscles(dt, t) {
    const r = this.rig, { lax: LAX, bends } = this.kind, e = 1 - Math.exp(-dt / 0.1);
    for (let i = 0; i < r.np; i++) r.pc[i] += (r.pc0[i] - r.pc[i]) * e;
    let g = (t - 0.02) / 0.26; g = g < 0 ? 0 : g > 1 ? 1 : g * g * (3 - 2 * g);
    const f = this.fold, m = this.mq0, H = this.build.hinge;
    for (let j = 0; j < NJ; j++) {
      r.tl[j] += (r.tl0[j] - r.tl[j]) * e; r.th[j] += (r.th0[j] - r.th[j]) * e;
      const u = 1 - t / this.life[j], alive = u > 0 ? this.t0[j] * u * u : 0;
      if (alive < this.t1[j]) { // dead flesh: it only refuses to stay folded in two
        r.mt[j] = this.t1[j]; r.mk[j] = this.k1[j]; const h = LAX[j] * 0.5 * rad, s = Math.sin(h), a = H[j] || X; r.mq[j * 4] = a[0] * s; r.mq[j * 4 + 1] = a[1] * s; r.mq[j * 4 + 2] = a[2] * s; r.mq[j * 4 + 3] = Math.cos(h);
        continue;
      }
      r.mt[j] = alive;
      const x = f[j * 3], y = f[j * 3 + 1], z = f[j * 3 + 2], k = j * 4; if (!x && !y && !z) continue;
      let ax = x, ay = y, az = z, an = x; if (bends.includes(j)) { ax = H[j][0]; ay = H[j][1]; az = H[j][2]; } else { an = Math.sqrt(x * x + y * y + z * z); ax /= an; ay /= an; az /= an; }
      const h = an * g * 0.5, s = Math.sin(h), w = Math.cos(h); ax *= s; ay *= s; az *= s;
      const a = m[k], b = m[k + 1], c = m[k + 2], d = m[k + 3];
      r.mq[k] = w * a + ax * d + ay * c - az * b; r.mq[k + 1] = w * b + ay * d + az * a - ax * c; r.mq[k + 2] = w * c + az * d + ax * b - ay * a; r.mq[k + 3] = w * d - ax * a - ay * b - az * c;
    }
  }
  // What it does of its weight on the way down.
  falls(dt, t) {
    // the weight of the chest goes on in that direction until it is low
    const r = this.rig, K = this.kneel, T = 0.5 + 0.3 * K;
    if (t < T && r.on[CHE] && r.p[CHE * 3 + 1] > this.tall * 0.42) {
      const a = this.pull * dt * (1 - t / T), ax = this.lx * a, az = this.lz * a;
      for (let i = 0; i < 4; i++) if (r.on[i]) { const w = TOPPLE[i] + (ONKNEES[i] - TOPPLE[i]) * K; r.v[i * 3] += ax * w; r.v[i * 3 + 2] += az * w; }
    }
    // chest down and hips still up on a knee: nobody stays like that, the knee slips and the body tips over to one side
    let slip = 1;
    if (t > 0.4 && t < 2.4 && r.on[PEL] && r.on[CHE] && !r.nNear && !r.edge) {
      const S = this.build.s, up = r.p[PEL * 3 + 1] - this.build.flat - 0.07 * S;
      if (up > 0 && up < 0.4 * S && r.p[CHE * 3 + 1] < this.tall * 0.4) {
        const q = r.q, roll = 2 * (q[0] * q[1] + q[3] * q[2]) - 0.1 * this.luck[4], g = Math.min(1, (t - 0.4) * 3) * Math.min(1, up / (0.06 * S)), a = (roll > 0 ? -TIP : TIP) * g * dt, x = (1 - 2 * (q[1] * q[1] + q[2] * q[2])) * a, z = 2 * (q[0] * q[2] - q[3] * q[1]) * a; // sideways for the pelvis
        for (let i = 0; i < 4; i++) { const b = i < 2 ? i : i < 3 ? TL : TR, w = i === 1 ? 0.4 : i ? 0.7 : 1; if (r.on[b]) { r.v[b * 3] += x * w; r.v[b * 3 + 2] += z * w; } }
        slip = 1 - 0.8 * g;
      }
    }
    if (slip !== this.slip) { this.slip = slip; for (let i = 0; i < r.ns; i++) if (r.sB[i] >= TL) r.sMu[i] = this.mu[i] * slip; }
    this.crotch(t); if (t > 0.35) this.shins(dt);
  }

  // An arm jammed under the belly would tremble for ever between two walls of flesh: flesh gives way.
  yield(dt) {
    const r = this.rig, free = this.build.slack, give = this.give, e = 1 - Math.exp(-dt / 0.1), most = 0.045 * this.build.s, old = r.age > 0.6;
    for (let i = 0; i < r.nx; i++) {
      const g = give[i] + dt * (old && r.xo[i] < -0.002 ? 0.08 : -0.01); give[i] = g < 0 ? 0 : g > most ? most : g; r.xo[i] = 0;
      r.xs[i] += (free[i] + give[i] - r.xs[i]) * e;
    }
  }

  // On its face with a bent knee, a shin would stay up in the air or come down like in honey: the knee opens and it drops.
  shins(dt) {
    const r = this.rig, { u, p, v, w } = r;
    for (let i = 0; i < 2; i++) {
      const s = (i ? SR : SL) * 3, h = (i ? TR : TL) * 3, f = i ? OR : OL, j = J_KNEE[i], sx = u[s], sy = u[s + 1], sz = u[s + 2];
      if (!r.jOn[j] || sy < 0.42 || p[h + 1] > 0.3 * this.build.s || (r.on[f] && r.air[f] < 0.05)) continue;
      if (r.quiet > 0.2) r.quiet = 0.2;
      let x = sy * u[h + 2] - sz * u[h + 1], y = sz * u[h] - sx * u[h + 2], z = sx * u[h + 1] - sy * u[h]; const c = sx * u[h] + sy * u[h + 1] + sz * u[h + 2], l = Math.sqrt(x * x + y * y + z * z);
      if (c > 0.5 || l < 0.05) continue; x /= l; y /= l; z /= l; // the way it opens
      const have = (w[s] - w[h]) * x + (w[s + 1] - w[h + 1]) * y + (w[s + 2] - w[h + 2]) * z, add = Math.min(90 * dt, 4 - have); if (add <= 0) continue; x *= add; y *= add; z *= add;
      const k = 0.17 * this.build.s, kx = p[s] - sx * k, ky = p[s + 1] - sy * k, kz = p[s + 2] - sz * k; // the knee
      for (let e = 0; e < 2; e++) { const b = e ? f * 3 : s; if (!r.on[b / 3]) continue; const X = p[b] - kx, Y = p[b + 1] - ky, Z = p[b + 2] - kz; w[b] += x; w[b + 1] += y; w[b + 2] += z; v[b] += y * Z - z * Y; v[b + 1] += z * X - x * Z; v[b + 2] += x * Y - y * X; }
    }
  }

  // Hamstrings and groin: a thigh brought up to the belly bends the knee, and nobody does the splits.
  crotch(t) {
    const r = this.rig, q = r.q, u = r.u, a = PEL * 4, x = q[a], y = q[a + 1], z = q[a + 2], w = q[a + 3], F = FLEX;
    if (!r.on[PEL]) return;
    for (let i = 0; i < 2; i++) { // how far each thigh is raised, seen from the pelvis
      const o = (i ? TR : TL) * 3, X = u[o], Y = u[o + 1], Z = u[o + 2];
      F[i] = Math.atan2(X * 2 * (x * z + w * y) + Y * 2 * (y * z - w * x) + Z * (1 - 2 * (x * x + y * y)), -(X * 2 * (x * y - w * z) + Y * (1 - 2 * (x * x + z * z)) + Z * 2 * (y * z + w * x)));
    }
    const both = r.on[TL] && r.on[TR], wide = both ? Math.abs(F[0] - F[1]) : 0; if (t === 0) this.split = Math.max(SPLIT, wide + 0.02);
    this.split += (SPLIT - this.split) * 0.06; const over = Math.max(0, wide - this.split) / 2, fore = F[0] > F[1] ? 0 : 1;
    for (let i = 0; i < 2; i++) {
      const b = i ? TR : TL; if (!r.on[b]) continue; const j = J_HIP[i], k = J_KNEE[i], p = r.jP[j], e = r.jP[k] + 2;
      r.pc0[p] = -0.342; r.pc0[p + 1] = 0; // back 20 degrees, forward 118
      if (over > 0) { if (i === fore) { r.pc0[p + 1] = Math.max(0, Math.cos(F[i] - over - 0.4887)); r.pc[p + 1] = Math.max(r.pc[p + 1], r.pc0[p + 1]); } else { r.pc0[p] = Math.sin(F[i] + over); r.pc[p] = Math.max(r.pc[p], r.pc0[p]); } }
      if (r.jOn[k]) { const s = Math.sin(F[i]); r.pc0[e] = F[i] > 1.57 ? 0.75 : s > 0.75 ? Math.min(0.75, 0.03 + (s - 0.75) * 3) : 0.03; if (t > 0.5) r.pc[e] = r.pc0[e]; }
    }
  }

  // A blow: the struck part leads, the rest follows. power 1: a normal blow, 2: a heavy one, 3 and more: thrown.
  impulse(x, y, z, dx, dy, dz, power = 1) {
    const r = this.rig; let l = Math.hypot(dx, dy, dz); if (!(l > 0) || !(power > 0)) return; dx /= l; dy /= l; dz /= l;
    capsules(r);
    let hit = -1, best = 1e9;
    for (let b = 0; b < NB; b++) {
      if (!r.on[b]) continue; const i = b * 3, ux = r.wb[i] - r.wa[i], uy = r.wb[i + 1] - r.wa[i + 1], uz = r.wb[i + 2] - r.wa[i + 2];
      const L = ux * ux + uy * uy + uz * uz, t = Math.min(1, Math.max(0, ((x - r.wa[i]) * ux + (y - r.wa[i + 1]) * uy + (z - r.wa[i + 2]) * uz) / (L || 1)));
      const d = Math.hypot(x - r.wa[i] - ux * t, y - r.wa[i + 1] - uy * t, z - r.wa[i + 2] - uz * t) - r.cr[b]; if (d < best) { best = d; hit = b; }
    }
    if (hit < 0) return;
    const [gx, , gz] = this.goes(), had = Math.hypot(gx, gz);
    const c = (r.on[CHE] ? CHE : hit) * 3, away = r.v[c] * dx + r.v[c + 1] * dy + r.v[c + 2] * dz; if (away > 0) power *= 4 / (4 + away); // what already goes that way takes less of the blow
    // share by distance along the skeleton
    const far = FAR; far.fill(99); far[hit] = 0;
    for (let n = 0; n < 9; n++) for (let j = 0; j < NJ; j++) if (r.jOn[j]) { const a = r.jA[j], b = r.jB[j]; if (far[a] + 1 < far[b]) far[b] = far[a] + 1; else if (far[b] + 1 < far[a]) far[a] = far[b] + 1; }
    let sum = 0, M = 0, cx = 0, cy = 0, cz = 0;
    for (let b = 0; b < NB; b++) if (r.on[b] && far[b] < 99) { sum += r.m[b] * LEAD[far[b]]; M += r.m[b]; cx += r.p[b * 3] * r.m[b]; cy += r.p[b * 3 + 1] * r.m[b]; cz += r.p[b * 3 + 2] * r.m[b]; }
    const big = Math.pow(70 / M, 0.6), J = 98 * power * Math.pow(M / 70, 0.3), k = Math.min(J / sum, 3.4 + 2.2 * power);
    const over = Math.min(3.5, Math.max(0, power - 1)), all = over * 0.8 * big, up = Math.min(1.6, over * 0.8) * big, tip = over * 1.05 * big; // a heavy one carries the whole body and lifts the feet
    cx /= M; cy /= M; cz /= M;
    const flat = Math.hypot(dx, dz);
    if (r.age < 0.3) for (let j = 0; j < NJ; j++) { const n = Math.min(far[r.jA[j]], far[r.jB[j]]); this.t0[j] *= (n ? (n < 2 ? 0.6 : 1) : 0.3) / (1 + 0.6 * over); } // the struck part goes limp at once
    if (r.age < 0.2 && r.on[CHE]) { const w = Math.min(1, 0.35 + 0.5 * power); this.lx = this.lx * (1 - w) + dx * w; this.lz = this.lz * (1 - w) + dz * w; this.pull = (3.5 + 2 * Math.min(2.5, power)) * this.slow * (flat > 0.3 ? 1 : 0.4); this.plan(); }
    const spinY = Math.max(-4.5, Math.min(4.5, (((z - cz) * dx - (x - cx) * dz) * J * 0.4) / (M * 0.045 * this.build.s * this.build.s)));
    for (let b = 0; b < NB; b++) {
      if (!r.on[b] || far[b] >= 99) continue; const i = b * 3, s = k * LEAD[far[b]];
      const hy = (r.p[i + 1] - cy) * tip, hd = ((r.p[i] - cx) * dx + (r.p[i + 2] - cz) * dz) * tip; // the whole body tips over
      r.v[i] += dx * (s + all + hy) + (r.p[i + 2] - cz) * spinY * 0.6; r.v[i + 1] += dy * s + up - hd; r.v[i + 2] += dz * (s + all + hy) - (r.p[i] - cx) * spinY * 0.6; r.w[i] += dz * tip; r.w[i + 1] += spinY * 0.6; r.w[i + 2] -= dx * tip;
    }
    this.weighs(power, had);
    const i = hit * 3, rx = x - r.p[i], ry = y - r.p[i + 1], rz = z - r.p[i + 2], m = r.m[hit] * k * 0.6 * r.it[hit];
    let wx = (ry * dz - rz * dy) * m, wy = (rz * dx - rx * dz) * m, wz = (rx * dy - ry * dx) * m; l = Math.hypot(wx, wy, wz); if (l > 12) { l = 12 / l; wx *= l; wy *= l; wz *= l; }
    r.w[i] += wx; r.w[i + 1] += wy; r.w[i + 2] += wz;
    this.wake();
  }

  // Nobody flies. Several blows, or one that goes on through him, never carry the whole of him faster than one good blow does; his limbs still whip about as they were struck. Who was already running keeps some of it, and what weighs more than two men all of it. had: how fast he went before.
  goes() { const r = this.rig; let x = 0, y = 0, z = 0, W = 0; for (let b = 0; b < NB; b++) if (r.on[b]) { const m = r.m[b]; W += m; x += r.v[b * 3] * m; y += r.v[b * 3 + 1] * m; z += r.v[b * 3 + 2] * m; } return [x / W, y / W, z / W]; }
  weighs(power, had) {
    const r = this.rig, [x, y, z] = this.goes(), v = Math.hypot(x, z), most = Math.max(GOES[0] + GOES[1] * Math.min(power, 2.6), Math.min(had, GOES[4])), k = this.mass < HUGE && v > most ? most / v - 1 : 0, up = Math.max(-GOES[3], Math.min(GOES[2], y)) - y; if (!k && !up) return;
    for (let b = 0; b < NB; b++) if (r.on[b]) { r.v[b * 3] += x * k; r.v[b * 3 + 1] += up; r.v[b * 3 + 2] += z * k; }
  }

  // World transforms of the 24 joints: the rotations of the bodies, then the bones laid end to end from the hips.
  read(pos, quat) {
    const { p, q, on } = this.rig, { lo, lq, own, n, off } = this, { order, parents } = this.build, H = this.hq;
    for (let i = 0; i < n; i++) {
      const k = own[i] * 4, c = i * 4, qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3], u = lq[c], v = lq[c + 1], s = lq[c + 2], o = lq[c + 3];
      quat[c] = qw * u + qx * o + qy * s - qz * v; quat[c + 1] = qw * v + qy * o + qz * u - qx * s; quat[c + 2] = qw * s + qz * o + qx * v - qy * u; quat[c + 3] = qw * o - qx * u - qy * v - qz * s;
    }
    for (let h = 0; h < this.half.length; h++) {
      const e3 = this.half[h], i = e3[0], a = e3[1], b = e3[2]; if (!on[a] || !on[b]) continue;
      let X = 0, Y = 0, Z = 0, W = 0;
      for (let e = 0; e < 2; e++) {
        const k = (e ? b : a) * 4, c = h * 8 + e * 4, qx = q[k], qy = q[k + 1], qz = q[k + 2], qw = q[k + 3], u = H[c], v = H[c + 1], s = H[c + 2], o = H[c + 3];
        const x = qw * u + qx * o + qy * s - qz * v, y = qw * v + qy * o + qz * u - qx * s, z = qw * s + qz * o + qx * v - qy * u, w = qw * o - qx * u - qy * v - qz * s;
        const g = X * x + Y * y + Z * z + W * w < 0 ? -1 : 1; X += x * g; Y += y * g; Z += z * g; W += w * g;
      }
      const l = 1 / (Math.sqrt(X * X + Y * Y + Z * Z + W * W) || 1), c = i * 4; quat[c] = X * l; quat[c + 1] = Y * l; quat[c + 2] = Z * l; quat[c + 3] = W * l;
    }
    for (let e = 0; e < n; e++) {
      const i = order[e], P = parents[i], root = P < 0, A = root ? p : pos, a = (root ? own[i] : P) * 3, B = root ? q : quat, k = (root ? own[i] : P) * 4, D = root ? lo : off, c = i * 3;
      const x = D[c], y = D[c + 1], z = D[c + 2], qx = B[k], qy = B[k + 1], qz = B[k + 2], qw = B[k + 3], tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      pos[c] = A[a] + x + qw * tx + qy * tz - qz * ty; pos[c + 1] = A[a + 1] + y + qw * ty + qz * tx - qx * tz; pos[c + 2] = A[a + 2] + z + qw * tz + qx * ty - qy * tx;
    }
  }
}
const TOPPLE = [0.25, 0.7, 1, 1], ONKNEES = [0.75, 0.9, 1, 1]; // what the weight of the chest pulls along
const TIP = 5; // m/s2
const LEAD = [1, 0.6, 0.38, 0.26, 0.19, 0.14, 0.1, 0.08, 0.06, 0.05];
const FAR = new Float64Array(NB), FLEX = [0, 0], SPLIT = 1.3; // the widest step of a dead body: 75 degrees
