import { exact as Math } from '../core/exact.js';
import { J } from './skeleton.js';
import { Dummy, FPS, film } from './dummy.js';
import { clamp, lerp, smooth } from '../core/mathx.js';

// He goes down on one knee, straight, like somebody who has done it all his life, and his hands do what they came for. The right foot goes back, the left one a little forward: he stays where he was, and nothing slides.
//   open_chest_*    both hands under the edge of the lid, and up in one go. Then he leans over it
//   open_bag_*      he pulls it apart
//   open_barrel_*   on his feet: one hand on the rim, the other fist through the top
//   down_*          one knee on the ground, his left hand already looking
//   over_<what>_*, seek_*    and he goes on, as long as he is left there (loops)
//   up_*            he gets up again
// marks.grips: both hands are on it.  gives: it gives way.  open: it is open.  end: he leans over it.
// *: how his hands are.  free: nothing in them.  easy: he keeps a long weapon beside him, and the left hand does it all.  The others have their weapon out.
export const FROM = { chest: 0.80, bag: 0.62, barrel: 0.66 };                                      // metres between him and the middle of it
const KINDS = { free: 'rest', easy: 'rest_spear', sword: 'idle', dagger: 'idle_dagger', axe: 'idle_axe', spear: 'idle_spear', hand: 'idle_hand' };
const DOWN_R = [-0.75, -0.55, -0.35], DOWN_L = [0.75, -0.55, -0.35], OUT_R = [-0.9, 0.15, -0.3], OUT_L = [0.9, 0.15, -0.3];
const STEP = 0.36, BACK = 0.40, DOWN = 0.40, UP = 0.62;                                            // metres in front and behind; seconds to go down and to get up
// what he holds, out of the way: where the hand is and where the iron points
const ASIDE = { sword: [[-0.42, 0.52, 0.02], [-0.35, -0.22, 0.9]], dagger: [[-0.40, 0.50, 0.10], [-0.1, -0.5, 0.85]], axe: [[-0.42, 0.50, 0.10], [-0.30, 0.10, 0.95]], spear: [[-0.42, 0.92, 0.10], [0.03, 1, 0.10]], easy: [[-0.42, 0.92, 0.10], [0.03, 1, 0.10]] };

