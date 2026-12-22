import { shape } from './shapes.js';

// The fires. Who sat there is told only by what was left round the flames; the side of the way stays free, somebody will sit down.
// Two bowls in every camp: the game may speak of them.
// [id, metres away from the way, metres towards the lens, options]. What has a front looks at the fire.
const LEFT = { corpse_seated: 1, corpse_seated_2: 1, bed: 1, cage: 1, cart: 1, bucket: 1, mirror: -1, weapon_rack: -1 }; // which way it was painted
const round = (id, rx, rz, turns, o) => turns.map((t) => [id, Math.cos(t) * rx, Math.sin(t) * rz, o]);
const ROW = [-2.05, -1.52, -1.0, -0.48, 0.04], BOWLS = ['bowls', -0.95, 0.6];

const CAMPS = {
  // Two bowls. Somebody has just left, somebody has not.
  halte: [BOWLS, ['log', 1.75, -0.45, { flip: 0 }], ['bench', -1.55, -1.3], ['corpse_seated', 0.5, -1.95], ['bundle', 1.35, 0.75], ['shoes', 0.95, -1.05]],
  // The last watch. The racks are full.
  garde: [BOWLS, ['crates', 1.9, -1.4], ['barrel', 2.7, -0.7], ['bench', 1.7, 0.2], ['corpse_seated', 0.4, -1.9], ['bundle', -0.9, -1.2], ['weapon_rack', 1, -3.1], ['bones', -0.3, 1.5], ['stakes', 3, 1.6]],
  // They all got up at the same time, except one.
  repas: [BOWLS, ['table', 1.35, -1.55, { s: 1.05 }], ['chair', 0.25, -2.0], ['chair', 2.4, -1.7], ['chair', 1.75, -0.4], ['corpse_seated', -0.75, -1.65], ['barrel', 2.7, -0.8], ['bucket', 1.0, 0.95]],
  // They folded everything, put their shoes in a row, and went in barefoot. The small ones as well.
  manteaux: [BOWLS, ...round('shoes', 1.4, 1.2, ROW, { s: 1 }), ...round('clothes_folded', 2.05, 1.8, ROW, { s: 1.12 }), ['doll', 2.2, 0.75, { s: 1.15 }]],
  // Four round the fire. One place is left.
  veillee: [BOWLS, ['corpse_seated_2', 0.35, -1.78], ['corpse_seated', 1.55, -0.95], ['corpse_seated', 1.6, 0.5], ['corpse_seated', -0.85, -1.5], ['candles', 1.15, -1.6], ['bowls', 0.9, -0.75], ['bowls', 0.95, 0.35], ['bundle', 2.4, -0.2]],
  // He could see the fire. The bowls are just too far.
  cage: [['cage', 1.75, -1.1, { s: 1.12 }], ['bowls', 0.95, -0.6], ['chair', 0.2, -1.8], ['shoes', 2.35, -0.3], ['skulls', 2.6, -1.35], ['bucket', -0.75, -1.2], ['bench', 1.6, 0.85]],
  // She was getting ready.
  toilette: [BOWLS, ['mirror', 1.38, -1.4, { s: 1.08 }], ['chair', 0.3, -1.7], ['clothes_folded', 1.15, -0.5], ['bucket', 2.3, -0.6], ['candles', 2.12, -1.45], ['candles', 0.8, -2.1], ['shoes', 1.75, 0.35], ['bundle', -0.85, -1.2]],
  // They were leaving. Only the cradle was not loaded yet.
  fuite: [BOWLS, ['cart', 1.45, -2.35], ['cradle', 1.5, -0.45], ['chair', 0.1, -1.6], ['doll', 0.85, 0.85], ['bundle', -0.95, -1.2], ['bundle', 2.6, -0.85], ['clothes_folded', 2.2, 0.15]],
  // The one who digs is resting. One hole is still open.
  fossoyeur: [BOWLS, ['grave_open', 1.85, -0.85], ['corpse_seated', 0.15, -1.9], ['grave_a', 1.35, -2.4], ['grave_b', 2.45, -2.35], ['grave_a', 3.35, -1.55], ['shoes', 0.85, -1.15], ['bundle', -0.95, -1.2]],
  // Seats for three.
  bucherons: [BOWLS, ['stump', 1.75, -0.45], ['stump', 0.5, -1.9], ['stump', -1.1, -1.65], ['corpse_seated', 1.7, -1.55], ['log', 2.75, -2.2], ['log', 3.15, -1.2], ['bucket', 1.2, 0.85]],
  // They had carried the bed out, close to the warmth.
  chevet: [BOWLS, ['bed', 1.55, -1.2], ['chair', 0.15, -1.75], ['candles', 2.65, -1.7], ['candles', 0.95, -2.1, { s: 0.9 }], ['bowls', 1.0, 0.65], ['bucket', 2.3, 0.15], ['shoes', 1.0, -0.35], ['clothes_folded', -0.55, -1.3]],
  // In a broken tower, the last column has become a seat.
  colonne: [BOWLS, ['column_fallen', 1.7, -0.7], ['barrel', -1.7, -1.3], ['crates', -2.4, -0.9], ['corpse_seated', 0.35, -1.9], ['bench', -0.8, -1.9], ['bundle', 1.3, 0.9]],
  // At the feet of somebody made of stone.
  statue: [BOWLS, ['statue_headless', 1.2, -1.9, { s: 1.2 }], ['candles', 0.45, -1.3, { s: 0.9 }], ['candles', 1.95, -1.25, { s: 0.9 }], ['bench', -1.35, -1.35], ['corpse_seated', 1.75, -0.1], ['bundle', 1.2, 0.95]],
  // Three cradles, close to the warmth. Whoever watched over them got up too fast.
  berceaux: [BOWLS, ['cradle', 0.05, -1.7], ['cradle', 1.35, -1.1], ['cradle', 1.6, 0.35], ['chair', 0.85, -2.25], ['doll', 0.8, 0.95, { s: 1.3 }], ['clothes_folded', 2.15, -0.5], ['bucket', -0.95, -1.15]],
};
const AT = {
  foret: ['halte', 'fuite', 'fossoyeur', 'bucherons', 'veillee', 'manteaux', 'berceaux'],
  ruines: ['repas', 'colonne', 'statue', 'veillee', 'toilette', 'chevet', 'cage', 'manteaux'],
  cour: ['garde', 'repas', 'veillee', 'cage', 'toilette', 'manteaux'],
};
export const campNames = (biome) => AT[biome] || [];

