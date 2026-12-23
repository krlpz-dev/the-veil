import { Mesh } from 'three';
import { poses } from '../anim/beside.js';
import { twin } from '../anim/flesh.js';
import { qarc, qmul, qmuli, qrot } from '../anim/flat.js';
import { J } from '../anim/skeleton.js';
import { villager } from '../data/wear.js';
import { BIRD, standing } from '../gfx/small.js';
import { nearestOnPath } from '../world/geom.js';
import { thing } from './things.js';

// Each of those one meets (src/data/meets.js): what there is of him in the place, how he passes the time, and what happens there once he has been answered.
//   new One(me)       me: the meeting (meets.js) { ctx, run, at }
//   kneels            one goes down on a knee in front of him           high       how high his face is, or what he holds: there one looks
//   here              he is still there, and can be spoken to           gone       there is nothing left of him: his place is free
//   update(dt)        every picture                                     struck(c)  steel has found him. c: { x, y, z, dir }
//   turns(how)        he has been answered. The page still hides him    *ends(how) the page has gone out: what one gets
//   hears(id)         he says this now, to him or to one of the others (VOICES). True when something about him is not as it was afterwards
//   not(ctx)          (static) he is not there at all for somebody who has this already
const none = { remove() {}, visible: true, alpha: 1, y: 0 };
const PALE = 0.53, RING = 0.47, FROM = 12, GLINTS = [1.5, 2.3], SINKS = 1.7, DEEP = 0.68;     // the scale of the hand (its picture is twice too large); metres: how high the ring is, from where one sees it shine, or a blade; seconds between two glints; how long it takes to go down, and how far
const RAGS = { hair: 'hair_mane', beard: 'beard_long', top: 'shirt', legs: 'rags', cape: null, dyes: { hair: [0.62, 0.58, 0.54], skin: [0.95, 0.9, 0.86], shirt: [0.86, 0.8, 0.72], legs: [0.78, 0.73, 0.68] } };
const SEES = 6, TURNS = 1.1, WALKS = 0.95, FAR = 8.2, FADES = 0.9, HOLDS = 0.62, GOES = 1.6;  // metres and radians: whom he looks at; metres a second: how he goes away; how far from everybody he is when nobody sees him any more; seconds; metres: how high his dagger is; seconds: one sees him get up and go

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

