// All the words of the game. Cold, short, descriptive. Nothing is explained.

export const TITLE = 'The Veil';

export const FIRST = 'The eye sees you.';

export const VOID = {
  ask: 'Do you want to look into the void?',
  yes: 'Yes',
  no: 'No',
  won: 'The void looks back at you.',
  lost: 'Something prowls, but does not see you.',
  spent: 'You feel nothing.',
  refused: 'You choose to look away.',
};

// The page. Every death uncovers one fragment. The last word never appears.
export const PAGE = [
  'I copied out', 'the sentence', 'without reading it.',
  'By morning', 'the town', 'was scratching', 'at my door.',
  'Since then', 'I go down.',
  'Each time', 'someone waits for me.', 'He is wearing', 'my hands.',
  'He must not', 'be told',
];
// Order in which the fragments come out of the ink.
export const PAGE_ORDER = [5, 12, 8, 4, 10, 3, 2, 9, 6, 1, 7, 11, 14, 0, 13];

export const UI = {
  open: 'Open the eye',
  again: 'Again',
  take: 'Take',
  leave: 'Leave',
  look: 'Look',
  turn: 'Turn away',
  sound: 'Sound',
  silence: 'Silence',
  hands: 'He is holding something in each hand.',
  hand: 'Something in the palm.',
  unknown: 'You do not know yet.',
  rotate: 'Hold it upright.',
  carried: 'Carried',
  flesh: 'Flesh',
  dead: 'Dead',
  count: (n) => (n === 0 ? 'None by your hand. Not tonight.' : n === 1 ? 'One, by your hand.' : `${n}, by your hand.`),
  near: 'They are too close.',
  feed: 'It keeps what it is given.',
  never: 'Your hands are never empty.',
  scar: 'Something wants to open.',
  trace: 'Draw it, and it is yours.',
};

// Where a thing can be: its name on the stone, and what is said when it goes there.
export const BODY = {
  held: { name: 'Hands', goes: 'In your hands.' },
  rest: { name: 'Back', goes: 'On your back.' },
  brow: { name: 'Brow', goes: 'On your brow.' },
  throat: { name: 'Throat', goes: 'At your throat.' },
  hand: { name: 'Hand', goes: 'On your hand.' },
  belt: { name: 'Belt', goes: 'At your belt.' },
  bag: { name: 'Bag', goes: 'In the bag. It sleeps.' },
  ground: { name: 'Ground', goes: 'At your feet.' },
  none: 'Nothing there.',
};

// What the body learns by doing. Each notch gives back one more sentence of somebody's life.
export const PATHS = {
  strength: { name: 'Strength', line: 'It comes from striking hard.', effect: 'Your blows weigh more, and what you carry weighs less.' },
  dexterity: { name: 'Dexterity', line: 'It comes from not being there.', effect: 'Your blows follow each other. Your blade stays up longer.' },
  breath: { name: 'Breath', line: 'It comes from running out of it.', effect: 'Everything costs less, and comes back sooner.' },
};
export const MEMORIES = {
  strength: [
    'You remember carrying stones.',
    'You remember the wall, and who asked for it.',
    'You remember mixing the mortar at night.',
    'You remember a knock, from the other side.',
    'You remember putting in the next stone.',
    'You remember the knocking getting slower.',
    'You remember being thanked.',
    'You remember that it was your door.',
  ],
  dexterity: [
    'You remember a needle, and very little light.',
    'You remember that the cloth was warm.',
    'You remember small stitches, so that nobody would see.',
    'You remember being told not to look at the face.',
    'You remember looking at the face.',
    'You remember it trying to say your name.',
    'You remember sewing the mouth first.',
    'You remember the thread running out.',
  ],
  breath: [
    'You remember hiding under a bed.',
    'You remember counting to a hundred.',
    'You remember feet stopping beside the bed.',
    'You remember somebody lying down, to see better.',
    'You remember that it was your mother’s dress.',
    'You remember that it was not your mother.',
    'You remember holding your breath.',
    'You remember that you are still holding it.',
  ],
  after: 'You remember.',
};

// The scars. They were there before you.
export const SCARS = {
  palm: { name: 'Butcher’s Palm', line: 'A clean cut, by a hand that knew the work.', effect: 'What you cut off gives you some breath back.' },
  shoulder: { name: 'Split Shoulder', line: 'It closed badly. It does not feel much any more.', effect: 'A wound no longer stops your blow.' },
  ribs: { name: 'Broken Rib', line: 'It was set by somebody in a hurry.', effect: 'Your heavy blows are ready sooner.' },
  knees: { name: 'Gravedigger’s Knees', line: 'Worn through, both of them.', effect: 'When one of them falls, those beside him stagger.' },
  lip: { name: 'Stitched Lip', line: 'Small stitches. Somebody took their time.', effect: 'Whoever has not seen you falls at the first blow.' },
  finger: { name: 'Missing Finger', line: 'It still itches when it rains.', effect: 'Your blade stays up longer when you parry.' },
  ankle: { name: 'Rope Burn', line: 'It goes all the way round.', effect: 'Stepping aside costs half the breath.' },
  hip: { name: 'Old Cut at the Hip', line: 'From your own blade.', effect: 'The first blow out of the scabbard cuts through.' },
  lung: { name: 'Drowned Lung', line: 'There is still water in it.', effect: 'Out of breath, you recover twice as fast.' },
  belly: { name: 'Hollow Belly', line: 'It has been empty for a long time.', effect: 'Each of the dead gives you your breath back.' },
  lid: { name: 'Burnt Lid', line: 'It never closes all the way.', effect: 'When your light is low, you strike faster.' },
  heart: { name: 'Late Heart', line: 'One beat in four is missing.', effect: 'After a wound, nothing costs you breath for a moment.' },
};

