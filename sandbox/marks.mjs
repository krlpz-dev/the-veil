import { chart, costs } from '../src/data/stigmata.js';
import { near } from '../src/game/stigmata.js';

// The cheapest marks first, as somebody would who wants many of them.
export const marksOf = (who, all) => { const c = chart(who), had = {}; for (;;) { const l = c.ids.filter((id) => (had[id] || 0) < c.at[id].mark.tiers.length && (had[id] || near(who, had, id))).map((id) => [costs(c.at[id], had[id] || 0), id]).sort((a, b) => a[0] - b[0]); if (!l.length || l[0][0] > all) return had; all -= l[0][0]; had[l[0][1]] = (had[l[0][1]] || 0) + 1; } };
