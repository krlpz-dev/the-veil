// Under the rock: rooms that water has made, and the ways it has found from one to the next, as wide as one weapon. Nobody has cut anything there: nothing is straight, and nothing is ever seen whole.
// The rock goes up all round them into the dark (relief.js, gfx/crag.js). In front of us it stays low, like a hill cut open, and hides nothing. For whoever is in there it goes up to the vault everywhere.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft, HIGH } from './draft.js';
import { Splat } from './splat.js';
import { oval, slab } from './geom.js';
import { relief, shuts } from './relief.js';
import { shape } from './shapes.js';
import { shore } from './shore.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { desk } from './scenes.crypte.js';
import { clues } from './clues.js';
import { wider } from './detour.js';
import { meets, widens } from './meets.js';
import { way } from './foret.js';
import { comesDown, echoes } from './crypte.js';

const SIZE = { solitude: [17.8, 33, 37], meute: [18, 34, 38], silence: [17.8, 30, 34], embuscade: [17.8, 34, 38], feu: [17, 28, 30], page: [17, 28, 30] };
// salle: one great room. lac: the same, and half of it is black water. bassin: white water, against the rock. boyau: hardly anything but a way, with a hollow here and there. chapelet: rooms one after the other.
// room: the radius of the great one. hollows: how many small ones beside the way. columns: how many go up to the vault.
const FORMS = {
  salle: { calm: 0.85, wide: [1.55, 1.85], room: 5.4, hollows: [1, 2], columns: [2, 4] },
  lac: { calm: 0.5, wide: [1.6, 1.85], room: 4.6, hollows: [0, 1], columns: [1, 2], water: true },
  boyau: { calm: 1, wide: [1.44, 1.62], room: 3.5, hollows: [2, 3], columns: [0, 1] },
  chapelet: { calm: 1, wide: [1.5, 1.7], room: 4.3, hollows: [2, 3], columns: [1, 2], more: true },
  bassin: { calm: 0.5, wide: [1.6, 1.85], room: 4.6, hollows: [0, 1], columns: [0, 1], water: 'white' },
};
const SUITS = { solitude: ['salle', 'chapelet', 'salle', 'lac'], meute: ['salle', 'salle', 'chapelet'], silence: ['lac', 'salle', 'chapelet'], embuscade: ['boyau', 'chapelet', 'boyau'], feu: ['salle'], page: ['salle'] };
const EARTH = 1, MUD = 2, SHINGLE = 3;

export function cavernes(node, meta) {
  const own = SCENES.cavernes[node.scene]?.plan, [W, l0, l1] = own ? own.SIZE(node) : SIZE[node.kind] || SIZE.solitude, d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r } = d, kind = node.kind; d.limit = 126; d.earth = EARTH; d.abyss = d.under = d.inside = true;
  const name = node.scene && SCENES.cavernes[node.scene] ? node.scene : r.pick(sceneNames('cavernes', kind, node.exits.length)), scene = SCENES.cavernes[name]; d.scene = name;
  const goes = scene.form?.split(' '), suits = goes ? SUITS[kind].filter((f) => goes.includes(f)) : SUITS[kind], form = d.form = r.pick(suits.length ? suits : goes), T = FORMS[form];

  // 1. what water has hollowed out
  const small = /^(feu|page)$/.test(kind), C = own ? own.digs(d) : way(d, 'sentier', { calm: T.calm, wide: () => r.range(...T.wide), radius: { [kind]: small ? 4.3 : T.room } }), F = d.field();
  if (own) { own.carves(d, F); closes(d, F); } else hollow(d, F, C, T); widens(d, F); d.land(F, 0.06); d.reserve(d.entry.x, d.entry.z, 1.7); d.open();
  d.relief = relief(d, { up: () => 9, high: (x, z) => 2.9 + d.noise(x, z, 5, 8) * 0.5, vault: true, flat: d.lake ? (x, z) => shore(d.lake, x, z) - 0.05 : null }); shuts(d, HIGH);

  // 2. what this place is about
  const splat = d.splat = ground(d); play(d, scene, C, splat); if (kind === 'page') page(d, C, splat, desk(d, C)); d.guard(d.landmark);
  if (d.nook) lootNook(d, d.nook, splat); meets(d); comesDown(d);

  // 3. what has grown there, what one sees it by, what one hears
  columns(d, C, T); if (d.rooms) { for (const q of d.rooms) if (q.role === 'end' || (q.role !== 'start' && r.chance(0.72))) lights(d, { ...q, r: Math.min(q.hw, q.hh) }, q.role === 'end' ? d.landmark || q : q, 0); lights(d, C, null); } else lights(d, C); gates(d); litter(d); soils(d, splat); clues(d); echoes(d, [2, 4], 0);
  return d;
}

