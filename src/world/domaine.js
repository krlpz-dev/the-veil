// The domain: the park where the Nobles used to hunt. It was drawn with a ruler, and it is still straight: alleys, hedges cut square, and what was put there to be looked at.
// Two kinds of hedge. The tall one goes all round, and nobody gets through it. The others are as high as a man's chest: one walks into them, one can stay there, and one comes out on the other side (draft.js, wall: soft).
import { exact as Math } from '../core/exact.js';
import { clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { Splat } from './splat.js';
import { slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues } from './clues.js';
import { meets, widens } from './meets.js';
import { hideout } from './foret.js';

const SIZE = { solitude: [20, 34, 38], meute: [20.5, 36, 41], silence: [20, 31, 35], embuscade: [20, 35, 40], feu: [19, 28, 31], page: [19, 28, 31], depart: [18.5, 29, 29] };
const RADIUS = { solitude: 4.6, meute: 5.4, silence: 4.6, embuscade: 4.8, feu: 4.4, page: 4.3, depart: 3 };
// allee: a hedge on each side of the way from one end to the other, and lawns behind them. carres: beds cut square, on both sides, and paths between them. terrasse: open ground, hardly a hedge, stone along its edge. rond: hedges in a ring round the heart of the place.
const FORMS = { allee: { hedges: 'long', wide: 2.0 }, carres: { hedges: 'beds', wide: 1.9 }, terrasse: { hedges: 'few', wide: 2.3 }, rond: { hedges: 'ring', wide: 2.0 }, dedale: { hedges: 'maze', wide: 1.7 } };
const SUITS = { solitude: ['allee', 'carres', 'terrasse', 'rond'], meute: ['terrasse', 'rond', 'carres'], silence: ['rond', 'terrasse', 'allee'], embuscade: ['allee', 'carres'], feu: ['rond', 'carres'], page: ['rond', 'carres'], depart: ['terrasse'] };
export const LAWN = 0, LEAVES = 1, GRAVEL = 2, SLABS = 3;                     // the brush
export const HEDGE = { h: 1.24, t: 0.95 };                                    // metres: one that a man goes through, and whose head stays above it
const TALL = 2.7, NEAR = 0.8, EDGE = 1.0;                                      // the hedge round the park: at the back, in front of the lens; how thick
const ONCE = /^(basin|kennel|gate_park|spear_rack|manor|lodge)$/;

export function domaine(node, meta) {
  const own = SCENES.domaine[node.scene], [W, l0, l1] = own?.size || SIZE[node.kind] || SIZE.solitude, d = new Draft(node, meta, W, (l) => l.range(l0, l1)), { r, b } = d, kind = node.kind, starts = kind === 'depart'; d.limit = 110;
  d.refuses = (id) => ONCE.test(id) && !d.playing && d.props.some((p) => p.id === id);
  const name = node.scene && SCENES.domaine[node.scene] ? node.scene : r.pick(sceneNames('domaine', kind, node.exits.length)), scene = SCENES.domaine[name]; d.scene = name;
  const goes = scene.form?.split(' '), suits = goes ? SUITS[kind].filter((f) => goes.includes(f)) : SUITS[kind], form = d.form = r.pick(suits.length ? suits : goes), T = FORMS[form];

  // 1. the ways, all of them straight, and the ground inside the great hedge
  const C = starts ? hideout(d, scene) : alleys(d, T, scene.round || RADIUS[kind] || 4.5, scene), F = d.field(), e = d.entry, H = W / 2 - 2.1, back = starts ? 4.6 : 2.4, top = b.minZ + 4.3, z1 = e.z + back;
  F.add(slab(0, (top + z1) / 2, H, (z1 - top) / 2), 0.02); F.add(slab(e.x, z1 + 2, 1.55, 3), 0.02); for (const q of d.exits) F.add(slab(q.x, top - 2, 1.6, 3.2), 0.02); widens(d, F, []); scene.land?.(d, F, C); d.land(F, 0.04, false, true); d.reserve(e.x, e.z, 1.7); d.open(); d.park = { H, top, z1 };

  // 2. what this place is about, and then the hedges, which leave it alone
  const splat = d.splat = ground(d, C, form); play(d, scene, C, splat); if (kind === 'page' && !d.marks.page) page(d, C, splat); d.guard(d.landmark); meets(d);
  round(d); if (!scene.open) PLANS[T.hedges](d, C, scene);

  // 3. stone, in twos, and what nobody has picked up
  if (!scene.empty) lawns(d); lamps(d, C, scene); rim(d); outside(d); edges(d, splat); clues(d);
  return d;
}

// ---------------------------------------------------------------- the ways
// It comes in from the south, goes to the heart of the place, and leaves by the north. Every corner is a right one. Of two ways out, one goes left and the other right, from the same crossing.
function alleys(d, T, R, scene) {
  if (scene.lane) return led(d, scene, R);
  const { r, b, node } = d, two = node.exits.length > 1, m = r.sign(), A = d.W / 2 - 4.6, zi = b.maxZ - 5.6, zo = b.minZ + 4.6, uc = r.range(0.45, 0.55), zc = lerp(zi, zo, uc), w = T.wide;
  const x0 = m * A * r.range(0.3, 0.85), x1 = r.chance(0.35) ? x0 : -m * A * r.range(0.05, 0.4), x2 = two ? 0 : clamp(x1 + r.pick([-1, 1]) * A * r.range(0.5, 1), -A, A), zj = zc + R + r.range(0.6, 1.4), zk = lerp(zc - R, zo, 0.45);
  const turn = (x, z, X, w2 = w) => (Math.abs(X - x) < 0.8 ? [[X, z, w2]] : [[x, z + 0.9, w2], [x + Math.sign(X - x) * 0.45, z + 0.2, w2], [X - Math.sign(X - x) * 0.45, z - 0.2, w2], [X, z - 0.9, w2]]), throat = node.kind === 'meute' ? 1.5 : w;
  const first = [[x0, b.maxZ + 1.5, 1.6], [x0, zi, w], [x0, (zi + zj) / 2, w], ...turn(x0, zj, x1, throat), [x1, zc, w]];
  if (two) { d.lane([...first, ...turn(x1, zk, -A * 0.92), [-A * 0.92, zo, 1.8], [-A * 0.92, b.minZ - 1, 1.6]]); d.lane([[x1, zk + 1.3, w], ...turn(x1, zk, A * 0.92), [A * 0.92, zo, 1.8], [A * 0.92, b.minZ - 1, 1.6]]); } else d.lane([...first, ...turn(x1, zk, x2), [x2, zo, 1.8], [x2, b.minZ - 1, 1.6]]);
  if (node.kind === 'meute') d.choke = { x: x1, z: zj - 0.9, r: 1.5 };
  d.entry = { x: x0, z: zi, yaw: Math.PI }; node.exits.forEach((e, i) => { const x = two ? (i ? A : -A) * 0.92 : x2; d.exits.push({ x, z: zo, r: 1.5, side: two ? ['left', 'right'][i] : 'only', next: e.next, to: e.to }); });
  const side = x1 > 0.6 ? -1 : x1 < -0.6 ? 1 : r.sign(), C = { x: clamp(x1 + side * R * 0.42, b.minX + R + 1.4, b.maxX - R - 1.4), z: zc, r: R, side, lane: d.at(d.uAt(zc)) }; d.clearings.push(C); return C;
}

// A scene that is a place by itself says where one walks, and where its heart is.
function led(d, scene, R) {
  const { b, node } = d, m = d.r.sign(), H = d.W / 2 - 2.1, zi = b.maxZ - 5.6, zo = b.minZ + 4.6, l = scene.lane(zi, zo, m, H), x0 = l[0][0], x1 = l.at(-1)[0], e = node.exits[0]; d.lane([[x0, b.maxZ + 1.5, 1.6], ...l, [x1, b.minZ - 1, 1.6]]); d.entry = { x: x0, z: zi, yaw: Math.PI }; d.exits.push({ x: x1, z: zo, r: 1.5, side: 'only', next: e.next, to: e.to });
  const C = { ...scene.heart(m, H), r: R, lane: d.at(0.5) }; d.clearings.push(C); return C;
}

// ---------------------------------------------------------------- the hedges
// Along a line, wherever nothing is in the way: the alleys, the heart of the place, what stands there already. cuts: where there is a gap all the same.
function hedge(d, [x0, z0], [x1, z1], o = {}) {
  const l = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(l / 0.35)), t = o.t ?? HEDGE.t, h = o.h ?? HEDGE.h, C = d.clearings[0], keep = t / 2 + 0.18; let from = null, made = 0;
  const free = (x, z) => {
    if (d.depth(x, z) < t / 2 - 0.35 || d.toLane(x, z) < (o.lane ?? 1.42) + t / 2 || (!o.inside && C && Math.hypot(x - C.x, z - C.z) < C.r + 0.3 + t / 2)) return false; if (d.exits.some((e) => Math.hypot(e.x - x, e.z - z) < 2.3) || Math.hypot(d.entry.x - x, d.entry.z - z) < 2.2) return false;
    for (const [a, c, r] of d.keep) if (Math.hypot(a - x, c - z) < r + keep) return false; for (const p of d.props) if (Math.hypot(p.x - x, p.z - z) < shape(p.id).foot * p.s + keep) return false; for (const s of d.lone) if (Math.hypot(s[0] - x, s[1] - z) < s[2] + keep) return false;
    for (const q of d.solids) if (q.type === 'circle' && Math.hypot(q.x - x, q.z - z) < q.r + keep) return false; return !(o.cuts || []).some(([a, c]) => Math.hypot(a - x, c - z) < 0.85 + t / 2);
  };
  const at = (k) => [x0 + ((x1 - x0) * k) / n, z0 + ((z1 - z0) * k) / n];
  for (let k = 0; k <= n + 1; k++) { const ok = k <= n && free(...at(k)); if (ok && from === null) from = k; if (!ok && from !== null) { if ((k - 1 - from) * (l / n) >= (o.least ?? 1.5)) { d.wall([at(from), at(k - 1)], { h, t, soft: true }); made++; } from = null; } }
  return made;
}
const PLANS = {
  // One on each side, as long as the way is, and two or three across the lawns behind them.
  long(d) {
    const { r } = d, { H, top, z1 } = d.park, xs = [d.entry.x, d.clearings[0].lane.x, ...d.exits.map((e) => e.x)], used = [];
    const C = d.clearings[0], back = C.x + C.side * (C.r + 0.75); if (Math.abs(back) < H - 1) { used.push(back); hedge(d, [back, C.z - C.r - 0.4], [back, C.z + C.r + 0.4], { inside: true, cuts: [[back, C.z + r.range(-1, 1)]] }); }
    for (const x of xs) for (const k of [-1, 1]) { const X = x + k * r.range(2.45, 2.7); if (Math.abs(X) > H - 1.7 || used.some((u) => Math.abs(u - X) < 2.2)) continue; used.push(X); const c = r.range(z1 - 8, z1 - 5); hedge(d, [X, top + 0.9], [X, z1 - 0.9], { cuts: [[X, c], [X, c - r.range(6, 8)], [X, c - r.range(13, 16)]] }); }
    for (let z = z1 - r.range(4.5, 6.5); z > top + 3; z -= r.range(5.4, 7)) for (const k of [-1, 1]) hedge(d, [k * (H - 0.9), z], [k * 1.2, z], { lane: 2.1 });
  },
  // Beds: an angle, two sides of a square, now and then all four.
  beds(d) {
    const { r } = d, { H, top, z1 } = d.park; for (let z = z1 - 2.6; z > top + 2; z -= 4.5) for (let x = -H + 2.5; x < H - 1.4; x += 4.4) {
      const a = r.range(1.25, 1.5), c = r.range(1.1, 1.3), u = x + r.range(-0.25, 0.25), o = { least: 1.1 }, skip = r.int(0, 5), P = [[u - a, z - c], [u + a, z - c], [u + a, z + c], [u - a, z + c]]; for (let i = 0; i < 4; i++) if (i !== skip && !(skip > 3 && i === 2)) hedge(d, P[i], P[(i + 1) % 4], o);
    }
  },
  few(d) { const { r } = d, { H, top, z1 } = d.park; for (const k of [-1, 1]) { const X = k * (H - r.range(2.4, 2.9)); hedge(d, [X, top + 2.5], [X, z1 - 1.5], { cuts: [[X, r.range(-4, 4)], [X, r.range(5, 9)]] }); } hedge(d, [-H + 0.8, z1 - 5.5], [H - 0.8, z1 - 5.5], { lane: 2.2 }); },
  // Four quarters of a ring. One comes in between two of them.
  ring(d, C) {
    const { H, top, z1 } = d.park, R = C.r + 0.95, n = 40; let path = [];
    const ends = () => { if (path.length > 4) d.wall(path, { h: HEDGE.h, t: HEDGE.t, soft: true }); path = []; };
    for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI * 2 + 0.4, x = C.x + Math.cos(a) * R, z = C.z + Math.sin(a) * R * 0.94; if (d.toLane(x, z) < 1.95 || d.depth(x, z) < 0.4 || i % 14 === 0 || d.props.some((p) => Math.hypot(p.x - x, p.z - z) < shape(p.id).foot * p.s + 0.65)) ends(); else path.push([x, z]); } ends();
    for (const k of [-1, 1]) for (const z of [z1 - 3.4, top + 3.6]) hedge(d, [k * (H - 0.8), z], [0, z], { lane: 2 }); for (const k of [-1, 1]) hedge(d, [k * (H - 2.6), top + 1], [k * (H - 2.6), z1 - 1]);
  },
  // Rings, one inside the other, square, with one door each and never on the same side; and walls between two of them, where one has to turn back. It is higher than the others: here one does not see over.
  maze(d, C, scene) { scene.maze?.(d, C, hedge); },
};
// The great hedge. At the back it is as high as two men; on our side it is low, or it would hide who walks behind it.
function round(d) {
  const { H, top, z1 } = d.park, e = d.entry, o = EDGE / 2 - 0.15, wall = (a, c, h) => { if (Math.hypot(c[0] - a[0], c[1] - a[1]) > 0.7) d.wall([a, c], { h, t: EDGE }); };
  for (const k of [-1, 1]) wall([k * (H + o), top - o], [k * (H + o), z1 + o], 1.9);
  let x = -H - o; for (const q of [...d.exits].sort((a, c) => a.x - c.x)) { wall([x, top - o], [q.x - 1.95, top - o], TALL); x = q.x + 1.95; } wall([x, top - o], [H + o, top - o], TALL);
  wall([-H - o, z1 + o], [e.x - 1.95, z1 + o], NEAR); wall([e.x + 1.95, z1 + o], [H + o, z1 + o], NEAR);
}

