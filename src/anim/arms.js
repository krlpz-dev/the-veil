import { BufferAttribute } from 'three';
import { J, JOINTS, NJ, PARENT, POSE, fk, makeSkeleton } from './skeleton.js';
import { qarc, qimul, qmul, qnorm, qrot, rigidInv } from './flat.js';
import { reach } from './limb.js';

// The arms of the model the hero, the women and the villagers are all made on stop short of what a man has: from the shoulder to the wrist, 28 % of his height where it should be nearly a third.
// Each bone is this much longer along itself, from the moment the files are read: skeleton, skin, clothes, hit volumes, grips, and the iron over them. The files stay as they were made.
const BONES = { Arm: 1.14, ForeArm: 1.065, Hand: 1 }, MODEL = 'hero';
export const ARMS = JOINTS.map((n) => BONES[n.replace(/^(Left|Right)/, '')] || 1);
// A forearm made longer and no thicker is skin on bones: it has its flesh again, most of it under the elbow, hardly any at the wrist. y: metres from the elbow, len: from there to the wrist, both as the model was made.
const FLESH = 0.4, LEAST = 0.1, isFore = (j) => j === J.LeftForeArm || j === J.RightForeArm;
const flesh = (y, len) => 1 + LEAST + FLESH * Math.exp(-(((y / len - 0.27) / (y / len < 0.27 ? 0.34 : 0.36)) ** 2));
const span = (skel, j) => Math.hypot(...[0, 1, 2].map((c) => skel.bindPos[(j + 1) * 3 + c] - skel.bindPos[j * 3 + c]));
export const lengthens = (id) => id === MODEL;

// Where a point that goes with these bones is now. at: from how the model was made (asset.was).
function mover(was, now) {
  const Y = new Float32Array(NJ * 3); for (let j = 0; j < NJ; j++) qrot(Y, j * 3, was.bindQuat, j * 4, 0, 1, 0); const a = was.bindPos, b = now.bindPos;
  const len = [J.LeftForeArm, J.RightForeArm].reduce((m, j) => ({ ...m, [j]: span(was, j) }), {}), D = [0, 0, 0];
  return (j, x, y, z, w, o) => { const i = j * 3; D[0] = x - a[i]; D[1] = y - a[i + 1]; D[2] = z - a[i + 2]; const l = D[0] * Y[i] + D[1] * Y[i + 1] + D[2] * Y[i + 2], k = (ARMS[j] - 1) * l, t = len[j] ? flesh(l, len[j]) - 1 : 0; for (let c = 0; c < 3; c++) o[c] += w * (b[i + c] - a[i + c] + Y[i + c] * k + (D[c] - Y[i + c] * l) * t); };
}
const longer = (pos) => { const o = Float32Array.from(pos); for (let i = 1; i < NJ; i++) for (let c = 0; c < 3; c++) o[i * 3 + c] *= ARMS[PARENT[i]]; return o; };
const own = (j, p) => [p[0], p[1] * ARMS[j], p[2]], HANDS = { R: J.RightHand, L: J.LeftHand };

// What is read of him, before anything is made of it: { pos, quat, info, mesh }.
export function reachOut(pos, quat, info, mesh) {
  const was = makeSkeleton(pos, quat), out = longer(pos), now = makeSkeleton(out, quat), order = mesh.order, ibm = new Float32Array(order.length * 16), geo = mesh.geometry || mesh.skin;
  for (let k = 0; k < order.length; k++) rigidInv(ibm, k * 16, now.bindPos, order[k] * 3, now.bindQuat, order[k] * 4);
  const p = geo.attributes.position, idx = geo.attributes.skinIndex, w = geo.attributes.skinWeight, on = new Float32Array(p.count * 3), move = mover(was, now), o = [0, 0, 0], G = ['getX', 'getY', 'getZ', 'getW'];
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); let all = 0; o.fill(0); for (const g of G) { const s = w[g](i); if (s > 0) { move(order[idx[g](i)], x, y, z, s, o); all += s; } } on[i * 3] = x + o[0] / (all || 1); on[i * 3 + 1] = y + o[1] / (all || 1); on[i * 3 + 2] = z + o[2] / (all || 1); }
  geo.attributes.position = new BufferAttribute(on, 3);
  return {
    pos: out, info: { ...info, capsules: info.capsules?.map((c) => ({ ...c, a: own(J[c.bone], c.a), b: own(J[c.bone], c.b) })), grip: info.grip && Object.fromEntries(Object.entries(info.grip).map(([s, g]) => [s, { ...g, pos: own(HANDS[s], g.pos) }])) },
    mesh: { ...mesh, ibm }, arms: { was, now, order },
  };
}
// One mesh of a garment (src/gfx/wardrobe.js), which was cut on the model as it was made.
export function sleeves(m, { was, now, order }) {
  const move = mover(was, now), o = [0, 0, 0], { joints, weights } = m, pos = Float32Array.from(m.pos), moved = Array.from(order, (j) => ARMS[j] !== 1 || [0, 1, 2].some((c) => now.bindPos[j * 3 + c] !== was.bindPos[j * 3 + c]));
  for (let i = 0; i < m.count; i++) {
    if (![0, 1, 2, 3].some((c) => weights[i * 4 + c] && moved[joints[i * 4 + c]])) continue; let all = 0; o.fill(0); for (let c = 0; c < 4; c++) { const s = weights[i * 4 + c]; if (s) { move(order[joints[i * 4 + c]], m.pos[i * 3], m.pos[i * 3 + 1], m.pos[i * 3 + 2], s, o); all += s; } } for (let c = 0; c < 3; c++) pos[i * 3 + c] += o[c] / all;
  }
  return { ...m, pos };
}
// The iron over them was made on the short ones too. It goes as far as the forearm does; over the shoulder only half as much, so that a dome stays a dome. Gives back how a point of it moves, from the joint, in the pose the model was made in.
const known = new Map();
export function iron(skel, j) {
  const k = j === J.LeftArm || j === J.RightArm ? (ARMS[j] + 1) / 2 : ARMS[j]; if (k === 1) return null; if (known.has(j)) return known.get(j); const Y = new Float32Array(3); qrot(Y, 0, skel.bindQuat, j * 4, 0, 1, 0);
  const len = isFore(j) ? span(skel, j) / ARMS[j] : 0;
  const f = ([x, y, z]) => { const l = x * Y[0] + y * Y[1] + z * Y[2], s = (k - 1) * l, t = len ? flesh(l, len) : 1; return [x, y, z].map((v, c) => Y[c] * (l + s) + (v - Y[c] * l) * t); }, made = new WeakMap();
  f.mesh = (g) => { let o = made.get(g); if (!o) { o = g.clone(); const p = g.attributes.position, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) a.set(f([p.getX(i), p.getY(i), p.getZ(i)]), i * 3); o.setAttribute('position', new BufferAttribute(a, 3)); o.userData = {}; made.set(g, o); } return o; };
  known.set(j, f); return f;
}

