import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';
import { inherit } from './keep.js';

// What he carries. There is little room.
//   held, rest                    the weapon in his hands, and another one that sleeps
//   brow, throat, hand, belt      one thing on each. Worn, it acts
//   bag0 .. bag3                  what is in the bag does nothing. It only weighs
//   ground0, ground1              at his feet while he looks at himself. What is still there when he gets up is not his any more
// A thing is { kind: 'weapon' | 'relic', id }. It is the same object wherever it goes: that is how the screen follows it.
export const ARMS = ['held', 'rest'], WORN = ['brow', 'throat', 'hand', 'belt'], BAG = ['bag0', 'bag1', 'bag2', 'bag3'], GROUND = ['ground0', 'ground1'];
export const PLACES = [...ARMS, ...WORN, ...BAG, ...GROUND];
const HIS = [...ARMS, ...WORN, ...BAG];
export const ROOM = 7, SLOW = 0.2;                     // what he carries without feeling it; each weight above that and his breath comes back this much later
const GIFT = 0.25, HEAVY = 0.08;                       // light the eye gives back for a thing, and for each of its weights

export const weightOf = (t) => (t.kind === 'weapon' ? Math.round(WEAPONS[t.id].weight * 2) : RELICS[t.id].weight);

export class Things {
  constructor(ctx) { this.ctx = ctx; this.reset(); }

  reset(from = inherit()) {
    const relic = (id) => (id ? { kind: 'relic', id } : null); this.at = {}; this.fresh = new Set();
    for (const p of PLACES) this.at[p] = null;
    this.at.held = { kind: 'weapon', id: from.weapon }; for (const p of WORN) this.at[p] = relic(from.worn[p]); BAG.forEach((p, i) => { this.at[p] = relic(from.bag[i]); });
    this.act();
  }

  get(p) { return this.at[p]; }
  where(t) { return PLACES.find((p) => this.at[p] === t) || null; }
  of(id) { return HIS.map((p) => this.at[p]).find((t) => t?.id === id) || null; }
  has(id) { return !!this.of(id); }
  // Every relic he has, worn or not.
  list() { return [...WORN, ...BAG].map((p) => this.at[p]?.id).filter(Boolean); }
  get ground() { return GROUND.map((p) => this.at[p]).filter(Boolean); }

  get weight() { let n = 0; for (const p of HIS) if (this.at[p]) n += weightOf(this.at[p]); return n; }
  get room() { return ROOM + (this.ctx.growth?.n.strength || 0); }
  // How fast his breath comes back under all this. 1: he does not feel it.
  get ease() { return 1 / (1 + SLOW * Math.max(0, this.weight - this.room)); }

  weigh(t) { return weightOf(t); }
  // Whether a thing can lie there, whatever is there now. The eye takes everything, except the last weapon.
  may(t, p) {
    if (p === 'eye') return t !== this.at.held || !!this.at.rest;
    if (GROUND.includes(p)) return t !== this.at.held || !!this.at.rest || this.at[p]?.kind === 'weapon';
    if (t.kind === 'weapon') return ARMS.includes(p);
    return BAG.includes(p) || RELICS[t.id].on === p;
  }

  // From one place to another. What was there takes its place if it can, else it goes to the bag, else to the ground. His hands are never empty:
  // when he lets go of a weapon, the other one is in them. False: it cannot be, and nothing has moved.
  move(a, b) {
    const t = this.at[a], u = this.at[b]; if (!t || a === b || !this.may(t, b)) return false;
    const next = { ...this.at, [a]: null, [b]: t };
    if (u) { const to = this.may(u, a) ? a : [...(u.kind === 'weapon' ? ['rest'] : BAG), ...GROUND].find((p) => !next[p]); if (!to) return false; next[to] = u; }
    if (!next.held) { if (!next.rest || next.rest === t) return false; next.held = next.rest; next.rest = null; }
    this.at = next; this.act(); this.ctx.bus.emit('things', { thing: t, place: b }); return true;
  }

  // Something found. Worn if there is nothing there yet, else in the bag; a weapon goes to his hands, and the one he had goes to rest.
  // Gives back its place. When he has no room left something is on the ground, and he has to choose.
  accept(t) {
    const free = (list) => list.find((p) => !this.at[p]); let p;
    if (t.kind === 'weapon') { const to = free(['rest', ...GROUND]); if (!to) return null; this.at[to] = this.at.held; this.at[(p = 'held')] = t; }
    else { p = free([RELICS[t.id].on, ...BAG, ...GROUND]); if (!p) return null; this.at[p] = t; }
    this.fresh.add(t); this.act(); this.ctx.bus.emit('things', { thing: t, place: p, found: true }); return p;
  }

  // To the eye. It does not give things back. How much light it is worth; 0 when he cannot part with it.
  worth(t) { return GIFT + HEAVY * weightOf(t); }
  give(a) {
    const t = this.at[a]; if (!t || (a === 'held' && !this.at.rest)) return 0;
    this.at[a] = null; if (a === 'held') { this.at.held = this.at.rest; this.at.rest = null; }
    this.act(); const light = this.worth(t); this.ctx.bus.emit('given', { thing: t, light }); return light;
  }
  // It broke, on him.
  lose(id) { const t = this.of(id); if (!t) return false; this.at[this.where(t)] = null; this.act(); return true; }
  // He gets up. What lies at his feet.
  leave() { const o = this.ground; for (const p of GROUND) this.at[p] = null; return o; }

  // Only what is worn acts, and only what is held strikes.
  act() {
    const { relics, hero } = this.ctx, id = this.at.held.id;
    relics.wear(WORN.map((p) => this.at[p]?.id).filter(Boolean));
    const rest = this.at.rest?.id || null; if (hero.weapon !== id || !hero.weaponDef) { if (hero.body) hero.equip(id); else hero.weapon = id; } if (hero.second !== rest) hero.bear(rest);
  }
}
