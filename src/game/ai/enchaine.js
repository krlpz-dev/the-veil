import { Flayed } from './flayed.js';

// Two of them, and one chain from the wrist of the one to the wrist of the other. Each of them goes where he wants, and neither of them gets there.
// By themselves they do what the others do, with their nails. What they do together is decided by the chain (game/irons.js): it calls the three states below.
//   spreads   each on his own side of him            taut    the chain comes up, and one sees where it is going to go            sweeps   both of them run, and it goes with them, as high as a knee
const RUNS = 2.1, HAULS = 0.6;                                                  // of the speed of his body: when they run together, and when he draws the other one, dead, behind him

export class Enchaine extends Flayed {
  constructor(e) { super(e); this.pair = null; const { audio } = this.ctx; audio?.keep?.('links', 0.4, 3); }
  get load() { return this.state === 'sweeps' ? RUNS : this.pair?.hauls(this.e) ? HAULS : 1; }
  get together() { return this.state === 'spreads' || this.state === 'taut' || this.state === 'sweeps'; }

  // They have been walking against one another since long before he came.
  toil(dt) { const e = this.e, p = this.pair?.strays(e, dt); e.nerves = 0.5; if (p) this.goTo(p.x, p.z, e.def.walk, dt); else e.pose('scratch'); }
  spreads(dt) { const e = this.e, p = this.pair?.spot(e); if (!p) { this.go('hunt'); return; } e.watch(); e.nerves = 1; if (this.goTo(p.x, p.z, e.fast, dt) < 0.2) e.stop(); e.faceHero(); }
  taut() { const e = this.e; if (!this.pair) { this.go('hunt'); return; } e.stop(); e.watch(); e.nerves = 3; e.turnTo(this.pair.yaw, 1.4); }
  sweeps() { const e = this.e; if (!this.pair) { this.go('hunt'); return; } e.watch(); e.run(this.pair.yaw, e.fast); }
  special() { const was = super.special(); if (was) this.pair?.breaks(); return was; }
}
