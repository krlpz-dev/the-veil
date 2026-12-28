import { CARDS } from './cards.js';

// What stays of a survivor when he dies. Everything he carries is lost, but whoever gets up after him under the same name bears his marks: a chart of the body, one for each of them, on which one goes from one mark to the next.
//
// ---- how somebody has his chart: one entry in CHARTS, and nothing else. No entry: he is not in the menu.
//   arms     six lines that leave the middle, clockwise from the top. Five marks each, the nearest first: the 1st and the 2nd are plain, the 3rd changes the way he fights, the 4th is plain, the 5th is what one goes there for
//   bridges  six marks, each halfway between two lines: the first one between the 1st line and the 2nd, the last one between the 6th and the 1st. What it does belongs to both of them: HALFWAY has one for each pair
//   gates    [right, left]: two marks between two lines, the dearest. They are his alone
//   bends    how each line curves, -1..1, so that no two charts look alike
//   own      the marks nobody else has: { id: mark }
//   In arms, bridges and gates: the name of a mark of PLAIN or of HALFWAY, of one of his own, or 'card.<id>' for a card of cards.js: he has it from his first breath, and each time it is raised he has the next version of it. The same name never twice in one chart.
// ---- a mark
//   art      its picture, public/assets/ui/cards/<art>.webp
//   tiers    what it does, once for each time it can be raised (three at most). Like those of a card: whatever is in ONE or NONE of growth.js multiplies or adds by itself (dmg, bite, life, coins, glow...). Any other name is a rule of its own, read in the code with growth.stigma('<id>')
//   n        the figure of each tier, for {n} in its line
// The words are in texts (STIGMATA.marks.<id>: name, line), those of a card are the card's own. The engine is src/game/stigmata.js, the screen src/ui/stigmata.js, and tests/stigmata.test.js says what a new chart has forgotten.
export const PLAIN = {
  // ---- strength
  force: { art: 'epee', tiers: [{ dmg: 1.04 }, { dmg: 1.08 }, { dmg: 1.12 }], n: [4, 8, 12] },
  poigne: { art: 's_palm', tiers: [{ load: 0.9 }, { load: 0.8 }, { load: 0.7 }], n: [10, 20, 30] },
  carrure: { art: 's_ribs', tiers: [{ room: 1 }, { room: 2 }, { room: 3 }], n: [1, 2, 3] },
  // ---- dexterity
  main: { art: 'dexterity', tiers: [{ skill: 1.03 }, { skill: 1.06 }, { skill: 1.1 }], n: [3, 6, 10] },
  esquive: { art: 's_ankle', tiers: [{ aside: 0.9 }, { aside: 0.8 }, { aside: 0.7 }], n: [10, 20, 30] },
  garde: { art: 's_finger', tiers: [{ window: 1.1 }, { window: 1.2 }, { window: 1.3 }], n: [10, 20, 30] },
  // ---- breath
  poumons: { art: 's_lung', tiers: [{ lungs: 0.95 }, { lungs: 0.9 }, { lungs: 0.85 }], n: [5, 10, 15] },
  reprise: { art: 'whistle', tiers: [{ back: 1.1 }, { back: 1.2 }, { back: 1.3 }], n: [10, 20, 30] },
  fond: { art: 's_belly', tiers: [{ empty: 0.75 }, { empty: 0.5 }], n: [25, 50] },
  // ---- endurance
  vie: { art: 's_heart', tiers: [{ life: 0.06 }, { life: 0.12 }, { life: 0.18 }], n: [6, 12, 18] },
  cuir: { art: 'scales', tiers: [{ bite: 0.96 }, { bite: 0.92 }, { bite: 0.88 }], n: [4, 8, 12] },
  baume: { art: 'herbs', tiers: [{ heal: 1.1 }, { heal: 1.2 }, { heal: 1.3 }], n: [10, 20, 30] },
  cierge: { art: 'candle', tiers: [{ light: 1.1 }, { light: 1.2 }, { light: 1.3 }], n: [10, 20, 30] },
  // ---- stealth
  ombre: { art: 'hood', tiers: [{ seen: 0.94 }, { seen: 0.88 }, { seen: 0.82 }], n: [6, 12, 18] },
  surprise: { art: 'dague', tiers: [{ sly: 1.1 }, { sly: 1.2 }, { sly: 1.3 }], n: [10, 20, 30] },
  flair: { art: 'spectacles', tiers: [{ finds: 1.25 }, { finds: 1.5 }], n: [25, 50] },
  // ---- the void
  encre: { art: 'remous', tiers: [{ power: 1.07 }, { power: 1.14 }, { power: 1.2 }], n: [7, 14, 20] },
  rappel: { art: 'meche', tiers: [{ wait: 0.93 }, { wait: 0.86 }, { wait: 0.8 }], n: [7, 14, 20] },
  moelle: { art: 'os_noir', tiers: [{ bones: 1.15 }, { bones: 1.3 }], n: [15, 30] },
  // ---- fortune
  bourse: { art: 'coins', tiers: [{ coins: 1.15 }, { coins: 1.3 }, { coins: 1.5 }], n: [15, 30, 50] },
  glane: { art: 'embers', tiers: [{ glow: 1.1 }, { glow: 1.2 }, { glow: 1.3 }], n: [10, 20, 30] },
  chance: { art: 'horse', tiers: [{ luck: 1 }, { luck: 2 }] },
  entretien: { art: 'marteau', tiers: [{ wears: 0.9 }, { wears: 0.8 }, { wears: 0.7 }], n: [10, 20, 30] },
};

