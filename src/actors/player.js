import { COVER, marked } from '../data/forged.js';
import { BREATH, MOVES, ampOf, armOf, blowOf, breathOf, lastsOf, makeOf, nearer } from '../data/weapons.js';
import { clamp, lerp, smooth, turnTowards, wrapPi, yawOf } from '../core/mathx.js';
import { STEP, pace, takeStep, wayOf } from '../anim/steps.js';
import { UP, gets } from '../anim/floor.js';
import { SLIP, along, looks, lostTo, slipOf } from './slip.js';
import { takePass } from '../anim/pass.js';
import { outline } from '../game/outline.js';
import { BARE, MOST, WEARY, covered, guardOf, ironOf, metalOf, sameWear } from '../data/wear.js';
import { forged } from '../anim/assets.js';
import { ITEMS } from '../data/items.js';
import { Manner } from '../game/manner.js';
import { lip } from '../world/brink.js';
import { SUBTREE } from '../anim/skeleton.js';

const CUP = 1.5;                             // what he drinks gives back so much more out of the gold cup (game/maze.js)
const ONHEAD = new Set(['kettle', 'helm', 'helm_black', 'hoop', 'basinet', 'cap', 'skull', 'barbute', 'salade', 'armet', 'mask', 'mask_black']);

// The hero. Heavy but obedient: a line drawn on the glass is answered in the very step it is read, the weight comes after.
// The distance is never corrected for the player: the tip of the sword kills, the middle does not.
// Everything he does costs breath. With none left, nothing leaves.
// He walks. With nobody near he can also run (RUN), and it is heavy: it comes slowly, it turns wide and it does not stop at once. Whatever wants him is faster. Wounded, he drags himself.
// Once somebody is close he does not turn his back again: he comes at them, goes round them or backs away with his eyes on them.
export const PACE = { walk: 1.65, hurt: 1.0, least: 0.9, low: 0.25, sound: 0.62, side: 0.86, back: 0.7 };   // m/s whole, nearly out of light and at the very worst, the light at which the first two begin, and what is left of it sideways and backwards
// by: times his walk. up: m/s2 beyond the walk, down: when he lets go. turn: rad/s. bend: what is left of it across the way he faces. near: metres from which somebody awake makes him walk. lasts: seconds during which his weight still goes on
export const RUN = { by: 1.76, up: 2.1, down: 6, turn: 4.4, bend: 0.5, near: 8, lasts: 0.55 };
const TURN = 9, WATCH = 11, AIM = 17;
const GUARD = { near: 4.6, far: 6, keep: 0.8 };                        // metres: his eyes go to somebody this close, leave them this far; another one must be closer by this much
const REACH = { sword: 3.4, dagger: 3.2, spear: 4.4, axe: 3.4, hand: 3 };     // how far a blow looks for somebody to aim at
const GAP = { sword: 0.42, dagger: 0.16, spear: 0.7, axe: 0.34, hand: 0.05 };    // the step forward stops this far from their skin
const PEACE = { wait: 3, near: 8 };                                  // seconds with nobody to strike before the weapon goes back where it sleeps, metres at which somebody brings it out again
// One quick step, left, right or away, never a roll. Nobody near: there is nothing to step away from.
export const DODGE = { ...STEP, safe0: 0.0, safe1: 0.2, rest: 0.2, near: 10 };
export const PARRY = { window: 0.2, open: 0.25, turn: 1.75, front: 1.2, reply: 1.25 };   // the blade is up this long; turns this far towards who strikes; stops what comes from this far off his front
export const FLOOR = { most: 3.4, flows: 0.74, safe: 0.35 };              // knocked to the ground: seconds he stays there if he wants nothing; the part of getting up after which he can already do something else; seconds during which nothing reaches him once he is on his feet
const KEEP = { load: 0.45, dodge: 0.42, parry: 0.22, use: 0.6, cast: 0.6 }, LINES = 3;            // how long a command waits for its turn: no line is ever lost
const CHARGE = 0.25;                                                 // held this long after the weapon is up: fully loaded
const WORN = 4, BREAKS = 0.32, FAR = 1.1, HOLDS = 0.24;              // it can be heard giving way for its last bodies; seconds before he lets go of what is left of it; metres looked at behind somebody; seconds somebody hangs on the tines

const BUSY = new Set(['line', 'strike', 'load', 'use', 'cast', 'parry', 'dodge']);
export class Player {
  constructor(ctx) {
    this.ctx = ctx; this.slip = this.shade = null;                               // whom he is going round (slip.js); the black he goes through on his way, when he does
    this.team = 'hero'; this.type = 'hero'; this.radius = 0.3; this.poise = 0; this.hp = this.maxHp = 1;
    this.x = this.z = this.yaw = this.vx = this.vz = 0;
    this.wounds = { total: 0, seg: {} };
    this.mods = { sight: 1 };                                        // read by the dead and by applyHit
    this.force = this.dexterite = this.lungs = 1;                    // what the relics change
    this.steer = { x: 0, z: 0, mag: 0, run: false };                             // where the thumb points, in world space
    this.act = { id: '', move: null, def: null, t: 0, pt: 0, heavy: false, advance: 0, charged: false, hits: 0, slot: 0, line: 0, amp: 0.5, roll: 0 };
    this.targets = []; this.queue = Array.from({ length: LINES }, () => ({ x: 0, y: 0, len: 0, id: 0, t: 0, px: 0, py: 0 })); this.waiting = 0;
    this.body = null; this.strike = null; this.token = 0; this.slot = 0; this.look = { ...BARE };
    this.manner = new Manner();                                      // how he fights: what will be left of it in his body
    this.using = null; this.cures = []; this.eased = 0;                              // what he is drinking, eating or tying; what goes on working in him: { left (seconds), rate }
    this.casting = null;                                             // what his open hand is calling: game/magic.js
    this.unseen = 0; this.cloak = null; this.brand = null; this.mire = 1;               // what it has done to him: seconds during which nobody sees him, what he wears over himself, what is left of his steps in it
    this.revive();
  }

  revive() {
    this.slip = null; this.whole();
    this.light = 1; this.alive = true; this.phase = 'free'; this.iframe = false; this.loading = false; this.held = false; this.unseen = 0; this.cloak = null; this.brand = null; this.mire = 1;
    this.want = null; this.wantT = 0; this.wantX = this.wantZ = 0; this.waiting = 0; this.floor = null;
    this.second = null; this.side = 0; this.sideT = 0; this.lx = this.ly = 0; this.dodgeT = 0; this.restT = 0; this.parryT = 0; this.open = 0;
    this.breath = 1; this.winded = false; this.breathT = 0; this.gaspT = 0;
    this.safe = 0; this.stagger = 0; this.reply = 0; this.target = null; this.foe = null; this.locked = 0; this.auto = null; this.still = 0;
    this.lame = false; this.kit = ''; this.armed = this.ready = true; this.calm = 0; this.first = false;      // armed: the weapon should be in his hands; ready: how he carries himself now; first: it has not struck since it was asleep
    this.vx = this.vz = this.kx = this.kz = this.ran = 0; this.wounds.total = 0; this.wounds.seg = {}; this.token++;
    this.act.move = null; this.using = this.casting = null; this.cures.length = 0; this.body?.bring?.(null); this.snapped = 0;
  }

  equip(id, def = null) { if (this.snapped) { this.snapped = 0; this.body?.drop?.(); } this.weapon = id || null; this.weaponDef = def || marked(armOf(id), this.ctx?.relics?.marks?.[id]); this.side = 0; this.armed = true; this.calm = 0; this.body?.equip(id); this.bear(this.second); }
  // One of the two he had, when he takes a third one: it lies at his feet, as it is.
  lays(t) { const l = this.body?.putDown?.(t.id, t.left || lastsOf(t) || undefined); if (l) l.make = makeOf(t); }
  // The weapon he carries and does not use.
  bear(id) { this.second = id; this.body?.bear?.(id); }
  // Who he is and what he has on: src/data/wear.js.
  // guards: what they keep away, when it is known better than by their names: how well each is made (things.js).
  wear(on = null, guards = null) {
    const look = { ...this.look, ...on }, same = this.look && sameWear(look, this.look); this.look = look; if (!same || guards || !this.keeps) { this.keeps = guards || guardOf(look); if (this.ctx?.relics?.marks?.[look.top] === 'cover') for (let i = 0; i < this.keeps.length; i++) this.keeps[i] *= COVER; }
    if (!same) this.dons();
  }
  // The iron he has on, over his clothes. Under a hood nobody sees what is on his head.
  straps() {
    const { body: b, look, ctx } = this, { assets, relics } = ctx; if (!b?.straps) return; const hood = covered(look), l = [...ironOf(look), ...(relics?.iron || []).filter((n) => !hood || !ONHEAD.has(n))];
    if (l.length && b.mesh && !forged(b.weapons, l)) { assets?.gear?.(l).then(() => { if (this.body === b) this.straps(); }, () => {}); return; } b.straps(l); b.plates?.(...metalOf(look));
  }
  // What he should have on goes on his body: now, or when it arrives. One that got lost is asked for again in the next place.
  dons() {
    this.straps(); const { look, body: b } = this, w = this.ctx.assets?.wardrobe; if (!w || !look || !b?.mesh || sameWear(look, b.asset.look)) return;
    const kit = this.ctx.kit, put = () => { if (this.look === look && this.body === b) { if (!look.her !== !b.asset.look?.her) this.ctx.reborn?.(); else b.wear(look.her && kit?.shape ? kit.shape('hero', look) : w.dress(this.ctx.assets.chars.hero, look)); } };          // the bones of a woman are not his: it takes another body
    if (w.ready(look)) put(); else w.need(look).then(put, () => {});
  }
  // What his clothes keep of a blow there.
  cloth(seg) { return Math.min(MOST, (this.keeps?.[seg] || 0) + (this.ctx.relics?.guards?.[seg] || 0)); }
  // He needs his hands, and nobody is near: the weapon goes back where it sleeps now.
  frees() { if (this.phase === 'free' && !this.foe && !this.threatNear(PEACE.near)) { this.armed = false; this.calm = PEACE.wait; } }
  // Nothing has begun yet: it sleeps.
  asleep() { this.armed = false; this.first = true; this.calm = PEACE.wait; this.body?.sheath?.sleep(); }
  place(x, z, yaw) { this.slip = null; if (!this.shade?.goes) this.whole(); this.skewer = null; if (this.floor) { this.floor = null; this.body?.upright?.(); this.setPhase('free'); } if (this.snapped) this.letGo(); this.body?.tidy?.(); this.foe = null; this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.kx = this.kz = this.ran = 0; const b = this.body; if (b) { b.x = x; b.z = z; b.y = 0; b.yaw = yaw; } }