// ---------------------------------------------------------------- the rooms
function hollow(d, F, C, T) {
  const { r, b, W } = d, s = C.side, far = (x, z, m) => Math.hypot(x - C.x, z - C.z) > C.r + m && d.exits.every((e) => Math.hypot(e.x - x, e.z - z) > m + 2) && Math.hypot(d.entry.x - x, d.entry.z - z) > m + 1.2, taken = [];
  for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1));
  // the great one: two rounds into one another, never a circle
  F.add(oval(C.x, C.z, C.r * 1.04, C.r * 0.88, r.range(-0.4, 0.4)), 0.9); F.add(oval(C.x - s * C.r * 0.35, C.z + r.sign() * C.r * r.range(0.35, 0.55), C.r * 0.62, C.r * 0.5, r.range(-0.5, 0.5)), 0.9);
  if (T.more) for (const u of [r.range(0.16, 0.22), r.range(0.8, 0.86)]) { const q = d.at(u), k = q.x > 0 ? -1 : 1; F.add(oval(q.x + k * 0.9, q.z, r.range(2.4, 3), r.range(2, 2.5), r.range(-0.4, 0.4)), 0.7); }
  // the small ones, beside the way
  for (let n = r.int(...T.hollows), i = 0; i < 50 && n > 0; i++) {
    const l = r.pick(d.lanes), q = d.at(r.range(0.12, 0.88), l), k = r.sign(), rx = r.range(1.4, 1.9), rz = r.range(1.2, 1.6), x = q.x + k * (q.w + r.range(0.7, 1.2)), z = q.z; if (!far(x, z, 1.5) || Math.abs(x) > W / 2 - 2 || d.toLane(x, z) < q.w + 0.5 || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 4.4)) continue;
    F.add(oval(x, z, rx, rz, r.range(-0.4, 0.4)), 0.5); taken.push({ x, z, s: k }); n--;
  }
  d.nook = taken[0] || null; d.hollows = taken; if (T.water) water(d, F, C, T.water === 'white');
  F.rough(d.noise, 0.42, 2.3).rough(d.noise, 0.15, 0.8, 1);
  for (const l of d.lanes) F.ribbon(l.map((q) => [q[0], q[1], 1.4]));                                    // whatever the noise has closed, one still gets through, and a weapon with him
  if (d.lake) { const l = d.lake, wet = (x, z) => shore(l, x, z) - 0.12; wet.box = [l.x - l.rx * 1.3, l.z - l.rz * 1.3, l.x + l.rx * 1.3, l.z + l.rz * 1.3]; F.cut(wet, 0.12); }
  closes(d, F);
}
function closes(d, F) {
  const { b, W } = d; for (const k of [-1, 1]) F.cut(slab(k * (W / 2 + 4.55), 0, 5, d.L), 0.3); F.cut(slab(0, b.maxZ + 4.6, W, 5), 0.3); F.cut(slab(0, b.minZ - 4.6, W, 5), 0.3);
}

