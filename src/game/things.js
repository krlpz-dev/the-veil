import { RELICS } from '../data/relics.js';
import { marked } from '../data/forged.js';
import { WEAPONS, defOf, lastsOf, makeOf, varies } from '../data/weapons.js';
import { BARE, COVERS, GEAR, ON, covers } from '../data/wear.js';
import { BREWS, ITEMS, LAID, PIECES, TRINKETS, VESSELS } from '../data/items.js';
import { BONES, SPELLS } from '../data/spells.js';
import { voidOf } from '../data/taint.js';
import { hash, makeRng } from '../core/rng.js';
import { inherit } from './keep.js';

// What he carries. There is little room.
//   held, rest                    the weapon in his hands, and another one that sleeps. He wakes with nothing in them
//   top, legs, cape               what covers him. Under it he always has his shirt and his rags: they are not things
//   brow, throat, hand, belt      one thing on each. Worn, it acts
//   spell0 .. spell2              what the black pages have left in him, with how long before it answers again (`wait`): magic.js. It cannot be put down
//   quick0 .. quick2              what his fingers find without looking: bandages, herbs, a flask, a black bone
//   bag0 .. bag5                  what is in the bag does nothing. It only weighs
//   coins                         a number, not a thing
// What makes a fire lies in the bag piece by piece. With the last one it is a campfire, and that goes where his fingers find it.
// A thing is { kind, id }. It is the same object wherever it goes: that is how the screen follows it. What does not last has `left`, the blows it can still give, or take when it covers him; nothing there: it is whole (soundOf, src/data/weapons.js). A weapon or a garment has `make`, how well it is made (defOf, there too).
// A cape that has been in a breach is `black` (rift.js, VEILED in src/data/wear.js).
const row = (name, n) => Array.from({ length: n }, (_, i) => name + i);
export const ARMS = ['held', 'rest'], WORN = ['brow', 'throat', 'hand', 'belt'], SPELL = row('spell', 3), QUICK = row('quick', 3), BAG = row('bag', 6);
export const PLACES = [...ARMS, ...ON, ...WORN, ...SPELL, ...QUICK, ...BAG];
export const ROOM = 9, SLOW = 0.2;                     // what he carries without feeling it; each weight above that and his breath comes back this much later