  // ---- commands -----------------------------------------------------------------------------------------------------
  // Events of src/core/input.js. y > 0 is up the screen, that is -z.
  command(e) {
    if (!this.alive) return;
    const k = e.type;
    if (k === 'grow' || k === 'cut') { this.refine(e); return; }
    if (k === 'lower') { this.lower(); return; }
    if (k === 'release') { if (this.loading) this.fall(this.ahead()); else if (this.want === 'load') this.draw(this.ahead()); return; }      // a hand without a finger (bots): straight down on them
    if (this.locked > 0 || (this.sworn && (k === 'use' || k === 'cast'))) return;
    if (this.inHand && BUSY.has(k) && this.inHand(k)) return;                      // there is something in his left hand that he has to put down first (game/vigil.js)                                     // sworn: this sword, and nothing else (game/duel.js)
    if (k === 'line') this.draw(e);
    else if (k === 'strike') this.draw(this.next());                          // any blow, to the other side
    else if (k === 'load') { this.held = true; this.ask('load'); }
    else if (k === 'use') { if (this.phase === 'use') return; this.held = false; this.waiting = 0; this.wantAt = e.place || 'quick' + (e.x || 0); this.ask('use'); }
    else if (k === 'cast') { if (this.phase === 'cast') return; this.held = false; this.waiting = 0; this.castAt = { place: e.place || (e.x > 0 ? 'spell' + (e.x - 1) : null), px: e.px || 0, py: e.py || 0 }; this.ask('cast'); }
    else if (k === 'dodge') { if (!this.foe && !this.threatNear(DODGE.near)) return; this.held = false; this.waiting = 0; this.ask('dodge', e.x || 0, -(e.y || 0)); }
    else if (k === 'parry') { this.held = false; this.waiting = 0; if (this.want !== 'dodge') this.ask('parry'); }
    else return;
    this.auto = null;
  }
  ask(what, x = 0, z = 0) { this.want = what; this.wantT = KEEP[what]; this.wantX = x; this.wantZ = z; }
  // A line that a bot asks for without a direction: the sweep that comes naturally after the last one.
  next() { const s = this.side ? -this.side : 1, c = s * Math.cos(this.yaw), u = s * GROUND * Math.sin(this.yaw), l = Math.hypot(c, u) || 1; NEXT.x = c / l; NEXT.y = u / l; return NEXT; }
  ahead() { const t = this.target, y = t ? yawOf(t.x - this.x, t.z - this.z) : this.yaw, g = glassOf('light3', 0, y, NEXT), l = Math.hypot(g.x, g.y) || 1; g.x /= l; g.y /= l; return g; }

  draw(e) {
    if (this.want === 'load') this.want = null;
    this.held = false;
    if (this.loading) { this.fall(e); return; }
    if (this.waiting === LINES) return;
    const q = this.queue[this.waiting++]; q.x = e.x; q.y = e.y; q.len = e.len || 0; q.id = e.id || 0; q.t = 0.7 + 1.7 * this.weaponDef.rest[1]; q.px = e.px || 0; q.py = e.py || 0;
  }
  // The finger goes on: the blow it began follows it until the weapon leaves, one that waits learns what it will be.
  refine(e) {
    for (let i = 0; i < this.waiting; i++) if (this.queue[i].id === e.id) { const q = this.queue[i]; q.x = e.x; q.y = e.y; q.len = e.len; return; }
    const a = this.act;
    if (!e.id || a.line !== e.id || this.phase !== 'wind' || this.loading || !a.move) return;
    const amp = ampOf(e.len, this.ctx.input?.unit), r = this.read(e.x, e.y, a.heavy, a.prev, a.keep);
    if (r.clip !== a.id && a.t < a.move.wind * 0.4 && !a.heavy) { const t = a.t; this.blow(e, false, t); return; }
    if (r.clip === a.id) { a.roll = r.roll; this.lx = e.x; this.ly = e.y; }
    this.size(amp);
  }

  // How far he goes with it: the length of the line, until the weapon leaves.
  size(amp) {
    const a = this.act; if (Math.abs(amp - a.amp) < 0.01 && a.sent === a.roll) return;
    a.amp = amp; Object.assign(a.move, blowOf(this.weaponDef, a.id, amp, a)); a.move.wind = a.wind;
    const c = this.body.anim.act; if (c) { c.roll = a.roll; c.amp = amp; c.step = a.move.step; } a.sent = a.roll;
  }

  canStrike() {
    const p = this.phase, a = this.act;
    if (p === 'free') return true;
    if (p === 'recover') return a.move ? a.pt >= a.move.rest : this.open <= 0;
    return p === 'dodge' && (this.slip?.shade ? this.dodgeT > SLIP.sinks + 0.06 : this.dodgeT >= this.long * 0.78);                   // the end of a dodge flows into the blow
  }
  canDodge() {
    const p = this.phase, a = this.act; if (this.restT > 0) return false;
    return p === 'free' || p === 'recover' || (p === 'cast' && this.casting?.sent) || (p === 'wind' && (this.loading || a.t < a.move.wind * 0.6)) || (p === 'stagger' && this.stagger < 0.1);
  }
  canParry() {
    const p = this.phase, a = this.act;
    return p === 'free' || (p === 'cast' && this.casting?.sent) || (p === 'recover' && (!a.move || a.pt >= a.move.rest * 0.2)) || (p === 'wind' && (this.loading || a.t < a.move.wind * 0.85)) || (p === 'dodge' && this.dodgeT > this.long - 0.06) || (p === 'stagger' && this.stagger < 0.06);
  }

  canUse() { return this.phase === 'free' || (this.phase === 'recover' && this.canStrike()); }

  // ---- what he uses up ----------------------------------------------------------------------------------------------
  // It takes both hands and a moment (src/data/items.js). He stands there: no step, no blade, no way out of it before it is down. A blow in between and it is still in his bag, for the next time he dares.
  use(place) {
    const { things, bus, run } = this.ctx, t = things?.get(place), sewn = run?.boons?.sewn > 0; if (t?.kind === 'fire') return run.fires.lays(t); let item = t?.kind === 'item' ? ITEMS[t.id] : null; if (!item || run?.boons?.refuses(t)) return false; if (sewn && item.how === 'eat') item = { ...item, how: 'bind' };       // his lips are sewn: he lays them on his wound
    const name = 'use_' + item.how, { anim } = this.body, m = anim.clips.has?.(name) ? anim.clips.get(name).def.marks : { take: 0.3, done: item.time, gone: item.time, end: item.time + 0.3 };
    this.loading = false; this.auto = null; this.side = 0; this.waiting = 0; this.open = 0; this.act.move = null; this.still = 0; this.target = null;
    this.using = { thing: t, item, name, m, t: 0, rate: (m.done / item.time) * (this.ctx.growth?.hands ?? 1), has: false, done: false, gone: false };
    this.setPhase('use'); anim.pose(name, { from: 0, rate: this.using.rate, blend: 0.12, loop: false }); bus.emit('use', { hero: this, thing: t, item, what: 'begin', rate: this.using.rate }); return true;
  }
  // What a remedy does for him at once, and how much life it gives back in all: the same wherever he takes it from (src/game/wounds.js).
  swallows(item) {
    const { growth, mind, things } = this.ctx; if (item.breath) this.inhale(item.breath); if (item.eases) this.eased = item.eases; if (item.clears) mind?.clears(item.clears);
    return item.light * (growth?.heal ?? 1) * (item.how === 'drink' && things.has('hanap') ? CUP : 1);
  }
  consume(dt) {
    const u = this.using, { m, item, thing } = u, { bus, things } = this.ctx, b = this.body, tell = (what) => bus.emit('use', { hero: this, thing, item, what, rate: u.rate }); u.t += dt * u.rate;
    if (!u.has && u.t >= m.take) { u.has = true; b.bring?.(thing.id); tell('take'); }
    if (!u.done && u.t >= m.done) { u.done = true; things.lose(thing); this.cures.push({ left: item.last, rate: this.swallows(item) / item.last }); tell('done'); }
    if (!u.gone && u.t >= m.gone) { u.gone = true; b.bring?.(null); }
    if (this.phase === 'use' && u.done && u.gone) this.setPhase('free');                                      // his hands are his own again. What is left of the movement goes on if he has nothing better to do
    const his = b.anim.still?.name === u.name; if (u.t < m.end && (this.phase === 'use' || his)) return; if (his) b.anim.pose(null, { blend: 0.2 }); this.using = null;
  }
  // Somebody has struck him, or it is over.
  spoil() { const u = this.using, c = this.casting; if (c) { this.casting = null; this.body.bring?.(null); if (!c.sent) this.ctx.bus.emit('cast', { hero: this, thing: c.thing, id: c.id, bone: c.bone, what: 'broken', call: c }); } if (!u) return; this.using = null; this.body.bring?.(null); if (!u.done) this.ctx.bus.emit('use', { hero: this, thing: u.thing, item: u.item, what: 'broken', rate: u.rate }); }
  // ---- black magic --------------------------------------------------------------------------------------------------
  // His open hand, for as long as it takes (src/data/spells.js). He stands there, and there is no way out of it before it has left him. A blow in between, and nothing has been spent.
  cast({ place, px, py }) {
    const { magic, bus } = this.ctx, c = magic?.answer(this, place, px, py); if (!c) return false;
    const { anim } = this.body, name = `cast_${c.bone ? 'bone' : c.def.how}`, own = `${name}_${this.ready ? anim.kit : anim.kit === 'spear' ? 'easy' : 'free'}`, clip = anim.clips.has?.(own) ? own : 'hurt', m = clip === own ? anim.clips.get(own).def.marks : { go: 0.3, end: 0.55 };
    this.loading = false; this.auto = null; this.side = 0; this.waiting = 0; this.open = 0; this.act.move = null; this.still = 0; this.target = null; this.casting = c;
    this.setPhase('cast'); anim.play(clip, { rate: m.go / c.wind, blend: 0.1 }); if (c.bone) this.body.bring?.(c.thing.id); bus.emit('cast', { hero: this, thing: c.thing, id: c.id, bone: c.bone, what: 'begin', call: c }); return true;
  }
  conjure(dt) {
    const c = this.casting; if (this.phase !== 'cast') { this.casting = null; return; } c.t += dt;                         // a step aside: what has left him does not need him any more
    if (!c.sent && c.t >= c.wind) { c.sent = true; if (c.bone) this.body.bring?.(null); this.ctx.magic.send(this, c); }
    if (c.sent && c.t >= c.wind + c.rest) { this.casting = null; this.setPhase('free'); }
  }

