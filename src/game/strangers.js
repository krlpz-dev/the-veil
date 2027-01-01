import { Mesh } from 'three';
import { LULLS, NUDGE, poses } from '../anim/beside.js';
import { qarc, qmul, qrot } from '../anim/flat.js';
import { J } from '../anim/skeleton.js';
import { villager } from '../data/wear.js';
import { BIRD, standing } from '../gfx/small.js';
import { getsUp, sits } from './reach.js';
import { Burier } from './burier.js';
import { Copyist } from './copyist.js';
import { Stayer } from './stayer.js';
import { Gardener } from './gardener.js';
import { Lady } from './ring.js';
import { Surgeon } from './surgeon.js';
import { Lodger } from './lodger.js';
import { Pawn } from './pawn.js';
import { Smith } from './smith.js';
import { Coaler } from './coaler.js';
import { Herbalist } from './herbalist.js';
import { Binder } from './binder.js';
import { Witness } from './witness.js';
import { Teller } from './teller.js';
import { Waiting } from './pane.js';
import { Candle, Lit, Someone, Upright, fist, hands, leaf, none, onHead, wears } from './someone.js';
import { offer } from './loot.js';
import { Victor } from './victor.js';
import { Coach, Glass, Walled } from './shut.js';
import { Leaning, Murmurer } from './spent.js';
import { thing } from './things.js';

// Each of those one meets (src/data/meets.js): what there is of him in the place, how he passes the time, and what happens there once he has been answered.
//   new One(me)       me: the meeting (meets.js) { ctx, run, at }
//   kneels            one goes down on a knee in front of him           high       how high his face is, or what he holds: there one looks
//   here              he is still there, and can be spoken to           gone       there is nothing left of him: his place is free
//   update(dt)        every picture                                     struck(c)  steel has found him. c: { x, y, z, dir }
//   turns(how)        he has been answered. The page still hides him    *ends(how) the page has gone out: what one gets
//   page()            what his page has that the others have not: ways, which answers there are for whoever has not everything; price, how many coins an answer costs; what the painting needs to know (src/ui/meet.js)
//   stays(how)        this answer changes nothing: he waits, and one can come back to him
//   gets()            whoever speaks has been given what he knows (`knows`, src/data/meets.js), by him or by one of the others        *gives()  what he hands over for it, once the page has gone out. Those who do not speak are answered with 'shows'
//   hears(id)         he says this now, to him or to one of the others (VOICES). True when something about him is not as it was afterwards        owes    with this he has something for whoever has made him say it: *gives()
//   not(ctx)          (static) he is not there at all for somebody who has this already
const PALE = 0.53, RING = 0.47, FROM = 12, GLINTS = [1.5, 2.3], SINKS = 1.7, DEEP = 0.68;     // the scale of the hand (its picture is twice too large); metres: how high the ring is, from where one sees it shine, or a blade; seconds between two glints; how long it takes to go down, and how far
const RAGS = { hair: 'hair_mane', beard: 'beard_long', top: 'shirt', legs: 'rags', cape: null, dyes: { hair: [0.62, 0.58, 0.54], skin: [0.95, 0.9, 0.86], shirt: [0.86, 0.8, 0.72], legs: [0.78, 0.73, 0.68] } };
const HOLDS = 0.62, GOES = 1.6;                                                // metres: how high his dagger is; seconds: one sees him get up and go

const glints = () => GLINTS[0] + Math.random() * (GLINTS[1] - GLINTS[0]);

// A white hand that comes out of the mud, with a ring on its palm.
export class Hand {
  static not = ({ things }) => things.has('bague');
  constructor(me) { this.me = me; this.kneels = true; this.high = 0.3; this.here = true; this.gone = false; this.shine = 1; this.t = -1; const { at } = me; this.sprite = me.ctx.stage.sprite?.('hand_ring', at.x, at.z, { s: PALE, flip: at.side > 0, own: 0.12 }) || { ...none }; }
  update(dt) {
    const { me, sprite: s } = this, { stage, hero, audio } = me.ctx, { x, z } = me.at; if (this.gone) return;
    if (this.here) { if ((this.shine -= dt) <= 0) { this.shine = glints(); if (Math.hypot(hero.x - x, hero.z - z) < FROM) stage.fx.glint({ x, y: RING, z: z + 0.03 }, 0.8, 'load'); } return; }
    if (this.t < 0) return; const was = this.t; this.t += dt; const k = Math.min(1, this.t / SINKS), n = Math.floor(this.t * 5); s.y = -DEEP * k * k * (1.6 - 0.6 * k); if (n !== Math.floor(was * 5) && k < 0.9) stage.fx.dust({ x: x + (Math.random() - 0.5) * 0.2, y: 0.03, z: z + 0.06 }, 0.16, 2);
    if (!was) audio.stuff?.('earth', { dur: 1.2, gain: 0.4, rate: 0.7, x: x - hero.x }); if (k >= 1) { this.gone = true; s.remove(); }
  }
  turns(how) { this.here = false; this.sprite.id = how === 'yes' ? 'hand_open' : 'hand_shut'; }
  sinks() { if (this.t < 0) this.t = 0; }
  *ends(how) { const { run, at } = this.me; if (how === 'yes') yield* run.marks.offers([thing('bague')], { x: at.x, z: at.z, high: RING }); else yield 0.5; this.sinks(); yield 0.7; }
  struck() { return false; }
  dispose() { this.sprite.remove(); }
}

// A man in rags who gives his dagger away.
export class Giver extends Someone {
  static not = ({ things }) => things.has('dague');
  constructor(me) { super(me, RAGS, 'dague', 'gives_out'); this.high = HOLDS; this.kneels = false; this.shine = 1; }
  get makes() { return 'gives'; }
  lives(dt) {
    if (this.leaves) { this.goes(dt); return; } if (!this.here) { this.body.look(null); return; } this.watches();
    if ((this.shine -= dt) <= 0) { const { stage, hero } = this.me.ctx, b = this.body, e = b.blade; this.shine = glints(); if (e && Math.hypot(hero.x - b.x, hero.z - b.z) < FROM) stage.fx.glint({ x: e.bx, y: e.by + 0.02, z: e.bz + 0.03 }, 0.8, 'load'); }
  }
  turns(how) { const b = this.body; this.here = false; if (!b) return; if (how === 'yes') { b.equip(null); b.anim.pose(null, { blend: 0.6 }); this.leaves = true; } else b.anim.pose('gives_kept', { loop: true, blend: 0.5 }); }
  *ends(how) { const { run, at } = this.me; if (how === 'yes') { yield GOES; yield* run.marks.offers([thing('dague')], { x: at.x + 0.35 * Math.sin(at.yaw), z: at.z + 0.35 * Math.cos(at.yaw), high: HOLDS }); } }
}

