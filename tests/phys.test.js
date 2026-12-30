import test from 'node:test';
import assert from 'node:assert/strict';
import { Emitter } from '../src/core/events.js';
import { makeRng } from '../src/core/rng.js';
import { Phys, limbShape, weaponShape } from '../src/physics/phys.js';
import { Cape, Strip } from '../src/physics/cloth.js';

const DT = 1 / 120;
// One of the dead, standing, in metres: names, parents, world positions and rotations of the 24 joints.
const NAMES = 'Hips Spine02 Spine01 Spine neck Head head_end headfront LeftShoulder LeftArm LeftForeArm LeftHand RightShoulder RightArm RightForeArm RightHand LeftUpLeg LeftLeg LeftFoot LeftToeBase RightUpLeg RightLeg RightFoot RightToeBase'.split(' ');
const REST = {
  names: NAMES, parents: [-1, 0, 1, 2, 3, 4, 5, 5, 3, 8, 9, 10, 3, 12, 13, 14, 0, 16, 17, 18, 0, 20, 21, 22],
  pos: Float32Array.from([0, 0.9999, -0.0295, 0, 1.1143, -0.0322, 0, 1.2288, -0.0349, 0, 1.3467, -0.0377, 0, 1.4258, -0.0395, 0, 1.4954, -0.0412, 0.0191, 1.5662, -0.0081, 0, 1.4954, 0.1521, 0.036, 1.3955, -0.0387, 0.1802, 1.3955, -0.0701, 0.2665, 1.159, -0.0733, 0.4092, 0.9676, -0.0132, -0.036, 1.3918, -0.0388, -0.1802, 1.3918, -0.0694, -0.274, 1.1553, -0.0776, -0.4129, 0.9676, -0.0129, 0.0864, 0.9026, -0.0295, 0.1239, 0.5134, 0.0607, 0.1276, 0.1343, -0.0617, 0.1433, 0.0336, 0.0226, -0.0913, 0.9033, -0.0295, -0.1314, 0.5171, 0.0607, -0.1351, 0.1343, -0.0617, -0.1472, 0.0337, 0.0226]),
  quat: Float32Array.from([-0.0117, 0, 0, 0.9999, -0.0117, 0, 0, 0.9999, -0.0117, 0, 0, 0.9999, -0.0117, 0, 0, 0.9999, -0.0117, 0, 0, 0.9999, 0.1895, -0.1549, -0.1549, 0.9571, 0.1895, -0.1549, -0.1549, 0.9571, 0, 0.7071, 0.7071, 0, -0.5505, -0.4436, -0.4438, 0.5506, 0.3475, 0.0553, 0.9213, -0.1652, 0.1248, 0.169, 0.9345, -0.2874, 0.3528, 0.086, 0.9291, -0.0709, -0.5494, 0.4449, 0.4451, 0.5496, -0.3356, 0.0488, 0.923, 0.182, -0.1228, 0.1802, 0.9339, 0.2832, -0.3505, 0.0959, 0.9291, 0.0682, 0.991, 0.053, 0.053, 0.1107, 0.9878, 0.0041, 0.0041, -0.1556, 0.9333, 0.0983, 0.0983, 0.3311, 0.0606, 0.7045, 0.7045, -0.0606, 0.9905, -0.0572, -0.0572, 0.111, 0.988, -0.0041, -0.0041, -0.1542, 0.9358, -0.0764, -0.0764, 0.3355, -0.0636, 0.7042, 0.7042, 0.0636]),
};
const J = Object.fromEntries(NAMES.map((n, i) => [n, i]));
const mul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] + a[1] * b[3] + a[2] * b[0] - a[0] * b[2], a[3] * b[2] + a[2] * b[3] + a[0] * b[1] - a[1] * b[0], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const turn = (q, v) => { const t = [2 * (q[1] * v[2] - q[2] * v[1]), 2 * (q[2] * v[0] - q[0] * v[2]), 2 * (q[0] * v[1] - q[1] * v[0])]; return [v[0] + q[3] * t[0] + q[1] * t[2] - q[2] * t[1], v[1] + q[3] * t[1] + q[2] * t[0] - q[0] * t[2], v[2] + q[3] * t[2] + q[0] * t[1] - q[1] * t[0]]; };
const E = (x = 0, y = 0, z = 0) => { const h = Math.PI / 360, s = Math.sin, c = Math.cos; return mul([0, s(y * h), 0, c(y * h)], mul([s(x * h), 0, 0, c(x * h)], [0, 0, s(z * h), c(z * h)])); };
const v3 = (A, i) => [A[i * 3], A[i * 3 + 1], A[i * 3 + 2]], q4 = (A, i) => [A[i * 4], A[i * 4 + 1], A[i * 4 + 2], A[i * 4 + 3]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = (a) => Math.hypot(...a);

// D: rotations of some joints from the rest pose, in the axes of the body (degrees through E).
function pose(D = {}, x = 0, z = 0, yaw = 0) {
  const W = [], pos = new Float32Array(72), quat = new Float32Array(96), Y = E(0, (yaw * 180) / Math.PI);
  NAMES.forEach((n, i) => {
    const P = REST.parents[i], r = D[n] || [0, 0, 0, 1], v = P < 0 ? turn(Y, [0, 0, v3(REST.pos, 0)[2]]) : turn(W[P], sub(v3(REST.pos, i), v3(REST.pos, P)));
    W[i] = mul(P < 0 ? Y : W[P], r); pos.set(P < 0 ? [x + v[0], REST.pos[1], z + v[2]] : [pos[P * 3] + v[0], pos[P * 3 + 1] + v[1], pos[P * 3 + 2] + v[2]], i * 3); quat.set(mul(W[i], q4(REST.quat, i)), i * 4);
  });
  let low = 9; for (const j of [18, 19, 22, 23]) low = Math.min(low, pos[j * 3 + 1]); for (let i = 0; i < 24; i++) pos[i * 3 + 1] += 0.04 - low;
  return { pos, quat };
}
function anyPose(rng) {
  const r = (a) => rng.range(-a, a);
  return { LeftArm: E(r(70), r(30), -20 + r(25)), RightArm: E(r(70), r(30), 20 + r(25)), LeftForeArm: E(-rng.range(0, 60)), RightForeArm: E(-rng.range(0, 60)), LeftUpLeg: E(-15 + r(35)), RightUpLeg: E(-15 + r(35)), LeftLeg: E(rng.range(5, 60)), RightLeg: E(rng.range(5, 60)), Spine02: E(r(12), r(10)), Spine: E(r(12), r(15)), Head: E(r(20), r(30)) };
}
function die(phys, rng, o = {}) {
  const D = o.pose || anyPose(rng), yaw = o.yaw ?? rng.range(-3, 3), x = o.x ?? 0, z = o.z ?? 0, sp = o.speed ?? rng.range(0, 4), a = pose(D, x, z, yaw), b = pose(D, x - Math.sin(yaw) * sp * DT, z - Math.cos(yaw) * sp * DT, yaw);
  const rag = phys.addRagdoll({ rest: REST, pos: a.pos, quat: a.quat, prevPos: b.pos, prevQuat: b.quat, dt: DT, mass: o.mass ?? 70, missing: o.missing ?? 0, mat: o.mat, ref: o.ref });
  if (o.power !== 0) { const e = o.dir ?? rng.range(-Math.PI, Math.PI); rag.impulse(x + rng.range(-0.12, 0.12), o.y ?? rng.range(0.6, 1.5), z + rng.range(-0.1, 0.1), Math.sin(e), 0, Math.cos(e), o.power ?? rng.range(0.4, 2.6)); }
  return rag;
}
const world = () => { const bus = new Emitter(), events = []; for (const n of ['land', 'slide', 'sleep', 'fall']) bus.on(n, (e) => events.push({ n, ...e })); const phys = new Phys(bus); return { phys, events }; };
const run = (phys, t, each) => { for (let i = 0, n = Math.round(t / DT); i < n; i++) { phys.step(DT); each?.(i * DT); } };

// ---- what must be true of a body at every instant
const P = new Float32Array(72), Q = new Float32Array(96), worst = { stretch: 0, knee: 99, elbow: 99, floor: 9 }, gaps = [];
function look(rag, floor = true) {
  rag.read(P, Q); for (let i = 0; i < 72; i++) if (!Number.isFinite(P[i])) assert.fail('a joint is nowhere');
  for (let b = 1; b < 24; b++) { const a = REST.parents[b], l0 = len(sub(v3(REST.pos, a), v3(REST.pos, b))), l = len(sub(v3(P, a), v3(P, b))); worst.stretch = Math.max(worst.stretch, Math.abs(l - l0) / l0); }
  const g = rag.rig; for (let j = 0; j < g.nj; j++) if (g.jOn[j]) gaps.push(len([0, 1, 2].map((e) => g.p[g.jA[j] * 3 + e] + turn(q4(g.q, g.jA[j]), v3(g.ja, j))[e] - g.p[g.jB[j] * 3 + e] - turn(q4(g.q, g.jB[j]), v3(g.jb, j))[e]))); // the two ends of each joint in the solver
  // flexion seen from the thigh (or the upper arm): positive when it bends the human way
  for (const [h, k, f, side] of [[J.LeftUpLeg, J.LeftLeg, J.LeftFoot, [1, 0, 0]], [J.RightUpLeg, J.RightLeg, J.RightFoot, [1, 0, 0]]]) {
    const u = sub(v3(P, k), v3(P, h)), s = sub(v3(P, f), v3(P, k)), r = q4(REST.quat, h), w = mul(q4(Q, h), [-r[0], -r[1], -r[2], r[3]]);
    worst.knee = Math.min(worst.knee, (Math.atan2(dot(cross(u, s), turn(w, side)), dot(u, s)) * 180) / Math.PI);
  }
  for (const [h, e, f, j] of [[J.LeftArm, J.LeftForeArm, J.LeftHand, 4], [J.RightArm, J.RightForeArm, J.RightHand, 7]]) {
    const u = sub(v3(P, e), v3(P, h)), s = sub(v3(P, f), v3(P, e)), r = q4(REST.quat, h), w = mul(q4(Q, h), [-r[0], -r[1], -r[2], r[3]]);
    worst.elbow = Math.min(worst.elbow, (Math.atan2(dot(cross(u, s), turn(w, rag.build.hinge[j])), dot(u, s)) * 180) / Math.PI);
  }
  if (floor && g.age > 0.15) worst.floor = Math.min(worst.floor, lowest(rag)); // some start with their toes in the ground: they have time to come out
}
function lowest(o) { const r = o.rig; let y = 1e9; for (let s = 0; s < r.ns; s++) { const b = r.sB[s]; if (r.on[b]) y = Math.min(y, r.p[b * 3 + 1] + turn(q4(r.q, b), v3(r.so, s))[1] - r.sr[s]); } return y; }

test('ten minutes of random blows: nothing explodes, stretches, bends the wrong way or sinks', () => {
  for (const seed of [11, 21, 22, 24]) soak(seed, 150);
  assert.ok(worst.stretch < 0.02, `bones keep their length within 2 % (${(worst.stretch * 100).toFixed(2)} %)`);
  gaps.sort((a, b) => a - b); const q99 = gaps[Math.floor(gaps.length * 0.99)]; assert.ok(q99 < 0.012 && gaps.at(-1) < 0.1, `joints hold together: 99 % under ${(q99 * 1000).toFixed(1)} mm, worst ${(gaps.at(-1) * 1000).toFixed(0)} mm`);
  assert.ok(worst.knee > -8, `knees never bend backwards (${worst.knee.toFixed(1)} deg)`); assert.ok(worst.elbow > -15, `nor elbows (${worst.elbow.toFixed(1)} deg)`);
  assert.ok(worst.floor > -0.04, `nothing under the floor (${worst.floor.toFixed(3)} m)`);
});
// Three corpses at most, a wall, a low wall, a pillar, steel lying about, and somebody who never stops hitting them.
function soak(seed, time) {
  const { phys } = world(), rng = makeRng(seed); phys.setWorld({ solids: [{ type: 'seg', x1: -3, z1: -1.6, x2: 3, z2: -1.6, r: 0.25, h: 2.4 }, { type: 'seg', x1: -3, z1: 1.8, x2: 1, z2: 1.8, r: 0.2, h: 0.7 }, { type: 'circle', x: 1.6, z: 0.4, r: 0.35, h: 3 }] });
  const dead = [], hold = []; let t = 0, next = 0, blows = 0;
  while (t < time) {
    if (t >= next) { // somebody dies, or something that lies there is struck again
      next = t + rng.range(0.7, 2.4); blows++;
      if (dead.length < 3 || rng.next() < 0.3) { if (dead.length > 2) dead.shift().remove(); dead.push(die(phys, rng, { x: rng.range(-1.2, 1), z: rng.range(-0.9, 1), mass: rng.pick([38, 70, 95, 300]), mat: rng.pick(['flesh', 'bone']) })); }
      else { const d = rng.pick(dead), e = rng.range(0, 6.28); d.impulse(d.x, d.y, d.z, Math.sin(e), rng.range(-0.3, 0.6), Math.cos(e), rng.range(0.3, 4)); }
      if (rng.next() < 0.3) { hold.push(phys.addPiece({ ...weaponShape(rng.pick(['epee', 'dague', 'hache', 'lance'])), pos: [rng.range(-1, 1), 1.2, rng.range(-1, 1)], vel: [rng.range(-3, 3), 2, rng.range(-3, 3)], ang: [rng.range(-9, 9), rng.range(-9, 9), 4] })); if (hold.length > 5) hold.shift().remove(); }
    }
    const dt = rng.next() < 0.02 ? rng.range(0.001, 0.05) : 1 / 60; phys.step(dt); t += dt;
    if (rng.next() < 0.25) for (const d of dead) if (!d.asleep) look(d); for (const p of hold) assert.ok(p.pos.every(Number.isFinite) && p.y > -0.05, 'a weapon went through the floor');
  }
  assert.ok(blows > time / 2);
  for (const d of dead) { assert.ok(!d.gone, 'a body was thrown away because it was broken'); assert.ok(Math.abs(d.x) < 30 && Math.abs(d.z) < 30); }
}

test('every death ends in less than four seconds, lying down', () => {
  let up = 0, longest = 0; const N = 150;
  for (let i = 0; i < N; i++) {
    const { phys, events } = world(), rng = makeRng(500 + i), d = die(phys, rng, { mass: [70, 38, 95][i % 3], mat: i % 3 === 1 ? 'bone' : 'flesh' }); let t = 0; while (!d.asleep && t < 6) { phys.step(DT); t += DT; }
    longest = Math.max(longest, t); if (d.rig.p[7] > 0.55 || d.rig.p[1] > 0.45) up++;
    assert.ok(events.some((e) => e.n === 'land' && e.speed > 1), 'it lands with a sound'); assert.equal(events.filter((e) => e.n === 'sleep').length >= 1, true);
    d.read(P, Q); assert.ok(P[J.head_end * 3 + 1] < 0.6, 'the head is on the ground');
  }
  assert.ok(longest < 4, `the longest one took ${longest.toFixed(2)} s`); assert.ok(up <= 2, `${up} of ${N} did not lie down`);
});

test('nobody is sent flying: a blow that goes on through him, as hard as they come, leaves him where he stood or a step or two away', () => {
  const far = []; for (let i = 0; i < 24; i++) {
    const { phys } = world(), d = die(phys, makeRng(i), { yaw: Math.PI, speed: 0, dir: 0, y: 1.2, power: 2.6, mass: [70, 45, 62][i % 3], missing: i % 2 ? 1 << 4 : 0 }), x = d.x, z = d.z; for (let k = 0; k < 4; k++) d.impulse(x, 1.1 + 0.1 * k, z, 0.3, 0.3, 1, 2.1); run(phys, 3); far.push(Math.hypot(d.x - x, d.z - z));
  }
  far.sort((a, b) => a - b); assert.ok(far[12] < 2.2 && far[23] < 3.2, `${far[12].toFixed(1)} m, ${far[23].toFixed(1)} m at most`); assert.ok(far[12] > 0.3, 'but he does not fall like a sack either');
});

test('the same blow gives the same corpse', () => {
  const once = () => { const { phys } = world(), rng = makeRng(77), out = []; for (let i = 0; i < 4; i++) die(phys, rng, { x: i * 0.4 }); phys.addPiece({ ...weaponShape('epee'), pos: [0.3, 1, 0], vel: [1, 2, 0], ang: [3, 4, 5] }); run(phys, 1.7); for (const r of phys.rigs) out.push(...r.p, ...r.q); return out; };
  assert.deepEqual(once(), once());
});

test('something goes through him and into the wall behind: he hangs from it, he falls asleep there, and comes down when it is taken out', () => {
  const { phys } = world(), rng = makeRng(8);
  for (let k = 0; k < 6; k++) {
    const rag = die(phys, rng, { x: k * 3, speed: 0, power: 0, yaw: rng.range(-3, 3) }), r = rag.rig; rag.read(P, Q); const c = v3(P, J.Spine), to = [c[0] + rng.range(-0.15, 0.15), c[1], c[2] + rng.range(-0.15, 0.15)]; assert.ok(rag.nail(1, c[0], c[1], c[2], to)); const n = r.nail, at = () => { const b = n.b; return [0, 1, 2].map((e) => r.p[b * 3 + e] + turn(q4(r.q, b), n.a)[e]); };
    let off = 0; run(phys, 1); run(phys, 4, () => { off = Math.max(off, len(sub(at(), to))); look(rag); }); assert.ok(off < 0.03, `body ${k}: ${(off * 100).toFixed(1)} cm from where it is held`); rag.read(P, Q); assert.ok(P[J.Hips * 3 + 1] > 0.3, `body ${k} hangs: hips at ${P[J.Hips * 3 + 1].toFixed(2)} m`);
    run(phys, 14); assert.ok(r.asleep, `body ${k} is still moving after ${(19).toFixed(0)} s`); rag.loosen(); assert.ok(!r.asleep && !r.nail); run(phys, 2.5); rag.read(P, Q); assert.ok(P[J.Spine * 3 + 1] < 0.55, `body ${k} comes down: chest at ${P[J.Spine * 3 + 1].toFixed(2)} m`);
  }
  phys.clear?.();
});

test('a corpse asleep costs nothing and wakes up when it is struck', () => {
  const { phys } = world(), rng = makeRng(5), d = die(phys, rng); run(phys, 4); assert.ok(d.asleep); const p = d.rig.p.slice(); run(phys, 1); assert.deepEqual(d.rig.p, p);
  d.impulse(d.x, d.y, d.z, 1, 0.2, 0, 1.5); assert.ok(!d.asleep); run(phys, 3); assert.ok(d.asleep && len(sub(v3(d.rig.p, 2), v3(p, 2))) > 0.05, 'it moved'); assert.ok(d.rig.p[6] - p[6] < 2, 'but it is heavy');
});

test('struck from the front it falls back, struck from behind it falls on its face', () => {
  let front = 0, back = 0; const N = 24, still = { LeftUpLeg: E(-6), LeftLeg: E(8), RightLeg: E(6), LeftArm: E(0, 0, -20), RightArm: E(0, 0, 20) };
  for (let i = 0; i < N; i++) {
    const rng = makeRng(i); let { phys } = world(), d = die(phys, rng, { yaw: 0, speed: 0, pose: still, dir: Math.PI, y: 1.3, power: 1.2 }); run(phys, 3); d.read(P, Q); if (P[J.neck * 3 + 2] < P[J.LeftFoot * 3 + 2] - 0.3) front++;
    ({ phys } = world()); d = die(phys, rng, { yaw: 0, speed: 0, pose: still, dir: 0, y: 1.3, power: 1.2 }); run(phys, 3); d.read(P, Q); if (P[J.neck * 3 + 2] > P[J.LeftFoot * 3 + 2] + 0.3) back++;
  }
  assert.ok(front >= N - 2, `front ${front}/${N}`); assert.ok(back >= N - 2, `back ${back}/${N}`);
});

test('missing parts: one leg, no head, half a body, a lone arm, and a cut that comes later', () => {
  let side = 0; const still = { LeftArm: E(0, 0, -20), RightArm: E(0, 0, 20) };
  for (let i = 0; i < 12; i++) { const { phys } = world(), d = die(phys, makeRng(i), { yaw: 0, speed: 0, pose: still, power: 0, missing: (1 << 7) | (1 << 8) }); run(phys, 3); d.read(P, Q); look(d); if (P[J.neck * 3] > 0.25) side++; }
  assert.ok(side >= 11, `without its left leg it falls to the left (${side}/12)`);
  let far = 0; for (let i = 0; i < 12; i++) { const { phys } = world(), d = phys.addRagdoll({ rest: REST, ...pose(still), dt: DT, missing: 1 << 2, tone: 0.1 }); let down = 0; run(phys, 3, (t) => { if (!down && d.rig.p[1] < 0.5) down = t; }); look(d); assert.ok(down && down < 0.6, 'the strings are cut'); far = Math.max(far, Math.hypot(d.rig.p[0], d.rig.p[2])); }
  assert.ok(far < 0.7, `without a head it drops where it stands (${far.toFixed(2)} m)`);
  const legs = 1 | (1 << 7) | (1 << 8) | (1 << 9) | (1 << 10);
  for (const missing of [legs, 0xfff & ~legs, 0xfff & ~((1 << 3) | (1 << 4)), 0xfff & ~(1 << 2), 0x7f8 | 4]) { const { phys } = world(), d = die(phys, makeRng(3), { missing, power: 1 }); run(phys, 4); d.read(P, Q); assert.ok(P.every(Number.isFinite) && d.asleep && lowest(d) > -0.03 && d.y < 0.4, `segments ${missing.toString(2)}`); }
  const { phys } = world(), d = die(phys, makeRng(9), { power: 1 }); let cut = 0;
  for (const more of [(1 << 5) | (1 << 6), 1 << 2, (1 << 9) | (1 << 10)]) { // an arm, then the head, then a leg
    run(phys, 0.25); d.read(P, Q); const p = P.slice(), q = Q.slice(); d.setMissing((cut |= more)); d.read(P, Q); assert.ok(p.every((x, i) => Math.abs(x - P[i]) < 1e-4) && q.every((x, i) => Math.abs(x - Q[i]) < 1e-4), 'nothing jumps when a part leaves');
  }
  run(phys, 3); look(d); assert.ok(d.asleep);
});

test('what is cut off leaves at the speed of the blade, it is not spat out by the body it overlaps', () => {
  for (let seed = 0; seed < 12; seed++) {
    const { phys } = world(), rng = makeRng(seed + 40), e = rng.range(0, 6.28), v = [Math.sin(e) * 1.6, 0.9, Math.cos(e) * 1.6], D = anyPose(rng), a = pose(D), j = J.Head;
    const head = phys.addPiece({ ...limbShape([{ a: [0, 0, 0], b: [0, 0.09, 0], r: 0.09 }], { mass: 5, what: 'head' }), pos: v3(a.pos, j), quat: q4(a.quat, j), vel: v }), arm = phys.addPiece({ ...limbShape([{ a: [0, 0, 0], b: [0, 0.25, 0], r: 0.05 }], { mass: 4 }), pos: v3(a.pos, J.LeftArm), quat: q4(a.quat, J.LeftArm), vel: [0.5, 0.2, 0] });
    die(phys, rng, { pose: D, yaw: 0, speed: 0, missing: (1 << 2) | (1 << 3) | (1 << 4), power: 0.5 }); const y0 = [head.y, arm.y]; let top = 0, fast = 0;
    run(phys, 0.5, () => { top = Math.max(top, head.y - y0[0], arm.y - y0[1]); fast = Math.max(fast, Math.hypot(head.rig.v[0], head.rig.v[2])); });
    assert.ok(top < 0.12, `it rises ${top.toFixed(2)} m`); assert.ok(fast < 4, `it leaves at ${fast.toFixed(1)} m/s`); run(phys, 4); assert.ok(head.asleep && arm.asleep && Math.hypot(head.x, head.z) < 5, 'a head stops near the body');
  }
  const { phys } = world(), lump = phys.addPiece({ ...limbShape([]), pos: [0, 1, 0] }); run(phys, 2); assert.ok(lump.asleep && lump.y > 0, 'a part without a known shape is still a thing');
});

test('a cut leg does not stay there like a boot on a shelf: it falls over, and its fall is heard', () => {
  const caps = [{ a: [0, 0, 0], b: [0, -0.42, 0.02], r: 0.085 }, { a: [0, -0.42, 0.02], b: [0, -0.82, 0], r: 0.055 }, { a: [0, -0.87, -0.04], b: [0, -0.88, 0.14], r: 0.045 }];
  for (let k = 0; k < 24; k++) {
    const { phys, events } = world(), a = (k / 24) * 6.28, lean = k % 4; // up to three degrees from the vertical, no speed at all
    const p = phys.addPiece({ ...limbShape(caps, { mass: 12 }), pos: [0, 0.925, 0], quat: E(Math.cos(a) * lean, 0, Math.sin(a) * lean), vel: [0, 0, 0] });
    run(phys, 3.5); assert.ok(p.asleep && p.y < 0.2, `leg ${k} lies down (${p.y.toFixed(2)} m)`);
    assert.ok(events.some((e) => e.n === 'land' && e.speed > 1.5), `leg ${k} is heard when its thigh meets the ground`);
  }
});
test('on its face with bent knees, a body lets its feet drop', () => {
  for (let k = 0; k < 24; k++) {
    const { phys } = world(), a = 70 + (k % 8) * 9, b = 70 + ((k * 5) % 8) * 9, s = pose({ Hips: E(84, 0, (k % 3) * 8 - 8), LeftLeg: E(a), RightLeg: E(b), LeftUpLeg: E(4, 0, 6), RightUpLeg: E(4, 0, -6) }, 0, 0, k); let low = 9;
    for (let i = 0; i < 24; i++) low = Math.min(low, s.pos[i * 3 + 1]); for (let i = 0; i < 24; i++) s.pos[i * 3 + 1] += 0.2 - low;
    const rag = phys.addRagdoll({ rest: REST, ...s, prevPos: s.pos, prevQuat: s.quat, dt: DT }); run(phys, 3.5); rag.read(P, Q);
    for (const f of [J.LeftFoot, J.RightFoot]) assert.ok(P[f * 3 + 1] < 0.3, `corpse ${k}: ankle at ${P[f * 3 + 1].toFixed(2)} m with knees bent ${a} and ${b} degrees`);
    assert.ok(rag.asleep, `corpse ${k} sleeps`);
  }
});
test('the fall of a body is heard once, when its trunk hits the ground, not when its knees do', () => {
  const rng = makeRng(31); let mute = 0; const n = 80;
  for (let k = 0; k < n; k++) {
    const { phys, events } = world(); die(phys, rng); run(phys, 3); const l = events.filter((e) => e.n === 'land'), i = l.findIndex((e) => e.what === 'body');
    if (i < 0) mute++; else { assert.equal(i, 0, `death ${k}: a limb is announced before the trunk`); assert.ok(l[i].speed > 0.9); }
  }
  assert.ok(mute <= 4, `${mute} of ${n} fall without a sound`);
});
test('the edge: what goes over it falls for ever, what lies near it stays', () => {
  const floorAt = (x, z) => (z > -0.7 ? 0 : -Infinity), still = { LeftUpLeg: E(-10), LeftLeg: E(10) }; let gone = 0;
  for (let i = 0; i < 8; i++) { const { phys, events } = world(); phys.setWorld({ solids: [], floorAt }); const d = die(phys, makeRng(i), { yaw: 0, speed: 0, pose: still, dir: Math.PI, y: 1.3, power: 2.6 }); run(phys, 5); if (d.gone) { gone++; assert.equal(events.filter((e) => e.n === 'fall').length, 1); assert.equal(phys.rigs.length, 0); } }
  assert.ok(gone >= 7, `${gone}/8 went over`);
  for (let i = 0; i < 8; i++) { const { phys, events } = world(); phys.setWorld({ solids: [], floorAt }); const d = die(phys, makeRng(i), { z: 1.2, yaw: 0, speed: 0, pose: still, dir: Math.PI, y: 1.3, power: 0.8 }); run(phys, 4); assert.ok(!d.gone && d.asleep && !events.some((e) => e.n === 'fall')); }
  const { phys } = world(); phys.setWorld({ solids: [], floorAt }); const p = phys.addPiece({ ...weaponShape('epee'), pos: [0, 1, -1.5] }); run(phys, 3); assert.ok(p.gone, 'a sword too');
});

test('walls stop the dead', () => {
  const still = { LeftUpLeg: E(-10), LeftLeg: E(10) };
  for (let i = 0; i < 10; i++) {
    const { phys } = world(); phys.setWorld({ solids: [{ type: 'seg', x1: -3, z1: -0.9, x2: 3, z2: -0.9, r: 0.25, h: 2.4 }] }); const d = die(phys, makeRng(i), { yaw: 0, speed: 0, pose: still, dir: Math.PI, y: 1.3, power: 2.4 });
    run(phys, 4); d.read(P, Q); for (let j = 0; j < 24; j++) if (j !== J.head_end) assert.ok(P[j * 3 + 2] > -0.72, `${NAMES[j]} is in the wall`); assert.ok(d.asleep);
  }
});

test('steel clatters and lies flat, a head rolls and stops', () => {
  for (const id of ['epee', 'dague', 'or', 'epee_rouillee']) for (let i = 0; i < 5; i++) {
    const { phys, events } = world(), rng = makeRng(i), s = phys.addPiece({ ...weaponShape(id), pos: [0, 1.1, 0], quat: [0.1, 0.05, 0.6, 0.78], vel: [rng.range(-1, 1), 1, rng.range(-1, 1)], ang: [rng.range(-6, 6), rng.range(-6, 6), rng.range(-6, 6)] }); run(phys, 3);
    const n = events.filter((e) => e.n === 'land').length; assert.ok(n >= 2 && n <= 9, `${id} touched the ground ${n} times`); assert.ok(s.asleep); assert.ok(Math.abs(turn([...s.quat], [0, 1, 0])[1]) < 0.12, 'the blade lies flat'); assert.ok(events[0].mat === 'metal' && events[0].what === 'weapon');
  }
  const { phys } = world(), head = phys.addPiece({ ...limbShape([{ a: [0, 0.03, 0], b: [0, 0.13, 0.01], r: 0.1 }], { mass: 5, what: 'head' }), pos: [0, 1.5, 0], vel: [1.6, 1.5, 0], ang: [0, 0, -4] }); run(phys, 3);
  assert.ok(head.asleep && head.x > 0.5 && head.x < 4, `the head rolled ${head.x.toFixed(2)} m`);
  for (let i = 0; i < 90; i++) phys.addPiece({ ...weaponShape('dague'), pos: [i, 1, 0] }); assert.equal(phys.pieces.length, 60, 'the oldest pieces leave'); assert.ok(head.gone);
});

test('feet: a head rolls away, a corpse hardly moves', () => {
  const { phys } = world(), rng = makeRng(4), head = phys.addPiece({ ...limbShape([{ a: [0, 0.03, 0], b: [0, 0.13, 0.01], r: 0.1 }], { mass: 5, what: 'head' }), pos: [0, 0.12, 0] }), d = die(phys, rng, { x: 0, z: 3, power: 1 }); run(phys, 4);
  const h = [head.x, head.z], c = v3(d.rig.p, 0); let x = h[0] - 0.8; for (let i = 0; i < 80; i++) { phys.kick(x, h[1] + 0.03, 0.3, 4.5, 0); phys.step(DT); x += 4.5 * DT; } run(phys, 3);
  assert.ok(head.x - h[0] > 0.6, `the head went ${(head.x - h[0]).toFixed(2)} m`); assert.ok(head.asleep);
  let z = c[2] - 1; for (let i = 0; i < 70; i++) { phys.kick(c[0], z, 0.3, 0, 4.5); phys.step(DT); z += 4.5 * DT; } run(phys, 3); const m = Math.hypot(d.rig.p[0] - c[0], d.rig.p[2] - c[2]); assert.ok(m < 0.3, `the corpse moved ${m.toFixed(2)} m`);
});

test('any rhythm: slow motion and long frames give a sane fall', () => {
  for (const dt of [1 / 1200, 1 / 60, 1 / 25, 0.2]) { const { phys } = world(), d = die(phys, makeRng(21), { power: 1.5 }); let t = 0; while (t < 4 && !d.asleep) { phys.step(dt); t += Math.min(dt, 1 / 30); } assert.ok(d.asleep, `dt ${dt}`); look(d); }
  const { phys } = world(); die(phys, makeRng(1)); phys.step(0); phys.step(-1); phys.step(NaN);
});

test('a cape hangs, trails, comes back and never leaves the back', () => {
  const c = new Cape({ joints: REST, length: 1.04 }); c.lazy = true; const hem = (9 * 7 + 3) * 3, top = 3 * 3, angle = () => (Math.atan2(c.x[top + 2] - c.x[hem + 2], c.x[top + 1] - c.x[hem + 1]) * 180) / Math.PI;
  let z = 0, v = 0, trail = 0, n = 0; const go = (t, want, D = {}, yaw = 0, each) => { for (let i = 0; i < t / DT; i++) { v += (want - v) * 0.12; z += v * DT; const p = pose(D, 0, z, yaw); c.step(DT, p.pos, p.quat, null, null); each?.(p); } };
  go(1, 0); assert.ok(Math.abs(angle()) < 14, `it hangs (${angle().toFixed(0)} deg)`); assert.ok(c.x[hem + 1] > 0.2 && c.x[hem + 1] < 0.7);
  go(1.5, 4.6, {}, 0, () => { trail += angle(); n++; }); trail /= n; assert.ok(trail > 18 && trail < 62, `it trails, it does not fly (${trail.toFixed(0)} deg)`);
  go(1, 0); assert.ok(Math.abs(angle()) < 14, 'and it comes back');
  go(0.8, 0, {}, Math.PI, (p) => { for (let i = 0; i < c.x.length; i++) assert.ok(Number.isFinite(c.x[i])); }); const p = pose({}, 0, z, Math.PI); let front = 0; for (let i = 7; i < 70; i++) if (c.x[i * 3 + 2] < p.pos[2] - 0.12) front++; assert.ok(front <= 6, `after half a turn it is behind again (${front} points in front)`);
  z += 40; const q = pose({}, 0, z, 0); c.step(DT, q.pos, q.quat); assert.ok(Math.abs(c.x[hem + 2] - z) < 0.6 && c.x[hem + 1] > 0.2, 'a jump to another place does not tear it');
  for (let i = 0; i < 9; i++) { let l = 0; for (let r = 1; r < 10; r++) l += Math.hypot(...[0, 1, 2].map((e) => c.x[(r * 7 + 3) * 3 + e] - c.x[((r - 1) * 7 + 3) * 3 + e])); assert.ok(l < 1.1, `wool does not stretch (${l.toFixed(2)} m)`); }
  c.refresh(); assert.ok(c.geometry.attributes.position.array.every(Number.isFinite) && c.geometry.attributes.normal.array.every(Number.isFinite)); c.dispose();
  const s = new Strip({ joints: REST, joint: 'Head', at: [0, 0.15, -0.09], points: 5, length: 0.4 }); for (let i = 0; i < 200; i++) { const b = pose({}, 0, i * 0.03, i * 0.02); s.step(DT, b.pos, b.quat); } assert.ok(s.x.every(Number.isFinite)); s.dispose();
});

test('twelve fresh corpses and twenty-four pieces stay cheap', () => {
  const { phys } = world(), rng = makeRng(3); let sum = 0, n = 0;
  for (let rep = 0; rep < 5; rep++) {
    phys.setWorld({}); for (let i = 0; i < 12; i++) die(phys, rng, { x: rng.range(-3, 3), z: rng.range(-3, 3) }); for (let i = 0; i < 24; i++) phys.addPiece({ ...weaponShape('epee'), pos: [rng.range(-3, 3), 1, rng.range(-3, 3)], ang: [3, 4, 5] });
    for (let i = 0; i < 100; i++) { const t = performance.now(); phys.step(DT); if (rep > 1) { sum += performance.now() - t; n++; } }
  }
  console.log(`   ${(sum / n).toFixed(2)} ms per step (aim: 1.2 on a quiet machine)`); assert.ok(sum / n < 6);
});
