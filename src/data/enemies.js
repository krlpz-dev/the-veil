// Every corpse and every blow it knows. Seconds, metres, radians.
// hp: a normal sword blow takes 0.5 to 0.9 (one or two bones), a true one 1.3 to 1.9. bite: how much light (0..1) their blow takes from you.
// near, far: distance to the hero at which a blow is started. step: metres travelled during the blow. reach: metres from the chest to the end of the arm or blade.
// tell: seconds before the dangerous part when the eyes flare. From that instant the direction is locked: the flare never lies, a feint has none.
// push: how hard it throws him back (m/s, a ninth of it in metres). dmg: what the same blow does to another corpse (friendly fire). blast: radius of the shock on the ground. hands: which hand strikes when unarmed.
// of: who he was before he was that one: how he is laid to rest, what is in his pockets, his throat. wears: what is strapped to him (gear.json). iron: how many light blows his shield takes before nothing is left of it. grown: what he holds has gone into his arm. tint: the colour of what he is made of. ravaged: how much of his face is open.
// slow: the dead do not hurry. Nothing takes them above `run`, less than he walks and more than he walks backwards; their arms take that much longer to go up, and what falls is heavier (HEAVY, actors/enemy.js). Those of the Void, the nobles and the animals have none of it.
// acc, brake: how fast weight starts and stops (m/s2). gaits: fastest walk and slowest run of this body, nothing in between. fov: half angle of the eyes. ears: 1 hears a run at 5 m. budget: what it costs in a place.
const TORN = { loops: 'long', two: true, quick: 'mow', then: 0, end: 1.45, mow: [0, 2.5, 1], fell: [0.6, 2.6, 1] };
const HANDS = {
  claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.5, hit: 0.14, end: 0.72, step: 0.6, bite: 0.28, dmg: 0, hands: 'R', tell: 0.26 }, lunge: { near: 1.7, far: 2.4, reach: 2.1, wind: 0.6, hit: 0.3, end: 1, step: 1.5, bite: 0.32, dmg: 0, hands: 'both', tell: 0.28, leap: true },
  push: { near: 0, far: 1.4, reach: 1, wind: 0.36, hit: 0.12, end: 0.55, step: 0.45, bite: 0.18, dmg: 0.1, tell: 0.2, push: 14 },
};
export const ENEMIES = {
  frais: {
    char: 'frais', height: 1.72, hp: 1.15, walk: 0.8, run: 1.3, slow: 1.2, gaits: [1.5, 2.4], acc: 15, brake: 24, turn: 5, radius: 0.32, mass: 1, poise: 0, sight: 7.5, fov: 1.13, ears: 1, budget: 1,
    blows: {
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0, hands: 'both', tell: 0.26, leap: true },
    },
    voice: 'flayed',
  },
  frais_f: {
    char: 'frais_f', height: 1.66, hp: 1, walk: 0.9, run: 1.45, slow: 1.15, gaits: [1.5, 2.7], acc: 20, brake: 26, turn: 6.5, radius: 0.3, mass: 0.85, poise: 0, sight: 8.5, fov: 1.13, ears: 1.1, budget: 1.2,
    blows: {
      claw2: { near: 0, far: 1.7, reach: 1.1, wind: 0.38, hit: 0.13, end: 0.55, step: 0.8, bite: 0.34, dmg: 0, hands: 'L', tell: 0.22 },
      lunge: { near: 1.8, far: 3.2, reach: 3, wind: 0.5, hit: 0.3, end: 0.9, step: 2.7, bite: 0.38, dmg: 0, hands: 'both', tell: 0.25, leap: true },
    },
    voice: 'flayed',
  },
  // Those who still have their clothes on, and in their hands what they worked with. The tool decides how they come: game/ai/gueux.js.
  gueux: {
    char: 'gueux', height: 1.8, hp: 1.3, walk: 0.85, run: 1.3, slow: 1.2, gaits: [1.5, 2.4], acc: 14, brake: 22, turn: 4.8, radius: 0.32, mass: 1, poise: 0, sight: 7.5, fov: 1.13, ears: 1, budget: 1.6,
    weapons: ['serpe', 'troncon', 'gourdin', 'fourche', 'faux', 'beche'],
    // By tool: how it is carried between two blows, whether it needs both hands, the blow that comes first, how often a second one follows, where the iron is at the end,
    // the distance it keeps (none: it does not keep any) and how fast it steps back; then for each blow [nearest, farthest, how often].
    habits: {
      serpe: { loops: 'short', quick: 'hack', then: 0.72, end: 1.05, hack: [0, 1.95, 1] },
      troncon: { loops: 'short', quick: 'hack', then: 0.5, end: 1.1, hack: [0, 2, 1] },
      gourdin: { loops: 'short', quick: 'hack', then: 0, end: 1.35, smash: [0.9, 2.6, 4], hack: [0, 1.7, 1] },
      fourche: { loops: 'long', two: true, quick: 'stab', then: 0, end: 1.95, range: 2.9, back: 1.5, stab: [0, 3.5, 1] },
      faux: { loops: 'long', two: true, quick: 'mow', then: 0.5, end: 1.7, mow: [0, 2.8, 1] },
      beche: { loops: 'long', two: true, quick: 'mow', then: 0, end: 1.6, fell: [0.9, 2.6, 3], mow: [0, 2.3, 2] },
    },
    blows: {
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0, hands: 'both', tell: 0.26, leap: true },
      push: { near: 0, far: 1.4, reach: 1, wind: 0.36, hit: 0.12, end: 0.55, step: 0.45, bite: 0.2, dmg: 0.1, tell: 0.2, push: 14 },
      hack: { near: 0, far: 2, reach: 1.4, wind: 0.5, hit: 0.14, end: 0.66, step: 0.72, bite: 0.42, dmg: 0.8, tell: 0.26 },
      hack2: { near: 0, far: 1.9, reach: 1.4, wind: 0.33, hit: 0.13, end: 0.62, step: 0.6, bite: 0.36, dmg: 0.8, tell: 0.2 },
      smash: { near: 0.9, far: 2.6, reach: 1.7, wind: 0.95, hit: 0.12, end: 1.25, step: 0.6, bite: 0.8, dmg: 2.2, blast: 0.75, tell: 0.36, wild: true },
      fell: { near: 0.9, far: 2.6, reach: 1.8, wind: 0.8, hit: 0.12, end: 1.1, step: 0.6, bite: 0.7, dmg: 1.8, tell: 0.33, clip: 'smash' },
      stab: { near: 0, far: 3.5, reach: 2.5, wind: 0.58, hit: 0.13, end: 0.8, step: 1.1, bite: 0.5, dmg: 1.2, tell: 0.3 },
      mow: { near: 0, far: 2.8, reach: 2, wind: 0.76, hit: 0.2, end: 0.95, step: 0.65, bite: 0.6, dmg: 1.6, tell: 0.33 },
    },
    voice: 'flayed',
  },
  // He was in the second row. His arrow falls where one is going to be: game/ai/archer.js.
  archer: {
    of: 'gueux', char: 'gueux', height: 1.8, hp: 1, walk: 0.85, run: 1.3, slow: 1.2, gaits: [1.5, 2.4], acc: 12, brake: 20, turn: 4.6, radius: 0.31, mass: 0.95, poise: 0, sight: 10.5, fov: 1.2, ears: 1.3, budget: 1.6, holds: 'bow',
    blows: { claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.5, hit: 0.14, end: 0.75, step: 0.6, bite: 0.24, dmg: 0, hands: 'R', tell: 0.26 }, lunge: { near: 1.7, far: 2.2, reach: 2, wind: 0.6, hit: 0.3, end: 1, step: 1.4, bite: 0.28, dmg: 0, hands: 'both', tell: 0.28, leap: true } },
    voice: 'flayed',
  },
  // He goes round with a lantern, as he did every night. One sees his light before one sees him; when he has seen one he puts it down and takes his halberd in both hands: game/ai/veilleur.js, game/watch.js.
  veilleur: {
    of: 'gueux', char: 'gueux', height: 1.86, hp: 1.7, walk: 0.85, run: 1.35, slow: 1.15, gaits: [1.5, 2.4], acc: 10, brake: 18, turn: 4.2, radius: 0.33, mass: 1.15, poise: 1, sight: 8.5, fov: 0.95, ears: 1, budget: 2.4,
    weapons: ['hallebarde'], wears: ['helm'], habits: { hallebarde: { loops: 'long', two: true, quick: 'mow', then: 0.25, end: 1.9, fell: [1, 2.9, 3], mow: [0, 2.9, 2], stab: [1.6, 3.4, 2] } },
    blows: { ...HANDS, fell: { near: 1, far: 2.9, reach: 2.1, wind: 0.86, hit: 0.12, end: 1.1, step: 0.6, bite: 0.66, dmg: 1.8, tell: 0.34, clip: 'smash' }, stab: { near: 1.6, far: 3.5, reach: 2.5, wind: 0.62, hit: 0.13, end: 0.85, step: 1.1, bite: 0.48, dmg: 1.2, tell: 0.3 }, mow: { near: 0, far: 2.9, reach: 2.1, wind: 0.8, hit: 0.2, end: 1, step: 0.65, bite: 0.55, dmg: 1.6, tell: 0.33 } },
    voice: 'flayed',
  },
  // He still has the ladle, and what is in it. He throws it from afar, slowly, and what falls burns: game/ai/lanceur.js, game/volley.js (casts).
  fondeur: {
    of: 'gueux', char: 'gueux', height: 1.82, hp: 1.3, walk: 0.8, run: 1.25, slow: 1.2, gaits: [1.5, 2.4], acc: 11, brake: 19, turn: 4.2, radius: 0.33, mass: 1.05, poise: 0, sight: 9.5, fov: 1.2, ears: 1, budget: 1.9, casts: 'metal', blows: HANDS, voice: 'flayed',
  },
  // He has read what should not be read, and he goes on. A long gesture, and the ground goes black where one stands. One blow and he has to begin again: game/ai/lanceur.js.
  erudit: {
    of: 'gueux', char: 'gueux', height: 1.86, hp: 1.2, walk: 0.7, run: 1.15, slow: 1.2, gaits: [1.5, 2.4], acc: 9, brake: 18, turn: 4, radius: 0.31, mass: 0.95, poise: 0, sight: 10, fov: 1.25, ears: 1.2, budget: 2.3, casts: 'black', blows: HANDS, voice: 'flayed',
  },
  // The one at the top of the tower: he knows more than one of them (game/ai/doyen.js, game/belfry.js).
  doyen: {
    of: 'gueux', char: 'gueux', height: 1.96, hp: 7, walk: 0.75, run: 1.2, slow: 1.2, gaits: [1.5, 2.4], acc: 9, brake: 18, turn: 4, radius: 0.33, mass: 1.6, poise: 0, sight: 14, fov: 2.4, ears: 1.2, budget: 0, casts: 'black', blows: HANDS, voice: 'flayed',
  },
  // The man of the scaffold (game/scaffold.js). He follows whoever got him down from there, as far as the end of the town: game/ai/sauve.js, game/company.js.
  sauve: {
    of: 'gueux', char: 'gueux', height: 1.78, hp: 3, walk: 1.5, run: 2.8, slow: 1, gaits: [1.6, 2.4], acc: 11, brake: 18, turn: 5.5, radius: 0.31, mass: 1, poise: 1, sight: 10, fov: 3, ears: 1, budget: 0, friend: true, trails: true, living: true, duels: 0.75, weapons: ['troncon'],
    habits: { troncon: { loops: 'short', quick: 'hack', then: 0.5, end: 1.1, hack: [0, 2, 1] } }, blows: { ...HANDS, hack: { near: 0, far: 2, reach: 1.4, wind: 0.5, hit: 0.14, end: 0.66, step: 0.72, bite: 0.42, dmg: 0.8, tell: 0.26 }, hack2: { near: 0, far: 1.9, reach: 1.4, wind: 0.33, hit: 0.13, end: 0.62, step: 0.6, bite: 0.36, dmg: 0.8, tell: 0.2 } },
    voice: null, mute: true,
  },
  // The one who did it for the town (game/scaffold.js).
  bourreau: {
    of: 'gueux', char: 'gueux', height: 2.2, hp: 6, walk: 0.9, run: 1.5, slow: 1.15, gaits: [1.6, 2.6], acc: 8, brake: 15, turn: 3.3, radius: 0.42, mass: 2.6, poise: 4, sight: 12, fov: 1.4, ears: 1, budget: 0, weapons: ['supplice'],
    habits: { supplice: { loops: 'long', two: true, quick: 'mow', then: 0.45, end: 1.9, fell: [0.8, 3.1, 4], mow: [0, 3.1, 3] } },
    blows: { ...HANDS, push: { ...HANDS.push, bite: 0.26, push: 20 }, fell: { near: 0.8, far: 3.1, reach: 2.2, wind: 0.95, hit: 0.13, end: 1.25, step: 0.9, bite: 0.8, dmg: 2.6, blast: 0.8, tell: 0.38, clip: 'smash' }, mow: { near: 0, far: 3.1, reach: 2.2, wind: 0.82, hit: 0.2, end: 1.05, step: 0.9, bite: 0.62, dmg: 2, tell: 0.35 } },
    voice: 'flayed',
  },
  // He learnt here. The Void has made him what he is, and the hammer is still his (game/hammer.js).
  apprenti: {
    of: 'geant', char: 'gueux', height: 2.45, hp: 6.5, walk: 0.9, run: 1.7, slow: 1.1, gaits: [1.6, 2.8], acc: 7, brake: 13, turn: 3, radius: 0.48, mass: 3.4, poise: 5, sight: 12, fov: 1.4, ears: 1.2, budget: 0, tint: [0.3, 0.28, 0.3], weapons: ['masse_apprenti'],
    habits: { masse_apprenti: { loops: 'long', two: true, quick: 'fell', then: 0.3, end: 1.8, fell: [0.6, 3.2, 5], mow: [0, 3, 2] } },
    blows: { ...HANDS, push: { ...HANDS.push, bite: 0.26, push: 20 }, fell: { near: 0.6, far: 3.2, reach: 2.1, wind: 1.1, hit: 0.13, end: 1.4, step: 0.9, bite: 0.84, dmg: 3, blast: 1.35, tell: 0.4, clip: 'smash' }, mow: { near: 0, far: 3, reach: 2.1, wind: 0.95, hit: 0.2, end: 1.15, step: 0.9, bite: 0.66, dmg: 2.2, tell: 0.36 } },
    voice: 'abom',
  },
  // One of the great ones, and somebody has welded iron on all of him (game/welded.js).
  soude: {
    of: 'geant', char: 'gueux', shape: 'geant', big: true, height: 2.7, hp: 7, walk: 1.2, run: 3.6, gaits: [2, 3], acc: 5, brake: 7, turn: 2.5, radius: 0.6, mass: 6, poise: 6, sight: 13, fov: 1.4, ears: 1.5, budget: 0, tint: [0.62, 0.36, 0.26], wears: ['plate', 'greave', 'bracer'],
    blows: {
      slam: { near: 0, far: 2.9, reach: 2.3, wind: 0.9, hit: 0.14, end: 1.2, step: 0.8, bite: 0.8, blast: 1.35, dmg: 3, hands: 'R', tell: 0.38 },
      sweep: { near: 1.2, far: 3.1, reach: 2.6, wind: 0.74, hit: 0.22, end: 1.05, step: 0.9, bite: 0.62, dmg: 1.4, hands: 'R', tell: 0.33 },
      charge: { near: 4.5, far: 9, reach: 7, wind: 0.95, hit: 0.9, end: 1.6, step: 6.4, bite: 0.75, dmg: 3, hands: 'both', tell: 0.4, leap: true, through: true },
    },
    voice: 'abom',
  },
  // He beats the hedges of the park, and he has a horn: game/ai/rabatteur.js.
  rabatteur: {
    of: 'gueux', char: 'gueux', height: 1.8, hp: 1.1, walk: 0.85, run: 1.35, slow: 1.2, gaits: [1.5, 2.4], acc: 13, brake: 22, turn: 4.6, radius: 0.32, mass: 1, poise: 0, sight: 8.5, fov: 1.05, ears: 0.8, budget: 1.6, holds: 'horn',
    weapons: ['baton'], habits: { baton: { loops: 'long', quick: 'mow', then: 0.4, end: 1.6, fell: [0.9, 2.5, 2], mow: [0, 2.3, 3] } },
    blows: {
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.3, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.6, reach: 2.4, wind: 0.55, hit: 0.3, end: 0.95, step: 2, bite: 0.34, dmg: 0, hands: 'both', tell: 0.26, leap: true },
      push: { near: 0, far: 1.4, reach: 1, wind: 0.36, hit: 0.12, end: 0.55, step: 0.45, bite: 0.16, dmg: 0.1, tell: 0.2, push: 14 },
      fell: { near: 0.9, far: 2.5, reach: 1.7, wind: 0.8, hit: 0.12, end: 1.1, step: 0.6, bite: 0.42, dmg: 1.1, tell: 0.33, clip: 'smash' },
      mow: { near: 0, far: 2.4, reach: 1.8, wind: 0.7, hit: 0.2, end: 0.95, step: 0.65, bite: 0.32, dmg: 0.8, tell: 0.3 },
    },
    voice: 'flayed',
  },
  // He carries the banner. A sword broken a hand from the guard in the other one, and no wish to use it.
  etendard: {
    of: 'gueux', char: 'gueux', height: 1.86, hp: 1.8, walk: 0.8, run: 1.15, slow: 1.2, gaits: [1.5, 2.4], acc: 9, brake: 18, turn: 4.2, radius: 0.33, mass: 1.2, poise: 1, sight: 9, fov: 1.3, ears: 1, budget: 2.2, banner: true, weapons: ['troncon'], wears: ['plate'],
    habits: { troncon: { loops: 'short', quick: 'hack', then: 0.2, end: 1.1, hack: [0, 2, 1] } },
    blows: { claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.5, hit: 0.14, end: 0.7, step: 0.6, bite: 0.3, dmg: 0, hands: 'R', tell: 0.26 }, lunge: { near: 1.7, far: 2.6, reach: 2.3, wind: 0.6, hit: 0.3, end: 1, step: 1.8, bite: 0.34, dmg: 0, hands: 'both', tell: 0.28, leap: true }, hack: { near: 0, far: 2, reach: 1.4, wind: 0.55, hit: 0.14, end: 0.75, step: 0.7, bite: 0.4, dmg: 0.8, tell: 0.28 } },
    voice: 'flayed',
  },
  // One of those who had a hand on the pole (game/company.js). They follow whoever has taken it, and nothing he does harms them: game/ai/compagnon.js.
  compagnon: {
    of: 'ancien', char: 'ancien', height: 1.86, hp: 2.2, walk: 1.5, run: 2.6, slow: 1, acc: 9, brake: 14, turn: 5, radius: 0.33, mass: 1.15, poise: 2, sight: 10, fov: 3, ears: 1, budget: 0, friend: true, trails: true, duels: 0.75,
    weapons: ['epee_rouillee'], wears: ['helm', 'plate', 'greave', 'bracer'], tint: [0.34, 0.35, 0.4],
    habits: { epee_rouillee: { range: 2.4, back: 1, end: 1.35, slash: [0, 2.3, 3], thrust: [1.7, 3.1, 1] } },
    blows: { slash: { near: 0, far: 2.5, reach: 1.75, wind: 0.6, hit: 0.14, end: 0.8, step: 0.9, bite: 0.5, dmg: 1, tell: 0.3 }, thrust: { near: 1.2, far: 3.3, reach: 2.3, wind: 0.6, hit: 0.12, end: 0.75, step: 1.3, bite: 0.5, dmg: 1, tell: 0.3 } },
    voice: 'bone', mute: true,
  },
  // What he holds was nailed somewhere. Two slow blows, wide, then from above, and it breaks: what is left is a stake. game/ai/planche.js.
  planche: {
    of: 'gueux', char: 'gueux', height: 1.82, hp: 1.35, walk: 0.85, run: 1.25, slow: 1.2, gaits: [1.5, 2.4], acc: 11, brake: 20, turn: 4.4, radius: 0.33, mass: 1.1, poise: 0, sight: 7.5, fov: 1.13, ears: 1, budget: 1.8,
    weapons: ['planche', 'porte', 'banc'], steel: [0.58, 0.54, 0.5],
    habits: { planche: TORN, porte: TORN, banc: TORN, cracked: { ...TORN, quick: 'fell' }, pieu: { loops: 'long', two: true, quick: 'stab', then: 0, end: 1.2, stab: [0, 2.3, 1] } },
    blows: {
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0, hands: 'both', tell: 0.26, leap: true },
      push: { near: 0, far: 1.4, reach: 1, wind: 0.36, hit: 0.12, end: 0.55, step: 0.45, bite: 0.2, dmg: 0.1, tell: 0.2, push: 14 },
      mow: { near: 0, far: 2.6, reach: 1.9, wind: 0.95, hit: 0.24, end: 1, step: 0.7, bite: 0.55, dmg: 1.5, tell: 0.38, push: 12 },
      fell: { near: 0.6, far: 2.6, reach: 1.8, wind: 0.95, hit: 0.13, end: 1.15, step: 0.7, bite: 0.7, dmg: 2, tell: 0.36, clip: 'smash' },
      stab: { near: 0, far: 2.3, reach: 1.6, wind: 0.5, hit: 0.12, end: 0.7, step: 0.95, bite: 0.42, dmg: 1, tell: 0.26 },
    },
    voice: 'flayed',
  },
  // Two by two, a chain from the wrist of the one to the wrist of the other. They do not agree. game/ai/enchaine.js, game/irons.js.
  enchaine: {
    of: 'gueux', char: 'gueux', height: 1.78, hp: 1.1, walk: 0.8, run: 1.3, slow: 1.2, gaits: [1.5, 2.4], acc: 12, brake: 20, turn: 4.8, radius: 0.32, mass: 1, poise: 0, sight: 7.5, fov: 1.13, ears: 1, budget: 1.5,
    blows: {
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.5, hit: 0.14, end: 0.66, step: 0.7, bite: 0.32, dmg: 0, hands: 'R', tell: 0.25 },
      lunge: { near: 1.7, far: 2.6, reach: 2.3, wind: 0.6, hit: 0.3, end: 1, step: 1.9, bite: 0.36, dmg: 0, hands: 'both', tell: 0.28, leap: true },
    },
    voice: 'flayed',
  },
  // Half a shield on his left arm and nothing in the other hand. He does not strike. He comes on, and what he shoves goes where he wants: game/ai/bearer.js.
  bouclier: {
    of: 'gueux', char: 'gueux', height: 1.8, hp: 1.5, walk: 0.85, run: 1.25, slow: 1.2, gaits: [1.5, 2.4], acc: 9, brake: 18, turn: 5.5, radius: 0.34, mass: 1.3, poise: 1, sight: 8, fov: 1.13, ears: 1, budget: 2,
    wears: ['shield', 'shield_half'], iron: 2,
    blows: {
      bash: { near: 0, far: 1.9, reach: 1.1, wind: 0.5, hit: 0.13, end: 0.75, step: 0.95, bite: 0.16, dmg: 0.12, hands: 'L', tell: 0.26, push: 26, board: true },
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0, hands: 'both', tell: 0.26, leap: true },
    },
    voice: 'flayed',
  },
  // He buries. He is still at it, under the ground, and he looks up when somebody comes, without any anger. Short blows with an edge he has whetted, then the flat of the spade, which lays one on the ground (`knock`).
  // Then he does not strike any more, he digs: game/ai/creuseur.js.
  creuseur: {
    of: 'gueux', char: 'gueux', height: 1.84, hp: 1.75, walk: 0.9, run: 1.25, slow: 1.2, gaits: [1.5, 2.4], acc: 9, brake: 18, turn: 4.3, radius: 0.33, mass: 1.15, poise: 1, sight: 8, fov: 1.13, ears: 1, budget: 2.8,
    weapons: ['beche'], wears: ['hat'], plates: [0.62, 0.62, 0.66], edge: 1.3, steel: [1.4, 1.45, 1.55],
    habits: { beche: { loops: 'long', two: true, quick: 'jab', then: 0, end: 1.6, jab: [0, 2.8, 1], mow: [0, 2.3, 1], flat: [0.8, 2.5, 1] } },
    blows: {
      jab: { near: 0, far: 2.8, reach: 2.2, wind: 0.46, hit: 0.12, end: 0.5, step: 0.85, bite: 0.34, dmg: 1, tell: 0.24, clip: 'stab' },
      mow: { near: 0, far: 2.5, reach: 2, wind: 0.56, hit: 0.18, end: 0.55, step: 0.55, bite: 0.42, dmg: 1.3, tell: 0.27 },
      flat: { near: 0.8, far: 2.6, reach: 1.8, wind: 0.86, hit: 0.12, end: 0.95, step: 0.7, bite: 0.3, dmg: 1, tell: 0.36, clip: 'smash', knock: true },
      push: { near: 0, far: 1.4, reach: 1, wind: 0.36, hit: 0.12, end: 0.55, step: 0.45, bite: 0.2, dmg: 0.1, tell: 0.2, push: 14 },
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0, hands: 'both', tell: 0.26, leap: true },
    },
    voice: 'bone', mute: false,
  },
  // He has not had any legs for a long time. Nobody has thrown him there: he lives on the ground, a shoe's sole sewn into each palm, and he goes faster than one thinks. What he takes hold of he keeps for the others: game/ai/rampant.js.
  rampant: {
    of: 'frais', char: 'frais', height: 1.72, hp: 0.8, walk: 0.8, run: 1.45, slow: 1.1, gaits: [1.5, 2.4], acc: 16, brake: 24, turn: 5, radius: 0.3, mass: 0.75, poise: 0, sight: 7, fov: 1.5, ears: 1.5, budget: 0.9,
    missing: 1280, wears: ['sole_l', 'sole_r'], plates: [0.86, 0.78, 0.7], edge: 1.2, tint: [0.96, 0.96, 0.94],
    blows: { ankle: { near: 0, far: 1.25, reach: 0.95, wind: 0.5, hit: 0.16, end: 0.5, step: 0.3, grips: true, bite: 0.15, dmg: 0, hands: 'R', tell: 0.26, clip: 'crawl' }, claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.3, dmg: 0, hands: 'R', tell: 0.24 } },
    voice: 'flayed',
  },
  // They come with the low tide and they go in a line, their backs bent, each with her pincers and her bag. What they pick up is teeth. They hear next to nothing and they look at the sand: whoever goes by behind them goes by.
  // One of them takes hold of somebody (`grips`), and the others are there: game/ai/ramasseuse.js.
  ramasseuse: {
    of: 'gueux', char: 'gueux', height: 1.7, hp: 1.15, walk: 0.8, run: 1.25, slow: 1.2, gaits: [1.5, 2.4], acc: 10, brake: 18, turn: 3.6, radius: 0.31, mass: 0.85, poise: 0, sight: 7, fov: 0.62, ears: 0.3, budget: 1.1,
    weapons: ['pince'],
    habits: { pince: { loops: 'short', quick: 'pinch', then: 0.5, end: 1.1, pinch: [0, 2, 2], hack: [0, 1.9, 1] } },
    blows: {
      pinch: { near: 0, far: 2, reach: 1.45, wind: 0.6, hit: 0.14, end: 0.85, step: 0.7, grips: true, bite: 0.2, dmg: 0.5, tell: 0.3 },
      hack: { near: 0, far: 2, reach: 1.4, wind: 0.54, hit: 0.14, end: 0.7, step: 0.7, bite: 0.36, dmg: 0.7, tell: 0.27 },
      hack2: { near: 0, far: 1.9, reach: 1.4, wind: 0.36, hit: 0.13, end: 0.66, step: 0.6, bite: 0.32, dmg: 0.7, tell: 0.21 },
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.35, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.4, dmg: 0, hands: 'both', tell: 0.26, leap: true },
    },
    voice: 'flayed',
  },
  // The end of a blade has gone into his forearm and does not come out any more. There is no hand left: he uses it as it is. Short, sooner back than all the others, and one can take it from him for good.
  moignon: {
    of: 'frais', char: 'frais', height: 1.72, hp: 1, walk: 0.8, run: 1.3, slow: 1.15, gaits: [1.5, 2.4], acc: 16, brake: 25, turn: 5.4, radius: 0.32, mass: 1, poise: 0, sight: 7.5, fov: 1.13, ears: 1, budget: 1.4,
    weapons: ['troncon'], wears: ['wrap'], grown: true,
    blows: {
      slit: { near: 0, far: 1.8, reach: 1.5, wind: 0.34, hit: 0.11, end: 0.44, step: 0.8, bite: 0.36, dmg: 0.6, tell: 0.2, clip: 'claw1' },
      slit2: { near: 0, far: 1.8, reach: 1.5, wind: 0.26, hit: 0.11, end: 0.52, step: 0.6, bite: 0.32, dmg: 0.6, tell: 0.18, clip: 'claw2' },
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.5, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0.6, hands: 'both', tell: 0.25, leap: true },
    },
    voice: 'flayed',
  },
  // He was somebody. The coat, the chain and the little sword have cost more than the village, and there is hardly a face above them. Three cuts, one after the other.
  courtisan: {
    of: 'gueux', char: 'gueux', height: 1.84, hp: 1.15, walk: 0.95, run: 4.2, gaits: [1.5, 2.5], acc: 15, brake: 24, turn: 7.5, radius: 0.32, mass: 1, poise: 0, sight: 8, fov: 1.13, ears: 1, budget: 1.8,
    weapons: ['doree'], wears: ['chain', 'hoop'], ravaged: 0.9,
    habits: { doree: { loops: 'short', quick: 'hack', then: 0.9, end: 1.05, hack: [0, 1.95, 1] } },
    blows: {
      hack: { near: 0, far: 2, reach: 1.35, wind: 0.42, hit: 0.13, end: 0.6, step: 0.75, bite: 0.32, dmg: 0.7, tell: 0.22 },
      hack2: { near: 0, far: 1.9, reach: 1.35, wind: 0.27, hit: 0.12, end: 0.6, step: 0.6, bite: 0.3, dmg: 0.7, tell: 0.18 },
      hack3: { near: 0, far: 2, reach: 1.35, wind: 0.3, hit: 0.13, end: 0.85, step: 0.75, bite: 0.34, dmg: 0.7, tell: 0.2, clip: 'hack' },
      claw1: { near: 0, far: 1.7, reach: 1.15, wind: 0.46, hit: 0.14, end: 0.62, step: 0.7, bite: 0.37, dmg: 0, hands: 'R', tell: 0.24 },
      lunge: { near: 1.7, far: 2.9, reach: 2.6, wind: 0.55, hit: 0.3, end: 0.95, step: 2.3, bite: 0.42, dmg: 0, hands: 'both', tell: 0.26, leap: true },
    },
    voice: 'flayed',
  },
  ancien: {
    char: 'ancien', height: 1.82, hp: 2.4, walk: 1.05, run: 1.4, slow: 1.15, acc: 6, brake: 10, turn: 3.8, radius: 0.34, mass: 0.9, poise: 1, sight: 9, fov: 1.3, ears: 1.25, budget: 3,
    weapons: ['epee_rouillee', 'hachette', 'lance'],
    // By weapon: the distance it keeps, how fast it steps back, where the iron is at the end of a blow, and for each blow [nearest, farthest, how often].
    habits: {
      epee_rouillee: { range: 2.4, back: 1.1, end: 1.35, slash: [0, 2.5, 3], thrust: [1.2, 3.1, 2], chop: [1, 2.4, 1] },
      hachette: { range: 2.05, back: 1, end: 1.5, chop: [1, 2.3, 3], slash: [0, 2.4, 2] },
      lance: { range: 3.0, back: 1.7, end: 2.1, thrust: [0, 3.4, 5], chop: [1.8, 3, 2] },
    },
    blows: {
      slash: { near: 0, far: 2.5, reach: 1.75, wind: 0.68, hit: 0.14, end: 0.8, step: 0.9, bite: 0.6, dmg: 1.2, tell: 0.32 },
      chop: { near: 0, far: 2.1, reach: 1.6, wind: 0.85, hit: 0.13, end: 0.95, step: 0.7, bite: 0.75, dmg: 1.6, tell: 0.34 },
      thrust: { near: 1.2, far: 3.3, reach: 2.3, wind: 0.6, hit: 0.12, end: 0.75, step: 1.3, bite: 0.55, dmg: 1.2, tell: 0.3 },
    },
    voice: 'bone',
  },
  // Black bones in what is left of an armour. He stood guard there and he still does, very straight, his sword above his head. He waits, he steps back, and it falls on whoever follows him: game/ai/garde.js.
  garde: {
    of: 'ancien', char: 'ancien', height: 1.86, hp: 2, walk: 1, run: 1.3, slow: 1.15, acc: 6, brake: 11, turn: 3.8, radius: 0.34, mass: 1.15, poise: 2, sight: 10, fov: 1.3, ears: 1.25, budget: 3.4,
    weapons: ['epee_rouillee'], wears: ['helm', 'plate', 'greave', 'bracer'], tint: [0.34, 0.35, 0.4],
    habits: { epee_rouillee: { range: 2.75, back: 1.32, end: 1.35, chop: [0, 2.6, 5], slash: [0, 2.3, 2], thrust: [1.7, 3.1, 1] } },
    blows: {
      slash: { near: 0, far: 2.5, reach: 1.75, wind: 0.66, hit: 0.14, end: 0.8, step: 0.9, bite: 0.6, dmg: 1.2, tell: 0.32 },
      chop: { near: 0, far: 2.6, reach: 1.65, wind: 0.52, hit: 0.13, end: 1.05, step: 1.05, bite: 0.72, dmg: 1.6, tell: 0.32, clip: 'chop_h' },
      thrust: { near: 1.2, far: 3.3, reach: 2.3, wind: 0.62, hit: 0.12, end: 0.75, step: 1.3, bite: 0.55, dmg: 1.2, tell: 0.3 },
    },
    voice: 'bone',
  },
  abomination: {
    char: 'abomination', big: true, height: 2.7, hp: 7.2, walk: 2.1, run: 5.2, gaits: [2.1, 4.2], acc: 5, brake: 7, turn: 3.2, radius: 0.75, mass: 5, poise: 3, sight: 11, fov: 1.0, ears: 1.6, budget: 8,
    blows: {
      slam: { near: 0, far: 3.0, reach: 2.4, wind: 0.8, hit: 0.14, end: 1.05, step: 0.8, bite: 0.9, blast: 1.55, dmg: 3, hands: 'R', tell: 0.34 },
      sweep: { near: 1.3, far: 3.2, reach: 2.7, wind: 0.62, hit: 0.22, end: 0.9, step: 0.9, bite: 0.72, dmg: 1.4, hands: 'R', tell: 0.3 },
      charge: { near: 4.2, far: 9, reach: 7, wind: 0.75, hit: 0.9, end: 1.2, step: 6.5, bite: 0.8, dmg: 3, hands: 'both', tell: 0.36, leap: true, through: true },
    },
    voice: 'abom',
  },
  // Those who had put their hands on something of the Void. Each of them is still wearing what he wore that day (SHAPES, anim/grow.js).
  // A man of the village, nearly three metres of him, and his shirt. What he had picked up is still in his fist. He does not go round what stands in his way: game/ai/geant.js.
  geant: {
    char: 'gueux', shape: 'geant', big: true, height: 2.75, hp: 4.4, walk: 2, run: 5.4, gaits: [2, 4.2], acc: 6, brake: 7.5, turn: 3.4, radius: 0.62, mass: 4.6, poise: 3, sight: 11, fov: 1.05, ears: 1.5, budget: 7, plows: true, holds: 'hoard',
    blows: {
      slam: { near: 0, far: 2.9, reach: 2.3, wind: 0.78, hit: 0.14, end: 1.05, step: 0.8, bite: 0.85, blast: 1.35, dmg: 3, hands: 'R', tell: 0.34 },
      sweep: { near: 1.2, far: 3.1, reach: 2.6, wind: 0.62, hit: 0.22, end: 0.95, step: 0.9, bite: 0.66, dmg: 1.4, hands: 'R', tell: 0.3 },
      charge: { near: 4, far: 10, reach: 7, wind: 0.7, hit: 0.9, end: 1.3, step: 7.2, bite: 0.8, dmg: 3, hands: 'both', tell: 0.36, leap: true, through: true },
    },
    voice: 'abom',
  },
  // There are several men in it. It is taller than the tents, and it goes through them: game/ai/colosse.js, game/siege.js.
  colosse: {
    char: 'gueux', shape: 'colosse', big: true, height: 3.9, hp: 9, walk: 0.85, run: 4.2, gaits: [2, 4.2], acc: 4, brake: 6, turn: 2.4, radius: 0.85, mass: 9, poise: 5, sight: 12, fov: 1.05, ears: 1.5, budget: 8, plows: true, stain: 0.35,
    blows: {
      slam: { near: 0, far: 3.7, reach: 3, wind: 1, hit: 0.16, end: 1.35, step: 0.9, bite: 0.8, blast: 1.7, dmg: 3, hands: 'R', tell: 0.42 },
      sweep: { near: 1.6, far: 4, reach: 3.4, wind: 0.85, hit: 0.26, end: 1.2, step: 0.9, bite: 0.62, dmg: 1.6, hands: 'R', tell: 0.38 },
      charge: { near: 5, far: 11, reach: 7, wind: 0.95, hit: 1, end: 1.6, step: 7, bite: 0.75, dmg: 3, hands: 'both', tell: 0.42, leap: true, through: true },
    },
    voice: 'abom',
  },
  // His fingers reach the ground. He makes no noise, he does not come while he is looked at, and he strikes from where nobody else could. Whoever stands against his chest is too close for him: game/ai/longues.js.
  longues: {
    char: 'gueux', shape: 'longues', hushed: true, height: 2.3, hp: 2, walk: 1.2, run: 5.4, gaits: [1.9, 3.1], acc: 16, brake: 22, turn: 5, radius: 0.36, mass: 1.6, poise: 1, sight: 10, fov: 1.3, ears: 1.2, budget: 4.5, stain: 0.05,
    blows: {
      rake: { near: 1.25, far: 3.1, reach: 2.4, wind: 0.62, hit: 0.15, end: 0.8, step: 0.7, bite: 0.5, dmg: 0.8, hands: 'R', tell: 0.3, clip: 'claw1' },
      rake2: { near: 1.1, far: 3.1, reach: 2.4, wind: 0.42, hit: 0.15, end: 0.95, step: 0.6, bite: 0.45, dmg: 0.8, hands: 'L', tell: 0.24, clip: 'claw2' },
      reach: { near: 3, far: 5, reach: 4.4, wind: 0.78, hit: 0.3, end: 1.15, step: 2.4, bite: 0.6, dmg: 0.8, hands: 'both', tell: 0.34, leap: true, clip: 'lunge' },
    },
    voice: null,
  },
  // Longer than any of them, and nothing on it but its skin. One meets it in the middle of a pack: game/pack.js. duels: what one of its blows does to a wolf.
  decharne: {
    char: 'gueux', shape: 'decharne', big: true, height: 3, hp: 7, walk: 1.5, run: 3.6, slow: 1, acc: 7, brake: 11, turn: 3.6, radius: 0.46, mass: 3.2, poise: 2, sight: 12, fov: 1.6, ears: 1.3, budget: 7, stain: 0.05, duels: 0.55,
    blows: {
      slam: { near: 0, far: 3.6, reach: 2.7, wind: 0.82, hit: 0.15, end: 1, step: 1, bite: 0.85, blast: 1.5, dmg: 2, hands: 'R', tell: 0.36 },
      sweep: { near: 0, far: 3.7, reach: 2.9, wind: 0.7, hit: 0.22, end: 0.95, step: 1, bite: 0.66, dmg: 1.4, hands: 'R', tell: 0.32 },
      reach: { near: 3.4, far: 6, reach: 5.2, wind: 0.9, hit: 0.34, end: 1.25, step: 3, bite: 0.72, blast: 1.2, dmg: 1.6, hands: 'both', tell: 0.36, leap: true, clip: 'lunge' },
    },
    voice: 'abom',
  },
  // Low, wide, slow, and then not slow at all. All that is left of him is hungry. When he misses, he lies there for a moment: game/ai/gueule.js.
  gueule: {
    char: 'gueux', shape: 'gueule', height: 1.75, hp: 2.4, walk: 0.95, run: 3.4, gaits: [1.5, 2.2], acc: 10, brake: 14, turn: 4.4, radius: 0.44, mass: 2.2, poise: 2, sight: 8, fov: 1.2, ears: 1.6, budget: 4, stain: 0.05, fall: 0.75, wears: ['maw', 'maw_low'],
    blows: {
      bite: { near: 0, far: 1.7, reach: 1.25, wind: 0.5, hit: 0.16, end: 0.8, step: 0.8, bite: 0.6, dmg: 1.4, hands: 'none', tell: 0.28, clip: 'lunge' },
      pounce: { near: 2.2, far: 4.8, reach: 4.2, wind: 0.72, hit: 0.32, end: 1.15, step: 4, bite: 0.78, dmg: 2, hands: 'none', tell: 0.34, leap: true, clip: 'lunge' },
    },
    voice: 'flayed',
  },
  // One arm of him weighs more than all the rest. He drags it, he can hardly lift it, and where it falls nothing gets up. Then it holds him there, or it takes him down with it: game/ai/masse.js.
  // topples: how often he goes down with it when it has met nobody, by blow. lies: seconds he stays there.
  masse: {
    of: 'frais', char: 'frais', shape: 'masse', height: 2.05, hp: 2.7, walk: 0.72, run: 1.2, slow: 1.1, gaits: [1.5, 2.4], acc: 5, brake: 9, turn: 1.9, radius: 0.42, mass: 2.4, poise: 2, sight: 8, fov: 1.13, ears: 1, budget: 3.6, stain: 0.04, lies: 1.5, topples: { hurl: 0.85, heave: 0.3 },
    blows: {
      heave: { near: 0, far: 2.1, reach: 1.7, wind: 1.5, hit: 0.15, end: 1.9, step: 0.5, bite: 0.74, blast: 1.15, dmg: 3, hands: 'R', tell: 0.4, wild: true },
      hurl: { near: 2, far: 4.2, reach: 3.4, wind: 1.05, hit: 0.24, end: 1.7, step: 2.4, bite: 0.7, blast: 1, dmg: 3, hands: 'R', tell: 0.38, wild: true, leap: true },
      trail: { near: 0, far: 2.3, reach: 1.9, wind: 0.95, hit: 0.28, end: 1.5, step: 0.4, bite: 0.5, dmg: 1.6, hands: 'R', tell: 0.34 },
      claw2: { near: 0, far: 1.5, reach: 1, wind: 0.7, hit: 0.14, end: 0.8, step: 0.5, bite: 0.18, dmg: 0, hands: 'L', tell: 0.3 },
    },
    voice: 'flayed',
  },
  // There were two of them: game/ai/soudes.js. says: what one hears of them. yields: after a blow that has met nobody, they cannot defend themselves.
  jumeaux: {
    of: 'frais', char: 'frais', shape: 'jumeaux', height: 2, hp: 3, walk: 0.7, run: 1.15, slow: 1.1, gaits: [1.5, 2.4], acc: 5, brake: 9, turn: 2, radius: 0.46, mass: 2.6, poise: 2, sight: 8, fov: 1.2, ears: 1, budget: 4, stain: 0.03, says: 'help', yields: true,
    blows: {
      abat: { near: 0, far: 2, reach: 1.6, wind: 1.1, hit: 0.15, end: 1.6, step: 0.75, bite: 0.6, dmg: 2.2, hands: 'R', tell: 0.36 },
      fauche: { near: 0, far: 2.1, reach: 1.7, wind: 0.85, hit: 0.24, end: 1.25, step: 0.8, bite: 0.44, dmg: 1.4, hands: 'R', tell: 0.34 },
      claw2: { near: 0, far: 1.5, reach: 1, wind: 0.7, hit: 0.14, end: 0.8, step: 0.5, bite: 0.18, dmg: 0, hands: 'L', tell: 0.3 },
    },
    voice: 'flayed',
  },
  // Nobody knows how many.
  multiple: {
    of: 'frais', char: 'frais', shape: 'multiple', height: 2.05, hp: 4.8, walk: 0.72, run: 1.3, slow: 1.1, gaits: [1.5, 2.4], acc: 5, brake: 9, turn: 1.9, radius: 0.48, mass: 2.6, poise: 2, sight: 8, fov: 1.2, ears: 1, budget: 4.2, stain: 0.05, says: 'mutter',
    blows: {
      elan: { near: 0, far: 4.6, reach: 1.9, wind: 1.0, hit: 0.16, end: 0.27, step: 1.5, bite: 0.5, dmg: 1.6, hands: 'R', tell: 0.36, wild: true },
      pleut_d: { near: 0, far: 2.4, reach: 1.9, wind: 0.44, hit: 0.14, end: 0.27, step: 1.1, bite: 0.36, dmg: 1.3, hands: 'R', tell: 0.3 },
      pleut_g: { near: 0, far: 2.2, reach: 1.6, wind: 0.38, hit: 0.14, end: 0.27, step: 1, bite: 0.26, dmg: 1, hands: 'L', tell: 0.3 },
      rafle: { near: 0, far: 2.2, reach: 1.6, wind: 0.46, hit: 0.2, end: 0.27, step: 1, bite: 0.28, dmg: 1, hands: 'L', tell: 0.3 },
      renverse: { near: 0, far: 3, reach: 2.6, wind: 0.95, hit: 0.3, end: 0.5, step: 0, back: true, bite: 0.6, blast: 1, dmg: 2.4, hands: 'R', tell: 0.3, wild: true },
      croule: { near: 0, far: 2.4, reach: 1.9, wind: 0.78, hit: 0.16, end: 0.5, step: 1, bite: 0.6, blast: 0.9, dmg: 2.4, hands: 'both', tell: 0.38, wild: true },
      claw2: { near: 0, far: 1.5, reach: 1, wind: 0.7, hit: 0.14, end: 0.8, step: 0.5, bite: 0.18, dmg: 0, hands: 'L', tell: 0.3 },
    },
    voice: 'flayed',
  },
  // He had a sword of gold and an armour, and he thought that he could use the Void. The sword is black, the armour does not come off any more, and he still fights as he was taught: game/ai/maudit.js.
  maudit: {
    char: 'noble', shape: 'maudit', big: true, height: 2.7, hp: 6, walk: 1.6, run: 4.8, gaits: [1.8, 3.4], acc: 7, brake: 11, turn: 5, radius: 0.5, mass: 3.4, poise: 3, sight: 12, fov: 1.3, ears: 1.2, budget: 8, weapons: ['or'], stain: 0.04, tint: [0.62, 0.55, 0.52], steel: [0.2, 0.18, 0.17],
    habits: { or: { range: 3.3, back: 1.2, end: 1.9, slash: [0, 3.5, 4], chop: [0.8, 3.5, 2], thrust: [3, 5.4, 2] } },
    blows: {
      slash: { near: 0, far: 3.5, reach: 2.5, wind: 0.64, hit: 0.15, end: 0.7, step: 1.2, bite: 0.62, dmg: 2, tell: 0.32, clip: 'slash1' },
      chop: { near: 0, far: 3.6, reach: 2.9, wind: 1.05, hit: 0.14, end: 1.2, step: 1.1, bite: 0.82, blast: 1.5, dmg: 4, tell: 0.42, clip: 'judgment', wild: true },
      thrust: { near: 3, far: 5.4, reach: 4.6, wind: 0.74, hit: 0.24, end: 0.95, step: 3.5, bite: 0.64, dmg: 2, tell: 0.34, leap: true, clip: 'lunge' },
    },
    voice: 'abom',
  },
  // The dead knight of the nave (game/ai/chevalier.js). open: from there a blow goes under what is left of his armour, in radians to his left of what he faces; keeps, gives: what the iron keeps of a blow, and what it is worth where there is none.
  chevalier: {
    char: 'gueux', shape: 'chevalier', big: true, height: 2.3, hp: 7, walk: 1.3, run: 2, gaits: [1.3, 2.4], acc: 5, brake: 9, turn: 2.6, radius: 0.46, mass: 3.4, poise: 3, sight: 30, fov: 3.2, ears: 1, budget: 8, weapons: ['bourreau'],
    wears: ['knight_skull', 'knight_helm', 'knight_cheek', 'knight_plate', 'pauldron', 'bracer', 'greave_r', 'greave_l'], plates: [0.02, 0.021, 0.025], edge: 3, open: [0.35, 2.5], keeps: 0.5, gives: 1.35,
    habits: { bourreau: { range: 3, back: 0.7, end: 1.9, slash: [0, 3.2, 3], chop: [0.8, 3.3, 3] } },
    blows: {
      slash: { near: 0, far: 3.3, reach: 2.4, wind: 0.86, hit: 0.16, end: 1.1, step: 1.1, bite: 0.7, dmg: 2, tell: 0.36, clip: 'slash1' },
      back: { near: 0, far: 3.1, reach: 2.4, wind: 0.52, hit: 0.16, end: 1.2, step: 1, bite: 0.7, dmg: 2, tell: 0.3, clip: 'slash2' },
      chop: { near: 0, far: 3.4, reach: 2.8, wind: 1.25, hit: 0.15, end: 1.7, step: 1.1, bite: 0.85, blast: 1.6, dmg: 4, tell: 0.46, clip: 'judgment', wild: true },
    },
    voice: 'bone',
  },
  // The last one: what keeps Malthaus (game/ai/gardienne.js). On all fours she is as high as two men, and her sword is longer than that. bare: this blow is her hand's, whatever the other one holds.
  gardienne: {
    char: 'gueux', shape: 'gardienne', big: true, prowls: true, height: 3.4, hp: 108, walk: 1.5, run: 3.4, acc: 5, brake: 8, turn: 2.3, radius: 0.8, mass: 9, poise: 3, sight: 30, fov: 3.2, budget: 14, weapons: ['veille'], wears: ['visage'], tint: [0.17, 0.17, 0.19], steel: [0.4, 0.39, 0.4],
    blows: {
      mow: { near: 0, far: 4.7, reach: 4.4, wind: 1, hit: 0.32, end: 1.15, step: 0.5, bite: 0.7, dmg: 4, tell: 0.4, clip: 'sweep' },
      back: { near: 0, far: 4.7, reach: 4.4, wind: 0.95, hit: 0.32, end: 1.15, step: 0.5, bite: 0.7, dmg: 4, tell: 0.36, clip: 'sweep' },
      fell: { near: 1.6, far: 5, reach: 4.4, wind: 1.25, hit: 0.24, end: 1.5, step: 0.4, bite: 0.9, blast: 1.5, dmg: 6, tell: 0.44, clip: 'slam', wild: true },
      run: { near: 3.4, far: 8.6, reach: 7, wind: 1.05, hit: 0.42, end: 1.35, step: 3.8, bite: 0.82, dmg: 4, tell: 0.42, leap: true, clip: 'slam' },
      palm: { near: 0, far: 2.7, reach: 1.9, push: 8, wind: 0.82, hit: 0.18, end: 1.05, step: 0.2, bite: 0.74, blast: 1.35, dmg: 4, hands: 'L', bare: true, tell: 0.36, clip: 'slam' },
      rake: { near: 0, far: 2.9, reach: 2.2, wind: 0.66, hit: 0.22, end: 0.9, step: 0.2, bite: 0.6, dmg: 3, hands: 'L', bare: true, tell: 0.32, clip: 'sweep' },
      crush: { near: 0, far: 4, reach: 2.6, wind: 1.5, hit: 0.3, end: 1.9, step: 0.9, bite: 0.97, blast: 2.7, dmg: 8, hands: 'both', bare: true, tell: 0.5, clip: 'slam', wild: true },
    },
    voice: 'abom',
  },
  precedent: {
    char: 'hero', height: 1.8, hp: 2.4, walk: 1.6, run: 3.4, acc: 18, brake: 24, turn: 8, radius: 0.32, mass: 1, poise: 0, sight: 10, fov: 1.4, budget: 4, voice: null,
    mute: true,          // nothing of him is heard but his steel, and while he is alone with you nothing else either
    // The void has looked back at him: there is more of him than there was. Only what is not the same.
    far: { height: 2.31, hp: 4.4, walk: 2.1, run: 5.2, acc: 13, brake: 18, turn: 6, radius: 0.4, mass: 2.2, poise: 1, budget: 8 },
  },
  // A living woman, who has a sword for whoever wants to stand against her: game/duel.js. She is quick, and it takes many good blows.
  dueliste: {
    char: 'hero', height: 1.74, hp: 10, walk: 1.5, run: 3.9, acc: 20, brake: 26, turn: 9, radius: 0.32, mass: 1, poise: 1, sight: 10, fov: 1.4, budget: 4, weapons: ['serment'], voice: null, mute: true, living: true,      // living: nothing shines in his eyes
  },
  // Those of the night who have kept everything, their face and their manners: game/ai/seigneur.js. Not many blows are needed, but they have to touch.
  seigneur: {
    char: 'hero', height: 1.84, hp: 2.3, walk: 1.5, run: 4, acc: 20, brake: 26, turn: 9, radius: 0.32, mass: 1, poise: 0, sight: 11, fov: 1.5, budget: 5, weapons: ['longue', 'estoc', 'flamberge', 'espadon', 'or'], voice: null, mute: true, living: true,
  },
  // Two men who are still men, and who fight over a chest: game/brawl.js. duels: what one of their blows does to the other one, who parries half of it and hardly bleeds any more.
  vivant: {
    char: 'hero', height: 1.79, hp: 2, walk: 1.35, run: 2.9, acc: 14, brake: 20, turn: 7, radius: 0.32, mass: 1, poise: 0, sight: 10, fov: 1.4, budget: 2, slow: 1.2, duels: 0.085, voice: null, mute: true, living: true,
  },
  // An old man who digs a grave: game/digger.js. He never strikes anybody. friend: nobody's blade goes for him, and nothing they do harms him.
  fossoyeur: {
    char: 'gueux', height: 1.72, hp: 12, walk: 1, run: 1, acc: 8, brake: 14, turn: 4, radius: 0.32, mass: 5, poise: 99, sight: 0, fov: 0, budget: 0, weapons: ['beche'], habits: {}, blows: {}, voice: null, mute: true, living: true, friend: true,
  },
  noble: {
    char: 'noble', height: 2.0, hp: 18, walk: 1.4, run: 4.4, gaits: [1.5, 2.8], acc: 6, brake: 10, turn: 6, radius: 0.38, mass: 2, poise: 3, sight: 30, fov: 3.2, budget: 12, weapons: ['or'],
    blows: {
      slash1: { near: 0, far: 3.2, reach: 2.1, wind: 0.6, hit: 0.14, end: 0.5, step: 1.2, bite: 0.62, dmg: 2, tell: 0.3 },
      slash2: { near: 0, far: 3.0, reach: 2.1, wind: 0.34, hit: 0.14, end: 0.7, step: 1.0, bite: 0.62, dmg: 2, tell: 0.24 },
      lunge: { near: 3.0, far: 4.9, reach: 4.2, wind: 0.7, hit: 0.24, end: 0.85, step: 3.3, bite: 0.62, dmg: 2, tell: 0.34, leap: true },
      judgment: { near: 0, far: 3.4, reach: 2.6, wind: 1.05, hit: 0.14, end: 1.15, step: 1.0, bite: 0.8, blast: 1.8, dmg: 4, tell: 0.42 },
    },
    voice: null,
  },
  // Two of them, on the way up to the castle of the scholars. They have been looking for it for a long time, and their own veil hides it from them: game/ai/voile.js.
  voile: {
    char: 'noble', height: 2.0, hp: 2.6, cost: 2, walk: 1.4, run: 4, gaits: [1.5, 2.8], acc: 6, brake: 10, turn: 5.5, radius: 0.38, mass: 2, poise: 3, sight: 8.5, fov: 1.5, ears: 1.2, budget: 6, weapons: ['or'],
    blows: {
      slash1: { near: 0, far: 3.2, reach: 2.1, wind: 0.72, hit: 0.14, end: 0.75, step: 1.2, bite: 0.62, dmg: 1.5, tell: 0.32 },
      slash2: { near: 0, far: 3.0, reach: 2.1, wind: 0.46, hit: 0.14, end: 0.95, step: 1.0, bite: 0.62, dmg: 1.5, tell: 0.28 },
      lunge: { near: 3.0, far: 4.9, reach: 4.2, wind: 0.8, hit: 0.24, end: 1.1, step: 3.3, bite: 0.62, dmg: 1.5, tell: 0.36, leap: true },
    },
    voice: null,
  },
  // He sits beside the road until somebody takes what he has on his knees. Then he walks: game/ai/suiveur.js. trails: he does not belong to the places he goes through, and they are empty without him.
  suiveur: {
    of: 'gueux', char: 'gueux', height: 1.82, hp: 2, walk: 0.95, run: 0.95, acc: 5, brake: 12, turn: 2.6, radius: 0.32, mass: 1.6, poise: 0, sight: 30, fov: 3.2, budget: 1.5, trails: true,
    blows: { hand: { near: 0, far: 1.5, reach: 1.15, wind: 0.9, hit: 0.16, end: 1.1, step: 0.55, bite: 0.8, dmg: 0, hands: 'R', tell: 0.4, clip: 'claw1' } },
    voice: null,
  },
  // Animals. They have nothing to do with the rest and nobody has sent them. beast: actors/animal.js. teeth: no steel is stopped by that. hide: how far round from the front (radians), and what part of a cut the skin there keeps.
  // An old wolf: he throws himself at somebody once, and goes: game/ai/loup.js.
  loup: {
    beast: true, char: 'wolf', height: 0.95, hp: 0.95, walk: 1.05, run: 6, acc: 16, brake: 18, turn: 5.5, radius: 0.3, mass: 0.7, poise: 0, sight: 9.5, fov: 1.5, ears: 1.4, budget: 1.5, duels: 0.68,
    blows: { pounce: { near: 1, far: 4, reach: 3, wind: 0.68, hit: 0.44, end: 0.8, step: 3.1, bite: 0.42, dmg: 1.05, hands: 'R', tell: 0.42, leap: true, teeth: true } },
    voice: 'wolf',
  },
  // The dogs of the village. Nobody has fed them for a long time, and they have waited beside so many people that they know how it ends: game/ai/chien.js.
  chien: {
    beast: true, char: 'dog', height: 0.82, hp: 0.5, walk: 1.1, run: 5.2, acc: 17, brake: 20, turn: 6.5, radius: 0.25, mass: 0.5, poise: 0, sight: 9, fov: 1.6, ears: 1.5, budget: 0.7, wears: ['collar'],
    blows: { nip: { near: 0, far: 1.7, reach: 1.25, wind: 0.46, hit: 0.16, end: 0.5, step: 0.75, bite: 0.17, dmg: 0, hands: 'R', tell: 0.26, teeth: true } },
    voice: 'dog',
  },
  // A boar: whatever stands in front of him when he starts: game/ai/sanglier.js.
  sanglier: {
    beast: true, char: 'boar', height: 0.98, hp: 1.2, walk: 0.7, run: 2.6, acc: 10, brake: 12, turn: 3.2, radius: 0.42, mass: 2.4, poise: 2, sight: 6.5, fov: 1, ears: 1.5, budget: 2.4, hide: [0.9, 0.25],
    blows: {
      charge: { near: 2.2, far: 10, reach: 8, wind: 0.62, hit: 1.45, end: 1.15, step: 8.4, bite: 0.46, dmg: 1.7, hands: 'R', tell: 0.5, push: 20, leap: true, through: true, teeth: true },
      gore: { near: 0, far: 1.7, reach: 1.3, wind: 0.44, hit: 0.16, end: 0.7, step: 0.5, bite: 0.34, dmg: 1.2, hands: 'R', tell: 0.26, push: 13, teeth: true },
    },
    voice: 'boar',
  },
};

// What is left to those who have lost something: the other hand, the ground, the weight of the body.
export const LEFT = {
  claw: { near: 0, far: 1.7, reach: 1.05, wind: 0.52, hit: 0.14, end: 0.62, step: 0.6, bite: 0.26, dmg: 0, hands: 'R', tell: 0.26, clip: 'claw1' },
  ankle: { near: 0, far: 1.25, reach: 0.95, wind: 0.55, hit: 0.16, end: 0.7, step: 0.25, bite: 0.24, dmg: 0, hands: 'R', tell: 0.28, clip: 'crawl' },
  ram: { near: 0, far: 2.6, reach: 2.2, wind: 0.5, hit: 0.28, end: 0.95, step: 1.9, bite: 0.24, dmg: 0, hands: 'none', tell: 0.28, clip: 'lunge', leap: true },
};
