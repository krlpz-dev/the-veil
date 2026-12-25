// How much room every painted object takes, in metres at scale 1. Used only to compose and to collide; pictures come from env.json.
// w: painted width. foot: radius kept free of other objects. crown: [half width, from, to, shift] = the mass that hides the ground behind it,
// thin: how much of it stops the eye. seg: [dx, dz, r] half length of a long thing as it lies on the ground (mirrored with it).
// mid: where the middle of what stops a body is, from the foot of the picture: a tomb is painted from the corner that is nearest to us.
// box: the four corners of a whole house on the ground, [dx, dz], the nearest one first, then the one on its right: nobody gets in.
import { PROPS } from '../data/props.js';

const S = {
  tree_oak_a: { w: 7.3, foot: 1.3, crown: [3.3, 2.4, 8.0] }, tree_oak_b: { w: 7.2, foot: 1.35, crown: [2.6, 2.4, 7.4, -1.2] }, tree_yew: { w: 6.2, foot: 1.1, crown: [2.7, 2.3, 7.4] },
  tree_dead_a: { w: 4.6, foot: 0.8, crown: [1.7, 1.2, 6.2, -0.1], thin: 0.55 }, tree_dead_b: { w: 3.7, foot: 0.75, crown: [1.3, 0.8, 4.9, -0.1], thin: 0.55 }, tree_red: { w: 2.2, foot: 0.45, crown: [0.95, 1.8, 4.5], thin: 0.4 },
  canopy_a: { w: 5.2, foot: 0, crown: [2.5, -1.5, 2.7] }, canopy_b: { w: 5, foot: 0, crown: [2.4, -1.5, 2.6] },
  stump: { w: 1.4, foot: 0.65 }, log: { w: 2.4, foot: 0.8, seg: [0.85, -0.45, 0.3] },
  fern_green: { w: 1.5, foot: 0.42 }, fern_bronze: { w: 1.25, foot: 0.38 }, bush_dark: { w: 1.8, foot: 0.6 }, bush_red: { w: 1.4, foot: 0.52 }, thorn_dead: { w: 1.5, foot: 0.45 },
  mushrooms: { w: 0.56, foot: 0.2 }, grass_a: { w: 0.7, foot: 0.22 }, grass_b: { w: 1.1, foot: 0.3 }, ivy: { w: 2.2, foot: 0.55 }, roots: { w: 2.6, foot: 0.5 },
  boulders_a: { w: 2.6, foot: 1.05 }, boulders_b: { w: 1.8, foot: 0.72 }, slab: { w: 1.9, foot: 0.6 }, rubble_a: { w: 1.9, foot: 0.7 }, rubble_b: { w: 1.5, foot: 0.45 },
  grave_a: { w: 0.84, foot: 0.42 }, grave_b: { w: 0.9, foot: 0.4 }, stele_eye: { w: 1.0, foot: 0.5, crown: [0.45, 0, 2] },
  column: { w: 1.1, foot: 0.55, crown: [0.5, 0, 3.4] }, column_broken: { w: 1.0, foot: 0.52, crown: [0.4, 0, 1.9] }, column_fallen: { w: 2.7, foot: 0.9, seg: [1.0, -0.65, 0.34] },
  statue_headless: { w: 1.16, foot: 0.62, crown: [0.5, 0, 2.6] }, statue_veiled: { w: 1.5, foot: 0.72, crown: [0.5, 0, 2.8] },
  sarcophagus: { w: 2.3, foot: 1.05, seg: [0.5, -0.3, 0.55] }, well: { w: 1.84, foot: 0.95 }, altar: { w: 2.1, foot: 0.95 },
  fence: { w: 1.7, foot: 0.6, seg: [0.6, -0.33, 0.12] }, stakes: { w: 1.8, foot: 0.65 }, cage: { w: 1.24, foot: 0.45, crown: [0.6, 0, 3.2, -0.4], thin: 0.5 }, cart: { w: 2.6, foot: 1.1 },
  barrel: { w: 0.8, foot: 0.4 }, crates: { w: 1.4, foot: 0.62 }, weapon_rack: { w: 1.8, foot: 0.7 }, banner: { w: 1.5, foot: 0 },
  brazier: { w: 0.9, foot: 0.45 }, candles: { w: 0.56, foot: 0.22 }, lantern_post: { w: 0.6, foot: 0.28 }, campfire: { w: 1.2, foot: 0.6 }, lectern: { w: 0.8, foot: 0.4 },
  lady: { w: 0.86, foot: 0.4 }, lady_wake: { w: 1.06, foot: 0.4 }, bones: { w: 1.0, foot: 0.32 }, skulls: { w: 0.96, foot: 0.42 },
  corpse_lying: { w: 1.6, foot: 0.6 }, corpse_seated: { w: 1.12, foot: 0.48 }, corpse_pile: { w: 2.0, foot: 0.9 },
};
// Things ENV painted on top of the list of src/data/props.js: h, solid, cast as there.
const MORE = {
  ivy_wall: { h: 2.5, solid: 0, cast: 0, w: 1.24, foot: 0.2 }, ruin_corner: { h: 1.6, solid: 0.95, cast: 0.7, w: 2.7, foot: 1.05 }, iron_fence: { h: 2.2, solid: 0.5, cast: 0.05, w: 1.5, foot: 0.55, seg: [0.6, 0.36, 0.1] },
  corpse_seated_2: { h: 1, solid: 0.5, cast: 0.25, w: 1.44, foot: 0.6 }, chair: { h: 0.6, solid: 0.3, cast: 0.1, w: 0.84, foot: 0.36 }, shoes: { h: 0.15, solid: 0, cast: 0, w: 0.9, foot: 0.32 }, doll: { h: 0.1, solid: 0, cast: 0, w: 0.44, foot: 0.18 },
  cradle: { h: 0.8, solid: 0.4, cast: 0.25, w: 0.96, foot: 0.45 }, bowls: { h: 0.1, solid: 0, cast: 0, w: 0.6, foot: 0.22 }, bundle: { h: 0.4, solid: 0, cast: 0, w: 0.96, foot: 0.36 }, clothesline: { h: 1.7, solid: 0, cast: 0, w: 1.8, foot: 0.55 },
  bench: { h: 0.6, solid: 0.5, cast: 0.2, w: 1.7, foot: 0.65, seg: [0.62, 0.34, 0.2] }, bucket: { h: 0.3, solid: 0, cast: 0, w: 0.62, foot: 0.24 }, mirror: { h: 1.8, solid: 0.35, cast: 0.3, w: 0.84, foot: 0.42 },
  tally_a: { h: 0.02, solid: 0, cast: 0, w: 1.27, foot: 0.3 }, tally_b: { h: 0.02, solid: 0, cast: 0, w: 0.87, foot: 0.3 }, tally_c: { h: 0.02, solid: 0, cast: 0, w: 1.12, foot: 0.3 },      // strokes of chalk on the ground (src/game/teller.js)
  hole: { h: 0.3, solid: 0.42, cast: 0, w: 2.1, foot: 0.85, seg: [0.5, -0.22, 0.32], mid: [-0.08, 0.16] }, mound: { h: 0.3, solid: 0, cast: 0, w: 2, foot: 0.7 }, mound_b: { h: 0.2, solid: 0, cast: 0, w: 1.83, foot: 0.65 }, peg: { h: 0.86, solid: 0, cast: 0, w: 0.1, foot: 0.05 }, peg_b: { h: 0.6, solid: 0, cast: 0, w: 0.13, foot: 0.05 },
  grave_open: { h: 0.3, solid: 0.7, cast: 0, w: 2.3, foot: 0.95 }, cairn: { h: 0.9, solid: 0.3, cast: 0.3, w: 0.8, foot: 0.4 }, cairn_teeth: { h: 0.45, solid: 0, cast: 0, w: 0.6, foot: 0.27 }, cairn_teeth_b: { h: 0.42, solid: 0, cast: 0, w: 0.6, foot: 0.27 }, cairn_teeth_down: { h: 0.12, solid: 0, cast: 0, w: 1.46, foot: 0.4 }, rounds: { h: 1.13, solid: 0, cast: 0, w: 2.35, foot: 1.1 }, round_one: { h: 0.28, solid: 0, cast: 0, w: 0.1, foot: 0.05 },
  table: { h: 0.8, solid: 0.6, cast: 0.3, w: 1.45, foot: 0.72 },
  // landmarks
  head_fallen: { h: 1.6, solid: 1.05, cast: 0.9, w: 2.6, foot: 1.3 }, hand_stone: { h: 0.7, solid: 0.75, cast: 0.35, w: 2, foot: 0.95 }, bell: { h: 1.2, solid: 0.6, cast: 0.5, w: 1.3, foot: 0.7 },
  tree_shoes: { h: 4.6, solid: 0.5, cast: 0.4, w: 3.6, foot: 0.8, crown: [1.4, 1.2, 4.8], thin: 0.55 }, bed: { h: 0.9, solid: 0.75, cast: 0.3, w: 2, foot: 0.95 }, door_alone: { h: 2.3, solid: 0.45, cast: 0.4, w: 1.05, foot: 0.6 },
  boat: { h: 0.8, solid: 0.85, cast: 0.4, w: 3, foot: 1.2 }, clothes_folded: { h: 0.2, solid: 0, cast: 0, w: 0.62, foot: 0.24 },
  // people on their knees, painted from behind: only the fresco is made of them (tools/env_fresco.py)
  kneel_a: { h: 1.2, solid: 0.28, cast: 0.2, w: 0.6, foot: 0.4 }, kneel_c: { h: 1.35, solid: 0.28, cast: 0.2, w: 0.74, foot: 0.42 }, kneel_d: { h: 1.15, solid: 0.28, cast: 0.2, w: 0.66, foot: 0.4 },
  grave_man: { h: 1, solid: 0.62, cast: 0.2, w: 1.75, foot: 0.85 }, grave_burst: { h: 0.5, solid: 0.7, cast: 0, w: 2.05, foot: 0.9 }, table_long: { h: 0.8, solid: 0.62, cast: 0.35, w: 2.5, foot: 1.05, seg: [0.55, -0.3, 0.42] },
  // the castle
  loom: { h: 1.7, solid: 0.7, cast: 0.4, w: 2, foot: 0.95 }, stairs_down: { h: 0.1, solid: 1.0, cast: 0, w: 2.7, foot: 1.25 }, collapse: { h: 1.5, solid: 1.1, cast: 0.8, w: 3.2, foot: 1.35 }, chandelier: { h: 0.9, solid: 0.7, cast: 0.2, w: 1.9, foot: 0.9 },
  chair_covered: { h: 1.6, solid: 0.42, cast: 0.35, w: 1.15, foot: 0.5 }, helmets: { h: 0.3, solid: 0, cast: 0, w: 1.35, foot: 0.5 }, block: { h: 0.9, solid: 0.38, cast: 0.25, w: 1.1, foot: 0.5 }, anvil: { h: 0.9, solid: 0.36, cast: 0.25, w: 0.95, foot: 0.48 },
  // where a life begins: a house that has burnt, a camp, a hole in the rock
  chest: { h: 0.7, solid: 0.42, cast: 0.3, w: 0.98, foot: 0.5 }, chest_open: { h: 1, solid: 0.42, cast: 0.3, w: 1.08, foot: 0.5 }, barrel_open: { h: 0.95, solid: 0.34, cast: 0.3, w: 0.92, foot: 0.46 }, bag: { h: 0.35, solid: 0, cast: 0, w: 0.8, foot: 0.36 },
  beams: { h: 0.6, solid: 0.5, cast: 0.2, w: 2.5, foot: 0.95 }, hearth: { h: 2.3, solid: 0.72, cast: 0.6, w: 2.7, foot: 1.05, crown: [0.6, 0, 2.3, 0.1], thin: 0.7 }, trapdoor: { h: 0.3, solid: 0, cast: 0, w: 2.4, foot: 0.9 },
  wall_burnt: { h: 2.4, solid: 0.3, cast: 0.3, w: 3, foot: 1.1, seg: [1.05, 0.52, 0.16], crown: [1.2, 0, 2.2], thin: 0.7 }, cave: { h: 2.6, solid: 0, cast: 0, w: 4.6, foot: 1.6 }, blankets: { h: 0.2, solid: 0, cast: 0, w: 1.55, foot: 0.6 },
  mule: { h: 0.6, solid: 0.55, cast: 0.2, w: 2.3, foot: 0.9 }, ash_heap: { h: 0.3, solid: 0, cast: 0, w: 1.7, foot: 0.65 },
  coffins: { h: 1.2, solid: 0.85, cast: 0.55, w: 2.3, foot: 0.95 }, trough: { h: 0.7, solid: 0.65, cast: 0.35, w: 1.9, foot: 0.8 }, scaffold: { h: 2, solid: 0.6, cast: 0.3, w: 1.9, foot: 0.85 }, firewood: { h: 0.6, solid: 0.42, cast: 0.25, w: 1.3, foot: 0.6 },
  // who follows behind, and sells what he finds there
  trader_pack: { h: 1.9, solid: 0.34, cast: 0.3, w: 1, foot: 0.45 }, trader_wares: { h: 0.2, solid: 0, cast: 0, w: 1.75, foot: 0.7 }, trader_sign: { h: 1.9, solid: 0.1, cast: 0.08, w: 0.88, foot: 0.3 },
  // where somebody has shut himself up
  cellar: { h: 2.5, solid: 0.9, cast: 0.7, w: 4.5, foot: 1.9, seg: [1.2, 0, 0.55] }, cellar_open: { h: 2.5, solid: 0.9, cast: 0.7, w: 4.5, foot: 1.9, seg: [1.2, 0, 0.55] },
  // a stone with somebody on it, under a cloth, or with the cloth only; the flat stone two of them have played on, with what they had put there, or not
  wake: { h: 0.6, solid: 0, cast: 0, w: 2.35, foot: 1.1 }, wake_bare: { h: 0.6, solid: 0, cast: 0, w: 2.34, foot: 1.1 }, gaming: { h: 0.2, solid: 0, cast: 0, w: 0.8, foot: 0.4 }, gaming_bare: { h: 0.2, solid: 0, cast: 0, w: 0.8, foot: 0.4 },
  // a tree that holds somebody; a carriage, and the two that drew it; a mirror under a sheet, then not; an arch that is walled up, then not
  trunk: { h: 2.8, solid: 0.5, cast: 0.42, w: 2.46, foot: 0.75, crown: [0.45, 0.2, 2.8] }, coach: { h: 2.2, solid: 0.9, cast: 0.6, w: 3.86, foot: 1.6, seg: [1.3, 0, 0.55], crown: [1.45, 0.2, 2.1, 0.45] }, horse_a: { h: 0.47, solid: 0.3, cast: 0.1, w: 2.1, foot: 0.7, seg: [0.72, 0, 0.2] }, horse_b: { h: 0.46, solid: 0.3, cast: 0.1, w: 2.13, foot: 0.7, seg: [0.72, 0, 0.2] },
  glass_sheet: { h: 1.87, solid: 0.35, cast: 0.3, w: 0.99, foot: 0.5, crown: [0.4, 0, 1.8] }, glass_fallen: { h: 1.86, solid: 0.35, cast: 0.3, w: 0.84, foot: 0.5, crown: [0.4, 0, 1.8] }, glass: { h: 1.87, solid: 0.35, cast: 0.3, w: 0.81, foot: 0.5, crown: [0.4, 0, 1.8] },
  walled: { h: 2.57, solid: 0.9, cast: 0.7, w: 3, foot: 1.5, seg: [1, 0, 0.5], crown: [1.4, 0, 2.2, 0.1] }, walled_open: { h: 2.57, solid: 0.9, cast: 0.7, w: 3, foot: 1.5, seg: [1, 0, 0.5], crown: [1.4, 0, 2.2, 0.1] },
  stool: { h: 0.5, solid: 0.2, cast: 0, w: 0.43, foot: 0.2 }, belongings: { h: 0.7, solid: 0.55, cast: 0.25, w: 1.6, foot: 0.62, mid: [0, -0.14] }, bag_label: { h: 0.45, solid: 0, cast: 0, w: 0.66, foot: 0.28 }, cradle_stones: { h: 0.8, solid: 0.4, cast: 0, w: 1.08, foot: 0.46 }, laid_wood: { h: 0.45, solid: 0.4, cast: 0, w: 0.98, foot: 0.4 },
  // the village: what still stands of its houses, what has come down, what they were carrying away and what they were carrying to the fire
  cottage: { h: 3, solid: 0.15, cast: 0.25, w: 4.9, foot: 0.4, box: [[0, 0], [2.41, -1.74], [0.13, -3.48], [-2.27, -1.74]], crown: [2.2, 0.3, 5.0, 0.1] }, cottage_burnt: { h: 3, solid: 0.15, cast: 0.25, w: 5.1, foot: 0.4, box: [[0, 0], [2.33, -1.64], [-0.11, -3.25], [-2.44, -1.6]], crown: [2.3, 0.3, 6.2], thin: 0.5, dark: 0.5 },
  roof_down: { h: 2.2, solid: 0.15, cast: 0.25, w: 5.2, foot: 0.4, box: [[0, 0], [2.29, -1.61], [-0.62, -3.63], [-2.91, -2.02]], crown: [2.4, 0.2, 4.2, -0.3] }, chimney: { h: 4.3, solid: 0.7, cast: 0.6, w: 2.5, foot: 1.0, crown: [0.6, 0, 4.4, 0.1] },
  belfry: { h: 4.9, solid: 0, cast: 0.5, w: 2.5, foot: 1.25, crown: [1.1, 0, 4.9], thin: 0.7 }, ...Object.fromEntries([0, 1, 2, 3].map((k) => ['bell_hung_' + k, { h: 4.9, solid: 0, cast: 0, w: 0.8, foot: 0 }])),
  window_front: { h: 2.9, solid: 0, cast: 0.2, w: 4.09, foot: 1.7, crown: [1.95, 0.4, 4.6, -0.37] }, window_room: { h: 1.4, solid: 0, cast: 0, w: 1.68, foot: 0 },      // a house one sees from the front, somebody can stand behind its window (src/game/pane.js)
  timbers: { h: 0.9, solid: 0.75, cast: 0.35, w: 2.5, foot: 0.95 }, beam: { h: 0.35, solid: 0, cast: 0, w: 2.8, foot: 0.9 }, slates: { h: 0.8, solid: 0.7, cast: 0.35, w: 2.5, foot: 0.95 }, thatch: { h: 0.5, solid: 0, cast: 0, w: 2.5, foot: 0.9 },
  door_down: { h: 0.1, solid: 0, cast: 0, w: 2.1, foot: 0.8 }, shutter: { h: 0.1, solid: 0, cast: 0, w: 1.5, foot: 0.55 }, ladder: { h: 0.1, solid: 0, cast: 0, w: 2.3, foot: 0.8 }, buckets: { h: 0.35, solid: 0, cast: 0, w: 1.7, foot: 0.6 },
  cart_burnt: { h: 1.4, solid: 0.9, cast: 0.5, w: 2.6, foot: 1.1 }, barrel_burnt: { h: 0.8, solid: 0.42, cast: 0.3, w: 1.05, foot: 0.5 }, pot: { h: 1.2, solid: 0.36, cast: 0.2, w: 1.05, foot: 0.5 }, tree_burnt: { h: 1.5, solid: 0.3, cast: 0.2, w: 3.4, foot: 1.0, seg: [0.9, -0.8, 0.22] },
  // the cliffs: what men have put up along the edge, and what the wind has left there
  drywall: { h: 0.9, solid: 0.3, cast: 0.3, w: 3.2, foot: 1.1, seg: [1.41, -0.9, 0.28] }, ropeposts: { h: 1, solid: 0.1, cast: 0, w: 2.9, foot: 1, seg: [1.19, 0.88, 0.1] }, rope_stake: { h: 1.2, solid: 0.14, cast: 0.1, w: 1.3, foot: 0.45 }, rope_down: { h: 0.3, solid: 0, cast: 0, w: 0.1, foot: 0.05 }, ...Object.fromEntries(['plaques', 'plaques_b', 'plaques_new'].map((k) => [k, { h: 1.5, solid: 0, cast: 0, w: 1.7, foot: 0.8 }])), ...Object.fromEntries(['coat_stone', 'coat_stone_b', 'coat_stone_c', 'coat_stone_d'].map((k) => [k, { h: 0.25, solid: 0, cast: 0, w: 0.62, foot: 0.3 }])),
  shelter: { h: 1.7, solid: 0.15, cast: 0.25, w: 4.3, foot: 0.4, box: [[0, 0], [2.26, -1.52], [0.22, -2.89], [-2.04, -1.37]], crown: [2, 0.2, 3.4, 0.1], thin: 0.8 }, rock_steps: { h: 2.2, solid: 0.9, cast: 0.7, w: 2.8, foot: 1.1, crown: [1.2, 0, 2.2] },
  ...Object.fromEntries(['gate_0', 'gate_1', 'gate_2', 'gate_3', 'gate_light'].map((k) => [k, { h: 4.7, solid: 0, cast: 0, w: 1.6, foot: 0 }])),
  // the great hall of the scholars: those who sit there, and what they have
  reader: { h: 1.25, solid: 0.36, cast: 0.2, w: 0.92, foot: 0.5 }, warmer: { h: 1.25, solid: 0.36, cast: 0.2, w: 1, foot: 0.5 }, learner: { h: 0.85, solid: 0.36, cast: 0.15, w: 0.88, foot: 0.48 }, writer: { h: 1.2, solid: 0.5, cast: 0.2, w: 1.36, foot: 0.7 }, sleeper: { h: 1.3, solid: 0.38, cast: 0.2, w: 1, foot: 0.5 }, drinker: { h: 0.85, solid: 0.36, cast: 0.15, w: 0.95, foot: 0.48 },
  ...Object.fromEntries(['master', 'master_looks', 'master_gives', 'master_bows'].map((k) => [k, { h: 1.25, solid: 0.42, cast: 0.25, w: 1.12, foot: 0.6 }])),
  bookcase: { h: 2.7, solid: 0, cast: 0, w: 1.62, foot: 0 }, bookcase_b: { h: 2.7, solid: 0, cast: 0, w: 1.62, foot: 0 }, bookshelf: { h: 1.1, solid: 0.3, cast: 0.2, w: 1.6, foot: 0.7, seg: [0.5, 0, 0.28] }, books_high: { h: 0.9, solid: 0.26, cast: 0.15, w: 0.66, foot: 0.33 }, books_low: { h: 0.45, solid: 0, cast: 0, w: 0.6, foot: 0.3 }, scrolls: { h: 0.7, solid: 0.22, cast: 0.12, w: 0.62, foot: 0.31 },
  book_stand: { h: 1.25, solid: 0.34, cast: 0.2, w: 0.98, foot: 0.45 }, ladder_up: { h: 2.2, solid: 0.3, cast: 0.08, w: 1.05, foot: 0.45 }, table_books: { h: 0.85, solid: 0.5, cast: 0.25, w: 2.3, foot: 0.95, seg: [0.6, -0.36, 0.36] }, bench_oak: { h: 0.5, solid: 0.3, cast: 0.1, w: 1.85, foot: 0.7, seg: [0.6, -0.36, 0.18] }, candle_stand: { h: 1.75, solid: 0.2, cast: 0.08, w: 0.85, foot: 0.32 },
  desk: { h: 1, solid: 0.45, cast: 0.2, w: 1.2, foot: 0.6 }, mat: { h: 0.15, solid: 0, cast: 0, w: 1.75, foot: 0.6 }, table_tea: { h: 0.55, solid: 0.4, cast: 0.1, w: 1.1, foot: 0.52 }, hearth_round: { h: 0.5, solid: 1.2, cast: 0, w: 2.5, foot: 1.25 }, pillar: { h: 3.6, solid: 0.42, cast: 0.4, w: 0.98, foot: 0.5 }, window_pale: { h: 2.6, solid: 0, cast: 0, w: 1.5, foot: 0 },
  wolf_white: { h: 0.5, solid: 0.45, cast: 0.3, w: 1.62, foot: 0.75, seg: [0.42, -0.04, 0.3] }, man_outline: { h: 0.05, solid: 0, cast: 0, w: 1.43, foot: 0.75 }, cairn_high: { h: 1.6, solid: 0.36, cast: 0.5, w: 2.25, foot: 0.95, seg: [0.6, 0, 0.36], crown: [0.5, 0, 1.6] }, menhir: { h: 2.8, solid: 0.5, cast: 0.45, w: 1.35, foot: 0.6, crown: [0.5, 0, 2.8] }, hawthorn: { h: 2.9, solid: 0.2, cast: 0.2, w: 3.1, foot: 0.7, crown: [1.3, 1.1, 2.9, 1.1], thin: 0.5 },
  heather: { h: 0.5, solid: 0, cast: 0, w: 1.6, foot: 0.55 }, firebasket: { h: 2.3, solid: 0.26, cast: 0.14, w: 0.8, foot: 0.4 }, spyglass: { h: 1.8, solid: 0.26, cast: 0.1, w: 0.98, foot: 0.45 },
  // under the ground: what the dead were given, what has come down through the vault, and what somebody has taken out again
  bier: { h: 1, solid: 0.3, cast: 0.3, w: 1.95, foot: 0.75, seg: [0.58, -0.27, 0.3], mid: [0.25, -0.33] }, coffin_open: { h: 0.5, solid: 0.27, cast: 0.2, w: 2.3, foot: 0.9, seg: [0.55, -0.42, 0.27], mid: [-0.07, -0.66] },
  gisant: { h: 1.1, solid: 0.44, cast: 0.45, w: 2.35, foot: 1, seg: [0.48, -0.34, 0.44], mid: [0.18, -0.48] }, shroud_bench: { h: 0.8, solid: 0.28, cast: 0.25, w: 2.1, foot: 0.85, seg: [0.58, -0.34, 0.28], mid: [0.24, -0.36] },
  bone_stack: { h: 1, solid: 0.5, cast: 0.4, w: 1.35, foot: 0.65, mid: [0, -0.2] }, urns: { h: 0.95, solid: 0.4, cast: 0.3, w: 1.1, foot: 0.52, mid: [0, -0.16] }, wax_altar: { h: 1.2, solid: 0.48, cast: 0.4, w: 1.3, foot: 0.65, mid: [0, -0.25] },
  grave_gate: { h: 2.1, solid: 0.14, cast: 0.06, w: 2.75, foot: 0.9, seg: [0.9, 0.7, 0.14], crown: [1.1, 0, 1.9], thin: 0.35, dark: 0.4 }, vault_pillar: { h: 2.6, solid: 0.33, cast: 0.34, w: 1.36, foot: 0.5, crown: [0.4, 0, 2.6, 0.12], mid: [0, -0.12] },
  root_mass: { h: 2, solid: 0.7, cast: 0.45, w: 2.7, foot: 1.05, crown: [0.6, 0, 2], mid: [0, -0.4] }, slab_pushed: { h: 0.45, solid: 0.46, cast: 0.1, w: 2.55, foot: 1.1, seg: [0.5, -0.41, 0.46], mid: [0.1, -0.42] },
  spade_lantern: { h: 1, solid: 0.26, cast: 0, w: 1.7, foot: 0.65 }, bones_black: { h: 0.1, solid: 0, cast: 0, w: 0.8, foot: 0.3 }, skull_black: { h: 0.1, solid: 0, cast: 0, w: 0.68, foot: 0.25 }, lid_worn: { h: 0.15, solid: 0, cast: 0, w: 1.85, foot: 0.75 },
  bricked: { h: 2.15, solid: 0, cast: 0, w: 0.9, foot: 0.45 }, bricked_open: { h: 2.15, solid: 0, cast: 0, w: 0.9, foot: 0.45 }, ...Object.fromEntries(['pit', 'pit_full', 'pit_left'].map((k) => [k, { h: 0.1, solid: 0.46, cast: 0, w: 2.64, foot: 1.1, seg: [0.5, -0.41, 0.46] }])), dug: { h: 0.1, solid: 0, cast: 0, w: 1.5, foot: 0.6 },
  // under the rock: what water has laid there drop by drop, and what those who dug have left
  stalagmites: { h: 2, solid: 0.56, cast: 0.42, w: 1.75, foot: 0.8, crown: [0.3, 0, 2, -0.1], mid: [0, -0.15] }, limestone_tall: { h: 3.2, solid: 0.36, cast: 0.38, w: 1.4, foot: 0.6, crown: [0.36, 0, 3.2], mid: [0, -0.12] }, rock_basin: { h: 1.5, solid: 0.66, cast: 0.34, w: 2, foot: 0.95, crown: [0.5, 0, 1.4], mid: [0, -0.2] },
  cone_a: { h: 0.85, solid: 0.17, cast: 0.15, w: 0.46, foot: 0.24 }, cone_b: { h: 0.95, solid: 0.15, cast: 0.13, w: 0.4, foot: 0.22 }, cone_c: { h: 1, solid: 0.2, cast: 0.17, w: 0.62, foot: 0.3 }, wet_rocks: { h: 1.3, solid: 0.7, cast: 0.55, w: 2.2, foot: 0.95, crown: [0.7, 0, 1.2], mid: [0, -0.2] },
  stone_woman: { h: 1.5, solid: 0.42, cast: 0.36, w: 1.24, foot: 0.62, crown: [0.35, 0, 1.4], mid: [0, -0.1] }, rock_hole: { h: 1.7, solid: 0, cast: 0, w: 1.9, foot: 0.8, crown: [0.8, 0, 1.6] }, steps_dry: { h: 6.2, solid: 0, cast: 0, w: 3.4, foot: 0 }, nail_marks: { h: 0.7, solid: 0, cast: 0, w: 0.72, foot: 0 },
  pickaxes: { h: 1.5, solid: 0.6, cast: 0.5, w: 2.3, foot: 0.95, seg: [0.5, 0.2, 0.5], crown: [0.9, 0, 1.4], mid: [0, -0.3] }, ore_cart: { h: 1.35, solid: 0.42, cast: 0.5, w: 2.15, foot: 0.85, seg: [0.46, -0.34, 0.42], crown: [0.6, 0, 1.3], mid: [0.06, -0.33] }, rails: { h: 0.05, solid: 0, cast: 0, w: 3, foot: 0.4 },
  pit_prop: { h: 2.5, solid: 0, cast: 0, w: 2, foot: 0.5, crown: [0.8, 1.8, 2.5] }, pit_prop_b: { h: 1.9, solid: 0.45, cast: 0.3, w: 2.4, foot: 0.95, seg: [0.6, 0.1, 0.4], crown: [0.9, 0, 1.7], thin: 0.5, mid: [0, -0.15] }, shaft_winch: { h: 1.8, solid: 0.84, cast: 0.3, w: 2.05, foot: 1, crown: [0.8, 0.4, 1.7], thin: 0.6, mid: [0, -0.2] },
  planks: { h: 0.2, solid: 0, cast: 0, w: 2.7, foot: 0.9 }, panels: { h: 0.3, solid: 0.5, cast: 0, w: 1.5, foot: 0.72 }, panel_burnt: { h: 0.1, solid: 0, cast: 0, w: 0.8, foot: 0.3 },
  // the two halves of a well, for whoever comes out of it: what stops one is said where they are put
  well_deep: { h: 0.6, solid: 0, cast: 0, w: 1.85, foot: 0 }, well_front: { h: 0.6, solid: 0, cast: 0, w: 1.83, foot: 0 },
  // hung on a wall: painted from the front, anchor in the middle of the bottom edge
  // the strand: boats and what goes with them, all painted from one corner; an oar has a cap on it and stands for somebody
  anchor: { h: 1.5, solid: 0.6, cast: 0.3, w: 2, foot: 0.85, mid: [-0.1, -0.1] }, bell_sunk: { h: 1.2, solid: 0.5, cast: 0.4, w: 1.45, foot: 0.65, mid: [0, -0.1] }, driftwood: { h: 0.9, solid: 0.26, cast: 0.2, w: 2.3, foot: 0.8, seg: [0.74, -0.05, 0.26] }, nets: { h: 2.1, solid: 0.2, cast: 0.06, w: 3.5, foot: 1.4, seg: [1.27, 0, 0.2], mid: [0.1, -0.19] },
  pots_wicker: { h: 1.1, solid: 0.58, cast: 0.35, w: 1.6, foot: 0.72, mid: [0, -0.2] }, weed_rocks: { h: 1.5, solid: 0.78, cast: 0.6, w: 2.4, foot: 1, crown: [0.75, 0, 1.4], mid: [0, -0.25] }, tide_pool: { h: 0.7, solid: 0.72, cast: 0.3, w: 2.7, foot: 1.2, seg: [0.5, 0, 0.72], mid: [0, -0.3] }, mast_down: { h: 0.35, solid: 0.17, cast: 0.1, w: 4.2, foot: 1.6, seg: [1.79, -1.47, 0.17], mid: [0.1, -0.42] },
  moorings: { h: 1.6, solid: 0.2, cast: 0.16, w: 2.9, foot: 1.15, seg: [1.03, -0.63, 0.2], mid: [0.22, -0.35] }, rope_coil: { h: 0.2, solid: 0, cast: 0, w: 0.92, foot: 0.4 }, cask_sunk: { h: 0.8, solid: 0.34, cast: 0.3, w: 0.86, foot: 0.42 }, sea_chest: { h: 0.95, solid: 0.42, cast: 0.3, w: 1.02, foot: 0.5, mid: [0, -0.1] }, net_heap: { h: 0.6, solid: 0.55, cast: 0.2, w: 1.9, foot: 0.8, mid: [0, -0.08] },
  boat_dry: { h: 1.7, solid: 0.62, cast: 0.5, w: 4.5, foot: 1.6, seg: [1.66, -1.03, 0.62], mid: [0.34, -0.68], crown: [1.9, 0, 1.3] }, ribs: { h: 2.2, solid: 0.7, cast: 0.2, w: 5.4, foot: 1.9, seg: [1.94, -1.36, 0.7], mid: [0.35, -1.12], crown: [2.3, 0, 1.4], thin: 0.5 }, boat_down: { h: 1.25, solid: 0.6, cast: 0.5, w: 3.9, foot: 1.5, seg: [1.5, -0.88, 0.6], mid: [-0.06, -1.17], crown: [1.7, 0, 1.1] }, boat_hollow: { h: 0.3, solid: 0, cast: 0, w: 3.7, foot: 1.5 },
  jetty: { h: 3, solid: 0.95, cast: 0.2, w: 4.9, foot: 1.9, seg: [1.14, -0.9, 0.95], mid: [0.59, -1.53], crown: [2.1, 0, 2.4], thin: 0.7 }, boat_lamps: { h: 1.5, solid: 0.56, cast: 0.5, w: 4.1, foot: 1.5, seg: [1.48, -0.84, 0.56], mid: [0.33, -0.61], crown: [1.7, 0, 1.2] },
  blind: { h: 5.4, solid: 0, cast: 0, w: 2.86, foot: 1.2, crown: [1.3, 2.3, 5.6, 0.1] }, climb: { h: 5.8, solid: 0, cast: 0, w: 1.2, foot: 0 }, climb_0: { h: 5.8, solid: 0.52, cast: 0.45, w: 4.1, foot: 0.8, crown: [0.6, 0.5, 13] }, oak_down: { h: 1.1, solid: 0.5, cast: 0.45, w: 6, foot: 1.2, seg: [1.75, 0, 0.5], mid: [1.5, -0.1] },
  // a stall is entered by nobody: its four sides stop everything. Its anchor is the foot of its left post
  ...Object.fromEntries(['stall_shut', 'stall_kicked', 'stall_open'].map((k) => [k, { h: 1.2, solid: 0.1, cast: 0.3, w: 1.8, foot: 0, box: [[0, -0.1], [1.66, -0.1], [1.66, -2.1], [0, -2.1]] }])), stall_end: { h: 1.2, solid: 0, cast: 0, w: 0.17, foot: 0 }, stall_door: { h: 0.05, solid: 0, cast: 0, w: 1.7, foot: 0.75 }, horse: { h: 0.3, solid: 0, cast: 0, w: 1.1, foot: 0 },
  ...Object.fromEntries(['pew', 'pew_worn'].map((k) => [k, { h: 0.85, solid: 0.22, cast: 0.2, w: 2.2, foot: 0.3, seg: [0.88, 0, 0.22], mid: [0, -0.2] }])), altar_cloth: { h: 1.15, solid: 0.1, cast: 0.3, w: 2.9, foot: 0, box: [[-1.05, 0], [1.05, 0], [1.05, -0.82], [-1.05, -0.82]] },
  steps_oak: { h: 0.05, solid: 0, cast: 0, w: 3.77, foot: 1.3 }, pail: { h: 0.5, solid: 0, cast: 0, w: 0.52, foot: 0.26 }, trap_set: { h: 0.05, solid: 0, cast: 0, w: 1.6, foot: 0.4 }, trap_shut: { h: 0.35, solid: 0, cast: 0, w: 1.6, foot: 0.4 }, trap_boot: { h: 0.6, solid: 0, cast: 0, w: 1.6, foot: 0.45 }, bark: { h: 0.3, solid: 0, cast: 0, w: 0.8, foot: 0 },
  tide_line: { h: 0.05, solid: 0, cast: 0, w: 2.5, foot: 0.9 }, anchor_chain: { h: 0.1, solid: 0, cast: 0, w: 2.3, foot: 0.7 }, shells: { h: 0.03, solid: 0, cast: 0, w: 0.95, foot: 0.4 }, dune_grass: { h: 0.9, solid: 0, cast: 0, w: 1.05, foot: 0.3 }, ...Object.fromEntries(['a', 'b', 'c', 'd', 'e'].map((k) => ['oar_' + k, { h: 2.1, solid: 0.07, cast: 0.06, w: 0.48, foot: 0.24 }])),
  fish_a: { h: 0.05, solid: 0, cast: 0, w: 0.46, foot: 0.2 }, fish_b: { h: 0.05, solid: 0, cast: 0, w: 0.32, foot: 0.14 }, fish_bones: { h: 0.05, solid: 0, cast: 0, w: 0.46, foot: 0.2 },
  banner_2: { h: 2.1, solid: 0, cast: 0, w: 1.5, foot: 0 }, sconce: { h: 0.66, solid: 0, cast: 0, w: 0.3, foot: 0 }, chains: { h: 1.45, solid: 0, cast: 0, w: 0.9, foot: 0 }, window_bars: { h: 1.3, solid: 0, cast: 0, w: 0.95, foot: 0 }, coats: { h: 1.43, solid: 0, cast: 0, w: 1.6, foot: 0 }, plaque_eye: { h: 0.8, solid: 0, cast: 0, w: 0.8, foot: 0 }, fresco: { h: 1.67, solid: 0, cast: 0, w: 2.6, foot: 0 },
  door_barred: { h: 2.2, solid: 0, cast: 0, w: 1.85, foot: 0 },
  ivy_hang: { h: 1.78, solid: 0, cast: 0, w: 1.85, foot: 0 }, roots_hang: { h: 1.73, solid: 0, cast: 0, w: 1.65, foot: 0 }, door: { h: 2.17, solid: 0, cast: 0, w: 1.65, foot: 0 }, portcullis: { h: 2.6, solid: 0, cast: 0, w: 2, foot: 0 }, hemp: { h: 3, solid: 0, cast: 0, w: 0.05, foot: 0 }, cloth_nailed: { h: 1.15, solid: 0, cast: 0, w: 1.4, foot: 0 },
};
// Several paintings of the same thing.
export const VARIANTS = {
  fern_green: ['fern_green', 'fern_green_2'], fern_bronze: ['fern_bronze', 'fern_bronze_2'], bush_dark: ['bush_dark', 'bush_dark_2'], bush_red: ['bush_red', 'bush_red_2'], boulders_a: ['boulders_a', 'boulders_a_2'], boulders_b: ['boulders_b', 'boulders_b_2'],
  grass_a: ['grass_a', 'grass_a_2', 'grass_a_3'], grass_b: ['grass_b', 'grass_b_2'], bones: ['bones', 'bones_2', 'bones_3'], tree_red: ['tree_red', 'tree_red_2'], corpse_lying: ['corpse_lying', 'corpse_lying_2'], grave_b: ['grave_b', 'grave_b_2'],
  stakes: ['stakes', 'stakes_2'], cart: ['cart', 'cart_2'], barrel: ['barrel', 'barrel_2'], crates: ['crates', 'crates_2'], candles: ['candles', 'candles_2'], stump: ['stump', 'stump_2'], banner: ['banner', 'banner', 'banner_2'],
  statue_veiled: ['statue_veiled', 'statue_veiled_2'], canopy_a: ['canopy_a', 'canopy_a_2'], canopy_b: ['canopy_b', 'canopy_b_2'],
};
const cache = new Map();
// Everything known about an id, variants included.
export function shape(id) {
  let s = cache.get(id); if (s) return s;
  const base = MORE[id] || PROPS[id] ? id : id.replace(/_\d+$/, ''), p = MORE[base] || PROPS[base];
  if (!p) throw new Error('unknown prop ' + id);
  s = { h: p.h, solid: p.solid, cast: p.cast, thin: 1, ...(S[base] || {}), ...(MORE[base] || {}), id, base }; cache.set(id, s);
  return s;
}
