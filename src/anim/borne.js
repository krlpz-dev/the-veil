import { J, POSE } from './skeleton.js';
import { qexp, qmul, qrot } from './flat.js';
import { Dummy, FPS, pack } from './dummy.js';

// How he bears his weapon when nobody is near enough to be struck, and what his wrist does.
const V = new Float32Array(6), Q = new Float32Array(8), TAU = Math.PI * 2, R = J.RightHand * 3, S = J.RightArm * 3;
const steel = (d) => { const g = d.grip.R; qrot(V, 0, g.quat, 0, 0, 1, 0); qrot(V, 3, d.quat, J.RightHand * 4, V[0], V[1], V[2]); return [V[3], V[4], V[5]]; };
const palm = (d, up = 0) => { const g = d.grip.R.pos; qrot(V, 0, d.quat, J.RightHand * 4, g[0], g[1], g[2]); return [0, 1, 2].map((k) => (d.pos[R + k] + V[k]) / d.s + (k === 1 ? up : 0)); };

// The recorded guards bend his right wrist by some sixty degrees. The steel stays where it is and points where it did: the elbow goes out a little, and the forearm comes in line with the hand.
const OUT = [-1, -0.45, -0.1], GUARDS = /^(idle|walk|limp)(_dagger|_axe)?(_her)?$/;
// A shaft upright beside him: the elbow goes back.
const BACK = [-0.6, -1, -0.9], BESIDE = /^(stroll|jog_free|rest|limp_free)_spear(_her)?$/;
export function wrists(set, asset) {
  const d = new Dummy(asset);
  for (const [name, c] of set.map) if (GUARDS.test(name) || BESIDE.test(name)) for (let f = 0; f < c.n; f++) { d.from(c, f / c.fps); if (f === c.n - 1 && c.loop && c.n > c.span) d.from(c, 0); d.hold('R', palm(d), steel(d), GUARDS.test(name) ? OUT : BACK); const o = new Int16Array(POSE); pack(o, 0, d.p); c.data.set(o, c.base + f * POSE); }
}

// He runs. What is short or of a middle length hangs beside him, his arm straight, the point low and a little across. What is long or heavy lies on his shoulder, his elbow down in front of him.
// What lies on his shoulder is not clenched: it turns in his fist by SLACK, and his wrist stays straight (body.js, `slack`). A sword turns there round itself too, by FLAT: it lies on its flat, not on its edge.
// Under a veil that falls from the head (VEILS) there is no way to the shoulder: it hangs beside him like the others.
// at: the palm, from his shoulder, metres; to: where the steel points; both turn with his chest. swing: metres, with his stride. The steel lies this high over the joint of his shoulder: on cloth; on fur or thin iron; on a dome of iron (LAID).
export const SLACK = 0.56, FLAT = Math.PI / 2, LAID = { shoulder_r: 'dome', dame_shoulder_r: 'fur', ruff: 'fur', plumage: 'fur' }, HIGH = { high: 0.088, fur: 0.115, dome: 0.162 }, VEILS = /^(crepe|guimpe)$/;
const lies = (high) => { const to = [0.1, Math.sin(0.5), -Math.cos(0.5)], far = 0.27 / Math.cos(0.5); return { at: [0.015 - to[0] * far, high - to[1] * far, 0.25], to, pole: [-0.35, -1, 0], swing: 0, loose: true }; };
const BORNE = {
  low: { at: [-0.20, -0.71, 0.03], to: [-0.38, -0.20, 0.90], pole: [-0.35, 0, -1], swing: 0.08 },
  high: lies(HIGH.high), fur: lies(HIGH.fur), dome: lies(HIGH.dome),
};
export function bears(set, asset) {
  const d = new Dummy(asset), rest = d.skel.bindQuat, c4 = J.Spine * 4, fist = d.grip, open = new Float32Array(4); if (!fist?.R) return; qexp(Q, 0, SLACK, 0, 0); qmul(open, 0, Q, 0, Float32Array.from(fist.R.quat), 0);
  for (const how in BORNE) for (const her of ['', '_her']) {
    const c = set.map.get('jog_free' + her), o = BORNE[how]; if (!c) continue; const n = c.def.frames, out = new Int16Array(n * POSE); d.grip = o.loose ? { ...fist, R: { ...fist.R, quat: open } } : fist;
    for (let f = 0; f < n; f++) {
      d.from(c, f / c.fps); const w = Math.sin(TAU * (f / n - c.strike[0] / c.dur) + 0.5) * o.swing; Q[4] = -rest[c4]; Q[5] = -rest[c4 + 1]; Q[6] = -rest[c4 + 2]; Q[7] = rest[c4 + 3]; qmul(Q, 0, d.quat, c4, Q, 4);
      qrot(V, 0, Q, 0, o.at[0], o.at[1], o.at[2] + w); const p = [0, 1, 2].map((k) => d.pos[S + k] / d.s + V[k]); qrot(V, 0, Q, 0, ...o.to); const to = [V[0], V[1], V[2]]; qrot(V, 0, Q, 0, ...o.pole); d.hold('R', p, to, [V[0], V[1], V[2]]); pack(out, f, d.p);
    }
    set.add(`jog_${how}${her}`, { data: out, frames: n, loop: true, speed: c.speed, feet: c.def.feet }, FPS);
  }
}
