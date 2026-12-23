import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';
import { BARE, GEAR, ON } from '../data/wear.js';
import { ITEMS, TRINKETS } from '../data/items.js';
import { BONES, SPELLS } from '../data/spells.js';
import { inherit } from './keep.js';

// What he carries. There is little room.
//   held, rest                    the weapon in his hands, and another one that sleeps. He wakes with nothing in them
//   top, legs, cape               what covers him. Under it he always has his shirt and his rags: they are not things
//   brow, throat, hand, belt      one thing on each. Worn, it acts
//   spell0 .. spell2              what the black pages have left in him, with how many times it still answers (`uses`) and how long before it does (`wait`): magic.js. It cannot be put down
//   quick0 .. quick2              what his fingers find without looking: bandages, herbs, a flask, a black bone
//   bag0 .. bag5                  what is in the bag does nothing. It only weighs
//   ground0, ground1              at his feet while he looks at himself. What is still there when he gets up is not his any more
//   coins                         a number, not a thing
// A thing is { kind, id }. It is the same object wherever it goes: that is how the screen follows it. What does not last has `left`, the bodies it can still open; nothing there: it is whole (soundOf, src/data/weapons.js).
const row = (name, n) => Array.from({ length: n }, (_, i) => name + i);
export const ARMS = ['held', 'rest'], WORN = ['brow', 'throat', 'hand', 'belt'], SPELL = row('spell', 3), QUICK = row('quick', 3), BAG = row('bag', 6), GROUND = row('ground', 2);
export const HIS = [...ARMS, ...ON, ...WORN, ...SPELL, ...QUICK, ...BAG], PLACES = [...HIS, ...GROUND];
export const ROOM = 9, SLOW = 0.2;                     // what he carries without feeling it; each weight above that and his breath comes back this much later
const GIFT = 0.25, HEAVY = 0.08;                       // light the eye gives back for a thing, and for each of its weights

// Where each kind goes, the place it is made for first, and what it weighs.
export const KINDS = {
  weapon: { all: WEAPONS, fits: () => ARMS, weight: (w) => Math.round(w.weight * 2) },
  wear: { all: GEAR, fits: (g) => [g.on, ...BAG], weight: (g) => g.weight },
  relic: { all: RELICS, fits: (r) => [r.on, ...BAG], weight: (r) => r.weight },
  item: { all: ITEMS, fits: () => [...QUICK, ...BAG], weight: (i) => i.weight },
  trinket: { all: TRINKETS, fits: () => BAG, weight: () => 0 },
  bone: { all: BONES, fits: () => [...QUICK, ...BAG], weight: () => 0 },
  spell: { all: SPELLS, fits: () => SPELL, weight: () => 0 },
};
export const kindOf = (id) => Object.keys(KINDS).find((k) => Object.hasOwn(KINDS[k].all, id)) || null;
export const thing = (id, left) => { const kind = kindOf(id); return kind ? { kind, id, ...(left > 0 && { left }) } : null; };
export const weightOf = (t) => { const k = KINDS[t.kind]; return k.weight(k.all[t.id]); };
export const fits = (t) => { const k = KINDS[t.kind]; return k.fits(k.all[t.id]); };

export class Things {
  constructor(ctx) { this.ctx = ctx; this.reset(); }

  reset(from = inherit()) {
    this.at = {}; this.fresh = new Set(); this.coins = from.coins || 0;
    for (const p of PLACES) this.at[p] = null;
    if (from.weapon) this.at.held = thing(from.weapon);
    for (const p of ON) if (GEAR[from.wear[p]]?.worth) this.at[p] = thing(from.wear[p]);
    for (const p of WORN) if (from.worn[p]) this.at[p] = thing(from.worn[p]);
    BAG.forEach((p, i) => { if (from.bag[i]) this.at[p] = thing(from.bag[i]); });
    this.act();
  }

  get(p) { return this.at[p]; }
  where(t) { return PLACES.find((p) => this.at[p] === t) || null; }
  of(id) { return HIS.map((p) => this.at[p]).find((t) => t?.id === id) || null; }
  has(id) { return !!this.of(id); }
  // Every relic he has, worn or not.
  list() { return HIS.map((p) => this.at[p]).filter((t) => t?.kind === 'relic').map((t) => t.id); }
  get ground() { return GROUND.map((p) => this.at[p]).filter(Boolean); }
  // What is on him, and what is in his bag.
  get onHim() { return [...ARMS, ...ON, ...WORN].map((p) => this.at[p]).filter(Boolean); }
  get inBag() { return [...QUICK, ...BAG].map((p) => this.at[p]).filter(Boolean); }

  get weight() { let n = 0; for (const p of HIS) if (this.at[p]) n += weightOf(this.at[p]); return n; }
  get room() { return ROOM + (this.ctx.growth?.n.strength || 0); }
  // How fast his breath comes back under all this. 1: he does not feel it.
  get ease() { return 1 / (1 + SLOW * Math.max(0, this.weight - this.room)); }

  weigh(t) { return weightOf(t); }
  fits(t) { return fits(t); }
  // Whether a thing can lie there, whatever is there now. The eye takes everything, except the last weapon.
  may(t, p) {
    if (t.kind === 'spell') return SPELL.includes(p);
    const last = t === this.at.held && !this.at.rest;
    if (p === 'eye') return !last;
    if (GROUND.includes(p)) return !last || this.at[p]?.kind === 'weapon';
    return fits(t).includes(p);
  }

