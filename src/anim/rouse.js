import { Dummy, FPS, film } from './dummy.js';

// Whoever drives the game out of the bushes. The stick is in his right hand, the horn hangs from the left one.
//   beats   he goes over a hedge with the stick: in, along, out, and he listens       sounds   the horn goes up to his mouth, he fills his chest, and he blows: BLOWN is when it is heard
// Metres, x to his left, from between his feet. The stick goes away from the hand along the second one.
export const SOUNDS = 2.9, BLOWN = 1.75, POKES = [0.62, 1.5, 3.3];
const LOW = [0.27, 0.92, 0.14], HANGS = [0, -1, 0.15], MOUTH = [0.07, 1.5, 0.2];
export function rouses(set, asset) {
  if (set.has('beats') || !set.has('idle')) return; const d = new Dummy(asset), rest = d.from(set.get('idle'), 0).stand().key(), s = d.s, ball = Object.fromEntries(['L', 'R'].map((f) => [f, d.sole[f].ball.map((v) => v / s)]));
  const up = ({ bow = 6, twist = 0, y = -0.03, head = [0, 0], wide = 0.13, step = 0.08 }) => { d.like(rest).hips(0, y, 0).back(bow, twist, 0); d.turn('neck', head[0] * 0.5, head[1] * 0.5, 0).turn('Head', head[0] * 0.5, head[1] * 0.5, 0); for (const [f, k] of [['L', 1], ['R', -1]]) d.foot(f, [k * wide, ball[f][1], k * step], 0, k * 14, 0, [k * 0.16, 0, 1]); return d; };
  const horn = (at = LOW) => d.push('L', at, [0, -0.3, 0.95], HANGS, [0.8, -0.5, -0.4]), stick = (at, to) => d.hold('R', at, to, [-0.85, -0.45, -0.3]);
  const pokes = (x, z, down, o) => { up(o); stick([-0.2 + x, 1.02, 0.34 + z], [0.12 + x * 0.6, -down, 1]); horn(); return d.key(); };
  const waits = pokes(0, -0.04, 0.35, { bow: 9, head: [6, 0] }), into = pokes(0.06, 0.18, 0.5, { bow: 19, twist: 14, head: [-4, 8] }), along = pokes(0.26, 0.16, 0.48, { bow: 20, twist: 24, head: [-4, 18] }), out = pokes(0.02, -0.08, 0.3, { bow: 8, twist: 4, head: [0, 4] }), hears = pokes(-0.04, -0.06, 0.34, { bow: 3, twist: -4, head: [-6, -26] });
  set.add('beats', { ...film([[0, waits], [POKES[0], into, 'hit'], [1.05, into], [POKES[1], along, 'hit'], [1.9, along], [2.4, out, 'soft'], [POKES[2], into, 'hit'], [3.8, into], [4.4, hears, 'soft'], [5.6, hears], [6.4, waits, 'soft']], 6.4), marks: { at: POKES }, loop: true }, FPS);
  const lifts = (bow, nod, y) => { up({ bow, twist: -8, y, head: [nod, 6] }); stick([-0.34, 0.95, 0.16], [-0.1, -0.9, 0.42]); return d.push('L', MOUTH, [-0.7, 0, -0.6], [0.1, 0.45, 0.9], [0.95, -0.15, 0.1]).key(); };
  const first = (() => { up({ bow: 4, twist: -4 }); stick([-0.34, 0.95, 0.16], [-0.1, -0.9, 0.42]); horn([0.24, 1.12, 0.3]); return d.key(); })(), raised = lifts(1, -6, -0.02), full = lifts(-7, -13, 0), blows = lifts(3, -16, -0.03), spent = lifts(8, -9, -0.05);
  set.add('sounds', { ...film([[0, rest], [0.45, first, 'soft'], [0.95, raised, 'soft'], [1.5, full, 'soft'], [BLOWN, blows, 'hit'], [2.45, spent, 'soft'], [SOUNDS, rest, 'soft']], SOUNDS), marks: { at: BLOWN, end: SOUNDS } }, FPS);
}
