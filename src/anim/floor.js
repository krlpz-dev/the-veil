import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';
import { clamp, lerp, smooth } from '../core/mathx.js';

// Getting up from the ground, with what he holds: `up_back_<kind>` when he lies on his back, `up_front_<kind>` on his belly. The fall itself is physics (body.js): whatever is left of it melts into the first of these poses.
// On his back his feet are already where he will stand. On his belly he pushes the ground away, brings a foot under him, then the other one. Made the first time each of them is wanted.
export const UP = 0.98;                                                        // seconds, to be on his feet again
const OUT = { R: [-0.9, 0.1, -0.45], L: [0.9, 0.1, -0.45] }, IN = { R: [-0.75, -0.55, -0.35], L: [0.75, -0.55, -0.35] }, KNEE = { R: [-0.35, 0.8, 0.6], L: [0.35, 0.8, 0.6] };

// kind: what his hands do when he stands there, as in casts.js. free, easy: what he carries sleeps on his back.
const KINDS = { free: 'rest', easy: 'rest_spear', sword: 'idle', dagger: 'idle_dagger', axe: 'idle_axe', spear: 'idle_spear', hand: 'idle_hand' };

export function gets(asset, kind) {
  const set = asset.clips, stands = KINDS[kind]; if (set.has(`up_back_${kind}`) || !set.has(stands)) return set; const d = new Dummy(asset), s = d.s, easy = d.from(set.get('rest'), 0).key(), bare = kind === 'hand' || kind === 'free' || kind === 'easy';
  const mine = d.from(set.get(stands), 0).stand().key(), ball = {}, bends = {}, at = (j) => [d.pos[j * 3] / s, d.pos[j * 3 + 1] / s, d.pos[j * 3 + 2] / s];
  for (const [k, u, n, a] of [['R', J.RightUpLeg, J.RightLeg, J.RightFoot], ['L', J.LeftUpLeg, J.LeftLeg, J.LeftFoot]]) { const h = at(u), g = at(n), f = at(a); ball[k] = d.sole[k].ball.map((v) => v / s); bends[k] = g.map((v, i) => v - (h[i] + f[i]) / 2); }
  // up: 0 the knee points at the sky, 1 where it does when he stands
  const foot = (k, p, x, up, toes = 0) => { const b = bends[k], l = Math.hypot(...b) || 1; return d.foot(k, p, x, 0, 0, KNEE[k].map((v, i) => lerp(v, b[i] / l, up)), toes); };
  const body = ([x, y, z], { tilt = 0, bow = 0, twist = 0, lean = 0, head = 0 }, legs, arms) => { d.like(easy); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean).turn('neck', head * 0.5, 0, 0).turn('Head', head * 0.5, 0, 0); legs(); arms(); return d.key(); };
  // what the right hand holds goes along v; nothing in it: the palm on the ground
  const right = (p, v, pole = OUT.R) => (bare ? d.push('R', [p[0], 0.035, p[2]], [0, -1, 0], [v[0], 0, v[2]], pole) : d.hold('R', p, v, pole)), left = (p, v, pole = OUT.L) => d.push('L', p, [0, -1, 0], v, pole), guard = () => { d.hold('R', [-0.20, 0.66, 0.30], [0.12, 0.30, 0.95], IN.R); d.push('L', [0.20, 0.62, 0.32], [-0.3, -0.9, 0.2], [-0.3, 0.1, 0.95], IN.L); };
  const half = (y, z, tilt) => { d.like(mine).hips(0, y, z).back(tilt, 0, 0).turn('Head', -tilt * 0.6, 0, 0); foot('R', ball.R, 0, 1); foot('L', ball.L, 0, 1); return d.key(); };
  const add = (name, keys, legs) => set.add(`${name}_${kind}`, { ...film(keys, UP, legs), marks: { end: UP } }, FPS);

  const planted = (up) => () => { foot('R', ball.R, 0, up); foot('L', ball.L, 0, up); }, z0 = (ball.R[2] + ball.L[2]) / 2;
  const flat = body([0.01, 0.115, z0 - 0.62], { tilt: -86, bow: 4, head: 14 }, planted(0), () => { right([-0.40, 0.06, z0 - 0.66], [-0.30, 0.02, 0.95]); left([0.42, 0.035, z0 - 0.76], [0.6, 0, 0.8]); });
  const curls = body([0.02, 0.125, z0 - 0.58], { tilt: -50, bow: 30, twist: -8, head: 22 }, planted(0), () => { right([-0.38, 0.07, z0 - 0.52], [-0.22, 0.03, 0.97]); left([0.34, 0.035, z0 - 0.86], [0.55, 0, -0.83]); });
  const sits = body([0.04, 0.30, z0 - 0.40], { tilt: -10, bow: 40, twist: -10, lean: 6, head: -4 }, planted(0.35), () => { right([-0.36, 0.24, z0 - 0.10], [-0.12, 0.10, 0.98]); left([0.33, 0.035, z0 - 0.62], [0.7, 0, -0.7]); });
  const low = body([0.02, 0.60, z0 - 0.13], { tilt: 16, bow: 34, head: -30 }, planted(0.75), bare ? () => { d.push('R', [-0.26, 0.56, z0 + 0.30], [0, -1, 0.1], [0.1, -0.3, 0.95], IN.R); d.push('L', [0.26, 0.56, z0 + 0.30], [0, -1, 0.1], [-0.1, -0.3, 0.95], IN.L); } : guard);
  add('up_back', [[0, flat], [0.2, curls], [0.44, sits], [0.68, low], [0.86, half(-0.055, 0.01, 7)], [UP, mine]], (t, p) => { const up = smooth(clamp((t - 0.3) / 0.6)); d.like(p); planted(up)(); p.set(d.p); });

  // On his belly: the feet are far behind him, on their toes.
  const back = { R: [ball.R[0] * 1.1, 0.03, z0 - 1.02], L: [ball.L[0] * 1.1, 0.03, z0 - 1.02] }, toes = { x: 62 }, hands = () => { right([-0.34, 0.06, z0 + 0.30], [0.10, 0.02, 0.99]); left([0.32, 0.035, z0 + 0.24], [0.12, 0, 0.99]); };
  const prone = body([0, 0.125, z0 - 0.16], { tilt: 87, bow: 2, head: -8 }, () => { d.foot('R', back.R, toes.x, 0, 0, [-0.3, -0.9, 0.2], 1).foot('L', back.L, toes.x, 0, 0, [0.3, -0.9, 0.2], 1); }, hands);
  const pushes = body([0, 0.30, z0 - 0.24], { tilt: 62, bow: 2, head: -26 }, () => { d.foot('R', back.R, 48, 0, 0, [-0.3, -0.9, 0.2], 0.2).foot('L', back.L, 48, 0, 0, [0.3, -0.9, 0.2], 0.2); }, hands);
  const knee = body([0.03, 0.47, z0 - 0.20], { tilt: 48, bow: 24, twist: 6, head: -34 }, () => { foot('R', ball.R, 0, 0.3); d.foot('L', [ball.L[0] * 1.1, 0.03, z0 - 0.62], 46, 0, 0, [0.25, -0.5, 0.8], 0.2); }, () => { right([-0.36, 0.16, z0 + 0.40], [0.06, 0.08, 0.99]); left([0.28, 0.035, z0 + 0.30], [0.12, 0, 0.99]); });
  const drives = body([0.02, 0.66, z0 - 0.10], { tilt: 24, bow: 30, head: -34 }, () => { foot('R', ball.R, 0, 0.7); d.foot('L', [ball.L[0], 0.07, z0 - 0.26], 30, 0, 0, [0.25, 0.3, 0.9], 0.3); }, bare ? () => { d.push('R', [-0.26, 0.60, z0 + 0.32], [0, -1, 0.1], [0.1, -0.3, 0.95], IN.R); d.push('L', [0.26, 0.52, z0 + 0.34], [0, -1, 0.1], [-0.1, -0.3, 0.95], IN.L); } : guard);
  add('up_front', [[0, prone], [0.22, pushes], [0.46, knee], [0.68, drives], [0.86, half(-0.055, 0.01, 8)], [UP, mine]], (t, p) => { if (t < 0.46) return; const up = smooth(clamp((t - 0.46) / 0.45)); d.like(p); foot('R', ball.R, 0, 0.3 + 0.7 * up); p.set(d.p); });
  return set;
}
