import { ABSENT } from '../data/texts.js';

// A house of prayer of which nothing stands any more (scene `nef`, src/world/scenes.foret.js). Its walls still stop the light, though nobody sees them, and the service goes on inside.
// Whoever comes in by a door hears it. Whoever goes through a wall is told so: a stick on the flagstones, twice, and they say nothing more until he has been quiet for a while. The dead who are near hear the stick as well, and the faithful,
// who are on their knees before the altar (Garrison.faithful), get up: they let anybody pass who comes and goes by the doors, at a walk.
//   at.walls   [x1, z1, x2, z2] on the ground, without the doors; at.x at.z the one who reads; at.box  x0 x1 z0 z1
const VERSE = 11, LOUD = 0.62, OUTSIDE = 0.34, REST = [0.8, 2], QUIET = 5.5, STICK = 7, HEARD = 9, EVERY = 0.25, LOOKS = [0.5, 1.3], RUNS = 4, TOUCH = 0.62;
// seconds of one verse; how loud it is in there, and from outside; between two; after the stick; metres at which the dead hear it, and at which he hears them; seconds between two looks at where he is; before the faithful turn round; the noise that makes them do it, and how near one may pass
const cross = (ax, az, bx, bz, [x1, z1, x2, z2]) => { const s = (px, pz) => (x2 - x1) * (pz - z1) - (z2 - z1) * (px - x1), t = (px, pz) => (bx - ax) * (pz - az) - (bz - az) * (px - ax); return s(ax, az) * s(bx, bz) < 0 && t(x1, z1) * t(x2, z2) <= 0; };

export class Absent {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; }
  dispose() { this.hush(0.1); }
  hush(fade = 0.12) { this.song?.stop(fade); this.song = null; }

  enter(build) {
    this.hush(); this.at = build.marks?.nef || null; this.left = 0.6; this.due = 0; this.was = null; this.told = this.wrong = 0; if (!this.at) return;
    const { audio } = this.ctx; for (let i = 0; i < 2; i++) audio.keep?.('mass', VERSE, 2); audio.keep?.('scold', 1.4, 2);
  }
  inside(h) { const { box: b } = this.at; return h.x > b.x0 && h.x < b.x1 && h.z > b.z0 && h.z < b.z1; }

  // All of them, one after the other.
  wakes(first = 0) { const { enemies, director } = this.ctx; for (const e of enemies) if (e.alive && e.asleep && e.group === 'nef') director.rouse(e, first + LOOKS[0] + Math.random() * LOOKS[1]); }

  // Through a wall. far: somebody else did it.
  scolds(x, z, far = false) {
    const { audio, hero, director, net } = this.ctx, { at } = this; this.hush(0.05); this.left = QUIET; audio.stuff?.('scold', { dur: 1.4, gain: 0.95, x: at.x - hero.x, z: at.z - hero.z });
    if (far) return; this.wrong++; director.heard(STICK); this.wakes(0.35); if (net?.busy) net.say('absent', { x, z }); if (!this.told) { this.told = 1; this.run.lines.say(ABSENT.through, 3.2, 'low', 2); }
  }

  update(dt) {
    const { at } = this; if (!at || !(dt > 0) || this.run.state !== 'place') return; const { hero: h, audio, director, enemies } = this.ctx, x = at.x - h.x, z = at.z - h.z, was = this.was, now = (this.was ||= { x: h.x, z: h.z });
    if (was && h.alive && Math.hypot(h.x - was.x, h.z - was.z) < 1.5 && at.walls.some((w) => cross(was.x, was.z, h.x, h.z, w))) this.scolds(h.x, h.z); now.x = h.x; now.z = h.z;
    if (h.alive) for (const e of enemies) if (e.group === 'nef' && e.alive && (!e.asleep || e.d < TOUCH || (director.noise >= RUNS && e.d < director.noise))) { this.wakes(); break; }
    if (this.song?.over) { this.song = null; this.left = REST[0] + Math.random() * REST[1]; }
    if (this.song) { if ((this.due -= dt) <= 0) { this.due = EVERY; this.song.at(x, z); } } else if ((this.left -= dt) <= 0 && h.alive && Math.hypot(x, z) < HEARD) this.song = audio.sings?.('mass', { dur: VERSE, gain: this.inside(h) ? LOUD : OUTSIDE, rate: 0.96 + Math.random() * 0.06, x, z }) || null;
  }
  hears({ x, z }) { if (this.at) this.scolds(x, z, true); }
}
