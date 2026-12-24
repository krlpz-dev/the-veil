import { reads } from './reach.js';

// The ledge from where one sees the castle of the scholars. It snows, the white wolf sleeps at the edge, and beyond it there is mist.
// It opens for whoever carries the flame (boons.js) and from whom the void has never kept anything (mind.js). As soon as he comes level with the wolf he goes to the edge by himself, looks up, and the castle is there: nobody can walk past it. For anybody else the mist stays shut.
// Nothing leads here yet: the way up to the castle does not exist. sure: a tester asks for it, 'flame' with the flame in his hands, anything else without it.
export const NEAR = 3.4, LEVEL = 2.2;                                             // metres: from there he goes to the edge; or as soon as he is that close to being beside it, wherever he walks
const PALE = 0.72, WALKS = 2.2, LATE = 5, SLOW = 6;                               // how much colour the snow leaves; metres a second; seconds he has to get there; seconds a slow network has to bring the painting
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
    this.waits = sees(this.run); this.here = false; if (this.waits) Promise.resolve(ctx.ui.brings?.('scholars')).then(() => { if (this.at === at) this.here = true; });
  }
  update() {
    const { at, run } = this; if (!at || !this.waits) return; run.eyeAt = 1e9; const { hero, ui, director } = this.ctx;
    if (!run.playing || ui.busy || run.co.busy || !hero.alive || hero.phase !== 'free' || director.engaged > 0 || !(hero.z < at.z + LEVEL || Math.hypot(at.x - hero.x, at.z - hero.z) < NEAR) || !sees(run)) return; this.waits = false; run.script(this.rises());
  }
  // He goes to the edge, stops, and looks from the wolf up to the castle.
  *rises() {
    const { run, at } = this, { hero, ui } = this.ctx, from = run.g.time, since = () => run.g.time - from, still = () => hero.alive && hero.phase === 'free'; run.hold(); run.look(at.x + at.nx * 1.2, at.z - 0.4, 0.6, 1.08);
    hero.auto = { x: at.x, z: at.z, speed: WALKS }; yield () => !still() || Math.hypot(at.x - hero.x, at.z - hero.z) < 0.3 || since() > LATE; hero.auto = null; if (!still()) { run.release(); this.waits = hero.alive; return; }
    hero.gaze = Math.atan2(at.nx, at.nz); yield 0.7; yield () => this.here || since() > LATE + SLOW; yield* reads(run, ui.vision({ art: 'scholars', pace: 'rise' }), still); hero.gaze = null; run.look(null); run.release();
  }
}
