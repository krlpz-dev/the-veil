import { shown } from '../core/glass.js';
import { yawOf, clamp } from '../core/mathx.js';
import { offer, take } from './loot.js';
import { given, hidden, mail, pocket } from './pockets.js';
import { belongings, better, luck, outfit, outfits, purse, remedy, spare, used } from './start.js';
import { growing, timber, wooden } from './nooks.js';
import { made } from '../data/rank.js';
import { RELICS } from '../data/relics.js';
import { WEAPONS, lastsOf, makeOf, varies } from '../data/weapons.js';
import { qrot } from '../anim/flat.js';
import { UI, BODY, SURVIVORS, OATHS } from '../data/texts.js';
import { BARE, GEAR, ON } from '../data/wear.js';
import { SPELL, again, thing } from './things.js';
import { LIT, SPELLS } from '../data/spells.js';
import { ON_FOOT, lying, looks, standing } from '../gfx/small.js';
import { CACHES } from '../world/caches.js';
import { hash, makeRng } from '../core/rng.js';
import { tween } from './co.js';
import { inward, within } from './edges.js';
import { SEATS } from '../net/seats.js';
import { comes, kneels, leans, opens, rises, walk } from './reach.js';

// What can be found in a place: a chest, a fire, a page, a hand that is still closed, somebody who should not be there.
// Nothing has a button. One comes near, one stops, it happens. A chest and the dead can also be touched.
const NEAR = { loot: 1.25, page: 1.35, fire: 2.1, body: 1.25, rest: 0.9, chest: 1.45, stash: 1.15, trader: 1.35, meet: 1.5, casket: 1.15, bell: 1.25, crown: 1.1, candle: 1.15, duel: 1.15, heap: 1.35, rope: 0.7, purse: 1.2, chains: 0.95, moor: 0.75, winch: 0.7, quest: 1.3, leaf: 1.1, former: 1.4 };
const reach = (m) => Math.max(NEAR[m.kind], m.reach || 0);                      // one can stop farther from some of them: there is a fire between them and him (meets.js)
const DWELL = { loot: 0.12, page: 0.2, fire: 0.3, body: 0.4, rest: 0.25, chest: 0.3, stash: 0.12, trader: 0.3, meet: 0.3, casket: 0.2, bell: 0.35, crown: 0.35, candle: 0.2, duel: 0.35, heap: 0.3, rope: 0.9, purse: 0.4, chains: 0.3, moor: 1, winch: 0.4, quest: 0.3, leaf: 0.2, former: 0.4 };
const SEES = { stash: 6.5 }, FAR = 11, HERE = 3.4;                               // metres: from where he begins to see that something lies there; the same for the pockets of the dead and what they were holding
const KEY = 0.6;                                                                    // how often the key to the last door finds one more thing
const FIGHTS = new Set(['solitude', 'meute', 'embuscade']);
const FINGER = 92, OVER = 1.5, WALKS = 3.4, AFAR = 6.5;                                    // css px round what is touched; metres: he stands over a dead man; he goes there by himself; and to a fire
const SPARES = 3;                                                              // metres: closer than that a finger is for the blade, wherever it lands
const V = new Float32Array(3);
const LIES = new Set(['loot', 'stash', 'rest', 'leaf', 'page']);                       // what lies on the ground: never at a way out (edges.js)
const OURS = new WeakMap();
const ONCE = new Set(['loot', 'page', 'fire', 'stash']);
const NEEDS = { cocher: 'herbs' };                                                // what grows near somebody who will ask for it
const PLAIN = new Set(['corpse_lying', 'corpse_lying_2', 'corpse_seated', 'corpse_seated_2']);
const KNEELS = 0.62, TIPS = 0.34, STOOPS = 0.3;                                             // seconds with both hands in somebody's pockets; and to pick up what he was holding
const HOARD = [12, 9];                                                         // coins in a chest that was shut: at least, and how many more
const LOAD = [24, 15];                                                        // and in the one in chains on the bridge (bridge.js)
const HOLD = [40, 21];                                                        // and in the one that hung over the sea: it was a ship's (winch.js)
const TRUNK = [18, 13];                                                       // the same in the one that six of them were drawing (haul.js)
const HEAP = 3;                                                                // how many of the things he has put down in one place can be seen
const MOST = 7, STILL = 2.4;                                                   // things in the air at once; seconds one leaves him alone once he is down
const LEAVES = 0.4, GONE = 1.05;                                               // how often somebody the Void has taken leaves a bone; seconds until there is nothing else left of him

