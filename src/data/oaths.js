// What he can swear before he leaves, once he has laid the dead knight down (src/ui/sleepers.js). One of them or several. Nothing is given for it but a seal in the grimoire, when he has kept his word as far as the end.
// He cannot break one: what he has sworn not to do, he does not do (src/game/oaths.js).
//   counts   it weighs as much as so many of them on the gauge of the White Lady (graces.js)
//   art   his seal, public/assets/ui/book/<art>.webp (tools/ui_seals.py)       alone   only for whoever is on the road by himself: it changes the night, and the night is the same for all of them
export const OPENS = 'chevalier_1';
export const OATHS = {
  page: { art: 'oath_page' },
  armure: { art: 'oath_armure' },
  arme: { art: 'oath_arme' },
  remede: { art: 'oath_remede' },
  nuit: { art: 'oath_nuit', alone: true, counts: 2 },
};
export const ALL = Object.keys(OATHS);
// Which of them he can choose from: none as long as the knight stands.
export const offered = (profile, together = false) => (profile?.has(OPENS) ? ALL.filter((id) => !(together && OATHS[id].alone)) : []);
