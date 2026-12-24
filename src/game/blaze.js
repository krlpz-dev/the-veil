import { lerp } from '../core/mathx.js';

// A house that has been burning since the day before has not finished coming down. Now and then one more beam gives way in it: the wood is heard first, then the fire jumps and what was red goes up with the wind.
const FIRST = [3, 9], EVERY = [10, 28], HEARD = 17, FALLS = 0.34, LASTS = 1.6;                    // seconds before the first one, and between two; metres; how long the wood cracks before it falls, and the whole of it

export class Blaze {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.down = null; this.left = 0; }
  // Only whole houses: they are the lights that burn in several places at once.
  enter(build) {
    this.down = null; this.list = []; (build.lights || []).forEach((l, i) => { if (l.also && l.kind === 'camp') this.list.push({ l, i }); });
    if (this.list.length) { this.left = lerp(...FIRST, Math.random()); this.ctx.audio?.keep?.('beam', LASTS, 2); }
  }
  get fire() { return this.ctx.stage?.lights?.fires?.find((f) => f.index === this.down?.i && f.row >= 0); }
  update(dt) {
    if (!this.list.length || !(dt > 0)) return; const { stage, hero, audio } = this.ctx, d = this.down;
    if (d) {
      const { l } = d, was = d.t; d.t += dt; const f = this.fire; if (f) f.swell = d.t < FALLS ? 1 : 1 + 0.9 * Math.exp(-(d.t - FALLS) * 2.1);
      if (was < FALLS && d.t >= FALLS) {
        for (const q of stage.fx.flames?.list ?? []) if (q.index === d.i) q.power = 1.9; const at = l.also[Math.floor(Math.random() * l.also.length)], p = { x: l.x + at[0], y: 0.6, z: l.z + at[2], size: 2.8, big: 3 }; stage.fx.embers(p, 40); stage.fx.dust({ x: p.x, y: 0.3, z: p.z }, 0.9, 7);
        this.run.omens.birds?.scare(l.x, l.z, 8); if (d.near < 7) stage.cam.shake(0.025, 0.2);
      }
      if (d.t > FALLS + 2.4) { if (f) f.swell = 1; this.down = null; } return;
    }
    if ((this.left -= dt) > 0) return; this.left = lerp(...EVERY, Math.random());
    const near = this.list.map((q) => ({ ...q, near: Math.hypot(q.l.x - hero.x, q.l.z - hero.z) })).sort((a, b) => a.near - b.near)[0]; if (near.near > HEARD) return;
    this.down = { ...near, t: 0 }; audio?.stuff?.('beam', { dur: LASTS, gain: 0.85 * (1 - near.near / (HEARD + 4)), rate: lerp(0.88, 1.1, Math.random()), x: near.l.x - hero.x, z: near.l.z - hero.z });
  }
}
