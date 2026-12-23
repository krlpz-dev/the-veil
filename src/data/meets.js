// Those one meets beside the way: a hand that comes out of the mud, a man who still has something to give. At most one in a place, and each of them once in a life.
//   art      what the page shows (src/data/scenes.json)      talks   he answers and is answered: VOICES in texts.en.json. Otherwise he is in ENCOUNTERS
//   lands    where he can be                                 calm    only where no pack waits: nobody would have sat down there
//   body     the thickness of him, in metres                 near    how far from him one stops
export const MEETS = {
  anneau: { art: 'mud', lands: ['foret', 'ruines'], body: 0.16, near: 0.66 },
  dague: { art: 'gift', lands: ['foret', 'ruines'], calm: true, body: 0.3, near: 1.02 },
};
export const CALM = ['solitude', 'silence'];
const CROWDS = ['meute', 'embuscade'];
// Could this one be in that place? One stranger at a time: where the old man sells, where one finds oneself, where she shows herself, there is nobody else.
export const suits = (n, key) => { const m = MEETS[key]; return !!m && !n.trader && !n.precedent && !n.lady && m.lands.includes(n.biome) && (CALM.includes(n.kind) || (!m.calm && CROWDS.includes(n.kind))); };
