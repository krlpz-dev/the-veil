import { Vector3 } from 'three';
import { clamp } from '../../core/mathx.js';
import { CROSS, ENDS, LEAPS, LINKS, STRIKES, dreads } from '../../anim/wrath.js';
import { DARTS, LOCKS, RUSH, WARNS } from '../wrath.js';

// What a great one does with all of his weight (game/wrath.js), and what he does after it: he goes on, before one has got one's breath back. None of it turns round.
//   book   likes: { name: [from, to (metres), [how much, for each mood]] }     between: seconds from the end of a phrase to the next one, by mood     links: the chance that something else comes after it, most: how many in a row, by mood     fan: the mood from which the ground opens in three places
//          again: what he may do twice in a row     home: what he goes back to     bite: how hard, of what the knight does     high: metres
// A phrase ends with his sword in the ground, and that is when one can answer.
const FAN = 0.42, AHEAD = 1.45, HIGH = 2.7, CLOSE = 2;
const ease = (x) => 1 - (1 - x) ** 1.7;
export class Greats {
  constructor(brain, book) { this.brain = brain; this.e = brain.e; this.book = book; this.next = 0.8; this.wait = 0; this.said = 0; this.last = null; this.to = null; const a = this.e.body?.asset; if (a?.clips?.skel) dreads(a); }
  get ctx() { return this.brain.ctx; }
  get wrath() { return this.ctx.run?.wrath; }
  get rng() { return this.brain.rng; }
  get mood() { return Math.min(2, this.brain.fury || 0); }
  get able() { const { e } = this; return !!this.wrath && e.armed && e.hasHead && e.legs > 1 && !!e.body?.anim?.clips?.has?.('dread_falls'); }
  soon(t = 0.2) { this.next = Math.min(this.next, t); }
  // One of them, if there is one for this distance: never the same twice, unless there is no other.
  pick() {
    const { e, mood: m } = this, { likes } = this.book, can = Object.keys(likes).filter((k) => e.d >= likes[k][0] && e.d <= likes[k][1] && likes[k][2][m] > 0), l = can.length > 1 ? can.filter((k) => k !== this.last || this.book.again?.includes(k)) : can;
    let n = 0, name = l[0] || null; for (const k of l) { const w = likes[k][2][m]; n += w; if (this.rng.next() * n < w) name = k; } return name;
  }
  tick(dt) {
    const { e } = this; this.next -= dt; if (this.next > 0 || !this.able || !e.los || Math.abs(e.off) > 0.7 || (this.wait -= dt) > 0) return false; this.wait = 0.12;
    const name = this.pick(); if (!name || !e.director.may(e, 1)) return false; this.said = 0; e.guard = false; e.director.voice(e, 'attack'); this.does(name); return true;
  }
  does(name) { this.last = name; this.said++; this.next = this.rng.range(...this.book.between[this.mood]); this[name](); }
  // The iron is still in the ground, and he is already doing something else.
  goesOn() {
    const { e, mood: m } = this; if (this.said >= this.book.most[m] || !this.ctx.hero.alive || !this.able || !this.rng.chance(this.book.links[m])) return false; const name = this.pick(); if (!name) return false; this.does(name); return true;
  }
  act(name, run) {
    const { e } = this, act = { over: false }; e.gesture(`dread_${name}`, ENDS[name], { then: this.book.home, armour: true, run: (t, dt) => { run(t, dt); if (!act.over && t >= LINKS[name]) { act.over = true; if (!this.goesOn() && e.act) { e.act.armour = false; e.opened = 0; } } } });
  }
  glints() { const { e } = this, p = new Vector3(e.x, 2, e.z); e.body.tip?.(p); this.ctx.stage?.fx?.glint?.(p, 1.6, 'warn'); }
  get bite() { return this.book.bite ?? 1; }

  // He leaves the ground, and follows him from up there until he has chosen.
  falls() {
    const { e, wrath } = this, T = STRIKES.falls, turn = T - LOCKS; let up = false, to = null; wrath.arms(e, T);
    this.act('falls', (t, dt) => {
      if (t < turn) e.faceHero(2.2); else e.wyaw = null; if (t < LEAPS || t > T + 0.1) return; if (t >= T) { if (e.aloft) e.lands(); return; }
      if (!up) { up = true; this.glints(); wrath.leaps(e); }
      if (!to) { const l = e.d || 1, k = Math.max(0, l - AHEAD) / l; this.to = { x: e.x + e.dx * k, z: e.z + e.dz * k }; if (t >= turn) { to = this.to; const s = Math.sin(e.yaw), c = Math.cos(e.yaw); wrath.falls(e, to.x + s * AHEAD, to.z + c * AHEAD, this.bite); } }
      const q = to || this.to, left = Math.max(dt, T - t), k = Math.min(1, dt / left); e.nudge((q.x - e.x) * k, (q.z - e.z) * k); e.soars((this.book.high || HIGH) * Math.sin(Math.PI * clamp((t - LEAPS) / (T - LEAPS))) ** 0.8);
    });
  }
  // The sword goes up, and the ground opens as far as one can run.
  rends() {
    const { e, wrath } = this, at = STRIKES.rends - WARNS; let done = false; wrath.arms(e, STRIKES.rends);
    this.act('rends', (t) => { if (t < at) { e.faceHero(1.8); return; } e.wyaw = null; if (done) return; done = true; this.glints(); this.opens(1); });
  }
  opens(bite) { const { e } = this, a = e.yaw; for (const o of this.mood >= (this.book.fan ?? 2) ? [0, -FAN, FAN] : [0]) this.wrath.rends(e, e.x, e.z, a + o, bite * this.bite); }
  // From the right, from the left, from above. He comes nearer between them.
  storms() {
    const { e, wrath } = this, l = STRIKES.storms; let n = 0; wrath.arms(e, l[2]);
    this.act('storms', (t, dt) => {
      const T = l[n]; if (T !== undefined && t >= T - WARNS) { n++; if (n === 3) { this.glints(); this.opens(0.85); } else { if (n === 1) this.glints(); wrath.rends(e, e.x, e.z, e.yaw, 0.7 * this.bite); } }
      const held = l.some((q) => t >= q - WARNS && t < q); if (held || t > l[2]) e.wyaw = null; else { e.faceHero(2.4); if (n && e.d > CLOSE) { const v = (3.2 * dt) / e.d; e.nudge(e.dx * v, e.dz * v); } }
    });
  }
  // Where you were, and further.
  rushes() {
    const { e, wrath } = this, T = STRIKES.rushes; let way = null, was = 0; wrath.arms(e, T + CROSS);
    this.act('rushes', (t) => {
      if (t < T - DARTS) { e.faceHero(2.6); return; } e.wyaw = null;
      if (!way) { this.glints(); way = { s: Math.sin(e.yaw), c: Math.cos(e.yaw), l: wrath.rushes(e, e.x, e.z, e.yaw, clamp(e.d + 1.8, RUSH.least, RUSH.most), this.bite) }; }
      if (t < T) return; const k = ease(clamp((t - T) / CROSS)); if (k > was) { e.nudge(way.s * way.l * (k - was), way.c * way.l * (k - was)); was = k; }
    });
  }
}
