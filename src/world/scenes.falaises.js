// The cliffs: what people have left along the edge. Nobody comes here any more to look at the sea.
// faces: 'mer' when the clearing opens on the sea side, 'terre' when it is against the rock. form: the only plan it goes with (falaises.js).
import { exact as Math } from '../core/exact.js';
import { arc, clipped, line } from './masonry.js';
import { camp } from './camps.js';
import { folk } from './folk.js';
import { STACKS } from '../anim/glean.js';
import { hash, makeRng } from '../core/rng.js';
import { picker } from '../data/wear.js';
import { onWall, page, stash } from './scenes.foret.js';

const COATS = ['coat_stone', 'coat_stone_b', 'coat_stone_c', 'coat_stone_d'];
// The points of the edge near the clearing, over the sea, the best first. less(p): what one would rather do without.
const brink = (d, C, less = () => 0, reach = 1.7) => d.rim.filter((p) => Math.abs(p.z) < d.L / 2 - 4 && d.up(p.x + p.nx * 0.6, p.z + p.nz * 0.6) < -0.2 && Math.hypot(p.x - C.x, p.z - C.z) < C.r * reach).map((p) => ({ p, v: Math.hypot(p.x - C.x, p.z - C.z - 0.5) * 0.3 + less(p) })).sort((a, b) => a.v - b.v).map((q) => q.p);
// Just behind a point of the edge, m metres from it.
const back = (p, m, along = 0) => [p.x - p.nx * m - p.nz * along, p.z - p.nz * m + p.nx * along];
const bare = (d, splat, x, z, r = 1.3, k = 0.75) => splat.dab(x, z, r, 1, k, d.noise, 1.3);

