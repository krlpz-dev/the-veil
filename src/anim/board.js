import { J, POSE } from './skeleton.js';
import { qexp, qimul, qirot, qnorm, qrot } from './flat.js';
import { Dummy, pack, through } from './dummy.js';

// What is left of a shield, on his left arm. The legs and the back are those of somebody who comes on behind a fork (`guard`, `advance`) and of somebody who shoves (`push`);
// the left arm has the iron in front of him, and he looks over it.
//   HELD    where the hand that holds the strap is: metres, x to his left, and z in front of his shoulder
//   HAND    where that hand is on the shield (tools/gear.py), LEANS how much its top comes back to him, degrees
const HELD = [-0.1, 1.05, 0.21], HAND = [-0.11, 0.012, -0.062], LEANS = 7, ELBOW = [0.8, -0.62, -0.1], UP = [0, 1, 0.12];
const Q = new Float32Array(8), V = new Float32Array(3);

const arm = (d, at) => { d.hold('L', at, UP, ELBOW); return d; };
// The same loop with the shield in front of it. It swings half as much as the shoulder does.
function carries(set, asset, from, name) {
  const d = new Dummy(asset), c = set.map.get(from), n = c.n, out = new Int16Array(n * POSE), s = d.s, at = (f) => { d.from(c, Math.min(f, c.loop ? c.span : n) / c.fps); return d.pos[J.LeftArm * 3 + 2] / s; }; let mean = 0;
  for (let f = 0; f < n; f++) mean += at(f) / n;
  for (let f = 0; f < n; f++) { const z = at(f); d.turn('neck', -5, 0, 0).turn('Head', -6, 0, 0); arm(d, [HELD[0], HELD[1], mean + (z - mean) * 0.5 + HELD[2]]); pack(out, f, d.p); }
  set.add(name, { ...c.def, data: out, frames: n, loop: true }, c.fps);
}
// It is drawn in against the chest, and all of him goes into it.
const SHOVE = { x: [[0, -0.1], [0.3, -0.04], [0.48, -0.05], [0.62, -0.02], [0.8, 0.06], [1.05, -0.08]], y: [[0, 1.05], [0.3, 1.08], [0.48, 1.16], [0.62, 1.16], [0.8, 0.94], [1.05, 1.03]], z: [[0, 0.3], [0.3, 0.17], [0.37, 0.3], [0.48, 0.58], [0.62, 0.55], [0.8, 0.42], [1.05, 0.3]] };
function shoves(set, asset) {
  const d = new Dummy(asset), c = set.map.get('push'), n = c.n, out = new Int16Array(n * POSE);
  for (let f = 0; f < n; f++) { const t = f / c.fps; d.from(c, t); arm(d, [through(SHOVE.x, t), through(SHOVE.y, t), through(SHOVE.z, t)]); pack(out, f, d.p); }
  set.add('bash', { ...c.def, data: out, frames: n }, c.fps);
}

export function boards(set, asset) { if (!set.map.has('guard') || !set.map.has('push')) return; carries(set, asset, 'guard', 'idle_b'); carries(set, asset, 'advance', 'walk_b'); shoves(set, asset); }

// How the shield is fixed to the forearm: as he stands behind it, it faces what he faces. The bone, and where the shield is in the space of that bone.
export function strapped(asset) {
  if (asset.strap) return asset.strap; const d = new Dummy(asset), c = asset.clips.map.get('idle_b'), j = J.LeftForeArm, g = asset.grip.L.pos, h = J.LeftHand, p = new Float32Array(3), q = new Float32Array(4), lp = new Float32Array(3), lq = new Float32Array(4); if (!c) return null;
  d.from(c, 0); qexp(Q, 0, (-LEANS * Math.PI) / 180, 0, 0); q.set(Q.subarray(0, 4)); qrot(p, 0, d.quat, h * 4, g[0], g[1], g[2]); qrot(V, 0, q, 0, HAND[0] * d.s, HAND[1] * d.s, HAND[2] * d.s);
  for (let i = 0; i < 3; i++) p[i] += d.pos[h * 3 + i] - V[i];
  qirot(lp, 0, d.quat, j * 4, p[0] - d.pos[j * 3], p[1] - d.pos[j * 3 + 1], p[2] - d.pos[j * 3 + 2]); qimul(lq, 0, d.quat, j * 4, q, 0); qnorm(lq, 0); return (asset.strap = { j, lp, lq });
}