// ---- those who speak ------------------------------------------------------------------------------------------------------
const GREY = { hair: 'hair_mane', beard: 'beard_long', top: 'shirt', legs: 'rags', cape: 'mantle', dyes: { hair: [5.4, 8.2, 13], skin: [1, 0.95, 0.9], shirt: [0.15, 0.135, 0.125], legs: [0.5, 0.48, 0.46], cape: [0.62, 0.6, 0.62] } };
const SHAWL = { hair: 'hair_mane', beard: null, top: 'gown', legs: 'rags', cape: 'mantle', dyes: { hair: [0.7, 0.66, 0.62], skin: [1, 1, 1], top: [1, 1, 1], cape: [0.5, 0.52, 0.56] } };
const ROBE = { hair: 'hair_mane', beard: 'beard_long', top: 'shirt', legs: 'hose', cape: 'mantle', dyes: { hair: [2.4, 3.2, 4.4], skin: [1, 0.95, 0.9], shirt: [0.085, 0.09, 0.115], legs: [0.5, 0.5, 0.5], cape: [0.5, 0.58, 0.8] } };
const FATHER = { hair: 'hair_short', beard: 'beard', top: 'shirt', legs: 'hose', cape: null, dyes: { hair: [0.7, 0.66, 0.64], skin: [1, 0.97, 0.94], shirt: [1, 0.96, 0.9], legs: [0.7, 0.68, 0.68] } };
const COAT = { empty: true, top: 'shirt', legs: null, cape: null, dyes: { top: [0.065, 0.066, 0.08] } };
const HEARD = 9, SCRATCH = [3.6, 6.8], OPENS = 1.9, WICK = 0.098, FLAME = 0.62, HELD = [0.17, -0.2];       // metres: from there one hears the door; seconds between two times somebody scratches at it; until it opens by itself; the flame above the hand that has the candle, and how large; the coat in his arms: metres in front of him, and lower than on somebody

// An old man who counts on his fingers. He begins again until he has said for whom.
export class Counter extends Someone {
  constructor(me) { super(me, GREY, null, 'counts_out'); this.high = 1.25; this.kneels = false; }
  get makes() { return 'counts'; }
  lives() { if (this.first === 'counts_kept') this.watches(); }
  hears(id) { if (id !== 'r99epi1' || this.first === 'counts_kept') return false; this.holds('counts_kept'); return true; }
  gets() { if (this.first !== 'counts_kept') this.holds('counts_kept'); }
  *gives() { const { run, at } = this.me; yield 0.4; yield* run.marks.offers(['salve', 'flask'].map((id) => thing(id)), { x: at.x, z: at.z, high: 1.05 }); }
}

// A woman with her back against a door, and her husband on the other side of it. Once she has said that he listens, he does. Whoever strikes her down lets him out.
export class Keeper extends Someone {
  constructor(me) { super(me, SHAWL, null, 'holds_out'); this.high = 1.2; this.lifts = 2.2; this.kneels = false; this.next = 2; me.ctx.audio.keep?.('claws', 0.9, 3); const { x, z, id, flip } = me.at.door || {}; this.door = id ? me.ctx.stage.sprite?.(id, x, z, { s: 1, flip }) || null : null; }
  get makes() { return 'holds'; }
  lives(dt) {
    const { at, ctx: { hero, audio } } = this.me, b = this.body, d = Math.hypot(hero.x - at.x, hero.z - at.z); if (this.jolt > 0 && (this.jolt -= dt) <= 0) b.anim.pose(this.first, { loop: true, blend: 0.25 }); if (d < 2.6) this.watches();
    if (this.first === 'holds_kept' || (this.next -= dt) > 0) return; this.next = SCRATCH[0] + Math.random() * (SCRATCH[1] - SCRATCH[0]); if (d > HEARD) return;
    audio.stuff?.('claws', { dur: 0.6 + Math.random() * 0.5, gain: 0.5 * (1 - d / HEARD) ** 0.8, rate: 0.85 + Math.random() * 0.25, x: at.x - hero.x }); b.anim.pose('holds_struck', { blend: 0.06 }); this.jolt = 1;
  }
  hears(id) { if (id !== 'porte6' || this.first === 'holds_kept') return false; this.jolt = 0; this.holds('holds_kept'); return true; }
  *gives() { yield* hands(this.me, ['alliance', 'argent', 'chevaliere']); }
  dies(c) { super.dies(c); this.opens = OPENS; }
  // Nobody holds it any more.
  after(dt) {
    if (!(this.opens > 0) || (this.opens -= dt) > 0) return; const { ctx, at } = this.me, { stage, audio, hero, director } = ctx, { x } = at, z = at.door?.z ?? at.z - 0.3; if (this.door) this.door.id = `${at.door.id}_open`;
    audio.stuff?.('knock', { dur: 0.25, gain: 0.9, rate: 0.45, x: x - hero.x }); audio.stuff?.('crack', { dur: 0.5, gain: 0.5, rate: 0.6, x: x - hero.x }); stage.cam.kick?.(0, 1, 0.1); stage.fx.dust({ x, y: 0.1, z: z + 0.2 }, 0.5, 6);
    if (ctx.net?.busy && !ctx.net.leads) return; const e = director.add({ type: 'gueux', x: x + 0.1, z: z + 0.35, yaw: 0, group: 'door', trigger: 'sight', look: villager(ctx.rng.fork(), 'plain') }); director.cleared = false; e?.emerge?.();
  }
  dispose() { super.dispose(); this.door?.remove(); this.door = null; }
}

// A scholar who has bound his own eyes. The candle is for his skin: he feels it go. It goes, before he asks whether it still burns.
export class Scholar extends Lit {
  constructor(me) { super(me, ROBE, null, 'minds_out'); this.high = 0.95; this.kneels = false; }
  get makes() { return 'minds'; }
  has(b) { b.bring('candle'); this.binds = wears(b, 'blindfold'); this.lights(b, FLAME); }
  after() { const b = this.body; if (!b) return; this.binds?.(); const f = this.flame; if (!f || this.dead) return; b.palm(P, Q); qrot(P, 3, Q, 0, 0, WICK, 0); f.x = P[0] + P[3]; f.y = P[1] + P[4]; f.z = P[2] + P[5]; }
  lives() { this.body.look(null); }
  hears(id) { if (id !== 'aveugle6' || !this.goesOut()) return false; this.holds('minds_kept'); return true; }
  *gives() { yield 0.4; yield* leaf(this.me); }
}
const P = new Float32Array(6), Q = new Float32Array(16);

// A man who rocks a coat. It is a second body with nobody in it, that goes where he goes by the same clock.
export class Father extends Someone {
  constructor(me) { super(me, FATHER, null, 'rocks_out'); this.high = 1.35; this.kneels = false; }
  get makes() { return 'rocks'; }
  has(b) {
    const { ctx } = this.me, make = () => { if (this.over || this.dead || this.bare) return; const c = (this.coat = ctx.makeBody('hero', null, { hero: true, look: COAT })), [far, high] = HELD; c.x = b.x + Math.sin(b.yaw) * far; c.z = b.z + Math.cos(b.yaw) * far; c.y = high; c.yaw = b.yaw; this.pairs(0); }, wait = ctx.kit.clothes?.(COAT); if (wait) wait.then(make, () => {}); else make();
  }
  // Both of them from the beginning of the same movement.
  pairs(blend) { const kept = this.first === 'rocks_kept'; this.body.anim.pose(this.first, { loop: true, blend }); this.coat?.anim.pose(kept ? 'rocks_coat_kept' : 'rocks_coat', { loop: true, blend }); }
  after(dt) { if (dt > 0) this.coat?.update(dt); }
  lives() { if (this.bare) this.watches(); }
  // His arms are empty.
  gets() { const { anim } = this.body || {}; this.bare = true; this.coat?.dispose(); this.coat = null; anim?.pose(null, { blend: this.me.run.g.paused ? 0 : 0.6 }); anim?.loco(0); }
  *gives() { yield* hands(this.me, ['coat', 'cloak', 'fur']); }
  hears(id) { const to = id === 'manteau2' || id === 'manteau4' ? 'rocks_kept' : 'rocks_out'; if (to === this.first) return false; this.first = to; this.pairs(this.me.run.g.paused ? 0 : 1.1); return true; }
  dies(c) { super.dies(c); this.coat?.die({ x: c.dir.x * 0.3, y: 0, z: c.dir.z * 0.3 }, 0.25, { x: c.x, y: 1, z: c.z }); }
  dispose() { super.dispose(); this.coat?.dispose(); this.coat = null; }
}

