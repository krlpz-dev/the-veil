import { J, POSE } from './skeleton.js';
import { qmul, qrot } from './flat.js';
import { Dummy, FPS, pack } from './dummy.js';

// How he bears his weapon when nobody is near enough to be struck, and what his wrist does.
const V = new Float32Array(6), Q = new Float32Array(8), TAU = Math.PI * 2, R = J.RightHand * 3, S = J.RightArm * 3;
const steel = (d) => { const g = d.grip.R; qrot(V, 0, g.quat, 0, 0, 1, 0); qrot(V, 3, d.quat, J.RightHand * 4, V[0], V[1], V[2]); return [V[3], V[4], V[5]]; };
const palm = (d, up = 0) => { const g = d.grip.R.pos; qrot(V, 0, d.quat, J.RightHand * 4, g[0], g[1], g[2]); return [0, 1, 2].map((k) => (d.pos[R + k] + V[k]) / d.s + (k === 1 ? up : 0)); };

// The recorded guards bend his right wrist by some sixty degrees. The steel stays where it is and points where it did: the elbow goes out a little, and the forearm comes in line with the hand.
const OUT = [-1, -0.22, -0.08], GUARDS = /^(idle|walk|limp)(_dagger|_axe)?(_her)?$/;
// A shaft upright beside him: the elbow goes back.
const BACK = [-0.6, -1, -0.9], BESIDE = /^(stroll|jog_free|rest|limp_free)_spear(_her)?$/;
export function wrists(set, asset) {
  const d = new Dummy(asset);
  for (const [name, c] of set.map) if (GUARDS.test(name) || BESIDE.test(name)) for (let f = 0; f < c.n; f++) { d.from(c, f / c.fps); if (f === c.n - 1 && c.loop && c.n > c.span) d.from(c, 0); d.hold('R', palm(d), steel(d), GUARDS.test(name) ? OUT : BACK); const o = new Int16Array(POSE); pack(o, 0, d.p); c.data.set(o, c.base + f * POSE); }
}

// He runs. What is short or of a middle length hangs beside him, his arm straight, the point low and a little across. What is long or heavy lies on his shoulder, his elbow down in front of him.
// at: the palm, from his shoulder, metres; to: where the steel points; both turn with his chest. swing: metres, with his stride.
const BORNE = {
  low: { at: [-0.20, -0.71, 0.03], to: [-0.38, -0.20, 0.90], pole: [-0.35, 0, -1], swing: 0.08 },
  high: { at: [-0.10, 0.03, 0.16], to: [0.12, 0.65, -0.75], pole: [-0.5, -1, 0], swing: 0.012 },
};
export function bears(set, asset) {
  const d = new Dummy(asset), rest = d.skel.bindQuat, c4 = J.Spine * 4;
  for (const how in BORNE) for (const her of ['', '_her']) {
    const c = set.map.get('jog_free' + her), o = BORNE[how]; if (!c) continue; const n = c.def.frames, out = new Int16Array(n * POSE);
    for (let f = 0; f < n; f++) {
      d.from(c, f / c.fps); const w = Math.sin(TAU * (f / n - c.strike[0] / c.dur) + 0.5) * o.swing; Q[4] = -rest[c4]; Q[5] = -rest[c4 + 1]; Q[6] = -rest[c4 + 2]; Q[7] = rest[c4 + 3]; qmul(Q, 0, d.quat, c4, Q, 4);
      qrot(V, 0, Q, 0, o.at[0], o.at[1], o.at[2] + w); const p = [0, 1, 2].map((k) => d.pos[S + k] / d.s + V[k]); qrot(V, 0, Q, 0, ...o.to); const to = [V[0], V[1], V[2]]; qrot(V, 0, Q, 0, ...o.pole); d.hold('R', p, to, [V[0], V[1], V[2]]); pack(out, f, d.p);
    }
    set.add(`jog_${how}${her}`, { data: out, frames: n, loop: true, speed: c.speed, feet: c.def.feet }, FPS);
  }
}
