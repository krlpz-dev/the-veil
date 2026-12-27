import { clamp } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';

// How rare the rare things are. All of it is here, and it is counted in places he has walked through in all his lives, never in lives: some of them are over after three places.
// The more he has seen, the longer he waits for the next one, so that there is still something he does not know after thirty hours (about fifteen hundred places). tests/seldom.test.js walks that far.
//   road    what his save remembers of it (meta.js): n, the places so far; meet, view: before which of them there is no stranger, no painting; met: the strangers he has spoken to, the last one at the end; lives: { 'view.oeil': 12 }, in which of his lives each rare thing came last
export const ROAD = { n: 0, meet: 3, view: 2, met: [], lives: {} };
// Nothing rare comes twice in a life, nor again before so many others are over. key: 'view.oeil', 'meet.porte', or a name of its own. ahead: 1 for whoever draws a life that has not begun yet (plan.js).
// Once it has come: run.keeps(key).
export const LIVES = 10;
export const longAgo = ({ road, runs = 0 }, key, ahead = 0) => { const was = road?.lives?.[key]; return was === undefined || runs + ahead - was > LIVES; };
const between = (n, of, a, b) => makeRng(hash(n, of)).range(a, b);

// Strangers (meets.js): places from one to the next, for whoever knows none of them, and how many more for each one he knows. One in a life at most.
const MEET = { from: 12, more: 2, most: 50, loose: 0.3 };
export const nextMeet = ({ n, met }) => n + Math.round(Math.min(MEET.most, MEET.from + MEET.more * met.length) * between(n, 53, 1 - MEET.loose, 1 + MEET.loose));
// Is it one he does not know yet? For so many of them always, and then less and less often.
const NEW = [[5, 1], [12, 0.5], [Infinity, 0.34]];
export const isNew = (known, r) => r.chance(NEW.find(([k]) => known < k)[1]);
// Then it is worth so many places more, until one of them can stand there: otherwise those who only live in one or two countries are never met, however long one plays.
export const FURTHER = 5;
// Which of them can come back, when it is long ago: those he met before the others, and those something else depends on (`dear`).
export const comesBack = (met, dear) => met.filter((key, i) => i < met.length / 2 || dear(key));

// Paintings that fill the picture (views.js): places from one to the next, for whoever has seen none of them and for whoever has seen them all, however many there are.
const VIEW = { from: 8, most: 100, loose: 0.35 };
export const AGAIN = 0.03;                                                        // one he has already seen: how often it comes back, where a new one would have come. Hardly ever: otherwise those that can happen anywhere would leave no room for the others
export const nextView = (n, share) => n + Math.round((VIEW.from + (VIEW.most - VIEW.from) * clamp(share)) * between(n, 59, 1 - VIEW.loose, 1 + VIEW.loose));

