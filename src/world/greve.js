// The strand: hard sand, wide and flat, and mud all round it where nobody can walk. The sea went out one night, and what it held has stayed where it was.
// Nothing stands there between anybody and anybody else. What is large lies past the edge of the sand, far from the next one, and the mud has half of it already.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { Splat } from './splat.js';
import { oval, slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues } from './clues.js';
import { wider } from './detour.js';
import { meets, widens } from './meets.js';
import { way, hideout } from './foret.js';

const SIZE = { solitude: [20.5, 35, 40], meute: [20.5, 37, 43], silence: [20.5, 32, 37], embuscade: [20.5, 36, 42], feu: [19, 28, 31], page: [19, 28, 31], depart: [19, 29, 29] };
const RADIUS = { solitude: 4.6, meute: 5.7, silence: 4.8, embuscade: 5.1, feu: 4.6, page: 4.4 };
// banc: one great bank. chenal: a channel has kept its water, and the way goes round the end of it. langue: a tongue of sand, with mud on both sides.
// bank: half of its width. bays: how many times the mud has bitten into it.
const FORMS = {
  banc: { calm: 0.95, wide: [1.9, 2.4], bank: [7.6, 8.8], bays: [2, 3] },
  chenal: { calm: 0.85, wide: [1.75, 2.15], bank: [7.4, 8.6], bays: [1, 2], channel: true },
  langue: { calm: 0.95, wide: [1.75, 2.1], bank: [4.2, 5.1], bays: [0, 1] },
};
const SUITS = { solitude: ['banc', 'chenal', 'banc', 'langue'], meute: ['banc', 'banc', 'chenal'], silence: ['banc', 'chenal'], embuscade: ['langue', 'chenal', 'langue'], feu: ['banc', 'langue'], page: ['banc', 'langue'], depart: ['banc'] };
export const SAND = 0, SILT = 1, WRACK = 2, LAST = 3;                          // the brush. The last one is shingle, or what a scene lays there (last)

export function greve(node, meta) {
  const [W, l0, l1] = SIZE[node.kind] || SIZE.solitude, d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r } = d, kind = node.kind, starts = kind === 'depart'; d.limit = 140; d.earth = SAND;
  const name = node.scene && SCENES.greve[node.scene] ? node.scene : r.pick(sceneNames('greve', kind, node.exits.length)), scene = SCENES.greve[name]; d.scene = name; d.last = scene.last || null;
  const goes = scene.form?.split(' '), suits = goes ? SUITS[kind].filter((f) => goes.includes(f)) : SUITS[kind], form = d.form = r.pick(suits.length ? suits : goes), T = FORMS[form];

  // 1. the way, the sand, what the mud has taken of it
  const C = starts ? hideout(d, scene) : way(d, 'sentier', { calm: T.calm, wide: () => r.range(...T.wide), radius: { [kind]: RADIUS[kind] } }), F = d.field();
  spread(d, F, C, T, starts); widens(d, F); d.land(F, 0.08); d.reserve(d.entry.x, d.entry.z, 1.7); d.open(); d.lines = lines(d);

  // 2. what this place is about
  const splat = d.splat = ground(d); play(d, scene, C, splat); if (kind === 'page' && !d.marks.page) page(d, C, splat); d.guard(d.landmark);
  if (!starts) nook(d, C, splat); meets(d);

  // 3. what the sea has left everywhere
  if (!scene.unmarked) rods(d); wrecks(d, C); low(d); lantern(d); strew(d); clues(d);
  return d;
}

