import { segSeg } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { price, SOLD, worth } from '../data/prices.js';
import { voidOf } from '../data/taint.js';
import { makeOf, ownOf, varies } from '../data/weapons.js';
import { TRADER } from '../data/texts.js';
import { GEAR } from '../data/wear.js';
import { BEHIND } from '../anim/seat.js';
import { air } from '../world/collide.js';
import { kneels, reads, rises } from './reach.js';
import { rankOf } from '../data/rank.js';
import { remedy } from './start.js';
import { BAG, QUICK, thing } from './things.js';

// An old man who walks behind the disaster with his shop on his back. He sits down beside the way, lays out what he has found, and follows whoever comes with his eyes.
// The dead do not look at him. Whoever strikes him has seen him for the last time.
//   what there is of him in a place: src/world/trader.js. When he is met: src/world/plan.js. What things cost: src/data/prices.js. His page: src/ui/trade.js
const LOOK = { hair: null, beard: null, top: 'coat', legs: 'boots', cape: 'hood', dyes: { cape: [0.92, 0.8, 0.66] } };
const SEES = 6.5, TURNS = 1.25, SKIN = 0.2;                                     // metres: he looks at who is that near; radians: his neck goes no farther; the thickness of him
const POTS = [6, 13], HEARD = 13;                                               // seconds between two sounds of his pots; metres: from there one hears them
const WICKS = [[0, 0.54], [-0.14, 0.35], [0.13, 0.33], [0, 0.15]], NIGHT = 0.9;  // where his candles burn; seconds of dark in which he goes
const WOOD = 0.7, WHOLE = 0.3;                                                  // how often there is something to make a fire with on his cloth, and how often it is all of it
const SHELF = 4, SPARE = 7, STANDS = [0, 0.5, -0.5, 0.9, -0.9], FRONT = 0.92, ROOM = 0.25;   // what lies on his cloth, and what he has to replace what somebody already owns; from where one looks at it, best first: radians, metres

// He finds better things as he goes: each time he is met in a life, what lies there is stronger than the time before. nth: 1 the first time.
//   GOODS   how often a thing to wear, to hold or to put on is makeshift, crafted or a masterwork (src/data/rank.js)      SURE   the first of them is never under that      CARE   what closes a wound, from the third time on
// What is of legend he never has: that belongs to those who find it.
const GOODS = [[0.6, 0.35, 0.05], [0.25, 0.55, 0.2], [0.05, 0.45, 0.5], [0, 0.2, 0.8], [0, 0, 1]], SURE = [1, 2, 3, 3, 3], CARE = { herbs: 20, bandage: 30, flask: 34, salve: 16 };
const GROWN = 6;                                                                // whoever meets him for the first time that far (`step`) is not shown what he would have had at the beginning
const by = (f, l) => [1, 2, 3].map((r) => l.filter((id) => f(id) === r)), near = (l) => [1, 2, 3].map((r) => l.filter((id) => (varies(id) ? Math.abs(ownOf(id) - r) < 2 : ownOf(id) === r))), OF = { wear: near(SOLD.wear), relic: by((id) => rankOf({ kind: 'relic', id }), SOLD.relic), weapon: near(SOLD.weapon) };      // a weapon or a garment is seldom far from what its kind usually is

// What he has with him: something for the wounds, something to wear, something to hold, and what nobody understands. The same for all of them who are there. Never a black bone: only the burnt knight has those (dealer.js).
export function stock(seed, step = 5, nth = 1) {
  const rng = makeRng(hash(seed, 911)), out = [], k = Math.min(GOODS.length, Math.max(nth, step >= GROWN ? 2 : 1)) - 1, add = (t) => { if (t && !out.some((q) => q.id === t.id)) out.push(t); };
  const rank = (least) => { let r = rng.next(); const i = GOODS[k].findIndex((w) => (r -= w) < 0); return Math.max(least, i < 0 ? 3 : i + 1); }, good = (kind, least = 1) => { const r = rank(least), id = rng.pick(OF[kind][r - 1]); return thing(id, 0, r); };
  const care = () => (k > 1 ? remedy(rng, CARE) : remedy(rng));
  add(care()); add(good(rng.chance(0.62) ? 'wear' : 'weapon', SURE[k])); add(good('relic')); add(rng.chance(0.5) ? care() : good('weapon'));
  const wood = makeRng(hash(seed, 913)); if (wood.chance(WOOD)) out.splice(SHELF - 1, 0, wood.chance(WHOLE) ? thing('campfire') : thing(wood.pick(SOLD.piece)));
  for (let i = 0; out.length < SPARE && i < 40; i++) add([() => good('wear'), () => good('weapon'), () => good('relic'), care][i % 4]());
  return out;
}