// ---------------------------------------------------------------- the brush
// Gravel in the alleys, and their edges are clean; grass that nobody cuts any more; dead leaves at the foot of what is green.
function ground(d, C, form) {
  const { noise } = d, P = d.A;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.4), n2 = noise(x, z, 0.8, 1), t = P.at(x, z), g = 1 - smoothstep(1.18, 1.5, t + n2 * 0.14 + n * 0.08), c = form === 'dedale' ? 0 : 1 - smoothstep(C.r - 0.7, C.r - 0.25, Math.hypot(x - C.x, (z - C.z) / 0.94) + n2 * 0.18);
    const gravel = Math.max(g, c) * (0.86 + n2 * 0.14), leaf = (1 - gravel) * smoothstep(0.25, 0.75, noise(x, z, 3.4, 7) + n2 * 0.3) * 0.8; o[GRAVEL] = gravel; o[LEAVES] = leaf + gravel * smoothstep(0.55, 0.9, noise(x, z, 2.2, 11)) * 0.35; o[SLABS] = 0; o[LAWN] = Math.max(0.04, 1 - gravel - leaf);
  });
}
function edges(d, splat) { const { r } = d; for (const w of d.walls) for (const [x, z] of w.path) if (r.chance(0.8)) splat.dab(x + r.range(-0.4, 0.4), z + 0.75, r.range(0.8, 1.3), LEAVES, 0.75, d.noise, 1.3); for (const p of d.props) if (!p.y && shape(p.id).solid > 0.3 && Math.abs(p.x) < d.W / 2) splat.dab(p.x, p.z + 0.15, shape(p.id).foot * p.s * 1.25, r.chance(0.5) ? LEAVES : LAWN, 0.6, d.noise, 1.4); }