// Between two lines, halfway: each of these mixes what the two are about, and there is one for each pair of them.
export const HALFWAY = {
  contre: { art: 'riposte', tiers: [{ heavy: 1.25 }, { heavy: 1.5 }], n: [25, 50] },          // strength, dexterity
  fer_souffle: { art: 'second', tiers: [{ breath: 0.1 }, { breath: 0.2 }], n: [10, 20] },          // strength, breath
  os_muscle: { art: 'chair', tiers: [{ sound: 1.08 }, { sound: 1.16 }], n: [8, 16] },          // strength, endurance
  ombre_lourde: { art: 'headsman', tiers: [{ unseen: 1.25 }, { unseen: 1.5 }], n: [25, 50] },          // strength, stealth
  fer_noir: { art: 'verdict', tiers: [{ iron: 1.1 }, { iron: 1.2 }], n: [10, 20] },          // strength, void
  butin: { art: 'hachette', tiers: [{ loot: 1 }, { loot: 2 }], n: [1, 2] },          // strength, fortune
  cadence: { art: 'geste', tiers: [{ air: 0.15 }, { air: 0.3 }], n: [15, 30] },          // dexterity, breath
  souplesse: { art: 's_hip', tiers: [{ blood: 0.02 }, { blood: 0.04 }], n: [2, 4] },          // dexterity, endurance
  lame_basse: { art: 'smoke', tiers: [{ lost: 1.5 }, { lost: 2.5 }] },          // dexterity, stealth
  doigts_encre: { art: 'needle', tiers: [{ sooner: 2 }, { sooner: 4 }], n: [2, 4] },          // dexterity, void
  doigts_agiles: { art: 'osselets', tiers: [{ one: 5 }, { one: 3 }] },          // dexterity, fortune
  second_sang: { art: 's_lung', tiers: [{ calm: 0.92 }, { calm: 0.84 }], n: [8, 16] },          // breath, endurance
  pas_feutre: { art: 'nail', tiers: [{ seen: 0.94, aside: 0.94 }, { seen: 0.88, aside: 0.88 }], n: [6, 12] },          // breath, stealth
  poumon_noir: { art: 's_belly', tiers: [{ puff: 0.1 }, { puff: 0.2 }], n: [10, 20] },          // breath, void
  marcheur: { art: 'horse', tiers: [{ back: 1.08, finds: 1.08 }, { back: 1.16, finds: 1.16 }], n: [8, 16] },          // breath, fortune
  sang_froid: { art: 'throat', tiers: [{ quiet: 0.04 }, { quiet: 0.08 }], n: [4, 8] },          // endurance, stealth
  chair_noire: { art: 'ashes', tiers: [{ gives_back: 0.02 }, { gives_back: 0.04 }], n: [2, 4] },          // endurance, void
  avare: { art: 'patience', tiers: [{ life: 0.04, coins: 1.04 }, { life: 0.08, coins: 1.08 }], n: [4, 8] },          // endurance, fortune
  voile_noir: { art: 'voile', tiers: [{ seen: 0.94, power: 1.06 }, { seen: 0.88, power: 1.12 }], n: [6, 12] },          // stealth, void
  detrousseur: { art: 'serpe', tiers: [{ purse: 1 }, { purse: 2 }], n: [1, 2] },          // stealth, fortune
  pacte: { art: 'trade', tiers: [{ power: 1.05, glow: 1.05 }, { power: 1.1, glow: 1.1 }], n: [5, 10] },          // void, fortune
};