export class Trader {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = false; this.reset(); }        // sure: for whoever wants to meet him (?trader=1; 3: as if it were the third time)      seen: the places where he has sat, one after the other
  // What is his own. Somebody else sells as well (dealer.js): who, on the node and on the mark, says which of them sits there.
  get who() { return undefined; }
  get name() { return 'marchand'; }
  get art() { return 'pedlar'; }
  get look() { return LOOK; }
  get arm() { return null; }
  get noise() { return { of: 'tin', dur: 0.7, gain: 0.2, every: POTS }; }
  lays(node) { if (!this.seen.includes(node.id)) this.seen.push(node.id); return stock(node.seed ?? 1, node.step, this.seen.indexOf(node.id) + (this.sure || 1)); }
  brings(put, at, flip, him) { const s = Math.sin(at.yaw), c = Math.cos(at.yaw); return [put('trader_pack', at.pack, { flip }), put('bundle', { x: him.x - s * BEHIND, z: him.z - c * BEHIND - 0.04 }, { flip, s: 0.95 }), put('trader_wares', at.cloth, { flip }), put('candles', at.candle, { s: 0.9 })]; }
  sits(b) { b.anim.pose('seat_hand', { loop: true, blend: 0 }); b.sheath?.sleep?.(); }
  reset() { this.leaves(); this.met = 0; this.gone = false; this.seen = []; }
  get here() { return !!this.at && !this.gone; }

  // ---- a place --------------------------------------------------------------------------------------------------------
  enter(build, node) {
    this.leaves(); const { ctx, run } = this, at = build.marks?.trader; if (!at || at.who !== this.who) return; if (this.gone) { this.empties(at); return; } const { stage, audio } = ctx, put = (id, p, o) => stage.sprite?.(id, p.x, p.z, o) || { remove() {} }, flip = at.side < 0;
    this.at = at; this.build = build; this.shelf = this.lays(node); this.sold = new Set(); this.laid = null; this.pots = 2.5; this.said = false;
    const s = Math.sin(at.yaw), c = Math.cos(at.yaw), him = { x: at.x + s * BEHIND * 0.5, z: at.z + c * BEHIND * 0.5 };                                                                    // his feet are in front of the middle of him
    const { look, noise } = this; this.load = this.brings(put, at, flip, him);
    this.fires = WICKS.map(([x, y]) => stage.fx.flame?.({ x: at.candle.x + x * 0.9, y: y * 0.9, z: at.candle.z }, 0.9, 'candles')).filter(Boolean); for (const f of this.fires) f.index = at.light;
    const make = () => { if (this.at !== at || this.gone) return; const b = (this.body = ctx.makeBody('hero', this.arm, { hero: true, look })); b.x = him.x; b.y = 0; b.z = him.z; b.yaw = at.yaw; this.sits(b); b.update(1 / 60); }, wait = ctx.kit.clothes?.(look); if (wait) wait.then(make, make); else make();
    const m = run.marks.add('trader', at.cloth); m.waits = false; m.by = this; audio.keep?.(noise.of, noise.dur, 3); ctx.ui.brings?.(this.art); this.mark = m;
  }
  // Nobody sits there any more: one walks through, and there is no light.
  empties(at) { const { stage, world } = this.ctx, f = stage.lights?.fires?.[at.light]; for (let i = at.from; i < at.to; i++) if (world.solids?.[i]) world.solids[i].off = true; if (f) f.lit = 0; }
  leaves() { for (const o of [...(this.load || []), ...(this.fires || [])]) o.remove(); this.body?.dispose(); this.load = this.fires = this.body = this.at = this.build = this.mark = null; }
  dispose() { this.leaves(); }

  // ---- every picture ---------------------------------------------------------------------------------------------------
  update(dt) {
    const { at, body: b } = this; if (!at || this.gone || !b) return; const { hero, audio } = this.ctx, { of, dur, gain, every } = this.noise, dx = hero.x - b.x, dz = hero.z - b.z, d = Math.hypot(dx, dz);
    const off = Math.atan2(dx, dz) - at.yaw, turn = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); if (hero.alive && d < SEES && turn < TURNS) b.look(hero.x, 1.25, hero.z); else b.look(null);
    b.update(dt); if ((this.pots -= dt) > 0) return; this.pots = every[0] + Math.random() * (every[1] - every[0]);
    if (d < HEARD) audio.stuff?.(of, { dur, gain: gain * (1 - d / HEARD) ** 0.7, rate: 0.85 + Math.random() * 0.2, x: at.pack.x - hero.x });
  }
  // Every step of the clock: is there iron in him? In a fight nobody means him.
  step() {
    const { at, body: b } = this, { hero, director } = this.ctx; if (!at || this.gone || !b || hero.phase !== 'hit' || director.engaged > 0) return; const e = hero.body?.blade; if (!e?.on || !hero.weapon) return;
    if (segSeg(e.ax, e.ay, e.az, e.bx, e.by, e.bz, b.x, 0.35, b.z, b.x, 1.2, b.z, HIT).d2 < (SKIN + e.r) ** 2) this.flees();
  }
  // His light goes out. When one sees again there is only the grass he had flattened, and he will not come back. told: one of the others has done it.
  flees(told = false) {
    const { ctx, run, at } = this, { stage, audio } = ctx; if (!this.ends(told) || !at) return; ctx.ui.screen?.onfled?.(); this.empties(at);
    audio.play('light_out', { gain: 0.5 }); audio.stuff?.(this.noise.of, { dur: 0.7, gain: 0.4, rate: 0.7, x: at.x - ctx.hero.x }); let t = 0; stage.lights.dark = 1; for (const o of [...this.load, ...this.fires]) o.remove(); if (this.body) this.body.group.visible = false;
    run.script((function* () { yield (dt) => { t += dt; stage.lights.dark = Math.max(0, 1 - Math.max(0, t - NIGHT * 0.45) / (NIGHT * 0.55)); return t >= NIGHT; }; stage.lights.dark = 0; run.lines.say(TRADER.gone, 2.6, 'low', 3); })());
  }
  // He is nowhere any more, not even further on. false: he had already gone.
  ends(told) {
    if (this.gone) return false; this.gone = true; const { run } = this; for (const n of run.plan?.steps.flat() || []) { if (n.trader === true) delete n.trader; for (const x of n.exits) delete x.trader; } if (!told) this.ctx.net?.say?.('fled', this.whose);
    if (this.mark) this.mark.done = true; return true;
  }

  // ---- what is bought and sold ------------------------------------------------------------------------------------------
  // What still lies there for him. What he already has is not laid down, unless it is something one uses up or something better made than his; what was sold leaves an empty place.
  get wares() {
    const { things } = this.ctx, wanted = (t) => t.kind === 'item' || t.kind === 'bone' || !things.has(t.id) || (varies(t.id) && makeOf(t) > makeOf(things.of(t.id))); this.laid ||= this.shelf.map((t, i) => i).filter((i) => !this.sold.has(i) && wanted(this.shelf[i])).slice(0, SHELF);
    return this.laid.filter((i) => !this.sold.has(i)).map((i) => ({ t: this.shelf[i], i, cost: this.asks(this.shelf[i]) }));
  }
  // What he wants for it. He gives way a little before a ring that has a seal on it.
  asks(t) { return Math.max(1, Math.round(price(t) * (this.ctx.growth?.m?.price ?? 1))); }
  // What he could leave there: the weapon on his back, what is in his bag and under his fingers, never what he holds or wears. He does not touch what has been in a breach, nor what comes out of the Void.
  get his() { const { things } = this.ctx; return ['rest', ...BAG, ...QUICK].map((place) => ({ place, t: things.at[place] })).filter(({ t }) => t && !t.black && !voidOf(t.id)).map((o) => ({ ...o, gives: worth(o.t) })); }
  can(i) { const { things } = this.ctx, t = this.shelf[i]; return !t || this.sold.has(i) || this.gone ? 'gone' : things.coins < this.asks(t) ? 'short' : things.finds(t) ? 'yes' : 'full'; }
  // What he could let go of for it, when he has no room left (things.js).
  swaps(i) { const t = this.shelf[i]; return t ? this.ctx.things.swaps(t) : []; }
  // give: the one of those that makes way for it. It lies at his feet then.
  buys(i, give = null) {
    const { things, net, bus } = this.ctx, t = this.shelf[i], how = this.can(i), makes = !!give && this.swaps(i).includes(give); if (how !== 'yes' && !(how === 'full' && makes)) return how; if (give && !makes) return 'full'; const n = this.asks(t);
    things.pay(n); this.sold.add(i); this.run.offered.add(t.id); this.run.marks.puts(t, give); if (give && give.kind !== 'weapon') this.run.marks.left([give]); net?.say?.('sold', { i, ...this.whose }); bus.emit('trade', { what: 'buys', thing: t, coins: n }); return 'yes';
  }
  sells(place) { const { things, bus } = this.ctx, t = things.at[place]; if (!t || t.black || voidOf(t.id) || this.gone || !things.lets(t)) return 0; const n = worth(t); if (!things.lose(t)) return 0; things.earn(n); bus.emit('trade', { what: 'sells', thing: t, coins: n }); return n; }
  // Somebody comes in later: he hears what is sold, and whether anybody still sells.
  welcomes(seat) { const { net } = this.ctx; if (this.gone) net.say('fled', this.whose, seat); else if (this.at) for (const i of this.sold) net.say('sold', { i, ...this.whose }, seat); }
  get whose() { return this.who ? { who: this.who } : {}; }
  // One of the others was quicker.
  taken(i) { if (!this.sold) return; this.sold.add(i); this.ctx.ui.screen?.onsold?.(i); }

  // He goes round the cloth, kneels down, and the old man lets him look.
  *deals(m) {
    const { ctx, run, at } = this, { hero, world, ui } = ctx; run.hold(); let to = null; for (const a of STANDS) { const x = at.cloth.x + Math.sin(at.yaw + a) * FRONT, z = at.cloth.z + Math.cos(at.yaw + a) * FRONT; if (air(x, z, x, z, world, 0) > ROOM) { to = { x, z }; break; } }
    if (to && Math.hypot(hero.x - to.x, hero.z - to.z) > 0.25) { let t = 0; const on = (hero.auto = { ...to, speed: hero.pace }); yield (dt) => (t += dt) > 2.6 || hero.auto !== on || Math.hypot(hero.x - to.x, hero.z - to.z) < 0.12; hero.auto = null; }
    const still = () => hero.alive && hero.phase === 'free' && this.here; if (!still()) { run.release(); return; }
    hero.gaze = Math.atan2(at.x - hero.x, at.z - hero.z); run.look(at.x * 0.5 + at.cloth.x * 0.5, at.cloth.z - 0.6, 0.9, 1.5); yield 0.22; kneels(hero); yield 0.42;
    if (still()) { if (!m.met) ctx.bus.emit('deed', { of: 'met', id: this.name }); m.met = true; yield* reads(run, ui.trade(this.page()), still); yield* this.after(); }
    this.met++; rises(hero); hero.gaze = null; run.look(null); yield 0.2; run.release(); m.away = false; m.asked = false;
  }
  // What he does when the page is closed, and whoever has looked is still on his knees.
  *after() {}
  page() {
    const me = this, { things } = this.ctx, says = !this.said ? (this.met ? TRADER.again : TRADER.first) : ''; this.said = true;
    return { says, get wares() { return me.wares; }, get his() { return me.his; }, get coins() { return things.coins; }, can: (i) => me.can(i), swaps: (i) => me.swaps(i), buy: (i, give) => me.buys(i, give), sell: (p) => me.sells(p), beside: (t) => things.beside(t) };
  }
}
const HIT = { s: 0, t: 0, d2: 0 };
