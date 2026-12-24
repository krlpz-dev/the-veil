import { hash, makeRng } from '../core/rng.js';
import { air, onFloor } from '../world/collide.js';
import { run as way } from '../world/runs.js';

// Rats, where there is a roof of earth. They were here before him, and they know the way out.
//   at rest       a few of them on what is left of somebody. He comes near and they go, one behind the other, at the foot of the wall: that way is the quiet one
//   towards him   what they run from is in front of him, and he has not seen it yet
//   past him      they come from behind and do not stop for him. What follows them will
export const REST = 0.42, TELL = 0.85;                                                // how often some of them are there; how often they say that somebody lies in wait
const NEAR = 4.1, SEES = 7.2, WARNS = [6.5, 13], ON = 3.4;                              // metres from him: they go; they look up; how far on foot whoever lies in wait is when they come; how far they still run in the dark once they are out
const CALM = ['feu', 'page', 'silence', 'solitude', 'embuscade', 'meute', 'boss'];     // what comes next, from the quietest
const FOOD = /^(corpse|bones|skull|bone_stack|coffin_open|shroud_bench|dug)/, SIDE = 3.7, SOON = 7, SHOWN = 3.3;

// The way out they take: the quietest. exits: { x, z, next }.
export const quiet = (exits, r) => { const l = exits.map((e) => { const k = CALM.indexOf(e.next); return k < 0 ? 3.5 : k; }), m = Math.min(...l), some = exits.filter((_, i) => l[i] === m); return some[Math.floor(r * some.length)] || exits[0]; };

// Where they sit: round one thing one can eat, on free ground, near enough to his way to be seen, by a flame rather than in the dark. free(x, z). -> [{ x, z, yaw }]
export function table(build, rng, free) {
  const lane = (build.lanes || []).flat(), e = build.entry, seen = (x, z) => Math.hypot(x - e.x, z - e.z) > SOON && lane.some(([a, b]) => Math.abs(a - x) < SIDE && Math.abs(b - z) < 1.6), all = (build.props || []).filter((p) => FOOD.test(p.id) && !p.y && p.wall === undefined && seen(p.x, p.z));
  const lit = (p) => (build.lights || []).some((l) => Math.hypot(l.x - p.x, (l.z - p.z) * 1.15) < SHOWN), some = rng.shuffle(all).sort((a, b) => lit(b) - lit(a));
  for (const p of some) {
    const n = 3 + Math.floor(rng.range(0, 3.99)), got = [], s = p.s || 1;
    for (let i = 0; i < 30 && got.length < n; i++) { const a = rng.range(0, Math.PI * 2), r = rng.range(0.3, 1.0) * s, x = p.x + Math.sin(a) * r * 1.25, z = p.z + 0.1 + Math.cos(a) * r * 0.75; if (free(x, z) && !got.some((q) => Math.hypot(q.x - x, q.z - z) < 0.27)) got.push({ x, z, yaw: Math.atan2(p.x - x, p.z - z) + rng.range(-0.4, 0.4) }); }
    if (got.length > 2) return got;
  }
  return [];
}

