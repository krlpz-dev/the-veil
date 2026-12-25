import { clamp, yawOf } from '../../core/mathx.js';
import { DROPS, GLEANS, TAKES, gleans } from '../../anim/glean.js';
import { Gueux } from './gueux.js';

// The women of the low tide. They go side by side, a few steps at a time, and then they bend down, one after the other, all along the line: the pincers, the sand, a tooth, the bag.
// They hear next to nothing, and they look at what lies in front of their feet. Whoever goes behind their backs goes by.
// When one of them has seen you the others straighten up in their turn, and they come the way they work, side by side. The pincers do not do much harm. They hold you there, and that is for the others: a step aside opens them, and so does a blow that shakes her.
const WALKS = 2.35, PACE = 0.74, CATCH = 0.35;                                                 // seconds from one stop to the next, and how fast; seconds after which it is too late to begin to bend
const LOW = [0.45, 2.1], EYES = [0.3, 0.6];                                                   // when her face is close to the sand; how far she sees then, and the rest of the time, 1 being somebody who looks round
const HOLDS = 1.7, SPENT = [0.5, 1], TUG = 1.5;                                               // seconds she keeps him; seconds before she tries something else; how hard she pulls
const KIND = 0.12;                                                                            // how much of her strength is left in a blow that lands on another of them: they have worked side by side for a long time
const BACK = 0.95, LATE = [0, 0.6], LOOKS = [0.3, 0.7];                                       // seconds to straighten her back; seconds before she does, no two of them at the same time; seconds she looks at you

export class Ramasseuse extends Gueux {
  constructor(e) { super(e); this.bends = false; this.told = 0; this.pulled = 0; this.late = 0; e.spares = KIND; const { asset } = e.body; if (asset?.clips?.skel) gleans(asset.clips, asset); }

  // --- all day long. spawn.gleans: { line, stops: [[x, z], ...], from, lag }: where she bends down, one place after the other and back again; the line is what they have in common.
  dormant(dt) {
    const e = this.e, g = e.spawn.gleans; if (!g || !this.habit || e.still) { super.dormant(dt); return; }
    if (e.suspect(dt)) { e.dull = 1; e.notice(); return; } e.nerves = 0; e.stop();
    if (e.suspicion > 0.45) { e.dull = 1; this.bends = false; e.watch(); return; }              // she has stopped, half-way. She has not turned round yet
    const { stops, line } = g, last = Math.max(1, stops.length - 1), at = (k) => { const m = (g.from + k) % (2 * last); return stops[Math.min(stops.length - 1, m <= last ? m : 2 * last - m)]; };
    if (!(line.since <= e.now)) line.since = e.now; const c = e.now - line.since - g.lag; if (c < 0) { e.lookAt = -1; return; } const k = Math.floor(c / (GLEANS + WALKS)), t = c - k * (GLEANS + WALKS), down = t < GLEANS, [x, z] = at(down ? k : k + 1), far = Math.hypot(x - e.x, z - e.z); e.dull = EYES[1];
    if (!down || (far > 0.4 && !this.bends)) { this.bends = false; if (far > 0.14) { this.goTo(x, z, PACE, dt); e.lookAt = -1; } return; }
    if (t < CATCH) this.bends = true; const [px, pz] = at(k + 2 * last - 1); if (px !== x || pz !== z) e.turnTo(yawOf(x - px, z - pz), 0.6); if (this.bends) this.gleans(); else e.lookAt = -1;
  }
  gleans() {
    const e = this.e, s = e.body.anim.still, t = s?.name === 'gleans' ? s.t : 0; if (!t && this.told) { this.told = 0; this.bends = false; return; } e.pose('gleans');              // somebody has pushed her: she will bend down again at the next one
    e.dull = t > LOW[0] && t < LOW[1] ? EYES[0] : EYES[1];
    if (this.told < TAKES && t >= TAKES) e.director.toil(e, 'gleans', 0); if (this.told < DROPS && t >= DROPS) e.director.toil(e, 'gleans', 1); this.told = t;
  }
  noticed() { this.e.dull = 1; this.late = this.rng.range(...LATE); super.noticed(); }
  // Her back first, then her head, then her feet.
  turn() {
    const e = this.e, t = this.t - this.late; if (!this.habit) { super.turn(); return; } e.stop(); e.nerves = 0;
    if (t < 0) { if (this.told && e.d > 1.8) e.pose('gleans'); else this.late = this.t; return; }
    if (t > 0.3) e.watch(); if (t > 0.5) e.faceHero(0.8);
    if (t > BACK && Math.abs(e.off) < 0.5) this.go('stare', this.rng.range(...LOOKS)); else if (t > 0.7 && e.d < 1.8) this.go('hunt');
  }

  // --- coming. rank: where she stands in the line, -1 at one end of it, 1 at the other
  get rank() { return this.e.spawn.gleans?.rank ?? this.side * 0.6; }
  on_hunt() { this.hold(); }
  hunt(dt) {
    const e = this.e; if (!this.habit) { super.hunt(dt); return; }
    e.watch(); if (e.los && e.d < this.habit.pinch[1] - 0.1 && this.t > 0.1) { this.decide(); return; }
    this.chase(e.d > 4 ? e.fast : e.def.walk * 1.2, this.rank * clamp((e.d - 1.7) * 0.18, 0, 0.55), dt);
  }
  decide() {
    const e = this.e; if (!this.habit) { super.decide(); return; } if (!e.los || e.d > this.habit.pinch[1] + 0.1) { this.go('hunt'); return; }
    if (this.strike(e.director.grip || this.rng.chance(0.3) ? 'hack' : 'pinch')) return; this.go('wait', this.rng.range(...SPENT));      // somebody has him already
  }
  after(name, landed) { if (name === 'pinch' && landed && this.reaches()) this.go('holds'); else super.after(name, landed); }

  // --- she has him
  reaches() { const h = this.ctx.hero, e = this.e; return h.alive && h.phase !== 'down' && !e.director.grip && Math.hypot(h.x - e.x, h.z - e.z) < 1.7; }
  on_holds() { this.pulled = 0; this.e.director.snare(this.e, HOLDS, true); }
  holds() {
    const e = this.e, h = this.ctx.hero, n = Math.floor(this.t / 0.55); e.stop(); e.watch(); e.pose('tugs'); e.faceHero(0.5); if (e.director.grip?.e !== e) { this.go('wait', this.rng.range(...SPENT)); return; }
    if (n > this.pulled) { this.pulled = n; const l = e.d || 1; h.kx -= (e.dx / l) * TUG; h.kz -= (e.dz / l) * TUG; this.ctx.stage?.cam?.kick?.(-e.dx / l, -e.dz / l, 0.05); }
  }
  shrugs(r) { return this.state !== 'holds' && super.shrugs(r); }                               // they do not feel much, but her hand opens at the first blow
  go(state, until) { const g = this.e.director?.grip; if (this.state === 'holds' && state !== 'holds' && g?.e === this.e) this.e.director.grip = null; return super.go(state, until); }
  hurt(r, by) { if (this.state === 'holds') { if (this.e.hold > 0) this.go('wait', 0.3); return; } super.hurt(r, by); }
}
