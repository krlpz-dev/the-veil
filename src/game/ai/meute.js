import { wrapPi } from '../../core/mathx.js';
import { Loup } from './loup.js';

// One of a pack that has something much larger than itself in the middle of it (game/pack.js). They go round it, out of reach of its arms, and one after the other they throw themselves at it.
// They do not mind anybody else, unless he strikes one of them. Then each of them is an ordinary wolf (loup.js), and it comes twice.
//   rings  round it        darts  its turn        eats  it is down        and then it leaves
const { atan2, cos, hypot, min, sin } = Math;
const RING = 3.7, WARY = 4.9, FROM = 3.25, OWN = 3;                               // metres from it: where they walk, where they are while its arm is up, from where one of them leaps; how often each one comes at whoever has struck one of them
const EATS = [6, 10];                                                             // seconds

export class Meute extends Loup {
  constructor(e) { super(e); this.turn = this.rng.range(0, 0.6); this.pace = 1.2; this.leaps = 0; }
  get pack() { return this.ctx.run.pack; }
  dormant(dt) { const e = this.e; if (e.against) { this.go('rings'); return; } if (this.pack.angry) { e.notice(); return; } if (this.pack.meal) { this.go('eats'); return; } e.stop(); e.rest(); void dt; }
  noticed() { if (this.pack.angry) { this.hot = false; super.noticed(); return; } this.e.aware = false; this.go('dormant'); }
  // It is not there any more, or somebody has struck one of them.
  get idle() { return !this.e.against; }
  rings(dt) {
    const e = this.e, g = e.against; if (!g) { this.go('dormant'); return; } if (this.pack.turn === e) { this.go('darts'); return; } e.watch(); e.eyesTo = 0.7;
    if ((this.turn -= dt) <= 0) { this.pace = this.rng.pick([0, 1.25, 1.25, 2.7]); this.turn = this.rng.range(0.7, 1.8); if (this.rng.chance(0.25)) this.side = -this.side; if (this.rng.chance(0.2)) this.says('growl', 1.6, 0.3, 0.86); }
    const a = atan2(e.x - g.x, e.z - g.z), up = g.blow && g.blow.stage !== 'recover', r = up ? WARY : RING, far = e.d - r, v = far < -0.5 ? 3.4 : far > 1.2 ? 3.6 : this.pace;
    for (const o of this.pack.wolves) if (o !== e && o.alive) { const u = wrapPi(atan2(o.x - g.x, o.z - g.z) - a); if (Math.abs(u) < 0.6 && hypot(o.x - e.x, o.z - e.z) < 1.9) { this.side = u > 0 ? -1 : 1; if (this.pace === 0) this.pace = 1.25; } }       // they do not stand in each other's way
    if (v <= 0) { e.stop(); e.faceHero(0.7); e.pose('growl'); return; } e.pose(v > 2 ? 'stand' : 'prowl'); const b = a + this.side * (Math.abs(far) > 1.2 ? 0.2 : 0.45), x = g.x + sin(b) * r - e.x, z = g.z + cos(b) * r - e.z; if (!this.sets(atan2(x, z), v)) this.side = -this.side;
  }
  on_darts() { this.says('growl', 0.9, 0.4, 1.1); }
  darts() {
    const e = this.e, g = e.against; if (!g) { this.go('dormant'); return; } e.watch(); e.eyesTo = 1; e.pose('prowl'); if (this.t > 2.6) { this.pack.next(e); this.go('rings'); return; }
    if (e.d > FROM) this.sets(e.yawTo, min(5.4, 2 + this.t * 6)); else if (e.d < 1.7) this.sets(e.yawTo + Math.PI, 3.2); else { e.stop(); e.faceHero(1.3); if (Math.abs(e.off) < 0.35) e.attack('pounce', { free: true, lead: 0.5, k: 0.85, quiet: true }); }
  }
  after(name, landed) {
    if (!this.pack.angry) { this.pack.next(this.e); this.go(this.idle ? 'dormant' : 'rings'); return; }
    if (++this.leaps < OWN && !this.limps) { this.go('prowls'); return; } super.after(name, landed);
  }
  resume() { if (this.pack.angry) super.resume(); else { this.pack.next(this.e); this.go('dormant'); } }
  hurt(r) { if (this.pack.angry && !this.e.against) { super.hurt(r); return; } this.says('whine', 0.45, 0.6, 1.3); }
  downed() { if (this.pack.angry) super.downed(); else this.says('whine', 0.45, 0.6, 1.25); }

  // It is theirs. Whoever stands there can take what it had on it: they look at him, and they go on.
  on_eats() { this.left = this.rng.range(...EATS); this.bites = this.rng.range(1, 2); this.e.eyesTo = 0.35; }
  eats(dt) {
    const e = this.e, q = this.pack.meal, p = q?.body?.pos; if (!p || (this.left -= dt) <= 0) { this.full = true; this.go('leaves'); return; } const i = this.pack.wolves.indexOf(e) % 3, x = p[i ? 9 : 0], z = p[i ? 11 : 2], d = hypot(x - e.x, z - e.z), yaw = atan2(x - e.x, z - e.z); e.rest();
    if (d > 1.15) { e.pose('sniff'); if (!this.sets(yaw, d > 2 ? 2.4 : 1)) e.stop(); return; } e.stop(); e.turnTo(yaw, 0.6); e.pose('eats'); if ((this.bites -= dt) <= 0) { this.bites = this.rng.range(1.2, 2.6); this.tears(q); }
  }
}
