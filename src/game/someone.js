import { Mesh } from 'three';
import { poses } from '../anim/beside.js';
import { twin } from '../anim/flesh.js';
import { qarc, qimul, qirot, qmul, qmuli, qrot } from '../anim/flat.js';
import { J, SEG } from '../anim/skeleton.js';
import { standing } from '../gfx/small.js';
import { nearestOnPath } from '../world/geom.js';
import { offer } from './loot.js';
import { thing } from './things.js';

// What those one meets are made of (strangers.js, shut.js).
export const none = { remove() {}, visible: true, alpha: 1, y: 0 };
const SEES = 6, TURNS = 1.1, WALKS = 0.95, FAR = 8.2, FADES = 0.9;             // metres and radians: whom he looks at; metres a second: how he goes away; how far from everybody he is when nobody sees him any more; seconds

// Somebody made of flesh: he breathes, he looks up, he can be killed. What falls from his hands is iron like any other (marks.js), and has the same name on all the phones.
export class Someone {
  constructor(me, look, weapon, first) {
    this.me = me; this.here = true; this.gone = false; this.nid = 'met'; this.first = first; this.body = null; const { ctx, at } = me, { x, z } = at.him || at, make = () => {
      if (this.over) return; const b = (this.body = ctx.makeBody(this.char, weapon, { hero: this.char === 'hero', look })); b.x = x; b.y = 0; b.z = z; b.yaw = at.yaw; if (b.asset?.clips?.skel) poses(b.asset, this.makes); this.stands(b); this.has?.(b); b.update(1 / 60); this.after?.(0);
    }, wait = [ctx.kit.clothes?.(look), this.char !== 'hero' && ctx.kit.bodies?.([{ type: this.char }])].filter((p) => p?.then); if (wait.length) Promise.all(wait).then(make, make); else make();
  }
  // Whose movements he has.
  get char() { return 'hero'; }
  stands(b) { b.anim.pose(this.first, { loop: true, blend: 0 }); }
  // Another posture. Behind a page nothing moves: he is found in it when it goes out.
  holds(name, slow = 0.9) { this.first = name; this.body?.anim.pose(name, { loop: true, blend: this.me.run.g.paused ? 0 : slow }); }
  watches() {
    const { body: b, me: { at, ctx: { hero } } } = this, dx = hero.x - b.x, dz = hero.z - b.z, off = Math.atan2(dx, dz) - b.yaw, turn = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); if (at && hero.alive && Math.hypot(dx, dz) < SEES && turn < TURNS) b.look(hero.x, hero.body?.anim?.still ? 1.0 : this.lifts || 1.55, hero.z); else b.look(null);
  }
  // Along the way, in the direction one goes, or back to where one comes from, until nobody sees him any more.
  goes(dt, fast = WALKS, far = FAR, way = 1) {
    const { body: b, me: { build, ctx } } = this, { hero, net } = ctx, l = this.road ||= road(build, b); if (this.i === undefined) { this.i = l.findIndex((p) => p === near(l, b)); this.pace = 0; }
    while (l[this.i + way] && Math.hypot(l[this.i][0] - b.x, l[this.i][1] - b.z) < 0.7) this.i += way; const [x, z] = l[this.i], dx = x - b.x, dz = z - b.z, d = Math.hypot(dx, dz) || 1, want = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    b.yaw += Math.max(-2.6 * dt, Math.min(2.6 * dt, turn)); this.pace += (fast * Math.max(0.25, Math.cos(turn)) - this.pace) * Math.min(1, dt * 3); b.x += Math.sin(b.yaw) * this.pace * dt; b.z += Math.cos(b.yaw) * this.pace * dt; b.anim.loco(this.pace, b.yaw);
    const eyes = [hero, ...(net?.there || [])], away = Math.min(...eyes.map((h) => Math.hypot(h.x - b.x, h.z - b.z))); if (away > far || (!l[this.i + way] && d < 0.8)) this.dim = 1e-3;
  }
  // What he has let fall stays where it is.
  fades(dt) { const b = this.body; this.dim = Math.min(1, this.dim + dt / (this.quick || FADES)); b.fade(this.dim); if (this.dim >= 1) { this.gone = true; for (const m of b.group.children) if (!b.loose.some((l) => l.mesh === m)) m.visible = false; } }
  // He falls where he is, and nothing of him is in the way any more.
  dies(c) { this.me.frees(); this.bleeds(c); this.body.die(c.dir, 1.1, { x: c.x, y: c.y, z: c.z }); }
  bleeds({ x, y, z, dir }) {
    const { stage, feel, audio, ui } = this.me.ctx, b = this.body; this.here = false; this.dead = true; b.look(null); feel.stop(0.07); stage.cam.kick?.(dir.x, dir.z, 0.12); audio.play('hit_flesh', { gain: 0.95, rate: 0.9 }); ui.buzz?.(16);
    if (this.dry) { stage.fx.dust({ x, y, z }, 0.3, 9); audio.play('body_fall', { gain: 0.6, rate: 0.85, delay: 0.45 }); } else { stage.fx.blood({ x, y, z }, { x: dir.x * 4, y: 0.8, z: dir.z * 4 }, 0.7, 'red'); stage.decals.splat?.(b.x, b.z, 0.5); audio.play('blood_splat', { gain: 0.5, delay: 0.2 }); }
  }
  update(dt) { const b = this.body; if (!b || this.gone) return; if (!this.dead) { if (this.dim) this.fades(dt); else this.lives(dt); } if (this.gone) return; b.update(dt); this.after?.(dt); }
  struck(c) { if (this.dead || !this.body || this.dim) return false; this.dies(c); return true; }
  dispose() { this.over = true; this.body?.dispose(); this.body = null; }
}
export const near = (l, p) => l.reduce((a, q) => (Math.hypot(q[0] - p.x, q[1] - p.z) < Math.hypot(a[0] - p.x, a[1] - p.z) ? q : a));
// The way that passes nearest to where somebody is.
export const road = (build, p) => build.lanes.reduce((a, l) => (nearestOnPath(p.x, p.z, l, A).d < nearestOnPath(p.x, p.z, a, B).d ? l : a)), A = {}, B = {};