// ---- those who have only one thing left to give ----------------------------------------------------------------------------
const GUARD = { hair: null, beard: 'beard', top: 'coat', legs: 'boots', cape: 'mantle', dyes: { skin: [0.46, 0.52, 0.55], top: [0.52, 0.55, 0.62], feet: [0.7, 0.7, 0.72], cape: [0.36, 0.38, 0.46] } };
const NOBLE = { hair: null, beard: null, top: 'coat', legs: 'boots', cape: 'hood', black: true, dyes: { skin: [0.05, 0.05, 0.06], top: [0.17, 0.175, 0.2], feet: [0.2, 0.2, 0.23] } };
const BURNT = { hair: 'hair_ring', beard: 'beard_long', top: 'shirt', legs: 'hose', cape: 'mantle', dyes: { hair: [4.6, 6.8, 10.5], skin: [1, 0.93, 0.86], shirt: [0.115, 0.085, 0.066], legs: [0.36, 0.32, 0.3], cape: [0.52, 0.42, 0.34] } };
const YOUNG = { hair: 'hair_short', beard: null, top: 'shirt', legs: 'hose', cape: null, dyes: { hair: [0.6, 0.54, 0.5], skin: [1.4, 1.46, 1.55], shirt: [1.12, 1.07, 0.99], legs: [0.62, 0.58, 0.55] } };
const FOOT = [-0.36, 0.17], FALLS = 2.6, EDGE = { joint: 'RightHand', c: 0, r: 5, at: [0, 0.07, 0.02] };      // where the spear stands on the ground, from the middle of him; seconds he takes to lie still; which point of his cloak the noble has in his hand
const RUNS = 2.7, CRIES = 0.7, SMALL = 0.74, ABOVE = 0.055;                    // metres a second; seconds after which somebody has heard; the flame that nothing holds: how large, and how far above his hands

// A soldier who has died on his feet. Only his spear keeps him up.
export class Guard extends Someone {
  static not = ({ things }) => things.has('lance');
  constructor(me) { super(me, GUARD, null, 'leans_out'); this.high = 1.35; this.kneels = false; this.dry = true; }
  get makes() { return 'leans'; }
  has(b) { this.binds = wears(b, 'helm'); this.spear = new Upright(b); }
  // It stands on the ground, and goes through his fist.
  after() { const b = this.body; if (!b) return; this.binds?.(); this.spear?.stands(...FOOT, fist(P, b)); }
  unhands() { this.spear?.remove(); this.spear = null; }
  lives() {}
  turns(how) {
    const { run } = this.me, b = this.body; this.here = false; if (how === 'no') { this.holds('leans_kept'); run.boons.guards(); return; } if (!b) return; this.unhands(); this.me.frees(); this.dead = true; const s = Math.sin(b.yaw), c = Math.cos(b.yaw); b.die({ x: s * 0.4 - c * 0.7, y: 0, z: c * 0.4 + s * 0.7 }, 0.35, { x: b.x, y: 1.2, z: b.z }); run.co.run(this.falls(run));
  }
  // The game waits behind the page. He does not: he has the time to fall, a little at every picture.
  *falls({ g }) { for (let n = 0; n < FALLS * 60 && g.paused && !this.over; n++) { this.me.ctx.kit.phys.step(1 / 60); this.body.update(1 / 60); if (n % 5 === 4) yield; } }
  *ends(how) { const { run, at } = this.me; if (how === 'yes') { yield 0.35; yield* run.marks.offers([thing('lance')], { x: at.x, z: at.z, high: 0.7 }); } }
  dies(c) { this.unhands(); super.dies(c); this.body.putDown('lance'); }
  dispose() { this.unhands(); super.dispose(); }
}

// A noble with a black veil before his face, who holds his cloak open for whoever is cold. Nobody has ever touched one of them against his will: under the steel there is nobody.
export class Noble extends Someone {
  constructor(me) { super(me, NOBLE, null, 'shelters_out'); this.high = 1.15; this.kneels = false; }
  get makes() { return 'shelters'; }
  has(b) { this.binds = wears(b, 'veil'); b.cape?.catches?.(EDGE); }
  after() { this.binds?.(); }
  lives() { if (this.first === 'shelters_kept') this.watches(); }
  turns(how) { this.here = false; if (how === 'no') this.body?.cape?.catches?.(null); this.holds(how === 'yes' ? 'shelters_shut' : 'shelters_kept', 1.4); }
  *ends(how) { if (how === 'yes') { this.me.run.boons.shelters(); yield 0.4; } }
  struck({ x, y, z }) {
    if (!this.body || this.dim || this.gone) return false; const { ctx } = this.me, { stage, audio, feel } = ctx; this.here = false; this.quick = 0.35; this.dim = 1e-3; this.me.frees(); this.body.look(null); feel.stop(0.05); stage.fx.dust({ x, y, z }, 0.7, 14); audio.play('light_out', { gain: 0.6, rate: 0.7 }); audio.stuff?.('cloth', { dur: 0.5, gain: 0.5, rate: 0.6 }); return true;
  }
}

// An old scholar who has burnt his hands to keep a flame alive.
export class Burnt extends Lit {
  constructor(me) { super(me, BURNT, null, 'lights_out'); this.high = 0.9; this.kneels = true; }
  get makes() { return 'lights'; }
  has(b) { this.lights(b, SMALL); }
  // In the hollow of both hands.
  after() { const b = this.body, f = this.flame; if (!b || !f || this.dead) return; b.palm(P, Q); const g = b.asset.grip.R.pos, h = J.RightHand; qrot(P, 3, b.quat, h * 4, g[0], g[1], g[2]); f.x = (P[0] + P[3] + b.pos[h * 3]) / 2; f.y = (P[1] + P[4] + b.pos[h * 3 + 1]) / 2 + ABOVE; f.z = (P[2] + P[5] + b.pos[h * 3 + 2]) / 2; }
  lives() { if (this.first === 'lights_kept') this.body.look(null); else this.watches(); }
  turns(how) { this.here = false; if (!this.body) return; this.goesOut(); this.holds(how === 'yes' ? 'lights_empty' : 'lights_kept'); }
  *ends(how) { if (how === 'yes') { this.me.run.boons.warms(); yield 0.4; } }
}