export const CHARTS = {
  // Nobody knows who he was, and he makes do with what he finds.
  vagabond: {
    arms: [
      ['bourse', 'chance', 'card.dice', 'glane', 'aubaine'],
      ['force', 'poigne', 'card.woodcutter', 'fortune', 'card.harvest'],
      ['vie', 'cuir', 'card.fang', 'baume', 'card.doll'],
      ['ombre', 'surprise', 'card.behind', 'flair', 'card.vanish'],
      ['poumons', 'reprise', 'card.dash', 'fond', 'card.lid'],
      ['main', 'esquive', 'card.riposte', 'garde', 'card.hip'],
    ],
    bridges: ['butin', 'os_muscle', 'sang_froid', 'pas_feutre', 'cadence', 'doigts_agiles'],
    gates: ['gisant', 'memoire'],
    bends: [0.35, 0.3, -0.3, 0.35, 0.3, -0.3],
    own: {
      aubaine: { art: 'sac', tiers: [{ made: 2 }, { made: 3 }] },                      // the weapon in his first chest is at least this well made (rank.js)
      fortune: { art: 'hachette', tiers: [{ poor: 1.1 }, { poor: 1.2 }, { poor: 1.3 }], n: [10, 20, 30] },
      gisant: { art: 'patience', tiers: [{ left: 0.25, lost: 5 }] },                   // once in a life: what he has left, and how many seconds they take him for dead
      memoire: { art: 'tally', tiers: [{ cards: 1 }] },
    },
  },
  // She keeps her head where others lose it, and what the dead leave keeps her on her feet.
  nonne: {
    arms: [
      ['vie', 'cierge', 'card.candle', 'cuir', 'card.embers'],
      ['garde', 'main', 'card.finger', 'esquive', 'card.mirror'],
      ['ombre', 'flair', 'card.patience', 'surprise', 'card.stone'],
      ['glane', 'bourse', 'card.dice', 'chance', 'litanie'],
      ['poumons', 'reprise', 'card.held', 'fond', 'card.heart'],
      ['force', 'poigne', 'card.ribs', 'carrure', 'card.quake'],
    ],
    bridges: ['souplesse', 'lame_basse', 'detrousseur', 'marcheur', 'fer_souffle', 'os_muscle'],
    gates: ['absolution', 'vigile'],
    bends: [0, 0.4, 0.4, 0, -0.4, -0.4],
    own: {
      litanie: { art: 'tally', tiers: [{ mind: 0.85 }, { mind: 0.7 }], n: [15, 30] },
      absolution: { art: 'chair', tiers: [{ calms: 0.02 }], n: [2] },
      vigile: { art: 'candle', tiers: [{ life: 0.1, light: 1.5 }] },
    },
  },
  // Everything she knows grows somewhere. A remedy is worth more in her hands.
  guerisseuse: {
    arms: [
      ['poumons', 'reprise', 'card.lung', 'fond', 'card.second'],
      ['baume', 'vie', 'card.herbalist', 'cuir', 'card.suture'],
      ['chance', 'bourse', 'card.greed', 'glane', 'onguent'],
      ['ombre', 'flair', 'card.venom', 'surprise', 'card.vanish'],
      ['main', 'esquive', 'card.still', 'garde', 'card.nail'],
      ['force', 'poigne', 'card.woodcutter', 'carrure', 'card.harvest'],
    ],
    bridges: ['second_sang', 'avare', 'detrousseur', 'lame_basse', 'contre', 'fer_souffle'],
    gates: ['tisane', 'cataplasme'],
    bends: [-0.3, 0.4, -0.3, 0.3, -0.4, 0.3],
    own: {
      onguent: { art: 'flask', tiers: [{ hands: 1.15 }, { hands: 1.3 }], n: [15, 30] },
      tisane: { art: 'herbs', tiers: [{ breath: 1 }] },
      cataplasme: { art: 'bandage', tiers: [{ takes: 0.6, lasts: 8 }], n: [40] },
    },
  },
  // He strikes first, from where nobody looks, and he knows animals.
  chasseur: {
    arms: [
      ['ombre', 'surprise', 'card.lip', 'flair', 'card.ghost'],
      ['force', 'poigne', 'card.headsman', 'proie', 'card.grooves'],
      ['vie', 'cuir', 'card.throat', 'baume', 'card.embers'],
      ['bourse', 'chance', 'card.venom', 'glane', 'card.vanish'],
      ['poumons', 'reprise', 'card.dash', 'fond', 'card.belly'],
      ['main', 'esquive', 'card.still', 'garde', 'card.behind'],
    ],
    bridges: ['ombre_lourde', 'os_muscle', 'avare', 'marcheur', 'cadence', 'lame_basse'],
    gates: ['premier', 'depecer'],
    bends: [-0.4, 0.35, 0.35, 0.4, -0.35, -0.35],
    own: {
      proie: { art: 'croc', tiers: [{ beast: 1.15 }, { beast: 1.3 }, { beast: 1.45 }], n: [15, 30, 45] },
      premier: { art: 'spear', tiers: [{ first: 1.4 }], n: [40] },
      depecer: { art: 'serpe', tiers: [{ flesh: 0.15 }], n: [15] },
    },
  },
  // The dead are his trade: he counts them, and they feed him.
  fossoyeur: {
    arms: [
      ['force', 'poigne', 'card.knees', 'entretien', 'card.harvest'],
      ['bourse', 'flair', 'card.greed', 'glane', 'dents'],
      ['vie', 'cuir', 'card.scars', 'cierge', 'card.doll'],
      ['carrure', 'baume', 'card.mule', 'chance', 'card.knell'],
      ['poumons', 'reprise', 'card.dregs', 'fond', 'card.belly'],
      ['main', 'garde', 'card.hammer', 'esquive', 'card.riposte'],
    ],
    bridges: ['butin', 'avare', 'os_muscle', 'fer_souffle', 'cadence', 'contre'],
    gates: ['repos', 'compte'],
    bends: [0, -0.4, 0.4, 0, -0.4, 0.4],
    own: {
      dents: { art: 'tooth', tiers: [{ one: 6, teeth: 2 }, { one: 4, teeth: 2 }] },
      repos: { art: 's_shoulder', tiers: [{ each: 0.01, most: 0.2 }] },
      compte: { art: 'tally', tiers: [{ every: 10, life: 0.3 }] },
    },
  },
  // He lasts, he heals, and as long as nobody has touched him nothing stops him.
  moine: {
    arms: [
      ['vie', 'baume', 'card.nurse', 'cuir', 'card.suture'],
      ['garde', 'esquive', 'card.finger', 'main', 'card.mirror'],
      ['force', 'poigne', 'card.quake', 'carrure', 'card.shoulder'],
      ['cierge', 'glane', 'card.watch', 'bourse', 'card.embers'],
      ['ombre', 'flair', 'card.patience', 'surprise', 'card.stone'],
      ['poumons', 'reprise', 'card.lung', 'fond', 'card.second'],
    ],
    bridges: ['souplesse', 'contre', 'os_muscle', 'sang_froid', 'pas_feutre', 'second_sang'],
    gates: ['voeu', 'priere'],
    bends: [0.45, 0.45, 0.45, 0.45, 0.45, 0.45],
    own: {
      voeu: { art: 'stone', tiers: [{ whole: 1.2 }], n: [20] },
      priere: { art: 'geste', tiers: [{ under: 0.25, life: 0.25 }], n: [25] },
    },
  },
  // He holds the line: the blade, the iron on him, and those nobody else stands up to.
  soldat: {
    arms: [
      ['force', 'poigne', 'card.wall', 'carrure', 'card.cry'],
      ['garde', 'main', 'card.riposte', 'esquive', 'card.mirror'],
      ['vie', 'cuir', 'card.shell', 'entretien', 'card.shoulder'],
      ['baume', 'cierge', 'card.burden', 'glane', 'card.stone'],
      ['surprise', 'ombre', 'card.grudge', 'bourse', 'card.trade'],
      ['poumons', 'reprise', 'card.full', 'fond', 'card.heart'],
    ],
    bridges: ['contre', 'souplesse', 'os_muscle', 'sang_froid', 'pas_feutre', 'fer_souffle'],
    gates: ['rempart', 'veteran'],
    bends: [0, 0.2, -0.2, 0, 0.2, -0.2],
    own: {
      rempart: { art: 'cuirass', tiers: [{ breath: 0.3 }], n: [30] },
      veteran: { art: 'verdict', tiers: [{ great: 1.2 }], n: [20] },
    },
  },
  // The black pages are all he has.
  erudit: {
    arms: [
      ['encre', 'rappel', 'card.tongue', 'moelle', 'card.thirst'],
      ['chance', 'glane', 'card.wick', 'flair', 'card.twice'],
      ['vie', 'baume', 'card.candle', 'cuir', 'card.blackstep'],
      ['force', 'bourse', 'card.ashes', 'cierge', 'card.cinder'],
      ['poumons', 'reprise', 'card.tally', 'fond', 'card.swirl'],
      ['esquive', 'main', 'card.trick', 'garde', 'card.fever'],
    ],
    bridges: ['pacte', 'avare', 'chair_noire', 'fer_noir', 'poumon_noir', 'doigts_encre'],
    gates: ['second', 'haleine'],
    bends: [0.3, -0.3, 0.3, -0.3, 0.3, -0.3],
    own: {
      second: { art: 'pact', tiers: [{ spells: 1 }] },
      haleine: { art: 'smoke', tiers: [{ breath: 0.4 }], n: [40] },
    },
  },
  // Gold, a good blade, and one enemy at a time.
  noble: {
    arms: [
      ['bourse', 'chance', 'card.greed', 'rente', 'card.dice'],
      ['main', 'garde', 'card.duel', 'esquive', 'card.hip'],
      ['vie', 'cuir', 'card.nurse', 'baume', 'card.pact'],
      ['ombre', 'surprise', 'card.needle', 'glane', 'card.verdict'],
      ['poumons', 'reprise', 'card.full', 'fond', 'card.heart'],
      ['force', 'poigne', 'card.seam', 'entretien', 'card.fever'],
    ],
    bridges: ['doigts_agiles', 'souplesse', 'sang_froid', 'pas_feutre', 'fer_souffle', 'butin'],
    gates: ['bijou', 'rang'],
    bends: [-0.3, -0.35, -0.35, 0.3, 0.35, 0.35],
    own: {
      rente: { art: 'sac', tiers: [{ start: 20 }, { start: 40 }, { start: 60 }], n: [20, 40, 60] },
      bijou: { art: 'alliance', tiers: [{ jewel: 1 }] },
      rang: { art: 'voile', tiers: [{ takes: 0.5 }] },
    },
  },
  // He is slow and heavy, and what he strikes with was made by him.
  forgeron: {
    arms: [
      ['force', 'poigne', 'card.ribs', 'carrure', 'card.quake'],
      ['entretien', 'chance', 'card.ashes', 'flair', 'card.bundle'],
      ['vie', 'cuir', 'card.burden', 'cierge', 'card.stone'],
      ['bourse', 'baume', 'card.trade', 'glane', 'card.harvest'],
      ['poumons', 'reprise', 'card.held', 'fond', 'card.lid'],
      ['main', 'garde', 'card.hammer', 'esquive', 'card.mirror'],
    ],
    bridges: ['butin', 'os_muscle', 'avare', 'marcheur', 'cadence', 'contre'],
    gates: ['oeuvre', 'ferrouge'],
    bends: [0, -0.35, 0.35, 0, -0.35, 0.35],
    own: {
      oeuvre: { art: 'masse', tiers: [{ made: 3 }] },
      ferrouge: { art: 'kindling', tiers: [{ one: 6 }] },
    },
  },
  // ---- the four who wake late
  // Iron from head to foot. He lets them come, and he is still there afterwards.
  chevalier: {
    arms: [
      ['vie', 'cuir', 'card.burden', 'entretien', 'card.stone'],
      ['garde', 'main', 'card.mirror', 'esquive', 'card.riposte'],
      ['force', 'poigne', 'card.quake', 'carrure', 'card.wall'],
      ['bourse', 'cierge', 'card.duel', 'glane', 'card.knell'],
      ['poumons', 'reprise', 'card.held', 'fond', 'card.heart'],
      ['baume', 'surprise', 'card.shell', 'flair', 'card.grudge'],
    ],
    bridges: ['souplesse', 'contre', 'butin', 'marcheur', 'second_sang', 'sang_froid'],
    gates: ['haute_garde', 'sangles'],
    bends: [0, 0.4, -0.25, 0, 0.25, -0.4],
    own: {
      haute_garde: { art: 'wall', tiers: [{ takes: 0.6, lasts: 4 }], n: [40] },
      sangles: { art: 'cuirass', tiers: [{ lungs: 0.8334 }] },                         // what his iron asks for (survivors.js) and no more
    },
  },
  // The Void has had him, and he still knows who he is. His own kind hardly look at him.
  revenant: {
    arms: [
      ['ombre', 'surprise', 'card.vanish', 'flair', 'card.ghost'],
      ['main', 'esquive', 'card.needle', 'garde', 'card.trick'],
      ['force', 'poigne', 'card.hammer', 'carrure', 'card.offering'],
      ['glane', 'moelle', 'card.watched', 'bourse', 'card.cinder'],
      ['poumons', 'reprise', 'card.belly', 'fond', 'card.second'],
      ['vie', 'cuir', 'card.scars', 'cierge', 'card.embers'],
    ],
    bridges: ['lame_basse', 'contre', 'butin', 'marcheur', 'second_sang', 'sang_froid'],
    gates: ['ecorche', 'recousue'],
    bends: [0.4, -0.35, 0.3, -0.4, 0.35, -0.3],
    own: {
      ecorche: { art: 'chair', tiers: [{ flayed: 0.08 }], n: [8] },
      recousue: { art: 'suture', tiers: [{ heal: 2 }] },                               // remedies give him half (survivors.js): with it, all
    },
  },
  // Black iron, a face nobody sees, and a sword that asks for his mind.
  masque: {
    arms: [
      ['force', 'poigne', 'card.headsman', 'carrure', 'card.verdict'],
      ['main', 'garde', 'card.hip', 'esquive', 'card.fever'],
      ['bourse', 'chance', 'card.greed', 'entretien', 'card.trade'],
      ['glane', 'surprise', 'card.smoke', 'flair', 'card.watched'],
      ['poumons', 'reprise', 'card.lung', 'fond', 'card.second'],
      ['vie', 'cuir', 'card.skin', 'baume', 'card.shoulder'],
    ],
    bridges: ['contre', 'doigts_agiles', 'detrousseur', 'pas_feutre', 'second_sang', 'os_muscle'],
    gates: ['gantelet', 'sans_visage'],
    bends: [0, 0.35, 0.35, 0, -0.35, -0.35],
    own: {
      gantelet: { art: 'voile', tiers: [{ mind: 0.4 }], n: [60] },
      sans_visage: { art: 'grudge', tiers: [{ takes: 0.5, lasts: 4 }] },
    },
  },
  // One blow, from where nobody looks. If there has to be a second one, she is already somewhere else.
  assassine: {
    arms: [
      ['ombre', 'surprise', 'card.lip', 'flair', 'card.ghost'],
      ['force', 'poigne', 'card.headsman', 'carrure', 'card.verdict'],
      ['vie', 'cuir', 'card.throat', 'baume', 'card.shell'],
      ['poumons', 'reprise', 'card.dash', 'fond', 'card.lid'],
      ['bourse', 'chance', 'card.dice', 'glane', 'card.vanish'],
      ['main', 'esquive', 'card.still', 'garde', 'lame_fine'],
    ],
    bridges: ['ombre_lourde', 'os_muscle', 'second_sang', 'marcheur', 'doigts_agiles', 'lame_basse'],
    gates: ['execution', 'disparue'],
    bends: [0, -0.4, 0.4, 0, -0.4, 0.4],
    own: {
      lame_fine: { art: 'dague', tiers: [{ skill: 1.04, force: 1.03 }, { skill: 1.08, force: 1.06 }], n: [4, 8] },
      execution: { art: 'throat', tiers: [{ cold: 1.5 }], n: [50] },
      disparue: { art: 'voile', tiers: [{ lost: 3 }], n: [3] },
    },
  },
  // Three fires, and he has spent his life on them.
  maitre: {
    arms: [
      ['encre', 'rappel', 'brasier', 'glane', 'card.cinder'],
      ['esquive', 'main', 'brandon', 'garde', 'card.bundle'],
      ['chance', 'bourse', 'card.wick', 'flair', 'card.twice'],
      ['poumons', 'reprise', 'card.aftermath', 'fond', 'card.swirl'],
      ['ombre', 'surprise', 'card.gust', 'moelle', 'card.vanish'],
      ['vie', 'baume', 'cautere', 'cuir', 'card.thirst'],
    ],
    bridges: ['doigts_encre', 'doigts_agiles', 'marcheur', 'pas_feutre', 'sang_froid', 'chair_noire'],
    gates: ['foyer', 'ecran'],
    bends: [-0.3, 0.4, -0.3, 0.3, -0.4, 0.3],
    own: {
      cautere: { art: 'candle', tiers: [{ by: 1.2 }, { by: 1.4 }], n: [20, 40] },
      brandon: { art: 'kindling', tiers: [{ more: 1 }, { more: 2 }], n: [1, 2] },
      brasier: { art: 'feu', tiers: [{ by: 1.2 }, { by: 1.4 }], n: [20, 40] },
      foyer: { art: 'ashes', tiers: [{ sooner: 3 }], n: [3] },
      ecran: { art: 'smoke', tiers: [{ takes: 0.6, lasts: 4 }], n: [40] },
    },
  },
};

