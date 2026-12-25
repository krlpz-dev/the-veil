// The graves of an old man who has buried everybody he knew (src/game/strangers.js, Burier): a heap of earth each, a thin rod at its head and no name. All of them point the same way, like the hole he is digging.
//   buries(d, x, z, o)       one of them. flip: they slope the other way there      small: a shorter one     rod: false when something else stands at its head
//   row(d, p, side, n)       up to n of them behind somebody, away from the way and out into the woods     rng: always the same for one place
import { lerp } from '../core/mathx.js';
import { shape } from './shapes.js';

export const HEAD = [0.708, -0.559];                                          // metres, from the middle of a heap to its rod
const STEPS = [1.5, 1.32], FROM = [0.75, -1.75], OUT = 2.4, NEAR = 0.62, EARTH = { foret: 1, village: 0, falaises: 1, crypte: 1, cavernes: 1, greve: 0, camp: 0, domaine: 0, ville: 1, forges: 1, abbaye: 1, ruines: 2, cour: 2 };         // from one to the next, in a row and from row to row; where the first of them is; how far into the woods; how thick one is; the bare earth of each country

export function buries(d, x, z, { flip = false, small = false, rod = true, s = 1 } = {}) {
  const k = flip ? -1 : 1, how = { force: true, soft: true, exact: true, rot: 0 }; d.put(small ? 'mound_b' : 'mound', x, z, { s, flip, ...how }); d.splat.dab(x, z + 0.05, 1.05 * s, EARTH[d.node.biome] ?? 1, 0.85, d.noise, 1.3, k * -0.5);
  if (rod) d.put(rod === 'short' ? 'peg_b' : 'peg', x + HEAD[0] * k * s, z + HEAD[1] * s, { s: 1, flip, ...how });
}

export function rows(d, p, side, n, r) {
  const flip = side < 0, list = [];
  for (let j = 0; j < 6; j++) for (let i = 0; i < 6; i++) list.push([i, j]);
  list.sort((a, b) => a[0] + a[1] * 1.2 - b[0] - b[1] * 1.2); let done = 0;                                        // those next to him first
  for (const [i, j] of list) {
    if (done >= n) break; const x = p.x - side * (FROM[0] + i * STEPS[0] + r.range(-0.1, 0.1)), z = p.z + FROM[1] - j * STEPS[1] + r.range(-0.09, 0.09), out = -d.depth(x, z);
    if (out > (d.abyss ? -0.7 : OUT) || !d.clear(x, z, NEAR) || d.bumps(x, z, 0.72, 0.8) || d.props.length > d.limit - 24) continue;
    buries(d, x, z, { flip, small: r.chance(0.36), rod: r.chance(0.3) ? 'short' : true }); d.reserve(x, z, NEAR); d.guard({ x, z }, lerp(4.5, 2, Math.min(1, Math.max(0, out) / OUT))); done++;
  }
  return done;
}
// Would a hole that somebody digs here be in the way, or in something?
export const dug = (d, x, z, tight) => { const { foot } = shape('hole'); return d.depth(x, z) > 0.8 && d.clear(x, z, foot) && !d.bumps(x, z, foot, tight) && d.gap(x, z) > 0.75 * tight; };
