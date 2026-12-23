// Those one meets beside the way: a hand that comes out of the mud, a man who still has something to give. At most one in a place, and each of them once in a life.
//   art      what the page shows (src/data/scenes.json)      talks   he answers and is answered: VOICES in texts.en.json. Otherwise he is in ENCOUNTERS
//   lands    where he can be                                 calm    only where no pack waits: nobody would have sat down there
//   body     the thickness of him, in metres                 near    how far from him one stops
//   shuts    he stands against this (src/world/shapes.js)    lit     he has a light: how high, how far, how strong, how far in front of him if it is not in his hands
//   sits     he sits on this: { id, s, back }: how large it is, and how far behind him
//   front    he looks at us, and one stops south of him, whichever side the way is on
//   long     it lies there: how far its two ends are from the middle [x, z, how thick]        two   one of the dead on each side of it: how far [x, z]. They are asleep
//   by       what stands around it: [id, x, z, s]. x is turned round with the side of the way        after   not in the first places of a life, this many: it can end in a fight
export const MEETS = {
  anneau: { art: 'mud', lands: ['foret', 'ruines'], body: 0.16, near: 0.66 },
  dague: { art: 'gift', lands: ['foret', 'ruines'], calm: true, body: 0.3, near: 1.02 },
  compteur: { art: 'count', talks: true, lands: ['foret', 'ruines', 'cour'], calm: true, body: 0.28, near: 1.05 },
  porte: { art: 'door', talks: true, lands: ['foret', 'ruines'], calm: true, body: 0.28, near: 1.15, shuts: 'cellar' },
  aveugle: { art: 'blind', talks: true, lands: ['ruines', 'cour'], calm: true, body: 0.34, near: 1.05, lit: [0.9, 4.2, 1.1] },
  manteau: { art: 'coat', talks: true, lands: ['foret', 'ruines'], calm: true, body: 0.34, near: 1.1 },
  soldat_debout: { art: 'guard', lands: ['ruines', 'cour'], calm: true, body: 0.32, near: 1.1 },
  noble_cape: { art: 'noble', lands: ['foret', 'ruines'], calm: true, body: 0.42, near: 1.15, sits: { id: 'boulders_b', s: 0.74, back: 0.34 } },
  moine_brule: { art: 'flame', lands: ['foret', 'ruines'], calm: true, body: 0.34, near: 1, lit: [0.85, 4.2, 1.1] },
  bouche_cousue: { art: 'sewn', lands: ['foret', 'ruines'], calm: true, body: 0.28, near: 1.08 },
  bougies_corps: { art: 'wake', lands: ['foret', 'ruines', 'cour'], calm: true, body: 0.4, near: 1.05, front: true, long: [0.74, 0.2, 0.34], by: [['candles', -0.5, -1.26, 1.15], ['candles', 0.62, -0.86, 1], ['candles', -1.5, 0.12, 0.95]], lit: [0.85, 5, 0.9, 0.5] },
  oiseau_main: { art: 'bird', lands: ['foret', 'ruines'], calm: true, body: 0.4, near: 1.1, sits: { id: 'boulders_b', s: 0.74, back: 0.34 } },
  osselets: { art: 'bones', lands: ['foret', 'ruines'], calm: true, after: 3, body: 0.34, near: 0.98, front: true, two: [0.8, -0.1], lit: [0.55, 4.4, 0.95, 0.34] },
};
export const CALM = ['solitude', 'silence'];
const CROWDS = ['meute', 'embuscade'];
// Could this one be in that place? One stranger at a time: where the old man sells, where one finds oneself, where she shows herself, there is nobody else.
export const suits = (n, key) => { const m = MEETS[key]; return !!m && !n.trader && !n.precedent && !n.lady && !(n.place <= m.after) && m.lands.includes(n.biome) && (CALM.includes(n.kind) || (!m.calm && CROWDS.includes(n.kind))); };
