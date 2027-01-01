// Those who have been flayed were people, and one still hears it. Recordings of real voices, all in one file (tools/throats.py): who has which, and how low.
//   weep, beg   some are not quite gone yet. They sob, or they ask for help, until they have struck for the first time: after that there is nobody left to do it, and they moan like the others
//   help        he moans, and now and then two words come out of it
//   mad         he laughs, and it ends in tears; or it begins there
//   growl, cry  most of them: a growl in the throat, a long cry of pain (wail: a woman's), and a moan or a growl between two
//   mutter      no language anyone knows, under the breath      moan, breath   what is left when there are no words any more
//   alert, attack, shriek, death   each has his own few cries, always the same ones
//
// Whose voice was recorded: a woman's comes down for a man, a man's goes up for a woman.
const HERS = new Set(['weep', 'beg', 'help', 'mad', 'shriek', 'wail']);
const MAN = [0.76, 0.86], WOMAN = [0.94, 1.06], DOWN = [0.9, 1.06], UP = [1.2, 1.32], SPOKEN = [0.9, 1], HERSPOKEN = [1.12, 1.24];   // the words have already been brought down when they were cut: any lower and nobody understands them
// How many of a hundred. frail: those who fall at the first blow, who are the last ones to have changed.
const KINDS = [['growl', 27, 20], ['cry', 20, 21], ['moan', 17, 14], ['mutter', 10, 10], ['breath', 8, 8], ['weep', 6, 10], ['help', 4, 5], ['beg', 4, 6], ['mad', 4, 6]];
const HUMAN = new Set(['weep', 'beg']), WORDS = new Set(['help', 'beg']), GREAT = 1.4;                  // kg over a hundred or so: a chest that big only moans
const BETWEEN = { cry: 'growl', weep: 'moan', help: 'growl', beg: 'moan', mad: 'growl', mutter: 'growl' };              // what is heard from them the other times
const OWN = 3;                                                                                         // how many cries of each sort are his

// What is left of a person in them: it carries further than a growl, and it must not be too long before one is heard again (game/director.js). TURNS: who it is the turn of, when nobody has said anything for a while.
export const PERSON = new Set(['weep', 'mutter', 'help', 'beg', 'mad']);
const TURNS = ['help', 'mutter', 'beg', 'weep', 'mutter', 'help', 'mad', 'beg'];
export const turnOf = (n) => TURNS[((n % TURNS.length) + TURNS.length) % TURNS.length];

// A number between 0 and 1 that is always the same for the same two: every phone hears the same one weep, and the dice of the fight are not touched.
export function lot(a, b) { let h = (Math.imul((a | 0) ^ 0x9e3779b9, 0x85ebca6b) ^ Math.imul((b | 0) + 0x7f4a7c15, 0xc2b2ae35)) >>> 0; h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d) >>> 0; h = Math.imul(h ^ (h >>> 12), 0x297a2d39) >>> 0; return ((h ^ (h >>> 15)) >>> 0) / 4294967296; }

export function throatOf(seed, id, { woman = false, frail = false, mass = 1, says = null } = {}) {
  let k = lot(seed, id) * 100, kind = 'moan'; if (mass < GREAT) for (const [n, all, weak] of KINDS) { k -= frail ? weak : all; if (k < 0) { kind = n; break; } }
  if (says) kind = says;                                                                                // the one who asks is not the one who strikes: he goes on
  return { kind, woman, pitch: lot(seed + 1, id), first: lot(seed + 2, id), low: mass >= GREAT ? 0.82 : 1, turned: false };
}
// What he says now: { family, rate, take } (take: null when any will do), or null for nothing. n: how many times he has been heard.
export function voices(t, what, n = 0) {
  let family = what, take = null;
  if (what === 'idle') { family = t.turned && HUMAN.has(t.kind) ? 'growl' : t.kind; const rest = BETWEEN[family]; if (rest && n % (WORDS.has(family) ? 3 : 2)) family = rest; if (family === 'cry' && t.woman) family = 'wail'; }
  else if (what === 'scream') family = t.woman ? 'shriek' : 'attack'; else if (what === 'attack') { if (t.woman) family = 'shriek'; } else if (what !== 'alert' && what !== 'death') return null;
  if (what !== 'idle') take = (size) => Math.floor(t.first * size + (n % OWN)) % size;
  const [a, b] = WORDS.has(family) ? (t.woman ? HERSPOKEN : SPOKEN) : HERS.has(family) ? (t.woman ? WOMAN : MAN) : t.woman ? UP : DOWN;
  return { family, rate: (a + (b - a) * t.pitch) * t.low, take, words: WORDS.has(family) };
}