const NUDGE = [[0, 0], [0.4, -0.3], [-0.35, -0.35], [0.5, 0.4], [0.1, -0.8]]; // what finds no room moves a step, never across the fire

// Lights the fire near (x0, z0), where the ways allow it. s: the side away from the way. earth: the layer of the brush it burns on.
// The run says which camp (node.camp), so that none comes twice; without it, chance does.
export function camp(d, x0, z0, s, splat, earth = 2) {
  const { x, z } = d.aside(d.beside(x0, z0, 2.1), z0, 0.55), names = campNames(d.node.biome), id = d.camp = names.includes(d.node.camp) ? d.node.camp : d.r.pick(names), L = CAMPS[id];
  d.marks.fire = { x, z }; d.landmark = { x, z }; d.put('campfire', x, z, { s: 1.1, force: true, flip: false }); d.light('camp', x, z); d.decal('ash', x, z, 2.35);
  splat.dab(x, z, earth === 1 ? 2.1 : 1.85, earth, 0.9, d.noise, 1.22); d.reserve(x - s * 1.6, z + 0.6, 0.7); d.guard({ x, z: z + 0.3 }, 11); d.guard({ x: x + s * 1.5, z: z - 0.1 }); // nothing grows in front of them
  // Where the way bends behind the fire, or a wall stands there, the whole company turns round it until it has room.
  const at = (q, t) => (q === BOWLS ? [q[1], q[2]] : [q[1] * Math.cos(t) - q[2] * Math.sin(t), q[1] * Math.sin(t) + q[2] * Math.cos(t)]); let turn = 0, most = -1;
  for (const t of [0, 0.3, 0.6, 0.9, 1.2, -0.35]) { let n = 0; for (const q of L) { const S = shape(q[0]); if (!S.solid) continue; const [a, b] = at(q, t), u = x + s * a, v = z + b; if (d.clear(u, v, S.solid) && d.depth(u, v) > 0.35 && !d.bumps(u, v, S.foot, 0.1)) n++; } if (n > most) { most = n; turn = t; } }
  for (const q of L) {
    const k = q[0], o = q[3], [a, b] = at(q, turn), u = s * a, flip = k === 'bench' ? u * b > 0 : k === 'log' ? (o ? s < 0 : u * b < 0) : LEFT[k] ? LEFT[k] * u < 0 : undefined;
    for (const [e, f] of NUDGE) if (d.set(k, x + u + s * e, z + b + f, { gap: 0.1, hide: 40, ...o, flip })) break;
  }
  return { x, z, id };
}
