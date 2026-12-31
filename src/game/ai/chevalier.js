import { Vector3 } from 'three';
import { clamp, wrapPi, yawOf } from '../../core/mathx.js';
import { ENDS, LEAPS, REELS, SPIN, STRIKES, TURNS, dreads } from '../../anim/wrath.js';
import { LOCKS, WARNS } from '../wrath.js';
import { Ancien } from './ancien.js';

// He died on his knees in the nave, and he still keeps it. They go past him and he lets them: he only rises for the living.
// He is slow and nothing moves him. Somebody has opened his helmet on the left, and all of that side has nothing over it any more: from there a blow goes in, from anywhere else it meets iron.
// What is left of the helmet goes in two times, and he is a little less slow each time.
const RISES = 4.4, STANDS = 0.3, TAKES = 1.5;                                          // metres: how near one has to come; seconds before he walks, and during which nothing reaches him when a piece of it falls
const BREAKS = [[0.66, 'knight_cheek'], [0.33, 'knight_helm']], HASTE = [1, 0.7, 0.45], REST = [0.5, 1.3];
// What he does with all of his weight (game/wrath.js). GREATS: from where, metres, and how much he likes it, for each piece he has lost. BETWEEN: seconds from one to the next.
const GREATS = { falls: [1.9, 8, [4, 3, 3]], rends: [1.7, 7.5, [3, 3, 4]], turns: [0, 3, [0, 4, 4]] }, BETWEEN = [[3.6, 5.6], [3, 4.8], [2.4, 4]], HIGH = 3, FAN = 0.42, AHEAD = 0.75, PACE = 1.7;
export class Chevalier extends Ancien {
  constructor(e) { super(e); this.nerve = 0.6; this.broken = 0; this.next = 0.9; this.last = null; const a = e.body?.asset; if (a?.clips?.skel) dreads(a); }
  dormant() { const e = this.e; e.stop(); e.rest(); e.pose('kneel'); e.ward = true; if (e.d < RISES) e.notice(); }
  noticed() { const e = this.e; e.ward = true; e.gesture('dread_wakes', ENDS.wakes, { then: 'stand', armour: true }); }
  stand() { const e = this.e; e.stop(); e.watch(); e.faceHero(0.6); if (this.t > STANDS) { e.ward = false; this.go('duel'); } }
  on_duel() { super.on_duel(); this.patience = this.rng.range(...REST) * HASTE[this.broken] * this.haste; }
  duel(dt) { this.next -= dt; if (this.next <= 0 && this.greatly(dt)) return; super.duel(dt); }
  // One of the great ones, if there is one for this distance: never the same twice, unless there is no other.
  greatly(dt) {
    const e = this.e, { run } = this.ctx; if (!run?.wrath || !e.armed || !e.hasHead || e.legs < 2 || !e.los || Math.abs(e.off) > 0.6 || (this.wait = (this.wait || 0) - dt) > 0) return false; this.wait = 0.15;
    const can = Object.keys(GREATS).filter((k) => e.d >= GREATS[k][0] && e.d <= GREATS[k][1] && GREATS[k][2][this.broken] > 0), l = can.length > 1 ? can.filter((k) => k !== this.last) : can; if (!l.length || !e.director.may(e, 1)) return false;
    let n = 0, name = l[0]; for (const k of l) { const w = GREATS[k][2][this.broken]; n += w; if (this.rng.next() * n < w) name = k; } this.last = name; this.next = this.rng.range(...BETWEEN[this.broken]); e.guard = false; e.director.voice(e, 'attack'); this[name](); return true;
  }
  glints() { const e = this.e, p = new Vector3(e.x, 2, e.z); e.body.tip?.(p); this.ctx.stage?.fx?.glint?.(p, 1.6, 'warn'); }
  // He leaves the ground, and follows him from up there until he has chosen.
  falls() {
    const e = this.e, { wrath } = this.ctx.run, T = STRIKES.falls, turn = T - LOCKS; let up = false, to = null; wrath.arms(e, T);
    e.gesture('dread_falls', ENDS.falls, { then: 'duel', armour: true, run: (t, dt) => {
      if (t < turn) e.faceHero(1.5); else e.wyaw = null; if (t < LEAPS || t > T + 0.1) return; if (t >= T) { if (e.aloft) e.lands(); return; }
      if (!up) { up = true; this.glints(); wrath.leaps(e); }
      if (!to) { const l = e.d || 1, k = Math.max(0, l - AHEAD) / l; this.to = { x: e.x + e.dx * k, z: e.z + e.dz * k }; if (t >= turn) { to = this.to; const s = Math.sin(e.yaw), c = Math.cos(e.yaw); wrath.falls(e, to.x + s * AHEAD, to.z + c * AHEAD); } }
      const q = to || this.to, left = Math.max(dt, T - t), k = Math.min(1, dt / left); e.nudge((q.x - e.x) * k, (q.z - e.z) * k); e.soars(HIGH * Math.sin(Math.PI * clamp((t - LEAPS) / (T - LEAPS))) ** 0.8);
    } });
  }
  // The sword stays up there for as long as one needs to understand, and the ground opens as far as one can run.
  rends() {
    const e = this.e, { wrath } = this.ctx.run, at = STRIKES.rends - WARNS; let done = false; wrath.arms(e, STRIKES.rends);
    e.gesture('dread_rends', ENDS.rends, { then: 'duel', armour: true, run: (t) => { if (t < at) { e.faceHero(1.4); return; } e.wyaw = null; if (done) return; done = true; this.glints(); const a = e.yaw; for (const o of this.broken > 1 ? [0, -FAN, FAN] : [0]) wrath.rends(e, e.x, e.z, a + o); } });
  }
  // He turns with it, and what stops him is only that he has turned too much: for a moment he holds on to his sword, and he is open.
  turns() {
    const e = this.e, { wrath } = this.ctx.run, n = this.broken > 1 ? 3 : 2, T = STRIKES.turns, end = T + n * SPIN; let on = false; wrath.arms(e, T);
    e.gesture(`dread_turns_${n}`, TURNS(n, SPIN) + REELS, { then: 'duel', armour: true, run: (t, dt) => {
      if (t < T - 0.25) e.faceHero(1.4); else e.wyaw = null; if (t < T) return; if (!on) { on = true; this.glints(); wrath.turns(e, n); } if (t > end) { if (e.act.armour) { e.act.armour = false; e.opened = 0; } return; }
      e.yaw = wrapPi(e.yaw + (dt / SPIN) * Math.PI * 2); const l = e.d || 1, v = e.d > 1.1 ? PACE * dt : 0; e.nudge((e.dx / l) * v, (e.dz / l) * v);
    } });
  }
  meets() { return false; }                                                            // nobody makes him hurry
  // What the iron keeps of a blow that comes from there. Less than nothing on the side where there is none.
  shell(by) { const { open, keeps, gives } = this.e.def, a = wrapPi(yawOf(by.x - this.e.x, by.z - this.e.z) - this.e.yaw); return a > open[0] && a < open[1] ? 1 - gives : keeps; }
  after(name, landed) {
    const e = this.e; if (name === 'slash' && this.chain < 1 && e.d < 3 && Math.abs(e.off) < 0.7 && this.rng.chance(landed ? 0.3 : 0.6) && this.strikeWith('back', { lead: 0.3 }, 1)) return;
    this.go('duel');
  }
  // No blow takes two pieces at once: what was too much for this one is lost.
  get due() { const b = BREAKS[this.broken]; return !!b && this.e.hp <= this.e.maxHp * b[0] + 1e-4; }
  get least() { const b = BREAKS[this.broken]; return b ? this.e.maxHp * b[0] : 0; }
  hurt() { if (this.due && !this.e.ward) { this.e.wrest(); this.go('breaks'); } }
  resume() { if (this.state === 'breaks') return; if (this.due) this.go('breaks'); else if (this.e.ward) this.go('stand'); else super.resume(); }
  on_breaks() {
    const e = this.e, name = BREAKS[this.broken++][1], s = Math.sin(e.yaw), c = Math.cos(e.yaw); e.ward = true; e.guard = false; e.steady = TAKES + 0.3;
    e.sheds(name, name === 'knight_cheek' ? [s * 1.4 - c * 0.7, 1.7, c * 1.4 + s * 0.7] : [-s * 0.9, 2.3, -c * 0.9]); if (e.d < 2.6) e.repel(12); this.ctx.run?.wrath?.opens(e); this.next = Math.min(this.next, 0.2);
  }
  breaks() { const e = this.e; e.stop(); e.watch(); if (this.t > 0.7) e.faceHero(0.5); if (this.t > TAKES) { e.ward = false; this.go('duel'); this.patience = 0.2; } }
  // Another phone says what he has lost (net/net.js).
  bared(name) { const i = BREAKS.findIndex((b) => b[1] === name); if (i >= this.broken) this.broken = i + 1; }
  holds() { return true; }
  headless() { return 0; }
}
