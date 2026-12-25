// What is under the ground, beside the way: a cellar, a tunnel, a cavern, a crypt with several floors. One goes in or one does not. All the numbers are here.
//   drawn by src/world/donjon.js, entered and left by src/game/donjon.js. A place that has a way down has marks.below = { skin, size, floors, vault }; a floor has node.dungeon = the same, and node.deep = 1 .. floors
export const KINDS = ['solitude', 'meute', 'embuscade', 'silence'];
// Where there can be one, and what one sees of it from above: [the painting, what is under it].
export const DOORS = {
  foret: [['cave', 'gouffre'], ['trapdoor', 'souterrain']], village: [['cellar_open', 'cellier'], ['trapdoor', 'cellier']], ruines: [['stairs_down', 'tombeau'], ['trapdoor', 'souterrain']],
  falaises: [['cave', 'gouffre']], greve: [['stairs_down', 'gouffre']], crypte: [['stairs_down', 'tombeau']], cavernes: [['rock_hole', 'gouffre']], camp: [['trapdoor', 'souterrain']], domaine: [['trapdoor', 'cellier']], ville: [['cellar_open', 'cellier'], ['trapdoor', 'cellier']], forges: [['trapdoor', 'souterrain']], abbaye: [['stairs_down', 'tombeau']], cour: [['trapdoor', 'souterrain'], ['stairs_down', 'tombeau']],
};
// skin: the country whose stones it has, and the scene (its page in the grimoire).
export const SKINS = { cellier: 'crypte', souterrain: 'crypte', tombeau: 'crypte', gouffre: 'cavernes', clocher: 'crypte' };
// often: how many of them out of all. from: the first place of a life where there can be one. grid: columns and rows of rooms, floor by floor; rooms: how many of those are dug; vault: how often what is at the end is a whole room of treasure and not one chest.
export const SIZES = {
  petit: { often: 5, from: 2, floors: 1, grid: [[2, 2]], rooms: [[3, 3]], vault: 0.08 },
  moyen: { often: 3, from: 4, floors: 2, grid: [[2, 2], [2, 3]], rooms: [[3, 4], [4, 5]], vault: 0.16 },
  grand: { often: 1.4, from: 6, floors: 3, grid: [[2, 3], [3, 2], [3, 3]], rooms: [[4, 5], [4, 5], [6, 7]], vault: 0.34 },
};
export const ONLY = { cellier: ['petit'] };                                       // nobody digs three floors under a house
// The tower of the abbey (src/world/belfry.js, src/game/belfry.js), floor after floor. who: those of it; n, least, coins: what is in its chest, as in HOARD; weapon: how often it is one.
export const FLOORS = [
  { who: ['gueux', 'gueux'], n: 1, least: 2, coins: 10, weapon: 0.4 }, { who: ['gueux', 'frais', 'gueux'], n: 2, least: 2, coins: 18, weapon: 0.45 }, { who: ['garde', 'gueux', 'gueux'], n: 2, least: 3, coins: 26, weapon: 0.5 },
  { who: ['ancien', 'erudit', 'garde'], n: 3, least: 3, coins: 36, weapon: 0.55 }, { who: ['doyen'], n: 1, least: 4, coins: 50, weapon: 0.6 },
];
SIZES.tour = { often: 0, from: 99, floors: FLOORS.length, grid: [[1, 1]], rooms: [[1, 1]], vault: 0 };      // it is only ever drawn by its own place
// Along the way: how often a place that could have one does, how many in a life at most, and how many places between two of them. A scene that shows stairs always has some (src/world/scenes.<land>.js).
export const CHANCE = 0.24, MOST = 3, APART = 4;
// How often a place is wider than the others, with a way beside the way: it always ends at something (src/world/detour.js).
export const WIDE = { chance: 0.8, from: 2, lands: ['foret', 'village', 'ruines', 'greve', 'cavernes', 'camp', 'ville', 'forges', 'abbaye'], more: 6.5 };
// What is in the chest at the end: how many things, one of them of that rank at least (src/data/rank.js), and the coins: at least, and how many more.
export const HOARD = { petit: { n: 2, least: 2, coins: [16, 12] }, moyen: { n: 3, least: 3, coins: [28, 18] }, grand: { n: 4, least: 3, coins: [44, 26] } };