// ---------------------------------------------------------------- what stands there
const PAIRS = ['statue_hood', 'urn_reeds', 'topiary', 'statue_hound', 'topiary', 'urn_reeds'];
// On the lawns: the same thing on both sides, as far from the way on the right as on the left.
function lawns(d) {
  const { r } = d; let n = 0; const bag = r.shuffle(PAIRS);
  for (const u of r.shuffle([0.14, 0.3, 0.44, 0.6, 0.76, 0.88])) { if (n > 4) break; const id = bag[n % bag.length], q = d.at(u), o = r.range(2.1, 2.5) + shape(id).foot * 0.4; let put = 0; for (const k of [-1, 1]) if (d.set(id, q.x + q.nx * k * o, q.z + q.nz * k * o, { s: r.range(0.94, 1.03), flip: k > 0, gap: 0.35, hide: 9 })) put++; if (put) n++; }
  for (let k = 0, m = r.int(4, 7); k < 60 && m > 0; k++) { const q = d.at(r.next()), s = r.sign(), x = q.x + s * r.range(2.6, 6.5), z = q.z + r.range(-2, 2); if (d.depth(x, z) < 0.6) continue; if (d.set(r.pick(['topiary', 'hedge_block', 'bench_stone', 'urn_reeds', 'bush_dark', 'bush_dark', 'statue_headless', 'tree_dead_a']), x, z, { s: r.range(0.92, 1.04), gap: 0.6, hide: 5 })) m--; }
}
// Lamps, along the alleys. Not all of them burn.
function lamps(d, C, scene) {
  const { r } = d; if (scene.dark) return; let lit = 0; for (const u of [0.2, 0.36, 0.64, 0.82]) { const q = d.at(u), s = r.sign(); for (const k of [s, -s]) { const x = q.x + q.nx * k * 1.95, z = q.z + q.nz * k * 1.95; if (Math.hypot(x - C.x, z - C.z) < 2.4) continue; const p = d.set('lamp_iron', x, z, { s: 1, gap: 0.3, hide: 30, exact: true, flip: false, ...(lit > 1 && { out: true }) }); if (!p) continue; if (lit < 2 && r.chance(0.8)) { d.light('candles', p.x, p.z + 0.1, { y: 2.1, radius: 5.6, intensity: 1.05 }); } lit++; break; } }
}
// At the foot of the great hedge: what grows where nobody cuts, what leans there, what has been left.
function rim(d) {
  const { r, rim: l } = d; for (let i = 0; i < l.length; i += 2) { const p = l[i]; if (p.nz > 0.6 || Math.abs(p.z) > d.L / 2 - 2 || r.chance(0.45)) continue; const o = r.range(0.35, 0.8); d.set(r.pick(['grass_b', 'grass_a', 'fern_bronze', 'grass_b', 'bush_dark', 'bones', 'ivy']), p.x - p.nx * o, p.z - p.nz * o, { s: r.range(0.75, 1.05), gap: 0.5, hide: 12 }); }
  for (let k = 0; k < 3; k++) { const q = d.at(r.range(0.1, 0.9)); d.decal(r.pick(['stain', 'cracks', 'stain']), q.x + r.range(-2, 2), q.z + r.range(-1, 1), r.range(1.2, 1.9), { alpha: r.range(0.3, 0.6) }); }
}
// Beyond it the park goes on: other hedges, the tops of old trees, and once in a while the house.
function outside(d) {
  const { r, b } = d, { H, top, z1 } = d.park, o = (s = 1) => ({ s: s * r.range(0.95, 1.05), force: true, exact: true, any: true });
  const house = d.scene === 'manoir' ? 1 : r.chance(0.22); if (house && !d.marks.house) { const x = clamp(-(d.exits[0]?.x || 0) * 0.5, -3.5, 3.5); d.put('manor', x, top - 4.6, { ...o(), flip: false, s: 1 }); d.marks.house = { x, z: top - 4.6 }; d.light('candles', x, top - 4.2, { y: 1.6, radius: 6, intensity: 0.7, far: true }); }
  for (const z of [top - 3.2, top - 6]) for (let x = b.minX + r.range(0, 1.5); x < b.maxX; x += r.range(3.2, 4.4)) { if (d.exits.some((e) => Math.abs(e.x - x) < 2.6) || (d.marks.house && Math.abs(x - d.marks.house.x) < 7.4)) continue; d.put(r.pick(['topiary', 'tree_yew', 'topiary', 'tree_dead_a', 'hedge_block', 'tree_yew']), x, z + r.range(-0.5, 0.5), o(1.05)); }
  for (const k of [-1, 1]) for (let z = top; z < z1 + 2; z += r.range(3.4, 5)) d.put(r.pick(['topiary', 'tree_yew', 'topiary', 'hedge_block']), k * (H + r.range(1.9, 2.8)), z, o(1.02));
  for (let x = b.minX; x < b.maxX + 1; x += r.range(2.8, 3.8)) if (Math.abs(x - d.entry.x) > 2.7) d.put(r.pick(['topiary', 'hedge_block', 'bush_dark', 'topiary']), x, z1 + r.range(2.1, 3), o(1.05));
}
