import { BIOMES } from '../data/biomes.js';
import { clamp, lerp } from '../core/mathx.js';
import { gale, GUST } from '../gfx/light.js';

// On the cliffs the wind comes in gusts, down from the north. One sees each of them arrive in the grass; it pushes whoever it finds, him and them alike, and goes on over the edge. It never throws anybody off: it takes something out of a walk, and makes him give a step or two when he stands still.
// While it blows nobody hears anything: they do not hear him, he does not hear them (director.din).
const FIRST = [3, 7], EVERY = [8, 16], PACE = 8.6;                                     // seconds before the first one, and between two; metres it goes in a second
const NORTH = 17, SOUTH = 13, PUSH = 0.66, CLOTH = 8.5, CALM = 0.22;                    // where it is born and where it ends, metres from him; metres a second it takes or gives; what the cloth feels of it; what there always is
const SINGS = 3.8, SWELL = 1.35;                                                        // seconds its voice lasts, and how much the sound of the place rises with it

export class Wind {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.on = false; this.gust = null; this.left = 0; this.din = 0; }
  enter(build) {
    for (const w of this.all()) this.leaves(w); this.gust = null; this.din = this.ctx.director.din = 0; if (this.ctx.stage) this.ctx.stage.gale = null;
    this.on = !!BIOMES[build.biome]?.gusts; if (!this.on) return; this.side = build.sea || 1; this.left = lerp(...FIRST, Math.random()); this.ctx.audio?.keep?.('gale', SINGS, 2);
  }
  all() { return [this.ctx.hero, ...this.ctx.enemies]; }
  leaves(w) { w.blownX = w.blownZ = 0; w.inIt = false; if (w.body) w.body.wind = null; }
  // More often from the sea than from the land. from: which side it leans to, +1 towards the east.
  rises(from = Math.random() < 0.65 ? -this.side : this.side) {
    const a = 0.2 + Math.random() * 0.34, x = Math.sin(a) * from, z = Math.cos(a), { hero } = this.ctx, at = hero.x * x + hero.z * z;
    this.gust = { x, z, k: 0, far: at - NORTH, from: at - NORTH, to: at + SOUTH + GUST, sung: false }; this.left = lerp(...EVERY, Math.random()); return this.gust;
  }
  step(dt) {
    if (!this.on || !(dt > 0)) return; const { ctx, run } = this, { hero, director, stage } = ctx, g = this.gust, free = run.playing && !run.leaving;
    if (!g) { if (free && (this.left -= dt) <= 0) this.rises(); } else {
      g.far += PACE * dt; g.k = clamp((g.far - g.from) / 4) * clamp((g.to - g.far) / 5); if (g.far >= g.to) this.gust = null;
      if (!g.sung && g.far - (hero.x * g.x + hero.z * g.z) > -SINGS * 0.11 * PACE) { g.sung = true; ctx.audio?.stuff?.('gale', { dur: SINGS, gain: 0.8, rate: lerp(0.9, 1.1, Math.random()) }); }
    }
    if (stage) stage.gale = this.gust;
    const near = g ? clamp(1 - Math.abs(g.far - GUST * 0.4 - hero.x * g.x - hero.z * g.z) / (GUST * 0.8)) : 0; this.din += (near - this.din) * (1 - Math.exp(-(near > this.din ? 7 : 1.6) * dt)); director.din = this.din;
    for (const w of this.all()) this.takes(w, g, free);
  }
  // What one body feels of it. Whoever lies, sits or is made of too much of everything does not move.
  takes(w, g, free) {
    if (!w.body) return; const k = g && w.alive ? gale(g, w.x, w.z) : 0, held = !w.alive || (w !== this.ctx.hero && (w.still || w.lying || w.asleep || w.def.mass > 2));
    w.blownX = held || !free ? 0 : k * PUSH * (g?.x ?? 0); w.blownZ = held || !free ? 0 : k * PUSH * (g?.z ?? 0);
    if (w.body.cape) { const b = (w.body.wind ||= { x: 0, y: 0, z: 0 }), c = CLOTH * (CALM + k); b.x = (g?.x ?? -this.side * 0.4) * c; b.y = k * 1.1; b.z = (g?.z ?? 0.9) * c; }
    if (k > 0.25 && !w.inIt) { w.inIt = true; if (!held) w.body.react?.shove(w.body.pos, g.x, 0, g.z, 0.16, 1, w.x - g.x * 0.2, 1.25, w.z - g.z * 0.2); } else if (k <= 0) w.inIt = false;
  }
  // The place itself is louder under it.
  update() {
    const { audio, build } = this.ctx, b = BIOMES[build?.biome]; if (!this.on || !b || this.run.amb !== b.ambience) return; const up = this.din > 0.12; if (up === this.up) return; this.up = up;
    audio.loop?.(b.ambience, { gain: this.run.loud * (up ? SWELL : 1), fade: up ? 0.9 : 3 });
  }
}