  // It goes on working for a while.
  mend(dt) {
    const l = this.cures, most = this.ctx.relics?.maxLight ?? 1;
    for (let i = l.length - 1; i >= 0; i--) { const c = l[i], d = Math.min(dt, c.left); this.light = Math.max(this.light, Math.min(most, this.light + d * c.rate)); if ((c.left -= d) <= 1e-6) l.splice(i, 1); }
  }

  // ---- breath -------------------------------------------------------------------------------------------------------
  spend(v) {
    const g = this.ctx.growth; this.breathT = Math.max(this.breathT, BREATH.wait); if (g?.free > 0) return; if (this.breath <= 0 && g?.price) { this.light = Math.max(0.02, this.light - v * g.price); return; }                        // there are wounds after which nothing costs anything, for a while
    this.breath -= v * this.lungs; g?.spent(v);
    if (this.breath <= 0.004) { this.breath = 0; this.winded = true; this.breathT = BREATH.empty * (g?.empty ?? 1); g?.emptied(); }
  }
  // Air, at once.
  inhale(v) { this.breath = Math.min(1, this.breath + v); this.winded = false; this.breathT = Math.min(this.breathT, 0.15); }
  // Is there enough to begin something? Whatever is left is enough.
  able() {
    if ((this.breath > 0 && !this.winded) || (this.ctx.growth?.price && this.light > PAYS)) return true;
    if (this.gaspT <= 0) { this.gaspT = 0.7; this.ctx.bus.emit('gasp', { hero: this }); }
    return false;
  }
  breathe(dt) {
    if (this.gaspT > 0) this.gaspT -= dt;
    if (this.breath >= 1) return;
    if (this.breathT > 0) { if (this.phase !== 'hit' && !(this.phase === 'wind' && !this.loading)) this.breathT -= dt; return; }
    this.breath = Math.min(1, this.breath + dt / BREATH.full * (this.eased > 0 ? 1.5 : 1) * (this.loading ? 0.4 : 1) * (this.ctx.growth?.back ?? 1) * (this.ctx.things?.ease ?? 1) * this.cost('back'));      // what he has learnt, under what he carries, with what is open on him
    if (this.winded && this.breath > 0.12) this.winded = false;
  }

  // ---- one step -----------------------------------------------------------------------------------------------------
  step(dt) {
    const b = this.body;
    if (!this.alive) { b.update(dt); return; }
    const a = this.act;
    a.t += dt; a.pt += dt;
    if (this.safe > 0) this.safe -= dt;
    if (this.reply > 0) this.reply -= dt;
    if (this.locked > 0) this.locked -= dt;
    if (this.phase === 'free' && this.sideT > 0) { this.sideT -= dt; if (this.sideT <= 0) this.side = 0; }
    if (this.phase === 'stagger') { this.stagger -= dt; if (this.stagger <= 0) this.setPhase('free'); }
    if (this.phase === 'dodge') { this.dodgeT += dt; if (this.dodgeT >= this.long) { this.slip = null; this.restT = DODGE.rest; this.setPhase('free'); } } else if (this.restT > 0) this.restT -= dt;
    if (this.shade) this.shades(dt);
    if (this.phase === 'parry') { this.parryT += dt; if (this.parryT > this.window) { this.open = PARRY.open; this.setPhase('recover'); } }
    else if (this.open > 0) { this.open -= dt; if (this.open <= 0 && this.phase === 'recover' && !a.move) this.setPhase('free'); }
    if (this.skewer && (this.skewer.t -= dt) <= 0) { this.skewer.rag.loosen(); this.skewer = null; }
    if (this.snapped && (this.snapped += dt) > BREAKS && (this.phase === 'free' || this.snapped > 0.9)) this.letGo();
    this.breathe(dt); if (this.eased > 0) this.eased -= dt; if (this.cures.length) this.mend(dt); if (this.floor) { this.lies(dt); return; } if (this.using) this.consume(dt); if (this.casting) this.conjure(dt);
    if (this.want || this.waiting) this.serve(dt);
    this.watch(); if (this.foe) this.manner.near(dt);
    this.iframe = this.safe > 0 || (this.phase === 'dodge' && !(this.slip && !this.slip.shade) && this.dodgeT >= DODGE.safe0 && this.dodgeT <= (this.slip ? SLIP.safe : DODGE.safe1));
    if (this.loading) this.hold();
    this.peace(dt);
    this.bearing();
    this.face(dt);
    this.walk(dt);
    b.x = this.x; b.z = this.z; b.yaw = this.yaw;
    b.update(dt);
    if (this.phase === 'hit' && this.strike) this.cut();
    if ((this.phase === 'wind' || this.phase === 'hit') && b.anim.act === null) { this.loading = false; this.setPhase('free'); }      // his arms are doing something else: nobody would ever tell him that the blow is over
  }

  serve(dt) {
    const w = this.want === 'load' && this.waiting ? null : this.want;                     // the lines already drawn leave first
    if (w === 'use' || w === 'cast') { if (this.canUse()) { this.want = null; if (w === 'use') this.use(this.wantAt); else this.cast(this.castAt); } else if ((this.wantT -= dt) <= 0) this.want = null; }
    else if (w) {
      if (w === 'dodge' ? this.canDodge() : w === 'parry' ? this.canParry() : this.canStrike()) {
        this.want = null; if (!this.able()) return;
        if (w === 'dodge') this.dodge(this.wantX, this.wantZ); else if (w === 'parry') this.parry(); else this.load();
        return;
      }
      if (!(w === 'load' && this.held) && (this.wantT -= dt) <= 0) this.want = null;       // a finger that stays down keeps asking
    }
    if (!this.waiting) return;
    if (this.canStrike()) { const q = this.shift(); if (!this.able()) this.waiting = 0; else this.blow(q, false); return; }
    for (let i = 0; i < this.waiting; i++) this.queue[i].t -= dt;
    if (this.queue[0].t <= 0) this.shift();
  }
  shift() { const l = this.queue, q = l[0]; for (let i = 1; i < this.waiting; i++) l[i - 1] = l[i]; l[--this.waiting] = q; return q; }

  setPhase(p) { if (p === this.phase) return; this.phase = p; if (p === 'free') { this.strike = null; this.act.move = null; this.sideT = 0.5; } this.ctx.bus.emit('phase', { who: this, phase: p, move: this.act.id }); }

  // ---- blows --------------------------------------------------------------------------------------------------------
  // Which blow is this line, for this body, towards that man? Always the same answer to the same question.
  read(x, y, loaded, prev, keep) {
    const t = this.target, w = this.weaponDef, face = t ? yawOf(t.x - this.x, t.z - this.z) : this.aimYaw ?? this.yaw, down = !!t?.low && w.truth?.type === 'low';
    return readLine(w, face, x, y, prev, keep, loaded, !down && !!this.body.anim.clips?.has?.('rise'), down);
  }

