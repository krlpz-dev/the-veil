// Three players made of numbers: how late they see, how often they answer, how well they know their weapon.
import { clamp, wrapPi, yawOf } from '../../src/core/mathx.js';

export const SKILL = {
  beginner: { react: 0.42, jit: 0.07, dodge: 0.34, early: 0.3, aim: 0.45, truth: 0.08, sneak: 0, punish: 0.25, greed: 0.8, keep: 1.7, retreat: 0.1, side: 0.25, flare: 0 },
  decent: { react: 0.28, jit: 0.05, dodge: 0.67, early: 0.2, aim: 0.2, truth: 0.5, sneak: 0.4, punish: 0.65, greed: 0.35, keep: 2.9, retreat: 0.5, side: 0.6, flare: 0.35 },
  expert: { react: 0.2, jit: 0.03, dodge: 0.95, early: 0.13, aim: 0.1, truth: 0.88, sneak: 0.8, punish: 0.92, greed: 0.12, keep: 3.1, retreat: 0.8, side: 0.75, flare: 0.8 },
};
// Where each weapon wants to be when the blow starts: normal, and for its truth.
const RANGE = { sword: [1.75, 2.12], dagger: [1.45, 1.45], spear: [2.5, 2.7], axe: [1.7, 1.7] };

export class Bot {
  constructor(hero, ctx, level, rng) {
    this.hero = hero; this.ctx = ctx; this.k = typeof level === 'string' ? SKILL[level] : level; this.rng = rng;
    this.t = 0; this.seen = new Map(); this.dodgeAt = -1; this.dx = 0; this.dz = 0; this.think = 0; this.side = rng.sign();
    this.plan = 'wait'; this.wx = this.wz = this.wm = 0; this.tapAt = 0; this.heavy = 0; this.goal = null; this.combo = 0; this.patience = 0; this.sneaking = false; this.sneakT = 0; this.aimAt = 0;
  }
  forget() { this.seen.clear(); this.dodgeAt = -1; this.goal = null; this.sneakT = 0; }
  step(dt) {
    const h = this.hero, s = h.steer, k = this.k; if (!h.alive) return;
    this.t += dt;
    this.watch();
    if (this.dodgeAt >= 0 && this.t >= this.dodgeAt) {
      this.dodgeAt = -1;
      h.command({ type: 'dodge', x: this.dx, y: -this.dz });
      this.combo = 0;
    }
    if ((this.think -= dt) <= 0) { this.think = 0.05 + this.rng.next() * 0.05; this.decide(); }
    // a thumb that sees that nothing moves tries another way
    this.lookT = (this.lookT || 0) + dt;
    if (this.lookT > 0.45) { const m = Math.hypot(h.x - (this.lx ?? h.x + 9), h.z - (this.lz ?? 0)); this.jam = m < 0.18 && this.wm > 0.35 && h.phase === 'free' ? (this.jam || 0) + 1 : 0; this.lx = h.x; this.lz = h.z; this.lookT = 0; if (this.jam > 0) { this.slideT = 0.35 + 0.3 * this.rng.next() + 0.25 * Math.min(this.jam, 6); this.slide = (this.rng.next() < 0.5 ? 1 : -1) * (1.1 + 0.9 * this.rng.next()); } }
    let x = this.wx, z = this.wz, m = this.wm;
    if (this.slideT > 0) { this.slideT -= dt; const c = Math.cos(this.slide), n = Math.sin(this.slide); const nx = x * c + z * n; z = z * c - x * n; x = nx; m = Math.max(m, 0.8); }
    s.x = x * m; s.z = z * m; s.mag = m; void k;
  }
  // Every blow that starts is seen late, and answered or not.
  watch() {
    const { hero: h, k, rng } = this;
    for (const e of this.ctx.enemies) {
      const b = e.blow;
      if (!e.alive || !b || b.stage !== 'wind') { if (this.seen.has(e)) this.seen.delete(e); continue; }
      let m = this.seen.get(e);
      if (!m) {
        const R = Math.max(0.12, k.react + (rng.next() + rng.next() - 1) * 2 * k.jit);
        m = { at: this.t + R, flareAt: -1, will: rng.next() < k.dodge, wait: rng.next() < k.flare, done: false };
        this.seen.set(e, m);
      }
      if (b.locked && m.flareAt < 0) m.flareAt = this.t + Math.max(0.12, k.react * 0.92 + (rng.next() - 0.5) * 2 * k.jit);
      if (m.done || !m.will) continue;
      const left = b.wind - b.t, threat = this.menace(e, b);
      if (!threat) continue;
      // the patient ones wait for the flare when there is time for it, the others move on the posture
      const go = m.wait && b.tell > k.react * 0.92 + 0.02 ? m.flareAt >= 0 && this.t >= m.flareAt : this.t >= m.at;
      if (!go) continue;
      m.done = true;
      const when = Math.max(0, left - k.early * (0.6 + 0.8 * rng.next()) + (rng.next() - 0.5) * 2 * k.jit);
      const at = this.t + (this.k.react > 0.4 ? Math.min(when, 0.12) : when);
      if (this.dodgeAt < 0 || at < this.dodgeAt) { this.dodgeAt = at; this.escape(e, b); }
    }
  }
  menace(e, b) {
    const h = this.hero, d = Math.hypot(h.x - e.x, h.z - e.z), reach = b.leap ? b.step + 1.3 : (b.move.reach || 1.2) + b.step + 0.5;
    return d < reach && Math.abs(wrapPi(yawOf(h.x - e.x, h.z - e.z) - e.yaw)) < 1.6;
  }
  escape(e, b) {
    const h = this.hero, a = yawOf(h.x - e.x, h.z - e.z), side = this.rng.next() < this.k.side ? this.side * (1.2 + 0.5 * this.rng.next()) : (this.rng.next() - 0.5) * 0.9;
    let best = a + side, bs = -1e9;
    // not into a wall, not over an edge, not into another one
    for (const o of [side, -side, side * 0.5, -side * 0.5, 0, Math.PI * 0.8]) {
      const y = a + o, x = h.x + Math.sin(y) * 2.6, z = h.z + Math.cos(y) * 2.6, m = this.ctx.kit.moveCircle(h.x, h.z, 0.3, x - h.x, z - h.z, this.ctx.world);
      let v = Math.hypot(m.x - h.x, m.z - h.z) - Math.abs(o - side) * 0.35;
      for (const q of this.ctx.enemies) if (q !== e && q.alive && q.aware) v -= Math.max(0, 2.2 - Math.hypot(q.x - m.x, q.z - m.z)) * 0.5;
      if (v > bs) { bs = v; best = y; }
    }
    this.dx = Math.sin(best); this.dz = Math.cos(best); if (this.rng.next() < 0.4) this.side = -this.side; void b;
  }
  go(yaw, mag) { this.wx = Math.sin(yaw); this.wz = Math.cos(yaw); this.wm = mag; }

