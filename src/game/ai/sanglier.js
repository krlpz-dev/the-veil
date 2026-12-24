import { Brain } from './brain.js';

// A boar. He turns the earth over and hears nobody. Then he lifts his head, scrapes the ground and runs straight at whatever stands in front of him, for as far as his weight carries him.
// He does not look at what he hits. He can be had into somebody's back, against a tree, or over an edge.
//   dormant   he eats, and what comes too near is in his way         turn    he has heard something
//   squares   he faces it, and scrapes                               wheels  he has gone past, and has to come round: his side is open
const { abs, cos, hypot, sin } = Math;
const NEAR = 1.55, REACH = 9.5, GETS = 3.4, STUNNED = 2.3;                        // metres: under that he uses his tusks; as far as he runs; what is so near while he eats is in his way; seconds he stands there after a tree

export class Sanglier extends Brain {
  constructor(e) {
    super(e); this.look = 0.8; this.mood = 0; this.digs = 1; this.mad = false; this.scraped = 0; this.bend = 0; this.ran = 0;
    const { audio } = this.ctx; audio?.keep?.('grunt', 0.6, 2); audio?.keep?.('squeal', 0.7, 2); audio?.keep?.('snort', 0.3, 2);
  }
  get home() { return 'squares'; }
  says(what, dur, gain, rate = 1) { this.ctx.audio?.stuff?.(what, { dur, gain, rate: rate * (0.95 + 0.1 * this.rng.next()), ...this.e.director.from(this.e) }); }
  // Earth, from under one of his feet or from his snout. up: how high.
  earth(ahead, side, n, up) { const { e, ctx: { stage } } = this, s = sin(e.yaw), c = cos(e.yaw), at = { x: e.x + s * ahead + c * side, y: 0.06, z: e.z + c * ahead - s * side }; stage?.fx?.chips?.(at, { x: -s * up * 1.3, y: up, z: -c * up * 1.3 }, n, 'earth'); if (n > 4) stage?.fx?.dust?.(at, 0.45, 4); }

  // ---- nobody yet
  dormant(dt) {
    const e = this.e; e.rest(); if ((this.look -= dt) <= 0) { this.look = 0.5; const q = this.bothers(); if (q) { e.quarry = q; this.go('squares', 0.5); return; } }
    if ((this.mood -= dt) <= 0) { this.walks = !this.walks; this.mood = this.walks ? this.rng.range(0.8, 1.7) : this.rng.range(2.2, 5); this.drift = e.yaw + this.rng.range(-0.9, 0.9); }
    if (e.suspicion > 0.3) { e.stop(); e.pose('stand'); e.watch(); } else if (this.walks) { e.pose('roots'); e.run(this.round(this.drift, dt), e.def.walk * 0.7); } else { e.stop(); e.pose('roots'); if ((this.digs -= dt) <= 0) { this.digs = this.rng.range(0.7, 2); if (e.far < 14) { this.earth(0.75, this.rng.range(-0.1, 0.1), 3, 1.1); this.ctx.audio?.stuff?.('earth', { dur: 0.4, gain: 0.14, rate: 1.2, ...e.director.from(e) }); } } }
    if (e.suspect(dt)) e.notice();
  }
  bothers() { const e = this.e; for (const o of this.ctx.enemies) if (o !== e && o.alive && !o.still && !o.asleep && !o.lying && !o.def.beast && !o.def.big && hypot(o.x - e.x, o.z - e.z) < GETS) return o; return null; }
  noticed() { this.e.quarry = null; this.go('turn'); }
  turn() { const e = this.e; e.stop(); e.watch(); e.pose(this.t < 0.3 ? 'stand' : 'lowers'); if (this.t > 0.3) e.faceHero(0.8); if (this.t > 0.7 && (abs(e.off) < 0.4 || this.t > 2)) this.go('squares', this.rng.range(0.9, 1.4)); }

  // ---- in front of him
  on_squares() { this.scraped = 0; this.until ||= this.mad ? this.rng.range(0.3, 0.7) : this.rng.range(0.6, 1.2); }
  squares(dt) {
    const e = this.e, q = e.quarry; if (q && !q.alive) { this.drops(); return; } e.watch(); e.pose('lowers');
    if (e.d < NEAR && abs(e.off) < 0.6) { e.stop(); if (this.gores(q, dt)) return; }
    const far = e.d > REACH || !e.los; if (far) { if (q) { this.drops(); return; } this.chase(e.def.run, 0, dt); this.t = Math.min(this.t, 0.2); return; }
    e.stop(); e.faceHero(e.d < 2.6 ? 1.25 : 1); if (abs(e.off) > 0.5) { this.t = Math.min(this.t, this.until * 0.6); return; }
    // once with each forefoot, and then he comes
    if (this.scraped < 2 && this.t > 0.12 + this.scraped * 0.5) { const s = this.scraped++ ? -1 : 1; if (s > 0) e.body.anim.play('scrapes', { dur: 1, blend: 0.1 }); this.earth(0.3, s * 0.13, 6, 1.7); if (s > 0) this.says('snort', 0.3, 0.7); }
    if (this.t > this.until && abs(e.off) < 0.22) { const o = { lead: 0.75, spin: 1.1 }; if (q) e.attack('charge', { ...o, free: true }); else this.may('charge', dt, o); }
  }
  gores(q, dt) { return q ? this.e.attack('gore', { free: true }) : this.may('gore', dt); }
  drops() { this.e.quarry = null; this.go(this.e.aware ? 'squares' : 'dormant'); }

  // ---- past him
  after(name) { const e = this.e; if (e.quarry) { this.drops(); return; } if (name === 'charge') this.go('wheels', this.mad ? this.rng.range(0.8, 1.2) : this.rng.range(1.1, 1.8)); else this.go('squares', 0.5); }
  on_wheels() { this.bend = Math.sign(this.e.off) || this.side; }
  // He cannot turn on the spot at that speed: he goes round in a curve, and one sees his flank.
  wheels(dt) {
    const e = this.e; e.rest(); if (this.t < 0.5) { e.pose('stand'); e.run(this.round(e.yaw + this.bend * 0.9, dt), 2 * (1 - this.t)); return; } e.stop(); e.watch(); e.pose('stand'); if (this.t > 0.75) e.faceHero(0.75);
    if (this.t > this.until && abs(e.off) < 0.7) this.go('squares');
  }
  hurt(r) { this.mad = true; if (r.dmg > 0.1) this.says('squeal', 0.7, 0.6, 1.1); }
  // Something that does not move has stopped him.
  crash(v) { const e = this.e; if (v < 3.4 || e.blow?.name !== 'charge') return; const at = { x: e.x + sin(e.yaw) * 0.7, z: e.z + cos(e.yaw) * 0.7 }; e.director.impact(e, 0.9, 0.7); this.ctx.audio?.stuff?.('knock', { dur: 0.25, gain: 0.9, rate: 0.6, ...e.director.from(at) }); this.says('squeal', 0.7, 0.5, 0.9); e.reels(STUNNED); this.mad = true; }
}