  // q: {x, y, len, id, px, py}. late: seconds already spent in a wind-up whose line has changed its mind.
  blow(q, loaded, late = 0) {
    if (this.snapped) this.letGo(); const w = this.weaponDef, a = this.act, again = late > 0;
    if (!again) { a.keep = this.side ? q.x * this.lx + q.y * this.ly : 1; a.prev = this.side; }
    this.target = this.aim(q.x, q.y, q.px, q.py);
    const low = this.target ? null : this.fallen(); this.body.aimAt = low; if (low) this.aimYaw = yawOf(low.x - this.x, low.z - this.z);
    const r = this.read(q.x, q.y, loaded, a.prev, a.keep), amp = ampOf(q.len || 0, this.ctx.input?.unit);
    a.born = !!(a.prev && r.side && r.side !== a.prev); a.same = !!(a.prev && r.side === a.prev); a.loaded = loaded; a.force = this.force; a.dexterite = this.dexterite;
    const m = blowOf(w, r.clip, amp, a); if (again) m.wind = Math.max(0.05, m.wind - late);
    a.heavy = loaded; a.id = r.clip; a.def = MOVES[r.clip]; a.move = m; a.wind = m.wind; a.amp = amp; a.roll = a.sent = r.roll; a.line = q.id || 0;
    a.t = a.pt = 0; a.advance = 0; a.hits = 0; a.swung = false; if (!loaded) a.charged = false;
    this.side = r.side; this.lx = q.x; this.ly = q.y;
    this.loading = false; this.auto = null; this.still = 0; this.open = 0;
    if (!again) { a.paid = breathOf(w, loaded ? amp : 0, loaded, this.force) * this.cost('blow'); this.spend(a.paid); a.first = this.first; this.first = false; }
    this.start(m, r.roll, amp, a.born ? 0.05 : loaded ? 0.09 : 0.06, false, amp < 0.55 ? blowOf(w, r.clip, 0.55, a).end : m.end);      // the finger has only begun: the arms expect a line of middle length
    if (!again) this.ctx.relics?.onStrike(a);
  }
  start(m, roll, amp, blend, hold, end = m.end) {
    const token = ++this.token;
    this.strike = new this.ctx.kit.Strike(this.body, m, this.weaponDef); this.cleave = null;
    if (this.phase === 'wind') this.phase = 'again';                           // a blow that takes the place of another is announced too
    this.setPhase('wind');
    this.body.anim.play(m.clip, { wind: m.wind, hit: m.hit, end, hold, blend, roll, amp, step: m.step, onPhase: (p) => { if (token === this.token) this.onPhase(p); } });
  }

  // The weapon goes up and stays there.
  load() {
    if (this.snapped) this.letGo(); const w = this.weaponDef, a = this.act, h = heavyOf(w.heavy, w.class);
    this.aimYaw = null; this.target = this.aim(0, 0); this.body.aimAt = null;
    a.id = w.heavy; a.def = h; a.move = { ...h, step: nearer(h.step), wind: Math.min(h.wind, 0.2 + w.wind * 0.6) * (this.ctx.growth?.load ?? 1), rest: h.end * 0.8 }; a.heavy = true; a.charged = false; a.t = a.pt = 0; a.advance = 0; a.hits = 0; a.swung = false; a.line = 0; a.amp = 0.5; a.roll = 0;
    this.loading = true; this.auto = null; this.still = 0; this.side = 0; this.open = 0;
    this.start(a.move, 0, 0.5, 0.12, true);
    if (!this.held) this.lower();
  }
  hold() {
    const a = this.act;
    if (!a.charged && a.t >= a.move.wind + CHARGE * (this.ctx.growth?.load ?? 1)) { a.charged = true; this.ctx.bus.emit('charged', { hero: this }); }
  }
  // The line that lets it fall. A weapon that was hardly up gives a plain blow.
  fall(e) {
    const a = this.act, up = a.t > a.move.wind * 0.55, clip = a.move.clip;
    a.prev = 0; a.keep = 1; this.target = this.aim(e.x, e.y, e.px, e.py);
    if (!up) { this.loading = false; this.blow(e, false); return; }
    const r = this.read(e.x, e.y, true, 0, 1);
    if (r.clip !== clip) { this.blow(e, true); return; }
    // The pose is the right one already: it leaves from there.
    const w = this.weaponDef, amp = Math.max(0.35, ampOf(e.len || 0, this.ctx.input?.unit)); a.born = a.same = false; a.loaded = true; a.force = this.force; a.dexterite = this.dexterite;
    const m = blowOf(w, clip, amp, a); a.id = clip; a.move = m; a.wind = m.wind; a.amp = amp; a.roll = a.sent = r.roll; a.line = e.id || 0; a.t = 0; a.def = MOVES[clip];
    this.loading = false; this.side = 0; this.lx = e.x; this.ly = e.y; this.strike.move = m; a.paid = breathOf(w, amp, true, this.force) * this.cost('blow'); this.spend(a.paid); a.first = this.first; this.first = false;
    const c = this.body.anim.act; if (c) { c.roll = r.roll; c.amp = amp; c.step = m.step; }
    this.body.anim.release?.(); this.ctx.relics?.onStrike(a);
  }
  lower() {
    this.held = false; if (this.want === 'load') this.want = null;
    if (!this.loading) return;
    this.loading = false; this.token++; this.body.anim.stop?.(0.2); this.setPhase('free');
  }

  onPhase(p) {
    if (!this.alive) return;
    const a = this.act; a.pt = 0;
    if (p === 'hit') {
      this.loading = false;
      const v = breathOf(this.weaponDef, a.amp, a.heavy, this.force) * this.cost('blow') - (a.paid || 0); if (v > 0) this.spend(v); a.paid = 0;       // the length of the line is known: it is paid for
      this.setPhase('hit'); this.manner.blow(a.id, a.heavy);
    } else if (p === 'recover') { if (this.phase === 'hit' && !a.hits) this.ctx.bus.emit('miss', { attacker: this }); this.setPhase('recover'); }
    else if (p === 'end' && (this.phase === 'recover' || this.phase === 'hit' || this.phase === 'wind')) this.setPhase('free');
  }

