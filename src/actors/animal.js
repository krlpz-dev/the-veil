import { Enemy } from './enemy.js';
import { wrapPi } from '../core/mathx.js';

// Something on four legs that can strike and be struck (its body: beast.js). It has the senses, the weight and the wounds of all the others. It has no hands, it is whole for as long as it lives,
// and what it is after is not always him.
//   quarry   one of the flayed it has chosen; nobody: it is him it looks at          far   metres to him, whatever it is after
//   quits()  nobody has killed it and it is not there any more
const TURNS = [0, 0.4, 0.8, 1.25, 1.75, 2.4, 3.1], OWN = {};
const LIGHT = 1, DOWN = 1.15, THROWS = 8;                                        // so heavy at most that it can be brought down in the air; seconds it lies there, open; metres a second at most for a man it has run into

export class Animal extends Enemy {
  get prey() { return this.quarry || super.prey; }
  sense(dt) { super.sense(dt); const h = this.ctx.hero; this.far = this.quarry ? Math.hypot(h.x - this.x, h.z - this.z) : this.d; }

  // ---- its way
  // It sees what stands in front of it before it is against it: the heading nearest to that one where the next `m` metres are free, or null. Not asked at every step.
  heads(yaw, m = 1.1) {
    if (this.now - (this.headAt ?? -9) < 0.12 && Math.abs(wrapPi(yaw - this.headFor)) < 0.35) return this.head === null ? null : wrapPi(yaw + this.head);
    this.headAt = this.now; this.headFor = yaw; const { kit, ctx: { world } } = this, was = this.head || 0; this.head = null; if (!kit.moveCircle) { this.head = 0; return yaw; }
    for (const o of TURNS) for (const s of o ? (was < 0 ? [-1, 1] : [1, -1]) : [1]) { const a = yaw + o * s, x = Math.sin(a) * m, z = Math.cos(a) * m, p = kit.moveCircle(this.x, this.z, this.radius + 0.06, x, z, world, OWN); if (Math.hypot(p.x - this.x - x, p.z - this.z - z) < 0.12) { this.head = o * s; return wrapPi(a); } }
    return null;
  }

  // ---- wounds
  // Nothing comes off before the last blow, so nothing it does depends on what it has left.
  holds() { return true; }
  maim() {}
  disarms() { return !this.hasHead; }
  // Skull and shoulders keep a part of what comes from the front (hide: how far round, how much), until it is stunned.
  cloth(seg, back = 0) { const k = this.def.hide; return k && !(this.opened > 0) && seg <= 6 && seg !== 0 && back < k[0] ? k[1] : 0; }
  // Its leap is over as soon as something has met it.
  onHit(r, contact, by) {
    const b = this.blow, air = b && b.leap && !b.move.through && b.stage === 'hit' && this.mass <= LIGHT; super.onHit(r, contact, by); if (air && this.alive && r.dmg > 0) this.downs(by, contact.vel, contact.speed);
  }
  thrown(by, move, spin) { if (this.mass > LIGHT || !this.blow?.leap || !this.body.flatten) { super.thrown(by, move, spin); return; } this.claim(); this.downs(by); }
  // Brought down on its side. It lies there, open, for as long as it takes to find its feet.
  downs(by, vel = null, speed = 1) {
    if (this.felled) return; this.brain.downed?.(); const x = this.x - by.x, z = this.z - by.z, l = Math.hypot(x, z) || 1, s = speed || 1, side = this.rng.sign(); this.cancel(); this.fright = this.twist = this.steady = 0; this.poiseLeft = this.poise; this.felled = true; this.hold = this.opened = DOWN; this.setPhase('down');
    this.body.flatten({ x: vel ? vel.x / s : (x / l) * 0.5 - (z / l) * 0.8 * side, y: 0.15, z: vel ? vel.z / s : (z / l) * 0.5 + (x / l) * 0.8 * side }, 1.5, { x: this.x, y: 0.75, z: this.z });
  }
  get rises() { return { clip: 'rise', from: 0, dur: 0.7 }; }
  // It has run into something that did not move, and does not know where it is.
  reels(t) { this.cancel(); this.fright = this.twist = this.steady = 0; this.poiseLeft = this.poise; this.hold = this.opened = t; this.setPhase('stagger'); this.body.anim.play('hurt', { dur: 0.45, blend: 0.04 }); this.body.anim.pose('stunned'); }

  // ---- what it runs into
  touch(b, contacts) {
    super.touch(b, contacts); if (!contacts) return; const { move } = b;
    for (const c of contacts) { const t = c.target; if (t.team !== 'dead' || t === this) continue; if (move.push && !b.threw?.has(t)) { (b.threw ||= new Set()).add(t); t.shove?.(t.x - this.x, t.z - this.z, Math.min(move.push * 0.6, THROWS)); if (t.alive) t.fell?.(c); } if (this.blow === b && move.through && b.strike) { b.strike.stopped = false; b.strike.energy = 1; } this.brain.catches?.(t); }
  }

  // ---- it is gone
  quits(told = false) {
    if (!this.alive || this.gone) return; if (!told) this.ctx.net?.quits?.(this); if (this.blow || this.act) this.cancel(); this.alive = false; this.gone = this.buried = true; this.phase = 'down'; this.eyes = this.eyesTo = 0; this.director.release(this);
  }
}
