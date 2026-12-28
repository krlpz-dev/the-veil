import { hash } from '../core/rng.js';

// The cellar where the whole village lies down (src/world/cellar.js). Some of them are dead, the others sleep. Between them and him there is only the noise he makes.
// Whoever walks slowly wakes nobody. Running, striking, and putting a foot on somebody, dead or not, is heard by those who lie around; whoever gets up wakes those beside him, and so on to the last of them.
// Everybody is there from the beginning, and nobody comes. He can leave by where he has come in, at any time.
const SURE = 0.45, CALMS = 0.5, KEEN = 0.92;                                       // seconds of noise until one of them wakes; how fast he forgets it; how far they hear, of what the others hear
const BLOW = 3.2, FOOT = 1.9, ON = 0.3, LONG = 0.62, AGAIN = 0.6;                    // metres: a blow, a foot on somebody; how wide and how long somebody is; seconds before the same foot counts again
const BESIDE = 3, LATER = [0.9, 2.1];                                             // metres from one who gets up to those he wakes; seconds it takes
const BREATHES = [0.8, 2.1], HEARD = 6;                                             // seconds from one breath to the next; from how far
// Somebody who lies there is where his middle is.
const apart = (a, b) => { const p = a.body?.pos, q = b.lying && b.body?.pos; return Math.hypot((p ? p[0] : a.x) - (q ? q[0] : b.x), (p ? p[2] : a.z) - (q ? q[2] : b.z)); };

export class Sleepers {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); }
  clear() { this.at = null; this.dull = new Map(); this.next = []; this.up = new Set(); this.foot = 0; this.breath = 1; this.t = 0; }
  dispose() { this.clear(); }
  // Under the trapdoor (donjon.js, goes). next: the place that was on his way.
  follows(next) { const { trader, meet, sign, precedent, knight, foe, watcher, locked, opens, ...q } = next, to = next.id.replace('*', ''); return { ...q, id: to + '*', biome: 'crypte', kind: 'silence', scene: 'dormeurs', rare: 'dormeurs', deep: 1, seed: hash(next.seed >>> 0, 1, 307), exits: [{ side: 'only', next: next.kind, to }], odd: 0, budget: 0 }; }
  enter(build) {
    this.clear(); const at = build.marks?.sleepers; if (!at) return; this.at = at; const { stage, audio } = this.ctx, { marks } = this.run, m = marks.add('chest', at.chest);
    Object.assign(m, { id: 'chest', uid: 'sleepers', who: 'sleepers', items: [], coins: 0, flip: at.chest.flip }); m.sprite = stage.sprite?.('chest', m.x, m.z, { flip: m.flip }) || null; marks.hears(m); audio?.keep?.('breath', 1.5, 2);
  }
  // Is he on somebody? Along the body, from the head to the knees.
  under(p) { return this.at.lying.find(([x, z, yaw]) => { const s = Math.sin(yaw), c = Math.cos(yaw), dx = p.x - x, dz = p.z - z; return Math.abs(dx * s + dz * c) < LONG && Math.abs(dx * c - dz * s) < ON; }); }

  step(dt) {
    if (!this.at || this.run.state !== 'place') return; const { hero, enemies, director, audio } = this.ctx; if (director.frozen) return; this.t += dt; if (this.foot > 0) this.foot -= dt;
    let r = director.noise * KEEN, loud = false; if (hero.alive && hero.phase === 'wind') r = Math.max(r, BLOW);
    if (hero.alive && hero.speed > 0.25 && this.foot <= 0 && this.under(hero)) { this.foot = AGAIN; loud = true; r = Math.max(r, FOOT); audio.stuff?.('cloth', { dur: 0.3, gain: 0.5, rate: 0.75 }); this.ctx.ui.buzz?.(12); }
    for (const e of enemies) {
      if (!e.spawn.sleeps || !e.alive) continue; if (!e.asleep || e.rising) { if (!this.up.has(e)) this.wakes(e); continue; }
      const was = this.dull.get(e) || 0, d = Math.min(e.d, apart(e, hero)), t = r > 0 && d < r ? was + (loud ? SURE : dt) : Math.max(0, was - dt * CALMS); if (t !== was) this.dull.set(e, t);
      if (e.spawn.eyes) e.eyesTo = 0.55; else if (!e.strings) e.eyesTo = Math.min(0.5, t); if (t >= SURE) this.rouse(e);
    }
    for (let i = this.next.length - 1; i >= 0; i--) { const q = this.next[i]; if (this.t < q.at) continue; this.next.splice(i, 1); if (q.e.alive && q.e.asleep && !q.e.rising) this.rouse(q.e); }
    if ((this.breath -= dt) > 0) return; this.breath = BREATHES[0] + (BREATHES[1] - BREATHES[0]) * Math.random(); const near = enemies.filter((e) => e.spawn.sleeps && e.alive && e.asleep && !e.rising && e.d < HEARD); if (!near.length) return;
    const e = near[Math.floor(Math.random() * near.length)]; audio.stuff?.('breath', { dur: 1.5, gain: 0.42 * (1 - e.d / HEARD), rate: 0.55 + 0.35 * ((e.spawn.x * 7.3) % 1 + 1) % 1, x: e.x - hero.x, z: e.z - hero.z });
  }
  // Each phone asks once: it is the one that moves him who gets him up.
  rouse(e) { if (e.rung) return; e.rung = true; e.getUp(); }
  // One of them is up. Those beside him feel it. On the phone that moves them only: the others see them get up.
  wakes(e) { this.up.add(e); for (const o of this.ctx.enemies) if (o.spawn.sleeps && o.alive && o.asleep && !o.rising && !o.strings && !this.next.some((q) => q.e === o) && apart(o, e) < BESIDE) this.next.push({ e: o, at: this.t + LATER[0] + (LATER[1] - LATER[0]) * Math.random() }); }
}
