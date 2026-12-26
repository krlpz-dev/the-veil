// The last camp: a plain of turned earth where an army had pitched its tents to stop the tide. It was beaten there. The stakes still point west, and so do the machines.
// There is not a tree. What stands is canvas, wood and iron, in rows, as soldiers put them; the rows have holes.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { Splat } from './splat.js';
import { oval, disc, slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { rakes } from './scenes.camp.js';
import { clues } from './clues.js';
import { wider } from './detour.js';
import { meets, widens } from './meets.js';
import { behindWalls } from './houses.js';
import { against, houses } from './village.js';
import { way, hideout, pocket, behind } from './foret.js';

const SIZE = { solitude: [20, 35, 40], meute: [20.5, 37, 43], silence: [20, 31, 36], embuscade: [20.5, 36, 42], feu: [19, 28, 31], page: [19, 28, 31], depart: [18.5, 29, 29] };
const RADIUS = { solitude: 4.5, meute: 5.6, silence: 4.6, embuscade: 5.0, feu: 4.6, page: 4.3 };
// rues: tents on both sides of the way. plaine: the open ground before them. levee: a bank of earth between two ditches, with everything that was meant to hold it.
const FORMS = {
  rues: { calm: 0.6, wide: [1.95, 2.3], tents: 1, half: [3.6, 4.6], rows: 1 }, plaine: { calm: 0.95, wide: [1.95, 2.5], tents: 0.35, half: [7.2, 8.4], rows: 4 }, levee: { calm: 0.9, wide: [1.85, 2.2], tents: 0.3, half: [3.4, 4.2], rows: 5 },
};
const SUITS = { solitude: ['plaine', 'rues', 'levee'], meute: ['plaine', 'plaine', 'rues'], silence: ['rues', 'plaine'], embuscade: ['levee', 'rues', 'plaine'], feu: ['rues', 'plaine'], page: ['rues', 'plaine'], depart: ['plaine'] };
export const EARTH = 0, MUD = 1, TURF = 2, LAST = 3;                          // the brush. The last one is ash, or what a scene lays there (last)
const TENTS = ['tent_square', 'tent_round', 'tent_shut', 'tent_long', 'tent_small', 'tent_torn', 'tent_torn'];
const ONCE = /^(drum|cart|table_tools|trebuchet|mantlet)$/;

export function camp(node, meta) {
  const [W, l0, l1] = SIZE[node.kind] || SIZE.solitude, d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r, b } = d, kind = node.kind, starts = kind === 'depart'; d.limit = 130; d.earth = EARTH;
  d.refuses = (id, x, z, h) => (ONCE.test(id) && !d.playing && d.props.some((p) => p.id === id)) || (h < 2 && behindWalls(d, x, z) > 0.12);
  const name = node.scene && SCENES.camp[node.scene] ? node.scene : r.pick(sceneNames('camp', kind, node.exits.length)), scene = SCENES.camp[name]; d.scene = name; d.last = scene.last || null;
  const goes = scene.form?.split(' '), suits = goes ? SUITS[kind].filter((f) => goes.includes(f)) : SUITS[kind], form = d.form = r.pick(suits.length ? suits : goes), T = FORMS[form];

  // 1. the way, and what of the plain can still be walked on
  const C = starts ? hideout(d, scene) : way(d, 'sentier', { calm: T.calm, wide: () => r.range(...T.wide), radius: { [kind]: RADIUS[kind] } }), F = d.field();
  spread(d, F, C, T, starts); scene.land?.(d, F, C); const nook = starts || scene.land ? null : pocket(d, C); if (nook) F.add(disc(nook.x, nook.z, 1.8), 0.9); widens(d, F, [nook]);
  d.land(F); d.reserve(d.entry.x, d.entry.z, 1.7); d.open();

  // 2. what this place is about
  const splat = d.splat = ground(d); play(d, scene, C, splat); if (kind === 'page' && !d.marks.page) page(d, C, splat); d.guard(d.landmark);
  if (nook) rests(d, nook, splat); if (!starts && !scene.quiet) range(d, C, splat); meets(d);

  // 3. canvas, then the stakes, then everything they had put down
  const built = houses(d, Math.round((d.L / 5.2) * T.tents * (scene.bare ? 0.4 : 1)), TENTS); against(d, F, built);
  rows(d, T.rows); heaps(d); fringe(d); backRow(d); frame(d); arrows(d, C, starts); lantern(d); soils(d, splat); clues(d);
  return d;
}