// ---------------------------------------------------------------- what stands there
// Stone that has come down to stone. They stand where nobody walks, and one sees between them; never in front of the water.
function columns(d, C, T) {
  const { r } = d; let n = r.int(...T.columns);
  for (let k = 0; k < 60 && n > 0; k++) { const a = r.range(0, TAU), q = C.r * r.range(0.45, 0.95), x = C.x + Math.cos(a) * q, z = C.z + Math.sin(a) * q * 0.9; if (d.depth(x, z) < 0.35 || d.landmark && Math.hypot(d.landmark.x - x, d.landmark.z - z) < 1.9 || d.lake && z > d.lake.z - d.lake.rz * 0.7 && shore(d.lake, x, z) < 1.8) continue; if (d.set(r.chance(0.6) ? 'limestone_tall' : 'stalagmites', x, z, { s: r.range(0.92, 1.12), gap: 0.7, hide: 3 })) n--; }
}
// On both sides of a way out: one knows it by them.
function gates(d) {
  for (const e of d.exits) for (const k of [-1, 1]) { const p = d.rim.filter((q) => q.nx * k > 0.55 && Math.abs(q.z - e.z + 0.3) < 1.2 && Math.abs(q.x - e.x) < 3).sort((a, c) => Math.abs(a.x - e.x) - Math.abs(c.x - e.x))[0]; if (p) d.set(d.r.pick(['cone_a', 'cone_b', 'cone_c', 'stalagmites']), p.x - p.nx * 0.12, p.z, { s: d.r.range(0.9, 1.15), gap: 0.3, hide: 30, any: true, flip: k > 0 }); }
}
function lootNook(d, n, splat) {
  const { r } = d, k = n.s, p = d.put(r.chance(0.3) ? 'corpse_seated_2' : 'corpse_seated', n.x + k * 0.55, n.z - 0.3, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.2, n.z, { s: 1, gap: 0.1 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); splat.dab(p.x, p.z + 0.1, 1.2, EARTH, 0.8, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 }); d.put(r.pick(['bundle', 'blankets', 'bag', 'bowls']), p.x - k * 0.8, p.z + 0.35, { gap: 0.3, s: 0.9 });
}
// One flame to the great room: what the scene has lit, or a fire that somebody has left in a basket of iron. Then one or two on the way, far from it and from each other. Between them, nothing at all.
const FAR = 8;
function lights(d, C, about = d.landmark || C, more) {
  const { r } = d, flames = () => d.lights.filter((l) => l.kind !== 'moon'), near = (x, z, list) => list.reduce((a, l) => Math.min(a, Math.hypot(l.x - x, l.z - z)), 99);
  const make = (x, z, tall) => {
    if (tall) { const p = d.set('brazier', x, z, { s: 1, gap: 0.3, exact: true, hide: 14 }); if (p) d.light('brazier', p.x, p.z, { radius: 6.6, intensity: 1.35 }); return p; }
    if (r.chance(0.45)) return d.post(x, z, { hide: 30 }, { radius: 5, intensity: 1 });
    const p = d.set(r.pick(['candles', 'candles_2']), x, z, { s: 1, gap: 0.2, hide: 40, exact: true }); if (p) { d.light('candles', p.x, p.z + 0.2, { y: 0.55, radius: 4.9, intensity: 1.05 }); d.lit = true; } return p;
  };
  if (about && !d.sky && !d.lake && near(C.x, C.z, flames()) > C.r + 1) for (let k = 0; k < 80; k++) { const a = k * 2.4, q = 1.1 + 0.32 * Math.sqrt(k % 40) * 1.6, x = about.x + Math.cos(a) * q, z = about.z + Math.sin(a) * q * 0.8; if (k < 40 && (Math.sin(a) < 0 || Math.abs(Math.cos(a) * q) < 0.9)) continue; if (d.depth(x, z) > 0.5 && make(x, z, true)) break; }      // before it and to one side, or else wherever there is room
  let want = more ?? r.int(1, 2); if (want) for (const p of r.shuffle(d.rim)) { if (want <= 0) break; const x = p.x - p.nx * 0.5, z = p.z - p.nz * 0.5; if (p.nz > 0.3 || Math.abs(z) > d.L / 2 - 4 || near(x, z, flames()) < FAR || Math.hypot(x - d.entry.x, z - d.entry.z) < 2.4) continue; if (make(x, z, false)) want--; }
}
// Along the rock. Large things come once or twice in a place, and never all of them.
const LARGE = ['stalagmites', 'wet_rocks', 'stalagmites', 'boulders_a', 'wet_rocks', 'limestone_tall'], FOOT = ['cone_a', 'cone_b', 'cone_c', 'boulders_b', 'rubble_b', 'cone_c', 'cone_a', 'mushrooms', 'bones'], LOWS = ['rubble_b', 'boulders_b', 'mushrooms', 'cone_a', 'bones', 'rubble_b'];
function litter(d) {
  const { r, rim } = d, n = rim.length, from = r.int(0, n - 1), large = r.shuffle([...LARGE]).slice(0, 4), had = {}; let skip = 0, bag = [], since = 9;
  for (let k = 0; k < n; k++) {
    const p = rim[(k + from) % n]; if (skip-- > 0 || Math.abs(p.z) > d.L / 2 - 1.2) continue; if (d.lake && shore(d.lake, p.x + p.nx * 0.5, p.z + p.nz * 0.5) < 0.2) { if (r.chance(0.4)) d.set(r.pick(['cone_b', 'boulders_b', 'cone_c', 'rubble_b']), p.x - p.nx * 0.25, p.z - p.nz * 0.25, { s: r.range(0.6, 0.9), gap: 0.6, hide: 4 }); skip = 2; continue; }
    const back = p.nz < -0.6, side = Math.abs(p.nx) > 0.6; if (!bag.length) bag = r.shuffle([...FOOT]);
    const big = (back || side) && ++since > 4 ? large.find((id) => (had[id] || 0) < 2) : null, id = big || (back || side ? bag.pop() : r.pick(LOWS)), S = shape(id), o = Math.max(S.foot * 0.5, 0.16), m = S.mid || [0, 0], x = p.x - p.nx * o - m[0], z = p.z - p.nz * o - m[1] * 0.6;
    if (d.set(id, x, z, { s: r.range(0.84, 1.12), gap: 0.6, hide: 4, any: true })) { skip = r.int(0, back ? 2 : 4); if (big) { had[id] = (had[id] || 0) + 1; large.push(large.shift()); since = 0; } }
    else if (d.set(r.pick(LOWS), p.x - p.nx * 0.3, p.z - p.nz * 0.3, { s: r.range(0.7, 0.92), gap: 0.7 })) skip = r.int(1, 4);
  }
  for (let k = 0; k < 90 && d.props.length < 66; k++) { const p = r.pick(rim), o = r.range(0.3, 0.8); if (Math.abs(p.z) < d.L / 2 - 1.5) d.put(r.pick(LOWS), p.x - p.nx * o, p.z - p.nz * o, { s: r.range(0.6, 0.95), gap: 0.5 }); }
}