  // Whom he sees: those who are there, and those who are only in his mind (game/mind.js).
  get foes() { const f = this.ctx.mind?.figures; return f?.length ? [...this.ctx.enemies, ...f.filter((e) => !e.leaving)] : this.ctx.enemies; }
  // Who is this blow for? The stick decides, unless his eyes are already on somebody; then whoever stands in front, or is close.
  // Somebody the line crosses on the glass comes first.
  aim(lx = 0, ly = 0, px = 0, py = 0) {
    const s = this.steer, held = this.foe, led = s.mag > 0.25 && !held, face = led ? yawOf(s.x, s.z) : this.yaw, reach = REACH[this.weaponDef.class], stage = this.ctx.stage;
    let best = null, bs = 1e9;
    for (const e of this.foes) {
      if ((!e.alive && !e.husk) || e.hidden) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz) - e.radius + (e.husk || e.baits ? 1 : 0);                 // one of the dead who sit there, or who lets him pass: after anybody else
      if (d > reach) continue;
      const off = Math.abs(wrapPi(yawOf(dx, dz) - face));
      if (led && off > 1.31) continue;
      let s0 = d + off * (led ? 1.6 : 0.9) - (e === (held || this.target) ? 0.35 : 0) - (held && s.mag > 0.25 && Math.abs(wrapPi(yawOf(dx, dz) - yawOf(s.x, s.z))) < 0.6 ? 0.5 : 0) - (e.phase === 'wind' || e.phase === 'hit' ? 0.3 : 0) - (e === this.replyTo && this.reply > 0 ? 0.8 : 0);
      if ((lx || ly) && px && stage?.toScreen) { SPOT.x = e.x; SPOT.y = 1.15; SPOT.z = e.z; const g = stage.toScreen(SPOT), u = g.x - px, v = py - g.y, along = u * lx + v * ly; if (along > -90 && along < 150 && Math.abs(u * ly - v * lx) < 36) s0 -= 1.2; }
      if (s0 < bs) { bs = s0; best = e; }
    }
    if (!best && led) this.aimYaw = face; else this.aimYaw = best ? null : this.yaw;
    return best;
  }

  // Nobody stands here any more: the blow bends down to what lies in front, dead or not.
  fallen() {
    const face = this.aimYaw ?? this.yaw; let best = null, bd = 2.4;
    for (const e of this.ctx.enemies) {
      const b = e.body; if (e.alive ? !e.hidden : e.voided || !b?.rag || b.rag.gone) continue;
      const dx = b.x - this.x, dz = b.z - this.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(wrapPi(yawOf(dx, dz) - face)) < 1.2) { bd = d; best = b; }
    }
    return best;
  }

  cut() {
    const list = this.targets, a = this.act; list.length = 0;
    for (const e of this.foes) if ((e.alive || e.husk) && Math.abs(e.x - this.x) < 5 && Math.abs(e.z - this.z) < 5) list.push(e);
    const cs = this.strike.step(list); this.ctx.scrapes?.feel(this, this.strike);
    for (let i = 0; i < cs.length; i++) { const { target: t } = cs[i]; if (t.unreal) { this.ctx.mind.fades(t, true); continue; } a.hits++; this.land(cs[i], a, false); }
    this.hack(a);
  }
  // What has just fallen can still be cut. It does not slow the blade meant for the living.
  hack(a) {
    if (this.snapped) return; const list = this.targets; list.length = 0;
    for (const e of this.ctx.enemies) { const b = e.body; if (!e.alive && !e.voided && b.rag && !b.rag.gone && Math.abs(b.x - this.x) < 3 && Math.abs(b.z - this.z) < 3) list.push(e); }
    if (!list.length || !a.move) return;
    const s = this.cleave ||= new this.ctx.kit.Strike(this.body, a.move, this.weaponDef), cs = s.step(list);
    for (let i = 0; i < cs.length && i < 2; i++) { const c = cs[i]; c.target.lastBy = this; this.ctx.kit.applyHit(this, c.target, c, a.move, this.weaponDef, NOMODS); }
  }

  // Every blow that touches goes through here, the echo of the wedding ring too.
  land(contact, a, echo, who = this) {
    const { kit, relics } = this.ctx; let mods = relics ? relics.modsFor(this, contact.target, a, echo) : this.mods;
    const w = this.weaponDef, t = !echo && w.lasts && contact.edge === 'blade' && !this.snapped ? this.ctx.things?.get('held') : null, n = t ? this.costs(contact) : 0, last = n && (t.left ?? w.lasts) <= n; if (last) mods = { ...mods, forceTrue: true };
    if (this.brand) mods = { ...mods, dmg: (mods.dmg ?? 1) * this.brand.sharp };
    const r = kit.applyHit(who, contact.target, contact, a.move, w, mods); this.brand?.bites(contact.target, r);
    if (w.tines && r?.kill && r.truth && !r.void) this.pin(contact);
    relics?.onHit(contact, r, a, echo); if (n && r && r.kind !== 'none' && r.kind !== 'dodge') this.tire(t, n, contact, r);
    return r;
  }
  // The tines are through him and into what was behind him: he stays up as long as they stay in.
  pin({ target: t, seg, point: p }) {
    const rag = t.body?.rag, x = t.x - this.x, z = t.z - this.z, l = Math.hypot(x, z) || 1; if (!rag?.nail || t.low) return; const free = this.behind(t, x / l, z / l, true), wall = free < 1, go = wall ? free : 0.12;
    if (rag.nail(seg, p.x, p.y, p.z, [p.x + (x / l) * go, p.y, p.z + (z / l) * go])) this.skewer = { rag, wall, t: HOLDS };
  }

  // ---- what does not last -------------------------------------------------------------------------------------------
  // What one body takes from a tool nobody made for that: once per blow, twice as much for what is hard.
  costs({ target, weapon }) { const s = this.strike; if (!s || !target.alive || s.worn?.has(target)) return 0; return weapon || target.body?.asset?.flesh === 'black' ? 2 : 1; }
  tire(t, n, contact, r) {
    const s = this.strike; if (s) (s.worn ||= new Set()).add(contact.target); t.left = (t.left ?? this.weaponDef.lasts) - (this.ctx.run?.oaths?.spares ? 0 : n) * (this.ctx.growth?.self?.wears ?? 1) * (this.ctx.growth?.m?.wears ?? 1);
    if (t.left <= 0) this.crack(t, contact, r); else if (t.left <= WORN) this.ctx.bus.emit('worn', { hero: this, id: t.id, left: t.left, point: contact.point });
  }
  // It gives way on the one it has just opened, and stays in it. The arms finish their movement with what is left.
  crack(t, contact, r) {
    const b = contact.target.body, v = contact.vel, l = contact.speed || 1, off = r.sever >= 0 && SUBTREE[r.sever] & (1 << contact.seg), into = r.kind !== 'clash' && !r.dull && !r.void && !off && b?.lodge ? b : null;
    if (into && this.skewer?.wall) this.skewer = null;                            // nobody will ever take that one down
    if (this.strike) this.strike.stopped = true; this.body.snap?.(this.weaponDef.splits, { into, seg: contact.seg, dir: { x: v.x / l, y: v.y / l, z: v.z / l } });
    const { id } = t, left = this.weaponDef.leaves; if (left) { this.ctx.things.turns(t, left); this.equip(left); this.cleave = SPENT; } else { this.ctx.things.broke(t); this.snapped = 1e-6; }      // half a sword is still a sword
    this.ctx.bus.emit('break', { hero: this, id, point: contact.point, target: contact.target, stuck: !!into });
  }
  // His hand opens on the stick, and goes for the other one if there is another one.
  letGo() {
    const { things } = this.ctx, b = this.body, from = b.other?.at; this.snapped = 0; if (b.drop?.(0, 0.2, 0, 0.12)) b.loose.at(-1).weapon = null; this.weaponDef = null; things.act(); if (!this.weaponDef) this.equip(null);
    const s = b.sheath; if (!this.weapon || !s) return; if (!s.at && from) { s.fit(this.weapon, b.def, from); s.sleep(); s.snap(0.22); } else s.sleep();      // a spear comes from behind his back straight into the hand
  }
  // Metres of nothing behind somebody, seen from here, before a wall, a trunk or somebody else. The edge of a hole stops nobody. solid: only what will not move.
  behind(t, ux, uz, solid = false) {
    const { kit, world, enemies } = this.ctx; if (!kit.moveCircle || !world) return 9; const m = kit.moveCircle(t.x, t.z, t.radius * 0.8, ux * FAR, uz * FAR, world, BACKED); let free = (m.x - t.x) * ux + (m.z - t.z) * uz; if (free > FAR - 0.05) free = 9; if (solid) return free;
    for (const e of enemies) { if (e === t || !e.alive) continue; const x = e.x - t.x, z = e.z - t.z, on = x * ux + z * uz; if (on > 0 && Math.abs(x * uz - z * ux) < (e.radius + t.radius) * 0.9) free = Math.min(free, on - e.radius - t.radius); }
    return Math.max(0, free);
  }

  // ---- the quick step -----------------------------------------------------------------------------------------------
  // Where the thumb was thrown, eyes on them. Sideways it goes round them, so that they stay within reach of the answer.
  dodge(x, z) {
    let l = Math.hypot(x, z);
    if (l < 0.2) { const s = this.steer; if (s.mag > 0.15) { x = s.x; z = s.z; } else { x = -Math.sin(this.yaw); z = -Math.cos(this.yaw); } l = Math.hypot(x, z) || 1; }
    const step = BREATH.dodge * (this.ctx.growth?.aside ?? 1) * this.burden, dear = Math.min(step * SLIP.price, SLIP.most / this.lungs), s = (this.slip = this.ctx.growth?.free > 0 || this.breath >= dear * this.lungs ? slipOf(this, x, z) : null), f = s ? s.e : this.foe || this.threatNear(DODGE.near);
    this.token++; this.strike = null; this.loading = false; this.stagger = 0; this.auto = null; this.still = 0; this.open = 0; this.side = 0; this.act.move = null;
    this.dx = x / l; this.dz = z / l; this.dodgeT = 0; this.manner.aside(); this.spend(s ? dear : step); if (s) this.breathT = Math.max(this.breathT, SLIP.holds);
    this.perfect = false; this.seen = null; this.around = f; this.dodgeYaw = f ? yawOf(f.x - this.x, f.z - this.z) : this.yaw;
    this.dodgeWay = wayOf(wrapPi(yawOf(this.dx, this.dz) - this.dodgeYaw));
    this.setPhase('dodge'); if (!s || s.shade || !takePass(this.body.anim, s.side, s.long, s.dur)) takeStep(this.body.anim, this.dodgeWay);
    this.ctx.relics?.onDodge();
    this.ctx.bus.emit('dodge', { hero: this, perfect: false, attacker: null });
    if (s) { f.loses?.(...lostTo(s.shade)); if (s.shade) this.shade = { s, t: 0, goes: false, there: false }; this.ctx.bus.emit('slip', { hero: this, target: f, shade: s.shade, what: 'goes' }); }
  }
  // How long this step takes.
  get long() { return this.slip && !this.slip.shade ? this.slip.dur : DODGE.dur; }
  // He sinks into the black where he stands, and it lets him out behind the other one. What stays where he was is only his outline (gfx/fx/blacker.js).
  shades(dt) {
    const c = this.shade, { s } = c, { bus, magic } = this.ctx, b = this.body; c.t += dt;
    if (!c.there && c.t >= SLIP.sinks) {
      c.there = c.goes = true; const { e } = s, now = slipOf(this, e.x - this.x, e.z - this.z), q = now?.e === e ? now : s, from = { x: this.x, z: this.z }; SPOT.x = e.x + q.to.x; SPOT.z = e.z + q.to.z; const work = outline(this, from);
      this.place(SPOT.x, SPOT.z, yawOf(e.x - SPOT.x, e.z - SPOT.z)); c.goes = false; this.slip = s; this.foe = e; this.dodgeYaw = this.yaw; magic?.running.push(work); bus.emit('slip', { hero: this, target: e, shade: true, what: 'there', work });
    }
    const k = c.there ? 1 - clamp((c.t - SLIP.sinks) / (SLIP.clears - SLIP.sinks)) : clamp(c.t / SLIP.sinks); b.veil?.(0.95 * smooth(k)); if (c.there && k <= 0) this.whole();
  }
  // Nothing black is left on him.
  whole() { if (!this.shade) return; this.shade = null; this.body?.veil?.(0); }
  // A blow has just gone through where you were.
  // Something he wears takes this one (relics.js). back: from where it comes.
  spares(back) { return !!this.ctx.relics?.spares(back); }
  onPerfect(attacker) { if (this.phase !== 'dodge' || this.perfect) return false; this.perfect = true; this.reply = 1.2; this.replyTo = attacker; this.breath = Math.min(1, this.breath + 0.15); this.winded = false; this.restT = 0; return true; }

  // ---- parry --------------------------------------------------------------------------------------------------------
  // The blade comes up across the body, now. It stops one blow, from the front, if it is still up when the blow arrives.
  parry() {
    if (this.snapped) this.letGo(); const f = this.striker();
    this.token++; this.strike = null; this.loading = false; this.stagger = 0; this.auto = null; this.still = 0; this.open = 0; this.side = 0; this.act.move = null; this.act.id = 'parry';
    this.parryT = 0; this.guardYaw = this.yaw;
    if (f) { const off = wrapPi(yawOf(f.x - this.x, f.z - this.z) - this.yaw); if (Math.abs(off) <= PARRY.turn) this.guardYaw = this.yaw + off; }
    this.spend(BREATH.parry * this.burden); this.manner.guard();
    this.setPhase('parry');
    this.body.anim.play(this.body.anim.clips?.has?.('parry') ? 'parry' : 'light2', { dur: this.window + 0.07, wind: 0.06, hit: 0.1, end: 0.3, blend: 0.05 });
    this.ctx.bus.emit('guard', { hero: this });
  }
  // Whoever is about to touch him, the nearest first.
  striker() {
    let best = null, bs = 1e9;
    for (const e of this.foes) {
      if (!e.alive || (e.phase !== 'wind' && e.phase !== 'hit')) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z) - e.radius; if (d > 6) continue;
      const s = d + (e.due > 0 ? e.due * 3 : e.phase === 'hit' ? 0 : 2); if (s < bs) { bs = s; best = e; }
    }
    return best || this.threatNear(3.5);
  }
  // Called first by applyHit when something reaches him. True: steel met it.
  deflect(attacker, contact, move) {
    if (this.phase !== 'parry' || this.parryT > this.window || !attacker || attacker.alive === false || move?.wild || contact.edge === 'ground') return false;
    if (Math.abs(wrapPi(yawOf(attacker.x - this.x, attacker.z - this.z) - this.yaw)) > PARRY.front) return false;
    const heavy = !!move?.crush, dx = this.x - attacker.x, dz = this.z - attacker.z, l = Math.hypot(dx, dz) || 1;
    this.breath = Math.min(1, this.breath + BREATH.back); this.winded = false; this.breathT = Math.min(this.breathT, 0.15);
    this.reply = PARRY.reply; this.replyTo = attacker; this.safe = Math.max(this.safe, 0.12); this.open = 0;
    if (heavy) { this.kx = dx / l * 13; this.kz = dz / l * 13; }
    this.body.anim.recoil?.(heavy ? 1 : 0.6); this.act.move = null; this.setPhase('free');
    return true;
  }

  // Asked next: does it go into the night he wears (game/works.js)? True: it has never reached him.
  wrapped(attacker, contact, move) { return !!this.cloak && this.alive && !this.iframe && !!attacker && this.cloak.take(attacker, contact, move); }

  // ---- facing and walking -------------------------------------------------------------------------------------------
  threatNear(range) {
    let best = null, bd = range;
    for (const e of this.foes) { if (!e.alive || e.awake === false || e.hidden) continue; const d = Math.hypot(e.x - this.x, e.z - this.z) - e.radius; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  // Whom his eyes are on. He does not let go of somebody for the first one who comes a little closer.
  watch() {
    const was = this.foe; let best = null, bs = 1e9;
    for (const e of this.foes) {
      if (!e.alive || e.awake === false || e.hidden) continue;
      const d = Math.hypot(e.x - this.x, e.z - this.z) - e.radius; if (d > (e === was ? GUARD.far : GUARD.near)) continue;
      const v = d - (e === was ? GUARD.keep : 0) - (e.phase === 'wind' || e.phase === 'hit' ? 1.2 : 0); if (v < bs) { bs = v; best = e; }
    }
    this.foe = best;
  }
  // Nobody near and nothing asked: after a while the weapon goes back where it sleeps. Somebody comes: it is out before he is there. A blow does not wait for it.
  peace(dt) {
    if (this.using || this.casting) return; const p = this.phase, b = this.body, s = b.sheath, quiet = p === 'free' && !this.want && !this.waiting && !this.foe && !this.threatNear(PEACE.near);
    this.calm = quiet ? this.calm + dt : 0; this.armed = !quiet || (this.armed && this.calm < PEACE.wait);
    if (!this.armed) this.first = true;
    if (!s?.at) return;                                                          // a spear has no scabbard
    if (!this.armed) { if (s.state === 'hand') b.stow(); }
    else if (s.state === 'in') { if (!s.away && p === 'free') b.anim.stop(); }    // he thinks better of it. A blow has taken his arms already: it must not be stopped
    else if (s.state === 'home') { if (p === 'free') b.bare(); else if (p !== 'stagger') s.snap(p === 'wind' ? Math.min(0.1, this.act.move.wind * 0.7) : undefined); }
  }
  // How he carries himself: a leg drags once he has lost enough of himself, and does not hesitate between the two gaits.
  bearing() {
    const lame = this.hurt > (this.lame ? 0.4 : 0.6) || !!this.ctx.wounds?.has('leg'), a = this.body.anim, ready = this.armed && !!this.weapon; if (lame === this.lame && a.kit === this.kit && ready === this.ready) return;
    this.lame = lame; this.kit = a.kit; this.ready = ready; a.carry?.(ready, lame);
  }
  // Nothing stops the blow that has begun.
  get firm() { return !!this.ctx.growth?.firm && (this.phase === 'hit' || (this.phase === 'wind' && !this.loading)); }
  // What the wounds that are still open cost him: src/game/wounds.js.
  cost(what) { return (this.ctx.wounds?.cost(what) ?? 1) * (what === 'blow' ? this.burden : 1); }
  // And what he has on him, every time he strikes, parries or steps aside.
  get burden() { return 1 + WEARY * (this.ctx.things?.dressed || 0); }
  // How long his blade stays up when he parries.
  get window() { return PARRY.window * (this.ctx.growth?.window ?? 1) * this.cost('window'); }
  // What his legs still give.
  get pace() { return Math.max(PACE.least, lerp(PACE.hurt, PACE.walk, smooth(clamp((this.light - PACE.low) / (PACE.sound - PACE.low)))) * this.cost('pace')) * this.mire * (this.ctx.growth?.pace ?? 1); }
  // Nobody to fight, both legs, and nothing else to do.
  get mayRun() { return this.alive && this.phase === 'free' && !this.foe && !this.lame && this.locked <= 0 && !this.using && !this.threatNear(RUN.near) && !this.ctx.director?.grip; }
  // How much of a run there is in how he goes now: 0 a walk, 1 all of it.
  get rush() { const w = this.pace; return this.phase === 'free' && !this.foe ? clamp((Math.hypot(this.vx, this.vz) / w - 1) / (RUN.by - 1)) : 0; }
  get hurt() { return 1 - smooth(clamp((this.light - PACE.low) / (PACE.sound - PACE.low))); }

  face(dt) {
    const p = this.phase, s = this.steer;
    if (p === 'wind') {
      const t = this.target;
      if (t && t.alive) this.yaw = turnTowards(this.yaw, yawOf(t.x - this.x, t.z - this.z), AIM * dt);
      else if (this.loading && s.mag > 0.2) this.yaw = turnTowards(this.yaw, yawOf(s.x, s.z), AIM * 0.6 * dt);
      else if (this.aimYaw !== null) this.yaw = turnTowards(this.yaw, this.aimYaw, AIM * dt);
      if (this.loading && (!t || !t.alive)) this.target = this.aim();
    } else if (p === 'dodge' && this.slip && !this.slip.shade) this.yaw = turnTowards(this.yaw, looks(this.slip, this.dodgeT), 30 * dt);
    else if (p === 'dodge') { const f = this.around; if (f && f.alive) this.dodgeYaw = yawOf(f.x - this.x, f.z - this.z); this.yaw = turnTowards(this.yaw, this.dodgeYaw, 20 * dt); }
    else if (p === 'parry') this.yaw = turnTowards(this.yaw, this.guardYaw, 34 * dt);
    else if (p === 'cast') { const c = this.casting, t = c?.target; if (c && !c.sent) this.yaw = turnTowards(this.yaw, t?.alive ? yawOf(t.x - this.x, t.z - this.z) : c.yaw, AIM * dt); }
    else if (p === 'free') {
      const foe = this.foe;
      if (foe) this.yaw = turnTowards(this.yaw, yawOf(foe.x - this.x, foe.z - this.z), WATCH * dt);
      else if (s.mag > 0.08) this.yaw = turnTowards(this.yaw, yawOf(s.x, s.z), lerp(TURN, RUN.turn, this.ran) * dt);
      else if (this.auto) this.yaw = turnTowards(this.yaw, yawOf(this.auto.x - this.x, this.auto.z - this.z), TURN * 0.5 * dt);
      else if (this.gaze != null) this.yaw = turnTowards(this.yaw, this.gaze, 5 * dt);
    }
  }

  walk(dt) {
    const p = this.phase, s = this.steer, a = this.act, free = this.locked <= 0, runs = !!s.run && this.mayRun, ran = (this.ran = p !== 'free' || this.foe ? 0 : runs ? Math.max(this.ran, this.rush) : Math.max(0, this.ran - dt / RUN.lasts));
    const most = this.pace, up = PACE.walk / 0.17, down = ran > 0 && this.speed > 0.05 ? RUN.down : PACE.walk / 0.13; let gx = 0, gz = 0;
    if (s.mag >= 0.08) this.auto = null;                                                                  // the thumb takes over for good, or he would go back to where he was being led once it lets go
    if ((p === 'free' || p === 'recover' || (p === 'wind' && this.loading)) && free) {
      const m = s.mag; let v = m < 0.08 ? 0 : lerp(0.6, most, clamp((m - 0.08) / 0.52));
      if (this.loading) v = Math.min(v, 1.4);
      if (v > 0) { const c = (s.x * Math.sin(this.yaw) + s.z * Math.cos(this.yaw)) / m; if (this.foe) v *= c > 0 ? lerp(PACE.side, 1, c) : lerp(PACE.side, PACE.back, -c); }
      if (p === 'recover') { const k = a.move ? a.pt / a.move.end : 0; v *= a.move ? smooth((k - 0.45) / 0.4) : 0.3; if (k > 0.8 && m > 0.3) { this.token++; this.body.anim.stop?.(); this.setPhase('free'); } }
      if (v > 0) { gx = s.x / m * v; gz = s.z / m * v; }
      if (v > 0 && (runs || ran > 0)) {                                                                  // all of him has to come round: he goes where he faces, and slower as long as that is not where he wants to go
        const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), c = Math.max(0, (gx * fx + gz * fz) / v), w = runs ? Math.min(most * RUN.by * lerp(RUN.bend, 1, c), Math.max(most, Math.hypot(this.vx, this.vz)) + RUN.up * dt) : v, x = lerp(gx / v, fx, ran), z = lerp(gz / v, fz, ran), l = Math.hypot(x, z) || 1; gx = x / l * w; gz = z / l * w;
      }
    }
    if (p === 'free' && this.auto && s.mag < 0.08) {
      const ax = this.auto.x - this.x, az = this.auto.z - this.z, l = Math.hypot(ax, az);
      if (l < (this.auto.near ?? 1e9) - 0.03) { this.auto.near = l; this.auto.held = 0; } else this.auto.held = (this.auto.held || 0) + dt;      // something is in the way: he does not walk against it for ever
      if (l < 0.12 || this.auto.held > 0.7) { const { done } = this.auto; this.auto = null; done?.(); } else { const v = Math.min(this.auto.speed || PACE.walk, l * 5); gx = ax / l * v; gz = az / l * v; }
    }
    if (this.blownX && (p === 'free' || p === 'recover')) { gx += this.blownX; gz += this.blownZ; }           // the wind takes some of it, or gives some (game/wind.js)
    let vx = this.vx, vz = this.vz;
    if (p === 'dodge') {
      const v = pace(this.dodgeT), f = this.around;
      if (this.slip) {
        if (this.slip.shade || !(dt > 0)) vx = vz = 0; else { along(this.slip, this.dodgeT, SPOT); vx = (SPOT.x - this.x) / dt; vz = (SPOT.z - this.z) / dt; }
      } else if (f && f.alive && (this.dodgeWay === 'step_l' || this.dodgeWay === 'step_r')) {                     // round them: what brings him closer or further fades away
        const rx = f.x - this.x, rz = f.z - this.z, r = Math.hypot(rx, rz) || 1, c = (this.dx * rx + this.dz * rz) / r, e = c * Math.min(1, 9 * dt); this.dx -= rx / r * e; this.dz -= rz / r * e; const l = Math.hypot(this.dx, this.dz) || 1; this.dx /= l; this.dz /= l;
      }
      if (!this.slip) { vx = this.dx * v; vz = this.dz * v; }
    } else {
      const ex = gx - vx, ez = gz - vz, e = Math.hypot(ex, ez), faster = gx * gx + gz * gz > vx * vx + vz * vz;
      const lim = (p === 'wind' && !this.loading ? 34 : p === 'hit' ? 60 : faster || runs ? up : down) * dt;
      if (e <= lim) { vx = gx; vz = gz; } else { vx += ex / e * lim; vz += ez / e * lim; }
    }
    this.vx = vx; this.vz = vz; this.mire = 1;
    let dx = vx * dt, dz = vz * dt;
    if (a.move && (p === 'wind' || p === 'hit') && !(this.loading && s.mag > 0.08)) {                       // the step that carries the blow; a loaded one begins it too, unless he is already walking
      const drive = this.body.anim.drive; let part = drive;
      if (drive === undefined) { const wind = a.move.wind, f = p === 'hit' ? 0.62 + 0.38 * clamp(a.pt / a.move.hit) : 0.62 * smooth((Math.min(a.t, wind) / wind - 0.4) / 0.6); part = Math.max(0, f - a.advance); a.advance = Math.max(a.advance, f); }
      const go = this.room(part * a.move.step);
      dx += Math.sin(this.yaw) * go; dz += Math.cos(this.yaw) * go;
    }
    if (this.kx || this.kz) { dx += this.kx * dt; dz += this.kz * dt; const f = Math.exp(-9 * dt); this.kx *= f; this.kz *= f; if (this.kx * this.kx + this.kz * this.kz < 0.01) this.kx = this.kz = 0; }
    if (p !== 'dodge') { const o = this.apart(dt); dx += o.x; dz += o.z; }
    const m = this.ctx.kit.moveCircle(this.x, this.z, this.radius, dx, dz, this.ctx.world);
    if (ran > 0 && dt > 0) { const v = Math.hypot(vx, vz), real = Math.max(most, Math.hypot(m.x - this.x, m.z - this.z) / dt); if (real < v * 0.95) { this.vx = vx *= real / v; this.vz = vz *= real / v; } }      // a wall: nobody runs against it
    this.x = m.x; this.z = m.z;
    this.speed = Math.hypot(vx, vz); this.moving = this.speed > 0.3;
    this.still = this.speed < 0.15 && p === 'free' ? this.still + dt : 0;
    if (p === 'free' || this.loading || (p === 'dodge' && !this.body.anim.act)) this.body.anim.loco(this.speed, this.speed > 0.05 ? yawOf(vx, vz) : this.yaw);
    else this.body.anim.loco(0, this.yaw);                                                                // a quick step has its own legs: no walk waits under it
  }

  // How far the blow may still carry him before he walks into somebody.
  room(want) {
    if (want <= 0) return 0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), gap = this.weaponDef.gap ?? GAP[this.weaponDef.class];
    for (const e of this.ctx.enemies) {
      if (!e.alive) continue;
      const dx = e.x - this.x, dz = e.z - this.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (f > 0 && side < e.radius + 0.25) want = Math.min(want, Math.max(0, f - e.radius - this.radius - gap));
    }
    return want;
  }

  // Bodies do not occupy the same place.
  apart(dt) {
    let ox = 0, oz = 0;
    for (const e of this.ctx.enemies) {
      if (!e.alive || e.phase === 'down') continue;
      const dx = this.x - e.x, dz = this.z - e.z, min = this.radius + e.radius, d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = Math.min((min - d) * 12 * dt, min - d);
      ox += dx / d * push; oz += dz / d * push;
    }
    APART.x = ox; APART.z = oz; return APART;
  }

  // ---- on the ground ------------------------------------------------------------------------------------------------
  // Something wide and heavy has taken him off his feet (`knock` in src/data/enemies.js). Nobody strikes a man who lies there (director.may). He gets up as soon as his thumbs want something, and after a while in any case: until then he can play dead.
  falls(ux, uz, power = 1) {
    if (this.floor || !this.body.flatten?.({ x: ux, y: 0.14, z: uz }, FLUNG * power, { x: this.x, y: 1.2, z: this.z })) return false;
    this.floor = { t: 0, wants: false, up: 0, clip: '' }; this.kx = this.kz = 0; this.body.aimAt = null; this.phase = 'free'; this.setPhase('down'); return true;
  }
  // Something holds him over the void (src/game/tether.js). A gesture that lasts that long brings him back to at, where he ends on his feet, and from there he goes to at.home: nobody strikes him until then.
  hangs(at, yaw, clip, end) {
    this.token++; this.strike = null; this.loading = this.held = false; this.want = this.auto = null; this.side = this.waiting = this.open = 0; this.act.move = null; this.spoil(); this.kx = this.kz = this.vx = this.vz = 0; this.body.aimAt = null; this.gaze = null;
    this.floor = { t: 0, wants: false, up: 1e-6, clip, end, from: [this.x, this.z, this.yaw], to: [at.x, at.z, yaw], home: at.home }; this.phase = 'free'; this.setPhase('down'); this.body.anim.pose(clip, { from: 0, loop: false, blend: 0.05 });
  }
  // The body has stopped falling and asks: does he stay there?
  get stays() { const f = this.floor; return !!f && !f.wants && f.t < FLOOR.most; }
  get rises() { const f = this.floor, kit = this.body.anim.kit, hands = this.ready ? kit : kit === 'spear' ? 'easy' : 'free'; gets(this.body.asset, hands); f.clip = `up_${this.body.supine ? 'back' : 'front'}_${hands}`; return { clip: f.clip, from: 0 }; }
  onRise(x, z, yaw) {
    const f = this.floor, m = this.ctx.kit.moveCircle(x, z, this.radius, 0, 0, this.ctx.world); if (!f) return; this.x = m.x; this.z = m.z; this.yaw = yaw; this.vx = this.vz = 0; f.up = 1e-6;
    this.body.anim.pose(f.clip, { from: 0, loop: false, blend: 0.34 }); this.ctx.bus.emit('rise', { who: this });
  }
  lies(dt) {
    const f = this.floor, b = this.body; f.t += dt; this.iframe = true; this.speed = 0; this.moving = false; this.still = 0; b.anim.loco(0, this.yaw);
    if (this.steer.mag > 0.25 || this.want || this.waiting) f.wants = true;
    if (f.from) { const k = smooth(Math.min(1, f.up / FLIES)), [x, z, a] = f.from, [u, v, c] = f.to; this.x = x + (u - x) * k; this.z = z + (v - z) * k; this.yaw = a + wrapPi(c - a) * k; if (f.up > f.end) f.from = null; }
    else if (f.home) {
      const x = f.home.x - this.x, z = f.home.z - this.z, l = Math.hypot(x, z), v = Math.min(l, WALKS * dt); if (b.anim.still?.name === f.clip) b.anim.pose(null, { blend: 0.25 }); if (l > 1e-3) { this.x += (x / l) * v; this.z += (z / l) * v; } this.speed = l > 0.05 ? WALKS : 0; b.anim.loco(this.speed, this.yaw); if (l < 0.02) f.home = null;
    }
    if (f.up) { f.up += dt; b.x = this.x; b.z = this.z; b.yaw = this.yaw; }                                            // (while he falls it is his body that says where he is)
    b.update(dt);
    if (!f.up) { const m = this.ctx.kit.moveCircle(this.x, this.z, this.radius, b.pos[0] - this.x, b.pos[2] - this.z, this.ctx.world); this.x = m.x; this.z = m.z; return; }
    const asks = this.want || this.waiting || this.steer.mag > 0.25; if (f.from || f.home || f.up < (f.end || UP) * (asks && !f.end ? FLOOR.flows : 1)) return;
    this.floor = null; this.safe = FLOOR.safe; this.waiting = Math.min(this.waiting, 1); if (b.anim.still?.name === f.clip) b.anim.pose(null, { blend: 0.2 }); this.setPhase('free');
  }

  // ---- wounds -------------------------------------------------------------------------------------------------------
  // Called last by applyHit: the light has already been taken.
  onHit(r, contact, attacker) {
    if (!this.alive) return;
    if (!(r.bite > 0) && this.ctx.relics?.guard(attacker)) return;            // the dented helmet took it
    if (this.firm) { this.safe = 0.55; return; }                              // it hurts just as much. The blow leaves all the same
    this.token++; this.strike = null; this.loading = false; this.held = false; this.want = null; this.auto = null; this.side = 0; this.waiting = 0; this.open = 0; this.act.move = null; this.spoil();
    const heavy = clamp((r.bite || 0.3) / 0.6, 0.6, 1.5);
    let dx = this.x - (attacker?.x ?? this.x), dz = this.z - (attacker?.z ?? this.z), l = Math.hypot(dx, dz) || 1;
    if (r.knock && this.falls(dx / l, dz / l, heavy)) return;
    const flies = r.grips ? 0 : 6.5 * heavy; this.kx = dx / l * flies; this.kz = dz / l * flies; this.vx = this.vz = 0;      // a hand that closes on him pushes nobody away
    this.safe = 0.55; this.stagger = r.grips ? 0.2 : 0.24 + 0.1 * heavy; this.phase = 'free'; this.setPhase('stagger');
    this.body.anim.play('hurt', { dur: this.stagger + 0.12, blend: 0.05 });
  }

  // Is there nothing any more just behind him, that way? He stops there by himself, unless somebody goes on pushing (Enemy.repel). Where the land goes on before his eyes, nobody throws him through it.
  brink(ux, uz) { const { kit, world, build } = this.ctx; return !!world?.abyss && kit.moveCircle(this.x, this.z, this.radius, ux * BRINK, uz * BRINK, world, BACKED).over && (!build?.relief || lip(build.relief, world, this.x, this.z, ux, uz, THROWN) < THROWN); }

  feed(v) { if (this.alive) this.light = clamp(this.light + v, 0, 1); }
}