// ---------------------------------------------------------------- the sand
// The bank keeps to the way from afar, and narrows to a tongue where one comes in and where one leaves.
function spread(d, F, C, T, starts) {
  const { r, b, W } = d, half = r.range(...T.bank), l = d.lanes[0], path = [], end = (z) => smoothstep(0, 5.5, Math.min(starts ? 9 : d.entry.z + 2.6 - z, z - b.minZ - 3.4));
  for (let i = 0; i < l.length; i += 3) { const [x, z] = l[i], e = end(z); path.push([lerp(x, x * 0.28, e), z, lerp(1.9, half, e)]); } if (path.length > 1) F.ribbon(path);
  for (const q of d.lanes) F.ribbon(q.filter((_, i) => i % 2 === 0 || i === q.length - 1)); F.add(oval(C.x, C.z, C.r * 1.15, C.r, r.range(-0.4, 0.4)), 1.2);
  if (starts) F.add(oval(d.entry.x, d.entry.z + 0.6, 7.2, 4.6, 0), 1.4);
  const near = (x, z, m) => d.exact(x, z) < m || Math.hypot(x - C.x, z - C.z) < C.r + m * 0.4;
  for (let n = r.int(...T.bays), k = 0; k < 40 && n > 0; k++) { const s = r.sign(), z = r.range(b.minZ + 7, b.maxZ - 8), rx = r.range(2.4, 3.8), rz = r.range(1.3, 2.4), x = s * (W / 2 + 0.4); if (near(x - s * rx, z, 2.7)) continue; F.cut(oval(x, z, rx, rz, r.range(-0.35, 0.35)), 0.8); n--; }
  if (T.channel && !starts) channel(d, F, C);
  F.rough(d.noise, 0.55, 4).rough(d.noise, 0.16, 1.1, 1);
  for (const q of d.lanes) F.ribbon(q.map((p) => [p[0], p[1], 1.5]));
  for (const k of [-1, 1]) F.cut(slab(k * (W / 2 + 4.75), 0, 5, d.L), 0.4); F.cut(slab(0, d.entry.z + (starts ? 11.5 : 7), W, 5), 0.5); F.cut(slab(0, b.minZ - 2.3, W, 5), 0.5);
  // the way comes from somewhere and goes somewhere: a tongue of sand at each end, then bars of it, half under water (gfx/ground.js)
  d.ends = [...d.exits.map((e) => [e.x, e.z, b.minZ + 0.7]), ...(starts ? [] : [[d.entry.x, d.entry.z, b.maxZ - 0.7]])].map(([x, z, to]) => { const q = x + r.range(-0.9, 0.9); F.ribbon([[x, z, 1.7], [x + r.range(-0.4, 0.4), (z + to) / 2, 1.5], [q, to, 0.95]]); return [q, to]; });
}
// Water that has not gone out with the rest: it comes in from one side and stops a step before the way.
function channel(d, F, C) {
  const { r, b, W } = d;
  for (let k = 0; k < 50; k++) {
    const z = r.range(b.minZ + 8, b.maxZ - 9), q = d.at(d.uAt(z)), s = q.x > 0 ? -1 : 1, x0 = q.x + s * 2.7, x1 = s * (W / 2 + 0.6), a = r.range(-0.22, 0.22), rx = Math.abs(x1 - x0) / 2; if (rx < 2.6 || Math.abs(z - C.z) < 2.6 && s === C.side || d.exact(x0, z) < 2.3 || d.exact(x0 + s * 1.2, z) < 2.9) continue;
    F.cut(oval((x0 + x1) / 2, z, rx, r.range(0.95, 1.35), a * s), 0.35); F.cut(oval(x1, z + a * rx * 1.6, 3, 2.1, 0), 0.6); d.channel = { x0, x1, z }; return;
  }
}
// Where the water stopped each time, before it went for good: dark bands across the sand, and everything light that it carried.
function lines(d) {
  const { r, b, noise } = d, n = r.int(2, 3), out = [];
  for (let i = 0; i < n; i++) { const z0 = lerp(b.maxZ - 7, b.minZ + 6, (i + r.range(0.25, 0.75)) / n), a = r.range(-0.18, 0.18), c = 20 + i * 3; out.push({ z: z0, at: (x) => z0 + a * x + noise(x, z0, 8, c) * 1.7 + noise(x, z0, 2.2, c + 1) * 0.3, w: r.range(0.26, 0.46), k: (x) => smoothstep(-0.55, 0.05, noise(x, z0, 3.4, c + 2)) }); }
  return out;
}

// ---------------------------------------------------------------- the brush
// Wrinkled sand. Mud wherever the water has stayed, inside and all round. The bands of weed, and stones that have been turned over for a very long time.
function ground(d) {
  const { noise, F } = d;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.6), n2 = noise(x, z, 0.9, 1), out = smoothstep(-0.42, 0.08, F.at(x, z) + n * 0.24 + n2 * 0.12), pool = smoothstep(0.52, 0.84, noise(x, z * 1.4, 5.6, 9) + n * 0.16) * (1 - out);
    let weed = 0; for (const l of d.lines) { const v = Math.abs(z - l.at(x)) + n2 * 0.16; if (v < l.w) weed = Math.max(weed, smoothstep(l.w, l.w * 0.35, v) * l.k(x)); } weed *= 1 - out;
    const stones = d.last ? 0 : smoothstep(0.5, 0.86, noise(x, z, 4.4, 14)) * (1 - pool) * (1 - out) * (1 - weed);
    let on = 0; for (const [ex, ez] of d.ends) if ((z - ez) * Math.sign(ez) > -1.2) on = Math.max(on, smoothstep(1.9, 0.7, Math.abs(x - ex) + n2 * 0.3) * smoothstep(-1.2, -0.2, (z - ez) * Math.sign(ez)));
    o[SILT] = Math.max(out * (1 - on * 0.92), pool * 0.8) * (1 - weed); o[WRACK] = weed; o[LAST] = stones; o[SAND] = Math.max(0.03, 1 - o[SILT] - weed - stones);
  });
}