// ---------------------------------------------------------------- the brush on the ground
// Bare rock, earth where one walks, mud where it stays wet, and the pebbles of a stream that has gone elsewhere.
function ground(d) {
  const { noise, A, F, lake: l } = d;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.4), n2 = noise(x, z, 0.8, 1), t = A.at(x, z) + n * 0.24 + n2 * 0.14, edge = smoothstep(-0.7, 0.05, F.at(x, z) + n * 0.3 + n2 * 0.15), beach = l ? 1 - smoothstep(0.3, 1.7, shore(l, x, z) + n * 0.6) : 0;
    const bed = Math.max(beach, smoothstep(0.32, 0.12, Math.abs(noise(x, z, 6.5, 7))) * smoothstep(-0.1, 0.35, noise(x, z, 9, 11)) * (1 - edge)), wet = smoothstep(0.5, 0.9, noise(x, z, 4.4, 9)) * (1 - bed), trod = clamp((1 - smoothstep(0.5, 1.15, t)) * (0.75 + n * 0.5)) * (1 - bed) * (1 - wet);
    o[SHINGLE] = bed; o[MUD] = wet; o[EARTH] = trod * 0.85; o[0] = Math.max(0.05, 1 - bed - wet - trod * 0.85);
  });
}
function soils(d, splat) {
  const { r } = d; for (const p of d.props) { if (p.y) continue; if (/^(shaft_winch|ore_cart|pickaxes|corpse_)/.test(p.id)) splat.dab(p.x, p.z + 0.1, shape(p.id).foot * p.s * 1.5, EARTH, 0.8, d.noise, 1.3); }
  for (let k = 0; k < 4; k++) { const q = d.at(r.range(0.08, 0.92)); d.decal(r.pick(['cracks', 'puddle', 'cracks_2', 'moss']), q.x + r.range(-1.6, 1.6), q.z + r.range(-0.8, 0.8), r.range(1.4, 2.2), { alpha: r.range(0.45, 0.8) }); }
}

// ---------------------------------------------------------------- the lake
// Black water in the near half of a room: one comes along it, and round it, and what stands on the far side is upside down in it all the way.
// The white one lies against the rock on the far side, and one comes to it from here.
function water(d, F, C, white) {
  const { r, W } = d, s = C.side, rz = white ? r.range(2.8, 3.1) : r.range(3.2, 3.8), z = white ? C.z - C.r * 0.88 + rz - 0.9 : C.z + rz + 0.6; let near = -99; for (const l of d.lanes) for (const p of l) if (Math.abs(p[1] - z) < rz * 1.1) near = Math.max(near, s * p[0]);      // the bend of the way that comes nearest to it
  const rx = Math.min(3.8, (W / 2 - 0.8 - near - 1.45) / 2); d.lake = { x: s * (near + 1.45 + rx), z, rx, rz, a: r.range(0, TAU), b: r.range(0, TAU), ...(white ? { milk: true } : { mirror: true }) }; if (white) { F.add(oval(d.lake.x, z + 0.5, rx * 1.06, rz * 1.04, 0), 0.5); F.add(oval(d.lake.x - s * 0.5, z + rz + 0.9, rx * 0.95, 1.7, 0), 0.6); return; } F.add(oval(d.lake.x, z, rx * 1.1, rz * 1.14, 0), 0.5); F.add(oval(d.lake.x - s * 0.6, C.z - 0.9, rx * 0.95, 2, 0), 0.6);
}
