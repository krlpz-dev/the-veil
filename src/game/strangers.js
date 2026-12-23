import { poses } from '../anim/beside.js';
import { nearestOnPath } from '../world/geom.js';
import { thing } from './things.js';

// Each of those one meets (src/data/meets.js): what there is of him in the place, how he passes the time, and what happens there once he has been answered.
//   new One(me)       me: the meeting (meets.js) { ctx, run, at }
//   kneels            one goes down on a knee in front of him           high       how high his face is, or what he holds: there one looks
//   here              he is still there, and can be spoken to           gone       there is nothing left of him: his place is free
//   update(dt)        every picture                                     struck(c)  steel has found him. c: { x, y, z, dir }
//   turns(how)        he has been answered. The page still hides him    *ends(how) the page has gone out: what one gets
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

// Somebody made of flesh: he breathes, he looks up, he can be killed.
class Someone {
  constructor(me, look, weapon, first) {
    this.me = me; this.here = true; this.gone = false; this.first = first; this.body = null; const { ctx, at } = me, make = () => {
      if (this.over) return; const b = (this.body = ctx.makeBody('hero', weapon, { hero: true, look })); b.x = at.x; b.y = 0; b.z = at.z; b.yaw = at.yaw; if (b.asset?.clips?.skel) poses(b.asset, this.makes); this.stands(b); b.update(1 / 60);
    }, wait = ctx.kit.clothes?.(look); if (wait) wait.then(make, make); else make();
  }
  stands(b) { b.anim.pose(this.first, { loop: true, blend: 0 }); }
  watches() {
    const { body: b, me: { at, ctx: { hero } } } = this, dx = hero.x - b.x, dz = hero.z - b.z, off = Math.atan2(dx, dz) - b.yaw, turn = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); if (at && hero.alive && Math.hypot(dx, dz) < SEES && turn < TURNS) b.look(hero.x, hero.body?.anim?.still ? 1.0 : 1.55, hero.z); else b.look(null);
  }
  // Along the way, in the direction one goes, until nobody sees him any more.
  goes(dt) {
    const { body: b, me: { build, ctx } } = this, { hero, net } = ctx, l = this.road ||= road(build, b); if (this.i === undefined) { this.i = l.findIndex((p) => p === near(l, b)); this.pace = 0; }
    while (this.i < l.length - 1 && Math.hypot(l[this.i][0] - b.x, l[this.i][1] - b.z) < 0.7) this.i++; const [x, z] = l[this.i], dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    b.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn)); this.pace += (WALKS * Math.max(0.25, Math.cos(turn)) - this.pace) * Math.min(1, dt * 3); b.x += Math.sin(b.yaw) * this.pace * dt; b.z += Math.cos(b.yaw) * this.pace * dt; b.anim.loco(this.pace, b.yaw);
    const eyes = [hero, ...(net?.there || [])], away = Math.min(...eyes.map((h) => Math.hypot(h.x - b.x, h.z - b.z))); if (away > FAR || (this.i >= l.length - 1 && d < 0.8)) this.dim = 1e-3;
  }
  fades(dt) { this.dim = Math.min(1, this.dim + dt / FADES); this.body.fade(this.dim); if (this.dim >= 1) { this.gone = true; this.body.group.visible = false; } }
  // He falls where he is.
  dies({ x, y, z, dir }) {
    const { ctx, run } = this.me, { stage, feel, audio } = ctx, b = this.body; this.here = false; this.dead = true; b.look(null); if (this.lets) b.equip(null);
    feel.stop(0.07); stage.cam.kick?.(dir.x, dir.z, 0.12); stage.fx.blood({ x, y, z }, { x: dir.x * 4, y: 0.8, z: dir.z * 4 }, 0.7, 'red'); stage.decals.splat?.(b.x, b.z, 0.5); audio.play('hit_flesh', { gain: 0.95, rate: 0.9 }); audio.play('blood_splat', { gain: 0.5, delay: 0.2 }); ctx.ui.buzz?.(16);
    b.die(dir, 1.1, { x, y, z }); if (this.lets) { const m = run.marks.add('rest', { x: b.x + 0.3 * Math.sin(b.yaw), z: b.z + 0.3 * Math.cos(b.yaw) }); m.items = [thing(this.lets)]; m.after = 1; }
  }
  update(dt) { const b = this.body; if (!b || this.gone) return; if (!this.dead) { if (this.dim) this.fades(dt); else this.lives(dt); } if (!this.gone) b.update(dt); }
  struck(c) { if (this.dead || !this.body || this.dim) return false; this.dies(c); return true; }
  dispose() { this.over = true; this.body?.dispose(); this.body = null; }
}
const near = (l, p) => l.reduce((a, q) => (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? q : a));
const road = (build, p) => build.lanes.reduce((a, l) => (nearestOnPath(p.x, p.z, l, A).d < nearestOnPath(p.x, p.z, a, B).d ? l : a)), A = {}, B = {};

// A man in rags who gives his dagger away.
export class Giver extends Someone {
  static not = ({ things }) => things.has('dague');
  constructor(me) { super(me, RAGS, 'dague', 'gives_out'); this.high = HOLDS; this.kneels = false; this.lets = 'dague'; this.shine = 1; }
  get makes() { return 'gives'; }
  lives(dt) {
    if (this.leaves) { this.goes(dt); return; } if (!this.here) { this.body.look(null); return; } this.watches();
    if ((this.shine -= dt) <= 0) { const { stage, hero } = this.me.ctx, b = this.body, e = b.blade; this.shine = glints(); if (e && Math.hypot(hero.x - b.x, hero.z - b.z) < FROM) stage.fx.glint({ x: e.bx, y: e.by + 0.02, z: e.bz + 0.03 }, 0.8, 'load'); }
  }
  turns(how) { const b = this.body; this.here = false; if (!b) return; if (how === 'yes') { this.lets = null; b.equip(null); b.anim.pose(null, { blend: 0.6 }); this.leaves = true; } else b.anim.pose('gives_kept', { loop: true, blend: 0.5 }); }
  *ends(how) { const { run, at } = this.me; if (how === 'yes') { yield GOES; yield* run.marks.offers([thing('dague')], { x: at.x + 0.35 * Math.sin(at.yaw), z: at.z + 0.35 * Math.cos(at.yaw), high: HOLDS }); } }
}

export const STRANGERS = { anneau: Hand, dague: Giver };