// ---------------------------------------------------------------- what stands there
// Somebody has marked the way across with rods, one side then the other, and two of them wherever one can leave.
function rods(d) {
  const { r } = d, set = (x, z) => d.set(r.pick(['peg', 'peg', 'peg_b']), x, z, { s: r.range(1.75, 2.15), gap: 0.4, exact: true, hide: 60, any: true, soft: true });
  for (const e of d.exits) for (const k of [-1, 1]) set(e.x + k * (e.r + 0.35), e.z + r.range(-0.2, 0.2));
  let s = r.sign(); for (let u = r.range(0.14, 0.2); u < 0.84; u += r.range(0.17, 0.23)) { const q = d.at(u); if (d.landmark && Math.hypot(q.x - d.landmark.x, q.z - d.landmark.z) < 3.4) continue; set(q.x + q.nx * s * (q.w + 0.25), q.z + q.nz * s * (q.w + 0.25)); s = -s; }
}
// Past the edge of the sand, or half over it. ONCE: whatever is large comes once.
const LARGE = ['weed_rocks', 'moorings', 'boat_dry', 'nets', 'ribs', 'tide_pool', 'mast_down', 'jetty', 'anchor', 'boat_down', 'weed_rocks', 'bell_sunk'], ONCE = /^(moorings|boat_dry|nets|ribs|mast_down|jetty|anchor|boat_down|bell_sunk|boat_lamps|sea_chest)$/;
function wrecks(d, C) {
  const { r } = d, at = [], far = (x, z, m) => at.every((q) => Math.hypot(q[0] - x, q[1] - z) > m), bag = r.shuffle(LARGE); let want = r.int(4, 6);
  const L = d.landmark || C, rim = r.shuffle(d.rim.filter((p) => p.nz < 0.42 && Math.abs(p.z) < d.L / 2 - 4.5 && d.exits.every((e) => Math.hypot(e.x - p.x, e.z - p.z) > 4)));
  for (const p of rim) {
    if (want <= 0 || !bag.length) break; const id = bag.find((v) => !ONCE.test(v) || !d.props.some((q) => q.id === v)); if (!id) break;
    const S = shape(id), m = S.mid || [0, 0], s = r.range(0.92, 1.06), flip = m[0] ? p.nx < 0 : r.chance(0.5), o = S.foot * r.range(0.35, 1.25), x = p.x + p.nx * o, z = p.z + p.nz * o; if (Math.hypot(x - L.x, z - L.z) < 4.6 || !far(x, z, 6.2)) continue;
    if (d.set(id, x - (flip ? -m[0] : m[0]) * s, z - m[1] * s, { s, flip, gap: 0.35, hide: 3, any: true, exact: true })) { at.push([x, z]); bag.splice(bag.indexOf(id), 1); want--; }
  }
  d.wrecks = at;
}
// What the hand can lift, along the edge: driftwood, pots, casks, a net somebody has thrown down. Grass where it is driest.
const HANDS = ['driftwood', 'pots_wicker', 'cask_sunk', 'net_heap', 'weed_rocks', 'driftwood', 'barrel', 'cask_sunk', 'crates'], SMALL = ['driftwood', 'cask_sunk', 'bones', 'rope_coil', 'cask_sunk'];
function low(d) {
  const { r, rim } = d, n = rim.length, from = r.int(0, n - 1); let skip = 0, bag = [], grass = r.int(4, 7), had = 0;
  for (let k = 0; k < n; k++) {
    const p = rim[(k + from) % n]; if (skip-- > 0 || Math.abs(p.z) > d.L / 2 - 1.5) continue;
    if (grass > 0 && r.chance(0.13)) { const m = r.int(3, 6); for (let i = 0; i < m; i++) { const a = r.range(0, TAU), q = 0.3 + r.next() * 1.0; d.set('dune_grass', p.x - p.nx * 0.5 + Math.cos(a) * q * 1.2, p.z - p.nz * 0.5 + Math.sin(a) * q * 0.7, { s: r.range(0.7, 1.1), gap: 0.5, any: true }); } grass--; skip = r.int(5, 10); continue; }
    if (!r.chance(0.42) || had > 13) { skip = r.int(1, 4); continue; } if (!bag.length) bag = r.shuffle([...HANDS]);
    const front = p.nz > 0.42, id = front ? r.pick(SMALL) : bag.pop(), S = shape(id), o = S.foot * r.range(-0.6, 0.9), x = p.x + p.nx * o, z = p.z + p.nz * o; if (d.wrecks.some((q) => Math.hypot(q[0] - x, q[1] - z) < 2.6)) continue;
    if (d.set(id, x, z, { s: r.range(0.82, 1.08), gap: 0.6, hide: 4, any: true })) { had++; skip = r.int(3, 8); }
  }
}
// One light at most, and far from what the place is about: whoever carried it has gone on without it.
function lantern(d) {
  const { r } = d; if (d.lights.length || !r.chance(0.6)) return;
  for (let k = 0; k < 24; k++) { const q = d.at(r.pick([r.range(0.16, 0.32), r.range(0.68, 0.84)])), s = r.sign(), x = q.x + q.nx * s * (q.w + 0.7), z = q.z + q.nz * s * (q.w + 0.7); if (d.depth(x, z) > 0.3 && d.post(x, z, { hide: 40 }, { radius: 5.2, intensity: 1 })) return; }
}
// Shells, and the bands of weed where they are thickest. They lie everywhere, also where one walks.
function strew(d) {
  const { r, b } = d, free = (x, z, m) => d.props.every((p) => Math.abs(p.x - x) > m || Math.abs(p.z - z) > m * 0.8) && Math.hypot(x - d.entry.x, z - d.entry.z) > 1.4, flat = { force: true, any: true, soft: true };
  for (const l of d.lines) for (let k = 0, n = r.int(1, 2); k < 14 && n > 0; k++) { const x = r.range(b.minX + 2, b.maxX - 2), z = l.at(x); if (l.k(x) < 0.6 || d.depth(x, z) < 0.8 || !free(x, z, 1.5)) continue; d.set('tide_line', x, z, { ...flat, s: r.range(0.85, 1.05) }); n--; }
  for (let k = 0, n = r.int(11, 17); k < 160 && n > 0; k++) {
    const on = r.chance(0.6) && d.lines.length ? r.pick(d.lines) : null, x = r.range(b.minX + 1, b.maxX - 1), z = on ? on.at(x) + r.range(-0.5, 0.5) : r.range(b.minZ + 2, b.maxZ - 2); if (d.depth(x, z) < 0.35 || !free(x, z, 0.8)) continue;
    d.set('shells', x, z, { ...flat, s: r.range(0.6, 1.05) }); n--;
  }
}
// Somebody sat down there, out of the wind that no longer comes.
function nook(d, C, splat) {
  const { r } = d;
  for (let k = 0; k < 60; k++) {
    const q = d.at(k % 2 ? r.range(0.2, 0.36) : r.range(0.62, 0.78)), s = q.x > 0 ? -1 : 1, x = q.x + s * r.range(2.5, 3.6), z = q.z + r.range(-0.6, 0.6); if (Math.hypot(x - C.x, z - C.z) < C.r + 1.6 || d.depth(x, z) < 0.6 || d.toLane(x, z) < 2.1) continue;
    const back = d.set(r.pick(['weed_rocks', 'pots_wicker', 'driftwood', 'cask_sunk']), x + s * 0.7, z - 0.75, { s: 1, gap: 0.3, hide: 9, any: true }); const p = d.set('corpse_seated', x, z, { s: 1, flip: s > 0, gap: 0.1, exact: true, hide: 9 }) || d.set('corpse_lying', x - s * 0.2, z + 0.3, { s: 1, gap: 0.1, hide: 9 }); if (!p) { if (back) return; continue; }
    d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); const from = d.at(Math.min(0.94, d.uAt(p.z) - 0.1)), a = [from.x, from.z], b = [p.x - s * 0.5, p.z + 0.25], m = [(a[0] + b[0]) / 2 - s * 0.35, (a[1] + b[1]) / 2 + 0.5]; if (r.chance(0.6)) (d.marks.steps ||= []).push({ path: [a, m, b].map((w) => w.map((v) => Math.round(v * 1000) / 1000)), deep: 0.6 });      // his steps are still there, and none come back
    d.put(r.pick(['bundle', 'blankets', 'bag', 'bucket']), p.x - s * 0.85, p.z + 0.35, { gap: 0.3, s: 0.9 }); return;
  }
}