  // The three things he can do with something: have it on him or in his hands (equip), put it away (stow), let go of it (drop). Gives back the place it would go to.
  // null: it is already so, or it is not made for that. '': it could, and there is no room. false: his hands would be empty.
  goes(t, how) {
    if (t.kind === 'spell') return null; if (t === this.at.held && !this.at.rest && how !== 'equip') return false; const at = this.where(t), arm = t.kind === 'weapon', all = fits(t), away = arm ? ['rest'] : all.filter((p) => BAG.includes(p)), on = all.filter((p) => !away.includes(p)), free = (list) => list.find((p) => !this.at[p]);
    if (how === 'equip') return on.includes(at) ? null : free(on) || on[0] || null;
    if (how === 'stow') return away.includes(at) ? null : free(away) || (arm ? 'rest' : '');
    return GROUND.includes(at) ? null : free(GROUND) || '';
  }

  // From one place to another. What was there takes its place if it can, else it goes where there is room for it, else to the ground. What he picks up from the ground
  // pushes nothing down there as long as there is room for it on him. Once he has held a weapon his hands are never empty again: when he lets go of it, the other one is in them.
  // False: it cannot be, and nothing has moved.
  move(a, b) {
    const t = this.at[a], u = this.at[b]; if (!t || a === b || !this.may(t, b)) return false;
    const next = { ...this.at, [a]: null, [b]: t };
    if (u) { const free = (list) => list.find((p) => p !== b && !next[p]), to = (GROUND.includes(a) && free(fits(u))) || (this.may(u, a) ? a : free([...fits(u), ...GROUND])); if (!to) return false; next[to] = u; }
    if (!next.held && this.at.held) { if (!next.rest || next.rest === t) return false; next.held = next.rest; next.rest = null; }
    this.at = next; this.act(); this.ctx.bus.emit('things', { thing: t, place: b }); return true;
  }

  // A weapon goes to his hands, and the one he had goes to rest. He carries two: of three, he lets go of the one nobody made for this. When none of them is that, he has to choose.
  arm(t) {
    const { held, rest } = this.at, tool = (q) => WEAPONS[q.id].poor;
    if (held && rest) {
      const out = tool(rest) ? rest : held; if (tool(out)) this.ctx.hero.lays?.(out); else { const to = GROUND.find((p) => !this.at[p]); if (!to) return null; this.at[to] = out; }
      if (out === rest) this.at.rest = held;
    } else if (held) this.at.rest = held;
    this.at.held = t; return 'held';
  }
  // Something found. Worn if there is nothing there yet, else in the bag. how: what he has decided himself, equip or stow.
  // Gives back its place. When he has no room left something is on the ground, and he has to choose.
  accept(t, how = null) {
    const free = (list) => list.find((p) => !this.at[p]), arm = t.kind === 'weapon'; let p;
    if (arm && (how !== 'stow' || !this.at.held)) { p = this.arm(t); if (!p) return null; }
    else { p = free([...(arm ? ['rest'] : how === 'stow' ? BAG : fits(t)), ...(t.kind === 'spell' ? [] : GROUND)]); if (!p) return null; this.at[p] = t; }
    if (how === 'equip' && !arm) { const on = this.goes(t, how); if (on && this.move(p, on)) p = on; }
    this.fresh.add(t); this.act(); this.ctx.bus.emit('things', { thing: t, place: p, found: true }); return p;
  }
  // Coins. False when he has not so many.
  pay(n) { if (this.coins < n) return false; this.coins -= n; this.ctx.bus.emit('coins', { n: -n, all: this.coins }); return true; }
  earn(n) { this.coins += n; this.ctx.bus.emit('coins', { n, all: this.coins }); }

  // To the eye. It does not give things back. How much light it is worth; 0 when he cannot part with it.
  worth(t) { return GIFT + HEAVY * weightOf(t); }
  give(a) {
    const t = this.at[a]; if (!t || !this.may(t, 'eye')) return 0;
    this.at[a] = null; if (a === 'held') { this.at.held = this.at.rest; this.at.rest = null; }
    this.act(); const light = this.worth(t); this.ctx.bus.emit('given', { thing: t, light }); return light;
  }
  // It broke, on him, or it is used up.
  lose(what) { const t = typeof what === 'string' ? this.of(what) : what, p = t && this.where(t); if (!p) return false; this.at[p] = null; this.act(); return true; }
  // It broke in his hands. He has not let go of what is left of it yet: nobody acts on this before he does (hero.letGo).
  broke(t) { if (this.at.held !== t) return; t.left = 0; this.at.held = this.at.rest; this.at.rest = null; }
  // It broke, and what is left of it is another weapon. It is still the same thing.
  turns(t, id) { t.id = id; delete t.left; this.fresh.add(t); }
  // There are two places at his feet. What was in the first one is behind him now.
  sheds() { const t = this.at.ground0; this.at.ground0 = null; return t; }
  // He gets up. What lies at his feet.
  leave() { const o = this.ground; for (const p of GROUND) this.at[p] = null; return o; }

  // Only what is worn acts, only what is held strikes, and what covers him is seen.
  act() {
    const { relics, hero } = this.ctx, id = this.at.held?.id || null, rest = this.at.rest?.id || null;
    relics.wear(WORN.map((p) => this.at[p]?.id).filter(Boolean));
    if (hero.weapon !== id || !hero.weaponDef) { if (hero.body) hero.equip(id); else hero.weapon = id; } if (hero.second !== rest) hero.bear(rest);
    hero.wear?.(Object.fromEntries(ON.map((p) => [p, this.at[p]?.id || BARE[p]])));
  }
}