// Somebody has sewn up his mouth. Whoever cuts the thread hears why.
export class Sewn extends Someone {
  constructor(me) { super(me, YOUNG, 'dague', 'offers_out'); this.high = 1.05; this.kneels = false; this.shine = 1; this.cry = 0; }
  get makes() { return 'offers'; }
  page() { return { writes: this.me.run.boons.named() }; }
  has(b) { if (!this.open) this.binds = wears(b, 'stitches'); }
  after() { if (!this.open) this.binds?.(); }
  lives(dt) {
    const { run } = this.me; if (this.leaves) { if (this.cry > 0 && (this.cry -= dt) <= 0) run.hunt.calls([{ type: run.regard.level > 5 ? 'abomination' : 'ancien', weak: false }]); this.goes(dt, RUNS); return; }
    this.watches();
  }
  turns(how) {
    const b = this.body; this.here = false; if (how === 'no') { this.holds('offers_kept'); return; } if (!b) return; this.open = true; for (const m of b.group.children) if (m.name === 'stitches') m.visible = false;
    b.drop(Math.sin(b.yaw) * 0.5, 0.2, Math.cos(b.yaw) * 0.5); b.anim.pose(null, { blend: 0.25 }); this.leaves = true; this.cry = CRIES;
  }
  *ends(how) { yield how === 'yes' ? 0.6 : 0.3; if (how === 'no') this.me.run.boons.names(); }
}

// ---- an old man in the roots of a tree -------------------------------------------------------------------------------------
const ROOTED = { hair: 'hair_mane', beard: 'beard_long', top: 'shirt', legs: 'rags', cape: null, dyes: { hair: [5.4, 8.2, 13], skin: [1, 0.95, 0.9], shirt: [0.17, 0.165, 0.16], legs: [0.36, 0.42, 0.48] } };
const TIGHTEN = { every: 6.2, from: 3.45, to: 5.1, much: 0.045 }, KEY = 'met cle';       // seconds, as in his gesture (beside.js), and how much nearer to him they come; the key at his feet, for all of them
// They hold him, and tighten now and then. Cut, he dies with a key in his hand. If he may drink, he says where there is a fire. Struck, he dies where he sits, and the key is on the ground.
export class Rooted extends Someone {
  constructor(me) { super(me, ROOTED, null, 'bound_out'); this.high = 0.85; this.kneels = true; }
  get makes() { return 'bound'; }
  has(b) { const { stage, hero } = this.me.ctx, by = hero.body?.weapons?.small; this.t = 0; if (!by?.shape || !stage.scene) return; this.by = by; this.roots = standing(by, this.cut ? 'roots_cut' : 'roots_hold', { x: b.x, y: 0, z: b.z, yaw: b.yaw }); this.rest = this.roots.matrix.clone(); stage.scene.add(this.roots); }
  squeeze(k) { const m = this.roots?.matrix, r = this.rest; if (!m) return; for (const i of [0, 1, 2, 8, 9, 10]) m.elements[i] = r.elements[i] * (1 - TIGHTEN.much * k); this.roots.matrixWorld.copy(m); }
  lives(dt) {
    if (this.first !== 'bound_out') { this.watches(); return; } const { every, from, to } = TIGHTEN, { ctx, at } = this.me, was = this.t; this.t = (was + dt) % every; this.squeeze(Math.max(0, Math.min(1, (this.t - from) / 0.2, (to - this.t) / 1.1)));
    const d = Math.hypot(ctx.hero.x - at.x, ctx.hero.z - at.z); if (was < from && this.t >= from && d < HEARD) ctx.audio.stuff?.('crack', { dur: 0.8, gain: 0.13 * (1 - d / HEARD) + 0.02, rate: 0.42 });
  }
  turns(how) {
    this.here = false; this.squeeze(0); if (how === 'no') { this.holds('bound_kept'); this.me.rests(); return; }
    this.cut = this.dead = true; this.body?.look(null); this.holds('bound_dead'); if (this.roots) this.roots.geometry = this.by.shape('roots_cut');
  }
  *ends(how) { const { run, at } = this.me; if (how === 'yes') { yield 0.5; yield* run.marks.offers([thing('cle')], { x: at.x, z: at.z, high: 0.6 }); } }
  // He does not fall: they still have him.
  dies(c) { const { run, at } = this.me, s = Math.sin(at.yaw), k = Math.cos(at.yaw); this.squeeze(0); this.bleeds(c); this.holds('bound_dead', 0.45); if (!run.marks.out.has(KEY)) run.marks.lay(KEY, at.x + s * 0.95 - k * 0.3, at.z + k * 0.95 + s * 0.3, [thing('cle')]); }
  dispose() { this.roots?.removeFromParent(); this.roots = null; super.dispose(); }
}

