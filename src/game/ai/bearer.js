import { clamp, wrapPi } from '../../core/mathx.js';
import { Gueux } from './gueux.js';

// Half a shield, and nothing in the other hand. He does not run and he does not strike: he comes on, and he shoves.
// Where he shoves is not left to chance: where there is no ground any more, or into the arms of the others. So he comes from the other side, and one has the time to see it.
// He turns slowly behind his iron. The way past him is on the side, or under it, or through it: it does not last.
const PACE = 1.2, TURNS = 0.15, SPIN = 0.2;          // metres per second, and shares of the speed at which this body can turn: while he comes, while he shoves
const NEAR = 1.75, WIDE = 1.1, EVERY = 0.4, LINED = 0.5, WAITS = 1.1;             // metres: from where he shoves; radians: how far from the straight line he walks to come from where he wants; seconds between two looks round; radians: when it is good enough; seconds he goes on trying for something better
const ROOM = [0.5, 0.9, 1.4, 2, 2.7], ARMS = 4, SHOVED = { pushed: true };                // metres behind you: where he looks for the edge, and how far another one still counts

export class Bearer extends Gueux {
  constructor(e) {
    super(e); this.home = this.iron ? 'bear' : 'hunt'; this.to = null; this.eye = this.near = 0; this.turned = e.rng.range(1, 4);
    const { audio } = this.ctx; audio?.keep?.('plate', 0.3, 4); audio?.keep?.('knock', 0.2, 2); audio?.keep?.('split', 0.35, 1);
  }
  get iron() { return !!this.e.body.has?.('shield'); }
  hold(how) { super.hold(how || (this.iron ? 'board' : 'hand')); }

  // Before he has seen anybody: a few steps, a halt, a few steps back. He has been told to stand there.
  toil(dt = 1 / 60) {
    const e = this.e; if (!this.iron) { super.toil(); return; } e.nerves = 0; this.turned -= dt; if (this.post === undefined) this.post = { x: e.x, z: e.z, yaw: e.yaw };
    if (this.turned > 0) return; const { post } = this, k = this.returns ? -1 : 1, s = Math.sin(post.yaw + Math.PI / 2), c = Math.cos(post.yaw + Math.PI / 2);
    if (this.goTo(post.x + s * k * 0.9, post.z + c * k * 0.9, e.def.walk, dt) < 0.12 || this.turned < -5) { this.returns = !this.returns; this.turned = this.rng.range(1.5, 4); e.stop(); }
  }

  on_bear() { this.hold(); this.eye = 0; this.ask = 0; this.near = 0; }
  bear(dt) {
    const e = this.e; if (!this.iron) { this.home = 'hunt'; this.go('hunt'); return; }
    e.watch(); if ((this.eye -= dt) <= 0) { this.eye = EVERY; this.to = this.worst(); }
    const off = this.to === null || !e.los ? 0 : wrapPi(this.to - e.yawTo), lined = Math.abs(off) < LINED; this.near = e.d < NEAR + 0.25 ? this.near + dt : 0;
    if (e.d < NEAR && !lined && this.near < WAITS) this.circle(1.45, 1.25, off > 0 ? -1 : 1, dt); else if (e.d > 0.85) this.chase(PACE, -clamp(off * 1.5, -WIDE, WIDE) * clamp((e.d - 1) / 1.5), dt); else e.stop();
    if (e.los || e.d < 3) e.faceHero(e.d > 4 ? 1 : TURNS); if (e.d < NEAR && e.los && Math.abs(e.off) < 0.5 && (lined || this.near > WAITS)) this.may('bash', dt, { lead: 0.15, spin: SPIN, creep: PACE });
  }
  // The direction, seen from you, in which one would least like to be shoved. null: they are all the same.
  worst() {
    const e = this.e, { hero: h, world, enemies } = this.ctx, over = (s, c, d) => e.kit.moveCircle(h.x, h.z, h.radius || 0.3, s * d, c * d, world, SHOVED).over; let best = null, top = 0;                 // a parapet is enough to hold him back
    for (let k = 0; k < 16; k++) {
      const a = (k * Math.PI) / 8, s = Math.sin(a), c = Math.cos(a), far = over(s, c, ROOM.at(-1)) ? ROOM.find((d) => over(s, c, d)) : 0; let v = far ? 3.6 - far * 0.8 : 0;
      if (!v) for (const o of enemies) { const x = o.x - h.x, z = o.z - h.z, d = Math.hypot(x, z); if (o !== e && o.alive && !o.still && d < ARMS && (x * s + z * c) / (d || 1) > 0.9) v = Math.max(v, 1.7 - d * 0.2); }
      v -= Math.abs(wrapPi(a - e.yawTo)) * 0.24; if (v > top) { top = v; best = a; }                                     // the way round is long, with that on one's arm
    }
    return best;
  }
  // What would make the others start does nothing to him: they come at you, he goes on.
  comes(dt) { return this.iron ? false : super.comes(dt); }
  decide() { if (this.iron) this.go('bear'); else super.decide(); }
  wait(dt) { if (this.iron) this.go('bear'); else super.wait(dt); }
  resume() { if (this.iron) this.go('bear'); else super.resume(); }
  after(name, landed) { if (this.iron) this.go('bear'); else super.after(name, landed); }
  hurt(r, by) { if (this.iron) { this.nerve = Math.min(1, this.nerve + 0.35); return; } super.hurt(r, by); }
  shrugs(r) { return this.iron ? this.rng.chance(0.4) : super.shrugs(r); }
  parried(by) { if (this.iron) this.ask = 0; else super.parried(by); }
  // It was all he had. What is left has its nails, and nothing holds it back any more.
  bared() { if (this.iron) return; this.home = 'hunt'; this.nerve = 1; this.met = true; this.hold(); }
}
