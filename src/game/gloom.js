import { BIOMES } from '../data/biomes.js';
import { clamp } from '../core/mathx.js';

// Under the ground, what one lights sees one. Where no flame reaches him he is nearly a part of the dark, and the dead notice him late; beside a flame they see him from further than anywhere else (Enemy.suspect).
const EVERY = 0.15, DARK = 0.55, LIT = 1.25, SOON = 3;                          // seconds between two looks; how far they see him in the dark and beside a flame, 1 being anywhere else; how fast it changes

export class Gloom {
  constructor(run) { this.ctx = run.ctx; this.on = false; this.k = this.to = this.left = 0; }
  enter(build) { this.on = !!BIOMES[build.biome]?.black; this.k = this.to = this.left = 0; this.ctx.director.shade = 1; }
  // 0: no flame reaches this point. 1: right beside one.
  light(x, z) {
    const { stage, world, director } = this.ctx; let k = 0;
    for (const f of stage?.lights?.fires || []) {
      const r = f.radius * 0.8, d = Math.hypot(f.pos.x - x, f.pos.z - z), here = (f.on ?? 1) * (f.lit ?? 1) * clamp((r - d) / (r * 0.7));
      if (here > k && f.kind !== 'moon' && (d < 1.2 || director.kit.lineOfSight(x, z, f.pos.x, f.pos.z, world) !== false)) k = here;
    }
    return k;
  }
  update(dt) {
    if (!this.on || !(dt > 0)) return; const { hero, director } = this.ctx;
    if ((this.left -= dt) <= 0) { this.left = EVERY; this.to = this.light(hero.x, hero.z); }
    this.k += (this.to - this.k) * Math.min(1, dt * SOON); director.shade = DARK + (LIT - DARK) * this.k;
  }
}
