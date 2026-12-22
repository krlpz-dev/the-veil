// A hand that plays by itself, for tests and pictures. It only uses what a thumb can do (move, tap, hold, flick)
// and what an eye can see: the start of a gesture, the flare of the eyes. Its skill is a reaction time and a few habits.
import { makeRng } from '../src/core/rng.js';

//  react    seconds between what is shown and what the thumb does about it
//  dodge    how often it finds the dodge at all, late: how badly it may be timed
//  truth    how often it cares about the distance and the side its weapon wants
//  patience waits for the end of a blow before answering
//  heavy    how often it loads
export const SKILL = {
  beginner: { react: 0.36, dodge: 0.3, late: 0.16, truth: 0.12, patience: 0.15, heavy: 0.05 },
  decent: { react: 0.27, dodge: 0.62, late: 0.1, truth: 0.45, patience: 0.5, heavy: 0.12 },
  expert: { react: 0.21, dodge: 0.9, late: 0.05, truth: 0.8, patience: 0.85, heavy: 0.18 },
};
const GOOD = { sword: [1.45, 1.8], dagger: [0.4, 1.35], spear: [2, 2.75], axe: [1.0, 1.8] };       // from chest to skin, where each weapon is at its best (measured)
const LOAD = { sword: 2.4, dagger: 1.5, spear: 2.8, axe: 1.9 };                                      // where one begins to load: the blow brings its own step

export class Bot {
  constructor(game, skill = 'decent', seed = 1, opts = {}) {
    this.g = game; this.ctx = game.ctx; this.k = typeof skill === 'string' ? SKILL[skill] : skill; this.r = makeRng(seed); this.o = { marks: true, flee: false, ...opts };
    this.seen = new WeakMap(); this.wait = 0; this.t = 0; this.along = 0; this.ax = this.az = 0; this.build = null; this.stuck = 0; this.hold = 0; this.side = 1; this.v = { x: 0, z: 0 }; this.w = { x: 0, z: 0 };
    this.out = { mx: 0, my: 0, tap: false, load: false, release: false, dodge: null };
  }

  // Decides what the hand does during the next picture.
  think(dt) {
    const { hero, build } = this.ctx, o = this.out, run = this.g.run;
    o.mx = o.my = 0; o.tap = o.load = o.release = false; o.dodge = null; this.t += dt; this.wait -= dt;
    if (!run.playing || !hero.alive || !build) { if (this.hold > 0) { this.hold = 0; o.release = true; } return o; }          // a finger always leaves the glass in the end
    if (build !== this.build) this.enter(build);
    if (run.eyeOpen) { if (this.calm === undefined) this.calm = this.r.chance(this.k.patience); if (this.calm) { if (this.hold > 0) { this.hold = 0; o.release = true; } return o; } } else this.calm = undefined;

    let foe = null, fd = 1e9, danger = null;
    for (const e of this.ctx.enemies) {
      if (!e.alive || e.hidden) continue;
      const dx = e.x - hero.x, dz = e.z - hero.z, d = Math.hypot(dx, dz) - e.radius;
      if ((e.awake || d < 2.2) && d < fd) { fd = d; foe = e; }
      const s = this.watch(e, dt);
      if (s && s.will && d < e.blow.move.reach + 0.75 && s.left < s.when && (!danger || s.left < danger.left)) danger = { e, left: s.left, dx, dz };
    }
    if (danger && hero.phase !== 'dodge' && hero.charges > 0) { this.escape(danger); return o; }
    if (foe && fd < 7 && !(this.o.flee && fd > 2)) return this.fight(dt, foe, fd);
    if (this.hold > 0) { this.hold = 0; o.release = true; }
    return this.travel(dt);
  }

