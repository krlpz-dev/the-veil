import SCENES from './scenes.json' with { type: 'json' };

// Paintings that fill the picture for a few seconds. Nothing to read, nothing to answer. When: src/game/views.js. How it is painted: src/ui/vision.js, scenes.json.
// Each of them belongs to what he has in front of him: the country he comes into, the scene of the place, the beast he meets, what has just happened. Nothing comes by chance, and nobody in them could be taken for him.
//   when    land: he comes into another country   scene: he comes near what the place is about   meets: the first of its kind in this life, before they have seen him   hunt: it has sent somebody   learnt: a black page has answered   rift: the ground has opened   after: it is over, and they were many
//   art     the paintings, one after the other: scene_<name>
//   scenes  <country>_<scene>, see src/world/scenes.*.js   lands   the countries it can be shown in, all of them by default   from: the country he comes from   who: which enemies
//   boss    whose name is written over it (BOSSES, texts)
//   pace    glance: a second and a half, while something is about to happen.  look: a landscape.  dream: she has all the time there is
export const VIEWS = {
  // Countries
  lisiere: { when: 'land', lands: ['foret'], from: ['village', 'ruines', 'falaises', 'cavernes'], art: ['lisiere'] },
  rue: { when: 'land', lands: ['village'], art: ['rue'] },
  voutes: { when: 'land', lands: ['ruines'], art: ['voutes'] },
  chateau: { when: 'land', lands: ['cour'], art: ['chateau'] },
  marches: { when: 'land', lands: ['cour'], art: ['marches'] },
  maree: { when: 'land', lands: ['greve'], art: ['maree'] },                                              // the sand as far as one can see, and what was at anchor
  // What the place is about
  arche: { when: 'scene', scenes: ['ruines_colonnade'], art: ['arche'] },                                 // the nave without a roof
  gisants: { when: 'scene', scenes: ['ruines_crypte', 'crypte_gisants'], art: ['gisants'] },              // tombs in rows
  mains: { when: 'scene', scenes: ['ruines_fosse'], art: ['mains'] },                                     // where they threw them
  puits: { when: 'scene', scenes: ['foret_puits', 'ruines_puits'], art: ['puits'] },                      // what one sees from down there
  incendie: { when: 'scene', scenes: ['village_brasier', 'village_toit'], art: ['incendie'] },            // the night it burnt
  cordes: { when: 'scene', scenes: ['foret_linge'], art: ['cordes'] },                                    // the washing nobody has taken in
  etang: { when: 'scene', scenes: ['foret_bord', 'foret_gue'], art: ['etang'] },                          // low water, and who is in it
  boue: { when: 'scene', scenes: ['foret_tombes', 'village_jardin'], art: ['boue'] },                     // graves that somebody has begun
  procession: { when: 'scene', scenes: ['foret_dedans', 'ruines_souliers'], art: ['procession'] },        // they all went the same way
  assise: { when: 'scene', scenes: ['ruines_metier', 'cour_metier'], art: ['assise'] },                   // she who wove there
  lacnoir: { when: 'scene', scenes: ['cavernes_lac'], art: ['lacnoir'] },                                 // somebody has a light on the other shore
  erudit: { when: 'scene', scenes: ['falaises_chapelle'], art: ['erudit'] },                              // one of those the sea has kept
  // Those one meets
  loup_loin: { when: 'meets', who: ['loup'], lands: ['falaises', 'foret'], art: ['loup_loin'], pace: 'glance' },
  loup_oeil: { when: 'meets', who: ['loup'], art: ['loup_oeil'], pace: 'glance' },
  sanglier: { when: 'meets', who: ['sanglier'], art: ['sanglier'], pace: 'glance' },
  garde: { when: 'meets', who: ['garde'], art: ['garde'], pace: 'glance' },
  bete: { when: 'meets', who: ['abomination', 'geant'], art: ['bete'], pace: 'glance' },
  doigts: { when: 'meets', who: ['longues'], lands: ['village', 'ruines', 'cour'], art: ['doigts'], pace: 'glance' },
  maudit: { when: 'meets', who: ['maudit'], lands: ['ruines', 'cour'], art: ['maudit'], pace: 'glance' },
  noble: { when: 'meets', who: ['noble'], art: ['noble_seuil'], boss: 'noble' },
  // What happens
  oeil: { when: 'hunt', art: ['oeil'], pace: 'glance' },
  crete: { when: 'hunt', lands: ['foret', 'falaises'], art: ['crete'], pace: 'glance' },
  corbeaux: { when: 'hunt', lands: ['foret', 'village', 'falaises'], art: ['corbeaux'], pace: 'glance' },    // they fly up from where it comes
  fumee: { when: 'learnt', art: ['fumee'] },
  fente: { when: 'rift', art: ['fente'], pace: 'glance' },
  champ: { when: 'after', lands: ['foret', 'falaises'], art: ['champ'] },
};

// What announces a place that is an event by itself (PLACES, src/data/seldom.js): the painting comes when he gets near what it is about (REACHES), before anything has begun, every time that place is. The bell has its own when he is asked (src/game/bell.js), the lake too.
export const HERALDS = { procession: 'coffre', cercle: 'transe', couronne: 'couronne', regard: 'pupille', neige: 'troncs', cierge: 'cierge', cage: 'cage', epee: 'genou', vivants: 'lames', bras: 'acier', loups: 'loups', arbre: 'arbre', derriere: 'crane', creuser: 'creuser', dormeurs: 'dormeurs', pont: 'pont', corde: 'corde' };

// Those that show somebody who has a name.
export const CALLS = { epee: 'dueliste' };

// How near he has to be, in metres. near: to what the place is about (what it moves, or else its landmark). foes: to the first of those who are there, where they are what one sees first; it comes before they can know him.
export const REACH = { near: 7.5 };
export const REACHES = {
  procession: { foes: 9, near: 9 }, cercle: { foes: 7.5 }, couronne: { near: 9 }, regard: { near: 9.5 }, neige: { near: 6 }, cierge: { near: 5 }, cage: { near: 7 }, epee: { foes: 4.8, near: 4.4 }, vivants: { foes: 7, near: 7 }, bras: { near: 6.5 }, loups: { near: 7.5 },
  arbre: { near: 7 }, derriere: { near: 6 }, creuser: { near: 7.8 }, dormeurs: { foes: 2.2, near: 5 }, pont: { near: 6 }, corde: { near: 6 },
};

// Painted, and no longer shown by itself: they wait for a scene of their own. Those of the White Lady belong to her lake, the belfry to its bell (src/game/bell.js).
// Those that come one step further: how deep one has to go for it (node.deep).
export const BEHIND = { dormeurs: 1 };
export const RESTS = ['clocher', 'seul', 'fuite', 'cercle', 'duel', 'braises', 'dame_pre', 'dame_lueur', 'dame_geante', 'dame_seuil', 'dame_crete', 'dame_escalier'];

// Only those that have been painted.
export const painted = (id, scenes = SCENES) => VIEWS[id].art.every((a) => Object.hasOwn(scenes, a));
