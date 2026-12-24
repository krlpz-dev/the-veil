// The corrupted jewels. Each of them exists once, lies in a casket (src/world/caches.js, src/game/casket.js), and is only in the world once it has appeared in the grimoire of whoever plays.
//   deed    what he has to have done for that, in any of his lives (feats.js). none: it can be found from the start
//   art     the painting that comes out of the dark when the casket opens (src/data/scenes.json)
// What they do is in relics.js, their words are RELICS in the texts. Each deed has something of what its jewel does.
export const JEWELS = {
  oeil: { art: 'eyering' },                                                       // this one lies on a stone, in nobody's casket (meets.js)
  bandeau: { deed: 'looks_4', art: 'bandeau' },                                   // four black pages in one life
  pendant: { deed: 'parry_life_20', art: 'pendant' },                             // twenty parries in one life
  epingle: { deed: 'wounds_100', art: 'epingle' },                                // a hundred wounds
  perles: { deed: 'deaths_50', art: 'perles' },                                   // fifty deaths
  medaillon: { deed: 'brink_25', art: 'medaillon' },                              // killed with hardly any life left
  pendentif: { deed: 'magic_25', art: 'pendentif' },                              // killed by a spell
  camee: { deed: 'dame_eau', art: 'camee' },                                      // she, beside the black water
  sceau: { deed: 'noble_1', art: 'sceau' },                                       // the veiled noble
  bracelet: { deed: 'clean_row_5', art: 'bracelet' },                             // five places without a scratch
  fibule: { deed: 'unseen_25', art: 'fibule' },                                   // killed without being seen
  chapelet: { deed: 'life_60', art: 'chapelet' },                                 // sixty in one life
};
// Those that wait in a casket.
export const CASKED = Object.keys(JEWELS).filter((id) => JEWELS[id].deed);
