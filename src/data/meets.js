// Those one meets beside the way: a hand that comes out of the mud, a man who still has something to give. At most one in a place, and each of them once in a life.
//   art      what the page shows (src/data/scenes.json)      talks   he answers and is answered: VOICES in texts.en.json. Otherwise he is in ENCOUNTERS
//   lands    where he can be                                 calm    only where no pack waits: nobody would have sat down there
//   body     the thickness of him, in metres                 near    how far from him one stops
//   shuts    he stands against this, or it is what one finds { id (src/world/shapes.js; none: there is only what `wall` says), s: how large it is, wide: how far it goes on his left and on his right, step: how far behind him its foot is, leaf: how far aside the foot of it is, seg: what stops a body [from, to, behind its foot, how thick], gap: from where to where light goes through that, deep: what is behind it, a whole house [[x, z, how thick]...], bay: the way is wider there for it [how far it goes from its middle, how deep] }. The game draws it: it can change
//   lit      he has a light: how high, how far, how strong, how far in front of him if it is not in his hands, and how far aside
//   smokes   what lies there burns from within: [on his left, in front, { y, w, h, k, hot, often }] (draft.js). glows: the light of it, the same
//   pale     no flame: a little of the night's light falls on him, and never flickers. The same five as lit, aside: on his left
//   sits     he sits on this: { id, s, back }: how large it is, and how far behind him
//   front    he looks at us, and one stops south of him, whichever side the way is on
//   long     it lies there: how far its two ends are from the middle [x, z, how thick]        two   one of the dead on each side of it: how far [x, z]. They are asleep
//   one      somebody sits beside it, on a stool: where, from the middle of it, and which way she looks [x, z, yaw]. She is asleep like the dead of a game, and can get up
//   same     it is never turned round with the side of the way: its painting has it that way        him   where he is himself, from the middle of all that: [x, z]        stool   where there is one, for whoever sits down beside him: [x, z]
//   by       what stands around it: [id, x, z, s]. x is turned round with the side of the way        room    what else has to be free for that: [x, z, how far]        wall    a piece of masonry behind it, where there is none: [from, to, z, how high]
//   digs     he stands beside a hole he is making: where its middle is [x, z], turned round with the side of the way, and how many he has filled already behind him (src/world/buried.js)
//   rim      he is a step away from where the land ends, and there is room for it (falaises)        stands   one stops beside him, there: [x, z], turned round with the side of the way        fire     wood that nobody has lit yet: [x, z], the same
//   pool     black water lies there: how large it is        rests    a ring lies on what `sits` says: how high the top of that is
//   late     not before he has walked through that many places, in all his lives        dear    something else in the game waits for this one: once he is known, he comes back more often than the others
//   under    what `shuts` is in the crypts, where it is set into the wall of the place itself (crypte.js, sealed)
//   tells    he has more than one thing to tell, and tells one of them: { what he says first: and last } (src/game/meets.js, begins)
//   knows    one of the small things (TRINKETS): he knows it, and whoever has it on him can give it to him for something else. KNOWN in texts.en.json
//   second   he is only in the second country of a life, and that often when one can meet somebody there (src/world/plan.js)
//   after    not in the first places of a life, this many: it can end in a fight
export const MEETS = {
  anneau: { art: 'mud', lands: ['foret', 'village', 'ruines'], body: 0.16, near: 0.66 },
  dague: { art: 'gift', lands: ['foret', 'village', 'ruines'], calm: true, body: 0.3, near: 1.02 },
  compteur: { art: 'count', knows: 'horse', talks: true, lands: ['foret', 'village', 'ruines', 'cour', 'falaises'], calm: true, body: 0.28, near: 1.05 },
  porte: { art: 'door', knows: 'glove', talks: true, lands: ['foret', 'village', 'ruines'], calm: true, body: 0.28, near: 1.15, shuts: { id: 'cellar', wide: [1.9, 1.9], step: 0.3, leaf: 0.107, seg: [-1.4, 1.4, 0.55, 0.5] } },
  aveugle: { art: 'blind', knows: 'spectacles', talks: true, lands: ['ruines', 'cour', 'crypte', 'cavernes'], calm: true, body: 0.34, near: 1.05, lit: [0.9, 4.2, 1.1] },
  manteau: { art: 'coat', knows: 'doll', talks: true, lands: ['foret', 'village', 'ruines', 'falaises'], calm: true, body: 0.34, near: 1.1 },
  femme_fenetre: { art: 'pane', knows: 'portrait', talks: true, lands: ['village'], calm: true, body: 0, near: 0.95, front: true, him: [0, -0.42], shuts: { id: 'window_front', wide: [1.95, 1.35], step: 0.12, leaf: 0, seg: [-1.6, 1.085, 0.04, 0.09], gap: [-0.4, 0.4], deep: [[-1.05, -0.75, 0.55], [-0.25, -0.75, 0.55], [0.53, -0.75, 0.55], [-0.9, -1.75, 0.7], [0.38, -1.75, 0.7]] }, lit: [1.2, 4.8, 1.15, -0.32, -0.25] },
  soldat_debout: { art: 'guard', lands: ['ruines', 'cour', 'camp'], calm: true, body: 0.32, near: 1.1 },
  garde_adosse: { art: 'weary', knows: 'invitation', talks: true, tells: { soupe1: 'soupe4', releve1: 'releve4', corde1: 'corde4', four1: 'four4' }, lands: ['ruines', 'cour'], calm: true, body: 0.3, near: 1.1, front: true, shuts: { wide: [1.3, 1.3], step: 0.28, leaf: 0, seg: [-1.2, 1.2, 0.22, 0.24] }, wall: [-1.3, 1.1, -0.5, 1.9] },
  garde_affale: { art: 'slump', knows: 'lettre_ouverte', talks: true, tells: { poterne1: 'poterne5', volets1: 'volets4' }, lands: ['ruines', 'cour'], calm: true, body: 0.38, near: 1.2, front: true, shuts: { wide: [1.3, 1.3], step: 0.34, leaf: 0, seg: [-1.2, 1.2, 0.22, 0.24] }, wall: [-1.1, 1.3, -0.56, 1.5] },
  noble_cape: { art: 'noble', lands: ['foret', 'ruines', 'falaises', 'greve', 'domaine'], calm: true, body: 0.42, near: 1.15, sits: { id: 'boulders_b', s: 0.74, back: 0.34 } },
  moine_brule: { art: 'flame', dear: true, lands: ['foret', 'village', 'ruines', 'cour', 'falaises', 'crypte', 'cavernes', 'greve', 'camp', 'domaine'], calm: true, body: 0.34, near: 1, lit: [0.85, 4.2, 1.1] },
  bouche_cousue: { art: 'sewn', lands: ['foret', 'village', 'ruines', 'cour', 'falaises', 'crypte', 'cavernes', 'greve', 'camp', 'domaine'], calm: true, body: 0.28, near: 1.08 },
  bougies_corps: { art: 'wake', lands: ['foret', 'village', 'ruines', 'cour', 'crypte', 'cavernes'], calm: true, body: 0.4, near: 1.05, front: true, long: [0.74, 0.2, 0.34], by: [['candles', -0.5, -1.26, 1.15], ['candles', 0.62, -0.86, 1], ['candles', -1.5, 0.12, 0.95]], lit: [0.85, 5, 0.9, 0.5] },
  oiseau_main: { art: 'bird', lands: ['foret', 'village', 'ruines', 'falaises'], calm: true, body: 0.4, near: 1.1, sits: { id: 'boulders_b', s: 0.74, back: 0.34 } },
  osselets: { art: 'bones', knows: 'osselet', lands: ['foret', 'village', 'ruines', 'cavernes', 'greve', 'camp'], calm: true, after: 3, body: 0.34, near: 0.98, front: true, two: [0.8, -0.1], lit: [0.55, 4.4, 0.95, 0.34] },
  homme_racines: { art: 'roots', lands: ['foret'], calm: true, body: 0.42, near: 1.02, front: true, sits: { id: 'trunk', s: 1, back: 0.36, r: 0.46 } },
  cocher: { art: 'coach', lands: ['foret'], calm: true, body: 0, near: 0.85, front: true, shuts: { id: 'coach', s: 0.92, wide: [2.05, 1.5], step: 0.1, leaf: 0.48, seg: [-0.8, 1.45, 0.5, 0.45], bay: [3.4, 1.5] }, by: [['horse_a', -2.75, -0.24, 1.6]], room: [[-2.6, 0.2, 0.6], [-3.8, 0.1, 0.7]] },
  miroir_voile: { art: 'veil', lands: ['cour', 'ruines'], calm: true, body: 0, near: 0.9, front: true, shuts: { id: 'glass_sheet', wide: [0.5, 0.5], step: 0.1, leaf: 0, seg: [-0.28, 0.28, 0.1, 0.14] }, wall: [-1.35, 0.85, -0.85, 2.3] },
  porte_qui_frappe: { art: 'wall', lands: ['village', 'ruines', 'crypte'], calm: true, after: 3, body: 0, near: 0.95, front: true, shuts: { id: 'walled', wide: [1.3, 1.6], step: 0.08, leaf: 0, seg: [-1.0, 1.25, 0.3, 0.27] }, under: { id: 'bricked', wide: [0.6, 0.6], step: 0.06, leaf: 0, seg: [-0.3, 0.3, 0.14, 0.1] }, by: [['candles', -0.72, 0.16, 1]], lit: [0.5, 4.6, 1, 0.3] },
  chien_garde: { art: 'dog', dear: true, lands: ['foret', 'village', 'ruines'], calm: true, body: 0.4, near: 1.24, front: true, same: true, long: [0.66, 0, 0.3], room: [[0.86, 0, 0.3], [-0.92, 0, 0.3], [0.25, 0.7, 0.25]] },
  nourrice: { art: 'cradle', knows: 'doll', lands: ['village', 'ruines'], calm: true, after: 3, body: 0.4, near: 0.98, front: true, same: true, long: [0.26, 0, 0.3], one: [0.92, 0.12, -1.86], stool: [-1.24, 0.70], lit: [0.5, 4.6, 1.05, 0.64, 0.40] },
  couturiere: { art: 'sews', knows: 'de', lands: ['village', 'ruines', 'cour'], calm: true, body: 0.36, near: 1.05, front: true, same: true, him: [0.62, -0.05], long: [0.62, 0, 0.36], stool: [1.68, 0.36], lit: [0.5, 4.6, 1.05, 0.62, -0.5] },
  dernier_fossoyeur: { art: 'graves', knows: 'dent_or', lands: ['foret'], calm: true, body: 0.3, near: 1.1, front: true, digs: [-1.05, 0.04, 11] },
  compte_vivants: { art: 'chalk', lands: ['crypte', 'cavernes'], calm: true, body: 0.34, near: 1.05, front: true, lit: [0.6, 4.6, 1.05, 0.42], by: [['tally_a', 1.02, 0.34, 1], ['tally_b', -0.92, 0.3, 1], ['tally_c', 0.92, -0.3, 0.95], ['tally_a', -1.0, -0.42, 0.95], ['tally_b', 0.16, -0.9, 1], ['tally_c', -0.2, 0.82, 0.92]] },
  erudit_mourant: { art: 'ink', knows: 'letter', lands: ['crypte', 'cavernes', 'ruines'], calm: true, body: 0.38, near: 1.12, front: true, same: true, sits: { id: 'column_broken', s: 1, back: 0.44, r: 0.3 }, lit: [0.5, 4.6, 1.05, 0.3, 0.62] },
  deux_tasses: { art: 'cups', lands: ['falaises'], calm: true, body: 0.42, near: 1.99, front: true, rim: true, stands: [1.72, 1], fire: [0.74, 0.8], sits: { id: 'boulders_b', s: 0.74, back: 0.34 } },
  gabriel: { art: 'gabriel', talks: true, second: 0.25, lands: ['foret', 'village', 'ruines', 'falaises', 'crypte', 'cavernes', 'greve', 'ville', 'forges', 'abbaye'], calm: true, body: 0.5, near: 1.5, front: true, same: true, long: [0.8, -0.05, 0.5], pale: [1.9, 2.8, 1.7, 0.9, 0.2], smokes: [[-0.85, -0.3, { y: 0.3, w: 0.5, h: 3.6, k: 0.6, hot: 0.9, often: 4 }], [0.95, -0.35, { y: 0.3, w: 0.55, h: 4.2, k: 0.65, hot: 0.9, often: 4 }], [0.1, -0.6, { y: 0.4, w: 0.45, h: 3.2, k: 0.5, hot: 0.7, often: 3 }]], glows: [0.45, 0.25, { y: 0.3, radius: 2.1, intensity: 0.6 }], sits: { id: 'corpse_pile', s: 1.15, back: 0.3, r: 0.5 }, by: [['corpse_pile', -0.8, -0.12, 0.95], ['corpse_pile', 0.85, -0.16, 0.95], ['corpse_lying', -0.3, 0.36, 0.95]] },
  camp_garde: { art: 'wheel', knows: 'outre', talks: true, lands: ['camp'], calm: true, body: 0.38, near: 1.2, front: true, sits: { id: 'wheel_off', s: 1.25, back: 0.42, r: 0.3 } },
  chirurgienne: { art: 'surgeon', lands: [], calm: true, body: 0.3, near: 1.45, front: true },          // she is where her quest puts her (src/data/quests.js), like the lady and the gardener of the park
  dame_banc: { art: 'bench', lands: [], calm: true, body: 0.42, near: 1.15, front: true, sits: { id: 'bench_stone', s: 1, back: 0.46 } },
  jardinier: { art: 'trims', lands: [], calm: true, body: 0.3, near: 1.15, front: true },
  // The town. scene: the only place where one meets them, and it is made for them (src/world/plan.js puts it there)
  logeuse: { art: 'keys', lands: ['ville'], scene: 'loges', calm: true, body: 0.42, near: 1.15, front: true, sits: { id: 'bench', s: 0.9, back: 0.3, r: 0.3 }, lit: [0.5, 4.6, 1.05, 0.62, 0.5] },
  preteur: { art: 'grille', lands: ['ville'], calm: true, body: 0, near: 0.95, front: true, shuts: { id: 'door_pawn', wide: [1.3, 1.3], step: 0.1, leaf: 0, seg: [-1.2, 1.2, 0.12, 0.14] }, lit: [1.2, 4.6, 1.05, 0.5, -0.9] },
  // The forges
  maitre: { art: 'smith', lands: ['forges'], calm: true, body: 0.34, near: 1.45, front: true, by: [['anvil_forge', 0, 0.62, 1], ['quench', -1.35, -0.1, 0.95]], lit: [0.6, 4.6, 1.05, 0.5, -0.75] },
  porteuse: { art: 'coal', lands: ['forges'], calm: true, body: 0.32, near: 1, front: true, sits: { id: 'stump', s: 1, back: 0.22, r: 0.3 }, by: [['charcoal', 1.15, -0.2, 1]], lit: [0.5, 4.4, 1, 0.62, 0.55] },
  // The abbey
  herboriste: { art: 'healer', lands: ['abbaye'], scene: 'simples', calm: true, body: 0.34, near: 1.3, front: true, by: [['herb_bed', -1.05, 0.75, 0.95]], lit: [0.5, 4.4, 1, 0.6, 0.6] },
  relieur: { art: 'binder', lands: ['abbaye'], calm: true, body: 0.36, near: 1.05, front: true, by: [['binder_table', -1.2, -0.2, 1], ['books_burnt', 0.9, 0.1, 0.9]], lit: [0.5, 4.6, 1.05, 0.62, -0.5] },
  dame_eau: { art: 'calm', lands: [], calm: true },                              // she is beside no way: she has a place of her own (src/game/lake.js)
  anneau_oeil: { art: 'eyering', late: 400, lands: ['foret', 'village', 'ruines', 'cour', 'falaises', 'greve', 'domaine'], calm: true, after: 3, body: 0.42, near: 1.02, front: true, sits: { id: 'boulders_b', s: 0.8, back: 0.02 }, rests: 0.5 },
};
export const CALM = ['solitude', 'silence'];
const CROWDS = ['meute', 'embuscade'];
// Could this one be in that place? One stranger at a time: where the old man sells, where one finds oneself, there is nobody else.
export const suits = (n, key) => { const m = MEETS[key]; return !!m && !n.knight && !n.rare && !n.quest && !n.trader && !n.precedent && !(n.place <= m.after) && m.lands.includes(n.biome) && (CALM.includes(n.kind) || (!m.calm && CROWDS.includes(n.kind))); };
