import SCENES from './scenes.json' with { type: 'json' };

// What the night shows him now and then: one painting, whole, for a few seconds. Nothing to read, nothing to answer. When: src/game/views.js. How it is painted: src/ui/vision.js, scenes.json.
//   when    land: he comes into another country   walk: he walks, and nothing happens   meets: the first of its kind in this life   crowd: too many of them   hunt: it has sent somebody   learnt: a black page has answered
//           rift: the ground has opened   blade: a weapon is his   spared: it is over, and there is hardly any light left in him   after: it is over, and they were many   fire: he comes to a fire   lady: the White Lady has just been there
//   art     the paintings, one after the other: scene_<name>
//   lands   the countries it can be shown in, all of them by default   from: the country he comes from   who: which enemies   many: so many of them at once   after: never before this place of the run
//   pace    glance: a second and a half, while something is about to happen.  look: a landscape.  dream: she has all the time there is
export const VIEWS = {
  // Countries
  troncs: { when: 'land', lands: ['foret'], art: ['troncs'] },
  lisiere: { when: 'land', lands: ['foret'], from: ['village', 'ruines'], art: ['lisiere'] },
  rue: { when: 'land', lands: ['village'], art: ['rue'] },
  incendie: { when: 'land', lands: ['village'], art: ['incendie'] },
  clocher: { when: 'land', lands: ['village'], art: ['clocher'] },
  arche: { when: 'land', lands: ['ruines'], art: ['arche'] },
  voutes: { when: 'land', lands: ['ruines'], art: ['voutes'] },
  marches: { when: 'land', lands: ['cour'], art: ['marches'] },
  chateau: { when: 'walk', after: 7, art: ['chateau'] },
  // On the way
  seul: { when: 'walk', art: ['seul'] },
  corbeaux: { when: 'walk', lands: ['foret', 'village'], art: ['corbeaux'] },
  cordes: { when: 'walk', lands: ['foret'], after: 3, art: ['cordes'] },
  puits: { when: 'walk', lands: ['village'], art: ['puits'] },
  gisants: { when: 'walk', lands: ['ruines', 'cour'], art: ['gisants'] },
  procession: { when: 'walk', after: 4, art: ['procession'] },
  etang: { when: 'walk', lands: ['foret', 'ruines'], art: ['etang'] },
  boue: { when: 'walk', lands: ['foret', 'village'], after: 3, art: ['boue'] },
  escalier: { when: 'walk', after: 5, art: ['dame_escalier'], pace: 'dream' },
  lune: { when: 'walk', after: 3, art: ['dame_lune'], pace: 'dream' },
  // Those one meets
  loup_loin: { when: 'meets', who: ['loup'], art: ['loup_loin'], pace: 'glance' },
  loup_oeil: { when: 'meets', who: ['loup'], art: ['loup_oeil'], pace: 'glance' },
  bond: { when: 'meets', who: ['loup'], art: ['bond'], pace: 'glance' },
  sanglier: { when: 'meets', who: ['sanglier'], art: ['sanglier'], pace: 'glance' },
  pupille: { when: 'meets', who: ['frais', 'frais_f', 'gueux'], many: 2, art: ['pupille'], pace: 'glance' },
  dos: { when: 'meets', who: ['frais', 'frais_f'], art: ['dos'], pace: 'glance' },
  faux: { when: 'meets', who: ['gueux'], art: ['faux'], pace: 'glance' },
  assise: { when: 'walk', lands: ['village', 'ruines'], art: ['assise'] },
  crane: { when: 'meets', who: ['ancien'], art: ['crane'], pace: 'glance' },
  garde: { when: 'meets', who: ['garde'], art: ['garde'], pace: 'glance' },
  courtisan: { when: 'meets', who: ['courtisan'], art: ['courtisan'], pace: 'glance' },
  bete: { when: 'meets', who: ['abomination', 'geant'], art: ['bete'], pace: 'glance' },
  doigts: { when: 'meets', who: ['longues'], art: ['doigts'], pace: 'glance' },
  gueule: { when: 'meets', who: ['gueule'], art: ['gueule'], pace: 'glance' },
  maudit: { when: 'meets', who: ['maudit'], art: ['maudit'], pace: 'glance' },
  noble: { when: 'meets', who: ['noble'], art: ['noble_seuil'] },
  // What happens to him
  oeil: { when: 'hunt', art: ['oeil'], pace: 'glance' },
  crete: { when: 'hunt', art: ['crete'], pace: 'glance' },
  fuite: { when: 'hunt', art: ['fuite'], pace: 'glance' },
  mains: { when: 'crowd', art: ['mains'], pace: 'glance' },
  cercle: { when: 'crowd', art: ['cercle'], pace: 'glance' },
  fumee: { when: 'learnt', art: ['fumee'] },
  erudit: { when: 'learnt', art: ['erudit'] },
  fente: { when: 'rift', art: ['fente'], pace: 'glance' },
  acier: { when: 'blade', art: ['acier'], pace: 'glance' },
  lames: { when: 'blade', art: ['lames'], pace: 'glance' },
  genou: { when: 'spared', art: ['genou'] },
  champ: { when: 'after', art: ['champ'] },
  duel: { when: 'after', art: ['duel'] },
  braises: { when: 'fire', art: ['braises'] },
  // Her
  dame_pre: { when: 'lady', lands: ['foret', 'village'], art: ['dame_pre', 'dame_lueur'], pace: 'dream' },
  dame_foret: { when: 'lady', lands: ['foret'], art: ['dame_foret', 'dame_geante'], pace: 'dream' },
  dame_nef: { when: 'lady', lands: ['ruines', 'cour'], art: ['dame_seuil', 'dame_nef'], pace: 'dream' },
  dame_crete: { when: 'lady', lands: ['village', 'ruines', 'cour'], art: ['dame_crete', 'dame_cascade'], pace: 'dream' },
  dame_eau: { when: 'lady', art: ['dame_visage', 'dame_eau'], pace: 'dream' },
  dame_lac: { when: 'lady', art: ['dame_lac', 'dame_reflet'], pace: 'dream' },
  dame_main: { when: 'spared', art: ['dame_main'], pace: 'dream' },
  dame_racines: { when: 'fire', after: 5, art: ['dame_racines'], pace: 'dream' },
};

// Only those that have been painted.
export const painted = (id, scenes = SCENES) => VIEWS[id].art.every((a) => Object.hasOwn(scenes, a));