// ---- the chart itself: where everything is, and what leads to what
// What it costs, by how far from the middle, and as many times that as it has been raised. The gates come last.
export const PRICES = [8, 12, 20, 16, 50], GATE = 80, BRIDGE = 25, HEART = 'heart';
const ENDS = [[0, -1], [1, -0.62], [1, 0.62], [0, 1], [-1, 0.62], [-1, -0.62]], ALONG = [0.27, 0.46, 0.64, 0.82, 1], BEND = 0.09;
const charts = new Map();
// { at: { id: { id, mark, arm, ring, x, y, price, to: [ids] } }, ids, lines: [[id, id]] }, x and y between -1 and 1. null: he has none.
export function chart(who) {
  if (charts.has(who)) return charts.get(who); const c = CHARTS[who]; if (!c) return null;
  const at = {}, lines = [], ties = (a, b) => { lines.push([a, b]); at[a].to.push(b); at[b].to.push(a); };
  const find = (id) => { const card = id.startsWith('card.') ? CARDS[id.slice(5)] : null; return card ? { art: card.art, tiers: card.tiers, card: id.slice(5) } : c.own?.[id] || PLAIN[id] || HALFWAY[id]; };
  const puts = (id, arm, ring, x, y, price) => { if (at[id] || !find(id)) throw new Error(`${who}: ${id}`); at[id] = { id, mark: find(id), arm, ring, x, y, price, to: [] }; };
  at[HEART] = { id: HEART, x: 0, y: 0, to: [] };
  c.arms.forEach((ids, a) => { const [ex, ey] = ENDS[a], b = (c.bends?.[a] || 0) * BEND; ids.forEach((id, r) => { const f = ALONG[r], s = Math.sin(Math.PI * f) * b; puts(id, a, r, ex * f - ey * s, ey * f + ex * s, PRICES[r]); ties(r ? ids[r - 1] : HEART, id); }); });
  c.arms.forEach((ids, a) => {
    const next = c.arms[(a + 1) % c.arms.length], p = at[ids[1]], q = at[next[1]], id = c.bridges[a]; ties(ids[3], next[3]); puts(id, a, 2, (p.x + q.x) / 2, (p.y + q.y) / 2, BRIDGE); at[id].bridge = true; ties(ids[1], id); ties(id, next[1]);
  });
  c.gates.forEach((id, i) => { const l = i ? [5, 4] : [1, 2]; puts(id, l[0], 5, i ? -1 : 1, 0, GATE); for (const a of l) ties(c.arms[a][3], id); });
  const out = { at, lines, ids: Object.keys(at).filter((id) => id !== HEART) }; charts.set(who, out); return out;
}
// How much it takes to raise it once more, when it has been raised n times already.
export const costs = (spot, n) => spot.price * (n + 1);
