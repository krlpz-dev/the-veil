// The three places of the graphic trial, as the generator of the game makes them from these nodes (src/world/generate.js). Every way out of one leads to the next.
const ways = (a, b) => [{ side: 'left', next: a, to: 'a' }, { side: 'right', next: b, to: 'b' }];
export const PLACES = [
  // who: which of those who stand there are kept, by their rank. One walks here to look, and fights a little.
  { name: 'le lac', who: [], node: { id: 'essai-lac', step: 3, place: 1, biome: 'foret', kind: 'silence', scene: 'lac', seed: 2029575629, depth: 0, climb: 0, first: false, exits: ways('solitude', 'solitude'), budget: 0, rare: 'lac', odd: 0 } },
  { name: "l'eau noire", who: [3, 4], node: { id: 'essai-grotte', step: 4, place: 2, biome: 'cavernes', kind: 'solitude', scene: null, seed: 262616978, depth: 0, climb: 0.089, first: false, exits: ways('solitude', 'page'), camp: 'halte', trader: false } },
  { name: 'les vitraux', who: [3, 4], node: { id: 'essai-abbaye', step: 4, place: 3, biome: 'abbaye', kind: 'solitude', scene: 'vitrail', seed: 2963321630, depth: 0, climb: 0.089, first: false, exits: ways('page', 'solitude'), odd: 0, wide: true } },
];
// Nothing is looked for there: neither what lies hidden nor what is carried by the dead.
export function bare(build, who) { if (build.bare) return build; build.bare = true; build.spawns = who.map((i) => build.spawns[i]).filter(Boolean); if (build.marks) for (const k of ['loot', 'caches']) delete build.marks[k]; return build; }