const plain = (t) => Object.fromEntries(Object.entries(t).filter(([k, v]) => k !== 'lie' && (v === null || typeof v !== 'object' && typeof v !== 'function')));
const HASTE = new Set(['chains', 'moor', 'winch']);                                         // what one does while they are coming: only those who are upon him prevent it
const BACK = new Set(['rest', 'chest', 'body', 'former']), STANDS = 0.7;                       // what he can want again, and how long he stands over it, seconds
const TOUCHED = { loot: 0.2, stash: 0.2, chest: 0.4, body: 0.4, rest: 0.4, fire: 0.4, page: 0.95, trader: 0.3, meet: 0.6, casket: 0.2, bell: 1.9, crown: 0.9, candle: 0.5, duel: 0.9, heap: 1.1, rope: 1.5, purse: 0.5, chains: 0.4, moor: 0.8, winch: 0.9, quest: 0.7, leaf: 0.2, former: 0.8 };           // what a finger can ask for, and how high its middle is
export class Marks {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.laid = []; this.searched = new WeakSet(); this.hands = new Set(); this.held = new Map(); this.out = new Map(); this.told = new Map(); this.alone = 0; }

  enter(build, node) {
    this.wipes(); this.list.length = 0; for (const l of [this.hands, this.held, this.out, this.told]) l.clear(); this.seat = this.first = null; this.alone = 0;
    const m = build.marks || {}, run = this.run, r = run.dice(1);
    this.laid = (build.props || []).filter((p) => PLAIN.has(p.id));
    if (m.chest) this.closed(m.chest, m.stash); if (m.grave && node.precedent) this.hoard(m.grave);
    (m.caches || []).forEach((c, i) => this.cache(c, i)); if (m.lock) this.locked(m.lock); if (m.fire) this.add('fire', m.fire); if (m.toy) { run.offered.add(m.toy.id); this.shows(Object.assign(this.add('stash', m.toy), { found: thing(m.toy.id), yaw: m.toy.yaw })); }
    if (m.page) this.written(this.add('page', m.page), node.seed);
    if (m.loot) {
      const fight = FIGHTS.has(build.kind);
      // The first place always gives something from the second life on: two lives never start the same way.
      const p = !fight ? 0.6 : node.step <= 1 ? (run.world.deaths > 0 ? 1 : 0) : node.step === 2 ? 0.45 : node.step === 7 ? 1 : 0.42, luck = run.shared ? 0 : run.boons?.luck || 0;      // what is there is the same for all of them: their luck does not count
      if (r.chance(1 - (1 - p) * 0.8 ** luck)) this.add('loot', m.loot, fight);
    }
    const bell = m.bell ? [m.bell.to] : m.duel ? [m.duel.to] : m.ring ? [m.ring] : [];
    const B = build.marks?.bridge, firm = (p) => !B || Math.abs(p.x - B.x) > B.w + 0.5 || p.z > B.a || p.z < B.b;      // nothing has been left on a bridge
    for (const p of growing(this.ctx, r, [...this.list, ...bell], NEEDS[build.marks?.meet?.key])) if (firm(p)) this.shows(Object.assign(this.add('stash', p), { found: p.found }));
    for (const p of timber(run, node, [...this.list, ...bell])) if (firm(p)) this.shows(Object.assign(this.add('stash', p), { wood: p.wood, found: wooden(run, node, p.wood) }));
  }
  // key: its name for all of them (see: once for all of them). What is made afterwards has another one, or none.
  add(kind, p, afterFight = false) { const m = { kind, key: ONCE.has(kind) ? `${kind} ${Math.round(p.x * 10)} ${Math.round(p.z * 10)}` : null, x: p.x, z: p.z, waits: afterFight, near: 0, away: true, done: false }; if (LIES.has(kind)) this.moves(m); this.list.push(m); return m; }
  moves(m) { const { x, z } = inward(this.ctx, m); m.x = x; m.z = z; }
  // Where he was hidden: his things, or somebody's, in the first thing that could be shut. And what only those find who look for it.
  //   at.art: how it is painted, when it is not one of those one meets everywhere; at.open: it was open already.   satchel: somebody's bag, at the end of what leads to it (build.marks): what would lie in two corners is in there
  closed(at, hidden = []) {
    const { run, ctx } = this, { stage, hero, kit, meta } = ctx, rng = run.rng, d = run.dice(2), c = this.add('chest', at); c.id = at.id; c.flip = [at.flip, !at.flip].sort((a, b) => walk(hero, { ...at, flip: a }, ctx.world) - walk(hero, { ...at, flip: b }, ctx.world))[0]; c.sprite = stage.sprite?.(at.art || at.id, at.x, at.z, { flip: c.flip }) || null; c.art = at.art; c.open = !!at.open;
    c.items = run.shared ? outfits(run.dice(5), SEATS)[ctx.net?.seat || 0] : outfit(rng, meta.deaths === 0 && run.firstLife);          // the only chest that is there for each of them
    this.first = c; this.packs();
    const more = d.shuffle([...hidden]), stash = (o, p) => { if (!p) return; const m = this.add('stash', p); Object.assign(m, o); this.shows(m); };
    const coins = purse(rng), good = d.chance(run.shared ? 0.45 : luck(c.items)) ? better(rng, c.items) : null, { satchel: s } = ctx.build.marks; if (s) this.hears(Object.assign(this.add('chest', s), { id: 'bag', who: 'satchel', uid: 'satchel', far: SEES.stash, flip: s.flip, items: good ? [good] : [], coins, art: s.art, sprite: stage.sprite?.(s.art || 'bag', s.x, s.z, { flip: s.flip }) || null })); else { stash({ coins }, more[0]); if (good) stash({ found: good }, more[1]); }
    stash({ found: remedy(rng) }, more[2]); if (d.chance(0.3)) stash({ coins: purse(rng, 4) }, more[3]);
    const cloth = [...c.items, good].filter((t) => t?.kind === 'wear'); kit.clothes?.({ ...hero.look, ...Object.fromEntries(cloth.map((t) => [this.on(t), t.id])) })?.catch?.(() => {});      // they are on their way before the lid is lifted
  }
  // Somebody in particular has got up (src/data/survivors.js): what is in there was his. Always the same for one life, whether he has just been chosen or comes back to it.
  packs() {
    const { oaths } = this.run; if (oaths.has('armure') && this.first) this.first.items = this.first.items.filter((t) => !oaths.forbids(t));
    const { run, ctx: { growth, hero, kit } } = this, { self, who } = growth, had = who && belongings(makeRng(hash(run.seed, 911, run.salt || 0)), who); if (!had || !this.first) return;
    this.first.items = had.filter((t) => !oaths.forbids(t)); if (self.coins) this.first.coins = self.coins; kit.clothes?.({ ...hero.look, ...Object.fromEntries(had.filter((t) => t.kind === 'wear').map((t) => [this.on(t), t.id])) })?.catch?.(() => {});
  }
  // What his marks add to it (src/data/stigmata.js): one weapon more, a jewel, coins, or his own weapon better made.
  betters() {
    const { run, first, ctx: { growth, things } } = this, r = makeRng(hash(run.seed, 919, run.salt || 0)); let t; if (!first?.items.length) return; const more = [];
    if ((t = growth.stigma('aubaine'))) more.push(spare(r, first.items, t.made)); if (growth.stigma('bijou')) { const l = Object.keys(RELICS).filter((id) => !RELICS[id].alone && !RELICS[id].void && !things.has(id)); more.push(thing(r.pick(l))); }
    if ((t = growth.stigma('oeuvre'))) for (const q of first.items) if (q.kind === 'weapon' && varies(q.id)) { q.make = Math.max(q.make || 1, t.made); delete q.left; }
    if ((t = growth.stigma('rente'))) first.coins = (first.coins || 0) + t.start; first.items = [...first.items, ...more.filter((q) => !run.oaths.forbids(q))];
  }
  on(t) { return ON.find((p) => this.ctx.things.fits(t)[0] === p); }
  // It is shut, and one of them has something that could open it (meets.js). What is in it is only known when it opens.
  locked(at) { const c = this.add('chest', at); c.id = at.id; c.flip = at.flip; c.uid = 'lock'; c.lock = true; c.items = []; c.coins = 0; c.sprite = this.ctx.stage.sprite?.(at.id, at.x, at.z, { flip: at.flip }) || null; }
  // What somebody has put away in a corner (src/world/caches.js). What is in it is only known by whoever puts his hand there first.
  cache({ what, id, x, z, flip }, i) {
    const { stage } = this.ctx, c = CACHES[what], m = this.add(c.opens ? 'chest' : 'stash', { x, z }); m.who = what; m.far = SEES.stash; m.sprite = (id && stage.sprite?.(id, x, z, { flip })) || null;
    if (c.opens) Object.assign(m, { id, flip, uid: 'cache ' + i, items: [], coins: 0 });
  }
  fills(m) {
    const { run } = this; if (m.who === 'satchel') return; if (m.fill) { Object.assign(m, m.fill()); return; } if (m.who === 'haul') { m.items = offer(run, 3, { weapon: 0.5 }); m.coins = TRUNK[0] + Math.floor(run.rng.next() * TRUNK[1]); return; }
    if (m.who === 'donjon') { run.dungeon.fills(m); return; }
    if (m.who === 'sleepers') { const t = hidden(run); m.items = t.items; m.coins = t.coins; this.ctx.bus.emit('deed', { of: 'sleepers' }); return; }
    if (m.who === 'pont') { m.items = [...offer(run, 2, { weapon: 0.6 }), ...mail(run)]; m.coins = LOAD[0] + Math.floor(run.rng.next() * LOAD[1]); return; }
    if (m.who === 'seau') { m.items = [remedy(run.rng)]; if (run.rng.chance(0.5)) m.items.push(remedy(run.rng)); return; }
    if (m.who === 'corde') { m.items = offer(run, 4, { weapon: 0.5 }); m.coins = HOLD[0] + Math.floor(run.rng.next() * HOLD[1]); return; }
    if (m.who === 'plateau') { m.items = given(run, 8); this.ctx.bus.emit('deed', { of: 'plateau' }); return; }
    const all = (m.who === 'chest' ? ['hoard', 'bag'] : [m.who]).map((who) => pocket(run, who)).filter(Boolean); m.items = all.filter((t) => t.kind); if (this.ctx.relics?.has('clef') && run.rng.chance(KEY)) m.items.push(...offer(run, 1)); m.coins = all.reduce((n, t) => n + (t.coins || 0), m.who === 'chest' ? 3 : 0);
  }
  // It has been emptied: the clothes are gone, the stones have been pushed aside.
  spent(m) { if (!m.sprite || m.kind !== 'stash') return; if (m.who === 'cairn') { m.sprite.id = 'rubble_b'; m.sprite.s = 0.62; } else if (m.who === 'crock') m.sprite.id = 'crock_empty'; else m.sprite.remove(); m.sprite = null; }
  // Whoever has no key feels that it does not give. Whoever has one leaves it there: it only turns once. False: it stays shut.
  *unlocks(m) {
    const { hero, things, audio, ui, stage } = this.ctx, run = this.run, key = things.of('cle'); kneels(hero); yield 0.55; for (const rate of key ? [1.25, 0.8] : [0.7, 0.62]) { audio.stuff?.('lock', { dur: 0.2, gain: 0.42, rate }); ui.buzz(key ? 9 : 6); yield 0.28; }
    if (!key) { audio.stuff?.('knock', { dur: 0.16, gain: 0.3, rate: 0.7 }); this.lets(m.uid); rises(hero); hero.gaze = null; run.look(null); yield 0.2; run.release(); m.away = false; m.asked = true; return false; }
    things.lose(key); run.meets.keys = false; m.items = offer(run, 2, { weapon: 0.4 }); m.coins = HOARD[0] + Math.floor(run.rng.next() * HOARD[1]); audio.stuff?.('knock', { dur: 0.2, gain: 0.6, rate: 0.9 }); stage.fx.dust({ x: m.x, y: 0.45, z: m.z + 0.1 }, 0.25, 3); return true;
  }
  // The bag of somebody one has been: he sits on it.
  hoard({ x, z, yaw }) { const s = Math.sin(yaw), c = Math.cos(yaw), at = { x: x - s * 0.5 + c * 0.2, z: z - c * 0.5 - s * 0.2 }; this.seat = { ...at, flip: c < 0, sprite: this.ctx.stage.sprite?.('bag', at.x, at.z, { flip: c < 0 }) || null }; }
  // There was nothing in it: it goes away with him.
  unseats() { const s = this.seat?.sprite; this.seat = null; if (s) this.ctx.stage.sprites?.fade?.(s, 0, 0.9); }
  // He is down. What he had on him comes off him piece by piece, what he had put aside is where he sat. on, bag: ids. Nobody gives twice what one has already.
  spoils(e, { on = [], bag = [], coins = 0, left = {}, black = [], made: how = {} }) {
    const m = this.add('body', e), all = (l) => l.map((id) => again(id, { left, black, made: how })).filter(Boolean), arms = (l) => [...l.filter((t) => t.kind === 'weapon'), ...l.filter((t) => t.kind !== 'weapon')]; m.items = arms(all(on)); m.him = e; m.body = e.body; m.after = STILL; m.uid = 'him'; this.searched.add(e); this.hears(m);
    for (const t of m.items) this.run.offered.add(t.id); if (!this.seat || !(bag.length || coins)) return;
    const c = this.add('chest', this.seat); c.id = 'bag'; c.flip = this.seat.flip; c.items = arms(all(bag)); c.coins = coins; c.sprite = this.seat.sprite; c.after = STILL; c.uid = 'his bag'; this.hears(c); for (const t of c.items) if (t.kind !== 'item') this.run.offered.add(t.id);
  }
  // A chest that somebody has just got out of where it was: its front is turned to him, and it is filled when he opens it (fills). o: uid, who, s, sprite; fill: gives { items, coins }, when whoever puts it there knows what is in it.
  trunk(p, o) {
    const { hero, world } = this.ctx, c = Object.assign(this.add('chest', p), { id: 'chest', items: [], coins: 0, flip: false, ...o }), far = (flip) => walk(hero, { ...c, flip }, world); c.flip = far(true) < far(false); if (c.sprite) c.sprite.flip = c.flip; this.hears(c); return c;
  }
  cleared() { for (const m of this.list) m.waits = false; }
  // Whoever a black spell has taken leaves nothing, except sometimes one bone, black all the way through: what took him is still in it.
  leaves({ target: e, result }) {
    if (!SPELLS[result?.spell] || !this.run.dice(3, e.nid || 0).chance(LEAVES)) return; const m = this.add('rest', e); m.items = [thing('bone_' + result.spell)]; m.body = e.body; m.after = GONE; m.falls = true; if (e.nid) { m.uid = 'bone ' + e.nid; this.hears(m); }
  }
  // It lies there, and it can be seen: each thing as it is, clothes folded, what is very small in a purse.
  what(m) { return m.done || m.who ? [] : m.coins && m.kind === 'stash' ? [{ coins: m.coins }] : m.kind === 'rest' ? (m.items || []).slice(0, HEAP) : m.found ? [m.found] : []; }
  shows(m) {
    const { stage, hero } = this.ctx, arms = hero.body?.weapons, by = arms?.small, all = this.what(m); this.hides(m); m.shown = all; if (!by || !stage.scene) return;
    m.mesh = all.map((t, i) => {
      const a = m.x * 7 + m.z * 3 + i * 2.1, d = i ? 0.3 : 0, x = m.x + Math.cos(a) * d, z = m.z + Math.sin(a) * d * 0.7; if (t.kind === 'wear') return stage.sprite?.('clothes_folded', x, z, { flip: i % 2 > 0 });
      const iron = t.kind === 'weapon' && arms.meshes?.[t.id], { material: mat } = arms; if (t.kind === 'weapon' && !iron) return null;
      const o = iron ? lying({ shape: () => iron, material: typeof mat === 'function' ? mat(t.id) : mat }, t.id, x, z, a, 1) : ON_FOOT[t.id] ? standing(by, ON_FOOT[t.id].id, { ...ON_FOOT[t.id], x, y: 0, z, yaw: m.yaw ?? a }) : lying(by, looks(t), x, z, a); stage.scene.add(o); return { remove: () => o.removeFromParent() };
    }).filter(Boolean);
  }
  hides(m) { for (const o of m.mesh || []) o.remove(); m.mesh = m.shown = null; }
  wipes() { for (const m of this.list) this.hides(m); }
  // What is on a black page: the same for everybody who bends over it, and never something he already knows. seed: where it lies.
  written(m, seed) { m.page = { all: makeRng(hash(seed, 613)).shuffle(Object.keys(SPELLS)), tries: 0, spent: false }; return m; }
  sign(m) { return m.page.all.find((id) => !this.ctx.magic.knows(id)) || m.page.all[0]; }
  *trader(m) { yield* (m.by || this.run.trader).deals(m); }
  *casket(m) { yield* this.run.casket.opens(m); }
  *heap(m) { yield* this.run.heap.takes(m); }
  *former(m) { yield* this.run.former.takes(m); }
  *leaf(m) { yield* this.run.leaves.takes(m); }
  *quest(m) { yield* this.run.quests.touches(m); }
  *chains(m) { yield* this.run.bridge.undoes(m); }
  *winch(m) { yield* this.run.winch.turns(m); }
  *moor(m) { yield* this.run.bridge.cuts(m); }
  *purse(m) { yield* this.run.behind.takes(m); }
  *bell(m) { yield* this.run.bell.deals(m); }
  *crown(m) { yield* this.run.crown.takes(m); }
  *candle(m) { yield* this.run.vigil.takes(m); }
  *duel(m) { yield* this.run.duel.deals(m); }
  *rope(m) { yield* this.run.tree.cuts(m); }
  *meet(m) { yield* this.run.meets.deals(m); }
  // What he has put down stays where he stood. He has to walk away before he can want it again.
  left(items) {
    if (!items.length) return; const { hero, net } = this.ctx, at = inward(this.ctx, hero), old = this.list.find((m) => m.kind === 'rest' && !m.done && (!net?.busy || (m.uid && !this.held.has(m.uid))) && Math.hypot(m.x - at.x, m.z - at.z) < 1);
    if (old) { old.items.push(...items); old.away = false; this.shows(old); this.share(old); return; }
    const m = this.add('rest', at); m.items = items; m.away = false; m.asked = true; this.shows(m); this.share(m); this.ctx.audio.play('step_grass', { gain: 0.3, rate: 0.6 });
  }

  // ---- once for all of them -------------------------------------------------------------------------------------------
  // Whatever there is, is there once: whoever takes it has it, and the others find the place empty. Only the chest beside which they wake has something for each of them.
  // Every place has a name that is the same on all the phones. A hand that goes into it is said at once, and nobody else puts his there meanwhile; when two of them do it in the same instant, it is for the one who sits first.
  //   reaches(k)   he puts his hand there. False: somebody has his in it, or it is empty        has(k)   it is still his to take
  //   empties(k, m)   he has taken something. m: what is left in it, or nothing                 lets(k)  he has taken nothing
  // hands: ours. held: name -> the seat of whoever has his in it. out: what has been taken, for what is not there yet on this phone.
  reaches(k) { const { net } = this.ctx; if (!k || !net?.busy) return !k || !this.out.has(k); if (this.held.has(k) || this.out.has(k)) return false; this.hands.add(k); net.say('hand', { i: k }); return true; }
  has(k) { return !k || !this.ctx.net?.busy || this.hands.has(k); }
  empties(k, m = null) { const { net } = this.ctx, left = m && { l: m.items.map(plain), c: m.coins || 0 }; if (!k) return; this.told.set(k, left); if (!this.run.shared) return; this.hands.delete(k); if (!left?.l.length && !left?.c) this.out.set(k, null); if (net?.busy) net.say('took', { i: k, ...left }); }
  lets(k) { if (this.hands.delete(k)) this.ctx.net?.say('free', { i: k }); }
  // The others.
  hand(k, seat) { if (this.hands.has(k)) { if (seat > this.ctx.net.seat) return; this.hands.delete(k); } this.held.set(k, seat); }
  free(k, seat) { if (this.held.get(k) === seat) this.held.delete(k); }
  gone(seat) { for (const [k, s] of [...this.held]) if (s === seat) this.held.delete(k); }
  // The chest that is there for each of them: nobody else knows what he has taken out of it, so he remembers it himself (kept.js).
  get own() { return this.list.filter((m) => m.kind === 'chest' && !m.uid && m.open && (!m.art || m.asked)).map((m) => ({ x: m.x, z: m.z, l: m.items.map(plain) })); }
  owns(l = []) { for (const { x, z, l: items } of l) { const m = this.list.find((q) => q.kind === 'chest' && !q.uid && Math.hypot(q.x - x, q.z - z) < 0.1); if (m) { Object.assign(m, { open: true, asked: true, items, done: !items.length }); if (m.sprite && m.id !== 'bag' && !m.art) m.sprite.id = `${m.id}_open`; } } }
  // Somebody comes in later than the others: what has been taken before he was there, and what lies on the ground.
  welcomes(seat) { const { net } = this.ctx; for (const [k, left] of this.told) net.say('took', { i: k, ...left }, seat); for (const m of this.list) if (m.kind === 'rest' && !m.falls && m.items?.length) { m.uid ||= this.names(); if (typeof m.uid === 'number') net.say('left', { i: m.uid, x: m.x, z: m.z, l: m.items.map(plain) }, seat); } }
  names() { return this.ctx.net.seat * 1000 + (this.uid = (this.uid || 0) + 1); }
  taken(k, l = [], c = 0) { this.told.set(k, { l, c }); this.held.delete(k); this.hands.delete(k); this.out.set(k, l.length || c ? { l, c } : null); const m = this.list.find((q) => (q.uid || q.key) === k); if (m) this.hears(m); else if (k === 'rift') this.run.rift.given = true; else if (k[0] === 'w') for (const e of this.armed) for (const q of e.body?.loose || []) if (this.iron(e, q) === k && q.mesh) q.mesh.visible = false; }
  // What has been said about it before it was there, or just now.
  hears(m) {
    const k = m.uid || m.key; if (!this.out.has(k)) return; const left = this.out.get(k), was = m.items || []; if (left) this.out.delete(k); if (m.kind === 'fire') return; if (m.page) { m.page.spent = true; return; }
    if ((m.lock || m.who) && m.kind === 'chest' && !m.open) { m.open = true; if (m.lock) this.run.meets.keys = false; if (m.sprite && m.id !== 'bag') m.sprite.id = `${m.id}_open`; }
    m.items = left?.l || []; m.coins = left?.c || 0; m.done = !left; if (m.done) this.spent(m); if (m.him) for (const t of was) if (!m.items.some((q) => q.id === t.id)) this.bares(m.him, t);
  }
  pockets(o) { if (o.nid) return 'e ' + o.nid; const i = this.laid.indexOf(o); return i < 0 ? null : 'p ' + i; }
  iron(e, l) { return e.nid ? `w ${e.nid} ${l.weapon}` : null; }
  share(m) { const { net } = this.ctx; if (!net?.busy) return; m.uid ||= this.names(); net.say('left', { i: m.uid, x: m.x, z: m.z, l: m.items.map(plain) }); }
  // What one of them has laid down.
  lay(uid, x, z, items) { this.out.delete(uid); let m = this.list.find((q) => q.uid === uid); if (!m) { m = this.add('rest', { x, z }); m.x = x; m.z = z; m.uid = uid; m.asked = true; } m.items = items; m.done = !items.length; this.shows(m); }

  update(dt) {
    const { hero, director, stage } = this.ctx, busy = director.pressing > 0;
    for (const m of this.list) {
      if (m.shown) { const l = this.what(m); if (l.length !== m.shown.length || l.some((t, i) => t.id !== m.shown[i].id)) this.shows(m); }          // somebody has taken some of it
      if (m.body) { const p = this.run.edges.of(m.body); m.x = p.x; m.z = p.z; }                          // it may still be sliding
      if (m.done || m.waits || (m.after > 0 && (m.after -= dt) > 0)) continue;
      if (m.falls) { m.falls = false; m.body = null; this.moves(m); this.shows(m); this.ctx.audio.stuff?.('knock', { dur: 0.09, gain: 0.3, rate: 2.1 }); stage.fx.dust({ x: m.x, y: 0.03, z: m.z }, 0.2, 2); }
      const d = Math.hypot(hero.x - m.x, hero.z - m.z);
      if ((m.kind !== 'page' || m.low) && m.kind !== 'fire' && m.kind !== 'trader' && m.kind !== 'meet' && m.kind !== 'bell' && m.kind !== 'crown' && m.kind !== 'candle' && m.kind !== 'duel' && m.kind !== 'rope' && m.kind !== 'moor' && m.kind !== 'winch' && this.run.playing) {
        const r = (m.far || SEES[m.kind] || FAR) * (m.kind === 'stash' || m.far === SEES.stash ? (this.ctx.growth?.self.finds || 1) * (this.ctx.growth?.m.finds ?? 1) * this.run.graces.more('noir', 'finds') : 1); stage.fx.lure(m, m, clamp((r - d) / (r * 0.4)), m.kind === 'chest' || m.kind === 'loot');
      }
      if (d > reach(m) + 1.1) m.away = true; if (m.asked && !((BACK.has(m.kind) || m.page?.read) && this.returns(m, d, busy, dt))) continue;        // he has seen what is there: a finger opens it again, or he comes back and stands over it
      const calm = (HASTE.has(m.kind) || m.hot ? !this.ctx.enemies.some((e) => e.alive && e.aware && e.d < 2) : !busy) && hero.alive && hero.phase === 'free' && m.away && d < reach(m) && (hero.speed < 0.3 || hero.steer.mag < 0.5);
      m.near = calm ? m.near + dt * (hero.speed < 0.3 ? 2 : 1) : 0;
      if (m.near > DWELL[m.kind] && (m.kind === 'fire' || !this.held.has(m.uid || m.key))) { m.near = 0; m.away = false; this.run.script(this[m.kind](m)); return; }
    }
    if (!busy && this.run.playing) this.gleam();
  }
  // He had left it there, has walked away, and stands over it again without moving: he wants it after all.
  returns(m, d, busy, dt) {
    const { hero } = this.ctx; m.back = m.away && !busy && this.run.playing && hero.alive && hero.phase === 'free' && d < reach(m) && hero.speed < 0.3 ? (m.back || 0) + dt : 0;
    if (m.back < STANDS) return false; m.back = 0; m.asked = false; return true;
  }

  // ---- a finger -----------------------------------------------------------------------------------------------------
  // Whoever can have let something fall: those he fights, those one meets, himself.
  get armed() { const { enemies, hero } = this.ctx, { who } = this.run.meets || {}; return who?.nid ? [...enemies, hero, who] : [...enemies, hero]; }
  // The dead one can go through, and where each of them lies. An animal has nothing on it.
  *dead() { for (const e of this.ctx.enemies) if (!e.alive && e.body && !e.def.beast && !this.searched.has(e) && this.shut(e) && e.body.group?.visible !== false && !this.sunk(this.lies(e))) yield e; for (const p of this.laid) if (!this.searched.has(p) && this.shut(p) && !this.sunk(p) && this.ours(p)) yield p; }
  // One of those the place was painted with, and he can get to him without leaving it.
  ours(p) { let is = OURS.get(p); if (is === undefined) OURS.set(p, (is = within(this.ctx, p.x, p.z))); return is; }
  // The same, with the one who only looks dead: as long as she has not moved, nothing tells her from the others but what she does with her hands.
  *quiet() { yield* this.dead(); for (const e of this.ctx.enemies) if (e.alive && e.asleep && e.spawn.feigns && !this.sunk(e.body)) yield e; }
  // How many of them have been gone through in this place, by anybody.
  get dug() { if (!this.run.shared) return this.alone; let n = 0; for (const k of this.out.keys()) if (/^[ep] /.test(k)) n++; return n; }
  // Nobody has been through his pockets, and nobody is doing it.
  shut(o) { const k = this.pockets(o); return !this.out.has(k) && !this.held.has(k); }
  // The black is over it (rift.js): it cannot be seen, and nobody puts his hand there to find out.
  sunk(p) { const { rift } = this.run; return !!rift && rift.depth(p) > 0.05; }
  lies(o) { return o.body ? this.run.edges.of(o.body) : o; }
  // There is still something to look for on this one.
  holds(e) { const m = this.list.find((q) => q.body === e.body && !q.done); return !!m || (!this.searched.has(e) && this.shut(e) && e.body.group?.visible !== false && !this.sunk(e.body)); }
  // What they were holding, and what he has laid down himself: { l, e, at } with three places along it, from the hand to the iron. What was his alone is given back with the rest of it.
  *arms() {
    const of = (e) => e.body?.loose || [];
    for (const e of this.armed) if (!e.voided && e.type !== 'precedent' && e.type !== 'dueliste') for (const l of of(e)) {
      if (!WEAPONS[l.weapon] || l.piece.gone || l.mesh?.visible === false || this.out.has(this.iron(e, l)) || this.held.has(this.iron(e, l))) continue; const { pos: p, quat: q } = l.piece, d = e.body.weapons?.defs?.[l.weapon]?.blade || [0.2, 0.8]; if (p[1] < -1 || this.sunk({ x: p[0], z: p[2] })) continue;
      yield { l, e, at: [0, d[1] * 0.5, d[1]].map((y) => { qrot(V, 0, q, 0, 0, y, 0); return { x: p[0] + V[0], y: p[1] + V[1], z: p[2] + V[2] }; }) };
    }
  }
  // The tool of a villager does not call him when he has two better things to hold. He can still take it.
  calls({ l }) { const { hero, things } = this.ctx, good = (t) => t?.kind === 'weapon' && !WEAPONS[t.id].poor; return !WEAPONS[l.weapon].poor || !hero.weapon || !(good(things.at.held) && good(things.at.rest)); }
  // The nearest of them, from its nearest end. calls: only those that are worth being shown.
  arm(reach, calls = false) { const { hero } = this.ctx; let best = null, bd = reach; for (const a of this.arms()) { if (calls && !this.calls(a)) continue; const p = this.end(a), d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d < bd) { bd = d; best = a; } } return best; }
  end(a) { const { hero } = this.ctx, d = (p) => Math.hypot(p.x - hero.x, p.z - hero.z); return a.at.reduce((p, q) => (d(q) < d(p) ? q : p)); }
  // Under his feet, somebody who still has his pockets shut, or the iron he was holding.
  gleam() {
    const { stage, hero } = this.ctx, a = this.arm(HERE, true), best = this.under(HERE), k = (p) => 0.8 * clamp((HERE - Math.hypot(p.x - hero.x, p.z - hero.z)) / 1.4);
    if (a) stage.fx.lure(a.l, a.at[1], k(this.end(a))); if (best) stage.fx.lure(best, best, k(best));
  }
  under(reach) { const { hero } = this.ctx; let best = null, bd = reach; for (const o of this.quiet()) { const p = this.lies(o), d = Math.hypot(p.x - hero.x, p.z - hero.z); if (d < bd) { bd = d; best = p; } } return best; }
  // Touched: the chest, the page, a fire, somebody he stands over, a weapon on the ground. From a little further he walks there first. Nobody searches pockets with one of them near; with nothing in his hands he picks up what he can.
  touch(e) {
    const { hero, stage, director } = this.ctx, run = this.run, busy = director.pressing > 0; if (run.state !== 'place' || !run.playing || !hero.alive || hero.phase !== 'free') return false; if (busy && hero.weapon) { this.refuses(e); return false; } if (!busy && run.rift?.touch(e)) return true;
    const seen = (p, y = 0.25) => { const q = stage.toScreen({ x: p.x, y, z: p.z }); return Math.hypot(q.x - e.px, q.y - e.py); }, him = seen(hero, 0.8), far = (p) => Math.hypot(p.x - hero.x, p.z - hero.z);
    let best = null, bd = FINGER; for (const m of this.list) if (!busy && TOUCHED[m.kind] && !m.done && !m.waits && !(m.after > 0) && far(m) < (m.kind === 'fire' ? AFAR : WALKS)) { const d = seen(m, m.low ? 0.2 : TOUCHED[m.kind]); if (d < bd) { bd = d; best = { m }; } }
    if (!busy) for (const o of this.quiet()) { const p = this.lies(o), r = far(p); if (r > WALKS) continue; const d = Math.min(seen(p), r < OVER ? him + 20 : 1e9); if (d < bd) { bd = d; best = { o, p }; } }
    for (const a of this.arms()) { const p = this.end(a), r = far(p); if (r > WALKS) continue; const d = Math.min(...a.at.map((q) => seen(q, q.y)), r < OVER ? him + 26 : 1e9) + 10; if (d < bd) { bd = d; best = { a, p }; } }      // when the finger is not sure, the pockets come first
    if (!best) return false; const { a } = best; if (a) { if (far(best.p) < 0.9) run.script(this.picks(a)); else this.go(best.p, 0.5, () => { if (run.playing && hero.phase === 'free' && far(this.end(a)) < 1.3) run.script(this.picks(a)); }); return true; }
    if (best.m) { best.m.away = true; if (far(best.m) > reach(best.m) * 0.9) this.go(best.m, reach(best.m) * (best.m.kind === 'chest' || best.m.reach > NEAR[best.m.kind] ? 0.86 : 0.72), () => { best.m.asked = false; }); else { best.m.asked = false; best.m.near = 9; } return true; }
    const { o } = best, opens = () => { if (o.alive) o.getUp(); else run.script(this.search(o)); };                         // that one was not dead
    if (far(best.p) < OVER) opens(); else this.go(best.p, 0.55, () => { if (run.playing && director.pressing === 0 && far(best.p) < OVER + 0.3) opens(); }); return true;
  }
  // He would like to sit down, and one of them is too near for that, though not near enough to strike: he is told why nothing happens.
  refuses(e) {
    const { hero, stage, enemies } = this.ctx, m = this.list.find((q) => q.kind === 'fire' && !q.done && Math.hypot(q.x - hero.x, q.z - hero.z) < AFAR); if (!m || enemies.some((o) => o.alive && o.aware && (o.blow || o.d < SPARES))) return;
    const q = stage.toScreen({ x: m.x, y: 0.25, z: m.z }); if (Math.hypot(q.x - e.px, q.y - e.py) < FINGER) this.run.lines.say(UI.near, 2, 'low', 4);
  }
  go(p, stop, done) { const { hero } = this.ctx, a = Math.atan2(hero.x - p.x, hero.z - p.z); hero.auto = { x: p.x + Math.sin(a) * stop, z: p.z + Math.cos(a) * stop, speed: hero.pace, done }; }

  // Both hands in his pockets. The world does not wait.
  *search(o) {
    const { hero, audio, stage } = this.ctx, run = this.run, p = this.lies(o), still = () => hero.alive && hero.phase === 'free', k = this.pockets(o); if (!this.reaches(k)) return; let t = 0; this.searched.add(o); this.ctx.bus.emit('search', { hero, x: p.x, z: p.z });
    run.hold(); hero.gaze = yawOf(p.x - hero.x, p.z - hero.z); kneels(hero); audio.stuff?.('cloth', { dur: 0.55, gain: 0.32 }); stage.fx.dust({ x: p.x, y: 0.05, z: p.z }, 0.25, 2);
    if (o.husk) { yield (dt) => (t += dt) > TIPS || !still(); if (still()) { const l = Math.hypot(p.x - hero.x, p.z - hero.z) || 1, x = (p.x - hero.x) / l, z = (p.z - hero.z) / l; o.topples({ x: x * 0.5 + z * 0.6, y: 0, z: z * 0.5 - x * 0.6 }, 0.16, { x: p.x, y: 0.85, z: p.z }); } }           // she was only sitting because nobody had touched her
    yield (dt) => (t += dt) > KNEELS || !still(); if (!still()) { this.searched.delete(o); this.lets(k); hero.gaze = null; run.release(); return; }
    const got = this.has(k) ? pocket(run, o.body ? o.spawn?.has || o.type : 'laid', this.dug) : null; this.alone++; if (this.has(k)) this.empties(k); if (!got?.page) yield* this.gives(got, p); if (!got) run.lines.say(BODY.none, 0.9);
    rises(hero); hero.gaze = null; yield 0.08; run.release();
    if (got?.page) { const m = this.written(Object.assign(this.add('page', p), { key: null }), Math.floor(run.rng.next() * 1e9)); m.low = m.asked = true; m.away = false; yield* this.page(m); }      // it was against his skin
  }
  // What one of them was holding. It has served, and nobody made it for this. Of two that are the same he keeps the better one; one that is better made than his he may have too.
  *picks({ l, e, at: ends }) {
    const { hero, things, director } = this.ctx, run = this.run, p = this.end({ at: ends }), still = () => hero.alive && hero.phase === 'free', k = this.iron(e, l); if (!this.reaches(k)) return; let t = 0;
    run.hold(); hero.gaze = yawOf(p.x - hero.x, p.z - hero.z); kneels(hero); yield (dt) => (t += dt) > STOOPS || !still(); hero.gaze = null; if (!still() || l.piece.gone || !l.weapon || !this.has(k)) { this.lets(k); rises(hero); run.release(); return; }
    const id = l.weapon, w = WEAPONS[id], had = things.of(id), his = () => { if (l.mesh) l.mesh.visible = false; l.piece.remove(); l.weapon = null; this.empties(k); }; l.make ??= made(run.rng, id); if (w.lasts) l.left ??= used(run.rng, id, 0.35, 0.8, l.make).left; this.ctx.bus.emit('pick', { hero, id }); const t0 = thing(id, l.left, l.make), same = had && makeOf(had) >= makeOf(t0);
    if (same) { const n = had.left ?? lastsOf(had); if (w.lasts && l.left > n) { had.left = l.left; l.left = n; } if (things.where(had) === 'rest') things.move('rest', 'held'); this.ctx.audio.stuff?.('iron', { dur: 0.3, gain: 0.2, rate: 1.1 }); }
    else if (!hero.weapon || director.engaged > 0) { this.puts(t0); his(); }                                               // no time to look at it
    else yield* this.offers([t0], p, { kept: his, left: () => {} });
    this.lets(k);
    rises(hero); yield 0.05; run.release();
  }
  // Coins go into his purse by themselves. A thing comes up from where it was, and he decides.
  *gives(got, p) {
    if (!got) return; const { ui, stage, things } = this.ctx;
    if (got.coins) { const n = Math.round(got.coins * (this.ctx.growth?.m.coins ?? 1)); things.earn(n); ui.coins?.(n, shown(stage.toScreen({ x: p.x, y: 0.3, z: p.z }))); return; } yield* this.offers([got], p);
  }
  // All of them wait in the air until he has decided, and the world waits too, except where nobody has found him yet. kept(t), left(t): what becomes of each. What he throws away lies at his feet, unless somebody says otherwise.
  *offers(items, p, { kept = null, left = (t) => this.left([t]) } = {}) {
    const { hero, ui, stage, things } = this.ctx, run = this.run, waits = this.ctx.build.kind !== 'depart', list = [...items]; this.ctx.mind.twists(items); const y = p.high || 0.3, near = !run.focus; if (near) run.look((p.x + hero.x) / 2, Math.min(p.z, hero.z) - 2.7, 1, 1.45); if (waits) run.pause();
    const out = (t) => { const i = list.indexOf(t); if (i >= 0) list.splice(i, 1); };
    while (list.length) {
      const some = list.slice(0, MOST), n = list.length, how = yield ui.take({
        items: some, from: () => shown(stage.toScreen({ x: p.x, y, z: p.z })), to: () => shown(stage.toScreen({ x: hero.x, y: 0.9, z: hero.z })), finds: (t) => things.finds(t), beside: (t) => things.beside(t), swaps: (t) => things.swaps(t).map((q) => ({ t: q, place: things.where(q) })),
        keep: (t, give = null) => { if (give ? !things.swaps(t).includes(give) : !things.finds(t)) return false; out(t); this.puts(t, give); if (give && give.kind !== 'weapon') this.left([give]); kept?.(t); return true; }, leave: (t) => { out(t); left(t); },
      });
      if (how === 'bag') yield ui.pack(); else if (n - list.length < some.length) break;                                   // what is left there was his choice
    }
    yield* run.fires.joins(); yield* run.brew.joins(); if (waits) run.resume(); if (near) run.look(null);
  }

  // He has said already that he takes it, in front of its painting (ui/unveil.js): it is on him, and nothing more is shown. Only when he has no room he says what goes for it; if nothing does, it stays there. What he has sworn not to touch is said where he sees it.
  *grants(t, p, { kept = null, left = (q) => this.left([q]) } = {}) {
    const { ui, things } = this.ctx, l = things.swaps(t), arm = t.kind === 'weapon'; if (!l.length && !things.finds(t)) { yield* this.offers([t], p, { kept, left }); return; } let give = null;
    if (l.length) { const waits = !this.ctx.net?.busy; if (waits) this.run.pause(); give = yield ui.lets({ t, list: l, title: arm ? UI.arms : UI.packed, first: arm ? l[0] : null }); if (waits) this.run.resume(); if (!give || !things.swaps(t).includes(give)) { left(t); return; } }
    this.puts(t, give); if (give && !arm) this.left([give]); kept?.(t);
  }

  // ---- where his things are ---------------------------------------------------------------------------------------------
  // The lid goes up, and what is inside comes up with it. Each thing he touches is on him at once. What he leaves stays there.
  *chest(m) {
    if (!this.reaches(m.uid)) return; const { hero, stage } = this.ctx, run = this.run, look = (z, zoom) => run.look(m.x * 0.6 + hero.x * 0.4, m.z - z, 1, zoom); run.hold(); look(0.5, 1.35); yield* comes(this.ctx, m); if (m.lock && !m.open && !(yield* this.unlocks(m))) return; if (m.who === 'brawl' && this.has(m.uid)) run.brawl.opens(m); else if (m.who && !m.open && this.has(m.uid)) this.fills(m);
    if (m === this.first) this.ctx.bus.emit('unpacks');
    if (m.open) { look(3.1, 1.5); leans(hero, m); yield 0.55; } else { m.open = true; this.ctx.bus.emit('deed', { of: 'chests' }); yield* opens(this.ctx, m, (what) => { this.yields(m, what); if (what === 'gives') look(3.1, 1.5); }); }
    if (m.coins) { if (this.has(m.uid)) yield* this.gives({ coins: m.coins }, m); m.coins = 0; if (m.items.length) yield 1.5; }
    yield* this.lays(m); run.lines.busy = Math.max(run.lines.busy, 2.7); run.lines.weight = 1;
    rises(hero); hero.gaze = null; run.look(null); yield 0.3; run.release();
  }
  // Old boards, old iron, cloth: what it does under his hands.
  yields(m, what) {
    const { ui, audio, stage } = this.ctx, { fx } = stage, p = { x: m.x, y: 0.5, z: m.z + 0.1 }, { id } = m;
    if (what === 'grips') { if (id === 'chest') audio.stuff?.('lid', { dur: 0.5, gain: 0.55, rate: 1.1 }); else if (id === 'bag') audio.stuff?.('cloth', { dur: 0.5, gain: 0.45, rate: 0.8 }); }
    else if (what === 'gives') {
      if (id !== 'bag') { const was = m.sprite, now = stage.sprite?.(id + '_open', m.x, m.z, { flip: m.flip, s: m.s || 1 }); if (now) { m.sprite = now; was?.remove(); } } fx.dust(p, id === 'bag' ? 0.25 : 0.4, id === 'bag' ? 3 : 6); ui.buzz(id === 'barrel' ? 22 : 10);
      if (id === 'barrel') { audio.stuff?.('snap', { dur: 0.3, gain: 0.7, rate: 0.8 }); audio.stuff?.('knock', { dur: 0.2, gain: 0.8, rate: 0.7 }); fx.chips?.({ ...p, y: 0.95 }, { x: 0, y: 1, z: 0.3 }, 10, 'wood'); stage.cam?.shake?.(0.08, 0.3); }
    } else if (id !== 'bag') { audio.stuff?.('knock', { dur: 0.2, gain: id === 'chest' ? 0.5 : 0.35, rate: id === 'chest' ? 0.75 : 1 }); if (id === 'chest') ui.buzz(14); }
  }
  // What was in there. What he does not want stays in it. gone(t): this one is not there any more.
  *lays(m, gone = null) {
    const { things } = this.ctx; const his = m.items.filter((t) => t.kind === 'item' || t.kind === 'fire' || !things.has(t.id)), k = m.uid; if (!k || !this.ctx.net?.busy) m.items = his;          // alone, what he has already is not there; the others may want it
    if (this.has(k)) yield* this.offers(his, { x: m.x, z: m.z, high: 0.45 }, { kept: (t) => { m.items.splice(m.items.indexOf(t), 1); gone?.(t); }, left: () => {} }); if (this.has(k)) this.empties(k, m); m.done = !m.items.length; m.away = false; m.asked = true;
  }
  // Somebody who had his hands. He takes his own things off him, and what he takes is not on him any more.
  *body(m) {
    if (!this.reaches(m.uid)) return;
    const { hero, audio, stage } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); kneels(hero); run.look((m.x + hero.x) / 2, Math.min(m.z, hero.z) - 2.6, 1, 1.45); yield 0.4;
    audio.stuff?.('cloth', { dur: 0.8, gain: 0.42, rate: 0.82 }); stage.fx.dust({ x: m.x, y: 0.05, z: m.z }, 0.3, 3); yield 0.35;
    yield* this.lays(m, (t) => this.bares(m.him, t)); run.lines.busy = Math.max(run.lines.busy, 2.7); run.lines.weight = 1;
    rises(hero); hero.gaze = null; run.look(null); yield 0.15; run.release();
  }
  bares(e, t) {
    const b = e.body, on = t.kind === 'wear' && this.on(t); if (!b || b.gone) return;
    if (t.kind === 'weapon') { if (b.second === t.id) { b.bear(null); return; } const l = b.loose.find((q) => q.weapon === t.id); if (l) { if (l.mesh) l.mesh.visible = false; l.piece.remove(); } return; }
    if (on && e.look?.[on] === t.id) this.dress(e, { [on]: BARE[on] });
  }
  // The other way round: he has it on. False: it is not worn where one could see it.
  dons(e, t) { const on = this.on(t); if (!on || !e.look) return false; if (e.look[on] !== t.id) this.dress(e, { [on]: t.id, ...(t.black && { black: true }) }); return true; }
  dress(e, part) { const b = e.body, { kit } = this.ctx, look = (e.look = { ...e.look, ...part }), put = () => { if (!b.gone && e.look === look) b.wear(kit.shape(e.def.char, look, e.back)); }, wait = kit.clothes?.(look); if (wait) wait.then(put, () => {}); else put(); }
  // It is on him, or in his bag. The wool settles, some dust comes out of it.
  puts(t, give = null) { const { hero, stage } = this.ctx, on = t.kind === 'wear' && this.on(t); if (!take(this.run, t, give)) return; stage.fx.dust({ x: hero.x, y: on === 'legs' ? 0.3 : 0.9, z: hero.z + 0.15 }, 0.28, 3); if (t.kind === 'weapon' || on) hero.body.shrug?.(on ? 1 : 0.6); }
  // Behind a stone, under a plank.
  *stash(m) {
    if (!this.reaches(m.key)) return;
    const { hero, audio } = this.ctx, run = this.run; m.done = true;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); kneels(hero); audio.play('step_grass', { gain: 0.25, rate: 0.8 }); yield 0.5;
    if (this.has(m.key)) { this.ctx.bus.emit('deed', { of: 'stashes' }); this.empties(m.key); this.spent(m); yield* this.gives(m.coins ? { coins: m.coins } : m.who ? pocket(run, m.who) : m.wood && (this.ctx.things.has(m.found?.id) || !m.found) ? wooden(run, run.node, m.wood) : m.found, m); } rises(hero); hero.gaze = null; yield 0.1; run.release();
  }

  // ---- a hand still closed on something -----------------------------------------------------------------------------
  *loot(m) {
    if (!this.reaches(m.key)) return;
    const { hero, audio } = this.ctx, run = this.run; m.done = true;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); kneels(hero); audio.play('step_grass', { gain: 0.25, rate: 0.8 }); yield 0.38;
    if (this.has(m.key)) { this.empties(m.key); yield* this.offers(offer(run), m); } rises(hero); hero.gaze = null; yield 0.12; run.release();
  }
  // What he had thrown away, or laid down himself. He has touched it: he wants to see it again.
  *rest(m) {
    if (!this.reaches(m.uid)) return;
    const { hero } = this.ctx, run = this.run; run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); kneels(hero); yield 0.3;
    if (this.has(m.uid)) { yield* this.offers(m.items, m, { kept: (t) => { m.items.splice(m.items.indexOf(t), 1); }, left: () => {} }); if (m.uid && this.has(m.uid)) this.empties(m.uid, m); } m.done = !m.items.length; m.away = false; m.asked = true;
    rises(hero); hero.gaze = null; yield 0.12; run.release();
  }

  // ---- the fire -----------------------------------------------------------------------------------------------------
  // It warms each of them, as often as they want (fires.js). What lies beside it is there once.
  *fire(m) { yield* this.run.fires.rests(m); }

  // ---- the page -----------------------------------------------------------------------------------------------------
  *page(m) {
    if (this.run.oaths.has('page')) { this.run.lines.say(OATHS.refuses, 2.6, 'low', 4); return; }
    if (this.ctx.growth?.self.refuses === 'page') { this.run.lines.say(SURVIVORS.refuses, 2.6, 'low', 4); return; }
    if (!m.page.spent && !this.reaches(m.key)) return;
    const { hero, ui, audio, stage } = this.ctx, run = this.run;
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z);
    run.look(m.x, m.z, 0.5, 1.14);
    audio.play('page_touch', { gain: 0.9 });
    yield* tween(0.45, (k) => { stage.lights.dark = k * 0.75; });
    if (!m.page.spent && !this.has(m.key)) { stage.lights.dark = 0; hero.gaze = null; run.look(null); run.release(); return; }          // somebody else had it in his hand
    run.pause();
    // read: he has seen what is on it already, and has left it there. It asks him nothing any more.
    const { magic, things } = this.ctx; if (magic.knows(m.page.read)) m.page.read = null; const { read } = m.page, sign = read || this.sign(m), yes = yield ui.page({ sign: m.page.spent ? null : sign, read: !!read }), what = read ? 'won' : yes ? run.gaze(m) : 'refused', flame = magic.known.find((t) => t.id === LIT), held = flame ? [flame] : magic.known.length === SPELL.length ? magic.known : null; if (yes && !read && what !== 'spent') this.ctx.bus.emit('deed', { of: 'looks' }); if (what === 'lost' || what === 'refused') this.ctx.bus.emit('deed', { of: what });
    if (what === 'won' && !read) audio.play('void_open', { gain: 0.8, delay: -0.9 });
    else if (what === 'lost') audio.play('whisper', { gain: 0.9 });
    const gone = yield ui.pageResult(what, what === 'won' ? { sign, read: !!read, held, known: held && held.map((t) => t.id) } : undefined), takes = what === 'won' && (gone ?? !held) !== false;      // the same page answers, then closes by itself
    if (takes) { m.page.spent = true; m.page.read = null; magic.learn(sign, held ? things.where(held[gone]) : null); } else if (what === 'won') { m.page.spent = false; m.page.read = sign; m.asked = true; }
    run.resume();
    yield* tween(0.6, (k) => { stage.lights.dark = (1 - k) * 0.75; });
    hero.gaze = null; run.look(null); run.release();
    if (takes) this.empties(m.key); else this.lets(m.key);
    if (what === 'spent' || (m.low && takes)) m.done = true;
  }

  dispose() { this.wipes(); this.list.length = 0; this.laid = []; }
}
