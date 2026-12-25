// What he may notice on the way, without a word about it: where all of them are going. One of each in a run, at most.
//   lands, kinds   where it can be       after   not in the first places of a life, this many
export const SIGNS = {
  passant: { lands: ['foret', 'village', 'falaises', 'greve', 'ville', 'ruines', 'cour'], kinds: ['solitude', 'silence'], after: 2 },      // one man goes the other way, in a great hurry (src/game/passer.js)
  fresque: { lands: ['ruines', 'cour'], kinds: ['solitude', 'silence', 'meute'], after: 0 },      // men on their knees before a circle, on what is left of a wall (src/world/meets.js)
  // This one only comes to whoever has read enough about him (src/data/leaves.js). The grimoire does not know him.
  ecrivain: { lands: ['foret', 'village', 'falaises', 'greve', 'ruines', 'cavernes'], kinds: ['solitude', 'silence'], after: 3, needs: 'erudit' },          // a black hood, far ahead (src/game/watcher.js)
};
// Could this one be in that place? Where somebody waits, sells or shows herself, there is enough to look at.
export const shown = (n, key) => { const s = SIGNS[key]; return !!s && !n.knight && !n.rare && !n.trader && !n.precedent && !n.meet && !(n.place <= s.after) && s.lands.includes(n.biome) && s.kinds.includes(n.kind); };
