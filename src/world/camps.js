import { exact as Math } from '../core/exact.js';
import { shape } from './shapes.js';

// The fires. Who sat there is told only by what was left round the flames; the side of the way stays free, somebody will sit down.
// Two bowls in every camp: the game may speak of them.
// [id, metres away from the way, metres towards the lens, options]. What has a front looks at the fire.
const LEFT = { corpse_seated: 1, corpse_seated_2: 1, bed: 1, cage: 1, cart: 1, bucket: 1, mirror: -1, weapon_rack: -1, loft: -1 }; // which way it was painted. Coffins and tombs, which have a middle of their own (mid), show their long side
const BOWLS = ['bowls', -0.95, 0.6];
const HELD = { grange: ['fire_tub', 1.15, { y: 0.36, size: 0.72 }] };      // where it does not burn on the ground: in what, how large that is, and its flame

const CAMPS = {
  // Two bowls. Somebody has just left, somebody has not.
  halte: [BOWLS, ['log', 1.75, -0.45, { flip: 0 }], ['stump', -1.45, -1.3], ['corpse_seated', 0.5, -1.95], ['bundle', 1.35, 0.75], ['firewood', 2.5, -1.9]],
  // Three seats round the fire. One of them is still there, on the ground.
  // the strand: an overturned hull against the wind, and what one sits on when there is not a tree for miles
  coque: [BOWLS, ['boat_down', 1.2, -2.5], ['corpse_seated', 1.55, -1.05], ['cask_sunk', -1.25, -1.35], ['driftwood', 2.5, 0.35, { s: 0.8 }], ['bundle', -0.5, -1.75], ['rope_coil', -1.75, 0.35]],
  epaves: [BOWLS, ['nets', 0.7, -2.55], ['driftwood', 1.75, -0.6, { s: 0.85 }], ['corpse_seated', 0.35, -1.7], ['barrel', -1.3, -1.45], ['cask_sunk', 1.45, 0.75], ['bundle', -1.7, -0.35], ['rope_coil', 2.4, 0.6]],
  // the last camp: they had pulled their beds up to it; the drum served as a table
  bivouac: [BOWLS, ['cot', 1.7, -1.25], ['corpse_seated', 0.3, -1.95], ['drum', -1.2, -1.3], ['arrow_barrel', 2.75, -0.6], ['helmets', 1.25, 0.95], ['blankets', -1.6, 0.25]],
  revue: [BOWLS, ['corpse_seated_2', 0.35, -1.85], ['corpse_seated', 1.65, -0.85], ['shields', 2.6, -1.7], ['spears', -1.1, -1.6], ['banner_tall', 1.4, -2.6], ['bundle', 1.35, 0.95]],
  // the town: they had carried their chairs down into the street, and burnt the others
  barricades: [BOWLS, ['barricade', 0.6, -2.5], ['chair', 1.75, -0.7], ['corpse_seated', 1.6, 0.45], ['chair', -1.15, -1.4], ['bundle', 1.2, 1.15], ['sacks', 2.75, -1.5]],
  etal: [BOWLS, ['market_stall', 1.5, -2.2], ['corpse_seated', 0.2, -1.85], ['sacks', 2.6, -0.5], ['bench', -1.35, -1.3], ['bucket', 1.05, 0.95]],
  // the forges: they had let the great fires go out, and kept a small one
  equipe: [BOWLS, ['ingots', 1.7, -0.6], ['ingots', -1.35, -1.35], ['corpse_seated', 0.3, -1.9], ['coal_bin', 2.6, -1.6], ['tool_rack', 1.3, -2.9], ['bucket', 1.1, 0.95]],
  trempe: [BOWLS, ['quench', 1.8, -1.3], ['anvil_forge', 0.5, -2.0], ['corpse_seated', 1.7, 0.2], ['coal_cart', 3.0, -2.2], ['charcoal', -1.2, -1.5]],
  // the abbey: they went on keeping the hours
  matines: [BOWLS, ['prayer_bench', 1.7, -1.2], ['corpse_seated', 0.3, -1.95], ['prayer_bench', -1.5, -1.5], ['candelabra', 1.2, -2.7], ['books_burnt', 1.3, 0.9]],
  tisane: [BOWLS, ['apothecary', 1.6, -2.2], ['mortar_great', 2.4, -0.5], ['corpse_seated', 0.2, -1.8], ['pot', 1.35, 0.6], ['herb_bed', -1.8, -1.9]],
  dos: [BOWLS, ['corpse_seated', -1.05, -1.75], ['stump', 0.15, -2.05], ['stump', 1.35, -1.75], ['bundle', 1.5, 0.55], ['firewood', 2.6, 0.3]],
  // The last watch. The racks are full.
  garde: [BOWLS, ['crates', 1.9, -1.4], ['barrel', 2.7, -0.7], ['bench', 1.7, 0.2], ['corpse_seated', 0.4, -1.9], ['bundle', -0.9, -1.2], ['weapon_rack', 1, -3.1], ['bones', -0.3, 1.5], ['stakes', 3, 1.6]],
  // In the park. It was a picnic.
  pelouse: [BOWLS, ['bench_stone', 1.6, -1.5], ['blankets', 1.5, 0.8], ['corpse_seated', 0.3, -1.95], ['bundle', -1.3, -1.2], ['urn_reeds', 2.9, -0.9]],
  meute: [BOWLS, ['spear_rack', 1.1, -2.5], ['corpse_seated_2', 0.2, -1.8], ['corpse_seated', 1.7, -0.8], ['bones', -1.2, -1.3], ['bucket', 1.3, 0.95]],
  // They all got up at the same time, except one.
  repas: [BOWLS, ['table', 1.35, -1.55, { s: 1.05 }], ['chair', 0.25, -2.0], ['chair', 2.4, -1.7], ['chair', 1.75, -0.4], ['corpse_seated', -0.75, -1.65], ['barrel', 2.7, -0.8], ['bucket', 1.0, 0.95]],
  // They were drying their clothes by the fire.
  manteaux: [BOWLS, ['clothesline', 0.35, -2.2, { s: 1.05 }], ['clothesline', 2.05, -1.65, { s: 1 }], ['corpse_seated', 1.65, -0.2], ['blankets', 1.15, 0.95], ['bucket', -1.0, -1.35], ['firewood', 2.75, 0.55]],
  // Four round the fire.
  veillee: [BOWLS, ['corpse_seated_2', 0.35, -1.78], ['corpse_seated', 1.55, -0.95], ['corpse_seated', 1.6, 0.5], ['corpse_seated', -0.85, -1.5], ['candles', 1.15, -1.6], ['bowls', 0.9, -0.75], ['bowls', 0.95, 0.35], ['bundle', 2.4, -0.2]],
  // He could see the fire. The bowls are just too far.
  cage: [['cage', 1.75, -1.1, { s: 1.12 }], ['bowls', 0.95, -0.6], ['chair', 0.2, -1.8], ['skulls', 2.6, -1.35], ['bucket', -0.75, -1.2], ['bench', 1.6, 0.85]],
  // The cart is loaded. They sat down for a moment, before leaving.
  fuite: [BOWLS, ['cart', 1.5, -2.5], ['corpse_seated_2', 1.75, -0.55], ['bundle', 0.15, -1.9], ['bundle', -0.95, -1.35], ['bundle', 2.75, -1.2], ['doll', 1.0, 0.75], ['blankets', 2.2, 0.35]],
  // The one who digs is resting. One hole is still open.
  fossoyeur: [BOWLS, ['grave_open', 1.85, -0.85], ['corpse_seated', 0.15, -1.9], ['grave_a', 1.35, -2.4], ['grave_b', 2.45, -2.35], ['grave_a', 3.35, -1.55], ['bucket', 0.85, -1.15], ['bundle', -0.95, -1.2]],
  // Seats for three.
  bucherons: [BOWLS, ['stump', 1.75, -0.45], ['stump', 0.5, -1.9], ['stump', -1.1, -1.65], ['corpse_seated', 1.7, -1.55], ['log', 2.75, -2.2], ['log', 3.15, -1.2], ['firewood', 1.35, 0.8]],
  // In a broken tower, the last column has become a seat.
  colonne: [BOWLS, ['column_fallen', 1.7, -0.7], ['barrel', -1.7, -1.3], ['crates', -2.4, -0.9], ['corpse_seated', 0.35, -1.9], ['bench', -0.8, -1.9], ['bundle', 1.3, 0.9]],
  // The pot is still on its hook, over what is left of another fire.
  marmite: [BOWLS, ['pot', 1.55, -1.15], ['bench', 0.2, -1.95], ['corpse_seated', 1.75, 0.15], ['barrel', 2.5, -0.5], ['firewood', -1.15, -1.35], ['bundle', 0.95, 1.0]],
  // What is left of a barn. There is a blanket up there, in the hay: whoever sleeps there draws the ladder up, and the fire is in a basin, because of the straw.
  grange: [BOWLS, ['loft', 1.7, -2.6, { gap: 0.05, hide: 80, first: true }], ['corpse_seated', 1.7, -0.2], ['bucket', -1.0, -1.25], ['firewood', 2.6, 0.75], ['stool', -0.55, -1.75], ['bundle', 1.05, 1.0]],
  // Behind the walls of a hut, out of the wind.
  abri: [BOWLS, ['shelter', 2.1, -1.7, { leans: true }], ['corpse_seated', 0.35, -1.95], ['bench', 1.75, 0.35], ['bundle', -0.95, -1.3], ['firewood', 1.0, 1.05]],
  // Those who had to light the other fire. They kept warm with this one.
  vigie: [BOWLS, ['firebasket', 1.75, -1.75], ['stool', 0.45, -1.7], ['corpse_seated', 1.8, -0.35], ['firewood', 2.7, -1.2], ['blankets', 1.15, 0.95], ['bundle', -0.95, -1.35]],
  // There was no other wood down there.
  planches: [BOWLS, ['coffin_open', 1.95, -1.3], ['bier', 2.35, 0.85], ['corpse_seated', 0.3, -1.95], ['bench', -1.35, -1.35], ['bundle', 1.1, 1.05]],
  // The wood of a choir, taken to pieces. There is something to eat, and three blankets, folded.
  boiseries: [BOWLS, ['bowls', 0.95, -0.7], ['panels', 1.95, -1.15, { flip: 0 }], ['panel_burnt', 0.42, -0.8, { over: true, any: true, gap: 0 }], ['clothes_folded', -0.2, -1.85, { s: 1.15 }], ['clothes_folded', -0.95, -1.5, { s: 1.15 }], ['clothes_folded', 1.25, -2.0, { s: 1.15 }], ['bucket', 1.35, 0.85]],
  // Between two of those who were there before them, with their backs to the stone.
  tombes: [BOWLS, ['gisant', 1.95, -1.25], ['gisant', 2.1, 1.05], ['corpse_seated', 0.35, -1.9], ['candles', 1.0, -1.55, { s: 0.9 }], ['blankets', 0.75, 1.15], ['bundle', -0.95, -1.35]],
  // At the feet of somebody made of stone.
  statue: [BOWLS, ['statue_headless', 1.2, -1.9, { s: 1.2 }], ['candles', 0.45, -1.3, { s: 0.9 }], ['candles', 1.95, -1.25, { s: 0.9 }], ['bench', -1.35, -1.35], ['corpse_seated', 1.75, -0.1], ['bundle', 1.2, 0.95]],
};
const AT = {
  foret: ['halte', 'fuite', 'fossoyeur', 'bucherons', 'veillee', 'manteaux', 'dos'],
  village: ['marmite', 'grange', 'halte', 'fuite', 'repas', 'veillee', 'manteaux', 'dos'],
  falaises: ['abri', 'vigie', 'halte', 'fuite', 'dos'],
  crypte: ['planches', 'tombes', 'statue', 'veillee'],
  cavernes: ['boiseries', 'dos', 'halte', 'veillee'],
  greve: ['coque', 'epaves', 'veillee'],
  camp: ['bivouac', 'revue', 'garde', 'veillee', 'fuite'],
  domaine: ['pelouse', 'meute', 'veillee', 'manteaux', 'fuite'],
  ville: ['barricades', 'etal', 'repas', 'fuite', 'manteaux', 'veillee', 'marmite'],
  forges: ['equipe', 'trempe', 'garde', 'veillee', 'dos'],
  abbaye: ['matines', 'tisane', 'boiseries', 'statue', 'veillee'],
  ruines: ['repas', 'colonne', 'statue', 'veillee', 'cage', 'manteaux', 'dos'],
  cour: ['garde', 'repas', 'veillee', 'cage', 'manteaux', 'dos'],
};
export const campNames = (biome) => AT[biome] || [];