export const SCENES = {
  // Two men wide. Somebody comes the other way, and he does not slow down (Brain.passes).
  sentier: { form: 'corniche', kinds: ['embuscade'], run(d, C) {
    const l = d.lanes[0], p = d.first('cairn', [[C.x + C.side * C.r * 0.5, C.z - C.r * 0.3], [C.x + C.side * C.r * 0.6, C.z]], { s: 0.95, gap: 0.3, hide: 40 }); d.landmark = p || { x: C.x, z: C.z };
    const road = []; for (let s = l.total * 0.9; s > 0.5; s -= 1) { const q = d.at(s / l.total); if (q.z > d.entry.z + 0.5) break; road.push([Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]); } d.marks.passer = road;      // he goes out by where one comes in
  } },
  // Bare rock, a chest, and those who go round it. On that ground nothing grows and nobody has walked away: game/plateau.js.
  plateau: { form: 'plateau', faces: 'terre', kinds: [], run(d, C, splat) {
    const { r } = d, { x, z } = C, R = 5.2, flip = r.chance(0.5), step = d.node.step ?? 5, n = step < 4 ? 5 : step < 7 ? 6 : 7, a0 = r.range(0, 6.28), bed = [];
    d.landmark = { x, z }; d.marks.plateau = { x: +x.toFixed(2), z: +z.toFixed(2), r: R, chest: { x: +x.toFixed(2), z: +(z - 0.2).toFixed(2), flip } }; d.alone(x, z - 0.2, 0.9); d.light('moon', x, z, { radius: 7.5, intensity: 0.85, far: true });
    splat.dab(x, z, R * 1.12, 2, 1, d.noise, 1.1); splat.dab(x, z, R * 0.8, 1, 0.45, d.noise, 1.5);
    for (const [a, q] of [[0.7, 3.9], [2.9, 3.2], [4.7, 4.1]]) { const u = x + Math.sin(a0 + a) * q, v = z + Math.cos(a0 + a) * q, p = d.put('corpse_lying', u, v, { s: 1, gap: 0.2, hide: 40 }); if (p) { bed.push(p); d.decal('stain', p.x, p.z + 0.05, 1.7, { alpha: 0.8 }); } }
    for (let k = 0; k < n; k++) { const a = a0 + (k / n) * 6.28 + r.range(-0.2, 0.2), q = [2.1, 3.9, 3][k % 3] + r.range(-0.15, 0.15); d.spawns.push({ type: k % 3 === 1 ? 'frais_f' : 'frais', x: +(x + Math.sin(a) * q).toFixed(2), z: +(z + Math.cos(a) * q).toFixed(2), yaw: +(a + 1.57).toFixed(2), group: k, trigger: 'near', weapon: null, pose: 'stand', ...(k % 3 !== 0 && { weak: true }), rounds: { x: +x.toFixed(2), z: +z.toFixed(2), r: +q.toFixed(2), v: +r.range(0.5, 0.75).toFixed(2) } }); }
    d.reserve(x, z, R); d.alone(x, z, R - 0.4);
  } },
  // A rope over the edge from an old windlass, and something heavy at the end of it: game/winch.js. up: whoever turns it looks at the sea.
  treuil: { form: 'bord', faces: 'mer', kinds: [], run(d, C, splat) {
    const hidden = (x, z) => { let n = 0; for (let t = 0.2; t < 3.2; t += 0.3) if (d.F.at(x, z + t) < 0.05) n++; return n; }, r2 = (v) => +v.toFixed(2); let best = null, most = 1e9;
    for (const p of brink(d, C, () => 0, 2.4)) for (const turn of [0, -0.3, 0.3, 0.6, -0.6]) {
      const a = Math.atan2(p.nx, p.nz) + turn, ux = Math.sin(a), uz = Math.cos(a), on = (o, v) => [p.x + ux * o - uz * v, p.z + uz * o + ux * v]; if (Math.abs(ux) < 0.5 || uz < -0.45) continue; const deep = (o, v) => d.depth(...on(o, v)), hang = on(0.5, 0); if (d.F.at(...hang) < 0.25) continue;
      const room = Math.min(deep(-1.15, 0.7), deep(-1.15, -0.7), deep(-1.95, 0) - 0.35), side = deep(-0.75, 1.75) > deep(-0.75, -1.75) ? 1 : -1, lay = deep(-0.75, side * 1.75); if (room < 0.1 || lay < 0.4 || deep(-0.45, -side * 1.2) < 0.1) continue;
      const v = hidden(...hang) * 0.8 + Math.hypot(p.x - C.x, p.z - C.z) * 0.25 + Math.abs(turn) + (uz < 0 ? -uz * 3 : 0); if (v < most) { most = v; best = { p, ux, uz, on, hang, side }; }
    }
    if (!best) { d.landmark = { x: C.x, z: C.z }; return; } const { p, ux, uz, on, hang, side } = best, at = (o, v) => { const [x, z] = on(o, v); return { x: r2(x), z: r2(z) }; }, w = at(-1.15, 0); d.landmark = w;
    d.marks.winch = { ...w, u: [+ux.toFixed(4), +uz.toFixed(4)], edge: { x: r2(p.x), z: r2(p.z) }, to: at(-1.95, 0), hang: { x: r2(hang[0]), z: r2(hang[1]) }, lay: at(-0.75, side * 1.75), climb: at(-0.45, -side * 1.2) }; const [a, b] = [at(-1.15, -0.5), at(-1.15, 0.5)]; d.bar(a.x, a.z, b.x, b.z, 0.3, 0.9);
    d.reserve(w.x, w.z, 1.1); d.reserve(...on(-2.1, 0), 0.7); d.reserve(...on(-0.75, side * 1.75), 0.75); d.alone(w.x, w.z, 1.3); d.alone(...on(-0.75, side * 1.75), 0.6); d.light('moon', w.x, w.z, { radius: 6, intensity: 1, far: true }); bare(d, splat, w.x, w.z, 1.9, 0.8); d.guard(w, 14);
    for (const [id, o, v] of [['bundle', -2.6, -side * 1.9], ['shoes', -1.6, -side * 1.7], ['blankets', -3, side * 1.5]]) { const [x, z] = on(o, v); d.put(id, x, z, { gap: 0.15, hide: 30 }); }
  } },
  // One board for each man the sea has kept. The last ones are for people who had never been on it.
  chapelle: { faces: 'terre', kinds: ['page', 'silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, w = 2.75, stands = (x, z) => { let n = 0; for (let k = -w; k <= w; k += 0.5) if (d.clear(x + k, z, 0.4) && d.depth(x + k, z) > -0.6) n++; return n; };      // against the rock, where the whole wall has room
    let x = C.x, z = C.z, most = -1; for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) { const u = C.x + s * C.r * (0.1 + i * 0.12), v = C.z + C.r * (0.15 - j * 0.12), n = stands(u, v) - Math.abs(d.toLane(u - s * w, v) - 0.9) * 0.4 - Math.abs(j - 2) * 0.1; if (n > most) { most = n; x = u; z = v; } }
    const o = { h: 2.75, t: 0.5, min: 0.6, edge: true, tall: true }, face = clipped(d, line(x - w, z, x + w, z), { ...o, ruin: 0.08 }); let a0 = x - 1, a1 = x + 1, wide = 0;
    for (const f of face) { const u = f.path[0][0], v = f.path.at(-1)[0]; if (v - u > wide) { wide = v - u; a0 = u; a1 = v; } } x = (a0 + a1) / 2;      // what stands of it, and its middle
    const m = { x: x - s * 0.3, z: z + 1.25 }; d.landmark = { x, z: z + 0.8 }; if (d.node.kind === 'page') page(d, C, splat, m);
    for (const u of [a0 + 0.05, a1 - 0.05]) clipped(d, line(u, z + 0.3, u, z + 2.3), { ...o, h: 1.7, ruin: 0.55 });
    const three = wide > 4.2, names = three ? ['plaques', 'plaques_b', 'plaques_new'] : ['plaques', 'plaques_new'], n = names.length, k = Math.min(1, (wide - 0.16) / (n * 1.68));      // read from left to right, the pale ones are the last
    names.forEach((id, i) => onWall(d, face, id, x + (i - (n - 1) / 2) * k * 1.74, [0.74, 0.82, 0.66][three ? i : i * 2], k, 2.2, { flip: false }));
    splat.dab(x, z + 1.3, 2.3, 3, 0.85, d.noise, 1.25); bare(d, splat, x, z + 2.6, 1.7, 0.5);
    for (const a of [-1.5, 1.3]) d.put(r.pick(['candles', 'candles_2']), x + a, z + 0.5, { gap: 0.1, s: 0.85, hide: 60 });
    if (!d.marks.page) { const c = d.put('candles', x - s * 0.2, z + 0.62, { gap: 0.1, s: 1, hide: 60 }); if (c) { d.light('candles', c.x, c.z + 0.2, { radius: 4.6, intensity: 1 }); d.lit = true; } }
    for (const [a, b] of [[1.2, 1.75], [1.4, 2.75]]) d.put('bench', x + s * a, z + b, { gap: 0.2, flip: s < 0, hide: 30 });
  } },
  // Somebody was watching the path. It has its back to the sea.
  vigie: { faces: 'mer', kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    for (const p of brink(d, C, (p) => (Math.abs(p.nx) < 0.5 ? 2 : 0) + Math.max(0, p.nz) * 1.5)) {
      const q = Math.sign(p.nx) || C.side, [x, z] = back(p, 0.8), t = d.set('spyglass', x, z, { s: 1.08, flip: q > 0, exact: true, gap: 0.3, hide: 40, any: true }); if (!t) continue;
      d.landmark = t; bare(d, splat, x - q * 0.5, z + 0.3); d.guard(t, 16); d.put('stool', x + p.nz * 0.2 - q * 0.75, z + 0.35, { gap: 0.1, hide: 40 }) || d.put('stool', x - q * 0.5, z - 0.6, { gap: 0.1, hide: 40 });
      d.put('blankets', x - q * 1.5, z - 0.75, { gap: 0.25, s: 0.9, flip: q > 0 }); d.put('bowls', x - q * 1.25, z + 0.75, { gap: 0.1 }); return;
    }
    d.landmark = { x: C.x, z: C.z };
  } },
  // A stake, a rope, the edge. What hangs at the other end is too far down.
  corde: { faces: 'mer', kinds: ['silence', 'solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const over = (p) => { let n = 0; for (let t = 0.3; t < 2.6; t += 0.3) if (d.F.at(p.x + Math.sign(p.nx) * 0.12, p.z + t) < 0.02) n++; return n; };      // how much of it the land would hide
    for (const p of brink(d, C, (p) => (Math.abs(p.nx) < 0.55 ? 6 : 0) + over(p) * 0.7)) {
      const q = Math.sign(p.nx), s = 1.12, x = p.x - q * 0.8 * s, t = d.set('rope_stake', x, p.z, { s, flip: q > 0, exact: true, gap: 0.3, hide: 40, any: true }); if (!t) continue;
      d.hang('rope_down', p.x + q * 0.07, p.z + 0.03, 0, { y: 0.02, s, force: true }); d.landmark = t; bare(d, splat, x - q * 0.2, p.z + 0.2, 1.15); d.guard(t, 16);
      d.put('bundle', x - q * 0.75, p.z - 0.7, { gap: 0.15, hide: 30 }); d.put('shoes', x - q * 0.7, p.z + 0.65, { gap: 0.1, hide: 30, s: 0.95 }); return;
    }
    d.landmark = { x: C.x, z: C.z };
  } },
  // Coats, folded, along the edge. A stone on each.
  manteaux: { idea: 'absents', faces: 'mer', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const R = d.rim, n = R.length, ok = (p) => p && Math.abs(p.z) < d.L / 2 - 4 && d.up(p.x + p.nx * 0.6, p.z + p.nz * 0.6) < -0.2; let best = null, most = -1e9;
    for (let i = 0; i < n; i++) { let v = 0, k = 0; for (; k < 6; k++) { const p = R[(i + k * 2) % n]; if (!ok(p)) break; v += 1.6 - Math.hypot(p.x - C.x, p.z - C.z) * 0.22 + Math.min(0, -p.nz) * 0.5; } if (k > 2 && v > most) { most = v; best = { i, k }; } }
    d.landmark = { x: C.x + C.side * C.r * 0.6, z: C.z }; if (!best) return; const at = []; let c = d.r.int(0, 3);
    for (let k = 0; k < best.k; k++) { const p = R[(best.i + k * 2) % n], [x, z] = back(p, 0.52), t = d.set(COATS[c % 4], x, z, { s: 1.08, exact: true, gap: 0.05, any: true, hide: 40, flip: d.r.chance(0.5) }); if (t) { at.push(t); c++; } }
    if (at.length) { d.landmark = { x: at.reduce((a, t) => a + t.x, 0) / at.length, z: at.reduce((a, t) => a + t.z, 0) / at.length }; for (const t of at) { splat.dab(t.x, t.z, 0.6, 1, 0.45, d.noise, 1.2); d.guard(t, 14); } }
  } },
  // Everybody who goes by puts one stone on it.
  cairn: { kinds: ['solitude', 'meute', 'silence', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('cairn_high', [[C.x + s * C.r * 0.3, C.z - C.r * 0.2], [C.x + s * C.r * 0.5, C.z], [C.x + s * C.r * 0.6, C.z - C.r * 0.4]], { s: 1.05, gap: 0.3, hide: 40, exact: true, flip: d.r.chance(0.5) }); d.landmark = p || { x: C.x, z: C.z }; if (!p) return;
    bare(d, splat, p.x, p.z + 0.3, 1.8, 0.6); d.put('corpse_seated', p.x + s * 1.35, p.z + 0.55, { gap: 0.1, flip: s > 0, hide: 30 }); d.put('bundle', p.x - s * 1.5, p.z + 0.4, { gap: 0.1, hide: 30 });
  } },
  // A small one, very white, and its stones are all of one size. She who has made it is still on her knees behind it: game/proud.js.
  dents: { kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const { r } = d, s = C.side, r2 = (v) => +v.toFixed(2), v = C.z - C.r * 0.05, p = d.aside(d.beside(C.x + s * C.r * 0.35, v, 2.3), v, 1.25), x = r2(p.x), z = r2(p.z), look = makeRng(hash(d.node.seed, 433)); d.landmark = { x, z };
    d.set('cairn_teeth', x, z, { s: 1, force: true, exact: true, live: true, flip: false }); d.marks.teeth = { x, z, flip: false }; d.spawns.push({ type: 'ramasseuse', x, z: r2(z - STACKS.ahead), yaw: 0, group: 'teeth', trigger: 'wake', weapon: 'pince', pose: 'stacks', still: true, up: ['stacks_up', STACKS.up], look: picker(look) });
    d.reserve(x, z, 1.2); d.alone(x, z, 0.95); d.alone(x, z - STACKS.ahead, 0.7); d.guard({ x, z: z + 0.3 }, 16); d.light('moon', x, z + 0.4, { radius: 5, intensity: 0.95, far: true }); bare(d, splat, x, z - 0.1, 1.7, 0.85);
    d.put('bundle', x + s * 1.55, z - 0.75, { gap: 0.1, hide: 30 }); d.put('bucket', x - s * 1.35, z - 0.6, { gap: 0.1, hide: 30 }); stash(d, [x + s * 1.75, z + 0.35], [x + s * 1.2, z + 1.5], [C.x + s * C.r * 0.8, C.z + r.range(-0.6, 0.6)]);
  } },
  // The basket of the watch. Nobody has lit it that night.
  guet: { faces: 'mer', kinds: ['solitude', 'meute', 'embuscade', 'silence'], run(d, C, splat) {
    for (const p of brink(d, C, (p) => Math.max(0, p.nz) * 2)) {
      const q = Math.sign(p.nx) || C.side, [x, z] = back(p, 1.15), t = d.set('firebasket', x, z, { s: 1.12, exact: true, gap: 0.3, hide: 40, any: true }); if (!t) continue;
      d.landmark = t; bare(d, splat, x - q * 0.4, z + 0.4, 1.7); d.guard(t, 16); d.put('firewood', x - q * 1.7, z - 0.75, { gap: 0.2, hide: 30 }); d.put('corpse_seated', x - q * 0.35, z + 0.95, { gap: 0.1, flip: q < 0, hide: 30 }) || d.put('corpse_seated', x - q * 1.1, z + 0.4, { gap: 0.1, flip: q < 0, hide: 30 }); return;
    }
    d.landmark = { x: C.x, z: C.z };
  } },
  // A thorn that the wind has bent since it was a shoot, and somebody in its lee.
  epine: { faces: 'terre', kinds: ['solitude', 'silence', 'meute'], run(d, C, splat) {
    const s = C.side, w = d.sea > 0, t = d.first('hawthorn', [[C.x + s * C.r * 0.3, C.z - C.r * 0.15], [C.x + s * C.r * 0.55, C.z - C.r * 0.25], [C.x + s * C.r * 0.7, C.z]], { s: 1.35, flip: w, gap: 0.3, hide: 60, exact: true }); d.landmark = t || { x: C.x, z: C.z }; if (!t) return;
    const k = w ? -1 : 1; bare(d, splat, t.x + k * 0.4, t.z + 0.4, 1.8, 0.6); d.decal('roots_flat', t.x, t.z + 0.2, 2.6); d.put('corpse_seated', t.x + k * 0.85, t.z + 0.5, { gap: 0.05, flip: k > 0, hide: 60 }); d.put('bundle', t.x + k * 1.75, t.z + 0.65, { gap: 0.15 });
  } },
  // Dry stone, and what is left of the flock.
  bergerie: { faces: 'terre', form: 'lande', kinds: ['meute', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, { x, z } = d.aside(C.x + s * C.r * 0.42, C.z - C.r * 0.15, 1.9); d.landmark = { x, z }; splat.dab(x, z, 2.6, 1, 0.85, d.noise, 1.35);
    for (const [a, b, flip] of [[-1.42, -1.0, false], [1.42, -1.0, true], [s * 1.45, 1.0, s < 0]]) d.set('drywall', x + a, z + b, { s: 1, flip, exact: true, gap: 0, over: true, any: true, hide: 30 });
    d.put('trough', x - s * 0.6, z - 0.55, { s: 0.8, gap: 0.1, flip: s > 0 }); for (const [id, a, b] of [['bones_2', 0.5, 0.1], ['bones', -0.35, 0.85], ['bones_3', 1.2, 0.35]]) d.put(id, x + s * a, z + b, { gap: 0.12 }); d.decal('stain', x + s * 0.3, z + 0.4, 2.1, { alpha: 0.7 });
  } },
  // The hut of whoever kept the path. The roof went first.
  abri: { faces: 'terre', kinds: ['solitude', 'embuscade', 'silence'], run(d, C, splat) {
    const s = C.side, at = [[0.5, 0.1], [0.7, 0], [0.85, -0.1], [0.6, 0.3], [0.8, 0.25], [0.95, 0.1], [0.75, -0.25], [1, -0.2]].map(([u, v]) => [C.x + s * C.r * u, C.z + C.r * v]), o = { flip: s < 0, s: 1, gap: 0.2, hide: 60, exact: true }, t = d.first('shelter', at, o) || d.first('shelter', at, { ...o, over: true, any: true }); d.landmark = t || { x: C.x, z: C.z }; if (!t) return;
    const k = s < 0 ? -1 : 1; bare(d, splat, t.x + k * 1.6, t.z + 0.3, 1.8, 0.8); d.post(t.x + k * 2.6, t.z - 0.4); d.put('firewood', t.x - k * 1.9, t.z - 0.1, { gap: 0.15 }); d.put('barrel', t.x + k * 2.75, t.z - 1.2, { gap: 0.1 }); d.put('corpse_lying', t.x + k * 1.3, t.z + 0.65, { gap: 0.1, flip: k < 0 });
  } },
  // It was going too fast, or it was being pushed.
  charrette: { faces: 'mer', kinds: ['meute', 'embuscade', 'solitude'], run(d, C, splat) {
    for (const p of brink(d, C, (p) => (Math.abs(p.nx) < 0.4 ? 2 : 0) + Math.max(0, p.nz) * 2)) {
      const q = Math.sign(p.nx) || C.side, [x, z] = back(p, 0.95), t = d.set('cart_2', x, z, { s: 1, flip: q > 0, exact: true, gap: 0.1, hide: 60, any: true }); if (!t) continue;
      d.landmark = t; bare(d, splat, x, z + 0.2, 1.9, 0.7); d.decal('drag_marks', x - q * 1.5, z + 0.3, 2.4, { alpha: 0.8 }); d.guard(t, 14); for (const [id, a, b] of [['crates', 1.9, 0.75], ['bundle', 1.35, 1.35], ['barrel', 2.4, -0.5], ['bowls', 0.6, 1.4]]) d.put(id, x - q * a, z + b, { gap: 0.15 }); return;
    }
    d.landmark = { x: C.x, z: C.z };
  } },
  // Steps in the rock. They stop at the height of a man.
  marches: { faces: 'terre', kinds: ['solitude', 'silence', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, t = d.first('rock_steps', [[C.x + s * C.r * 0.55, C.z - C.r * 0.45], [C.x + s * C.r * 0.75, C.z - C.r * 0.2], [C.x + s * C.r * 0.8, C.z]], { flip: s < 0, s: 1.05, gap: 0.2, hide: 60, exact: true }); d.landmark = t || { x: C.x, z: C.z }; if (!t) return;
    const k = s < 0 ? -1 : 1; bare(d, splat, t.x + k * 1.2, t.z + 0.9, 1.5, 0.7); d.post(t.x - k * 1.75, t.z + 0.35); d.put('bones_2', t.x + k * 1.5, t.z + 0.75, { gap: 0.1 }); d.decal('stain', t.x + k * 1.3, t.z + 0.7, 1.7, { alpha: 0.8 });
  } },
  // The outline of a man lying down. Nothing has grown there since, and all round it the grass is tall.
  dos: { kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z } = d.aside(C.x + s * C.r * 0.35, C.z - C.r * 0.05, 1.5), n = 46; d.landmark = { x, z }; splat.dab(x, z, 2.4, 0, 1, d.noise, 1.1);
    d.set('man_outline', x, z, { s: 1.12, force: true }); d.guard({ x, z: z + 0.4 }, 14); d.alone(x, z, 0.78);
    for (let i = 0; i < n; i++) { const t = i * 2.399 + r.range(-0.3, 0.3), k = 1 + Math.sqrt(i / n) * r.range(0.35, 0.95); d.set(r.pick(['grass_a', 'grass_b', 'grass_a']), x + Math.cos(t) * 1.2 * k, z + Math.sin(t) * (Math.sin(t) > 0.2 ? 1.62 : 1.25) * k, { s: r.range(0.9, 1.35), gap: 0.3, any: true }); }
  } },
  // A noblewoman on her knees in the grass, and a second sword before her. She has been waiting there for somebody who would take it (src/game/duel.js): open ground, and nothing to hide behind.
  epee: { form: 'lande', kinds: [], run(d, C, splat) {
    const { r } = d, { x, z } = d.aside(C.x - C.side * C.r * 0.12, C.z - C.r * 0.1, 1.2), l = d.lanes[0], road = [], n = 40; d.landmark = { x, z }; d.reserve(x, z + 0.4, 2.4); d.guard({ x, z: z + 0.6 }, 14);
    for (let s = d.uAt(z) * l.total + 1; s < l.total - 0.3; s += 1) { const q = d.at(s / l.total); if (d.exits.some((e) => q.z < e.z + 0.2)) break; road.push([Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]); }                 // she goes on by where he would have gone
    d.marks.duel = { x, z: z + 0.55, to: { x, z: z + 1.35 }, her: { x, z: z - 0.95, yaw: 0 }, road }; splat.dab(x, z - 0.6, 1.5, 1, 0.55, d.noise, 1.2);
    for (const [u, v] of [[-1.05, -1.15], [1.1, -0.9]]) { const c = d.set(u < 0 ? 'candles' : 'candles_2', x + u, z + v, { gap: 0.1, s: 0.9, hide: 60, any: true }); if (c && u < 0) d.light('candles', c.x + 0.3, c.z + 0.3, { radius: 4.4, intensity: 1.05 }); }      // nobody would see her otherwise
    for (let i = 0; i < n; i++) { const t = i * 2.399 + r.range(-0.3, 0.3), k = 2.7 + Math.sqrt(i / n) * r.range(0.4, 2.2); d.set(r.pick(['grass_a', 'grass_b', 'grass_a']), x + Math.cos(t) * k, z + Math.sin(t) * k, { s: r.range(0.9, 1.35), gap: 0.3, any: true }); }
  } },
  // Snow, and nothing beyond the edge but mist. A white wolf sleeps there, turned towards it. The way never leads here by itself: src/game/ledge.js.
  neige: { faces: 'mer', form: 'bord', kinds: [], run(d, C, splat) {
    d.snow = 1; const s = C.side; d.landmark = { x: C.x + s * C.r * 0.6, z: C.z };
    for (const p of brink(d, C, (p) => (Math.abs(p.nx) < 0.6 ? 4 : 0) + Math.max(0, p.nz) * 2)) {
      const q = Math.sign(p.nx) || s, [x, z] = back(p, 1.15), at = { x: x - q * 0.1, z: z - 1.0 }; if (!d.clear(at.x, at.z, 0.5) || d.depth(at.x, at.z) < 0.5) continue;
      const w = d.set('wolf_white', at.x, at.z, { s: 1, flip: q > 0, exact: true, gap: 0.1, hide: 20, any: true }); if (!w) continue; d.guard(w, 16); d.alone(at.x, at.z, 1.7); d.reserve(at.x + q * 0.9, at.z - 0.2, 1);
      const [u, v] = back(p, 0.75); d.marks.ledge = { x: u, z: v + 0.35, nx: p.nx, nz: p.nz }; d.landmark = { x: u, z: v }; break;
    }
    d.first('hawthorn', [0.5, 0.62, 0.74, 0.38].flatMap((u) => [-0.35, -0.6, -0.1, -0.8].map((v) => [C.x - s * C.r * u, C.z + C.r * v])), { s: 1.2, flip: s > 0, gap: 0.2, hide: 60, exact: true });
  } },
  // The way up to the castle. Two of them are looking for it, one at the edge and one across the path; further up, past them, the mist opens again.
  montee: { faces: 'mer', form: 'corniche', kinds: [], run(d, C) {
    d.snow = 1; const s = C.side, l = d.lanes[0], uc = d.uAt(C.z), r2 = (v) => Math.round(v * 1000) / 1000; d.landmark = { x: C.x, z: C.z };
    const up = d.at(Math.min(0.86, uc + (C.r + 3.2) / l.total)), p = d.rim.filter((q) => d.up(q.x + q.nx * 0.6, q.z + q.nz * 0.6) < -0.2 && q.z < C.z - C.r * 0.6 && q.z > d.b.minZ + 5).sort((a, b) => Math.hypot(a.x - up.x, a.z - up.z) - Math.hypot(b.x - up.x, b.z - up.z))[0];
    if (p) { const [x, z] = back(p, 0.75); d.marks.ledge = { x, z, nx: p.nx, nz: p.nz, art: 'scholars_near' }; d.reserve(x, z, 0.9); }
    const edge = brink(d, C, (q) => Math.abs(q.z - C.z) * 0.3)[0], [ex, ez] = edge ? back(edge, 1.1) : [C.x + s * C.r * 0.4, C.z], q = d.at(Math.min(0.8, uc + (C.r * 0.75) / l.total));
    d.marks.seekers = [{ x: r2(ex), z: r2(ez), yaw: r2(edge ? Math.atan2(edge.nx, edge.nz) : 0) }, { x: r2(q.x), z: r2(q.z), yaw: Math.PI }]; for (const m of d.marks.seekers) d.reserve(m.x, m.z, 1.1);
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.2, C.z, C.side, splat, 1); } },
  pupitre: { idea: 'lecture', kinds: ['page'], run(d, C, splat) {
    page(d, C, splat); const m = d.marks.page, s = C.side; clipped(d, arc(m.x, m.z + 0.2, 2.5, s > 0 ? -2.3 : -0.84, s > 0 ? 1.7 : -1.7), { h: 1.5, t: 0.46, ruin: 0.6 }); folk(d, [['body', 0, 0]], m.x + s * 1.5, m.z + 1.3, s < 0, { side: s });
    for (const [a, b] of [[-1.15, -0.35], [1.0, -0.5]]) d.put('candles', m.x + s * a, m.z + b, { gap: 0.1, s: 0.9, hide: 40 });
  } },
};
