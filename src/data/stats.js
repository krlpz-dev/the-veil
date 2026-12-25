import { BLADES } from '../anim/assets.js';
import { RELICS } from './relics.js';
import { MOVES, WEAPONS, lastsOf } from './weapons.js';
import { GEAR } from './wear.js';

// What a thing is worth, in ten notches, so that two of them can be told apart at a glance. More is better, except for the weight.
// Nothing is written by hand here: it is read from the numbers the game fights with, and follows them.
//   weapon   dmg: an ordinary blow   speed: how many of them in a second   reach: how far the end of it is from his hand   lasts: how many blows it can give
//   wear, and a relic one wears as iron   guard: what it keeps away, all parts of him together   weight: the breath it costs him to strike and to step aside   lasts: how many blows it can take
//   jewel    no notches: what it does is said in words, and by how much when that is a number
const SAID = ['dmg', 'window', 'answer', 'bite', 'heal', 'back', 'price', 'coins', 'force', 'power', 'far', 'skill', 'aside', 'mind', 'seen', 'sent'];
const ten = (v, a, b) => Math.max(1, Math.min(10, Math.round(1 + (9 * (v - a)) / (b - a)))), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const blow = (w) => w.dmg * mean(w.light.map((m) => MOVES[m].dmg)), pace = (w) => 1 / (w.wind + w.rest[1]), sum = (g) => Object.values(g || {}).reduce((a, b) => a + b, 0), hard = (n, most) => Math.max(1, Math.min(10, Math.round(Math.sqrt(n / most) * 10))), lasts = (t, most) => { const all = lastsOf(t); return !all ? { key: 'lasts', n: Infinity, of: Infinity } : { key: 'lasts', n: hard(t.left ?? all, most), of: hard(all, most) }; };

// [{ key, n, of }]   n: notches, 0..10. of: how many it had when it was whole. Infinity: it does not wear out. Nothing at all for what has no number.
export function statsOf(t) {
  const w = t?.kind === 'weapon' && WEAPONS[t.id];
  if (w) return [{ key: 'dmg', n: ten(blow(w), 0.42, 1.1) }, { key: 'speed', n: ten(Math.log(pace(w)), Math.log(1.6), Math.log(5.4)) }, { key: 'reach', n: ten(BLADES[t.id].blade[1], 0.3, 1.32) }, lasts(t, 160)];
  const r = t?.kind === 'relic' && RELICS[t.id], g = t?.kind === 'wear' ? GEAR[t.id] : r?.guard ? r : null, more = r ? SAID.filter((k) => r.gives?.[k]).map((k) => ({ key: k, by: Math.round((r.gives[k] - 1) * 100) })) : [];
  return g ? [{ key: 'guard', n: Math.min(10, Math.ceil(sum(g.guard) * 11.9 - 1e-6)) }, { key: 'weight', n: g.weight * 2, bad: true }, ...(t.kind === 'wear' && !g.worth ? [] : [lasts(t, 60)]), ...more] : more;
}
