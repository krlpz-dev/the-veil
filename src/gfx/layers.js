import { SIN } from './camera.js';

// What lies on the ground all lies in the same plane: where two of them meet, the graphics card has nothing to choose by, and each pixel goes to one or the other as the eye moves. So whoever lies on somebody else is a hair nearer to the eye. Nothing moves in the picture.
const MOST = 0.004, STEP = 0.001;                         // metres towards the eye: all of them together, less than what separates the ground from the shadows laid over it; and one

// The ground that the lying part of a card covers: [x0, z0, x1, z1], or null when nothing of it lies.
export function lies(p, r) {
  if (p.wall !== undefined || r.hang) return null;
  const s = p.s || 1, k = p.flip ? -s : s, x = p.x + (r.dx || 0) * k, z = p.z + (r.dz || 0) * s, a = x - r.left * k, b = x + r.right * k, lean = (Math.abs(r.runs || 0) * Math.max(r.left, r.right) * s) / SIN;
  const up = r.flat ? (r.up * s) / SIN : 0, down = (r.down * s) / SIN; if (up + down <= 0) return null;
  return [Math.min(a, b), z - up - lean, Math.max(a, b), z + down + lean];
}
const meet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];

// cards: [[prop, rect], ...]. For each of them, how many metres nearer it is. What is painted flat is under the feet of what stands, the large under the small, and what stands further south is in front.
export function lifts(cards) {
  const list = cards.map(([p, r], i) => ({ p, r, i, at: lies(p, r) })).filter((c) => c.at), area = ({ at }) => (at[2] - at[0]) * (at[3] - at[1]), out = new Float32Array(cards.length); let top = 0;
  list.sort((a, b) => (b.r.flat ? 1 : 0) - (a.r.flat ? 1 : 0) || (a.r.flat ? area(b) - area(a) : a.p.z - b.p.z) || a.i - b.i);
  list.forEach((c, n) => { c.on = 0; for (let j = 0; j < n; j++) { const o = list[j]; if (o.p !== c.p && o.on >= c.on && meet(o.at, c.at)) c.on = o.on + 1; } top = Math.max(top, c.on); });
  const step = Math.min(STEP, MOST / Math.max(top, 1)); for (const c of list) out[c.i] = c.on * step;
  return out;
}
// The few that move are over all the others, and one over the other.
export const moving = (n) => MOST + 0.0003 + (n % 8) * 0.00015;

// Hedges are cut level: where two of them cross, one is a hair higher. walls: { path, t }. For each of them, which height it takes, 0 for most.
export function steps(walls) {
  const box = walls.map(({ path, t }) => { const xs = path.map((q) => q[0]), zs = path.map((q) => q[1]); return [Math.min(...xs) - t, Math.min(...zs) - t, Math.max(...xs) + t, Math.max(...zs) + t]; }), out = [];
  box.forEach((b, i) => { const taken = new Set(); for (let j = 0; j < i; j++) if (meet(b, box[j])) taken.add(out[j]); let k = 0; while (taken.has(k)) k++; out.push(k); });
  return out;
}