// ---- an old woman who sews -------------------------------------------------------------------------------------------------
const OLD = { hair: 'hair_tied', beard: null, top: 'gown', legs: 'rags', cape: 'mantle', dyes: { hair: [9, 13.5, 21], skin: [1.2, 1.2, 1.2], top: [0.42, 0.42, 0.46], cape: [0.5, 0.5, 0.58] } };
const LAID = { hair: 'hair_short', beard: null, top: 'shirt', legs: 'hose', cape: null, dyes: { hair: [0.5, 0.46, 0.44], skin: [1.8, 3.0, 4.6], shirt: [1.3, 1.45, 1.65], legs: [0.42, 0.42, 0.44] } };
const LAP = [-0.64, 0.23], LIPS = [0, 1.578, 0.166], TIPS = 1.15, PULL = { every: 3, at: 1.36, looks: 2.3 }, GLOW = [-0.5, 0.62], STOOL = 0.86;      // metres: where his hips are, from her; his mouth, when one stands; how far her fingers go, for each metre to the middle of her palm; seconds, as in her gesture (beside.js): the thread is tight, she looks up until then; her candle, from the middle of all that; how large the stool is
// She sews up the mouth of a dead man whose head is on her lap, and she would do the same for whoever sits down: she closes everything. He is a second body, by the same clock as her hand, and the thread is between them.
export class Seamstress extends Someone {
  constructor(me) {
    super(me, OLD, null, 'sews_out'); this.high = 0.7; this.lifts = 1.5; this.kneels = false; this.t = 0; const { ctx, at } = me; ctx.audio.keep?.('thread', 0.8, 2);
    this.candle = new Candle(ctx, { x: at.x + GLOW[0], y: 0, z: at.z + GLOW[1] }, 1.5, 1); this.candle.lights(at.light); this.stool = (at.stool && ctx.stage.sprite?.('stool', at.stool.x, at.stool.z, { s: STOOL })) || { ...none };
  }
  get makes() { return 'sews'; }
  has(b) {
    const { ctx } = this.me, s = b.weapons?.small, make = () => {
      if (this.over || this.dead) return; const m = (this.man = ctx.makeBody('hero', null, { hero: true, look: LAID })); m.x = b.x + LAP[0]; m.y = 0; m.z = b.z + LAP[1]; m.yaw = -Math.PI / 2; m.anim.pose('sews_dead', { loop: true, blend: 0, from: b.anim.still?.t || 0 }); m.update(1 / 60); this.binds = wears(m, 'stitches');
      if (s && b.material) { const t = (this.thread = new Mesh(s.shape('thread'), s.material)); t.matrixAutoUpdate = false; t.frustumCulled = false; b.group.add(t); } this.after(0);
    }, wait = ctx.kit.clothes?.(LAID); if (wait) wait.then(make, () => {}); else make();
  }
  // From his mouth to the ends of her fingers.
  after(dt) {
    const { body: b, man: m, thread } = this; if (!m) return; if (dt > 0) m.update(dt); this.binds?.(); if (!thread) return; if (this.dead) { thread.visible = false; return; }
    onHead(P, m, ...LIPS); const g = b.asset.grip.R.pos, h = J.RightHand; qrot(P, 3, b.quat, h * 4, g[0] * TIPS, g[1] * TIPS, g[2] * TIPS); for (let i = 0; i < 3; i++) P[3 + i] += b.pos[h * 3 + i] - P[i];
    const l = Math.hypot(P[3], P[4], P[5]) || 1, e = thread.matrix.elements; qarc(Q, 0, 0, 1, 0, P[3] / l, P[4] / l, P[5] / l); b.carry(thread, P, Q); for (const i of [4, 5, 6]) e[i] *= l; thread.matrixWorld.copy(thread.matrix);
  }
  lives(dt) {
    const { ctx: { hero, audio, stage } } = this.me, b = this.body, was = this.t % PULL.every, d = Math.hypot(hero.x - b.x, hero.z - b.z); this.t += dt; const t = this.t % PULL.every;
    if (this.here && this.t % (2 * PULL.every) > PULL.every && t > PULL.at && t < PULL.looks) this.watches(); else b.look(null);
    if (was >= PULL.at || t < PULL.at) return; if (d < HEARD) audio.stuff?.('thread', { dur: 0.8, gain: 0.3 * (1 - d / HEARD) ** 0.8, rate: 0.95 + Math.random() * 0.1, x: b.x - hero.x }); if (this.thread && d < FROM) stage.fx.glint({ x: P[0] + P[3], y: P[1] + P[4], z: P[2] + P[5] + 0.03 }, 0.55, 'load');
  }
  // He finds himself on the stool.
  turns(how) { const { ctx, at, mark } = this.me; this.here = false; if (how !== 'no' && mark?.mine && at.stool && ctx.hero.body) sits(ctx.hero, at.stool, at.him); }
  *ends(how) { const { run, ctx } = this.me; if (how === 'no') { yield 0.4; return; } run.boons.sews(how === 'yes'); yield 0.6; yield* getsUp(ctx.hero); }
  dies(c) { super.dies(c); this.man?.die({ x: 0, y: 0, z: 0.2 }, 0.15, { x: this.man.x, y: 0.3, z: this.man.z }); }
  dispose() { super.dispose(); this.man?.dispose(); this.man = null; this.stool.remove(); this.candle.dispose(); }
}

// ---- those who are already dead --------------------------------------------------------------------------------------------
// Somebody under a cloth, on a stone, among candles. One of them has gone out. Under the cloth there is nobody.
const LONE = [0.86, 0.415, 0.33];                                              // where it stands: on the stone, at the end that is on the side of the way
export class Wake {
  constructor(me) {
    this.me = me; this.kneels = true; this.high = 0.55; this.here = true; this.gone = false; const { ctx, at } = me; this.sprite = ctx.stage.sprite?.('wake', at.x, at.z, { s: 1, flip: at.side < 0 }) || { ...none };
    this.candle = new Candle(ctx, { x: at.x + LONE[0] * at.side, y: LONE[1], z: at.z + LONE[2] }, 2, 1.25);
  }
  turns(how) { this.here = false; if (how === 'yes') this.candle.lights(this.me.at.light); else { this.sprite.id = 'wake_bare'; this.me.ctx.audio.stuff?.('cloth', { dur: 0.6, gain: 0.3, rate: 0.8 }); } }
  *ends(how) { if (how === 'yes') this.me.run.boons.wakes(); yield 0.4; }
  update() {}
  struck() { return false; }
  dispose() { this.sprite.remove(); this.candle.dispose(); }
}

// Something small and alive in the hollow of two hands. It turns by little jumps, and looks with one eye, then with the other. When it goes, it goes up.
const HOPS = [0.7, 2.6], LEAVES = 1.9, BEATS = 8, SITS = 0.020;                 // seconds between two of its jumps; how long one sees it go; how often its wings beat; metres from the hollow of the hands to its feet
class Bird {
  constructor(b) {
    const s = b.weapons?.small; this.b = b; this.on = !!(s && b.material); this.yaw = this.to = 0.4; this.look = this.eye = 0; this.next = 1; this.t = -1; this.p = new Float32Array(9); this.q = new Float32Array(16); if (!this.on) return;
    const one = (id) => { const m = new Mesh(s.shape(id), s.material); m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = id; b.group.add(m); return m; }; [this.body, this.head, this.left, this.right] = ['bird', 'bird_head', 'bird_wing_l', 'bird_wing_r'].map(one); this.left.visible = this.right.visible = false;
  }
  // at: [x, y, z] where it sits
  update(dt, at, facing) {
    if (!this.on || this.gone) return; const { p, q, b } = this; let pitch = -0.12, roll = 0, flap = 0;
    if (this.t < 0) {
      this.next -= dt; if (this.next <= 0) { this.next = HOPS[0] + Math.random() * (HOPS[1] - HOPS[0]); if (Math.random() < 0.4) this.to = (Math.random() - 0.5) * 2.4; else this.eye = (Math.random() < 0.5 ? -1 : 1) * (0.5 + Math.random() * 0.6); }
      const k = 1 - Math.exp(-24 * dt); this.yaw += (this.to - this.yaw) * k; this.look += (this.eye - this.look) * k; p[0] = at[0]; p[1] = at[1]; p[2] = at[2]; this.way = facing + this.yaw;
    } else {
      this.t += dt; const u = this.t / LEAVES; if (u >= 1) { this.gone = true; this.drops(); return; } const { from, dir } = this, e = u * u * (3 - 2 * u); this.look *= 1 - Math.min(1, dt * 6);
      p[0] = from[0] + dir[0] * (e * 3.6 + u * 0.3); p[1] = from[1] + 4.6 * u ** 1.35 + 0.05 * Math.sin(this.t * BEATS * 6.2832); p[2] = from[2] + dir[1] * (e * 3.6 + u * 0.3); this.way = Math.atan2(dir[0], dir[1]); pitch = -0.75 + 0.35 * u; roll = 0.25 * Math.sin(this.t * 5); flap = Math.sin(this.t * BEATS * 6.2832) * 0.95 + 0.25;
    }
    turned(q, 0, this.way, pitch, roll); b.carry(this.body, p, q);
    const put = (m, [x, y, z], yaw, bow, lean) => { qrot(p, 3, q, 0, x, y, z); p[6] = p[0] + p[3]; p[7] = p[1] + p[4]; p[8] = p[2] + p[5]; turned(q, 4, yaw, bow, lean); qmul(q, 8, q, 0, q, 4); b.carry(m, p.subarray(6), q.subarray(8)); };
    put(this.head, BIRD.neck, this.look, this.t < 0 ? 0.1 : 0.3, 0); if (this.t < 0) return; const [x, y, z] = BIRD.wing; put(this.left, [x, y, z], 0, 0, flap); put(this.right, [-x, y, z], 0, 0, -flap);
  }
  // dir: that way over the ground
  flies(dir) { if (this.gone || this.t >= 0) return; if (!this.on) { this.gone = true; return; } this.t = 0; this.from = [...this.p.subarray(0, 3)]; this.dir = dir; this.left.visible = this.right.visible = true; }
  drops() { for (const m of [this.body, this.head, this.left, this.right]) m?.removeFromParent(); this.gone = true; }
}
// yaw, then what bows it, then what leans it
const turned = (q, o, yaw, bow, lean) => { const a = Math.sin(yaw / 2), b = Math.cos(yaw / 2), c = Math.sin(bow / 2), d = Math.cos(bow / 2), e = Math.sin(lean / 2), f = Math.cos(lean / 2), x = b * c, y = a * d, z = -a * c, w = b * d; q[o] = x * f + y * e; q[o + 1] = y * f - x * e; q[o + 2] = z * f + w * e; q[o + 3] = w * f - z * e; };

