import { clamp, smooth } from '../core/mathx.js';
import { REMAINS } from '../data/texts.js';

// The iron behind the veiled noble, in every gate of his court (grille, src/world/cour.js). It is down as long as somebody guards it, and nobody goes out that way. When the last of them has fallen it goes up by itself, he has all of his light again, and the way goes on.
// It only looks at who is still standing: the same thing happens for whoever comes in when it is already over, and on every phone.
const WAITS = 2.4, RISES = 2.8, UP = 2.3, SAYS = 3.2;                                // seconds after the last of them; seconds until it is up; metres it goes; seconds the sentence stays
const LOOKS = 1.6, NEAR = 2.6;                                                   // seconds one is shown it; metres from it: whoever has gone round the one who kneels there, and tries it, hears him get up

export class Portcullis {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = []; this.list = []; }
  dispose() { this.clear(); }
  clear() { for (const s of this.list) s.remove?.(); this.list = []; this.at = []; this.iron = []; this.teeth = []; this.t = -1; this.shut = false; }
  enter(build) {
    this.clear(); const at = build.marks?.portcullis; if (!at) return; const { stage } = this.ctx, iron = (g, q, y, alpha) => stage.sprite?.('portcullis', q.x, q.z, { y, s: q.s, wall: g.yaw, flip: !!q.flip, alpha }) || null;
    this.at = at; this.shut = true; this.iron = at.map((g) => iron(g, g, 0, 1)).filter(Boolean); this.teeth = at.flatMap((g) => g.teeth.map((q) => iron(g, q, q.y, 0))).filter(Boolean); this.list = [...this.iron, ...this.teeth];
  }
  get guarded() { return this.ctx.enemies.some((e) => e.alive && this.run.guards(e)); }
  update(dt) {
    const { at, run } = this; if (!(dt > 0) || !this.shut) return; const { hero, relics, audio, stage, ui, world } = this.ctx;
    if (this.t < 0) { if (this.guarded) { if (hero.alive && at.some((g) => Math.hypot(hero.x - g.x, hero.z - g.z) < NEAR)) for (const e of this.ctx.enemies) if (e.alive && !e.aware && !e.strings && run.guards(e)) e.notice(); return; } this.t = 0; audio.hush?.(1.6, 2.5); this.ctx.feel?.slow?.(0.2, 1.3); }
    const was = this.t, k = smooth(clamp(((this.t += dt) - WAITS) / RISES)); if (was < WAITS && this.t >= WAITS) {
      ui.whisper(REMAINS.noble[0], { dur: SAYS }); audio.stuff?.('knock', { dur: 0.6, gain: 0.8, rate: 0.35 }); audio.stuff?.('rope', { dur: RISES, gain: 0.5, rate: 0.5 }); stage.cam?.shake?.(0.05, 0.6);
      if (hero.alive) { hero.light = relics.maxLight; audio.play('light_in', { gain: 0.8 }); if (run.playing) { const g = at.reduce((a, q) => (Math.hypot(q.x - hero.x, q.z - hero.z) < Math.hypot(a.x - hero.x, a.z - hero.z) ? q : a)); run.look(g.x, g.z + 1, 0.5); } }
    }
    if (was < WAITS + LOOKS && this.t >= WAITS + LOOKS && run.playing) run.look(null);
    for (const q of this.iron) { q.y = UP * k; q.alpha = 1 - clamp((k - 0.55) / 0.4); } for (const q of this.teeth) q.alpha = clamp((k - 0.55) / 0.4);
    if (k < 1) return; this.shut = false; for (const g of at) { const s = world?.solids?.[g.solid]; if (s) s.off = true; } audio.stuff?.('knock', { dur: 0.3, gain: 0.6, rate: 0.5 });
  }
}