export class Vermin {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.on = false; this.left = 0; if (this.rats) this.rats.onBolt = (c) => this.cries(c); }
  get rats() { return this.ctx.stage?.fx?.rats; }
  dispose() { if (this.rats) this.rats.onBolt = null; }
  enter(build) {
    const { rats } = this, { world, flow } = this.ctx; rats?.clear(); this.left = 0; this.on = !!build.floor?.under && !!rats && !!flow && build.kind !== 'boss' && !this.run.node?.rare && build.exits?.length > 0; if (!this.on) return;
    const r = makeRng(hash(build.seed ?? 1, 733)); this.out = quiet(build.exits, r.next()); this.told = !r.chance(TELL); this.look = 1; this.voice = 0;
    if ((build.spawns || []).filter((s) => s.trigger === 'wake').length < 2 && r.chance(REST)) rats.settle(table(build, r, (x, z) => onFloor(x, z, world) && air(x, z, x, z, world, 0) > 0.06));
    if (rats.list.length || !this.told) { this.ctx.audio?.keep?.('patter', 2.6, 2); this.ctx.audio?.keep?.('squeak', 0.5, 4); }
  }
  // From there to there, and a little further at both ends.
  way(a, b) { const f = this.ctx.flow; return f && way(f, a.x, a.z + (a === this.ctx.build.entry ? ON : -ON), b.x, b.z + (b === this.ctx.build.entry ? ON : -ON)); }
  // Something has made a noise there.
  scare(x, z, r) { if (this.on && this.rats.list.some((c) => !c.way && Math.hypot(c.x - x, c.z - z) < r)) this.bolts(0.25); }
  bolts(slow = 0.45) { const { rats } = this; if (!rats.resting) return; const at = rats.list.find((c) => !c.way), w = at && way(this.ctx.flow, at.x, at.z, this.out.x, this.out.z - ON); if (!w) return; rats.bolt(w, slow); this.runs(w.long / 3.2); }
  // They come towards him. from: the way out that is on that side.
  comes(from) { const w = this.way(from, this.ctx.build.entry); this.told = true; if (!w) return false; this.rats.stream(9 + Math.floor(Math.random() * 5), w, 0.14, 1.12); this.runs(w.long / 3.6); return true; }
  // They come from behind him, before what he will see soon.
  passes() { if (!this.on) return; const { rats } = this, w = this.way(this.ctx.build.entry, this.out); if (rats.resting) this.bolts(0.2); this.told = true; if (!w) return; rats.stream(10 + Math.floor(Math.random() * 6), w, 0.12, 1.3); this.runs(w.long / 4); }

  update(dt) {
    if (!this.on || !(dt > 0)) return; const { hero, enemies, flow, director } = this.ctx, { rats } = this;
    if (hero.alive && rats.resting) {
      let d = 99; for (const c of rats.list) if (!c.way) d = Math.min(d, Math.hypot(c.x - hero.x, c.z - hero.z)); if (d < NEAR) this.bolts(); else if (d < SEES) rats.heeds(hero.x, hero.z);
    }
    if (!this.told && hero.alive && (this.look -= dt) < 0) {
      this.look = 0.35; let e = null, far = 1e9, n = 0; for (const o of enemies) { if (!o.alive) continue; if (o.aware) { n = -9; break; } if (!o.asleep || o.trigger !== 'wake' || o.still) continue; const d = flow.dist(o.x, o.z); if (d > WARNS[1]) continue; n++; if (d < far) { far = d; e = o; } }
      if (n > 0 && far < WARNS[0]) this.told = true; else if (n > 1 && e.z < hero.z + 1) { const x = this.ctx.build.exits; this.comes(x.reduce((a, b) => (Math.hypot(b.x - e.x, b.z - e.z) < Math.hypot(a.x - e.x, a.z - e.z) ? b : a))); }
    }
    if (rats.list.length || rats.late.length) rats.step(dt, hero.alive ? hero : null); this.sounds(dt);
  }
  // ---- one hears them before one sees them
  runs(dur) { this.left = Math.min(10, dur + 1.2); this.again = 0; }
  sounds(dt) {
    const { audio, stage, hero } = this.ctx; if (!(this.left > 0)) return; this.left -= dt; const m = this.rats.middle(), t = stage?.cam?.target || hero; if (!m) return;
    if ((this.again -= dt) <= 0) { this.again = 1.7; audio?.stuff?.('patter', { dur: 2.6, gain: 0.10 + 0.032 * Math.min(9, m.n), rate: 0.94 + Math.random() * 0.12, x: m.x - t.x, z: m.z - t.z }); }
  }
  cries(c) { const { audio, stage, hero } = this.ctx, t = stage?.cam?.target || hero; if (this.voice > this.ctx.time || Math.random() > 0.45) return; this.voice = (this.ctx.time || 0) + 0.18; audio?.stuff?.('squeak', { dur: 0.5, gain: 0.13 + Math.random() * 0.08, rate: 0.88 + Math.random() * 0.3, x: c.x - t.x, z: c.z - t.z }); }
}
