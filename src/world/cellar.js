// Under the trapdoor of a burnt house (scenes.village.js: dormeurs): one very large cellar, and the whole village lying on its floor, side by side. Some of them breathe.
// It is dug like the crypts (crypte.js), and nothing of the crypts is in it. One way down, which is also the way up; what they had hidden is at the other end.
//   marks.sleepers   { lying: [[x, z, yaw]] everybody who is on the floor, dead or not, chest: { x, z } }
import { exact as Math } from '../core/exact.js';
import { villager } from '../data/wear.js';

export const SIZE = [15.4, 32, 32], LITTER = { large: ['barrel', 'crates', 'barrel'], foot: ['blankets', 'bowls', 'bag', 'shoes', 'bundle'], lows: ['bowls', 'shoes', 'bowls', 'bones'] };
const HALF = 1.35, WIDE = 5.5, AISLE = 0.62, ROW = 1.5, NEXT = 1.42, CLEAR = 0.92;   // half of the way in, of the cellar; half of what is left free to walk; metres from a row to the next, from one of them to the next; how near their middles can be
const ALIVE = 13, BACK = 0.73, TOWARDS = 2.6;                                           // how many breathe; how far behind his feet the middle of somebody lying is; how near to the aisle they are
const r2 = (v) => Math.round(v * 100) / 100;

export function digs(d) {
  const { r, b, node } = d, m = r.sign(), boxes = (d.boxes = []); d.rounds = []; d.nook = null; d.plain = true; d.mood = { near: 1, glow: 0.85, night: 0.34 }; const ex = m * r.range(1.6, 2.6), zi = b.maxZ - 5.6, zs = zi - 1.5, zn = b.minZ + 3.4, e = node.exits[0], zc = (zs + zn) / 2;
  boxes.push([ex - HALF, zs - HALF, ex + HALF, b.maxZ - 0.4], [-WIDE, zn, WIDE, zs]); d.entry = { x: ex, z: zi, yaw: Math.PI }; d.exits.push({ x: ex, z: b.maxZ - 2.4, r: 1.3, side: 'back', next: e.next, to: e.to, back: true, out: [0, 1] });
  const x1 = -m * r.range(1.4, 2.6), x2 = m * r.range(0.6, 2.4), h = zs - zn; d.lane([[ex, b.maxZ - 1.6, 1.1], [ex, zi, 1.1], [ex, zs - 0.6, 1], [x1, zs - h * 0.33, 0.8], [x2, zs - h * 0.64, 0.8], [-m * 0.4, zn + 2.6, 1], [-m * 0.4, zn + 2.2, 1]]);
  d.hall = { x0: -WIDE, x1: WIDE, z0: zn, z1: zs }; d.doors = []; d.bend = null; d.way = { m, zs, zn }; const C = { x: 0, z: zc, r: 4.6, side: m }; d.clearings.push({ x: 0, z: zc, r: 4.6 }); return C;
}

export function run(d, C, splat) {
  const { r } = d, { m, zs, zn } = d.way, cx = -m * 0.4, here = { exact: true, over: true, gap: 0.05, hide: 90 }, chest = { x: r2(cx), z: r2(zn + 1.05), flip: m > 0 };
  d.reserve(chest.x, chest.z, 1.2); d.landmark = { x: chest.x, z: chest.z }; d.alone(chest.x, chest.z, 0.8); for (const k of [-1, 1]) for (const q of [0.3, 0.72]) d.put('vault_pillar', k * 3.35, zs + (zn - zs) * q, { ...here, s: 1.02, flip: k < 0, force: true });
  // who lies there: in rows, their feet to the wall or to the middle, as close as people lie when they are afraid
  const lying = [], all = []; for (let z = zn + 1.7, i = 0; z < zs - 0.7; z += ROW, i++) for (let x = -WIDE + 0.9 + (i % 2) * NEXT * 0.5; x < WIDE - 0.7; x += NEXT) {
    const X = x + r.range(-0.12, 0.12), Z = z + r.range(-0.14, 0.14), yaw = (r.chance(0.5) ? 1 : -1) * 0.89 + (r.chance(0.5) ? Math.PI : 0) + r.range(-0.15, 0.15), off = d.toLane(X, Z); const tips = [-0.75, 0.75].map((k) => d.toLane(X + Math.sin(yaw) * k, Z + Math.cos(yaw) * k)); if (Math.min(off, ...tips) < AISLE || Math.hypot(X - chest.x, Z - chest.z) < 1.7 || Math.hypot(X - d.entry.x, Z - d.entry.z) < 3) continue;
    if (d.props.some((p) => p.id === 'vault_pillar' && Math.hypot(p.x - X, p.z - Z) < 0.95) || all.some((q) => Math.hypot(q.x - X, q.z - Z) < CLEAR)) continue; all.push({ x: X, z: Z, yaw, off });
  }
  const near = r.shuffle(all.filter((q) => q.off < TOWARDS)), alive = new Set(); for (const gap of [2.3, 1.6, 0]) for (const q of near) if (alive.size < ALIVE && !alive.has(q) && ![...alive].some((p) => Math.hypot(p.x - q.x, p.z - q.z) < gap)) alive.add(q);
  let eyes = true; for (const q of [...all].sort((a, b) => Math.abs(a.z - C.z) - Math.abs(b.z - C.z))) {
    lying.push([r2(q.x), r2(q.z), r2(q.yaw)]); if (!alive.has(q)) { const id = r.chance(0.12) ? 'blankets' : 'corpse_lying'; d.put(id, q.x, q.z + 0.2, { ...here, s: r.range(0.94, 1.04), flip: r.chance(0.5), force: true }); continue; }
    d.spawns.push({ type: 'gueux', x: r2(q.x + Math.sin(q.yaw) * BACK), z: r2(q.z + Math.cos(q.yaw) * BACK), yaw: r2(q.yaw), group: 100 + d.spawns.length, trigger: 'sight', weapon: '', pose: 'lie', sleeps: 1, look: villager(r), ...(eyes && { eyes: 1 }) }); eyes = false;
  }
  // three flames, for all of them: at the foot of the way up, half way, and beside the chest
  const lamp = d.set('candles', d.entry.x + m * 0.95, zs + 0.5, { s: 0.9, gap: 0.05, hide: 60, exact: true, force: true }); if (lamp) { d.light('candles', lamp.x, lamp.z + 0.1, { y: 0.55, radius: 5.4, intensity: 1.05 }); d.lit = true; }
  const end = d.set('candles', chest.x - m * 1.25, chest.z - 0.1, { s: 0.75, gap: 0.05, hide: 60, exact: true, force: true }); if (end) d.light('candles', end.x, end.z + 0.15, { y: 0.5, radius: 4.2, intensity: 0.8 });
  const q = d.lanes[0][Math.floor(d.lanes[0].length * 0.52)], half = d.set('candles_2', q[0] + m * 0.75, q[1], { s: 0.8, gap: 0.02, hide: 60, exact: true, force: true }); if (half) d.light('candles', half.x, half.z + 0.12, { y: 0.5, radius: 5, intensity: 0.95 });
  splat.dab(0, C.z, 4, 1, 0.5, d.noise, 1.2); d.marks.sleepers = { lying, chest };
}
