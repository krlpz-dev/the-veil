import { reads } from './reach.js';

// The ledge from where one sees the castle of the scholars. It snows, the white wolf sleeps at the edge, and beyond it there is mist.
// It opens for whoever carries the flame (boons.js) and from whom the void has never kept anything (mind.js): he goes to the edge, looks up, and the castle is there. For anybody else the mist stays shut.
// Nothing leads here yet: the way up to the castle does not exist. sure: a tester asks for it, 'flame' with the flame in his hands, anything else without it.
export const EDGE = 1; const PALE = 0.72;                                          // metres: how near the edge he has to be; how much colour the snow leaves
export const sees = ({ boons, ctx }) => boons.warm > 0 && ctx.mind.top === 1;

export class Ledge {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = null; this.at = null; this.waits = false; }
  reset() { this.leaves(); if (this.sure === 'flame') this.run.boons.warms(); }
  dispose() { this.leaves(); }
  leaves() { if (this.at) this.ctx.stage.post.desat = 0; this.at = null; this.waits = false; }
  // The place a tester wants to see.
  node(n) { const { trader, meet, sign, precedent, knight, foe, watcher, ...q } = n; return { ...q, id: n.id.replace('*', '') + '*', biome: 'falaises', kind: 'silence', scene: 'neige', lady: false, budget: 0 }; }

  enter(build) {
    this.leaves(); const at = build.marks?.ledge; if (!at) return; const { ctx } = this; this.at = at; ctx.stage.post.desat = PALE;
    this.waits = sees(this.run); if (this.waits) ctx.ui.brings?.('scholars');
  }
  update() {
    const { at, run } = this; if (!at || !this.waits) return; const { hero, ui, director } = this.ctx;
    if (!run.playing || ui.busy || run.co.busy || !hero.alive || hero.phase !== 'free' || director.engaged > 0 || Math.hypot(at.x - hero.x, at.z - hero.z) > EDGE || !sees(run)) return; this.waits = false; run.script(this.rises());
  }
  // He stops, and looks from the wolf up to the castle.
  *rises() { const { run, at } = this, { hero, ui } = this.ctx; run.hold(); hero.turnTo?.(Math.atan2(at.nx, at.nz)); run.look(at.x + at.nx * 2, at.z + at.nz * 2, 0.6, 1.08); yield 1.1; yield* reads(run, ui.vision({ art: 'scholars', pace: 'rise' }), () => hero.alive && hero.phase === 'free'); run.look(null); run.release(); }
}
