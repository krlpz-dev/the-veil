import { Dummy, FPS, film } from './dummy.js';

// She picks up what the sea has left behind (src/game/ai/ramasseuse.js). Made the first time one of them is there.
//   gleans   she bends down, feels about in the sand with her pincers, takes hold of something, looks at it, and lets it fall into the bag that hangs from her other hand
//   pinch    straight ahead, from the hip. When the jaws have closed on somebody she does not open them:
//   tugs     she leans back and pulls, with her whole weight, as one pulls a tooth
//   stacks   on her knees, sitting on her heels, one hand round something small that stands in front of her, the pincers just over the top of it (src/game/proud.js)        stacks_up   her head first
// Metres, x to her left, from between her feet. The iron goes away from the fist along the second one.
export const GLEANS = 4.6, TAKES = 1.72, DROPS = 3.16, STACKS = { ahead: 0.56, up: 1.5 };                       // seconds; metres from her to the middle of it
const OUT = [-0.6, -0.45, -0.65], BAG = [0.65, -0.4, -0.65], DOWN = [0, -1, 0.1];

export function gleans(set, asset) {
  if (set.has('gleans') || !set.has('idle_t')) return;
  const d = new Dummy(asset), { s } = d, stance = d.from(set.get('idle_t'), 0).stand().key(), sole = { R: d.sole.R.ball.map((v) => v / s), L: d.sole.L.ball.map((v) => v / s) };
  // her hips, her back, where she looks, and her feet: [x, z, how far its heel is up]
  const body = ([x, y, z], { tilt = 0, bow = 0, twist = 0, lean = 0, nod = 0, look = 0 }, R = [-0.13, 0.03, 0], L = [0.14, 0.1, 0]) => {
    d.like(stance); d.p[0] = x * s; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); d.turn('neck', nod * 0.45, look * 0.45, 0).turn('Head', nod * 0.55, look * 0.55, 0);
    d.foot('R', [R[0], sole.R[1], R[1]], R[2], -14, 0, [-0.2, 0, 1], 0.2).foot('L', [L[0], sole.L[1], L[1]], L[2], 14, 0, [0.2, 0, 1], 0.2); return d;
  };
  const iron = (p, to) => d.hold('R', p, to, OUT), bag = (p, to = DOWN) => d.push('L', p, [-1, 0, 0.15], to, BAG);

  // --- what she does all day long. Her back does not go quite straight any more.
  const stoops = (k = 0) => { body([0, 0.945, -0.04], { tilt: 5, bow: 14 + k, nod: 24, look: 3 * k }); iron([-0.25, 0.80, 0.20], [0.08, -1, 0.34]); bag([0.27, 0.80, 0.16]); return d.key(); };
  const bent = (x, z, { y = 0.425, k = 0, look = 0 } = {}) => { body([-0.01, 0.835 + k, -0.20], { tilt: 27, bow: 47 - k * 60, twist: x * 26, lean: 3, nod: -4, look }); iron([x, y, z], [-x * 0.35 - 0.03, -1, 0.16]); bag([0.25, 0.56, 0.27]); return d.key(); };
  const goes = (() => { body([0, 0.885, -0.13], { tilt: 15, bow: 33, twist: -3, nod: 6 }); iron([-0.20, 0.60, 0.36], [0.03, -1, 0.24]); bag([0.26, 0.68, 0.24]); return d.key(); })();
  const looks = (k) => { body([0, 0.905, -0.10], { tilt: 11, bow: 27 - k, twist: -4, lean: -2, nod: 5 + k * 2, look: -5 }); iron([-0.13, 0.93, 0.36], [0.22, 0.42, 0.66]); bag([0.25, 0.70, 0.22]); return d.key(); };
  const over = (dip) => { body([0.01, 0.925, -0.07], { tilt: 8, bow: 22, twist: 9, nod: 17, look: 15 }); iron([-0.14, 1.06 - dip, 0.35], [0.88, -0.46, 0.04]); bag([0.17, 0.88 + dip * 0.4, 0.33]); return d.key(); };
  const a = stoops(), low = bent(-0.17, 0.44), left = bent(-0.02, 0.52, { look: 6 }), right = bent(-0.25, 0.47, { look: -8 }), takes = bent(-0.12, 0.49, { y: 0.415 }), tugs = bent(-0.12, 0.47, { y: 0.47, k: 0.02 });
  set.add('gleans', { ...film([[0, a], [0.32, goes, 'soft'], [0.66, low], [0.92, left], [1.24, right], [1.54, takes], [TAKES, takes], [1.86, tugs, 'hit'], [2.32, looks(0)], [2.66, looks(1)], [3.02, over(0)], [DROPS, over(0.045), 'hit'], [3.36, over(0.01)], [3.92, stoops(1.5)], [GLEANS, a]], GLEANS), marks: { takes: TAKES, drops: DROPS, end: GLEANS } }, FPS);

  // --- what she has made of them
  const l1 = d.M.L.l1 / s, l2 = d.M.L.l2 / s, KNEE = 0.075;
  const knelt = ({ y = l1 + KNEE - 0.17, z = -0.19, tilt = 6, bow = 22, twist = 0, lean = 0, nod = 24, look = 0, step = null }) => {
    d.like(stance); d.p[0] = 0; d.p[1] = y * s; d.p[2] = z * s; d.fk().turn('Hips', tilt, 0, 0).back(bow, twist, lean); d.turn('neck', nod * 0.45, look * 0.45, 0).turn('Head', nod * 0.55, look * 0.55, 0);
    for (const [f, k] of [['R', -1], ['L', 1]]) { if (step?.[f]) d.foot(f, step[f], 0, k * 12, 0, [k * 0.25, 0.1, 1]); else d.foot(f, [k * 0.15, 0.035, z - 0.02 - l2 * 0.72], 62, k * -6, 0, [k * 0.24, -0.9, 0.7], 0.25); } return d;
  };
  const round = (o, dip = 0) => { knelt(o); iron([-0.21, 0.62 - dip, 0.35], [0.63, -0.42, 0.64]); d.push('L', [0.33, 0.27, 0.56], [-1, 0.05, -0.1], [0.05, 0.3, 1], [0.8, -0.4, -0.45]); return d.key(); };
  const near = round({}), breath = round({ bow: 20.4, nod: 25 }, -0.008), up = round({ bow: 15, nod: -16, look: 4 }, -0.01), sees = round({ bow: 12, nod: -20, look: 5 }, -0.03);
  const foot = (() => { knelt({ y: 0.66, z: -0.10, tilt: 10, bow: 30, twist: 10, nod: -14, step: { L: [0.15, sole.L[1], 0.16] } }); iron([-0.30, 0.66, 0.34], [0.10, -0.25, 1]); d.push('L', [0.24, 0.60, 0.26], [0, -1, 0], [-0.3, 0, 1], [0.7, 0.1, -0.7]); return d.key(); })();
  const stands = (() => { body([0, 0.88, -0.06], { tilt: 8, bow: 20, twist: 6, nod: -8 }, [-0.14, -0.16, 20], [0.14, 0.14, 0]); iron([-0.29, 0.90, 0.28], [0.14, -0.25, 1]); bag([0.30, 0.82, 0.16]); return d.key(); })();
  set.add('stacks', { ...film([[0, near], [1.9, breath], [3.8, near]], 3.8), loop: true }, FPS); set.add('stacks_up', { ...film([[0, near], [0.3, up], [0.6, sees], [1, foot], [1.26, stands], [STACKS.up, stance]], STACKS.up), marks: { end: STACKS.up } }, FPS);

  // --- somebody
  const draws = (() => { body([-0.02, 0.865, -0.09], { tilt: 4, bow: 11, twist: -31, nod: -4, look: 24 }, [-0.17, -0.20, 0], [0.13, 0.14, 0]); iron([-0.33, 0.99, -0.05], [0.20, 0.05, 1]); d.push('L', [0.30, 0.94, 0.30], [-0.5, -0.5, 0.4], [0.1, -0.8, 0.5], BAG); return d.key(); })();
  const shuts = (k, { pull = 0, x = 0 } = {}) => { body([0.01, 0.80 + pull * 0.2, 0.13 - pull], { tilt: 7 - pull * 40, bow: 18 - pull * 90, twist: 25 - pull * 60, lean: x * 40, nod: -10 + pull * 40, look: -14 }, [-0.17, -0.36, 38], [0.12, 0.36, 0]); iron([-0.03 + x, 1.10 + k, 0.70 - pull], [0.02 - x, -0.03 + pull * 0.4, 1]); d.push('L', [0.40, 0.74 + pull, -0.16 - pull], [-0.8, -0.1, -0.4], [0.18, -1, -0.12], BAG); return d.key(); };
  const opens = (() => { body([0, 0.90, -0.03], { tilt: 4, bow: 11, twist: -6, nod: 2 }, [-0.14, -0.10, 0], [0.13, 0.16, 0]); iron([-0.26, 0.98, 0.26], [0.18, -0.30, 1]); bag([0.29, 0.84, 0.14]); return d.key(); })();
  const hit = shuts(0), WIND = 0.52, HIT = 0.6, SHUT = 0.7, END = 1.6;
  set.add('pinch', { ...film([[0, stance], [0.34, draws, 'soft'], [WIND, draws], [SHUT, hit, 'hit'], [0.98, shuts(-0.01, { pull: 0.03 })], [1.28, opens], [END, stance]], END), marks: { wind: WIND, hit0: HIT, hit1: 0.74, end: END } }, FPS);
  const back = shuts(0.02, { pull: 0.11, x: 0.03 }), side = shuts(0, { pull: 0.09, x: -0.05 });
  set.add('tugs', { ...film([[0, hit], [0.24, back, 'hit'], [0.52, shuts(-0.01, { pull: 0.03 })], [0.80, side, 'hit'], [1.10, hit]], 1.1), loop: true }, FPS);
}
