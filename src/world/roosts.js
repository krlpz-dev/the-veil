import { PERCH } from '../data/perch.js';
import { clamp } from '../core/mathx.js';

// Where the crows are when he comes in: on the dead first, then on whatever is higher than the rest. They keep company.
// The harder something looks at him, the fewer of them there are, and past a certain weight of it there is none left anywhere.
export const LEAVE = 0.6;                                             // weight of the regard (0..1) from which no bird stays
const UP = 1 / Math.cos((42 * Math.PI) / 180), FLESH = /^(corpse|mule)/;   // metres up the picture -> metres up, for a camera that looks down by 42 degrees
const SIDE = 3.9, FAR = 6.5, SOON = 5;                                // metres from his way, sideways and in all; from where he comes in

// build: the place. free(x, z): can something stand there? seen(x, z): is it not hidden by a crown or a wall? -> [{ x, y, z, eats }]
export function roosts(build, weight, rng, free = () => true, seen = () => true) {
  const most = Math.round((1 - clamp(weight / LEAVE)) * rng.range(4.5, 8.5)); if (most < 1) return [];
  const way = (build.lanes || []).flat(), e = build.entry, all = [];
  const near = (x, z) => { let d = 99; for (const [a, b] of way) if (Math.abs(a - x) < SIDE) d = Math.min(d, Math.hypot(a - x, b - z)); return d < FAR && Math.hypot(x - e.x, z - e.z) > SOON; };
  const put = (x, y, z, worth, eats = false) => { if (near(x, z) && seen(x, z)) all.push({ x, y, z, eats, worth: worth + rng.range(0, 1.6) }); };
  const burns = (p) => (build.lights || []).some((l) => l.kind === 'camp' && Math.abs(l.x - p.x) < 2 && p.z - l.z > 0 && p.z - l.z < 3.4);
  for (const p of build.props || []) {
    if (p.id === 'cottage_burnt' && burns(p)) continue; const s = p.s || 1, k = p.flip ? -s : s, flesh = FLESH.test(p.id);
    if (p.wall === undefined && !p.y) for (const [dx, up] of PERCH[p.id] || []) put(p.x + dx * k, up * s * UP, p.z + 0.04, flesh ? 2.6 : 1.2, flesh);
    if (flesh) for (let i = 0; i < 5; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(0.55, 1.15) * s, x = p.x + Math.sin(a) * r * 1.2, z = p.z + 0.12 + Math.cos(a) * r; if (free(x, z)) put(x, 0, z, 2.4, r < 0.9); }
  }
  // a low wall is as good as a branch
  for (const w of build.solids || []) if (w.type === 'seg' && w.wall !== undefined && w.h > 0.55 && w.h < 1.7) { const l = Math.hypot(w.x2 - w.x1, w.z2 - w.z1); if (l > 0.9) { const t = rng.range(0.2, 0.8); put(w.x1 + (w.x2 - w.x1) * t, w.h, w.z1 + (w.z2 - w.z1) * t, 0.7); } }
  const got = [];
  while (got.length < most && all.length) {
    let best = -1, top = -1;
    all.forEach((c, i) => { let v = c.worth, room = 9; for (const g of got) { const d = Math.hypot(g.x - c.x, g.z - c.z) + Math.abs(g.y - c.y) * 0.5; room = Math.min(room, d); if (d < 2.6) v += 0.7; } if (room > 0.42 && v > top) { top = v; best = i; } });
    if (best < 0) break; const [c] = all.splice(best, 1); got.push({ x: c.x, y: c.y, z: c.z, eats: c.eats });
  }
  return got;
}
