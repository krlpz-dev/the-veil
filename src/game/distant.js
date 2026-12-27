import { airOf } from '../data/biomes.js';

// Now and then something is heard further on: a wolf, a shutter, stones that fall. Never the same one again before the others of that land have been heard, never two at once,
// and nothing at all while somebody fights, sings or while the wind pushes: what is close comes first.
const FIRST = [7, 16], EVERY = [18, 46], WAITS = 5, pick = ([a, b], r = Math.random) => a + r() * (b - a);

export class Distant {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.left = Infinity; this.land = null; this.bag = []; }
  enter(build) { const land = build && airOf({ biome: build.biome }) ? 'far_' + build.biome : null; if (land !== this.land) { this.land = land; this.bag = []; this.last = -1; } this.left = pick(FIRST); }
  get busy() { const { run, ctx } = this, { director, hero } = ctx; return director.engaged > 0 || director.threat > 0.2 || director.hushed || !hero.alive || run.wind.gust || run.echoes.voice || run.plateau.quiet || ctx.audio.wanted; }
  update(dt) {
    const { run, ctx } = this; if (!this.land || !run.playing || run.g.paused || !(dt > 0) || (this.left -= dt) > 0) return; if (this.busy) { this.left = WAITS; return; }
    const { audio } = ctx, n = audio.loopTable?.[this.land]?.takes?.length; if (!n) { this.left = WAITS; return; }
    if (!this.bag.length) { this.bag = Array.from({ length: n }, (_, i) => i); for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [this.bag[i], this.bag[j]] = [this.bag[j], this.bag[i]]; } if (n > 1 && this.bag[n - 1] === this.last) this.bag.reverse(); }
    const k = this.bag[this.bag.length - 1], len = audio.distant(this.land, k, { gain: run.loud }); if (!len) { this.left = WAITS; return; } this.last = this.bag.pop(); this.left = len + pick(EVERY);
  }
}
