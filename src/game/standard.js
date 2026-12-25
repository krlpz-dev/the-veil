import { nearestFloor } from '../world/collide.js';

// A banner of the army that was beaten, and the one who carries it (game/ai/etendard.js). As long as it stands, those of them who fall near it get up again. When he falls it falls with him, and it is over.
// Whoever has no head, or no legs to stand on, does not get up. Whoever leads decides (net.leads) and says so: the others only take the body away, the one who gets up comes to them as anybody who arrives does.
const NEAR = 9, AFTER = 4.2, TWICE = 2, LEFT = 0.6;                              // metres; seconds on the ground; how many times the same one; what he has left of himself
const HAND = [0.3, 0.12], FALLS = 0.9;                                           // where the foot of it is, from him: to his left, in front; seconds
const BANNER = 'banner_tall';

export class Standard {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.poles = new Map(); this.down = new Map(); }
  reset() { this.clear(); }
  clear() { for (const p of this.poles.values()) p.o?.remove?.(); this.poles.clear(); this.down.clear(); }
  enter() { this.clear(); }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }

  update(dt) {
    if (!(dt > 0)) return; const { enemies } = this.ctx, up = [];
    for (const e of enemies) if (e.def.banner) { let p = this.poles.get(e); if (!p) this.poles.set(e, (p = { t: 0, o: this.ctx.stage.sprite?.(BANNER, e.x, e.z, { s: 0.92 }) || null })); if (e.alive && !e.asleep) { up.push(e); this.follows(p, e, dt); } else this.falls(p, e, dt); }
    for (const [e, p] of this.poles) if (!enemies.includes(e)) { p.o?.remove?.(); this.poles.delete(e); }
    if (this.leads && this.run.state === 'place') this.calls(up, dt);
  }
  follows(p, e) { if (!p.o) return; const s = Math.sin(e.yaw), c = Math.cos(e.yaw); p.o.x = e.x + c * HAND[0] + s * HAND[1]; p.o.z = e.z - s * HAND[0] + c * HAND[1]; p.o.turn = 0.03 * Math.sin(e.now * 1.3) + 0.05 * Math.min(1, Math.hypot(e.vx, e.vz)); p.o.flip = s < 0; }
  falls(p, e, dt) { if (!p.o || p.t >= 1) return; if (!p.t) this.ctx.audio.stuff?.('cloth', { dur: 0.7, gain: 0.35, rate: 0.7 }); p.t = Math.min(1, p.t + dt / FALLS); p.o.turn = (p.o.flip ? -1 : 1) * 1.5 * p.t * p.t; if (p.t >= 1) { p.o.alpha = 0.9; this.ctx.stage.fx?.dust?.({ x: p.o.x, y: 0.05, z: p.o.z }, 0.7, 6); this.down.clear(); } }

  // ---- they get up ---------------------------------------------------------------------------------------------------------
  calls(up, dt) {
    for (const e of [...this.ctx.enemies]) {
      if (e.alive || !e.spawn.ranks || e.def.banner || e.gone || e.husk || e.spawn.slain || e.split || !e.hasHead || e.legs < 2 || (e.spawn.again || 0) >= TWICE) continue;
      const by = up.find((o) => Math.hypot(o.x - e.x, o.z - e.z) < NEAR); if (!by) { this.down.delete(e); continue; } const t = (this.down.get(e) || 0) + dt; this.down.set(e, t); if (t > AFTER) this.raises(e);
    }
  }
  raises(e) {
    const { director, world, enemies, net } = this.ctx, at = this.run.marks?.lies?.(e) || e, q = nearestFloor(at.x, at.z, world, 0.4, {}), { nid, trigger, walks, goes, still, at: _, up, ...s } = e.spawn; void [trigger, walks, goes, still, _, up]; this.down.delete(e);
    if (net?.busy) net.say('standard', { n: e.nid }); this.takes(e); const o = director.add({ ...s, x: q.x, z: q.z, yaw: e.yaw, weapon: e.armed ? e.weapon : '', pose: 'lie', trigger: 'near', group: 'raised', hp: e.maxHp * LEFT, again: (s.again || 0) + 1 }); director.cleared = false; void enemies; void nid;
    this.ctx.stage.fx?.dust?.({ x: q.x, y: 0.05, z: q.z }, 0.6, 9); this.ctx.audio.stuff?.('cloth', { dur: 0.4, gain: 0.3, rate: 0.9 }); o.getUp();
  }
  takes(e) { const { director, enemies } = this.ctx, i = enemies.indexOf(e); if (i >= 0) director.loses(e, i); }
  told({ n }) { const e = this.ctx.net?.find?.(n); if (e && !e.alive) this.takes(e); }
}
