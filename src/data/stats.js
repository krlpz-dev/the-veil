import { BLADES } from '../anim/assets.js';
import { ITEMS, TRINKETS } from './items.js';
import { MEETS } from './meets.js';
import { worth } from './prices.js';
import { RELICS } from './relics.js';
import { MOVES, defOf, lastsOf } from './weapons.js';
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
  const w = t?.kind === 'weapon' && defOf(t);
  if (w) return [{ key: 'dmg', n: ten(blow(w), 0.42, 1.1) }, { key: 'speed', n: ten(Math.log(pace(w)), Math.log(1.6), Math.log(5.4)) }, { key: 'reach', n: ten(BLADES[t.id].blade[1], 0.3, 1.32) }, lasts(t, 160)];
  const r = t?.kind === 'relic' && RELICS[t.id], g = t?.kind === 'wear' ? GEAR[t.id] : r?.guard ? r : null, more = r ? SAID.filter((k) => r.gives?.[k]).map((k) => ({ key: k, by: Math.round((r.gives[k] - 1) * 100) })) : [];
  return g ? [{ key: 'guard', n: Math.min(10, Math.ceil(sum(g.guard) * 11.9 - 1e-6)) }, { key: 'weight', n: g.weight * 2, bad: true }, ...(t.kind === 'wear' && !g.worth ? [] : [lasts(t, 60)]), ...more] : more;
}

// What a remedy gives, in tenths of him: { life, breath, closes }. heal: how much more he gets out of it (growth.js). null: it is not one.
export function cureOf(t, heal = 1) { const o = t?.kind === 'item' && ITEMS[t.id]; return o ? { life: Math.min(10, Math.round(o.light * heal * 10)), breath: Math.round(o.breath * 10), closes: !!o.closes } : null; }

// The same thing in one line, for where several lie side by side: what changes most when it takes the place of his, never more than two of them, or none when it is as good. [{ key, by, good }]
//   null: it has no numbers, its words have to say it
const FIRST = { weapon: ['dmg', 'speed', 'reach'], wear: ['guard', 'weight', 'lasts'], relic: ['guard'] };
export function changes(t, his = null) {
  const l = FIRST[t.kind] ? statsOf(t) : [], old = his ? statsOf(his) : [], by = (k) => { const a = l.find((s) => s.key === k), b = old.find((s) => s.key === k); return a && Number.isFinite(a.n) && (!b || Number.isFinite(b.n)) ? { key: k, by: a.n - (b?.n || 0), good: a.n - (b?.n || 0) > 0 !== !!a.bad } : null; };
  const all = (FIRST[t.kind] || []).map(by).filter(Boolean); if (!all.length || (t.kind === 'relic' && RELICS[t.id].gives)) return null; const some = all.filter((o) => o.by);
  return t.kind === 'weapon' ? some.sort((a, b) => Math.abs(b.by) - Math.abs(a.by)).slice(0, 2) : some.slice(0, 1);
}

// What a small thing of no use is good for: what one gets for it, and whether somebody on the way would know it. null: it is not one, or it was asked for and is not for sale.
const KNOWN = new Set(Object.values(MEETS).map((m) => m.knows).filter(Boolean));
export function useOf(t) { return t?.kind === 'trinket' && !TRINKETS[t.id]?.quest ? { coins: worth(t), known: KNOWN.has(t.id) } : null; }