// Where each kind goes, the place it is made for first, and what it weighs.
export const KINDS = {
  weapon: { all: WEAPONS, fits: () => ARMS, weight: (w) => Math.round(w.weight * 2) },
  wear: { all: GEAR, fits: (g) => [g.on, ...BAG], weight: (g) => g.weight },
  relic: { all: RELICS, fits: (r) => [r.on, ...BAG], weight: (r) => r.weight },
  item: { all: ITEMS, fits: () => [...QUICK, ...BAG], weight: (i) => i.weight },
  trinket: { all: TRINKETS, fits: () => BAG, weight: () => 0 },
  vessel: { all: VESSELS, fits: () => BAG, weight: (v) => v.weight },
  piece: { all: PIECES, fits: () => BAG, weight: (p) => p.weight },
  fire: { all: LAID, fits: () => [...QUICK, ...BAG], weight: (f) => f.weight },
  bone: { all: BONES, fits: () => [...QUICK, ...BAG], weight: () => 0 },
  spell: { all: SPELLS, fits: () => SPELL, weight: () => 0 },
};
export const kindOf = (id) => Object.keys(KINDS).find((k) => Object.hasOwn(KINDS[k].all, id)) || null;
export const thing = (id, left, make) => { const kind = kindOf(id); return kind ? { kind, id, ...(left > 0 && { left }), ...(make >= 1 && make <= 3 && varies(id) && { make }) } : null; };
// One word for a thing and how well it is made, when only words can be sent or kept: 'epee:3'. again() reads it.
export const named = (t) => (t.make ? `${t.id}:${t.make}` : t.id);
// The same, as somebody one has been has left it (keep.js).
export const again = (name, { left = {}, black = [], made = {} } = {}) => { const [id, make] = name.split(':'), t = thing(id, left[id], +make || made[id]); return t && black.includes(id) ? { ...t, black: true } : t; };
// Of all that somebody one has been had, the one thing he still has when he is put down: always the same for the same body, on every phone. Something to hold or to wear rather than a bandage; his shirt is not a thing. No coins: nothing heaps up from one life to the next. has(id): what he has again already, when he is alone, would be nothing to him.
export function keepsake(b, has = null) {
  const from = (l, where) => (l || []).filter((id) => kindOf(id) && GEAR[id]?.worth !== 0 && !has?.(id)).map((id) => ({ id, where })), all = [...from(b.on, 'on'), ...from(b.bag, 'bag')], good = all.filter((q) => ['weapon', 'wear', 'relic'].includes(kindOf(q.id))), l = good.length ? good : all;
  const one = l.length ? makeRng(hash((b.t || 0) >>> 0, b.n || 0, 409)).pick(l) : null; return { ...b, on: one?.where === 'on' ? [one.id] : [], bag: one?.where === 'bag' ? [one.id] : [], coins: 0 };
}
export const weightOf = (t) => { const k = KINDS[t.kind]; return k.weight(k.all[t.id]); };
// A cape with a face of its own, the iron mask under the crepe or the head of the wolf, leaves no room for a helmet or for another mask. A circle, an earring or a lock of hair goes under anything.
export const masks = (t) => t?.kind === 'wear' && GEAR[t.id].on === 'cape' && !!GEAR[t.id].hides, helmet = (t) => t?.kind === 'relic' && RELICS[t.id].on === 'brow' && !!RELICS[t.id].iron && !RELICS[t.id].iron.includes('hoop');
const clash = (at) => masks(at.cape) && helmet(at.brow);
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
    this.parts(); this.act();
  }

  // A life that begins, or one he comes back to, with a helmet under a cape that leaves no room for it: the helmet goes into his bag.
  parts() { const p = clash(this.at) && BAG.find((q) => !this.at[q]); if (p) { this.at[p] = this.at.brow; this.at.brow = null; } }

  get(p) { return this.at[p]; }
  where(t) { return PLACES.find((p) => this.at[p] === t) || null; }
  of(id) { return PLACES.map((p) => this.at[p]).find((t) => t?.id === id) || null; }
  has(id) { return !!this.of(id); }
  // Every relic he has, worn or not.
  list() { return PLACES.map((p) => this.at[p]).filter((t) => t?.kind === 'relic').map((t) => t.id); }
  // Is he under black cloth?
  get black() { return !!this.at.cape?.black; }
  // taint: how much of the Void there is in what he holds and wears (src/data/taint.js). What is in his bag, or asleep on his back, does nothing.
  // What is on him, and what is in his bag.
  get onHim() { return [...ARMS, ...ON, ...WORN].map((p) => this.at[p]).filter(Boolean); }
  get inBag() { return [...QUICK, ...BAG].map((p) => this.at[p]).filter(Boolean); }

  get weight() { let n = 0; for (const p of PLACES) if (this.at[p]) n += weightOf(this.at[p]); return n; }
  get room() { return ROOM + (this.ctx.growth?.room || 0); }
  // How fast his breath comes back under all this. 1: he does not feel it.
  get ease() { return 1 / (1 + SLOW * Math.max(0, this.weight - this.room)); }

  // A blow has landed there: everything that covers that part of him has taken some of it. Gives back what is not worth wearing any more, and he has it no longer.
  wears(seg) {
    const gone = []; for (const p of [...ON, ...WORN]) { const t = this.at[p], n = lastsOf(t), g = n && KINDS[t.kind].all[t.id].guard; if (!g || !Object.keys(g).some((k) => COVERS[k].includes(seg))) continue; t.left = (t.left ?? n) - 1; if (t.left <= 0) gone.push(t); }
    for (const t of gone) this.lose(t); return gone;
  }
  // By a fire he mends all that he has. Gives back how many things were in need of it.
  mends() { let n = 0; for (const p of PLACES) if (lastsOf(this.at[p]) && this.at[p].left !== undefined) { delete this.at[p].left; n++; } return n; }

  weigh(t) { return weightOf(t); }
  // forbids(t): what he has sworn not to wear can only lie in his bag, and what he has sworn not to hold he leaves (oaths.js).
  fits(t) { const l = fits(t); return !this.forbids?.(t) && !this.covered(t) ? l : t.kind === 'weapon' ? [] : l.filter((p) => BAG.includes(p)); }
  // A helmet, while his cape leaves no room for it: it can only lie in his bag.
  covered(t) { return helmet(t) && masks(this.at.cape); }
  // What never goes on him by itself: a black cape, and one that would take his helmet off.
  shy(t) { return !!t.black || (masks(t) && helmet(this.at.brow)); }
  // Whether a thing can lie there, whatever is there now.
  may(t, p) { return this.fits(t).includes(p); }

  // What he can do with something: have it on him or in his hands (equip), or put it away (stow). Gives back the place it would go to.
  // null: it is already so, or it is not made for that. '': it could, and there is no room. false: his hands would be empty.
  goes(t, how) {
    if (t.kind === 'spell') return null; if (t === this.at.held && !this.at.rest && how !== 'equip') return false; const at = this.where(t), arm = t.kind === 'weapon', all = this.fits(t), away = arm ? ['rest'] : all.filter((p) => BAG.includes(p)), on = all.filter((p) => !away.includes(p)), free = (list) => list.find((p) => !this.at[p]);
    if (how === 'equip' && masks(t) && at !== 'cape' && helmet(this.at.brow) && !free(BAG) && (this.at.cape || !BAG.includes(at))) return '';          // his helmet would have nowhere to go
    if (how === 'equip') return on.includes(at) ? null : free(on) || on[0] || null;
    return away.includes(at) ? null : free(away) || (arm ? 'rest' : '');
  }

  // He lets go of it. Gives it back, or null when his hands would be empty: once he has held a weapon they never are.
  lets(t) { return t.kind !== 'spell' && !(t === this.at.held && !this.at.rest); }
  drops(p) { const t = this.at[p]; if (!t || !this.lets(t)) return null; this.at[p] = null; if (p === 'held') { this.at.held = this.at.rest; this.at.rest = null; } this.act(); this.ctx.bus.emit('things', { thing: t, place: null }); return t; }

  // From one place to another. What was there takes its place if it can, else it goes where there is room for it. Once he has held a weapon his hands are never empty again: when he puts it away, the other one is in them.
  // False: it cannot be, and nothing has moved.
  move(a, b) {
    const t = this.at[a], u = this.at[b]; if (!t || a === b || !this.may(t, b)) return false;
    const next = { ...this.at, [a]: null, [b]: t };
    if (u) { const to = this.may(u, a) ? a : this.fits(u).find((p) => p !== b && !next[p]); if (!to) return false; next[to] = u; }
    if (!next.held && this.at.held) { if (!next.rest || next.rest === t) return false; next.held = next.rest; next.rest = null; }
    if (clash(next) && !clash(this.at)) { const to = BAG.find((p) => !next[p]); if (!to) return false; next[to] = next.brow; next.brow = null; }          // he takes his helmet off for it
    this.at = next; this.act(); this.ctx.bus.emit('things', { thing: t, place: b }); return true;
  }

  // Where something would go if he took it: { place, out }. A garment that is better than the one he has on, or the same better made, goes over him, and the other one into his bag. He carries two weapons: out is the one he lets go of
  // for a third: the same one less well made, or a tool nobody made for this if he has one, else the one on his back. A black cape stays on him until he takes it off himself, and never goes on him by itself. Nothing that comes out of the Void takes the place of what he has on. null: he has no room left.
  finds(t) {
    const all = this.whole(t); if (all) return { place: QUICK.find((p) => !this.at[p]) || this.where(all.of[0]), out: null, all };
    if (t.kind === 'weapon' && this.forbids?.(t)) return null;
    if (t.kind === 'weapon') { const { held, rest } = this.at, tool = (q) => WEAPONS[q.id].poor, less = [rest, held].find((q) => q && q.id === t.id && makeOf(q) < makeOf(t)); return { place: 'held', out: held && rest ? less || (tool(rest) || !tool(held) ? rest : held) : null }; }
    const place = this.fits(t).find((p) => !this.at[p] && !(this.shy(t) && p === 'cape')); if (!place) return null; const on = t.kind === 'wear' && !this.shy(t) && GEAR[t.id].on, his = on && !this.forbids?.(t) && this.at[on]; return { place: his && !his.black && !voidOf(t.id) && (GEAR[t.id].worth > GEAR[his.id].worth || (t.id === his.id && makeOf(t) > makeOf(his))) ? on : place, out: null };
  }
  // What he has now where this one would go, to compare the two. null: nothing like it.
  beside(t) { const p = t.kind === 'weapon' ? 'held' : t.kind === 'wear' ? GEAR[t.id].on : this.fits(t).find((q) => this.at[q] && !/^(bag|quick)/.test(q)), o = p && this.at[p]; return o && o !== t && o.kind === t.kind ? o : null; }
  // The last piece of something: { id, of }, what they make together and the others, where they lie. null: something is still missing.
  whole(t) { if (t.kind !== 'piece') return null; for (const id in LAID) { const l = LAID[id].of, of = l.filter((q) => q !== t.id).map((q) => this.of(q)); if (l.includes(t.id) && of.every(Boolean)) return { id, of }; } return null; }
  // Everything it takes to brew this, as it lies on him: the things themselves. null: something is still missing.
  brews(id, takes = BREWS[id].of) { const all = [...QUICK, ...BAG].map((p) => this.at[p]), of = []; for (const need of takes) { const t = all.find((q) => q?.id === need && !of.includes(q)); if (!t) return null; of.push(t); } return of; }
  // They become one thing, which goes where his fingers find it. Gives back its place, or null: nothing has moved.
  brew(id, takes) {
    const of = this.brews(id, takes); if (!of) return null; const { at } = this, made = thing(id), first = this.where(of[0]); for (const q of of) { at[this.where(q)] = null; this.fresh.delete(q); } const place = QUICK.find((p) => !at[p]) || first;
    at[place] = made; this.fresh.add(made); this.act(); this.ctx.bus.emit('things', { thing: made, place, found: true }); return place;
  }
  // What it could take the place of when there is no room left for it, the likeliest first: he chooses one of them. A third weapon is for one of the two he carries, unless one of them is the same less well made: that one goes by itself.
  // Empty: there is room, or it cannot be his at all.
  swaps(t) {
    if (t.kind === 'spell') return []; const f = this.finds(t), { held, rest } = this.at; if (t.kind === 'weapon') return f?.out && !(f.out.id === t.id && makeOf(f.out) < makeOf(t)) ? [f.out, f.out === rest ? held : rest] : [];
    return f ? [] : this.fits(t).filter((p) => this.at[p] && !(this.shy(t) && p === 'cape')).map((p) => this.at[p]);
  }
  // It is his. Gives back its place, or null: no room, and nothing has moved. give: the one of those (swaps) it takes the place of. He has it no longer, and whoever asked says where it goes; only a weapon falls by itself.
  accept(t, give = null) {
    if (give && !this.swaps(t).includes(give)) return null; let f = this.finds(t); if (give && t.kind === 'weapon') f = { ...f, out: give }; else if (give) { const p = this.where(give); this.at[p] = null; this.fresh.delete(give); this.ctx.bus.emit('things', { thing: give, place: null }); f = { place: p, out: null }; }
    if (!f) return null; const { at } = this, { place, out, all } = f;
    if (all) { const made = thing(all.id); for (const q of all.of) { at[this.where(q)] = null; this.fresh.delete(q); } at[place] = made; this.fresh.add(made); this.act(); this.ctx.bus.emit('things', { thing: made, place, found: true }); this.ctx.bus.emit('whole', { thing: made, of: [...all.of, t], last: t }); return place; }
    if (t.kind === 'weapon') { if (out) { if (out === at.rest) at.rest = null; else at.held = null; this.ctx.hero.lays?.(out); } if (at.held) at.rest = at.held; }
    else if (at[place]) at[BAG.find((p) => !at[p])] = at[place];
    at[place] = t; this.fresh.add(t); this.act(); this.ctx.bus.emit('things', { thing: t, place, found: true }); return place;
  }
  // Coins. False when he has not so many.
  pay(n) { if (this.coins < n) return false; this.coins -= n; this.ctx.bus.emit('coins', { n: -n, all: this.coins }); return true; }
  earn(n) { this.coins += n; this.ctx.bus.emit('coins', { n, all: this.coins }); }

  // It broke, on him, or it is used up.
  lose(what) { const t = typeof what === 'string' ? this.of(what) : what, p = t && this.where(t); if (!p) return false; this.at[p] = null; this.act(); return true; }
  // It broke in his hands. He has not let go of what is left of it yet: nobody acts on this before he does (hero.letGo).
  broke(t) { if (this.at.held !== t) return; t.left = 0; this.at.held = this.at.rest; this.at.rest = null; }
  // It broke, and what is left of it is another weapon. It is still the same thing.
  turns(t, id) { t.id = id; delete t.left; delete t.make; this.fresh.add(t); }

  // Only what is worn acts, only what is held strikes, and what covers him is seen.
  act() {
    const { relics, hero } = this.ctx, id = this.at.held?.id || null, rest = this.at.rest?.id || null;
    this.taint = ['held', ...ON, ...WORN].reduce((n, p) => n + voidOf(this.at[p]?.id), 0);
    this.dressed = [...ON, ...WORN].reduce((n, p) => n + (this.at[p] ? weightOf(this.at[p]) : 0), 0);
    relics.wear(WORN.map((p) => this.at[p]?.id).filter(Boolean), ['held', ...ON].map((p) => this.at[p]?.id).filter(Boolean));
    const def = marked(defOf(this.at.held), this.ctx.relics?.marks?.[id]); if (hero.weapon !== id || !hero.weaponDef || (def && hero.weaponDef !== def)) { if (hero.body) hero.equip(id, def); else hero.weapon = id; } if (hero.second !== rest) hero.bear(rest);
    hero.wear?.({ ...Object.fromEntries(ON.map((p) => [p, this.at[p]?.id || BARE[p]])), black: this.black }, covers(ON.map((p) => defOf(this.at[p])?.guard))); hero.straps?.();
  }
}