// Places that are an event by themselves: one of them in a life at most, and not again before ten others. land: in which country. under: how what lies below it is built. scene: src/world/scenes.<land>.js, with no kinds, so that it never comes otherwise. kind: what it becomes. leaves: how many ordinary places of that country have to come after it.
// The place has node.rare = its name. Nothing else happens there: nobody hunts him, nothing opens, nobody follows him in (run.js).
// The burnt knight who sells black bones (src/game/dealer.js) is not seldom: he is on the way of every life, `times` times, and nobody can walk past him. first: between which places he is met first; then: how many places later he is there again.
export const BURNS = { times: 2, first: [4, 8], then: [5, 8] };
export const EVENT = 0.4;                                                        // in how many of the lives one of them is on the way, however many of them there are. Two times out of three he does not get that far
export const PLACES = {
  // name: { land, scene, kind }
  cercle: { land: 'foret', scene: 'cercle', kind: 'meute' },                      // some of the flayed round a breach: game/circle.js
  procession: { land: 'ruines', scene: 'cortege', kind: 'meute' },      // they draw a great chest down the road (game/haul.js)
  bras: { land: 'ruines', scene: 'bras', kind: 'meute' },              // a sword held up over a heap of dead: src/game/heap.js
  corde: { land: 'falaises', scene: 'treuil', kind: 'solitude' },           // a rope over the edge, something heavy at the end of it, and an old windlass: src/game/winch.js
  pont: { land: 'ruines', scene: 'pont', kind: 'meute' },              // a chest in chains in the middle of a bridge, and a crowd that crosses it: src/game/bridge.js
  derriere: { land: 'ruines', scene: 'derriere', kind: 'meute' },      // a purse, and the one who comes after it: src/game/behind.js
  cloche: { land: 'village', scene: 'tocsin', kind: 'meute' },          // the bell that calls all those who lived there: src/game/bell.js
  couronne: { land: 'cour', scene: 'trone', kind: 'meute' },            // the gold circle on an empty throne, and those who look at it: src/game/crown.js
  dormeurs: { land: 'village', scene: 'dormeurs', kind: 'silence', under: 'crypte' },     // the whole village, asleep under a trapdoor (game/sleepers.js)
  neige: { land: 'foret', scene: 'traces', kind: 'silence' },             // somebody has left the path, in the snow, and bled (game/tracks.js)
  cierge: { land: 'crypte', scene: 'cierge', kind: 'silence' },             // a candle to be carried along a gallery of open graves (game/vigil.js)
  regard: { land: 'falaises', scene: 'plateau', kind: 'meute' },        // a bare plateau: when the wind drops, nobody may move (game/plateau.js)
  arbre: { land: 'foret', scene: 'pendus', kind: 'meute' },             // a great oak and those who hang from it: src/game/tree.js
  cage: { land: 'cour', scene: 'bete', kind: 'meute' },                 // something of the Void behind bars, and those who walk round it: src/game/cage.js
  loups: { land: 'foret', scene: 'loups', kind: 'meute' },                        // a pack, and what it has found: src/game/pack.js
  creuser: { land: 'crypte', scene: 'tombe', kind: 'solitude' },         // a man who digs a grave, and those his spade calls: src/game/digger.js
  vivants: { land: 'village', scene: 'vivants', kind: 'solitude' },     // two men who fight over an open chest: src/game/brawl.js
  etendard: { land: 'camp', scene: 'etendard', kind: 'silence' },        // a banner, and every hand that was on it: src/game/company.js
  toits: { land: 'ville', scene: 'toits', kind: 'silence' },              // over the town, from roof to roof: src/game/roofs.js
  echafaud: { land: 'ville', scene: 'echafaud', kind: 'meute' },         // the executioner, and all those who look at him: src/game/scaffold.js
  coulee: { land: 'forges', scene: 'coulee', kind: 'silence' },            // the hall under the great furnace: src/game/casting.js
  fer: { land: 'forges', scene: 'fer', kind: 'silence' },                  // the man who was welded into his armour: src/game/welded.js
  office: { land: 'abbaye', scene: 'office', kind: 'silence' },            // one who reads, and all those who listen to him: src/game/office.js
  clocher: { land: 'abbaye', scene: 'tour', kind: 'solitude' },           // five floors, and one chest on each: src/game/belfry.js
  machine: { land: 'camp', scene: 'machine', kind: 'solitude' },         // a loaded trebuchet, and what comes up the road: src/game/siege.js
  chasse: { land: 'domaine', scene: 'chasse', kind: 'solitude', leaves: 2 },     // five nobles at a gate, and an hourglass: src/game/chase.js
  labyrinthe: { land: 'domaine', scene: 'labyrinthe', kind: 'solitude' },         // a gold cup in the middle of a maze: src/game/maze.js
  epee: { land: 'falaises', scene: 'epee', kind: 'solitude' },          // a noblewoman on her knees, and a second sword: src/game/duel.js
};
// The castle of the scholars (src/game/ledge.js): node.rare, and its four places in the order one walks through them.
export const CASTLE = 'chateau', SCHOLARS = ['neige', 'montee', 'chateau', 'salle'];
export const LAKE = 0.25;       // the lake of the White Lady (src/game/lake.js): how many of the lives may lead to it, if it is long ago. There has to be a quiet wood on the way: one in nine does
// The very first rare thing that happens to whoever plays, in all his lives, is one of these, no matter which: early in his next life, and in every one until he has got there. No stranger, no sign and no painting before it. It waits until all of them are in PLACES. Somebody who has already met many others gets it as well.
export const FIRST = ['cloche', 'cercle', 'procession'];
export const opening = ({ road }) => FIRST.every((key) => PLACES[key]) && road?.lives?.first === undefined;
// Somebody who is met as early as he can be, until he has been met once, whatever comes first otherwise: VITE_EARLY=gabriel npx vite build. Nobody, unless it is asked for.
export const HASTE = { meet: import.meta.env?.VITE_EARLY || null };
export const SIGN = 0.15;                                                        // each of the signs of the way (signs.js): how often it is somewhere in a life
export const WALL = 0.4;                                                         // the painted wall, once he has read what was on it (leaves.js): in the ruins first
export const CASKET = 0.02;                                                      // a corrupted jewel: how often there is room for its casket in a place
// A save from before all this. knows: the strangers of his grimoire. Nothing rare waits for him at the door.
export const roadOf = (met, views, share, runs) => { const r = { ...ROAD, met, lives: Object.fromEntries([...met.map((k) => 'meet.' + k), ...views.map((k) => 'view.' + k)].map((k) => [k, runs])) }; return { ...r, meet: Math.round(nextMeet(r) / 2), view: Math.round(clamp(nextView(0, share) / 2, 4, 20)) }; };