const FLUNG = 1.45, BRINK = 0.62, THROWN = 2.6, FLIES = 0.34, WALKS = 1.4, APART = { x: 0, z: 0 }, NOMODS = { dmg: 1 }, SPENT = { step: () => [] }, BACKED = { pushed: true }, NEXT = { type: 'line', x: 1, y: 0, len: 110, id: 0, px: 0, py: 0 }, SPOT = { x: 0, y: 0, z: 0 };
const HEAVY = {}, PAYS = 0.1;                                            // he does not pay with the last of his life
// Weapons without a proper heavy clip load the thrust: slower, deeper. A dagger has no shaft for the other hand: one long step, one arm.
export function heavyOf(id, cls) {
  const m = MOVES[id]; if (m.hold) return m;
  const clip = cls === 'dagger' ? 'light3' : m.clip;
  return (HEAVY[clip] ||= { ...m, clip, wind: 0.42, end: 0.56, step: 1.25, dmg: 2, sever: 1.6, stop: 0.1, chain: 0.8, hold: true });
}

// ---- from the line to the blow ----------------------------------------------------------------------------------------
// The camera looks down at 42 degrees: a metre of height goes up the picture by RISE, a metre of ground towards -z by GROUND.
export const RISE = 0.743, GROUND = 0.669;
const ROLL = 1.047, LEAN = 0.7, AHEAD = 0.42;                                    // the plane of a sweep turns this far, a falling blow leans this far; a line this close to the way to the target is a thrust
const READ = { clip: 'light1', roll: 0, side: 0, off: 0 };
const between = (ax, ay, bx, by) => Math.acos(clamp((ax * bx + ay * by) / ((Math.hypot(ax, ay) * Math.hypot(bx, by)) || 1e-9), -1, 1));