// First steps only.
export const HINTS = {
  move: 'Left thumb. Walk.',
  trace: 'Right thumb. Draw the blow.',
  back: 'Then from the other side.',
  parry: 'As it strikes, tap twice with the left.',
  swipe: 'Swipe with the left thumb to step aside.',
  hold: 'Press. Wait. Draw.',
};

// One line when a place opens, or none.
export const PLACES = {
  foret: [
    'The birds left before you came.',
    'Someone has scratched the bark, at the height of a man.',
    'The path is packed hard. Many feet, all one way.',
    'There is no wind. The leaves are moving.',
    'Somebody left a lantern. It is still warm.',
    'A dog was tied here. The rope is new.',
  ],
  ruines: [
    'The wall goes on under the mist.',
    'The table is laid for six.',
    'Far below, something is walking at your pace.',
    'Every door was shut from the outside.',
    'Knees have worn the stone here.',
    'A bell rang. There is no bell.',
  ],
  cour: [
    'They were all standing, turned to the same spot.',
    'The banners are clean.',
    'They have kept your place.',
  ],
  feu: [
    'The fire does not need wood.',
    'Someone has just got up.',
    'You sleep with your eyes open.',
    'There are two bowls.',
  ],
  silence: [
    'Nothing.',
    'You have been here before.',
    'She left no tracks.',
  ],
};

// What the dead leave to the eye, sometimes, for two seconds.
export const REMAINS = {
  frais: [
    'A wedding ring.',
    'Keys. Ten or so.',
    'A thimble.',
    'He had tied his apron that morning.',
    'Flour, under the nails he still has.',
    'A milk tooth, in a handkerchief.',
  ],
  frais_f: [
    'A ribbon in her hair.',
    'Her hands were clean.',
    'A wedding ring, on a string.',
    'A first name, embroidered. You do not read it.',
  ],
  ancien: [
    'A name on the collar. Worn away.',
    'The hand will not open.',
    'He was standing guard.',
    'The bones are warm.',
  ],
  abomination: [
    'A page, under the tongue.',
    'He was holding on to something. It has not let go.',
  ],
  precedent: [
    'Your hands.',
    'He walked the way you do.',
    'He did not hold out for long. Neither did you.',
  ],
  noble: ['Under the veil, nobody.'],
};

export const WEAPONS = {
  epee: {
    name: 'Blunted Sword',
    line: 'Uneven notches, as if it had been striking stone.',
    truth: 'Only the point remembers.',
  },
  dague: {
    name: 'Rusted Dagger',
    line: 'The grip was worn down by a hand smaller than yours.',
    truth: 'It only knows the way in through the back.',
  },
  lance: {
    name: 'Yew Spear',
    line: 'Too long to hide. Someone stood and waited with it.',
    truth: 'Let them come.',
  },
  hache: {
    name: 'Woodcutter’s Axe',
    line: 'The iron smells of resin, then of something else.',
    truth: 'It finishes what it started.',
  },
  or: {
    name: 'Blackened Gold Sword',
    line: 'It weighs less than it should.',
    truth: 'It answers. It never begins.',
  },
};

export const RELICS = {
  os_noir: {
    name: 'Split Black Bone',
    line: 'A brittle shard. No warmth in it.',
    effect: 'Breaks in your place, once.',
  },
  bague: {
    name: 'Black Bone Ring',
    line: 'A circle of bone, polished until it shines. It is warm on your skin, as if it were breathing.',
    effect: 'After a step aside at the last moment, your next blow cuts through.',
  },
  casque: {
    name: 'Dented Helmet',
    line: 'Something struck the metal very hard. You can picture the blow.',
    effect: 'In each place, the first wound does not count.',
  },
  page: {
    name: 'Burnt Black Page',
    line: 'Crumbling parchment, no ink to be seen. Its dull surface seems to drink the light.',
    effect: 'Your critical blows erase what they touch.',
  },
  fiole: {
    name: 'Cloudy Vial',
    line: 'Something settles in it, then rises again.',
    effect: 'The dead give you back more light.',
  },
  corde: {
    name: 'Hemp Rope',
    line: 'It has kept the shape of the wrist it was tied around.',
    effect: 'Heavy things weigh less.',
  },
  aiguille: {
    name: 'Bone Needle',
    line: 'It has sewn up something other than cloth.',
    effect: 'Your blows follow each other more closely.',
  },
  dent: {
    name: 'Milk Tooth',
    line: 'Someone had kept it.',
    effect: 'You run out of breath more slowly.',
  },
  main: {
    name: 'Dried Hand',
    line: 'Five fingers closed on a wick. It burns when nobody is looking at it.',
    effect: 'Those your light uncovers hesitate.',
  },
  cendre: {
    name: 'Warm Ash',
    line: 'It does not cool.',
    effect: 'Your critical blows set them on fire.',
  },
  clou: {
    name: 'Iron Nail',
    line: 'It has been used before.',
    effect: 'Your heavy blows nail them where they stand.',
  },
  cloche: {
    name: 'Bell Without a Clapper',
    line: 'You are sure you heard it.',
    effect: 'When you are wounded, everything close to you staggers.',
  },
  alliance: {
    name: 'Wedding Ring',
    line: 'Engraved on the inside. The name is yours.',
    effect: 'Your gestures are repeated.',
  },
  meche: {
    name: 'Lock of White Hair',
    line: 'It has no smell. It floats a little.',
    effect: 'They are slower to notice you.',
  },
};

export const ENDING = {
  kneel: 'He knew who you were.',
  hole: 'The pupil is open.',
};
