// Small things. Their words are in texts.en.json (ITEMS, TRINKETS), their picture in public/assets/ui (plate_<id>.webp and things.webp).

// What is used up. He needs both hands and some time for it: nothing protects him while he does.
//   light   what it gives back, over `last` seconds once it is done       breath   what it gives back at once
//   time    seconds before it does anything: a blow in between, and it is not used        how   the gesture
//   leaves  what is left in his hand once it is used up
//   eases   his breath comes back faster for so many seconds        clears   how much of his mind it gives back
//   closes  it closes one of his wounds as well (src/game/wounds.js)
export const ITEMS = {
  bandage: { weight: 0, light: 0.38, last: 2.4, breath: 0, time: 2.1, how: 'bind', worth: 1, closes: true },
  herbs: { weight: 0, light: 0.2, last: 5, breath: 0.4, time: 1.1, how: 'eat', worth: 1, closes: true },
  flask: { weight: 1, light: 0.6, last: 1.2, breath: 1, time: 1.55, how: 'drink', worth: 2, leaves: 'vial' },
  cordial: { weight: 1, light: 0.18, last: 3, breath: 1, time: 1.55, how: 'drink', worth: 2, leaves: 'vial', eases: 50 },
  decoction: { weight: 1, light: 0.18, last: 3, breath: 0.3, time: 1.55, how: 'drink', worth: 2, leaves: 'vial', clears: 0.4 },
  salve: { weight: 0, light: 0.8, last: 14, breath: 0, time: 1.9, how: 'bind', worth: 2, closes: true },
};

// What serves no purpose, and was in somebody's pocket all the same. Some of those one meets know one of them, and give something for it (`knows`, meets.js).
//   quest   nobody has it in his pocket: it is asked for, or carried to somebody (src/data/quests.js)
//   lands   it is only found there       of   only one of them has it on him (src/data/enemies.js)       worth   what it costs, for the few that are worth something (src/data/prices.js)
export const TRINKETS = {
  horse: {}, spectacles: {}, letter: {}, whistle: {}, tally: {}, glove: {}, doll: {}, de: {}, cle: {}, dent_or: { worth: 21 },
  morceau_corde: { lands: ['ruines', 'falaises'] }, mortier_sec: { lands: ['crypte', 'ruines'] }, brique_mot: { lands: ['crypte', 'village'] }, sel: { lands: ['village', 'greve'] }, plume_blanche: { lands: ['falaises'] }, fleur_sechee: { lands: ['crypte'] }, osselet: { lands: ['crypte', 'cavernes'] }, coquillage: { lands: ['greve'] },
  bouton_corne: {}, liste: { lands: ['village'] }, bocal: { lands: ['village', 'cavernes'] }, portrait: { lands: ['village', 'cour'] }, fer_cheval: { lands: ['village', 'cour'] }, carnet_bal: { lands: ['cour'] }, eventail: { lands: ['cour'] }, invitation: { lands: ['cour'] },
  lettre_ouverte: { lands: ['ruines'] }, eclat_pierre: { lands: ['ruines'] }, jeton_peage: { lands: ['falaises', 'ruines'] }, carte: { lands: ['foret', 'falaises'] },
  ficelle: { of: 'creuseur' }, semelles: { of: 'rampant' }, sac_dents: { of: 'ramasseuse' },
  outre: { lands: ['camp'] },
  ordre: { quest: true }, trousse: { quest: true }, voile_dame: { quest: true }, cle_pavillon: { quest: true }, hanap: { quest: true, worth: 240 },      // quest: they lie in one place only (src/game/quests.js)
  cle_pendu: { quest: true }, cle_maison: { quest: true }, cle_marcheur: { quest: true }, lettre_convoi: { quest: true }, pommeau_brise: { quest: true }, garde_brisee: { quest: true }, lame_haute: { quest: true }, lame_basse: { quest: true }, registre: { quest: true }, cle_cellule: { quest: true },
};

// What makes a fire. Each of them is worth nothing alone. The day he has all three of them they become one thing (src/game/things.js), and he can put it on the ground and light it (src/game/fires.js).
export const PIECES = { log: { weight: 2 }, kindling: { weight: 0 }, flint: { weight: 0 } };
// What is empty and can be filled again. One is enough: he does not carry two of them.
export const VESSELS = { vial: { weight: 0 } };
// What he can brew when he has all of it. Nothing is taken from him before he has said so: herbs also close wounds, and a potion does not (src/game/brew.js).
export const BREWS = { flask: { of: ['herbs', 'herbs', 'herbs', 'vial'] } };
// What the old monk of the abbey teaches (src/game/herbalist.js): one of them in a life, and it takes one herb less.
export const RECIPES = { wounds: 'flask', breath: 'cordial', mind: 'decoction' };
export const TAUGHT = ['herbs', 'herbs', 'vial'];
// What he can burn where he stands. of: what it is made of.
export const LAID = { campfire: { weight: 2, of: ['log', 'kindling', 'flint'] } };
