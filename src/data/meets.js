// Those one meets beside the way: a hand that comes out of the mud, a man who still has something to give. At most one in a place, and each of them once in a life.
//   art      what the page shows (src/data/scenes.json)      talks   he answers and is answered: VOICES in texts.en.json. Otherwise he is in ENCOUNTERS
//   lands    where he can be                                 calm    only where no pack waits: nobody would have sat down there
//   body     the thickness of him, in metres                 near    how far from him one stops
//   shuts    he stands against this (src/world/shapes.js)    lit     he has a light: how high, how far, how strong
//   sits     he sits on this: { id, s, back }: how large it is, and how far behind him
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
};
export const CALM = ['solitude', 'silence'];
const CROWDS = ['meute', 'embuscade'];
// Could this one be in that place? One stranger at a time: where the old man sells, where one finds oneself, where she shows herself, there is nobody else.
export const suits = (n, key) => { const m = MEETS[key]; return !!m && !n.trader && !n.precedent && !n.lady && m.lands.includes(n.biome) && (CALM.includes(n.kind) || (!m.calm && CROWDS.includes(n.kind))); };