  decide() {
    const h = this.hero, k = this.k, rng = this.rng;
    let foe = null, fd = 1e9, near = 0, sleeper = null, sd = 1e9;
    for (const e of this.ctx.enemies) {
      if (!e.alive || e.lying) continue;
      const d = Math.hypot(e.x - h.x, e.z - h.z);
      if (e.aware) { if (d < 4.5) near++; const w = d - (e.phase === 'recover' || e.phase === 'stagger' ? 1.2 : 0); if (w < fd) { fd = w; foe = e; } }
      else if (d < sd) { sd = d; sleeper = e; }
    }
    if (foe && Math.hypot(foe.x - h.x, foe.z - h.z) > 11) foe = null;
    if (foe) return this.fight(foe, near);
    if (sleeper && (sd < 11 || !this.goal)) return this.stalk(sleeper, sd);
    this.travel();
  }
  travel() {
    const g = this.goal, h = this.hero; if (!g) { this.wm = 0; return; }
    const o = this.way || (this.way = { x: 0, z: 0 }); g.flow.dir(h.x, h.z, o);
    if (!o.x && !o.z) { this.go(yawOf(g.x - h.x, g.z - h.z), 0.8); return; }
    this.go(Math.atan2(o.x, o.z), this.k.react > 0.4 ? 1 : 0.85);
  }
  // Somebody who has not seen you.
  stalk(e, d) {
    const h = this.hero, a = yawOf(e.x - h.x, e.z - h.z);
    if (this.sneakFor !== e) { this.sneakFor = e; this.sneaking = this.rng.next() < this.k.sneak; }
    const want = RANGE[h.weaponDef.class][this.rng.next() < this.k.truth ? 1 : 0];
    if (d <= want + 0.05) { this.strike(e); return; }
    let y = a; if (this.ctx.kit.lineOfSight(h.x, h.z, e.x, e.z, this.ctx.world) === false && this.goal) return this.travel();
    this.go(y, this.sneaking && d < 6 ? 0.42 : 1);
  }
  fight(e, near) {
    const h = this.hero, k = this.k, rng = this.rng, d = Math.hypot(e.x - h.x, e.z - h.z), a = yawOf(e.x - h.x, e.z - h.z);
    const cls = h.weaponDef.class, R = RANGE[cls], open = e.phase === 'recover' || e.phase === 'stagger' || e.phase === 'down' || e.fright > 0;
    const wantTruth = (this.truthFor === e ? this.truthOn : ((this.truthFor = e), (this.truthOn = rng.next() < k.truth)));
    const winding = e.blow && e.blow.stage === 'wind', off = Math.abs(wrapPi(a - h.yaw));
    void off;
    let want = wantTruth ? R[1] : R[0];
    want += (rng.next() - 0.5) * 2 * k.aim;
    const crowd = near >= 3;
    // a player who counts bodies backs away from the crowd towards the way he came
    if (crowd && rng.next() < k.retreat && !open) { this.kite(); if (d < want && h.phase === 'free' && rng.next() < 0.6) this.strike(e); return; }
    if (h.phase === 'free' || h.phase === 'recover') {
      if (cls === 'dagger' && wantTruth) return this.round(e, d, a, open);
      if (cls === 'spear' && wantTruth) { if (d < 3.4 && d > 1.4 && (e.vx * Math.sin(a) + e.vz * Math.cos(a)) < -1.4) { if (d < 2.95 || (e.blow && e.blow.locked)) { this.strike(e); return; } } }
      const mayHit = open ? rng.next() < Math.max(k.punish, 0.3) : winding ? rng.next() < k.greed * 0.5 : rng.next() < k.greed + (e.guard ? -0.2 : 0.1);
      if (d <= want && d > (wantTruth && cls === 'sword' ? 1.55 : 0)) { if (mayHit) { this.strike(e, open && d < want && rng.next() < 0.25 * k.punish || (e.guard && rng.next() < 0.5 * k.punish)); return; } }
      if (wantTruth && cls === 'sword' && d < 1.55 && k.truth > 0.3) { this.go(a + Math.PI + this.side * 0.5, 1); return; }
      if (open && rng.next() < k.punish) { this.go(a, d > want ? 1 : 0); return; }
      if (!winding && rng.next() < k.greed) { this.go(a, d > want ? 1 : 0.2); return; }
    }
    // keep the distance
    const keep = k.keep + (e.def.radius > 0.6 ? 1.2 : 0);
    if (k.react > 0.4) { this.go(a, d > want ? 0.9 : 0); return; }
    if (d < keep - 0.4) this.go(a + Math.PI + this.side * 0.6, 1); else if (d > keep + 0.8) this.go(a, 0.8); else this.go(a + this.side * 1.45, 0.4);
    if (rng.next() < 0.02) this.side = -this.side;
  }
  round(e, d, a, open) {
    const h = this.hero, back = Math.abs(wrapPi(yawOf(h.x - e.x, h.z - e.z) - e.yaw));
    if (back > 1.95 && d < 1.6) { this.strike(e); return; }
    if (open && back < 1.95 && d < 2.6) { this.go(a + this.side * (d < 1.3 ? 1.9 : 0.95), 1); return; }
    if (d < 2.4) this.go(a + Math.PI + this.side, 1); else if (d > 3.4) this.go(a, 0.9); else this.go(a + this.side * 1.4, 0.7);
  }
  kite() {
    const h = this.hero; let x = 0, z = 0;
    for (const e of this.ctx.enemies) if (e.alive && e.aware) { const dx = h.x - e.x, dz = h.z - e.z, d2 = dx * dx + dz * dz + 0.1; x += dx / d2; z += dz / d2; }
    const b = this.ctx.build.bounds; x -= (h.x - (b.minX + b.maxX) / 2) * 0.06; if (h.z > b.maxZ - 4) z -= 0.6; if (h.z < b.minZ + 4) z += 0.6;
    this.go(Math.atan2(x, z), 1);
  }
  strike(e, heavy = false) {
    const h = this.hero; if (this.t < this.tapAt) { this.wm = Math.min(this.wm, 0.3); return; }
    this.tapAt = this.t + 0.12 + this.rng.next() * 0.12 + (this.k.react > 0.4 ? 0 : 0.05);
    this.go(yawOf(e.x - h.x, e.z - h.z), 0.3);
    if (heavy) { h.command({ type: 'load' }); h.command({ type: 'release' }); } else h.command({ type: 'strike' });
  }
}
void clamp;