// A dead woman on a stone. What she has in her hands is alive, and has not found out that it could go.
const DEAD = { hair: 'hair_mane', beard: null, top: 'gown', legs: 'rags', cape: null, dyes: { hair: [0.30, 0.26, 0.25], skin: [1.7, 2.3, 2.9], top: [5.2, 5.5, 5.9] } };
const DARK = 3.5, MOON = { y: 1.5, radius: 2.7, intensity: 0.75 };               // seconds, once it has gone; a little light that comes down to her through the branches, as long as something is alive there
export class Bearer extends Someone {
  constructor(me) { super(me, DEAD, null, 'cups_out'); this.high = 0.85; this.kneels = true; this.dry = true; const { ctx, at } = me; this.moon = ctx.stage.pale?.(at.x + 0.1 * at.side, MOON.y, at.z + 0.55, MOON); }
  get makes() { return 'cups'; }
  has(b) { this.bird = new Bird(b); if (!this.here) this.bird.drops(); }
  // Between the two palms. After it has gone the hands are what they are.
  after(dt) { const b = this.body, { bird, moon } = this; if (moon && bird && (bird.gone || bird.t >= 0) && (moon.lit -= dt / DARK) <= 0) { moon.remove(); this.moon = null; } if (!b || !bird || bird.gone) return; if (!this.dead) { b.palm(P, Q); const g = b.asset.grip.R.pos, h = J.RightHand; qrot(P, 3, b.quat, h * 4, g[0], g[1], g[2]); for (let i = 0; i < 3; i++) SEAT[i] = (P[i] + P[3 + i] + b.pos[h * 3 + i]) / 2; SEAT[1] += SITS; } bird.update(dt, SEAT, b.yaw); }
  goes() { const { at, ctx } = this.me, { hero, audio } = ctx, dx = at.x - hero.x, l = Math.hypot(dx, 1.4) || 1; if (!this.bird || this.bird.gone || this.bird.t >= 0) return; this.bird.flies([dx / l || -at.side * 0.5, -1.4 / l]); audio.stuff?.('wings', { dur: 0.9, gain: 0.5, rate: 1.5, x: dx }); }
  lives() {}
  // He has seen it go on the page. The others see it go here.
  turns(how) { this.here = false; this.holds(how === 'yes' ? 'cups_open' : 'cups_kept'); if (this.me.mark?.mine) this.bird?.drops(); else this.goes(); }
  *ends(how) { if (how === 'yes') this.me.run.boons.lucky(); yield 0.4; }
  dies(c) { this.goes(); super.dies(c); }
  dispose() { this.moon?.remove(); super.dispose(); }
}
const SEAT = [0, 0, 0];

// Two dead men on both sides of a game. They are two of the dead of the place (src/world/meets.js), and they sleep: whoever loses wakes them, and so does whoever strikes one of them. There was a third one, and he is not far.
const ALL = 2;                                                                 // with a small bone of his own, that always falls on the same side: he cannot lose, and has the coins of both of them
const HAND = [-0.27, 0.115, 0.03], WINS = [0.5, 0.12, 0.85], STAKE = [9, 7], GETS = 0.35, COMES = [3.2, 0.4], WAITS = 3;      // the candle on their stone; how often one wins, with each level of luck, and at most; how many coins, at least and more; seconds between the two of them; metres: from behind the stone; seconds the others give to whoever is still behind his page
export class Players {
  constructor(me) {
    const { ctx, at } = me, a = ctx.assets?.chars?.gueux; this.me = me; this.kneels = true; this.high = 0.35; this.here = true; this.gone = false; this.t = -1; if (a?.clips?.skel) poses(a, this.makes);
    this.stone = ctx.stage.sprite?.('gaming', at.x, at.z, { s: 1, flip: at.side < 0 }) || { ...none }; this.candle = new Candle(ctx, { x: at.x + HAND[0] * at.side, y: HAND[1], z: at.z + HAND[2] }, 1.5, 1); this.candle.lights(at.light);
    this.off = ctx.bus.on('kill', ({ target }) => this.leaves(target));
  }
  get makes() { return 'plays'; }
  get both() { return (this._both ||= (() => { const l = this.me.ctx.enemies.filter((e) => e.group === 'players' && e.spawn.up); return l.length ? l : null; })()) || []; }
  // His place is free as soon as he is not on it any more.
  leaves(e) { const i = this.both.indexOf(e), s = this.me.ctx.world?.solids?.[this.me.at.seats?.[i]]; if (s) s.off = true; }
  // Is it his? The small bones say so.
  plays(how) { const { run } = this.me, [half, more, most] = WINS; return how !== 'yes' || run.rng.chance(Math.min(most, half + more * run.boons.luck)) ? how : 'lost'; }
  turns(how) { this.here = false; if (how === 'yes' || how === 'shows') this.stone.id = 'gaming_bare'; if (how === 'lost') for (const e of this.both) if (e.asleep) e.sleepPose = 'plays_kept'; }
  *ends(how) {
    const { run, at } = this.me; if (how === 'yes' || how === 'shows') { yield* run.marks.gives({ coins: (STAKE[0] + Math.floor(run.rng.next() * STAKE[1])) * (how === 'shows' ? ALL : 1) }, { x: at.x, z: at.z }); yield 0.4; } else { this.comes(how); yield 0.2; }
  }
  // One of the others was there. He has not closed his page yet.
  sinks() { if (this.me.how === 'no' || this.me.how === 'lost') this.t = WAITS; }
  comes(how) {
    if (this.came) return; this.came = true; if (how === 'lost') { this.wakes(); return; } const { ctx, at } = this.me, { director, net, hero, kit } = ctx; if (net?.busy && !net.leads) return;
    const p = { x: at.x + COMES[1] * at.side, z: at.z - COMES[0] }, q = kit.nearestFloor?.(p.x, p.z, ctx.world, 0.45, {}) || p, e = director.add({ type: 'gueux', x: q.x, z: q.z, yaw: Math.atan2(hero.x - q.x, hero.z - q.z), group: 'third', trigger: 'hunt', weapon: 'serpe', look: villager(ctx.rng.fork(), 'reaper') }); director.cleared = false; e?.emerge?.();
  }
  wakes() { if (this.up !== undefined) return; this.up = 0; this.here = false; if (this.me.mark) this.me.mark.done = true; }
  update(dt) {
    const { both } = this; if (this.t > 0 && (this.t -= dt) <= 0) this.comes(this.me.how); for (const e of both) if (e.alive && e.aware) e.stirs(); if (both.some((e) => !e.alive || e.aware)) this.wakes(); if (this.up === undefined) return;
    this.up += dt; both.forEach((e, i) => { if (!e.alive || e.rising || !e.asleep) { if (!e.asleep && (e.rose = (e.rose || 0) + dt) > 0.8) this.leaves(e); return; } if (this.up >= i * GETS) e.getUp(); });
  }
  struck() { return false; }
  dispose() { this.off(); this.stone.remove(); this.candle.dispose(); }
}