// Somebody made of flesh: he breathes, he looks up, he can be killed. What falls from his hands is iron like any other (marks.js), and has the same name on all the phones.
class Someone {
  constructor(me, look, weapon, first) {
    this.me = me; this.here = true; this.gone = false; this.nid = 'met'; this.first = first; this.body = null; const { ctx, at } = me, make = () => {
      if (this.over) return; const b = (this.body = ctx.makeBody('hero', weapon, { hero: true, look })); b.x = at.x; b.y = 0; b.z = at.z; b.yaw = at.yaw; if (b.asset?.clips?.skel) poses(b.asset, this.makes); this.stands(b); this.has?.(b); b.update(1 / 60); this.after?.(0);
    }, wait = ctx.kit.clothes?.(look); if (wait) wait.then(make, make); else make();
  }
  stands(b) { b.anim.pose(this.first, { loop: true, blend: 0 }); }
  // Another posture. Behind a page nothing moves: he is found in it when it goes out.
  holds(name, slow = 0.9) { this.first = name; this.body?.anim.pose(name, { loop: true, blend: this.me.run.g.paused ? 0 : slow }); }
  watches() {
    const { body: b, me: { at, ctx: { hero } } } = this, dx = hero.x - b.x, dz = hero.z - b.z, off = Math.atan2(dx, dz) - b.yaw, turn = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); if (at && hero.alive && Math.hypot(dx, dz) < SEES && turn < TURNS) b.look(hero.x, hero.body?.anim?.still ? 1.0 : this.lifts || 1.55, hero.z); else b.look(null);
  }
  // Along the way, in the direction one goes, until nobody sees him any more.
  goes(dt, fast = WALKS) {
    const { body: b, me: { build, ctx } } = this, { hero, net } = ctx, l = this.road ||= road(build, b); if (this.i === undefined) { this.i = l.findIndex((p) => p === near(l, b)); this.pace = 0; }
    while (this.i < l.length - 1 && Math.hypot(l[this.i][0] - b.x, l[this.i][1] - b.z) < 0.7) this.i++; const [x, z] = l[this.i], dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    b.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn)); this.pace += (fast * Math.max(0.25, Math.cos(turn)) - this.pace) * Math.min(1, dt * 3); b.x += Math.sin(b.yaw) * this.pace * dt; b.z += Math.cos(b.yaw) * this.pace * dt; b.anim.loco(this.pace, b.yaw);
    const eyes = [hero, ...(net?.there || [])], away = Math.min(...eyes.map((h) => Math.hypot(h.x - b.x, h.z - b.z))); if (away > FAR || (this.i >= l.length - 1 && d < 0.8)) this.dim = 1e-3;
  }
  // What he has let fall stays where it is.
  fades(dt) { const b = this.body; this.dim = Math.min(1, this.dim + dt / (this.quick || FADES)); b.fade(this.dim); if (this.dim >= 1) { this.gone = true; for (const m of b.group.children) if (!b.loose.some((l) => l.mesh === m)) m.visible = false; } }
  // He falls where he is, and nothing of him is in the way any more.
  dies({ x, y, z, dir }) {
    const { stage, feel, audio, ui } = this.me.ctx, b = this.body; this.me.frees(); this.here = false; this.dead = true; b.look(null); feel.stop(0.07); stage.cam.kick?.(dir.x, dir.z, 0.12); audio.play('hit_flesh', { gain: 0.95, rate: 0.9 }); ui.buzz?.(16);
    if (this.dry) { stage.fx.dust({ x, y, z }, 0.3, 9); audio.play('body_fall', { gain: 0.6, rate: 0.85, delay: 0.45 }); } else { stage.fx.blood({ x, y, z }, { x: dir.x * 4, y: 0.8, z: dir.z * 4 }, 0.7, 'red'); stage.decals.splat?.(b.x, b.z, 0.5); audio.play('blood_splat', { gain: 0.5, delay: 0.2 }); }
    b.die(dir, 1.1, { x, y, z });
  }
  update(dt) { const b = this.body; if (!b || this.gone) return; if (!this.dead) { if (this.dim) this.fades(dt); else this.lives(dt); } if (this.gone) return; b.update(dt); this.after?.(dt); }
  struck(c) { if (this.dead || !this.body || this.dim) return false; this.dies(c); return true; }
  dispose() { this.over = true; this.body?.dispose(); this.body = null; }
}
const near = (l, p) => l.reduce((a, q) => (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? q : a));
const road = (build, p) => build.lanes.reduce((a, l) => (nearestOnPath(p.x, p.z, l, A).d < nearestOnPath(p.x, p.z, a, B).d ? l : a)), A = {}, B = {};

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
  dies(c) { super.dies(c); this.opens = OPENS; }
  // Nobody holds it any more.
  after(dt) {
    if (!(this.opens > 0) || (this.opens -= dt) > 0) return; const { ctx, at } = this.me, { stage, audio, hero, director } = ctx, { x } = at, z = at.door?.z ?? at.z - 0.3; if (this.door) this.door.id = `${at.door.id}_open`;
    audio.stuff?.('knock', { dur: 0.25, gain: 0.9, rate: 0.45, x: x - hero.x }); audio.stuff?.('crack', { dur: 0.5, gain: 0.5, rate: 0.6, x: x - hero.x }); stage.cam.kick?.(0, 1, 0.1); stage.fx.dust({ x, y: 0.1, z: z + 0.2 }, 0.5, 6);
    if (ctx.net?.busy && !ctx.net.leads) return; const e = director.add({ type: 'gueux', x: x + 0.1, z: z + 0.35, yaw: 0, group: 'door', trigger: 'sight', look: villager(ctx.rng.fork(), 'plain') }); director.cleared = false; e?.emerge?.();
  }
  dispose() { super.dispose(); this.door?.remove(); this.door = null; }
}

