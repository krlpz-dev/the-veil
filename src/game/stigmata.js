import { CARDS } from '../data/cards.js';
import { CHARTS, HEART, chart, costs } from '../data/stigmata.js';
import { held } from '../data/graces.js';

// The marks of each survivor (src/data/stigmata.js), as the profile keeps them. Two phones of the same man are put together by taking the larger of two figures: so nothing here ever goes down, and what is given back is counted apart.
//   up.<who>.<id>, dn.<who>.<id>     how many times it has been raised, and how many of those have been taken back
//   paid.<who>, back.<who>           what it has cost, and what of that has come back. glow_out and glow_back are the same for all of them together (held of graces.js)
//   tops: up_at.<who>                when he was raised last: he is always among those who sleep there (asleep of survivors.js)
const raw = (p, who, id) => Math.max(0, p.sum(`up.${who}.${id}`) - p.sum(`dn.${who}.${id}`));
// { id: how many times }, of those he has.
export function ranks(p, who) { const c = chart(who), out = {}; if (c && p) for (const id of c.ids) { const n = Math.min(c.at[id].mark.tiers.length, raw(p, who, id)); if (n) out[id] = n; } return out; }
export const level = (had) => Object.values(had).reduce((a, b) => a + b, 0);
// What it does when it has been raised n times. null: it has not.
export const tier = (who, id, n) => (n ? chart(who)?.at[id]?.mark.tiers[n - 1] ?? null : null);
// One goes from the middle outwards: a mark can be raised once one of those next to it has been.
export const near = (who, had, id) => chart(who).at[id].to.some((q) => q === HEART || had[q] > 0);
// What stands in the way: 'full', 'far', 'dear', or null when it can be raised.
export function stops(p, who, id, had = ranks(p, who)) { const s = chart(who).at[id], n = had[id] || 0; return n >= s.mark.tiers.length ? 'full' : !n && !near(who, had, id) ? 'far' : costs(s, n) > held(p) ? 'dear' : null; }
export function raise(p, who, id, now = Date.now()) {
  const had = ranks(p, who); if (stops(p, who, id, had)) return false; const n = costs(chart(who).at[id], had[id] || 0);
  p.add(`up.${who}.${id}`); p.add('paid.' + who, n); p.add('glow_out', n); p.add('raised'); p.most('up_at.' + who, now); p.save(); return true;
}
// How much would come back, and all of it does. What he has now goes with it.
export const worth = (p, who) => Math.max(0, p.sum('paid.' + who) - p.sum('back.' + who));
export function clears(p, who) { const n = worth(p, who); for (const id of chart(who).ids) p.add(`dn.${who}.${id}`, raw(p, who, id)); p.add('back.' + who, n); p.add('glow_back', n); p.save(); return n; }
// Is there anything he could raise tonight?
export const could = (p, who) => { const had = ranks(p, who); return chart(who).ids.some((id) => !stops(p, who, id, had)); };
export const CHARTED = Object.keys(CHARTS);
// The cards he has from his first breath: [[id, which version]].
export const dealt = (had) => Object.entries(had).filter(([id]) => id.startsWith('card.') && CARDS[id.slice(5)]).map(([id, n]) => [id.slice(5), n]);