// A woman who rocks a cradle, and there are stones in it. One hears her sing from the other end of the place. Whoever sits down and listens gets up with all his strength. Whoever takes one of the stones finds something under it, and sees her face.
const SONG = { dur: 12.8, gain: 0.42, breath: 1.7, every: 0.2 }, ROCKS = 0.044, ALONE = { k: 1.5, beat: 1.9, dies: 1.5 }, CREAKS = 7, LISTENS = 1.5, SEEN = 0.9, WARM = [0.40, 0.64];      // seconds: a verse, what is between two of them, how often one asks where she is; radians: how far the cradle leans; alone it goes farther, faster, and less and less; metres: the wood creaks; seconds: he stays on the stool, he sees what she is; where her candle is
export class Nurse {
  constructor(me) {
    const { ctx, at } = me, { stage, audio, assets } = ctx, a = assets?.chars?.gueux; this.me = me; this.kneels = false; this.high = 0.72; this.here = true; this.gone = false; this.t = -1; this.wait = 0.6; this.due = 0; this.beat = 0; this.k = 1; this.side = 0; if (a?.clips?.skel) poses(a, this.makes);
    for (let i = 0; i < 2; i++) audio.keep?.('hum', SONG.dur, 2); this.cradle = stage.sprite?.('cradle_stones', at.x, at.z, { s: 1 }) || { ...none }; this.stool = (at.stool && stage.sprite?.('stool', at.stool.x, at.stool.z, { s: STOOL })) || { ...none };
    this.candle = new Candle(ctx, { x: at.x + WARM[0], y: 0, z: at.z + WARM[1] }, 1.5, 1); this.candle.lights(at.light); this.off = ctx.bus.on('kill', ({ target }) => { if (target === this.she) this.stops(); });
  }
  get makes() { return 'lulls'; }
  // The shadow of whoever sits behind the cradle would fall on the side of it that is lit: she has one when she is on her feet.
  get she() { return (this._she ||= this.me.ctx.enemies.find((e) => e.group === 'mother' && e.spawn.up) || null); }
  // The page has its own song.
  page() { this.hush(0.7); this.quiet = true; return {}; }
  turns(how) { const { me: { ctx, at, mark, run }, she } = this; this.here = false; if (how === 'yes') { if (mark?.mine && at.stool && ctx.hero.body) sits(ctx.hero, at.stool, at); return; } if (how === 'shows') return; this.k = 0; this.hush(0.1); if (she?.asleep) { she.sleepPose = 'lulls_kept'; she.body.anim.pose('lulls_kept', { loop: true, blend: run.g.paused ? 0 : 0.35 }); } }
  *ends(how) {
    const { run, ctx, at } = this.me; if (how === 'yes') { ctx.growth.give(9); yield LISTENS; yield* getsUp(ctx.hero); return; }
    if (how === 'shows') { yield 0.4; yield* run.marks.offers(offer(run, 1, { weapon: 0 }), { x: at.x, z: at.z, high: 0.6 }); return; }           // she goes on singing
    yield SEEN; yield* run.marks.offers(offer(run, 1, { weapon: 0 }), { x: at.x, z: at.z, high: 0.6 }); this.wakes(); yield 0.2;
  }
  // One of the others was there. He has not closed his page yet.
  sinks() { if (this.me.how === 'no') this.t = WAITS; }
  wakes() { if (this.up) return; this.up = true; this.here = false; if (this.me.mark) this.me.mark.done = true; this.me.ctx.stage.addCaster?.(this.she?.body.group); this.stops(); }
  // Nobody rocks it any more: it goes on by itself for a while.
  stops() { this.hush(0.12); if (this.alone === undefined) this.alone = 0; const s = this.me.ctx.world?.solids?.[this.me.at?.seats?.[0]]; if (s && this.she && !this.she.alive) s.off = true; }
  hush(fade) { this.song?.stop(fade); this.song = null; this.wait = 1.1; }
  update(dt) {
    const { me: { ctx, at }, she, cradle } = this, { hero, audio, ui, stage } = ctx; if (this.t > 0 && (this.t -= dt) <= 0) this.wakes(); if (this.quiet && !ui.busy) this.quiet = false; if (!she) return;
    if (!this.face) { this.face = wears(she.body, 'hollow'); stage.removeCaster?.(she.body.group); } this.face(); if (she.alive && she.aware && !this.up) { she.stirs(); this.wakes(); }
    if (this.up && she.alive && she.asleep && !she.rising) she.getUp(); if (this.up && !she.asleep && (this.rose = (this.rose || 0) + dt) > 0.8) { const s = ctx.world?.solids?.[at.seats?.[0]]; if (s) s.off = true; }
    let lean = 0; if (this.alone !== undefined) { this.alone += dt; lean = ROCKS * ALONE.k * Math.exp(-this.alone / ALONE.dies) * Math.sin((this.alone / ALONE.beat) * 6.2832); } else { this.beat = she.body.anim.still?.t ?? this.beat + dt; lean = ROCKS * this.k * Math.cos((this.beat / LULLS.beat) * 6.2832); }
    const d = Math.hypot(hero.x - at.x, hero.z - at.z), side = Math.sign(lean - cradle.turn); if (side && side !== this.side && Math.abs(lean) > 0.008 && d < CREAKS && !this.quiet) audio.stuff?.('crack', { dur: 0.22, gain: 0.07 * (1 - d / CREAKS), rate: 0.4 + 0.06 * side, x: at.x - hero.x }); if (side) this.side = side; cradle.turn = lean;
    if (this.up || this.quiet || !she.alive || this.me.how === 'no') return; const x = she.x - hero.x, z = she.z - hero.z;
    if (this.song?.over) { this.song = null; this.wait = SONG.breath; } if (this.song) { if ((this.due -= dt) <= 0) { this.due = SONG.every; this.song.at(x, z); } } else if ((this.wait -= dt) <= 0) { this.song = audio.sings?.('hum', { dur: SONG.dur, gain: SONG.gain, x, z }) || null; if (!this.song) this.wait = 2; }
  }
  struck() { return false; }
  dispose() { this.off(); this.hush(0.5); this.cradle.remove(); this.stool.remove(); this.candle.dispose(); }
}