// Something that is on his head whatever he does. id: its shape, made where the head is when one only stands there.
function wears(b, id) {
  const s = b.weapons?.small; if (!s || !b.material) return () => {}; const m = new Mesh(s.shape(id), s.material), p = new Float32Array(3), q = new Float32Array(4), { bindPos: at, bindQuat: by } = b.skel, h = J.Head; m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = id; b.group.add(m);
  return () => { qmuli(q, 0, b.quat, h * 4, by, h * 4); qrot(p, 0, q, 0, -at[h * 3], -at[h * 3 + 1], -at[h * 3 + 2]); for (let i = 0; i < 3; i++) p[i] += b.pos[h * 3 + i]; b.carry(m, p, q); };
}
// He has a flame, whatever holds it.
class Lit extends Someone {
  get light() { return this.me.ctx.stage.lights?.fires?.[this.me.at.light]; }
  lights(b, size) { this.tip = { x: b.x, y: 0.8, z: b.z }; if (this.out) return; const f = (this.flame = this.me.ctx.stage.fx.flame?.(this.tip, size, 'candles') || null); if (f && this.me.at.light !== undefined) f.index = this.me.at.light; }
  goesOut() { if (this.out) return false; this.out = true; this.flame?.remove(); this.flame = null; if (this.light) this.light.lit = 0; return true; }
  dies(c) { super.dies(c); this.body.bring(null); if (this.goesOut()) this.me.ctx.audio.play('light_out', { gain: 0.3 }); }
  dispose() { this.flame?.remove(); this.flame = null; super.dispose(); }
}
// A scholar who has bound his own eyes. The candle is for his skin: he feels it go. It goes, before he asks whether it still burns.
export class Scholar extends Lit {
  constructor(me) { super(me, ROBE, null, 'minds_out'); this.high = 0.95; this.kneels = false; }
  get makes() { return 'minds'; }
  has(b) { b.bring('candle'); this.binds = wears(b, 'blindfold'); this.lights(b, FLAME); }
  after() { const b = this.body; if (!b) return; this.binds?.(); const f = this.flame; if (!f || this.dead) return; b.palm(P, Q); qrot(P, 3, Q, 0, 0, WICK, 0); f.x = P[0] + P[3]; f.y = P[1] + P[4]; f.z = P[2] + P[5]; }
  lives() { this.body.look(null); }
  hears(id) { if (id !== 'aveugle6' || !this.goesOut()) return false; this.holds('minds_kept'); return true; }
}
const P = new Float32Array(6), Q = new Float32Array(16);

// A man who rocks a coat. It is a second body with nobody in it, that goes where he goes by the same clock.
export class Father extends Someone {
  constructor(me) { super(me, FATHER, null, 'rocks_out'); this.high = 1.35; this.kneels = false; }
  get makes() { return 'rocks'; }
  has(b) {
    const { ctx } = this.me, make = () => { if (this.over || this.dead) return; const c = (this.coat = ctx.makeBody('hero', null, { hero: true, look: COAT })), [far, high] = HELD; c.x = b.x + Math.sin(b.yaw) * far; c.z = b.z + Math.cos(b.yaw) * far; c.y = high; c.yaw = b.yaw; this.pairs(0); }, wait = ctx.kit.clothes?.(COAT); if (wait) wait.then(make, () => {}); else make();
  }
  // Both of them from the beginning of the same movement.
  pairs(blend) { const kept = this.first === 'rocks_kept'; this.body.anim.pose(this.first, { loop: true, blend }); this.coat?.anim.pose(kept ? 'rocks_coat_kept' : 'rocks_coat', { loop: true, blend }); }
  after(dt) { if (dt > 0) this.coat?.update(dt); }
  lives() {}
  hears(id) { const to = id === 'manteau2' || id === 'manteau4' ? 'rocks_kept' : 'rocks_out'; if (to === this.first) return false; this.first = to; this.pairs(this.me.run.g.paused ? 0 : 1.1); return true; }
  dies(c) { super.dies(c); this.coat?.die({ x: c.dir.x * 0.3, y: 0, z: c.dir.z * 0.3 }, 0.25, { x: c.x, y: 1, z: c.z }); }
  dispose() { super.dispose(); this.coat?.dispose(); this.coat = null; }
}

// ---- those who have only one thing left to give ----------------------------------------------------------------------------
const GUARD = { hair: null, beard: 'beard', top: 'coat', legs: 'boots', cape: 'mantle', dyes: { skin: [0.46, 0.52, 0.55], top: [0.52, 0.55, 0.62], feet: [0.7, 0.7, 0.72], cape: [0.36, 0.38, 0.46] } };
const NOBLE = { hair: null, beard: null, top: 'coat', legs: 'boots', cape: 'hood', black: true, dyes: { skin: [0.05, 0.05, 0.06], top: [0.17, 0.175, 0.2], feet: [0.2, 0.2, 0.23] } };
const BURNT = { hair: 'hair_ring', beard: 'beard_long', top: 'shirt', legs: 'hose', cape: 'mantle', dyes: { hair: [4.6, 6.8, 10.5], skin: [1, 0.93, 0.86], shirt: [0.115, 0.085, 0.066], legs: [0.36, 0.32, 0.3], cape: [0.52, 0.42, 0.34] } };
const YOUNG = { hair: 'hair_short', beard: null, top: 'shirt', legs: 'hose', cape: null, dyes: { hair: [0.6, 0.54, 0.5], skin: [1.4, 1.46, 1.55], shirt: [1.12, 1.07, 0.99], legs: [0.62, 0.58, 0.55] } };
const FOOT = [-0.36, 0.17], BUTT = 0.79, FALLS = 2.6, EDGE = { joint: 'RightHand', c: 0, r: 5, at: [0, 0.07, 0.02] };      // where the spear stands on the ground, from the middle of him; metres from its butt to the middle of its haft; seconds he takes to lie still; which point of his cloak the noble has in his hand
const RUNS = 2.7, CRIES = 0.7, SMALL = 0.74, ABOVE = 0.055;                    // metres a second; seconds after which somebody has heard; the flame that nothing holds: how large, and how far above his hands

