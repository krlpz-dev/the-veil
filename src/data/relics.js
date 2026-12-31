import { MORE_RELICS } from './armoury.js';

// Objects you can carry. The words are in texts.en.js, the effects are applied by src/game/relics.js.
// on: the part of the body it is worn on. weight: what it costs to have it with you, worn or not.
// gives: numbers of his that it multiplies, or adds to (src/game/growth.js). guard: what it keeps away from the flesh, as a garment does (wear.js). iron: what one sees of it on him (gear.json).
// void: how much of the Void there is in it (taint.js). alone: it is only found where it lies (meets.js), never on somebody or in a chest. corrupt: one of the corrupted jewels. worth: what it costs, when it is not what a jewel costs.
export const RELICS = {
  os_noir: { on: 'throat', weight: 1, void: 1 },
  bague: { on: 'hand', weight: 0, void: 1 },
  casque: { on: 'brow', weight: 2, iron: ['helm'] },
  page: { on: 'belt', weight: 0, light: -0.12, void: 1 },
  fiole: { on: 'belt', weight: 1 },
  dent: { on: 'throat', weight: 0 },
  main: { on: 'belt', weight: 1 },
  cendre: { on: 'brow', weight: 1 },
  clou: { on: 'belt', weight: 1 },
  cloche: { on: 'throat', weight: 1 },
  alliance: { on: 'hand', weight: 0 },
  meche: { on: 'brow', weight: 0 },
  corde: { on: 'hand', weight: 1 },
  aiguille: { on: 'hand', weight: 0 },
  chapel: { on: 'brow', weight: 2, guard: { head: 0.3 }, lasts: 48, iron: ['kettle'] },
  diademe: { on: 'brow', weight: 0, gives: { mind: 0.7 }, iron: ['hoop'] },
  noces: { on: 'hand', weight: 0, gives: { bite: 0.88, back: 1.35, heal: 1.35 }, alone: true, worth: 90 },     // what he was going to put in the ground with her (src/game/digger.js)
  cercle_or: { on: 'brow', weight: 1, gives: { bite: 0.82 }, iron: ['hoop'], alone: true, worth: 90 },     // what a whole court would have died for (src/game/crown.js)
  lunettes: { on: 'brow', weight: 0, gives: { far: 1.1 }, alone: true, worth: 60 },                        // what a dying man leaves (src/game/copyist.js)
  croc: { on: 'throat', weight: 0, gives: { dmg: 1.08 } },
  medaille: { on: 'throat', weight: 0, gives: { bite: 0.9 } },
  collier: { on: 'throat', weight: 0, gives: { heal: 1.25 } },
  torque: { on: 'throat', weight: 1, gives: { force: 1.15 } },
  chevaliere: { on: 'hand', weight: 0, gives: { price: 0.8 } },
  cuivre: { on: 'hand', weight: 0, gives: { back: 1.15 } },
  argent: { on: 'hand', weight: 0, gives: { coins: 1.5 } },
  brassard: { on: 'hand', weight: 1, guard: { arms: 0.2 }, lasts: 24, gives: { window: 1.2 }, iron: ['bracer'] },
  bassinet: { on: 'brow', weight: 2, guard: { head: 0.42 }, lasts: 56, iron: ['basinet'] },
  boucle: { on: 'belt', weight: 1, guard: { torso: 0.1 }, lasts: 48 },
  ceinture: { on: 'belt', weight: 0, gives: { room: 2 } },
  heaume: { on: 'brow', weight: 1, guard: { head: 0.55 }, iron: ['helm_black'], void: 1.4 },
  larme: { on: 'throat', weight: 0, gives: { power: 1.4, wait: 0.8 }, void: 1 },
  jonc: { on: 'hand', weight: 1, gives: { dmg: 1.25 }, void: 1 },
  oeil: { on: 'hand', weight: 0, void: 1.5, alone: true },
  // The corrupted jewels (jewels.js): each of them in its casket, once it is in the book.
  bandeau: { on: 'brow', weight: 0, void: 1.5, alone: true, corrupt: true },
  pendant: { on: 'brow', weight: 0, gives: { window: 1.6, answer: 1.6 }, void: 1.5, alone: true, corrupt: true },
  epingle: { on: 'brow', weight: 0, void: 1.5, alone: true, corrupt: true },
  perles: { on: 'throat', weight: 0, void: 1.5, alone: true, corrupt: true },
  medaillon: { on: 'throat', weight: 0, void: 1.5, alone: true, corrupt: true },
  pendentif: { on: 'throat', weight: 0, void: 1.5, alone: true, corrupt: true },
  camee: { on: 'throat', weight: 0, void: 1.5, alone: true, corrupt: true },
  sceau: { on: 'hand', weight: 0, void: 1.5, alone: true, corrupt: true },
  bracelet: { on: 'hand', weight: 0, gives: { lungs: 0.5, back: 1.4 }, void: 1.5, alone: true, corrupt: true },
  fibule: { on: 'belt', weight: 0, gives: { seen: 0.5, sly: 2 }, void: 1.5, alone: true, corrupt: true },
  chapelet: { on: 'belt', weight: 0, void: 1.5, alone: true, corrupt: true },
  coupe: { on: 'belt', weight: 1, gives: { light: 2 }, void: 1 },
  ...MORE_RELICS,
};