// ---- a dead man and his dog ------------------------------------------------------------------------------------------------
const MASTER = { hair: 'hair_short', beard: null, top: 'shirt', legs: 'boots', cape: null, dyes: { hair: [0.4, 0.38, 0.36], skin: [1.9, 2.7, 3.5], shirt: [0.36, 0.30, 0.25], legs: [0.5, 0.46, 0.42] } };
const FEET = -0.10, OVER = [0.42, 0.08, -0.34], HAT = { at: [0.67, 0.21, 0.02], up: [0.62, 0.72, 0.32] }, POCKET = [9, 8], FRIGHT = 1.9;      // metres, from the middle of him: his hips; where his dog lies on him, and which way he looks; his hat, and where the top of it looks; how many coins he has, at least and more; metres: a blow as near as that
// He lies on his face in the leaves. His dog lies on him, and pushes his hand towards whoever comes near.
export class Master extends Someone {
  constructor(me) {
    super(me, MASTER, null, 'lain_out'); this.high = 0.3; this.kneels = true; this.dry = true; const { ctx, at } = me, [x, z, yaw] = OVER; this.dog = ctx.makeDog().place(at.x + x, at.z + z, yaw, 'over');
  }
  get makes() { return 'lain'; }
  lives() {}
  stands(b) { b.x += FEET; b.yaw = Math.PI / 2; super.stands(b); }
  has(b) {
    const { stage } = this.me.ctx, { at } = this.me, by = b.weapons?.small; if (!by?.shape || !stage.scene) return; const m = (this.hat = new Mesh(by.shape('hat'), by.material)), [x, y, z] = HAT.at; m.matrixAutoUpdate = false; m.name = 'small';
    m.quaternion.setFromUnitVectors(m.up, m.position.set(...HAT.up).normalize()); m.position.set(at.x + x, y, at.z + z); m.updateMatrix(); m.updateMatrixWorld(true); stage.scene.add(m);
  }
  update(dt) {
    super.update(dt); const { dog, me: { ctx: { hero, director } } } = this; if (!dog || !this.body) return; const dx = dog.x - hero.x, dz = dog.z - hero.z, d = Math.hypot(dx, dz);
    if (hero.phase === 'hit' && hero.weapon && d < FRIGHT && !director?.engaged && dx * Math.sin(hero.yaw) + dz * Math.cos(hero.yaw) > d * 0.5) { this.me.finds({ x: dog.x, y: 0.4, z: dog.z, dir: { x: dx / (d || 1), y: 0.1, z: dz / (d || 1) } }); return; }
    if (this.here) { const N = NUDGE, t = (this.body.anim.still?.t ?? 0) % N.every; dog.paws.push = t < N.from || t > N.back ? 0 : t < N.at ? (t - N.from) / (N.at - N.from) : t < N.until ? 1 : 1 - (t - N.until) / (N.back - N.until); dog.look(t > N.looks && t < N.turns && d < 6 ? { x: hero.x, y: hero.body?.anim?.still ? 1 : 1.5, z: hero.z } : null); }
    dog.update(dt);
  }
  // He gets up, and goes with whoever has knelt down. Or he stays, with his head on that arm.
  turns(how) {
    const { dog, me: { run, at, by } } = this; this.here = false; this.holds('lain_kept'); if (!dog) return; dog.paws.push = 0; dog.look(null); if (how !== 'yes') { dog.holds('mourn', 1.6); return; }
    dog.paws.ground = (x, z) => (Math.abs(x - at.x) < 0.62 && Math.abs(z - at.z) < 0.22 ? 0.2 : 0); this.dog = null; run.hound.joins(dog, by);
  }
  // As long as the dog is there, nobody touches this man: at the first blow he shows his teeth and runs away, and nobody sees him again.
  struck(c) { const { dog, me } = this; if (!dog) return super.struck(c); this.dog = null; this.here = false; this.dead = true; this.holds('lain_kept'); me.run.hound.flees(dog); return true; }
  *ends(how) {
    const { run, at } = this.me; if (how === 'yes') { let t = 0; yield (dt) => (t += dt) > 6 || !(run.hound.comes >= 0); return; }
    this.me.ctx.audio.stuff?.('cloth', { dur: 0.5, gain: 0.3, rate: 0.9 }); yield 0.7; yield* run.marks.gives({ coins: POCKET[0] + Math.floor(run.rng.next() * POCKET[1]) }, { x: at.x, z: at.z + 0.2 });
  }
  dispose() { super.dispose(); this.hat?.removeFromParent(); this.hat = null; this.dog?.dispose(); this.dog = null; }
}

// A ring on a stone, and nobody. Whoever leaves it there can come back.
export class Ring {
  static not = ({ things }) => things.has('oeil');
  constructor(me) {
    const { ctx, at, def } = me, by = ctx.hero.body?.weapons?.small; this.me = me; this.kneels = false; this.high = def.rests; this.here = true; this.gone = false; this.shine = 1;
    if (by?.shape && ctx.stage.scene) { this.mesh = standing(by, 'ring_eye', { x: at.x, y: def.rests, z: at.z + 0.06, k: 3, foot: 0.05, yaw: 0 }); ctx.stage.scene.add(this.mesh); }
  }
  update(dt) { const { me: { ctx: { stage, hero }, at, def } } = this; if (!this.here || (this.shine -= dt) > 0) return; this.shine = glints(); if (Math.hypot(hero.x - at.x, hero.z - at.z) < FROM) stage.fx.glint({ x: at.x, y: def.rests + 0.12, z: at.z + 0.1 }, 0.8, 'load'); }
  stays(how) { if (how === 'no') this.left = true; return how === 'no'; }
  turns() { this.here = false; this.drops(); }
  get at() { const { at, def } = this.me; return { x: at.x, z: at.z + 0.3, high: def.rests }; }
  *ends() { if (!this.has) yield* this.me.run.marks.grants(thing('oeil'), this.at); }
  // He has left it there once, and comes back: no painting any more, only the thing. When there are several of them it is asked as the first time, or two of them could have it.
  get again() { return this.left && !this.me.ctx.net?.busy; }
  *shows() { yield* this.me.run.marks.offers([thing('oeil')], this.at, { kept: () => { this.has = true; }, left: () => {} }); return this.has ? 'yes' : 'no'; }
  struck() { return false; }
  drops() { this.mesh?.removeFromParent(); this.mesh = null; }
  dispose() { this.drops(); }
}

export const STRANGERS = { chien_garde: Master, anneau: Hand, dague: Giver, compteur: Counter, porte: Keeper, femme_fenetre: Waiting, aveugle: Scholar, manteau: Father, soldat_debout: Guard, noble_cape: Noble, moine_brule: Burnt, bouche_cousue: Sewn, bougies_corps: Wake, garde_adosse: Leaning, garde_affale: Murmurer, oiseau_main: Bearer, osselets: Players,
  homme_racines: Rooted, cocher: Coach, miroir_voile: Glass, porte_qui_frappe: Walled, couturiere: Seamstress, nourrice: Nurse, anneau_oeil: Ring, dernier_fossoyeur: Burier, compte_vivants: Teller, erudit_mourant: Copyist, deux_tasses: Stayer, gabriel: Victor, camp_garde: Witness, chirurgienne: Surgeon, dame_banc: Lady, jardinier: Gardener, logeuse: Lodger, preteur: Pawn, maitre: Smith, porteuse: Coaler, herboriste: Herbalist, relieur: Binder };