// A hand that touches something, the ground, a scabbard, his own mouth or a wound, touches it where it did: the elbow bends more. 
// A point that goes straight goes as far as the arm lets it, at the height where it was (LEVEL), and so does the great blow that falls. Everywhere else the clips are played as they are, and the arm goes as far as it can.
const TOUCH = /^(stow_|bare_|wake_|use_)|^(roll|dodge|kneel|hurt|crawl|rise|scratch)$/, LEVEL = /^(light3|thrust|heavy|stab1)$/, SIDES = [['R', J.RightArm, J.RightForeArm, J.RightHand], ['L', J.LeftArm, J.LeftForeArm, J.LeftHand]];
export const touches = ({ was, now }, { grip }) => (set) => {
  const p = new Float32Array(POSE), X = new Float32Array(NJ * 3), Q = new Float32Array(NJ * 4), Y = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4), v = new Float32Array(3), t = new Float32Array(4), from = (a, i, b, j) => [0, 1, 2].map((c) => a[i * 3 + c] - b[j * 3 + c]), unit = (d) => { const l = Math.hypot(...d) || 1; return d.map((k) => k / l); };
  for (const [name, c] of set.map) {
    const level = LEVEL.test(name), short = /^stab/.test(name); if (!level && !TOUCH.test(name)) continue;              // short: a fist or a dagger, no wider either
    for (let f = 0; f < c.n; f++) {
      const at = c.base + f * POSE; for (let i = 0; i < POSE; i++) p[i] = c.data[at + i] / (i < 3 ? 4096 : 32767); for (let j = 0; j < NJ; j++) qnorm(p, 3 + j * 4); fk(was, p, X, Q); fk(now, p, Y, R);
      const s = f / c.fps, m = c.marks, high = !level ? 0 : m ? Math.min(1, s / m.wind) * Math.max(0, Math.min(1, 1 - (s - m.hit1) / 0.3)) : 1; if (level && high <= 0) continue; const B = level ? Y : X, O = level ? R.slice() : Q;                // B, O: the arm one starts from
      for (const [side, a, e, h] of SIDES) {
        const palm = grip?.[side]?.pos || [0, 0.13, 0]; qrot(v, 0, Q, h * 4, 0, palm[1] * (1 - 1 / ARMS[h]), 0);                   // the palm where it was, in a hand a little longer
        const T = [0, 1, 2].map((k) => (level ? Y[h * 3 + k] + (k === 1 || (k === 0 && short) ? high * (X[h * 3 + k] - v[k] - Y[h * 3 + k]) : 0) : X[h * 3 + k] - v[k])), pole = [0, 1, 2].map((k) => B[e * 3 + k] - (B[a * 3 + k] + B[h * 3 + k]) / 2), l = (i, j) => Math.hypot(...from(now.bindPos, i, now.bindPos, j)), r = reach(Y[a * 3], Y[a * 3 + 1], Y[a * 3 + 2], ...T, l(e, a), l(h, e), ...pole);
        qarc(t, 0, ...unit(from(B, e, B, a)), r.ux, r.uy, r.uz); qmul(R, a * 4, t, 0, O, a * 4); qarc(t, 0, ...unit(from(B, h, B, e)), r.vx, r.vy, r.vz); qmul(R, e * 4, t, 0, O, e * 4);
        for (const i of [a, e, h]) { qimul(p, 3 + i * 4, R, PARENT[i] * 4, R, i * 4); qnorm(p, 3 + i * 4); for (let k = 0; k < 4; k++) c.data[at + 3 + i * 4 + k] = Math.round(p[3 + i * 4 + k] * 32767); }
      }
    }
  }
};
