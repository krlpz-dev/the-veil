// Crows on the ground, in a ring, turned towards a point where there is nothing (scene `corbeaux`, src/world/scenes.foret.js; how they stand and step aside: gfx/fx/crows.js).
// They leave a country as something begins to look at it (omens.js). There, they stay: it does not see that point. Nothing says so. Whoever stands in the middle is not looked at for a while, and nobody is sent after him as long as he stays, and as long as they do.
//   marks.ring  { x, z, r, n, a }   its middle, how wide, how many of them, where the first one is
const IN = 0.35, MOST = 0.9, TAKES = 14, ENOUGH = 5;                            // metres inside the ring; how much of the regard goes away there (of a level, once), in how many seconds; how many of them it takes
const REST = 0;                                                                // on the ground (gfx/fx/crows.js)

export class CrowRing {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.holds = false; }
  // holds: he is in the middle of it.
  enter(build) { this.at = build.marks?.ring || null; this.left = MOST; this.holds = false; }
  update(dt) {
    const { at, run } = this; if (!at) return; const { hero: h, stage } = this.ctx, birds = stage?.fx?.crows?.list; let n = birds ? 0 : at.n; if (birds) for (const c of birds) if (c.ring && c.state === REST && !c.wait) n++;
    this.holds = h.alive && n >= ENOUGH && Math.hypot(h.x - at.x, h.z - at.z) < at.r - IN; if (!this.holds || !(this.left > 0) || !(dt > 0)) return;
    const v = Math.min(this.left, (MOST / TAKES) * dt); this.left -= v; run.regard.value = Math.max(0, run.regard.value - v);
  }
}