// A soldier who has died on his feet. Only his spear keeps him up.
export class Guard extends Someone {
  static not = ({ things }) => things.has('lance');
  constructor(me) { super(me, GUARD, null, 'leans_out'); this.high = 1.35; this.kneels = false; this.dry = true; }
  get makes() { return 'leans'; }
  has(b) {
    this.binds = wears(b, 'helm'); const { weapons: w } = b, g = w?.meshes?.lance; if (!g || !b.material) return; const m = w.material; this.spear = new Mesh(g, twin(typeof m === 'function' ? m('lance') : m)); this.spear.matrixAutoUpdate = false; this.spear.frustumCulled = false; b.group.add(this.spear);
  }
  // It stands on the ground, and goes through his fist.
  after() {
    const b = this.body; if (!b) return; this.binds?.(); if (!this.spear) return; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), h = J.RightHand, g = b.asset.grip.R.pos, x = b.x + FOOT[0] * c + FOOT[1] * s, z = b.z - FOOT[0] * s + FOOT[1] * c;
    qrot(P, 0, b.quat, h * 4, g[0], g[1], g[2]); const dx = P[0] + b.pos[h * 3] - x, dy = P[1] + b.pos[h * 3 + 1], dz = P[2] + b.pos[h * 3 + 2] - z, l = Math.hypot(dx, dy, dz) || 1; qarc(Q, 0, 0, 1, 0, dx / l, dy / l, dz / l); P[0] = x + (dx / l) * BUTT; P[1] = (dy / l) * BUTT; P[2] = z + (dz / l) * BUTT; b.carry(this.spear, P, Q);
  }
  unhands() { const { body: b, spear: s } = this; if (s) { b.group.remove(s); s.material.dispose(); this.spear = null; } }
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

// ---- those who are already dead --------------------------------------------------------------------------------------------
const WAX = { foot: 0.075, wick: 0.083, over: 0.015 };                         // a candle, in metres of what one has in his hand: from its middle down to its foot, up to its wick; from there to its flame
// A candle that stands somewhere, larger than it would be. size: how large its flame is.
class Candle {
  constructor(ctx, at, k, size) { this.ctx = ctx; this.size = size; const by = ctx.hero.body?.weapons?.small; this.tip = { x: at.x, y: at.y + (WAX.foot + WAX.wick + WAX.over) * k, z: at.z }; if (by?.shape && ctx.stage.scene) { this.mesh = standing(by, 'candle', { ...at, k, foot: WAX.foot, yaw: 0.7 }); ctx.stage.scene.add(this.mesh); } }
  lights(index) { if (this.flame) return; this.flame = this.ctx.stage.fx.flame?.(this.tip, this.size, 'candles') || null; if (this.flame && index !== undefined) this.flame.index = index; }
  goesOut() { this.flame?.remove(); this.flame = null; }
  dispose() { this.goesOut(); this.mesh?.removeFromParent(); this.mesh = null; }
}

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
const DEAD = { hair: 'hair_mane', beard: null, top: 'gown', legs: 'rags', cape: null, dyes: { hair: [0.30, 0.26, 0.25], skin: [2.2, 3.1, 4.0], top: [5.2, 5.5, 5.9] } };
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
  turns(how) { this.here = false; if (how === 'yes') this.stone.id = 'gaming_bare'; if (how === 'lost') for (const e of this.both) if (e.asleep) e.sleepPose = 'plays_kept'; }
  *ends(how) {
    const { run, at } = this.me; if (how === 'yes') { yield* run.marks.gives({ coins: STAKE[0] + Math.floor(run.rng.next() * STAKE[1]) }, { x: at.x, z: at.z }); yield 0.4; } else { this.comes(how); yield 0.2; }
  }
  // One of the others was there. He has not closed his page yet.
  sinks() { if (this.me.how !== 'yes') this.t = WAITS; }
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

export const STRANGERS = { anneau: Hand, dague: Giver, compteur: Counter, porte: Keeper, aveugle: Scholar, manteau: Father, soldat_debout: Guard, noble_cape: Noble, moine_brule: Burnt, bouche_cousue: Sewn, bougies_corps: Wake, oiseau_main: Bearer, osselets: Players };
