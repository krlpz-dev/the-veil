import { BIOMES } from '../data/biomes.js';
import { longAgo } from '../data/seldom.js';

// What one hears under the ground. Water comes through the vault and falls, always in the same places. And somebody counts, further on, out of sight: he stops as soon as one comes near, and one does not hear him again before many other lives (src/data/seldom.js).
// In the caverns the rock says his steps after him, a little late. When he stops, now and then, there is one step more.
// And on the old bridge the wind shakes the ribbons (gfx/fx/ribbons.js): the more of them there are, the less it leaves them alone.
const DRIPS = [1.5, 5.5], HIGH = 2.5, FALLS = 0.62;                              // seconds between two drops of one place; from how high, metres, and how long it takes
const DUR = 9, FIRST = [5, 11], EVERY = [8, 17], NEAR = 7.5, LOUD = 0.5;        // seconds he counts; before he begins, and between two times; metres
const LATE = 0.25, FAR = 7.5, WEAK = 0.62, MORE = 1.05, WALKED = 7, OFTEN = 0.4, SELDOM = [18, 40];                 // the rock: how late, seconds; how far away, metres; how loud. The step more: seconds after his last one; how many he must have made; how often, and seconds between two
const FLAPS = [0.35, 1.7], AROUND = 7, FEW = 30;                                 // the ribbons: seconds between two that one hears, when there are that many of them; metres
const KEY = 'counts', pick = ([a, b]) => a + Math.random() * (b - a);

export class Echoes {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.drips = []; this.who = this.voice = null; this.rock = null; this.off = run.ctx.bus?.on('foot', (f) => this.foot(f)); }
  dispose() { this.off?.(); }
  enter(build) {
    const { run } = this, { audio, meta } = this.ctx; this.voice?.stop(0.5); this.voice = null; this.drips = (build.marks?.drips || []).map(([x, z]) => ({ x, z, left: Math.random() * DRIPS[1], falls: 0 }));
    this.who = (run.tried || longAgo(meta, KEY)) && build.marks?.counts || null; this.left = pick(FIRST); this.known = false; if (this.who) audio.keep?.('counts', DUR, 2); if (this.drips.length) audio.keep?.('drops', 0.2, 4); this.flies = build.marks?.ribbons?.tied || null; this.flap = 1; if (this.flies) audio.keep?.('flap', 0.5, 4);
    const land = BIOMES[build.biome]; this.rock = land?.echo ? { step: land.step, a: Math.random() * 6.28, made: 0, since: 0, left: pick(SELDOM) } : null;
  }
  // from: an angle, 0 is the top of the picture.
  says(from, gain, rate, delay) { const { rock } = this; this.ctx.audio.play?.(rock.step, { gain: gain * WEAK, rate, delay, x: Math.sin(from) * FAR, z: -Math.cos(from) * FAR }); }
  foot({ who, speed = 0 }) {
    const { rock } = this; if (!rock || who !== this.ctx.hero || speed < 0.4 || this.run.state !== 'place') return;
    rock.a += (Math.random() - 0.5) * 0.5; rock.made++; rock.since = 0; this.says(rock.a, 0.2 + 0.08 * speed, 0.86 + Math.random() * 0.08, LATE);
  }
  // Every picture.
  update(dt) {
    const { run, drips, who } = this, { hero, stage, audio, director } = this.ctx; if (run.state !== 'place' || run.g.paused) return;
    for (const q of drips) {
      if (q.falls > 0) { if ((q.falls -= dt) <= 0) { stage.fx?.drip?.(q); stage.lake?.falls?.(q.x, q.z, 0.25); audio.stuff?.('drops', { dur: 0.2, gain: 0.3, rate: 0.85 + Math.random() * 0.3, x: q.x - hero.x, z: q.z - hero.z }); } continue; }
      if ((q.left -= dt) <= 0) { q.left = pick(DRIPS); q.falls = FALLS; stage.fx?.water?.({ x: q.x, y: HIGH, z: q.z }, 1, 0); }
    }
    if (this.flies && (this.flap -= dt) <= 0) {
      const { flies } = this, q = flies[Math.floor(Math.random() * flies.length)], x = q.x - hero.x, z = q.z - hero.z; this.flap = pick(FLAPS) * (FEW / flies.length); if (Math.hypot(x, z) < AROUND) audio.stuff?.('flap', { dur: 0.5, gain: 0.1 + 0.12 * Math.random(), rate: 0.8 + Math.random() * 0.45, x, z });
    }
    const { rock } = this; if (rock) {
      rock.left -= dt; const before = rock.since; rock.since += dt;
      if (before < MORE && rock.since >= MORE) { if (rock.made >= WALKED && rock.left <= 0 && hero.alive && !(director.engaged > 0) && Math.random() < OFTEN) { rock.left = pick(SELDOM); this.says(-(hero.yaw || 0), 0.42, 0.9, 0); } rock.made = 0; }
    }
    if (!who) return; const x = who.x - hero.x, z = who.z - hero.z, d = Math.hypot(x, z);
    if (d < NEAR || director.engaged > 0 || !hero.alive) { this.voice?.stop(0.15); this.voice = null; if (d < NEAR) this.who = null; else this.left = Math.max(this.left, 4); return; }
    if (this.voice) { if (this.voice.over) this.voice = null; else if ((this.slow = (this.slow || 0) - dt) < 0) { this.slow = 0.2; this.voice.at(x * 0.6, z * 0.6); } return; }
    if (run.playing && (this.left -= dt) <= 0) { this.left = pick(EVERY); if (!this.known) { this.known = true; run.keeps(KEY); } this.voice = audio.sings?.('counts', { dur: DUR, gain: LOUD, x: x * 0.6, z: z * 0.6 }) || null; }
  }
}