export function opens(set, asset) {
  const d = new Dummy(asset), { s } = d;
  for (const kind in KINDS) {
    if (!set.has(KINDS[kind])) continue; const mine = d.from(set.get(KINDS[kind]), 0).stand().key(), hip = [d.pos[J.LeftUpLeg * 3 + 1] / s, (d.pos[J.LeftUpLeg * 3 + 2] + d.pos[J.RightUpLeg * 3 + 2]) / 2 / s], feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) }, l1 = d.M.R.l1 / s;
    const KNEE = 0.07, low = l1 + KNEE - hip[0], wide = 0.13, aside = ASIDE[kind];
    // k: 0 he stands, 1 his knee is on the ground. lift: how far a foot is off it on its way.
    const legs = (k, lift = 0) => {
      const f = smooth(clamp(k * 1.25)), b = smooth(clamp(k * 1.1)); d.foot('L', [lerp(feet.L[0], wide, f), feet.L[1] + 0.05 * lift, lerp(feet.L[2], hip[1] + STEP, f)], -6 * lift, lerp(0, -4, f), 0, [0.28, 0.1, 1]);
      d.foot('R', [lerp(feet.R[0], -wide - 0.03, b), lerp(feet.R[1], 0.035, b) + 0.03 * lift, lerp(feet.R[2], hip[1] - BACK, b)], 62 * smooth(clamp(k * 1.15)), 4 * b, 0, [-0.25, lerp(0.1, -0.9, b), lerp(1, 0.7, b)], 0.25 * b); return d;
    };
    const body = (k, { y = 0, z = 0, bow = 0, twist = 0, lean = 0, head = 0, turn = 0 }) => { d.like(mine).hips(-d.p[0] / s * k, low * k + y, z).back(bow, twist, lean); d.turn('neck', head * 0.5, turn * 0.5 - twist * 0.3, 0).turn('Head', head * 0.5, turn * 0.5 - twist * 0.3, 0); return legs(k); };
    const palm = (side, p, n, f, pole) => d.push(side, p, n, f, pole || (side === 'L' ? DOWN_L : DOWN_R)), keeps = (k) => { if (aside) { const [p, v] = aside; d.hold('R', [p[0], p[1] + (1 - k) * 0.42, p[2]], v, DOWN_R); } };
    const shot = (k, o, hands) => { body(k, o); hands?.(); keeps(k); return d.key(); };
    // The feet are put where they belong in every picture: between two postures they would slide.
    const play = (name, keys, end, marks, way, loop = false) => set.add(`${name}_${kind}`, { ...film(keys, end, (t, p) => { d.like(p); const [k, lift] = way(t); legs(k, lift); p.set(d.p); }), marks: { ...marks, end }, ...(loop && { loop: true }) }, FPS);
    const sinks = (t) => [smooth(clamp((t - 0.02) / (DOWN - 0.02))), Math.sin(Math.PI * clamp((t - 0.02) / 0.26))], there = () => [1, 0], rises = (t) => { const k = 1 - smooth(clamp((t - 0.12) / (UP - 0.16))); return [k, Math.sin(Math.PI * clamp((t - 0.24) / 0.3))]; };
    const both = !aside, two = (l, r) => () => { l(); if (both) r(); };

    // ---- one knee on the ground, the left hand in the grass, in a pocket, in the ashes
    const seek = (x, y, z, o = {}) => shot(1, { bow: 34, twist: -10, head: 14, turn: 4, ...o }, two(() => palm('L', [x, y, z], [0, -1, 0.15], [-0.15, -0.2, 1]), () => palm('R', [-0.20, 0.60, 0.30], [0.1, -1, 0], [0.35, -0.1, 1])));
    const bends = shot(0.45, { bow: 20, twist: -4, head: 8 }, two(() => palm('L', [0.24, 0.62, 0.40], [0, -0.8, 0.5], [-0.1, -0.4, 1]), () => palm('R', [-0.30, 0.86, 0.14], [0.2, -1, 0], [0.1, -0.5, 1]))), a = seek(0.14, 0.12, 0.60), b = seek(0.03, 0.09, 0.68, { bow: 37, twist: -14 }), c = seek(0.20, 0.10, 0.56, { bow: 35, twist: -5, turn: 8 });
    play('down', [[0, mine], [0.17, bends], [DOWN, a, 'hit']], DOWN, {}, sinks); play('seek', [[0, a], [0.55, b], [1.0, c], [1.35, b], [2.0, a]], 2.0, {}, there, true);

    // ---- and up, a hand on the knee
    const pushes = shot(1, { bow: 26, head: -2 }, two(() => palm('L', [0.14, 0.62, 0.36], [0, -1, 0], [-0.1, -0.1, 1]), () => palm('R', [-0.26, 0.66, 0.20], [0.2, -1, 0], [0.2, -0.3, 1]))), half = shot(0.42, { bow: 15, head: -4 }, two(() => palm('L', [0.24, 0.84, 0.24], [0, -1, 0], [-0.1, -0.5, 1]), () => palm('R', [-0.30, 0.88, 0.12], [0.2, -1, 0], [0.1, -0.7, 1])));
    play('up', [[0, a], [0.16, pushes], [0.42, half], [UP, mine]], UP, {}, rises);
    if (kind !== 'free' && kind !== 'easy') continue;

    // ---- the chest. Its edge is in front of him at the height of his knee
    const Z = FROM.chest - 0.25, W = 0.20, lid = (x, y, z, up = 0) => palm(x > 0 ? 'L' : 'R', [x, y, z], [0, 0.75 - up * 0.5, up * 0.9 - 0.3], [0, up - 0.35, 1], x > 0 ? [0.85, -0.45, -0.3] : [-0.85, -0.45, -0.3]), grips = (y, z, up, o) => shot(1, o, two(() => lid(W, y, z, up), () => lid(-W, y, z, up)));
    const reach = shot(0.5, { bow: 20, head: 6 }, two(() => palm('L', [0.24, 0.70, 0.42], [0, -0.9, 0.4], [0, -0.3, 1]), () => palm('R', [-0.24, 0.70, 0.42], [0, -0.9, 0.4], [0, -0.3, 1])));
    const lands = grips(0.44, Z, 0, { bow: 27, head: 10 }), sets = grips(0.42, Z, 0, { bow: 31, y: -0.015, z: -0.03, head: 14 }), heaves = grips(0.74, Z + 0.08, 0.5, { bow: 19, y: 0.03, z: 0.02, head: 2 }), open = grips(0.98, Z + 0.24, 1, { bow: 10, y: 0.05, z: 0.05, head: -8 });
    const rim = (o, r) => shot(1, { bow: 38, twist: 8, head: 20, ...o }, two(() => palm('L', [0.27, 0.47, Z + 0.02], [0, -1, 0.1], [-0.15, -0.1, 1]), () => palm('R', r, [0, -1, 0.1], [0.1, -0.5, 1], OUT_R))), leans = rim({}, [-0.14, 0.40, Z + 0.10]), digs = rim({ bow: 43, twist: 13, head: 18 }, [-0.05, 0.26, Z + 0.20]), looks = rim({ bow: 40, twist: 4, head: 22, turn: -10 }, [-0.18, 0.30, Z + 0.14]);
    play('open_chest', [[0, mine], [0.18, reach], [DOWN, lands, 'hit'], [0.58, sets], [0.72, heaves], [0.84, open, 'hit'], [0.98, open], [1.30, leans]], 1.30, { grips: 0.50, gives: 0.68, open: 0.86 }, sinks); play('over_chest', [[0, leans], [0.7, digs], [1.3, looks], [1.8, digs], [2.6, leans]], 2.6, {}, there, true);

    // ---- a bag. It is soft, and lower
    const B = FROM.bag - 0.06, pulls = (w, y, o) => shot(1, o, two(() => d.hold('L', [w, y, B], [-0.4, 0.5, 0.6], OUT_L), () => d.hold('R', [-w, y, B], [0.4, 0.5, 0.6], OUT_R)));
    const takes = pulls(0.09, 0.26, { bow: 40, head: 14 }), tight = pulls(0.08, 0.30, { bow: 37, y: 0.01, head: 12 }), apart = pulls(0.26, 0.33, { bow: 34, head: 10 }), into = (r, o = {}) => shot(1, { bow: 44, twist: 8, head: 16, ...o }, two(() => palm('L', [0.22, 0.24, B], [-0.4, -0.9, 0], [-0.3, -0.2, 1]), () => palm('R', r, [0, -1, 0.1], [0.1, -0.6, 1], OUT_R))), i0 = into([-0.06, 0.20, B + 0.04]), i1 = into([0.02, 0.12, B + 0.10], { bow: 47, twist: 13 }), i2 = into([-0.12, 0.14, B + 0.06], { twist: 5, turn: -8 });
    play('open_bag', [[0, mine], [0.18, reach], [DOWN, takes, 'hit'], [0.52, tight], [0.64, apart, 'hit'], [0.76, apart], [1.02, i0]], 1.02, { grips: 0.46, gives: 0.58, open: 0.66 }, sinks); play('over_bag', [[0, i0], [0.6, i1], [1.1, i2], [1.6, i1], [2.4, i0]], 2.4, {}, there, true);

    // ---- a barrel. Its top comes up to his belt
    const R = FROM.barrel, TOP = 0.96, stands = (o, l, r) => { d.like(mine).hips(0, o.y || 0, o.z || 0).back(o.bow || 0, o.twist || 0, o.lean || 0).turn('neck', (o.head || 0) * 0.5, -(o.twist || 0) * 0.3, 0).turn('Head', (o.head || 0) * 0.5, -(o.twist || 0) * 0.3, 0); base(o.k ?? 1); l(); if (both) r(); else keeps(0); return d.key(); };
    const base = (k) => { d.foot('L', [lerp(feet.L[0], 0.13, k), feet.L[1], lerp(feet.L[2], feet.L[2] + 0.14, k)], 0, 0, 0, [0.28, 0.1, 1]); d.foot('R', [lerp(feet.R[0], -0.15, k), feet.R[1], lerp(feet.R[2], feet.R[2] - 0.16, k)], 0, -8 * k, 0, [-0.3, 0.1, 1]); };
    const onRim = () => palm('L', [0.20, TOP + 0.03, R - 0.16], [0, -1, 0], [-0.3, -0.1, 1]), fist = (p, v) => () => d.hold('R', p, v, OUT_R), blow = both ? fist : (p) => () => {};
    const steps = stands({ k: 0.6, bow: 9, head: 8, y: -0.02 }, () => palm('L', [0.24, 1.0, 0.36], [0, -1, 0], [-0.1, -0.1, 1]), fist([-0.30, 1.05, 0.10], [0.5, 0.5, 0.4])), raised = stands({ bow: -3, twist: -22, y: -0.03, z: -0.03, head: 14 }, onRim, blow([-0.30, 1.62, 0.02], [0.8, 0.45, 0.2])), waits = stands({ bow: -5, twist: -26, y: -0.04, z: -0.04, head: 16 }, onRim, blow([-0.31, 1.68, -0.03], [0.8, 0.45, 0.2]));
    const falls = stands({ bow: 30, twist: 12, y: -0.12, z: 0.06, head: -4 }, onRim, blow([-0.03, TOP - 0.02, R - 0.02], [0.9, 0.1, 0.35])), held = stands({ bow: 33, twist: 13, y: -0.13, z: 0.06, head: -2 }, onRim, blow([-0.03, TOP - 0.10, R], [0.9, 0.1, 0.35])), inside = (r, o = {}) => stands({ bow: 30, twist: 6, y: -0.07, z: 0.04, head: 22, ...o }, onRim, () => palm('R', r, [0, -1, 0.1], [0.2, -0.8, 0.6], OUT_R));
    const j0 = inside([-0.12, TOP - 0.02, R - 0.10]), j1 = inside([-0.04, TOP - 0.22, R], { bow: 36, twist: 12 }), j2 = inside([-0.14, TOP - 0.16, R - 0.04], { bow: 32, twist: 2 }), stay = (t) => clamp(t / 0.2);
    const play2 = (name, keys, end, marks, k, loop = false) => set.add(`${name}_${kind}`, { ...film(keys, end, (t, p) => { d.like(p); base(k(t)); p.set(d.p); }), marks: { ...marks, end }, ...(loop && { loop: true }) }, FPS);
    play2('open_barrel', [[0, mine], [0.16, steps], [0.40, raised], [0.54, waits], [0.66, falls, 'hit'], [0.82, held], [1.16, j0]], 1.16, { grips: 0.40, gives: 0.65, open: 0.80 }, stay); play2('over_barrel', [[0, j0], [0.6, j1], [1.2, j2], [1.7, j1], [2.5, j0]], 2.5, {}, () => 1, true);
  }
}
