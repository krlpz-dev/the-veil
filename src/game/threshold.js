import { reads } from './reach.js';
import { longAgo } from '../data/seldom.js';

// What he sees of a country before he is in it: a painting, in the dark between two places. Once in a life, never where he woke, and not again before many other lives.
const DOORS = { crypte: 'crypte' };                                              // the country, and what it is painted on (src/data/scenes.json)
const SLOW = 4;                                                                  // seconds a slow network has to bring it

export class Threshold {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.reset(); }
  reset() { this.been = new Set(); this.art = null; this.on = false; }
  may(art) { return this.run.tried || longAgo(this.ctx.net?.busy ? this.run.world : this.ctx.meta, 'door.' + art); }
  // Several of them see it together, or none of them: what counts is what the first of them has seen, which all their phones know (run.world). They all come through that door at the same time, and nobody is in the place yet. on: he looks at it, and nothing reaches him.
  // It is fetched one place ahead: nobody waits in front of a black picture.
  enter(build) {
    this.on = false;
    const { been, run, ctx: { ui, kit } } = this, art = this.ctx.node?.deep ? null : DOORS[build.biome]; if (this.ctx.node?.deep) { this.art = null; return; } this.art = art && been.size && !been.has(build.biome) && this.may(art) ? art : null; been.add(build.biome);
    for (const x of build.exits || []) { const to = kit.nextNode?.(run.plan, x)?.biome; if (DOORS[to] && !been.has(to) && this.may(DOORS[to])) ui.brings?.(DOORS[to]); }
  }
  // Behind it he is there already, and nobody has seen him yet. The other paintings (views.js) wait for another time.
  *opens() {
    const { run, art } = this, { hero, ui, kit } = this.ctx; if (!art) return; this.art = null;
    let here = false, t = 0; Promise.resolve(ui.brings?.(art)).then(() => { here = true; }, () => {}); yield (dt) => here || (t += dt) > SLOW; if (!here) return;      // still on its way: another time
    run.keeps('door.' + art); if (!run.tried) run.g.remember(kit.meta.rests);
    this.on = true; try { yield* reads(run, ui.vision({ art, pace: 'door' }), () => hero.alive && hero.phase === 'free'); } finally { this.on = false; } run.views.since = 0; run.views.here = true;
  }
}
