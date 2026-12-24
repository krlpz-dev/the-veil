import { longAgo } from '../data/seldom.js';

// What one hears under the ground. Water comes through the vault and falls, always in the same places. And somebody counts, further on, out of sight: he stops as soon as one comes near, and one does not hear him again before many other lives (src/data/seldom.js).
const DRIPS = [1.5, 5.5], HIGH = 2.5, FALLS = 0.62;                              // seconds between two drops of one place; from how high, metres, and how long it takes
const DUR = 9, FIRST = [5, 11], EVERY = [8, 17], NEAR = 7.5, LOUD = 0.5;        // seconds he counts; before he begins, and between two times; metres
const KEY = 'counts', pick = ([a, b]) => a + Math.random() * (b - a);

export class Echoes {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.drips = []; this.who = this.voice = null; }
  enter(build) {
    const { run } = this, { audio, meta } = this.ctx; this.voice?.stop(0.5); this.voice = null; this.drips = (build.marks?.drips || []).map(([x, z]) => ({ x, z, left: Math.random() * DRIPS[1], falls: 0 }));
    this.who = (run.tried || longAgo(meta, KEY)) && build.marks?.counts || null; this.left = pick(FIRST); this.known = false; if (this.who) audio.keep?.('counts', DUR, 2); if (this.drips.length) audio.keep?.('drops', 0.2, 4);
  }
  // Every picture.
  update(dt) {
    const { run, drips, who } = this, { hero, stage, audio, director } = this.ctx; if (run.state !== 'place' || run.g.paused) return;
    for (const q of drips) {
      if (q.falls > 0) { if ((q.falls -= dt) <= 0) { stage.fx?.drip?.(q); audio.stuff?.('drops', { dur: 0.2, gain: 0.3, rate: 0.85 + Math.random() * 0.3, x: q.x - hero.x, z: q.z - hero.z }); } continue; }
      if ((q.left -= dt) <= 0) { q.left = pick(DRIPS); q.falls = FALLS; stage.fx?.water?.({ x: q.x, y: HIGH, z: q.z }, 1, 0); }
    }
    if (!who) return; const x = who.x - hero.x, z = who.z - hero.z, d = Math.hypot(x, z);
    if (d < NEAR || director.engaged > 0 || !hero.alive) { this.voice?.stop(0.15); this.voice = null; if (d < NEAR) this.who = null; else this.left = Math.max(this.left, 4); return; }
    if (this.voice) { if (this.voice.over) this.voice = null; else if ((this.slow = (this.slow || 0) - dt) < 0) { this.slow = 0.2; this.voice.at(x * 0.6, z * 0.6); } return; }
    if (run.playing && (this.left -= dt) <= 0) { this.left = pick(EVERY); if (!this.known) { this.known = true; run.keeps(KEY); } this.voice = audio.sings?.('counts', { dur: DUR, gain: LOUD, x: x * 0.6, z: z * 0.6 }) || null; }
  }
}
