import { CARDS } from './cards.js';

// What stays of a survivor when he dies. Everything he carries is lost, but whoever gets up after him under the same name bears his marks: a chart of the body, one for each of them, on which one goes from one mark to the next.
//
// ---- how somebody has his chart: one entry in CHARTS, and nothing else. No entry: he is not in the menu.
//   arms     six lines that leave the middle, clockwise from the top. Five marks each, the nearest first: the 1st and the 2nd are plain, the 3rd changes the way he fights, the 4th is plain, the 5th is what one goes there for
//   gates    [right, left]: two marks between two lines, the dearest. They are his alone
//   bends    how each line curves, -1..1, so that no two charts look alike
//   own      the marks nobody else has: { id: mark }
//   In arms and gates: the name of a mark of PLAIN, of one of his own, or 'card.<id>' for a card of cards.js: he has it from his first breath, and each time it is raised he has the next version of it. The same name never twice in one chart.
// ---- a mark
//   art      its picture, public/assets/ui/cards/<art>.webp
//   tiers    what it does, once for each time it can be raised (three at most). Like those of a card: whatever is in ONE or NONE of growth.js multiplies or adds by itself (dmg, bite, life, coins, glow...). Any other name is a rule of its own, read in the code with growth.stigma('<id>')
//   n        the figure of each tier, for {n} in its line
// The words are in texts (STIGMATA.marks.<id>: name, line), those of a card are the card's own. The engine is src/game/stigmata.js, the screen src/ui/stigmata.js, and tests/stigmata.test.js says what a new chart has forgotten.
export const PLAIN = {
  // ---- strength
  force: { art: 'epee', tiers: [{ dmg: 1.04 }, { dmg: 1.08 }, { dmg: 1.12 }], n: [4, 8, 12] },
  poigne: { art: 's_palm', tiers: [{ load: 0.9 }, { load: 0.8 }, { load: 0.7 }], n: [10, 20, 30] },
  carrure: { art: 's_ribs', tiers: [{ room: 1 }, { room: 2 }, { room: 3 }], n: [1, 2, 3] },
  // ---- dexterity
  main: { art: 'dexterity', tiers: [{ skill: 1.03 }, { skill: 1.06 }, { skill: 1.1 }], n: [3, 6, 10] },
  esquive: { art: 's_ankle', tiers: [{ aside: 0.9 }, { aside: 0.8 }, { aside: 0.7 }], n: [10, 20, 30] },
  garde: { art: 's_finger', tiers: [{ window: 1.1 }, { window: 1.2 }, { window: 1.3 }], n: [10, 20, 30] },
  // ---- breath
  poumons: { art: 's_lung', tiers: [{ lungs: 0.95 }, { lungs: 0.9 }, { lungs: 0.85 }], n: [5, 10, 15] },
  reprise: { art: 'whistle', tiers: [{ back: 1.1 }, { back: 1.2 }, { back: 1.3 }], n: [10, 20, 30] },
  fond: { art: 's_belly', tiers: [{ empty: 0.75 }, { empty: 0.5 }], n: [25, 50] },
  // ---- endurance
  vie: { art: 's_heart', tiers: [{ life: 0.06 }, { life: 0.12 }, { life: 0.18 }], n: [6, 12, 18] },
  cuir: { art: 'scales', tiers: [{ bite: 0.96 }, { bite: 0.92 }, { bite: 0.88 }], n: [4, 8, 12] },
  baume: { art: 'herbs', tiers: [{ heal: 1.1 }, { heal: 1.2 }, { heal: 1.3 }], n: [10, 20, 30] },
  cierge: { art: 'candle', tiers: [{ light: 1.1 }, { light: 1.2 }, { light: 1.3 }], n: [10, 20, 30] },
  // ---- stealth
  ombre: { art: 'hood', tiers: [{ seen: 0.94 }, { seen: 0.88 }, { seen: 0.82 }], n: [6, 12, 18] },
  surprise: { art: 'dague', tiers: [{ sly: 1.1 }, { sly: 1.2 }, { sly: 1.3 }], n: [10, 20, 30] },
  flair: { art: 'spectacles', tiers: [{ finds: 1.25 }, { finds: 1.5 }], n: [25, 50] },
  // ---- the void
  encre: { art: 'remous', tiers: [{ power: 1.07 }, { power: 1.14 }, { power: 1.2 }], n: [7, 14, 20] },
  rappel: { art: 'meche', tiers: [{ wait: 0.93 }, { wait: 0.86 }, { wait: 0.8 }], n: [7, 14, 20] },
  moelle: { art: 'os_noir', tiers: [{ bones: 1.15 }, { bones: 1.3 }], n: [15, 30] },
  // ---- fortune
  bourse: { art: 'coins', tiers: [{ coins: 1.15 }, { coins: 1.3 }, { coins: 1.5 }], n: [15, 30, 50] },
  vestiges: { art: 'embers', tiers: [{ glow: 1.1 }, { glow: 1.2 }, { glow: 1.3 }], n: [10, 20, 30] },
  chance: { art: 'horse', tiers: [{ luck: 1 }, { luck: 2 }], n: [2, 4] },
};

