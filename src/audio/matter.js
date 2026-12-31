// What he touches is heard as it is: recordings of old wood, rusted iron, stone, cloth and coins, all in one file (tools/matter.py).
// Which of them answers a name, and at which pace. Whatever has none here goes on being made on the spot (stuff.js, leather.js, stone.js), as everything is until the file has come.
//   chest   a lid that has not been lifted for years     hinge   a door of wood            rust    a gate, a cell: iron on iron
//   lock    a key that turns                             iron    a blade or a tool one picks up                drop    iron that falls
//   flags, grass, sand, wade   what one walks on     tread   somebody very big           palm    a hand in leather, flat on the stone
//   tap, knock, thump   wood, from a finger to a door    twig, snap, burst   what breaks, from a twig to a plank

// For each name, the family and the rate at which a recording is played as it is.
const NAMES = {
  lid: ['chest', 0.95], hinge: ['hinge', 0.8], rust: ['rust', 0.6], beam: ['beam', 0.8], strain: ['strain', 1], hull: ['hull', 1], crack: ['crack', 0.8], burst: ['burst', 0.8],
  knock: (r) => (r >= 1.25 ? ['tap', 1.6] : r <= 0.62 ? ['thump', 0.5] : ['knock', 0.9]), snap: (r) => (r >= 1.3 ? ['twig', 1.5] : ['snap', 0.85]), strike: (r) => (r <= 0.6 ? ['jaws', 0.5] : ['strike', 0.95]),
  lock: ['lock', 1], tin: ['tin', 0.7], links: ['links', 0.9], winch: ['winch', 0.6], plate: ['plate', 0.9], iron: ['iron', 1.2], drop: ['drop', 0.7], jewel: ['jewel', 2.6], glass: ['glass', 1.9], pinch: ['pinch', 1], notch: ['notch', 1],
  split: ['stones', 0.85], breach: ['breach', 1], grind: ['drag', 0.85], drag: ['drag', 0.95], thud: ['thud', 1], crumbs: ['crumbs', 1], earth: ['earth', 0.85], spade: ['spade', 0.9],
  cloth: ['cloth', 0.85], hide: ['hide', 0.85], rope: ['rope', 0.75], linen: ['linen', 1], nail: ['nail', 0.8], page: ['page', 0.95], book: ['book', 1], touch: ['touch', 1.1],
  coins: ['coins', 1], coin: ['coin', 1], tooth: ['tooth', 1], gulp: ['gulp', 0.95], chew: ['chew', 1], drops: ['drops', 1], water: ['water', 0.95], in: ['in', 1], home: ['home', 1], out: ['out', 1], hang: ['hang', 1],
  step_grass: ['grass', 0.95], step_stone: (r) => (r <= 0.6 ? ['block', 0.6] : ['flags', 0.95]), abom_step: ['tread', 1], sand: ['sand', 1], wade: ['wade', 1], slap: ['palm', 0.95],
  howl: ['howl', 1], growl: ['growl', 0.95], snarl: (r) => (r <= 0.6 ? ['beast', 0.5] : ['snarl', 1]), bark: ['bark', 1], whine: ['whine', 1.05], shake: ['shake', 1], grunt: ['grunt', 0.95], squeal: ['squeal', 0.85], snort: ['snort', 1],
  squeak: ['squeak', 1], patter: ['patter', 1], claws: ['claws', 0.9], caw: ['caw', 1], wings: ['wings', 1.15],
};
// What he walks on: names of the sprite (sfx.mp3) that have recordings too.
export const STEPS = new Set(['step_grass', 'step_stone', 'abom_step']);
// What is made on the spot for the names that only a recording knows.
export const STANDS = { rust: 'hinge', lock: 'tin', iron: 'tin', drop: 'links', jewel: 'coin', glass: 'coin', burst: 'snap', winch: 'rope', hide: 'cloth', linen: 'tear', page: 'cloth', book: 'cloth', touch: 'nail', thud: 'knock', crumbs: 'earth', grind: 'drag' };
const GOES_ON = new Set(['drag', 'rope', 'winch', 'gulp', 'chew', 'strain', 'nail', 'growl']);          // as long as it is asked to: one take after the other, and it stops there
const JOIN = 0.06, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

// { family, speed } or null. A low sound is a bigger thing, not the same one in slow motion: half of the way only.
export function answers(kind, rate = 1) {
  const n = Object.hasOwn(NAMES, kind) ? NAMES[kind] : null; if (!n) return null; const [family, base] = typeof n === 'function' ? n(rate) : n; return { family, speed: clamp(Math.sqrt(rate / base), 0.75, 1.3) };
}
// When each take begins and how long it is heard: [{ take, at, len, out }], out: seconds it takes to go away. lens: how long the takes of the family are. was: the last one heard.
export function plays(family, lens, dur, speed, was = -1, rnd = Math.random) {
  const on = GOES_ON.has(family), most = on ? dur + 0.25 : family === 'wings' && dur < 0.2 ? 0.17 : dur * 1.7 + 0.35, all = []; let at = 0, last = was;
  do {
    let take = Math.floor(rnd() * lens.length); if (take === last && lens.length > 1) take = (take + 1) % lens.length; last = take;
    const whole = lens[take] / speed, len = Math.min(whole, most - at); all.push({ take, at, len, out: len < whole ? Math.min(0.15, len / 2) : on ? Math.min(JOIN, len / 3) : 0.01 }); at += len - JOIN;
  } while (on && at + JOIN < dur - 0.05 && all.length < 12);
  return all;
}