// ---------------------------------------------------------------- the plain
function spread(d, F, C, T, starts) {
  const { r, b, W } = d, half = r.range(...T.half), l = d.lanes[0], path = [], end = (z) => smoothstep(0, 5.5, Math.min(starts ? 9 : d.entry.z + 2.6 - z, z - b.minZ - 3.4));
  for (let i = 0; i < l.length; i += 3) { const [x, z] = l[i], e = end(z); path.push([lerp(x, x * 0.45, e), z, lerp(1.9, half, e)]); } if (path.length > 1) F.ribbon(path);
  for (const q of d.lanes) F.ribbon(q.filter((_, i) => i % 2 === 0 || i === q.length - 1)); F.add(oval(C.x, C.z, C.r * 1.14, C.r, r.range(-0.3, 0.3)), 1.2);
  if (starts) F.add(oval(d.entry.x, d.entry.z + 0.4, 6.6, 4.4, 0), 1.2);
  F.rough(d.noise, 0.45, 4).rough(d.noise, 0.14, 1.1, 1); for (const q of d.lanes) F.ribbon(q.map((p) => [p[0], p[1], 1.5]));
  for (const k of [-1, 1]) F.cut(slab(k * (W / 2 + 4.4), 0, 5, d.L), 0.4); F.cut(slab(0, d.entry.z + (starts ? 10.5 : 6.8), W, 5), 0.5); F.cut(slab(0, b.minZ + 4.6 - 6.9, W, 5), 0.5);
}

// ---------------------------------------------------------------- the brush
// Earth that has been dug, trampled and rained on; mud where carts went, and what grass is left where nobody did.
function ground(d) {
  const { noise } = d, P = d.A;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.6), n2 = noise(x, z, 0.8, 1), t = P.at(x, z) + n * 0.16 + n2 * 0.1, out = d.F.at(x, z), rut = Math.abs(t - 0.62), pool = smoothstep(0.5, 0.8, noise(x, z * 1.5, 4.6, 9) + n * 0.15);
    const mud = clamp((1 - smoothstep(0.8, 1.6, t)) * (0.6 + n * 0.5 + (1 - smoothstep(0.1, 0.34, rut)) * 0.4) + pool * 0.8), turf = smoothstep(0.15, 1.6, out + n * 1.1 + n2 * 0.3) * 0.8 * (1 - mud), burnt = d.last ? 0 : smoothstep(0.56, 0.85, noise(x, z, 4.2, 14)) * (1 - mud) * 0.8;
    o[MUD] = mud; o[TURF] = turf * (1 - burnt); o[LAST] = burnt; o[EARTH] = Math.max(0.05, 1 - o[MUD] - o[TURF] - o[LAST]);
  });
}
function soils(d, splat) {
  const { r } = d;
  for (const p of d.props) { if (Math.abs(p.x) > d.W / 2 + 0.5 || p.y) continue; if (/^(tent_|cart|mantlet|trebuchet|wheel_off|stake_row|spiked_log)/.test(p.id)) splat.dab(p.x + r.range(-0.2, 0.2), p.z + 0.1, Math.max(0.8, shape(p.id).foot) * p.s * r.range(1.1, 1.4), r.chance(0.6) ? MUD : EARTH, 0.7, d.noise, 1.4); }
  for (let k = 0; k < 4; k++) { const q = d.at(r.range(0.08, 0.92)); d.decal(r.pick(['stain', 'ash', 'cracks', 'stain']), q.x + r.range(-2.8, 2.8), q.z + r.range(-1, 1), r.range(1.4, 2.2), { alpha: r.range(0.35, 0.7) }); }
}