const NUDGE = [[0, 0], [0.4, -0.3], [-0.35, -0.35], [0.5, 0.4], [0.1, -0.8]]; // what finds no room moves a step, never across the fire

// Lights the fire near (x0, z0), where the ways allow it. s: the side away from the way. earth: the layer of the brush it burns on.
// The run says which camp (node.camp), so that none comes twice; without it, chance does.
export function camp(d, x0, z0, s, splat, earth = 2) {
  const { x, z } = d.aside(d.beside(x0, z0, 2.1), z0, 0.55), names = campNames(d.node.biome), id = d.camp = names.includes(d.node.camp) ? d.node.camp : d.r.pick(names), L = CAMPS[id];
  d.marks.fire = { x, z }; d.landmark = { x, z }; const [pan, k, flame] = HELD[id] || ['campfire', 1.1]; d.put(pan, x, z, { s: k, force: true, flip: false }); d.light('camp', x, z, flame); d.decal('ash', x, z, 2.35);
  splat.dab(x, z, earth === 1 ? 2.1 : 1.85, earth, 0.9, d.noise, 1.22); d.reserve(x - s * 1.6, z + 0.6, 0.7); d.guard({ x, z: z + 0.3 }, 11); d.guard({ x: x + s * 1.5, z: z - 0.1 }); // nothing grows in front of them
  // Where the way bends behind the fire, or a wall stands there, the whole company turns round it until it has room.
  const at = (q, t) => (q === BOWLS ? [q[1], q[2]] : [q[1] * Math.cos(t) - q[2] * Math.sin(t), q[1] * Math.sin(t) + q[2] * Math.cos(t)]); let turn = 0, most = -1;
  const along = (id, a, b) => { const { seg: [e, f, r] } = shape(id), m = LEFT[id] * a < 0 ? -1 : 1; return NUDGE.some(([g, h]) => [-1, 0, 1].every((k) => d.clear(x + s * (a + g) + k * s * m * e, z + b + h + k * f, r))); };      // the whole length of it is beside the way
  for (const t of [0, 0.3, 0.6, 0.9, 1.2, -0.35]) { let n = 0; for (const q of L) { const S = shape(q[0]); if (!S.solid) continue; const [a, b] = at(q, t), u = x + s * a, v = z + b; if (q[3]?.first && along(q[0], a, b)) n += 9; if (d.clear(u, v, S.solid) && d.depth(u, v) > 0.35 && !d.bumps(u, v, S.foot, 0.1)) n++; } if (n > most) { most = n; turn = t; } }
  for (const q of L) {
    const k = q[0], o = q[3], [a, b] = at(q, turn), u = s * a, long = shape(k).mid, flip = long ? u * b < 0 : k === 'bench' ? u * b > 0 : k === 'log' ? (o ? s < 0 : u * b < 0) : LEFT[k] ? LEFT[k] * u < 0 : undefined;
    for (const lean of o?.leans ? [null, { over: true, any: true }] : [null]) {                // what leans may stand against the rock, or over a corner of it
      if (NUDGE.some(([e, f]) => d.set(k, x + u + s * e - (long ? (flip ? -long[0] : long[0]) : 0), z + b + f - (long ? long[1] : 0), { gap: 0.1, hide: 40, ...o, ...lean, flip }))) break;
    }
  }
  return { x, z, id };
}
