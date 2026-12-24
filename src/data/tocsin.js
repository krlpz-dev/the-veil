// Who comes when somebody rings the bell of the burnt village (src/game/bell.js). Only those who lived there: nothing of the Void.
// A line is a wave. '|' : from another side. ' : one of a crowd, it falls at the first blow. sonneur: he who rang it before, stronger than the others, and what he had is worth it.
export const WAVES = [
  "frais frais_f'",
  "gueux' frais' frais_f'",
  "frais frais_f' | moignon' frais'",
  "bouclier gueux' | frais_f' frais' frais'",
  "frais' frais' frais_f' | gueux frais_f' frais' | moignon' frais'",
  "sonneur bouclier | gueux' frais' | frais_f' frais'",
];
export const CALM = [5, 5], LATE = 26;                                          // seconds between the bell and the first of them; between the last one of a wave and the next wave; a wave does not wait longer than that for the one before
export const RINGER = { hp: 3.4, weapon: 'faux' };                                // what he lasts; what he holds
const TOOLS = ['serpe', 'gourdin', 'fourche', 'beche', 'troncon', 'serpe'], PLAIN = ["frais'", "frais_f'", "gueux'"];
const EVEN = 6, HARDER = 0.11, EASIER = 0.16, MORE = 0.4;                          // how hard it looks at him (1..9) when they are as written; how many of the crowd are whole above that, how many of the others are not below; for each one more of them who play: how many more dead

// The wave n (from 0) as squads: lists of { type, weak, weapon?, hp?, rings? }. r: a generator. level: 1..9. others: how many more of them play. all: other waves than these (src/data/digs.js).
export function wave(n, r, level = EVEN, others = 0, all = WAVES) {
  return all[n].split('|').map((s) => {
    const l = s.trim().split(/\s+/), more = Math.round(l.length * MORE * others) + (n > 1 && r.chance((level - EVEN - 1) * 0.12) ? 1 : 0); for (let i = 0; i < more; i++) l.push(r.pick(PLAIN));
    return l.map((w) => {
      let weak = w.endsWith("'"); const name = weak ? w.slice(0, -1) : w; if (name === 'sonneur') return { type: 'gueux', weak: false, weapon: RINGER.weapon, hp: RINGER.hp * (1 + 0.5 * others), rings: true };
      if (weak ? r.chance((level - EVEN) * HARDER) : r.chance((EVEN - level) * EASIER)) weak = !weak; return { type: name, weak, ...(name === 'gueux' && { weapon: r.pick(TOOLS) }) };
    });
  });
}
