import { Dummy, FPS, film } from './dummy.js';

// A bow, by somebody who has done nothing else. It hangs at the end of his left arm; then it goes up in front of him, his right hand takes the string back as far as his ear, and opens.
//   bow_waits   he stands there, the bow low, an arrow already across it       bow_draws   he shoots: LOOSE is when the hand opens
// Metres, x to his left, from between his feet. He stands sideways: his left shoulder is towards what he looks at.
export const DRAWS = 1.45, LOOSE = 1.02;
const LOW = [0.24, 0.9, 0.3], OUT = [0.16, 1.44, 0.62], NOCK = [0.1, 0.98, 0.26], STRING = [0.1, 1.44, 0.4], EAR = [-0.16, 1.53, 0.04], BACK = [-0.36, 1.5, -0.1];
export function draws(set, asset) {
  if (set.has('bow_waits') || !set.has('idle')) return; const d = new Dummy(asset), rest = d.from(set.get('idle'), 0).stand().key(), s = d.s, ball = Object.fromEntries(['L', 'R'].map((f) => [f, d.sole[f].ball.map((v) => v / s)]));
  const pose = (side, bow, lean, left, up, right) => {
    d.like(rest).hips(0, -0.03, 0).back(bow, -side, lean); d.turn('neck', 0, side * 0.6, 0).turn('Head', 0, side * 0.4, 0); for (const [f, k] of [['L', 1], ['R', -1]]) d.foot(f, [k * 0.13, ball[f][1], k * 0.12], 0, k * 22, 0, [k * 0.16, 0, 1]);
    d.hold('L', left, up, [0.8, -0.6, -0.1]).push('R', right, [0, 0.1, -1], [0.7, 0.05, 0.6], [-0.9, 0.25, -0.35]); return d.key();
  };
  const low = pose(16, 9, 0, LOW, [0.55, 0.75, 0.25], NOCK), low2 = pose(14, 11, 0.5, LOW, [0.55, 0.74, 0.28], NOCK); set.add('bow_waits', { ...film([[0, low], [1.9, low2, 'soft'], [3.8, low, 'soft']], 3.8), loop: true }, FPS);
  const up = pose(34, 1, 0, OUT, [0.12, 1, 0.06], STRING), full = pose(44, -3, 2, [0.14, 1.46, 0.66], [0.12, 1, 0.06], EAR), shot = pose(46, -3, 3, [0.15, 1.45, 0.67], [0.1, 1, 0.12], BACK);
  set.add('bow_draws', { ...film([[0, low], [0.4, up, 'soft'], [0.86, full, 'soft'], [LOOSE, full], [LOOSE + 0.05, shot, 'hit'], [1.2, shot], [DRAWS, low, 'soft']], DRAWS), marks: { at: LOOSE, end: DRAWS } }, FPS);
}