// What somebody hands over, in front of him. ids: the first of them that he has not got, or else something that is worth as much.
export function* hands(me, ids, high = 1.05) { const { run, at, ctx } = me, id = ids.find((q) => !ctx.things.has(q)); if (id) run.offered.add(id); yield 0.4; yield* run.marks.offers(id ? [thing(id)] : offer(run, 1, { weapon: 0 }), { x: at.x, z: at.z, high }); }
// A black page like the others (marks.js), from his hand.
export function* leaf({ run, at, ctx }) { const { marks } = run, m = marks.written(Object.assign(marks.add('page', { x: at.at.x, z: at.at.z - 0.45 }), { key: null }), Math.floor(run.rng.next() * 1e9)); m.low = m.asked = true; m.away = false; yield* marks.page(m); ctx.hero.gaze = null; }

// Where his right fist is now.
export function fist(p, b) { const h = J.RightHand, g = b.asset.grip.R.pos; qrot(p, 0, b.quat, h * 4, g[0], g[1], g[2]); for (let i = 0; i < 3; i++) p[i] += b.pos[h * 3 + i]; return p; }
const BUTT = 0.79;                                                             // metres from the butt of a spear to the middle of its haft
// A spear nobody fights with: it stands on the ground, and goes through his fist or leans on something.
export class Upright {
  constructor(b) { const { weapons: w } = b, g = w?.meshes?.lance, m = w?.material; this.b = b; this.mesh = null; if (!g || !b.material) return; this.mesh = new Mesh(g, twin(typeof m === 'function' ? m('lance') : m)); this.mesh.matrixAutoUpdate = false; this.mesh.frustumCulled = false; b.group.add(this.mesh); }
  // u, v: where it stands, from the middle of him, metres to his left and in front. p: what it goes through, in the place.
  stands(u, v, p) {
    const { b, mesh } = this; if (!mesh) return; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), x = b.x + u * c + v * s, z = b.z - u * s + v * c, dx = p[0] - x, dy = p[1], dz = p[2] - z, l = Math.hypot(dx, dy, dz) || 1;
    qarc(R, 0, 0, 1, 0, dx / l, dy / l, dz / l); AT[0] = x + (dx / l) * BUTT; AT[1] = (dy / l) * BUTT; AT[2] = z + (dz / l) * BUTT; b.carry(mesh, AT, R);
  }
  remove() { if (this.mesh) { this.b.group.remove(this.mesh); this.mesh.material.dispose(); this.mesh = null; } }
}
const AT = new Float32Array(3);
// Where a point of his head is now. x, y, z: where it was when one only stands there.
export function onHead(p, b, x, y, z) { const { bindPos: at, bindQuat: by } = b.skel, h = J.Head; qmuli(R, 0, b.quat, h * 4, by, h * 4); qrot(p, 0, R, 0, x - at[h * 3], y - at[h * 3 + 1], z - at[h * 3 + 2]); for (let i = 0; i < 3; i++) p[i] += b.pos[h * 3 + i]; return p; }
const R = new Float32Array(4);
// Something that is on his head whatever he does, and goes with it when it comes off. id: its shape, made where the head is when one only stands there.
export function wears(b, id) {
  const s = b.weapons?.small; if (!s || !b.material) return () => {}; const m = new Mesh(s.shape(id), s.material), p = new Float32Array(3), q = new Float32Array(4), { bindPos: at, bindQuat: by } = b.skel, h = J.Head; m.matrixAutoUpdate = false; m.frustumCulled = false; m.name = id; b.group.add(m); let off = null;
  return () => {
    if (b.missing & (1 << SEG.head)) {
      const o = b.part(SEG.head)?.piece; if (!o) { m.visible = false; return; }
      if (!off) { off = { p: new Float32Array(3), q: new Float32Array(4) }; qimul(off.q, 0, o.quat, 0, q, 0); qirot(off.p, 0, o.quat, 0, p[0] - o.pos[0], p[1] - o.pos[1], p[2] - o.pos[2]); }
      qmul(q, 0, o.quat, 0, off.q, 0); qrot(p, 0, o.quat, 0, off.p[0], off.p[1], off.p[2]); for (let i = 0; i < 3; i++) p[i] += o.pos[i];
    } else { qmuli(q, 0, b.quat, h * 4, by, h * 4); qrot(p, 0, q, 0, -at[h * 3], -at[h * 3 + 1], -at[h * 3 + 2]); for (let i = 0; i < 3; i++) p[i] += b.pos[h * 3 + i]; }
    b.carry(m, p, q);
  };
}
// He has a flame, whatever holds it.
export class Lit extends Someone {
  get light() { return this.me.ctx.stage.lights?.fires?.[this.me.at.light]; }
  lights(b, size) { this.tip = { x: b.x, y: 0.8, z: b.z }; if (this.out) return; const f = (this.flame = this.me.ctx.stage.fx.flame?.(this.tip, size, 'candles') || null); if (f && this.me.at.light !== undefined) f.index = this.me.at.light; }
  goesOut() { if (this.out) return false; this.out = true; this.flame?.remove(); this.flame = null; if (this.light) this.light.lit = 0; return true; }
  dies(c) { super.dies(c); this.body.bring(null); if (this.goesOut()) this.me.ctx.audio.play('light_out', { gain: 0.3 }); }
  dispose() { this.flame?.remove(); this.flame = null; super.dispose(); }
}

