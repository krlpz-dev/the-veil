import { Dummy, FPS, film } from './dummy.js';

// What the left hand does when it calls (game/magic.js). The other one keeps what it holds, whatever that is, and gets it out of the way.
// `go`: it leaves him. `end`: his hands are his own again; what is left of the movement is only the way back.
const DOWN_R = [-0.75, -0.55, -0.35], OUT_L = [0.8, -0.55, -0.25];
const KINDS = { sword: 'idle', dagger: 'idle_dagger', spear: 'idle_spear', axe: 'idle_axe', hand: 'idle_hand', free: 'rest', easy: 'rest_spear' };
// where the right hand goes with it while he throws himself forward: beside the hip, the point behind and down
const ASIDE = { sword: [[-0.40, 0.92, 0.02], [-0.42, -0.30, 0.62]], dagger: [[-0.40, 0.98, 0.02], [-0.25, 0.25, 0.9]], axe: [[-0.40, 0.94, 0.06], [-0.35, 0.30, 0.85]], spear: [[-0.42, 0.98, 0.0], [0.10, 0.80, 0.55]], easy: [[-0.40, 1.02, 0.06], [0.02, 1, 0.12]] };

export function casts(set, asset) {
  const d = new Dummy(asset);
  for (const kind in KINDS) {
    const base = set.has(KINDS[kind]) ? KINDS[kind] : kind === 'easy' ? null : 'idle'; if (!base) continue; const s = d.s, mine = d.from(set.get(base), 0).stand().key(), feet = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
    // drop, forward: the hips. bow, twist, lean: the back. k: how far what he holds is taken aside. The feet stay where they are.
    const body = (drop, forward, bow, twist, lean, head, k = 1) => {
      d.like(mine).hips(0, drop, forward).back(bow, twist, lean); d.turn('neck', head * 0.5, -twist * 0.35, 0).turn('Head', head * 0.5, -twist * 0.35, 0);
      for (const f of ['R', 'L']) d.foot(f, feet[f], 0, 0, 0, [f === 'R' ? -0.32 : 0.30, 0.1, 1]);
      const a = ASIDE[kind]; if (a && k > 0) d.hold('R', [a[0][0], a[0][1] + drop, a[0][2] + forward], a[1], DOWN_R); return d;
    };
    const end = (keys, whole, marks) => ({ ...film([...keys, [whole, mine]], whole), marks });

    // Thrown. The left shoulder goes back with the hand against the ribs, waits, then everything behind the open palm.
    const back = body(-0.05, -0.05, -3, 26, 2, -4).push('L', [0.30, 1.10, 0.02], [0.1, 0.1, 1], [0.1, 0.95, 0.25], [0.55, -0.35, -0.8]).key(), more = body(-0.075, -0.075, -4, 31, 3, -6).push('L', [0.31, 1.09, -0.03], [0.1, 0.1, 1], [0.1, 0.95, 0.25], [0.55, -0.35, -0.8]).key();
    const out = body(-0.085, 0.10, 11, -30, -2, -10).push('L', [0.03, 1.27, 0.74], [0, 0.02, 1], [0.12, 1, 0.1], OUT_L).key(), held = body(-0.075, 0.085, 9, -27, -2, -8).push('L', [0.04, 1.30, 0.70], [0, 0.05, 1], [0.12, 1, 0.02], OUT_L).key();
    set.add(`cast_throw_${kind}`, end([[0, back], [0.16, back], [0.34, more], [0.43, out, 'hit'], [0.66, held]], 1.1, { go: 0.42, end: 0.7 }), FPS);

    // Pressed into the ground, with all of his weight on it.
    const low = body(-0.24, 0.02, 30, -8, 0, -14).push('L', [0.16, 0.70, 0.44], [0, -1, 0.1], [0, 0.1, 1], OUT_L).key(), down = body(-0.43, 0.05, 46, -12, 0, -24).push('L', [0.13, 0.05, 0.50], [0, -1, 0.02], [0.05, 0.05, 1], OUT_L).key(), press = body(-0.45, 0.06, 49, -12, 0, -12).push('L', [0.13, 0.035, 0.50], [0, -1, 0.02], [0.05, 0.05, 1], OUT_L).key();
    const lift = body(-0.12, 0.0, -4, 6, 0, -8).push('L', [0.22, 1.42, 0.40], [0, -0.7, 0.6], [0, 0.6, 0.8], OUT_L).key();
    set.add(`cast_down_${kind}`, end([[0, lift], [0.15, lift], [0.28, low], [0.42, down, 'hit'], [0.72, press]], 1.35, { go: 0.42, end: 0.78 }), FPS);

    // Drawn over himself: the palm goes past his eyes, and takes something with it.
    const chest = body(-0.03, -0.01, 4, 10, 0, 10, 0.6).push('L', [0.12, 1.30, 0.26], [0, 0, -1], [-0.8, 0.5, 0], OUT_L).key(), face = body(-0.06, -0.02, 9, 4, 0, 16).push('L', [0.03, 1.60, 0.20], [0, -0.05, -1], [-0.55, 0.85, 0], [0.9, -0.3, 0.1]).key(), past = body(-0.07, -0.01, 12, -6, 0, 20).push('L', [-0.10, 1.40, 0.24], [0.2, 0, -1], [-0.8, 0.35, 0.1], OUT_L).key();
    set.add(`cast_self_${kind}`, end([[0, chest], [0.14, chest], [0.40, face], [0.62, past]], 1.05, { go: 0.40, end: 0.62 }), FPS);

    // Closed on a bone, until it gives.
    const fist = body(-0.04, 0.01, 6, 12, 0, 8).push('L', [0.14, 1.26, 0.36], [-0.4, 0.4, -0.7], [-0.75, 0.35, 0.3], OUT_L).key(), crush = body(-0.08, 0.02, 13, 8, 0, 14).push('L', [0.12, 1.22, 0.33], [-0.4, 0.4, -0.7], [-0.75, 0.35, 0.3], OUT_L).key(), open = body(-0.05, 0.06, 5, -16, 0, -4).push('L', [0.10, 1.26, 0.58], [0, -0.75, 0.55], [0, 0.4, 0.9], OUT_L).key();
    set.add(`cast_bone_${kind}`, end([[0, fist], [0.18, fist], [0.44, crush], [0.52, open, 'hit'], [0.70, open]], 1.1, { go: 0.5, end: 0.74 }), FPS);
  }
}
