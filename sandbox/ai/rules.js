// The promises made to the player, checked at every step of a simulated fight.
import { bus } from '../../src/core/bus.js';
import { wrapPi } from '../../src/core/mathx.js';

export class Rules {
  constructor(sim) {
    this.s = sim; this.bad = {}; this.first = {}; this.m = new Map(); this.landed = [];
    this.stats = { overlap: 0, steps: 0, jitter: 0, slide: 0, attackers: 0, minTell: 9, minWind: 9, minRest: 9 };
    this.off = [bus.on('phase', (e) => this.phase(e)), bus.on('hurt', (e) => this.landed.push({ t: sim.t, who: e.attacker }))];
  }
  fail(k, note) { this.bad[k] = (this.bad[k] || 0) + 1; this.first[k] ||= `${note} @${this.s.t.toFixed(2)}`; }
  of(e) { let m = this.m.get(e); if (!m) this.m.set(e, (m = { wind: -1, lock: -1, yaw: 0, over: 0, vx: 0, vz: 0, flips: 0, flipT: 0, rec: -1, lx: e.x, lz: e.z })); return m; }
  phase({ who: e, phase }) {
    if (e.team !== 'dead') return;
    const m = this.of(e), t = this.s.t, d = this.s.director;
    if (phase === 'wind') {
      m.wind = t; m.lock = -1; m.feint = e.blow?.feint > 0;
      if (!d.visible(e, 0.05) && !(e.doom > 0) && !e.quarry) this.fail('starts a blow out of the picture', `${e.type} ${(e.x - this.s.hero.x).toFixed(1)},${(e.z - this.s.hero.z).toFixed(1)}`);
      if (m.rec > 0) { const rest = t - m.rec; m.rec = -1; if (rest < this.stats.minRest) this.stats.minRest = rest; if (rest < (e.type === 'precedent' ? 0.18 : 0.25)) this.fail('strikes again without a rest', `${e.type} ${e.blow?.name} ${rest.toFixed(2)}`); }
    }
    if (phase === 'hit') {
      if (d.time - e.noticedAt < 0.7) this.fail('lands within 0.7 s of noticing', e.type + ' ' + (d.time - e.noticedAt).toFixed(2));
      if (m.lock < 0) this.fail('no flare before the blow', e.type + ' ' + e.blow?.name); else this.stats.minTell = Math.min(this.stats.minTell, t - m.lock);
      this.stats.minWind = Math.min(this.stats.minWind, t - m.wind);
      if (t - m.lock < 0.139) this.fail('flare too short', e.type + ' ' + e.blow?.name + ' ' + (t - m.lock).toFixed(3));
    }
    if (phase === 'recover') m.rec = t;
  }
  step(dt) {
    const s = this.s, L = s.ctx.enemies, h = s.hero; this.stats.steps++;
    let n = 0;
    for (const e of L) {
      if (!e.alive) continue;
      const m = this.of(e), b = e.blow;
      if (!Number.isFinite(e.x + e.z + e.yaw + e.vx + e.vz + e.hp)) { this.fail('NaN', e.type); return; }
      if (b && (b.stage === 'wind' || b.stage === 'hit')) n++;
      if (b && b.locked) { if (m.lock < 0) { m.lock = s.t; m.yaw = b.yaw; } else if (b.stage !== 'recover' && Math.abs(wrapPi(b.yaw - m.yaw)) > 1e-6) this.fail('turns after the flare', e.type); }
      if (s.director.frozen && Math.hypot(e.vx, e.vz) > 0.05 && s.t - this.eyeAt > 0.3) this.fail('moves under the Eye', e.type);
      // jumps
      if (!e.crawling && Math.hypot(e.x - m.lx, e.z - m.lz) > 14 * dt + 0.08) this.fail('jump', `${e.type} ${Math.hypot(e.x - m.lx, e.z - m.lz).toFixed(2)}`);
      // trembling: the velocity turns back on itself again and again
      const dot = e.vx * m.vx + e.vz * m.vz, v = Math.hypot(e.vx, e.vz);
      if (dot < 0 && v > 0.35 && Math.hypot(m.vx, m.vz) > 0.35) { m.flips++; } m.flipT += dt;
      if (m.flipT > 0.5) { if (m.flips > 6) this.stats.jitter++; m.flips = 0; m.flipT = 0; }
      m.vx = e.vx; m.vz = e.vz; m.lx = e.x; m.lz = e.z;
    }
    if (n > this.stats.attackers) this.stats.attackers = n;
    if (n > 2) this.fail('more than two attackers', String(n));
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) {
      const a = L[i], b = L[j]; if (!a.alive || !b.alive || a.lying || b.lying) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z), min = (a.radius + b.radius) * 0.72;
      if (d < min) { this.stats.overlap += dt; }
    }
    void h;
  }
  dispose() { for (const f of this.off) f(); return this; }
}
