// Gutters of molten metal. Nobody walks into one by himself; whoever is thrown against it does (src/game/hearths.js). They are drawn by src/gfx/molten.js.
//   marks.molten    [{ path: [[x, z]], w: half of its width, dry }]
import { exact as Math } from '../core/exact.js';
const r2 = (v) => Math.round(v * 100) / 100, BANK = 0.1;
export const WIDTH = 0.32;
export function gutter(d, path, { w = WIDTH, dry = false, lit = 1 } = {}) {
  const l = (d.marks.molten ||= []), i = l.length; l.push({ path: path.map(([x, z]) => [r2(x), r2(z)]), w, ...(dry && { dry: true }) });
  for (let k = 1; k < path.length; k++) { const [a, b] = [path[k - 1], path[k]]; d.bar(a[0], a[1], b[0], b[1], w + BANK, 0.2); d.solids.at(-1).molten = i; }
  if (!dry) for (let n = Math.max(1, Math.round(path.length / 7)), k = 0; k < n && lit; k++) { const [x, z] = path[Math.floor(((k + 0.5) / n) * path.length)]; d.light('embers', x, z, { y: 0.3, radius: 5, intensity: 1.05 * lit, color: [1, 0.36, 0.1] }); }
  return i;
}
// Along the way, on one side of it, for a few metres: there is room to go round both of its ends.
export function beside(d, u0, long, k, o) {
  const l = d.lanes[0], off = 1.24 + WIDTH + BANK + 0.12, path = []; for (let s = 0; s <= long; s += 0.6) { const q = d.at(u0 + s / l.total); if (s && path.length && q.z > path.at(-1)[1]) break; path.push([q.x + q.nx * k * off, q.z + q.nz * k * off]); }
  if (path.length < 5 || path.some(([x, z]) => d.depth(x, z) < 0.35 || d.exact(x, z) < off - 0.1 || d.bumps(x, z, WIDTH + BANK, 1) || d.keep.some((p) => Math.hypot(p[0] - x, p[1] - z) < p[2] + 0.5))) return null;
  return gutter(d, path, o);
}