// ---------------------------------------------------------------- what stands there
// Stakes in rows, all of them leaning the same way. They were meant for what came out of the west.
function rows(d, most) {
  const { r, rim } = d, at = [];
  for (const i of r.shuffle(rim.map((_, k) => k))) {
    if (at.length >= most) return; const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 3 || p.nz > 0.75 || at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 6)) continue; let n = 0;
    const id = r.chance(0.75) ? 'stake_row' : 'spiked_log', long = id === 'stake_row' ? 3.05 : 2.2, fall = id === 'stake_row' ? 0.5 : -0.86, m = r.int(1, 2);
    for (let k = 0; k <= m; k++) { const x = p.x + p.nx * 0.9 + (k - m / 2) * long, z = p.z + p.nz * 0.9 + (k - m / 2) * fall; if (d.set(id, x, z, { s: r.range(0.94, 1.04), flip: false, gap: 0.42, hide: 5, any: true })) n++; } if (n) at.push(p);
  }
}
// [id, along the edge, away from the way, scale]
const HEAPS = [
  [['shields', 0, 0.6, 1], ['spears', 1.3, 0.6, 1], ['arrows', -0.9, 0.2, 1]], [['arrow_barrel', 0, 0.5, 1], ['crates', 1.2, 0.7, 1], ['arrow_rack', -1.2, 0.5, 1]], [['wheel_off', 0, 0.5, 1], ['cart', 1.9, 1.1, 1], ['bundle', -1.1, 0.2, 1]],
  [['mantlet', 0, 0.8, 1], ['arrows', 1.0, 0.1, 1.1], ['shields', -1.5, 0.5, 0.9]], [['corpse_pile', 0, 0.8, 1], ['spears', -1.6, 0.6, 1], ['helmets', 1.3, 0.1, 1]], [['cot', 0, 0.7, 1], ['bucket', 1.4, 0.2, 1], ['blankets', -1.4, 0.3, 1]],
  [['barrel', 0, 0.5, 1], ['barrel', 0.9, 0.8, 1], ['firewood', -1.3, 0.5, 1]], [['weapon_rack', 0, 0.8, 1], ['arrow_barrel', 1.6, 0.5, 1]], [['drum', 0, 0.5, 1], ['bundle', 1.1, 0.4, 1], ['banner_tall', -1.1, 0.9, 1]],
];
const LOW = [[['shields', 0, 0.6, 0.95], ['arrows', 1.1, 0.2, 1]], [['bundle', 0, 0.5, 1], ['helmets', 1.1, 0.4, 1]], [['blankets', 0, 0.5, 1], ['arrows', -0.9, 0.3, 0.9]], [['grass_b', 0, 0.4, 1], ['arrows', 0.8, 0.5, 1.1], ['arrows', -0.7, 0.3, 0.9]], [['bones', 0, 0.4, 1], ['grass_a', 0.9, 0.3, 1]]];
function heaps(d) {
  const { r, rim } = d, at = []; let bag = r.shuffle(HEAPS), low = r.shuffle(LOW);
  for (const i of r.shuffle(rim.map((_, k) => k))) {
    if (at.length > d.L / 4.6) break; const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 2 || at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4)) continue;
    const front = p.nz > 0.35; if (!bag.length) bag = r.shuffle(HEAPS); if (!low.length) low = r.shuffle(LOW);
    if (d.group((front ? low : bag).pop(), p.x, p.z, -p.nz, p.nx, p.nx, p.nz, { mirror: r.chance(0.5), k: r.range(0.94, 1.06) }) > 1) at.push(p);
  }
}
// No invisible wall: every stretch of the edge carries something one can see.
function fringe(d) {
  const { r, rim } = d, n = rim.length, near = (x, z, m) => d.props.some((q) => Math.abs(q.x - x) < m && Math.abs(q.z - z) < m && Math.hypot(q.x - x, q.z - z) < m) || d.gap(x, z) < m * 0.45;
  for (let i = 0; i < n; i += 3) { const p = rim[i], o = r.range(1.0, 1.7), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, 1.2) || Math.abs(p.z) > d.L / 2 - 1) continue; const k = r.next(); d.put(k < 0.34 ? 'spears' : k < 0.5 ? 'thorn_dead' : k < 0.66 ? 'stakes' : k < 0.82 ? 'shields' : 'mound', x, z, { s: r.range(0.9, 1.1), gap: 0.5, hide: 3 }); }
  for (let i = 0; i < n; i += 1) { const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 1.2 || r.chance(0.6)) continue; const o = r.range(-0.1, 0.7), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, 0.8)) continue; d.put(r.pick(['grass_b', 'arrows', 'thorn_dead', 'grass_a', 'arrows']), x, z, { s: r.range(0.75, 1.1), gap: 0.55 }); }
}
// The rest of the camp, darker, behind the first tents.
function backRow(d) {
  const { r } = d, o = { hide: 3, gap: 0.45 }; let big = 0;
  behind(d, (x, z, room) => (room > 1.7 && big < 6 && d.put(r.pick(TENTS), x, z + 1.2, { ...o, s: r.range(0.9, 1), any: true }) && ++big && d.props.at(-1)) || (room > 1.3 && d.put(r.pick(['stake_row', 'banner_tall', 'mantlet']), x, z + 0.4, { ...o, s: r.range(0.92, 1.02), flip: false, any: true })) || d.put(r.pick(['spears', 'thorn_dead', 'stakes', 'shields', 'mound']), x, z + 0.3, { ...o, s: r.range(1, 1.2) }), 18);
}
// In front of the lens, black: canvas and stakes. Behind, the camp goes on, row after row.
function frame(d) {
  const { r, b } = d, e = d.entry, k = d.at(0.12).x > e.x ? -1 : 1, put = (id, x, z, s, o) => d.put(id, x, z, { s: s * r.range(0.95, 1.05), force: true, exact: true, any: true, ...o });
  put('tent_square', e.x + k * r.range(4.4, 5), b.maxZ + r.range(3.4, 4), 1.05); put('tent_long', e.x - k * r.range(5.6, 6.2), b.maxZ + r.range(3.8, 4.6), 1.05); put('stake_row', e.x - k * r.range(3.2, 3.8), b.maxZ + r.range(1.6, 2.2), 1.05, { flip: false });
  for (const s of [-1, 1]) for (let x = e.x + s * 9.6; Math.abs(x) < d.W / 2 + 2; x += s * r.range(4.4, 5.2)) put(r.pick(['tent_shut', 'tent_torn', 'tent_square']), x, b.maxZ + r.range(2.4, 3.4), 1);
  for (const u of [-6.2, 0.4, 6.4]) put(r.pick(TENTS), e.x + u + r.range(-0.6, 0.6), b.maxZ + 8.2 + r.range(-0.5, 0.5), 1);
  for (let x = b.minX + r.range(0, 1.4); x <= b.maxX + 0.5; x += r.range(4.4, 5.4)) if (d.exits.every((q) => Math.abs(q.x - x) > 3.3)) put(r.pick(TENTS), x, b.minZ + r.range(1.0, 1.9), 1, { force: !d.props.some((p) => p.id.startsWith('tent') && Math.hypot(p.x - x, p.z - b.minZ - 1.5) < 4.2) });
  for (const z of [b.minZ - 2.4, b.minZ - 5.6]) for (let x = b.minX + r.range(0, 2.4); x <= b.maxX; x += 5.6) put(r.pick([...TENTS, 'banner_tall', 'stake_row']), x, z + r.range(-0.4, 0.4), 1, { flip: false });
}
// They came down from everywhere, and nobody has picked them up.
function arrows(d, C, starts) {
  const { r, b } = d; let n = r.int(12, 20) + (d.marks.volley ? 6 : 0);
  for (let k = 0; k < 160 && n > 0; k++) { const x = r.range(b.minX + 2, b.maxX - 2), z = r.range(b.minZ + 2, b.maxZ - 3), v = d.toLane(x, z); if (d.depth(x, z) < 0.4 || v < 1.5 || (starts && Math.hypot(x - d.entry.x, z - d.entry.z) < 2)) continue; if (d.set('arrows', x, z, { s: r.range(0.75, 1.1), gap: 0.8, hide: 60 })) n--; }
}
// Those who were shooting have not stopped. Two or three times out of five, somewhere on the way, there is ground they still hear (src/game/volley.js): one knows it by what stands in it.
const RANGE = { chance: 0.5, r: [2.3, 2.9] };
function range(d, C, splat) {
  const { r, node } = d; if (d.marks.volley || !['solitude', 'meute', 'embuscade'].includes(node.kind) || node.first || !r.chance(RANGE.chance)) return;
  for (let k = 0; k < 30; k++) { const q = d.at(r.chance(0.5) ? r.range(0.26, 0.42) : r.range(0.6, 0.74)), s = r.sign(), x = q.x + q.nx * s * r.range(0.8, 1.9), z = q.z + q.nz * s * r.range(0.8, 1.9), L = d.landmark || C; if (d.depth(x, z) < 1 || Math.hypot(x - d.entry.x, z - d.entry.z) < 6 || d.exits.some((e) => Math.hypot(e.x - x, e.z - z) < 5) || Math.hypot(x - L.x, z - L.z) < 3.4) continue; rakes(d, x, z, r.range(...RANGE.r), splat); return; }
}
function lantern(d) {
  const { r } = d; if (d.lights.length > 1 || !r.chance(0.7)) return;
  for (let k = 0; k < 24; k++) { const q = d.at(r.pick([r.range(0.16, 0.32), r.range(0.68, 0.84)])), s = r.sign(), x = q.x + q.nx * s * (q.w + 0.7), z = q.z + q.nz * s * (q.w + 0.7); if (d.depth(x, z) > 0.3 && d.post(x, z, { hide: 40 }, { radius: 5.2, intensity: 1 })) return; }
}
// Somebody sat down there, out of the way, and did not get up.
function rests(d, n, splat) {
  const { r } = d, k = n.s; d.put(r.pick(['wheel_off', 'mantlet', 'crates', 'arrow_barrel', 'shields']), n.x + k * 1.6, n.z - 1.1, { hide: 9, gap: 0.3, s: 1, flip: k < 0 });
  const p = d.put('corpse_seated', n.x + k * 0.75, n.z - 0.15, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.4, n.z, { s: 1, gap: 0.1 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); splat.dab(p.x, p.z + 0.1, 1.3, MUD, 0.75, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 }); d.put(r.pick(['bundle', 'blankets', 'helmets', 'arrows']), p.x - k * 0.75, p.z + 0.5, { gap: 0.4 });
}
