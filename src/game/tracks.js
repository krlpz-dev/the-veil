import { lives } from '../data/climb.js';
import { GREAT } from '../data/crowd.js';
import { hash } from '../core/rng.js';
import { ENEMIES } from '../data/enemies.js';
import { SHAPE } from '../gfx/fx/blood.js';
import { LAST } from '../world/traces.js';
import { dealt, found, given } from './pockets.js';

// The tracks in the snow (src/world/traces.js). Somebody has left the path, and bled. Whoever follows goes from one clearing to the next, and each of them holds one thing, better than the last one. In every clearing he can turn back with what he has: the way goes on from where he had left it.
// In the last one it sleeps, on what it has carried away. It is hurt, and it hears. Whoever walks slowly can go up to it and take that from under it; then it wakes, a moment later.
const HEARS = 1.35, CLOSE = 0.55, STIRS = [2.6, 4], SNORES = 3.4, FAR = 11;           // how much better than the others it hears; metres nobody comes nearer without waking it; seconds it leaves him once he has it; from one breath to the next, and from how far one hears it
const PRINT = 0.95;                                                                 // how dark a print is in the snow

export class Tracks {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); }
  clear() { this.at = this.it = this.mark = null; this.left = 0; this.breath = 1; }
  dispose() { this.clear(); }
  // Behind the edge where the tracks go. next: the place that was on his way; it stays there, whatever he finds meanwhile.
  node(next, deep) { const { trader, meet, sign, precedent, knight, foe, watcher, locked, opens, ...q } = next, to = next.id.replace('*', ''); return { ...q, id: to + '*', biome: 'foret', kind: 'silence', scene: 'traces', rare: 'neige', deep, seed: hash(next.seed >>> 0, deep, 211), exits: [{ side: 'only', next: next.kind, to }], odd: 0, budget: 0 }; }
  follows(next) { return this.node(next, Math.min(LAST, (this.at?.deep || 0) + 1)); }

  enter(build) {
    this.clear(); const at = build.marks?.tracks; if (!at) return; const { run } = this, { stage, enemies, audio } = this.ctx; this.at = at; const ink = stage.decals;
    if (ink?.stamp) at.prints.forEach(([x, z, yaw, l], i) => ink.stamp(x, z, l * 0.46, l, yaw, SHAPE.FOOT, i * 7.3, PRINT, 1, 0.1));
    if (!at.gift) return; const end = at.deep === LAST, m = (this.mark = run.marks.add('rest', at.gift)); m.uid = 'tracks ' + at.deep; m.items = end ? given(run, 9, true, false) : dealt(run, 9 + at.deep, () => found(run, at.deep)); run.marks.hears(m); run.marks.shows(m); if (!end) return;
    this.it = enemies.find((e) => e.spawn.lairs) || null; this.left = 0; const { it } = this; if (it) { it.hp = it.maxHp = ENEMIES[it.type].hp * lives(this.ctx.build.climb, GREAT.has(it.type)) * it.spawn.lairs * it.more; it.dull = 0; } audio?.keep?.('breath', 1.9, 1);
  }
  // It sleeps. One hears it breathe, and it hears him walk.
  step(dt) {
    const { it } = this; if (!it || !it.alive || !it.asleep || it.rising || this.run.state !== 'place') return; const { director, hero, audio } = this.ctx;
    if ((this.breath -= dt) <= 0) { this.breath = SNORES; if (it.d < FAR) audio.stuff?.('breath', { dur: 1.9, gain: 0.5 * (1 - it.d / FAR), rate: 0.42, x: it.x - hero.x }); }
    if (it.strings) return; const taken = this.mark && !this.mark.items.length; if (taken && !this.left) { this.left = STIRS[0] + it.rng.next() * (STIRS[1] - STIRS[0]); this.ctx.bus.emit('deed', { of: 'traces' }); }
    if ((this.left && (this.left -= dt) <= 0) || (hero.alive && !director.frozen && (it.d < director.noise * HEARS + it.radius || it.d < CLOSE))) { this.left = 0; it.getUp(); }
  }
}
