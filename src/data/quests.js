// What somebody asks of him, or what he finds, that is only over some places further on. One at most in each stretch of the country it belongs to, and each of them once in a life.
//   when: src/world/plan.js (tasks). What he has done of it, and what happens there: src/game/quests.js
//   land     the country      parts    the places of it, one after the other, on every way: nobody can walk past one of them without having seen it
//     scene  what the place is (src/world/scenes.<land>.js, with no kinds: it never comes otherwise)      kind    what it becomes      meet    who is there (MEETS)
//     gap    how many places after the part before it: at least, at most        first   only where he comes into that country
export const QUESTS = {
  ordre: { land: 'camp', parts: [{ scene: 'pont', kind: 'solitude', first: true }, { scene: 'rangs', kind: 'solitude', gap: [1, 3] }] },                                                        // a sealed order, and the captain it was meant for
  trousse: { land: 'camp', parts: [{ scene: 'infirmerie', kind: 'silence', meet: 'chirurgienne' }, { scene: 'tranchee', kind: 'solitude', gap: [1, 2] }, { scene: 'chevet', kind: 'silence', meet: 'chirurgienne', gap: [1, 2] }] },      // what an aide has taken from the woman who sews up the dead
  voile: { land: 'domaine', parts: [{ scene: 'banc', kind: 'silence', meet: 'dame_banc' }, { scene: 'chasseur', kind: 'solitude', gap: [1, 3] }] },                                                 // a folded veil, and the man who has the same ring as she has
  chien: { land: 'domaine', parts: [{ scene: 'jardinier', kind: 'silence', meet: 'jardinier' }, { scene: 'chenil', kind: 'solitude', gap: [1, 2] }, { scene: 'pavillon', kind: 'silence', gap: [1, 2] }] },      // the oldest of the hounds has a key round his neck, and a name
  echevins: { land: 'ville', parts: [{ scene: 'pendu', kind: 'solitude' }, { scene: 'conseil', kind: 'solitude', gap: [1, 2] }, { scene: 'tresor', kind: 'silence', gap: [1, 2] }] },                          // three keys, three aldermen, and what the town had put aside: src/game/aldermen.js
  lettre: { land: 'ville', parts: [{ scene: 'convoi', kind: 'silence', first: true }, { scene: 'noms', kind: 'silence', gap: [1, 2] }, { scene: 'charrette', kind: 'solitude', gap: [1, 2] }] },             // a letter from the last convoy, and three doors with the same name: src/game/daughter.js
  epee: { land: 'forges', parts: [{ scene: 'lame', kind: 'silence', first: true }, { scene: 'pommeaux', kind: 'solitude', gap: [1, 2] }, { scene: 'bassin', kind: 'meute', gap: [1, 2] }] },                       // a sword nobody finished: src/game/basin.js
  marteau: { land: 'forges', parts: [{ scene: 'coups', kind: 'solitude', first: true }, { scene: 'apprenti', kind: 'solitude', gap: [1, 2] }, { scene: 'enclume', kind: 'silence', meet: 'maitre', gap: [1, 1] }] },      // the hammer of the master: src/game/hammer.js
  cellule: { land: 'abbaye', parts: [{ scene: 'malades', kind: 'silence', first: true }, { scene: 'portier', kind: 'solitude', gap: [1, 2] }, { scene: 'cellule', kind: 'silence', gap: [1, 2] }] },              // a man who says that he is well, and what had been written about him: src/game/cell.js
  vitraux: { land: 'abbaye', parts: [{ scene: 'fenetre', kind: 'silence' }, { scene: 'fenetre', kind: 'solitude', gap: [1, 2] }, { scene: 'dalle', kind: 'silence', gap: [1, 2] }] },                          // three windows, and the stone they look at: src/game/windows.js
};
export const ASKED = 0.75;                                                       // in how many of those stretches there is one, when there is room for it and it is long ago
// The first place of a country, when it has one of its own that says that one comes in there.
// The last place of a country, when it leads somewhere in it, whatever else is asked there: the great forge (src/game/giant.js).
export const ENDS = { forges: { scene: 'geante', kind: 'meute' } };
export const GATES = { camp: { scene: 'pont', kind: 'solitude' } };
