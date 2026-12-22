// People who stopped in the middle of something. They are painted from behind: all of them look towards the upper left, or towards the upper right when flipped.
// Nobody of a group ever looks another way than the others: what has no room is left out, never turned round.
import { shape } from './shapes.js';
export const gaze = (f) => [f ? 0.72 : -0.72, -0.69];
const NUDGE = [[0, 0], [0.22, 0.12], [-0.22, -0.12], [0, 0.35], [0.1, -0.35]];

const fits = (d, id, x, z) => { const q = shape(id); return d.clear(x, z, q.solid) && d.depth(x, z) > (d.abyss ? 0.3 : -0.4) && !d.bumps(x, z, q.foot, 0.3); };
// The whole group moves, step after step away from the way, until most of it has room.
function settle(d, list, x, z, f, side) {
  const [u, v] = gaze(f); let best = [x, z], most = -1;
  for (const [i, j] of [[0, 0], [0.35, 0], [0.7, 0], [0.35, -0.5], [1.05, 0], [0.7, 0.5], [1.4, -0.2], [0, -0.7], [1.05, -0.7], [1.75, 0]]) { const X = x + side * i, Z = z + j; let n = 0; for (const [id, a, b] of list) if (fits(d, id, X + u * a - v * b, Z + v * a + u * b)) n++; if (n > most) { most = n; best = [X, Z]; } if (n === list.length) break; }
  return best;
}
// list: [id, metres ahead (where they look), metres to the side, options]. (x, z): the middle of the group. Returns those who found their place.
export function folk(d, list, x, z, f, { side = 0, ...o } = {}) {
  if (side) [x, z] = settle(d, list, x, z, f, side);
  const [u, v] = gaze(f), out = []; out.x = x; out.z = z;
  for (const [id, a, b, q] of list) for (const [i, j] of NUDGE) {
    const p = d.set(id, x + u * a - v * b + i, z + v * a + u * b + j, { s: d.r.range(0.97, 1.05), gap: 0.35, hide: 40, flip: f, exact: true, ...o, ...q });
    if (p) { out.push(p); d.samples.push([p.x, p.z - 0.7, 6]); break; } // nothing planted later stands in front of them either
  }
  return out;
}
// Rows of people behind one another. rows: how many in each, the first one is in front. skip: [row, index] of the places left empty. Gives back where these places are.
export function rows(d, ids, counts, x, z, f, { step = 1.0, deep = 1.15, skip = [], ...o } = {}) {
  const [u, v] = gaze(f), list = [], free = [];
  counts.forEach((n, i) => { for (let j = 0; j < n; j++) { const b = (j - (n - 1) / 2) * step + (i % 2 ? step * 0.22 : 0), a = -i * deep; if (skip.some((s) => s[0] === i && s[1] === j)) free.push([a, b]); else list.push([d.r.pick(ids), a + d.r.range(-0.08, 0.08), b + d.r.range(-0.07, 0.07)]); } });
  const people = folk(d, list, x, z, f, o); return { people, x: people.x, z: people.z, empty: free.map(([a, b]) => ({ x: people.x + u * a - v * b, z: people.z + v * a + u * b })) };
}
