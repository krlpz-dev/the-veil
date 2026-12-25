// The cards. One is taken at each level, out of three. The words are in texts.en.json (CARDS), the pictures in public/assets/ui/cards, the rules in src/game/growth.js and actives.js.
//   of      the skill it belongs to. Cards of one skill add up: see SETS
//   rare    0 common, 1 uncommon, 2 rare: it comes seldom, and it glows
//   art     its picture
//   tiers   what it does, once for each version of it. The second one is only offered to whoever has the first, and takes its place
//   cool    it is active: a touch on the screen uses it, and it needs this many seconds afterwards
//   magic   only for somebody who knows a spell
// In a tier: dmg, skill, force, window, aside, lungs, back, empty, load, bite, seen, light, heal, hands, cool, power, wait, wind, bones multiply; room is added. Any other name belongs to the card alone.
export const CARDS = {
  // ---- strength
  edge: { of: 'strength', rare: 0, art: 'epee', tiers: [{ dmg: 1.08 }, { dmg: 1.16 }, { dmg: 1.26 }] },
  ribs: { of: 'strength', rare: 0, art: 's_ribs', tiers: [{ load: 0.6 }, { load: 0.6, heavy: 1.3 }] },
  woodcutter: { of: 'strength', rare: 0, art: 'hache', tiers: [{ again: 1.2 }, { again: 1.35 }] },
  palm: { of: 'strength', rare: 1, art: 's_palm', tiers: [{ breath: 0.3, life: 0 }, { breath: 0.5, life: 0.04 }] },
  shoulder: { of: 'strength', rare: 1, art: 's_shoulder', tiers: [{}] },
  knees: { of: 'strength', rare: 1, art: 's_knees', tiers: [{ reach: 1.9, stun: 0.7 }, { reach: 3.2, stun: 1.1 }] },
  headsman: { of: 'strength', rare: 1, art: 'headsman', tiers: [{ under: 0.4, dmg_low: 1.4 }, { under: 0.5, dmg_low: 1.7 }] },
  harvest: { of: 'strength', rare: 2, art: 'harvest', tiers: [{ each: 0.12, most: 5, lasts: 8 }, { each: 0.16, most: 6, lasts: 12 }] },
  trade: { of: 'strength', rare: 2, art: 'trade', tiers: [{ each: 0.05 }] },
  cry: { of: 'strength', rare: 1, art: 'cry', cool: [45, 30], tiers: [{ reach: 5, stun: 1.4 }, { reach: 6, stun: 1.8 }] },
  verdict: { of: 'strength', rare: 2, art: 'verdict', cool: [40, 26], tiers: [{ lasts: 6 }, { lasts: 8 }] },
  ram: { of: 'strength', rare: 1, art: 'abomination', tiers: [{ stun: 0.8, push: 14 }, { stun: 1.3, push: 24 }] },
  quake: { of: 'strength', rare: 1, art: 'masse', tiers: [{ reach: 2, stun: 0.7 }, { reach: 3, stun: 1.1 }] },
  wall: { of: 'strength', rare: 0, art: 'wall', tiers: [{ each: 0.12, most: 4 }, { each: 0.2, most: 4 }] },
  grooves: { of: 'strength', rare: 2, art: 'hachette', tiers: [{ each: 0.01, most: 30 }, { each: 0.02, most: 25 }] },
  hook: { of: 'strength', rare: 1, art: 'serpe', cool: [18, 11], tiers: [{ reach: 7, near: 0.9, knees: 0.9 }, { reach: 9, near: 0.9, knees: 1.4 }] },
  offering: { of: 'strength', rare: 2, art: 'tooth', cool: [40, 30], tiers: [{ costs: 0.2, lasts: 8, more: 1.6 }, { costs: 0.12, lasts: 12, more: 1.6 }] },
  // ---- dexterity
  needle: { of: 'dexterity', rare: 0, art: 'dexterity', tiers: [{ skill: 1.08, force: 1.05 }, { skill: 1.16, force: 1.1 }, { skill: 1.25, force: 1.15 }] },
  finger: { of: 'dexterity', rare: 0, art: 's_finger', tiers: [{ window: 1.35 }, { window: 1.7 }] },
  ankle: { of: 'dexterity', rare: 0, art: 's_ankle', tiers: [{ aside: 0.5 }, { aside: 0.2 }] },
  riposte: { of: 'dexterity', rare: 1, art: 'riposte', tiers: [{ after: 1.5 }, { after: 1.5, true: 1 }] },
  still: { of: 'dexterity', rare: 1, art: 'geste', tiers: [{ after: 1.5 }, { after: 2 }] },
  hip: { of: 'dexterity', rare: 2, art: 's_hip', tiers: [{}] },
  nail: { of: 'dexterity', rare: 1, art: 'nail', cool: [35, 24], tiers: [{ reach: 6, stun: 3 }, { reach: 7, stun: 4 }] },
  mirror: { of: 'dexterity', rare: 2, art: 'mirror', tiers: [{ gives: 0.5 }, { gives: 1 }] },
  seam: { of: 'dexterity', rare: 0, art: 'needle', tiers: [{ other: 1.25 }, { other: 1.45 }] },
  hammer: { of: 'dexterity', rare: 0, art: 'marteau', tiers: [{ each: 0.1, most: 4 }, { each: 0.12, most: 6 }] },
  trick: { of: 'dexterity', rare: 1, art: 'spectacles', tiers: [{ stun: 1 }, { stun: 1.6 }] },
  duel: { of: 'dexterity', rare: 0, art: 'spear', tiers: [{ alone: 1.2 }, { alone: 1.35 }] },
  fever: { of: 'dexterity', rare: 1, art: 'fever', cool: [45, 32], tiers: [{ lasts: 6, haste: 1.4 }, { lasts: 8, haste: 1.5 }] },
  // ---- breath
  held: { of: 'breath', rare: 0, art: 'breath', tiers: [{ lungs: 0.92 }, { lungs: 0.84 }, { lungs: 0.75 }] },
  lung: { of: 'breath', rare: 0, art: 's_lung', tiers: [{ empty: 0.5, back: 1.2 }, { empty: 0.25, back: 1.4 }] },
  belly: { of: 'breath', rare: 1, art: 's_belly', tiers: [{}] },
  heart: { of: 'breath', rare: 1, art: 's_heart', tiers: [{ free: 3 }, { free: 5 }] },
  dregs: { of: 'breath', rare: 1, art: 'flask', tiers: [{ under: 0.35, last: 1.35 }, { under: 0.45, last: 1.6 }] },
  lid: { of: 'breath', rare: 2, art: 's_lid', tiers: [{ life: 0.35, haste: 1.4 }] },
  second: { of: 'breath', rare: 1, art: 'second', cool: [55, 45], tiers: [{ lasts: 5 }, { lasts: 8 }] },
  bleed: { of: 'breath', rare: 0, art: 'bleed', cool: [20, 12], tiers: [{ costs: 0.08 }, { costs: 0.04 }] },
  full: { of: 'breath', rare: 0, art: 'whistle', tiers: [{ full: 1.3 }, { full: 1.5 }] },
  pact: { of: 'breath', rare: 2, art: 'pact', tiers: [{ price: 0.3 }, { price: 0.15 }] },
  dash: { of: 'breath', rare: 0, art: 'horse', tiers: [{ pace: 1.25, lasts: 4 }, { pace: 1.35, lasts: 7 }] },
  gust: { of: 'breath', rare: 1, art: 'plumes', cool: [30, 20], tiers: [{ reach: 4, push: 26, stun: 0.6 }, { reach: 5.5, push: 40, stun: 0.9 }] },
  // ---- endurance
  skin: { of: 'endurance', rare: 0, art: 'chair', tiers: [{ bite: 0.92 }, { bite: 0.85 }, { bite: 0.77 }] },
  candle: { of: 'endurance', rare: 0, art: 'candle', tiers: [{ light: 1.4 }, { light: 1.8 }] },
  herbalist: { of: 'endurance', rare: 0, art: 'herbs', tiers: [{ heal: 1.3 }, { heal: 1.6 }] },
  nurse: { of: 'endurance', rare: 0, art: 'nurse', tiers: [{ hands: 1.4 }, { hands: 1.8 }] },
  mule: { of: 'endurance', rare: 0, art: 'sac', tiers: [{ room: 3 }, { room: 6 }] },
  embers: { of: 'endurance', rare: 1, art: 'embers', tiers: [{ rate: 0.006, upto: 0.5 }, { rate: 0.01, upto: 0.7 }] },
  grudge: { of: 'endurance', rare: 1, art: 'grudge', tiers: [{ back_at: 1.4 }, { back_at: 1.8 }] },
  doll: { of: 'endurance', rare: 2, art: 'doll', tiers: [{ left: 0.15 }] },
  stone: { of: 'endurance', rare: 1, art: 'stone', cool: [60, 45], tiers: [{ lasts: 4, takes: 0.3 }, { lasts: 6, takes: 0.3 }] },
  suture: { of: 'endurance', rare: 1, art: 'suture', cool: [90, 70], tiers: [{ gives: 0.2 }, { gives: 0.35, all: 1 }] },
  shell: { of: 'endurance', rare: 1, art: 'scales', tiers: [{ every: 15, takes: 0.5 }, { every: 10, takes: 0.35 }] },
  fang: { of: 'endurance', rare: 1, art: 'croc', tiers: [{ life: 0.03 }, { life: 0.05 }] },
  burden: { of: 'endurance', rare: 0, art: 'cuirass', tiers: [{ each: 0.03, most: 0.2 }, { each: 0.05, most: 0.35 }] },
  scars: { of: 'endurance', rare: 1, art: 'bandage', tiers: [{ each: 0.15 }, { each: 0.25 }] },
  watch: { of: 'endurance', rare: 0, art: 'feu', tiers: [{ life: 0.15 }, { life: 0.3 }] },
  // ---- stealth
  hood: { of: 'stealth', rare: 0, art: 'hood', tiers: [{ seen: 0.88 }, { seen: 0.76 }, { seen: 0.62 }] },
  patience: { of: 'stealth', rare: 0, art: 'patience', tiers: [{ wait_for: 2, after: 1.4 }, { wait_for: 1.5, after: 1.8 }] },
  throat: { of: 'stealth', rare: 0, art: 'throat', tiers: [{ life: 0.08 }, { life: 0.15 }] },
  lip: { of: 'stealth', rare: 1, art: 's_lip', tiers: [{ unseen: 2 }, { unseen: 3 }] },
  ghost: { of: 'stealth', rare: 2, art: 'ghost', tiers: [{ each: 0.93 }] },
  smoke: { of: 'stealth', rare: 2, art: 'smoke', cool: [60, 42], tiers: [{ reach: 6, stun: 2 }, { reach: 7, stun: 2.8 }] },
  vanish: { of: 'stealth', rare: 1, art: 'voile', tiers: [{ lasts: 3 }, { lasts: 5 }] },
  venom: { of: 'stealth', rare: 1, art: 'vial', tiers: [{ dps: 0.12, lasts: 4 }, { dps: 0.2, lasts: 5 }] },
  behind: { of: 'stealth', rare: 0, art: 'dague', tiers: [{ back_on: 1.3 }, { back_on: 1.6 }] },
  greed: { of: 'stealth', rare: 1, art: 'coins', tiers: [{ per: 4, most: 0.2 }, { per: 2, most: 0.3 }] },
  // ---- void
  tally: { of: 'void', rare: 0, art: 'tally', tiers: [{ cool: 0.85 }, { cool: 0.7 }] },
  ashes: { of: 'void', rare: 1, art: 'ashes', tiers: [{ burns: 1.3 }, { burns: 1.6 }] },
  aftermath: { of: 'void', rare: 1, art: 'aftermath', tiers: [{ after: 1.5, lasts: 5 }, { after: 1.9, lasts: 5 }] },
  swirl: { of: 'void', rare: 2, art: 'remous', tiers: [{ back_by: 4 }] },
  watched: { of: 'void', rare: 2, art: 'oeil', tiers: [{ each: 0.06 }] },
  cinder: { of: 'void', rare: 1, art: 'cinder', cool: [50, 35], tiers: [{ reach: 4.5 }, { reach: 6 }] },
  blackstep: { of: 'void', rare: 2, art: 'blackstep', cool: [35, 25], tiers: [{ lasts: 1.5 }, { lasts: 2.2 }] },
  tongue: { of: 'void', rare: 0, art: 'tongue', magic: true, tiers: [{ power: 1.2 }, { power: 1.4 }] },
  wick: { of: 'void', rare: 0, art: 'meche', magic: true, tiers: [{ wind: 0.8, wait: 0.85 }, { wind: 0.6, wait: 0.7 }] },
  marrow: { of: 'void', rare: 1, art: 'os_noir', magic: true, tiers: [{ bones: 1.4 }, { bones: 1.8 }] },
  bundle: { of: 'void', rare: 1, art: 'kindling', tiers: [{ reach: 3 }, { reach: 5 }] },
  dice: { of: 'void', rare: 1, art: 'osselets', tiers: [{ one_in: 6, luck: 2.5 }, { one_in: 4, luck: 2.5 }] },
  twice: { of: 'void', rare: 2, art: 'alliance', tiers: [{ one_in: 3 }, { one_in: 2 }] },
  knell: { of: 'void', rare: 2, art: 'cloche', cool: [50, 35], tiers: [{ reach: 6, under: 0.25 }, { reach: 7, under: 0.4 }] },
  thirst: { of: 'void', rare: 1, art: 'coupe', magic: true, tiers: [{ life: 0.06 }, { life: 0.1 }] },
};

// Every card of one skill counts, each version of it too. Two of them, then four, and something more is true: a life has room for five or six cards.
export const STEPS = [2, 4];
export const SETS = {
  strength: [{ dmg: 1.1 }, { dmg: 1.22 }],
  dexterity: [{ answer: 1.25 }, { answer: 1.5 }],
  breath: [{ lungs: 0.88 }, { lungs: 0.76 }],
  endurance: [{ bite: 0.9 }, { bite: 0.8 }],
  stealth: [{ sly: 1.3 }, { sly: 1.6 }],
  void: [{ cool: 0.85, power: 1.1 }, { cool: 0.7, power: 1.25 }],
};
export const ACTIVES = 3;                                        // how many of those he can have under his thumb
export const LUCK = { rare: 0.05, more: 0.025, fine: 0.48, each: 0.02, most: 4 };     // for each of the three: a rare one, a little likelier after each level without any; an uncommon one; what each level of his luck adds to a rare one, and how many of them count