  // What the eye has understood of this blow so far. Nothing before the reaction time has gone by.
  watch(e, dt) {
    const b = e.blow;
    if (!b || b.stage === 'recover') { this.seen.delete(e); return null; }
    let s = this.seen.get(e);
    if (!s || s.serial !== b.serial) { const k = this.k; s = { serial: b.serial, t: 0, will: this.r.chance(k.dodge), when: 0.13 + (this.r.next() * 2 - 1) * k.late, left: 9 }; this.seen.set(e, s); }
    s.t += dt; s.left = b.stage === 'hit' ? 0 : b.wind - b.t;
    return s.t > this.k.react ? s : null;
  }

  // Through the blow when one knows, otherwise away and to the side.
  escape({ dx, dz }) {
    const l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l, s = this.r.chance(0.5) ? 1 : -1, c = this.r.chance(this.k.truth) ? 0.85 : -0.25, k = Math.sqrt(1 - c * c) * s;
    this.out.dodge = [x * c - z * k, -(z * c + x * k)]; this.hold = 0; this.wait = 0.08;
  }

  fight(dt, foe, d) {
    const { hero } = this.ctx, o = this.out, k = this.k, dx = foe.x - hero.x, dz = foe.z - hero.z, l = Math.hypot(dx, dz) || 1, good = GOOD[hero.weaponDef.class];
    if (this.pickT === undefined || (this.pickT -= dt) < 0) { this.pickT = 0.7; this.exact = this.r.chance(k.truth); this.wise = this.r.chance(k.patience); this.big = this.r.chance(k.heavy); if (this.r.chance(0.3)) this.side = -this.side; }
    const lo = this.exact ? good[0] : 0.5, hi = this.exact ? good[1] : good[1] + 0.08;
    if (this.hold > 0) { this.hold += dt; if (this.hold > 0.9 || d < hi + 0.15 && this.hold > 0.72) { this.hold = 0; this.big = false; o.release = true; this.wait = 0.4; } else if (d > hi + 0.25 && this.hold > 0.5) this.go(dx / l, dz / l, 0.42); return o; }
    const busy = foe.phase === 'wind' || foe.phase === 'hit', risky = busy && this.wise;
    if (risky && d < 3) { this.go(-dx / l * 0.7 - dz / l * 0.7 * this.side, -dz / l * 0.7 + dx / l * 0.7 * this.side, 0.44); return o; }        // keeps his distance and waits for the end of it
    if (this.big && !busy && hero.phase === 'free' && this.wait <= 0 && d < LOAD[hero.weaponDef.class] && d > lo) { o.load = true; this.hold = 0.01; return o; }
    if (d > hi) { const s = d > hi + 1.2 ? 1 : 0.44; this.path(foe, d > 3); this.go(this.w.x, this.w.z, s); } else if (d < lo && foe.phase !== 'recover') this.go(-dx / l, -dz / l, 0.42);
    if (d <= hi + 0.1 && this.wait <= 0) {
      o.tap = true;
      this.wait = (hero.act.slot === 2 ? 0.55 : 0.26) + this.r.next() * 0.25 * (1.2 - k.truth);
    }
    return o;
  }
  // Straight on, or round what is in the way.
  path(p, far) {
    const { hero } = this.ctx, dx = p.x - hero.x, dz = p.z - hero.z, l = Math.hypot(dx, dz) || 1; this.w.x = dx / l; this.w.z = dz / l;
    if (!far) return;
    this.flow.target(p.x, p.z); const v = this.flow.dir(hero.x, hero.z, this.v); if (Math.hypot(v.x, v.z) > 0.1) { this.w.x = v.x; this.w.z = v.z; }
    this.feel();
  }
  // A hand sees the wall it is walking into: slide along it for a moment, on the side that is nearer to the goal.
  feel() {
    const { kit, world, hero } = this.ctx, w = this.w, t = this.t, room = (x, z) => { const m = kit.moveCircle(hero.x, hero.z, 0.3, x * 0.3, z * 0.3, world); return Math.hypot(m.x - hero.x, m.z - hero.z); };
    if (t < this.along) { w.x = this.ax; w.z = this.az; return; }
    if (room(w.x, w.z) > 0.12) return;
    let best = 1e9; const a = Math.atan2(w.x, w.z);
    for (let i = 1; i < 8; i++) { const b = a + i * 0.7854, x = Math.sin(b), z = Math.cos(b); if (room(x, z) < 0.25) continue; const d = this.flow.dist(hero.x + x * 1.2, hero.z + z * 1.2) + this.r.next() * 1.5; if (d < best) { best = d; this.ax = x; this.az = z; } }
    if (best < 1e9) { this.along = t + 0.45; w.x = this.ax; w.z = this.az; }
  }