export const CHARTS = {
  // Nobody knows who he was, and he makes do with what he finds.
  vagabond: {
    arms: [
      ['bourse', 'chance', 'card.dice', 'vestiges', 'aubaine'],
      ['force', 'poigne', 'card.woodcutter', 'fortune', 'card.harvest'],
      ['vie', 'cuir', 'card.fang', 'baume', 'card.doll'],
      ['ombre', 'surprise', 'card.behind', 'flair', 'card.vanish'],
      ['poumons', 'reprise', 'card.dash', 'fond', 'card.lid'],
      ['main', 'esquive', 'card.riposte', 'garde', 'card.hip'],
    ],
    gates: ['gisant', 'memoire'],
    bends: [0.35, 0.3, -0.3, 0.35, 0.3, -0.3],
    own: {
      aubaine: { art: 'sac', tiers: [{ made: 2 }, { made: 3 }] },                      // the weapon in his first chest is at least this well made (rank.js)
      fortune: { art: 'hachette', tiers: [{ poor: 1.1 }, { poor: 1.2 }, { poor: 1.3 }], n: [10, 20, 30] },
      gisant: { art: 'patience', tiers: [{ left: 0.25, lost: 5 }] },                   // once in a life: what he has left, and how many seconds they take him for dead
      memoire: { art: 'tally', tiers: [{ cards: 1 }] },
    },
  },
};

// ---- the chart itself: where everything is, and what leads to what
// What it costs, by how far from the middle, and as many times that as it has been raised. The gates come last.
export const PRICES = [5, 8, 15, 12, 40], GATE = 60, HEART = 'heart';
const ENDS = [[0, -1], [1, -0.62], [1, 0.62], [0, 1], [-1, 0.62], [-1, -0.62]], ALONG = [0.27, 0.46, 0.64, 0.82, 1], BEND = 0.13;
const charts = new Map();
// { at: { id: { id, mark, arm, ring, x, y, price, to: [ids] } }, ids, lines: [[id, id]] }, x and y between -1 and 1. null: he has none.
export function chart(who) {
  if (charts.has(who)) return charts.get(who); const c = CHARTS[who]; if (!c) return null;
  const at = {}, lines = [], ties = (a, b) => { lines.push([a, b]); at[a].to.push(b); at[b].to.push(a); };
  const find = (id) => { const card = id.startsWith('card.') ? CARDS[id.slice(5)] : null; return card ? { art: card.art, tiers: card.tiers, card: id.slice(5) } : c.own?.[id] || PLAIN[id]; };
  const puts = (id, arm, ring, x, y, price) => { if (at[id] || !find(id)) throw new Error(`${who}: ${id}`); at[id] = { id, mark: find(id), arm, ring, x, y, price, to: [] }; };
  at[HEART] = { id: HEART, x: 0, y: 0, to: [] };
  c.arms.forEach((ids, a) => { const [ex, ey] = ENDS[a], b = (c.bends?.[a] || 0) * BEND; ids.forEach((id, r) => { const f = ALONG[r], s = Math.sin(Math.PI * f) * b; puts(id, a, r, ex * f - ey * s, ey * f + ex * s, PRICES[r]); ties(r ? ids[r - 1] : HEART, id); }); });
  for (const r of [1, 3]) c.arms.forEach((ids, a) => ties(ids[r], c.arms[(a + 1) % c.arms.length][r]));
  c.gates.forEach((id, i) => { const l = i ? [5, 4] : [1, 2]; puts(id, l[0], 5, i ? -1 : 1, 0, GATE); for (const a of l) ties(c.arms[a][3], id); });
  const out = { at, lines, ids: Object.keys(at).filter((id) => id !== HEART) }; charts.set(who, out); return out;
}
// How much it takes to raise it once more, when it has been raised n times already.
export const costs = (spot, n) => spot.price * (n + 1);
