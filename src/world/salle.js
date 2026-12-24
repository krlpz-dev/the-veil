// The great hall of the castle of the scholars: a fire in the middle, the last of them round it, and books up to where the light ends. Nobody fights there.
// It has a sheet of pictures of its own (`erudits`), pale walls, and no night: what one sees by is the fire. What happens there: src/game/hall.js.
import { clamp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { slab } from './geom.js';
import { Splat } from './splat.js';

const HIGH = 6.4, T = 0.9, HALF = 6.3, DOOR = { w: 1.7, h: 2.7 };                    // metres: the walls, half the width of the hall, the small door by which one leaves

export function salle(node, meta) {
  const d = new Draft(node, meta, 18, 28), { r, b } = d, zn = b.minZ + 6.4, zs = b.maxZ - 5, k = r.sign(), F = { x: 0, z: zn + 6.2 }, out = k * 4.5;
  d.scene = 'salle'; d.abyss = true; d.limit = 140; d.pictures = 'erudits'; d.pale = 1; d.turn = 0; d.quiet = d.inside = true; d.mood = { night: 0.3, fog: [0.012, 0.011, 0.01], hue: [1.5, 1.04, 0.6], mist: 0.08, glow: 0.16, gaze: 0.85 };

  // 1. from the great door round the fire to the small one
  d.lane([[0, b.maxZ - 1.6, 1.6], [0, zs - 1, 1.6], [0, F.z + 4.6, 1.8], [k * 2.6, F.z + 2.4, 1.3], [k * 3.1, F.z - 0.6, 1.2], [out, zn + 2.6, 1.2], [out, zn, 0.9], [out, zn - 2, 0.9]]);
  d.entry = { x: 0, z: zs - 0.8, yaw: Math.PI }; const e = node.exits[0] || { next: 'solitude' }; d.exits.push({ x: out, z: zn - 0.9, r: 0.8, side: 'only', next: e.next, to: e.to });
  const L = d.field(); L.add(slab(0, (zn + zs) / 2, HALF, (zs - zn) / 2, 0, 0.05), 0.05); L.add(slab(out, zn - 1.2, 1.1, 1.8, 0, 0.1), 0.05); L.add(slab(0, zs + 1.4, 1.7, 2.4, 0, 0.1), 0.05); d.land(L, 0.04); d.reserve(0, d.entry.z, 1.4); d.reserve(out, zn + 0.6, 1);

  // 2. the walls. Those in front of us are only as high as a knee
  for (const [x0, x1] of [[-HALF, out - DOOR.w / 2], [out + DOOR.w / 2, HALF]]) d.wall([[x0, zn], [x1, zn]], { h: HIGH, t: T });
  d.arch(out, zn, 0, { w: DOOR.w, h: HIGH, t: T, crown: DOOR.h });
  for (const s of [-1, 1]) { d.wall([[s * (HALF + 0.35), zn - 0.45], [s * (HALF + 0.35), zs]], { h: HIGH, t: 0.7 }); d.wall([[s * (HALF + 0.35), zs], [s * 1.75, zs]], { h: 0.55, t: 0.6 }); }

  // 3. the fire, and those who sit round it, all on the side one does not pass by. The oldest is behind it: one sees him over the flames
  const on = { force: true, s: 1 }, sits = (id, x, z, flip) => d.put(id, F.x - k * x, F.z + z, { ...on, flip });
  d.put('hearth_round', F.x, F.z, { ...on, flip: false }); d.light('camp', F.x, F.z, { y: 0.45, radius: 8, intensity: 3.3, size: 1.35 });
  d.put('master', F.x, F.z - 2.5, { ...on, flip: k > 0, live: true }); d.marks.hall = { x: F.x, z: F.z - 2.5, flip: k > 0, to: { x: F.x + k * 1.25, z: F.z - 2.05 }, fire: { x: F.x, z: F.z } };
  sits('warmer', 1.15, 2.35, k < 0); sits('drinker', 2.75, 1.05, k > 0); sits('reader', 2.8, -0.95, k > 0); sits('learner', 1.75, -2.45, k < 0); sits('table_tea', 4.25, 1.9, k > 0); sits('sleeper', 4.9, -1.5, k > 0);

  // 4. what they have saved
  const face = zn + T / 2, hung = (id, x, y) => d.hang(id, k * x, face, 0, { force: true, y, s: 1, flip: false });
  [-5.35, -3.7, -2.05, -0.4, 1.25, 2.9].forEach((x, i) => { hung(i % 3 === 1 ? 'bookcase_b' : 'bookcase', x, 0); d.bar(k * x - 0.8, face + 0.1, k * x + 0.8, face + 0.1, 0.2, 2.7); });
  for (const x of [-4.5, -1.2, 2.1]) hung('window_pale', x, 3.2);
  const put = (id, x, z, o) => d.put(id, k * x, z, { gap: 0.35, hide: 60, s: 1, ...o });
  put('ladder_up', -1.2, zn + 1.3); put('writer', -4.4, zn + 2.3, { flip: k < 0 }); put('candle_stand', -5.4, zn + 2.9); put('books_high', -5.75, zn + 1.2); put('scrolls', -2.9, zn + 1.15); put('books_low', 0.4, zn + 1.2);
  put('table_books', -4.2, zs - 3.2, { flip: k > 0 }); put('bench_oak', -3.6, zs - 2, { flip: k > 0 }); put('books_high', -5.7, zs - 1.4);
  put('book_stand', 4.6, zs - 1.7, { flip: k < 0 }); put('bookshelf', 5.0, zs - 4.4, { flip: false }); put('desk', 5.2, F.z + 1.2, { flip: k < 0 }); put('mat', 5.2, F.z - 0.8, { flip: k < 0 }); put('scrolls', 5.8, F.z - 2.2); put('books_low', -5.6, F.z + 0.4);
  for (const s of [-1, 1]) for (const z of [zs - 0.6, F.z + 3.4]) d.put('pillar', s * 5.8, z, { ...on, flip: false });
  for (const p of d.props) if (p.id === 'candle_stand') d.light('candles', p.x, p.z, { y: 1.72, radius: 3.4, intensity: 0.8 });
  { const x = out - k * 1.55, z = face + 0.2; d.hang('sconce', x, face + 0.06, 0, { force: true, y: 1.5, s: 1.3, flip: false }); d.light('torch', x, z, { y: 2.24, radius: 4.4, intensity: 1 }); }       // the way out

  // 5. flagstones, worn where one walks
  const { noise, A } = d; d.splat = new Splat(d.b, 4).fill((x, z, o) => { const n1 = noise(x, z, 2.2), t = 1 - smoothstep(0.7, 1.7, A.at(x, z) + n1 * 0.3); o[0] = clamp(t * 0.05); o[1] = 0; o[2] = clamp(smoothstep(0.45, 0.9, n1) * 0.08); o[3] = 1 - o[0] - o[2]; });
  return d;
}