  enter(build) {
    this.build = build; this.flow = new this.ctx.kit.Flow(this.ctx.world); this.stuck = 0; this.gone = new Set(); this.place = 0; this.lx = this.ctx.hero.x; this.lz = this.ctx.hero.z; this.near = new Map();
    this.exit = build.exits.length ? this.r.pick(build.exits) : null; this.stay = 0;
  }
  // Something on the ground is often against a wall: where can one stand next to it?
  beside(m) {
    let p = this.near.get(m); if (p) return p;
    const { kit, world, hero } = this.ctx, f = new kit.Flow(world); f.target(hero.x, hero.z); const v = { x: 0, z: 0 }; let best = 1e9; p = { x: m.x, z: m.z, no: true };
    for (let r = 0.35; r < 1.2; r += 0.15) for (let i = 0; i < 16; i++) { const x = m.x + Math.cos(i * 0.3927) * r, z = m.z + Math.sin(i * 0.3927) * r; f.dir(x, z, v); if (!v.x && !v.z) continue; const c = kit.moveCircle(x, z, 0.3, 0, 0, world); if (Math.hypot(c.x - x, c.z - z) > 0.02) continue; const s = Math.abs(r - 0.7) + (v.d ?? 0) * 0.02; if (s < best) { best = s; p = { x, z }; } }
    this.near.set(m, p); return p;
  }

  travel(dt) {
    const { hero, build, director } = this.ctx, o = this.out, run = this.g.run; this.place += dt;
    let goal = this.exit;
    if (this.o.marks) for (const m of run.marks.list) {
      if (m.done || m.waits || this.gone.has(m)) continue;
      const p = this.beside(m); if (p.no) { this.gone.add(m); continue; }
      goal = p; this.stay += dt;
      if (Math.hypot(p.x - hero.x, p.z - hero.z) < 0.35) { if (this.stay > 14 || (this.at = (this.at || 0) + dt) > 1.4) { this.gone.add(m); this.stay = this.at = 0; } return o; }
      if (this.stay > 25) { this.gone.add(m); this.stay = 0; }
      break;
    }
    if (build.kind === 'boss' && !goal) { goal = build.marks.medallion || { x: 0, z: 0 }; if (Math.hypot(goal.x - hero.x, goal.z - hero.z) < 1.6) return o; }
    if (!goal) return o;
    this.path(goal, true); let { x, z } = this.w;
    if (Math.hypot(hero.x - this.lx, hero.z - this.lz) > 0.4) { this.lx = hero.x; this.lz = hero.z; this.stuck = 0; } else this.stuck += dt;
    if (this.stuck > 1.5) { const a = (this.turn ||= this.r.next() * 6.28); x = Math.sin(a); z = Math.cos(a); if (this.stuck > 2) { this.stuck = 0; this.turn = 0; } }
    this.go(x, z, this.k.patience > 0.6 && director.engaged === 0 && this.close(6) ? 0.44 : 1);
    return o;
  }
  close(r) { const { hero, enemies } = this.ctx; for (const e of enemies) if (e.alive && Math.hypot(e.x - hero.x, e.z - hero.z) < r) return true; return false; }
  go(x, z, s) { this.out.mx = x * s; this.out.my = -z * s; }
}
