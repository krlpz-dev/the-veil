// The inside of the tower of the abbey, one floor of it (src/game/belfry.js): a round room, the stairs one has come up by, a chest, and the stairs that go on. Under the bells there are none.
//   marks.belfry { floor, last, chest: { x, z } }
import { exact as Math } from '../core/exact.js';
import { hash, makeRng } from '../core/rng.js';
import { FLOORS } from '../data/dungeons.js';

const r2 = (v) => Math.round(v * 100) / 100, HALF = 1.3, ROOM = 4.3;                // half of a stair; the room, metres from its middle
export const SIZE = [11.4, 19, 19];
export const LITTER = { large: ['beams', 'crates', 'rubble_a'], foot: ['rubble_b', 'books_burnt', 'bucket', 'bones', 'rubble_b'], lows: ['rubble_b', 'bones', 'books_burnt'] };

export function digs(d) {
  const { b, node } = d, floor = node.deep || 1, m = floor % 2 ? 1 : -1, e = node.exits[0], last = floor >= FLOORS.length, zi = b.maxZ - 5.2, zc = zi - 1.4 - ROOM, ex = -m * 1.9, ox = m * 1.7; d.boxes = [[ex - HALF, zc + 2, ex + HALF, b.maxZ - 0.4]]; d.rounds = [{ x: 0, z: zc, r: ROOM }]; d.nook = null; d.bend = null; d.doors = []; d.plain = true;
  if (!last) d.boxes.push([ox - HALF, b.minZ + 0.4, ox + HALF, zc - 2]); d.entry = { x: ex, z: zi, yaw: Math.PI };
  if (!last) d.exits.push({ x: ox, z: b.minZ + 3.2, r: 1.3, side: 'trail', next: e.next, to: e.to, trail: true }); d.exits.push({ x: ex, z: b.maxZ - 2.2, r: 1.2, side: 'back', next: e.next, to: e.to, back: true, out: [0, 1] });
  d.lane(last ? [[ex, b.maxZ - 1.4, 1.1], [ex, zi, 1.1], [ex * 0.7, zc + 2, 1.1], [0, zc, 1.2], [ox * 0.4, zc - 2, 1.1]] : [[ex, b.maxZ - 1.4, 1.1], [ex, zi, 1.1], [ex * 0.6, zc + 1.6, 1.1], [ox * 0.5, zc - 1, 1.1], [ox, zc - 3.6, 1.1], [ox, b.minZ + 1.4, 1.1]]);
  d.hall = { x0: -ROOM, x1: ROOM, z0: zc - ROOM, z1: zc + ROOM }; d.tower = { floor, last, m, zc }; const C = { x: 0, z: zc, r: ROOM - 0.2, side: -m }; d.clearings.push({ x: 0, z: zc, r: ROOM }); return C;
}

export function run(d, C, splat) {
  const { floor, last, m, zc } = d.tower, v = makeRng(hash(d.node.seed, 1901)), here = { exact: true, over: true, gap: 0.05, hide: 90, force: true }, chest = last ? { x: 0, z: r2(zc - ROOM + 1.15) } : { x: r2(-m * 2.1), z: r2(zc - 2.15) };
  d.marks.belfry = { floor, last, chest }; d.reserve(chest.x, chest.z, 1.1); d.landmark = { ...chest }; splat.dab(0, zc, 3.4, 1, 0.5, d.noise, 1.2);
  for (const k of [-1, 1]) { const c = d.set('candles', chest.x + k * 0.95, chest.z - 0.1, { ...here, s: 0.85 }); if (c && (k > 0 || last)) d.light('candles', c.x, c.z + 0.15, { y: 0.55, radius: 4.6 + floor * 0.2, intensity: 0.95 + floor * 0.06 }); }
  const lamp = d.set('candelabra', -Math.sign(d.entry.x) * 3.2, zc + 1.6, { ...here, s: 0.95 }); if (lamp) { d.light('candles', lamp.x, lamp.z + 0.1, { y: 1.8, radius: 5.4, intensity: 1.05 }); d.lit = true; }
  // the higher one goes, the less has been taken away
  for (const [id, x, z, s] of [[['crates', 'firewood', 'trunk', 'book_desk', 'altar_stone'][floor - 1], m * 3.1, zc - 0.4, 0.9], [['bucket', 'monk_bed', 'books_burnt', 'books_burnt', 'books_burnt'][floor - 1], -m * 3.1, zc + 0.5, 0.9]]) d.set(id, x, z, { gap: 0.15, hide: 60, any: true, s, flip: x > 0 });
  if (last) for (const k of [-1, 1]) d.light('moon', k * 2.4, zc - 0.6, { radius: 3.4, intensity: 0.8 });
  const list = FLOORS[floor - 1].who; (d.marks.folks ||= []).push(...list.map((type, i) => { const a = list.length > 1 ? -1.1 + (2.2 * i) / (list.length - 1) : 0, R = 2.1; return { type, x: r2(Math.sin(a) * R + v.range(-0.2, 0.2)), z: r2(zc - 0.5 - Math.cos(a) * 1.1), group: 'floor', trigger: 'near', pose: 'stand', spread: 1.8, ...(type === 'garde' && { weapon: 'epee_rouillee' }), ...(type === 'ancien' && { weapon: 'epee_rouillee' }), ...(type === 'doyen' && { exact: true }) }; }));
}