const WAX = { foot: 0.075, wick: 0.083, over: 0.015 };                         // a candle, in metres of what one has in his hand: from its middle down to its foot, up to its wick; from there to its flame
// A candle that stands somewhere, larger than it would be. size: how large its flame is.
export class Candle {
  constructor(ctx, at, k, size) { this.ctx = ctx; this.size = size; const by = ctx.hero.body?.weapons?.small; this.tip = { x: at.x, y: at.y + (WAX.foot + WAX.wick + WAX.over) * k, z: at.z }; if (by?.shape && ctx.stage.scene) { this.mesh = standing(by, 'candle', { ...at, k, foot: WAX.foot, yaw: 0.7 }); ctx.stage.scene.add(this.mesh); } }
  lights(index) { if (this.flame) return; this.flame = this.ctx.stage.fx.flame?.(this.tip, this.size, 'candles') || null; if (this.flame && index !== undefined) this.flame.index = index; }
  goesOut() { this.flame?.remove(); this.flame = null; }
  // It has burnt down by that much: its foot is under what it stands on.
  sinks(by) { const y = this.top ??= this.tip.y; this.tip.y = y - by; if (this.flame) this.flame.y = this.tip.y; if (this.mesh) { this.foot ??= this.mesh.matrix.elements[13]; this.mesh.matrix.elements[13] = this.foot - by; this.mesh.matrixWorldNeedsUpdate = true; } }
  dispose() { this.goesOut(); this.mesh?.removeFromParent(); this.mesh = null; }
}
