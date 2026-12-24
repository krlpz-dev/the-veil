import { BLADES } from '../anim/assets.js';
import { RELICS } from './relics.js';
import { MOVES, WEAPONS } from './weapons.js';
import { GEAR } from './wear.js';

// What a thing is worth, in ten notches, so that two of them can be told apart at a glance. More is better, except for the weight.
// Nothing is written by hand here but LASTS: the rest is read from the numbers the game fights with, and follows them.
//   weapon   dmg: an ordinary blow   speed: how many of them in a second   reach: how far the end of it is from his hand   lasts: how many blows it can give
//   wear, and a relic one wears as iron   guard: what it keeps away, all parts of him together   weight: the breath it costs him to strike and to step aside   lasts: how many blows it can take
//   jewel    no notches: what it does is said in words, and by how much when that is a number
export const LASTS = {
  dague: 70, stylet: 60, coutelas: 90, courte: 110, epee: 100, crochue: 90, estoc: 80, fauchon: 120, longue: 110, espadon: 130, flamberge: 110, bourreau: 130,
  hache: 120, pic: 130, barbue: 130, bardiche: 130, masse: 160, etoile: 150, marteau: 160, lance: 80, epieu: 100, pertuisane: 100, vouge: 90, hallebarde: 110,
};
// Clothes, in blows received. What has no guard to lose is not in it.
export const WEARS = {
  hose: 12, breeches: 18, mantle: 12, cloak: 14, voile: 14, plumes: 14, hood: 18, fur: 20, loup: 26, jerkin: 24, gambeson: 22, coat: 22, boots: 24, epaule: 36,
  mail: 40, chausses: 40, coif: 40, scales: 44, greaves: 48, cuirass: 56, jambieres: 54, harnois: 60, chapel: 48, bassinet: 56, brassard: 24, boucle: 48,
};
export const lastsOf = (id) => WEAPONS[id]?.lasts || LASTS[id] || WEARS[id] || Infinity;         // what the Void has made does not wear out, and what has already broken neither
const SAID = ['dmg', 'window', 'answer', 'bite', 'heal', 'back', 'price', 'coins', 'force', 'power'];
const ten = (v, a, b) => Math.max(1, Math.min(10, Math.round(1 + (9 * (v - a)) / (b - a)))), mean = (l) => l.reduce((a, b) => a + b, 0) / l.length;
const blow = (w) => w.dmg * mean(w.light.map((m) => MOVES[m].dmg)), pace = (w) => 1 / (w.wind + w.rest[1]), sum = (g) => Object.values(g || {}).reduce((a, b) => a + b, 0), hard = (n, most) => Math.max(1, Math.min(10, Math.round(Math.sqrt(n / most) * 10))), lasts = (t, most) => { const all = lastsOf(t.id); return all === Infinity ? { key: 'lasts', n: all, of: all } : { key: 'lasts', n: hard(t.left ?? all, most), of: hard(all, most) }; };

// [{ key, n, of }]   n: notches, 0..10. of: how many it had when it was whole. Infinity: it does not wear out. Nothing at all for what has no number.
export function statsOf(t) {
  const w = t?.kind === 'weapon' && WEAPONS[t.id];
  if (w) return [{ key: 'dmg', n: ten(blow(w), 0.42, 1.1) }, { key: 'speed', n: ten(Math.log(pace(w)), Math.log(1.6), Math.log(5.4)) }, { key: 'reach', n: ten(BLADES[t.id].blade[1], 0.3, 1.32) }, lasts(t, 160)];
  const r = t?.kind === 'relic' && RELICS[t.id], g = t?.kind === 'wear' ? GEAR[t.id] : r?.guard ? r : null, more = r ? SAID.filter((k) => r.gives?.[k]).map((k) => ({ key: k, by: Math.round((r.gives[k] - 1) * 100) })) : [];
  return g ? [{ key: 'guard', n: Math.min(10, Math.ceil(sum(g.guard) * 11.9 - 1e-6)) }, { key: 'weight', n: g.weight * 2, bad: true }, ...(t.kind === 'wear' && !g.worth ? [] : [lasts(t, 60)]), ...more] : more;
}
