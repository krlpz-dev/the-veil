import { longAgo } from '../data/seldom.js';
import { shows } from './reach.js';

// The nave of the dead knight (game/ai/chevalier.js). Whoever comes in sees him first as he has been for a very long time, once, before anything has moved. Not again before many other lives.
const SEEN = 13;                                                                   // metres from him
export class Nave {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.waits = false; }
  enter(build) { const { run, ctx } = this; this.waits = !!build.marks?.knight && (run.tried || longAgo(ctx.meta, 'nave')); if (this.waits) this.ctx.ui.brings?.('nave'); }
  get knight() { return this.ctx.enemies.find((e) => e.type === 'chevalier') || null; }
  update() {
    if (!this.waits) return; const { run, knight: k } = this, { hero, ui, director } = this.ctx; if (!k) return; if (!k.alive || k.aware) { this.waits = false; return; }
    if (!run.playing || ui.busy || run.co.busy || !hero.alive || hero.phase !== 'free' || director.engaged > 0 || Math.hypot(k.x - hero.x, k.z - hero.z) > SEEN) return; this.waits = false; run.keeps('nave'); run.script(this.shows(k));
  }
  *shows(k) { const { run } = this, { hero, ui } = this.ctx; run.hold(); run.lines.known.add('chevalier'); yield* shows(run, 'vision', { art: 'nave', boss: 'chevalier' }, () => hero.alive && hero.phase === 'free' && !k.aware, ['nave']); run.release(); }
}