// Where the tip goes on the glass (y up) when it crosses the target, for somebody who faces `yaw`.
export function glassOf(clip, roll, yaw, o = {}) {
  const s = Math.sin(yaw), c = Math.cos(yaw), r = Math.cos(roll), u = Math.sin(roll);
  if (clip === 'light1' || clip === 'light2') { const w = clip === 'light1' ? 1 : -1; o.x = w * r * c; o.y = RISE * u + w * GROUND * r * s; }
  else if (clip === 'chop' || clip === 'heavy') { o.x = u * c + 0.35 * s; o.y = -RISE * r + GROUND * (u * s - 0.35 * c); }
  else if (clip === 'rise') { const a = Math.cos(1.35 + roll); o.x = a * c; o.y = RISE * Math.sin(1.35 + roll) + GROUND * a * s; }      // the first sweep turned almost upright
  else { o.x = s; o.y = -GROUND * c; }
  return o;
}
const GLASS = { x: 0, y: 0 };

// w: the weapon. yaw: towards the target. lx, ly: the line, y up. prev: the side of the last blow if it is still in the arms (1 light1, -1 light2), keep: cosine between this line and the last one. down: what is made for those who lie there, and one of them lies there.
export function readLine(w, yaw, lx, ly, prev = 0, keep = 1, loaded = false, rise = false, down = false) {
  const back = prev && keep < -0.25;                                             // one side then the other: always two different sweeps
  let best = 99; const take = (clip, roll, side, cost, off) => { if (cost < best - 1e-4) { best = cost; READ.clip = clip; READ.roll = roll; READ.side = side; READ.off = off; } };
  for (let side = 1; side >= -1; side -= 2) {
    const clip = side > 0 ? 'light1' : 'light2', px = side * Math.cos(yaw), py = side * GROUND * Math.sin(yaw);
    let off = 9, roll = 0;
    for (let i = 0; i < 3; i++) {                                                // the roll that brings the tip along the line, or as far as the back can turn
      const r = i === 0 ? clamp(Math.abs(lx) > 1e-3 ? Math.atan((ly * px - lx * py) / (RISE * lx)) : ly * 9, -ROLL, ROLL) : i === 1 ? ROLL : -ROLL, g = glassOf(clip, r, yaw, GLASS);
      const o = between(g.x, g.y, lx, ly) + Math.max(0, 0.36 - Math.hypot(g.x, g.y)) * 3; if (o < off - 1e-3) { off = o; roll = r; }
    }
    take(clip, roll, side, off + (back && side === prev ? 5 : 0) + (prev && !back && side === prev ? -0.1 : 0), off);
  }
  if (back) return READ;
  const held = heavyOf(w.heavy, w.class).clip, on = loaded && held !== 'heavy' ? held : w.ahead;
  let g = glassOf('light3', 0, yaw, GLASS); let off = between(g.x, g.y, lx, ly);
  take(on, 0, 0, on === 'chop' && !down ? off + 0.4 : off < AHEAD ? off - 0.45 : off + 0.15, off);      // an axe has no point: it falls on what is in front only when nothing else goes that way
  if (loaded ? held === 'heavy' : true) {
    const clip = loaded ? 'heavy' : 'chop'; let o = 9, roll = 0;
    for (let r = -LEAN; r <= LEAN + 1e-6; r += LEAN / 4) { g = glassOf(clip, r, yaw, GLASS); const e = between(g.x, g.y, lx, ly); if (e < o - 1e-3) { o = e; roll = r; } }
    if (loaded) take(clip, roll, 0, o - 0.3, o); else if ((w.falls || (w.class !== 'dagger' && w.class !== 'spear')) && o < 0.5) take(clip, roll, 0, o + 0.25, o);
  }
  if (rise && !loaded) for (let r = -0.45; r < 0.21; r += 0.13) { g = glassOf('rise', r, yaw, GLASS); off = between(g.x, g.y, lx, ly); if (off < 0.5) take('rise', r, 0, off + 0.25, off); }
  return READ;
}
