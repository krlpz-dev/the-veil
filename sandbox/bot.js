// A hand that plays by itself, for tests and pictures. It only uses what two thumbs can do (walk, draw lines, rest, two touches, swipe)
// and what an eye and an ear can catch: the start of a gesture, the cold glint that says "now", the red one that says "not this one".
import { makeRng } from '../src/core/rng.js';
import { breathOf } from '../src/data/weapons.js';

//  react    seconds between what is shown and what the thumb does about it
//  sees     how often it answers a blow at all          parry   and how often with the blade instead of the feet
//  late     how badly that answer may be timed (s)
//  truth    how often it cares about the distance, the length of its line and the side its weapon wants
//  patience waits for the end of a blow before answering, and keeps some breath for the next one
//  heavy    how often it loads       pace   seconds between two lines of the same combo
export const SKILL = {
  beginner: { react: 0.36, sees: 0.34, parry: 0.35, late: 0.13, truth: 0.12, patience: 0.12, heavy: 0.05, pace: 0.34, spare: 0 },
  decent: { react: 0.27, sees: 0.66, parry: 0.5, late: 0.075, truth: 0.45, patience: 0.5, heavy: 0.1, pace: 0.27, spare: 0.2 },
  expert: { react: 0.21, sees: 0.92, parry: 0.6, late: 0.04, truth: 0.8, patience: 0.85, heavy: 0.14, pace: 0.22, spare: 0.3 },
  // Somebody who knows every blow of every one of them.
  master: { react: 0.17, sees: 0.985, parry: 0.8, late: 0.018, truth: 0.95, patience: 0.98, heavy: 0.14, pace: 0.22, spare: 0.35 },
};
const GOOD = { hand: [0.3, 0.95], sword: [1.2, 2.05], dagger: [0.35, 1.35], spear: [1.8, 2.8], axe: [0.95, 1.85] };     // from chest to skin, where each weapon is at its best
const IDEAL = { hand: 0.6, sword: 1.62, dagger: 0.85, spear: 2.3, axe: 1.4 };                                   // the same for a line of middle length: closer asks for a shorter one
const LOAD = { hand: 1.3, sword: 2.4, dagger: 1.5, spear: 2.8, axe: 1.9 };                                      // where one begins to load: the blow brings its own step
// The tools of the villagers do not reach as far as what they look like. best, middle, load: as above. way: the line that suits them, 'on' towards the other, 'down' to bring it down on him, or a sweep.
const TOOL = {
  serpe: { good: [0.35, 1.2], ideal: 0.8, load: 1.5 }, gourdin: { good: [0.7, 1.75], ideal: 1.25, load: 1.9, way: 'down' }, troncon: { good: [0.3, 1.2], ideal: 0.8, load: 1.5 }, hachette: { good: [0.5, 1.5], ideal: 1.05, load: 1.7 },
  beche: { good: [0.8, 1.85], ideal: 1.35, load: 2.2, way: 'sweep' }, faux: { good: [0.7, 1.85], ideal: 1.35, load: 2.2, way: 'sweep' },
};
const wayOf = (d) => TOOL[d.mesh]?.way || (d.class === 'spear' ? 'on' : d.class === 'dagger' ? 'half' : 'sweep');
const UP = 0.669;

// What the hand has decided, given to the simulated thumbs.
export function obey(s, o) { s.stick(o.mx, o.my); if (o.dodge) s.flick(o.dodge[0], o.dodge[1]); if (o.parry) s.parry(); if (o.load) s.load(); if (o.lower) s.lower(); if (o.line) s.line(o.line[0], o.line[1], o.line[2], o.line[3]); if (o.tap) s.tap(o.tap[0], o.tap[1]); if (o.use >= 0) s.use(o.use); }

export class Bot {
  constructor(game, skill = 'decent', seed = 1, opts = {}) {
    this.g = game; this.ctx = game.ctx; this.k = typeof skill === 'string' ? SKILL[skill] : skill; this.r = makeRng(seed); this.o = { marks: true, flee: false, ...opts };
    this.seen = new WeakMap(); this.wait = 0; this.t = 0; this.along = 0; this.ax = this.az = 0; this.build = null; this.stuck = 0; this.hold = 0; this.side = 1; this.v = { x: 0, z: 0 }; this.w = { x: 0, z: 0 };
    this.way = 1; this.combo = 0; this.stroke = [0, 0, 0, 0]; this.out = { mx: 0, my: 0, line: null, load: false, lower: false, parry: false, dodge: null, tap: null, use: -1 }; this.asked = new WeakSet();
  }

  // Decides what the hand does during the next picture.
  think(dt) {
    const { hero, build } = this.ctx, o = this.out, run = this.g.run;
    o.mx = o.my = 0; o.line = o.dodge = o.tap = null; o.load = o.lower = o.parry = false; o.use = -1; this.t += dt; this.wait -= dt;
    if (run.fires?.sat?.t > 3) o.my = this.t % 0.6 > 0.3 ? 1 : 0;                  // by a fire, until he has all of it back
    if (!run.playing || !hero.alive || !build) { if (this.hold > 0) { this.hold = 0; o.lower = true; } return o; }          // a finger always leaves the glass in the end
    if (build !== this.build) this.enter(build);
    if (run.eyeOpen) { if (this.calm === undefined) this.calm = this.r.chance(this.k.patience); if (this.calm) { if (this.hold > 0) { this.hold = 0; o.lower = true; } return o; } } else this.calm = undefined;

    let foe = null, fd = 1e9, danger = null; this.soon = 9;
    for (const e of this.ctx.enemies) {
      if (!e.alive || e.hidden) continue;
      const dx = e.x - hero.x, dz = e.z - hero.z, d = Math.hypot(dx, dz) - e.radius;
      if ((e.awake || (d < 2.2 && !e.spawn?.still)) && d < fd && !e.def.trails && !(e.ward && !e.awake)) { fd = d; foe = e; }                                   // nobody can kill the one who trails, nor touch the one who kneels: one walks away from them, and still gets out of the way of a hand
      const s = this.watch(e, dt); if (s && d < e.blow.move.reach + 0.75) this.soon = Math.min(this.soon, s.left);
      if (s && s.will && d < e.blow.move.reach + 0.75 && s.left < (s.blade ? s.when : s.when + 0.05) && (!danger || s.left < danger.left)) danger = { e, left: s.left, dx, dz, s };
    }
    const q = run.wrath?.due(hero); if (q) {                                       // what comes from the ground or from above (src/game/wrath.js): no blade stops it, one has to be somewhere else
      let s = this.seen.get(q.o); if (!s) { const k = this.k; s = { t: 0, will: this.r.chance(k.sees), blade: false, when: 0.1 + (this.r.next() + this.r.next() - 1) * k.late * 1.6 }; this.seen.set(q.o, s); } s.t += dt; if (q.left > 0.45 && !s.will && q.o.kind === 'turns') s.will = this.r.chance(this.k.sees);
      this.soon = Math.min(this.soon, q.left); if (s.will && s.t > this.k.react && q.left < s.when && (!danger || q.left < danger.left)) danger = { left: q.left, dx: q.x - hero.x, dz: q.z - hero.z, s };
    }
    if (danger && hero.phase !== 'dodge' && hero.phase !== 'parry' && !hero.winded && hero.breath > 0) {
      danger.s.will = false;                                                     // one answer for each blow
      if (danger.s.blade) { o.parry = true; this.hold = 0; this.wait = this.k.react * 0.8; this.combo = 0; } else this.escape(danger);
      return o;
    }
    if (this.hold <= 0 && this.cure(fd)) return o;
    if (foe && fd < 7 && !(this.o.flee && fd > 2)) return this.fight(dt, foe, fd);
    if (this.hold > 0) { this.hold = 0; o.lower = true; }
    return this.travel(dt);
  }

  // Whoever is hurt drinks what he has. The wise ones make sure first that nobody is near enough to punish it.
  cure(fd) {
    const { hero, things } = this.ctx; if (hero.phase !== 'free' || hero.auto || hero.cures.length || hero.light > 0.6 || fd < (this.k.patience > 0.6 ? 6.5 : 3.5) || this.t < (this.sip || 0)) return false;
    for (let i = 0; i < 3; i++) if (things?.get('quick' + i)?.kind === 'item') { this.sip = this.t + 3; this.out.use = i; return true; }
    return false;
  }

  // What the eye has understood of this blow so far. Nothing before the reaction time has gone by. left: seconds before it touches.
  watch(e, dt) {
    const b = e.blow;
    if (!b || b.stage === 'recover') { this.seen.delete(e); return null; }
    let s = this.seen.get(e);
    if (!s || s.serial !== b.serial) { const k = this.k; s = { serial: b.serial, t: 0, will: this.r.chance(k.sees), blade: !b.move.wild && this.r.chance(k.parry), when: 0.11 + (this.r.next() + this.r.next() - 1) * k.late * 1.6, left: 9 }; this.seen.set(e, s); }
    s.t += dt; s.left = Math.max(0, e.due);
    return s.t > this.k.react ? s : null;
  }

  // Sideways when one knows, otherwise away and to the side.
  escape({ dx, dz }) {
    const l = Math.hypot(dx, dz) || 1, x = dx / l, z = dz / l, s = this.r.chance(0.5) ? 1 : -1, c = this.r.chance(this.k.truth) ? 0.05 : -0.5, k = Math.sqrt(1 - c * c) * s;
    this.out.dodge = [x * c - z * k, -(z * c + x * k)]; this.hold = 0; this.wait = 0.08;
  }

  fight(dt, foe, d) {
    const { hero } = this.ctx, o = this.out, k = this.k, dx = foe.x - hero.x, dz = foe.z - hero.z, l = Math.hypot(dx, dz) || 1, cls = hero.weaponDef.class, own = TOOL[hero.weaponDef.mesh], good = own?.good || GOOD[cls], load = own?.load ?? LOAD[cls], lies = foe.low && hero.weaponDef.truth?.type === 'low';
    if (this.pickT === undefined || (this.pickT -= dt) < 0) { this.pickT = 0.7; this.exact = this.r.chance(k.truth); this.wise = this.r.chance(k.patience); this.big = this.r.chance(k.heavy); if (this.r.chance(0.3)) this.side = -this.side; }
    const lo = this.exact ? good[0] : Math.min(good[0], 0.5), hi = this.exact ? good[1] : good[1] + 0.08, open = foe.opened > 0 || lies;
    if (this.hold > 0) { this.hold += dt; if (this.hold > 0.9 || d < hi + 0.15 && this.hold > 0.55) { this.hold = 0; this.big = false; this.wait = 0.5; this.trace(foe, dx, dz, d, true); } else if (d > hi + 0.25 && this.hold > 0.5) this.go(dx / l, dz / l, 0.42); return o; }
    const busy = foe.phase === 'wind' || foe.phase === 'hit', risky = (busy || this.soon < 0.5) && this.wise && !(open && this.soon > 0.35), short = !open && hero.breath < k.spare + 0.02;
    if ((risky || short && busy) && d < 3) { this.go(-dx / l * 0.7 - dz / l * 0.7 * this.side, -dz / l * 0.7 + dx / l * 0.7 * this.side, 0.44); return o; }        // keeps his distance and waits for the end of it
    if (this.big && !busy && !short && hero.phase === 'free' && this.wait <= 0 && d < load && d > lo) { o.load = true; this.hold = 0.01; return o; }
    if (d > hi) { const s = d > hi + 1.2 ? 1 : 0.44; this.path(foe, d > 3); this.go(this.w.x, this.w.z, s); } else if (d < lo && foe.phase !== 'recover' && !open) this.go(-dx / l, -dz / l, 0.42);
    if (d <= hi + 0.1 && this.wait <= 0 && !hero.winded && !short && hero.waiting < 2) {
      this.trace(foe, dx, dz, d, false); this.combo++;
      const stop = !open && this.combo >= 2 + (this.r.next() * 3 | 0);           // after two, three or four lines the hand looks again
      this.wait = stop ? 0.45 + this.r.next() * 0.3 * (1.3 - k.truth) : k.pace + this.r.next() * 0.1; if (stop) this.combo = 0;
    } else if (d > hi + 0.6) this.combo = 0;
    return o;
  }
  // One side, then the other. The length is chosen for the distance by those who know, at random by the others.
  trace(foe, dx, dz, d, loaded) {
    const { hero, input } = this.ctx, k = this.k, w = hero.weaponDef, ideal = TOOL[w.mesh]?.ideal ?? IDEAL[w.class], l = Math.hypot(dx, dz) || 1, s = this.stroke, u = input.unit || 1; let x, y, way = wayOf(w); if (foe.low && w.truth?.type === 'low') way = 'down'; else if (way === 'half') way = this.exact && this.r.chance(0.5) ? 'on' : 'sweep';
    if (this.exact && way !== 'sweep') { const f = way === 'down' ? -1 : 1; x = (f * dx) / l; y = (-f * dz) / l * UP; } else { this.way = -this.way; const a = (this.r.next() - 0.5) * 0.9; x = this.way * Math.cos(a); y = Math.sin(a); if (Math.abs(dx) > Math.abs(dz) * 1.6) { const t = x; x = y; y = t; } }
    let amp = this.exact ? 0.5 + (d - ideal) * 0.95 + (this.r.next() - 0.5) * 0.24 : 0.5 + (d - ideal + 0.1) * 0.6 + (this.r.next() - 0.5) * 0.8;      // everybody feels that further asks for longer, few know how much
    amp = Math.max(0, Math.min(1, amp));
    if (this.wise && !loaded) while (amp > 0.1 && breathOf(hero.weaponDef, amp, false) > hero.breath + 0.03) amp -= 0.1;
    s[0] = x; s[1] = y; s[2] = (30 + 160 * amp) * u; s[3] = 60 + 110 * amp; this.out.line = s;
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
    // He has just come out of the hole beside the way, and the shortest way on may lead over its edge: he goes round it, or he would never stop falling into it.
    const { world, kit } = this.ctx, hole = (this.hole = (this.ctx.run?.node?.again && build.exits.find((e) => e.trail)) || null); this.land = hole ? kit.makeWorld({ ...build, solids: [...world.solids, { type: 'circle', x: hole.x, z: hole.z, r: hole.r - 0.25, h: 1 }] }) : world;
    this.build = build; this.flow = new kit.Flow(this.land); this.open = this.ctx.world.solids.reduce((n, q) => n + (q.off ? 1 : 0), 0); this.stuck = 0; this.gone = new Set(); this.place = 0; this.lx = this.ctx.hero.x; this.lz = this.ctx.hero.z; this.near = new Map();
    const ways = build.exits.filter((e) => !e.trail || !this.ctx.run?.node?.again); this.exit = ways.length ? this.r.pick(ways) : null; this.stay = 0;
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
    const open = this.ctx.world.solids.reduce((n, q) => n + (q.off ? 1 : 0), 0); if (open !== this.open) { this.open = open; if (this.hole) this.ctx.world.solids.forEach((q, i) => { this.land.solids[i].off = q.off; }); this.flow.refresh(); }           // a door has opened, something has been broken: he sees it
    let goal = this.exit;
    // Two out of three of the dead who lie on his way are touched.
    if (this.o.marks && director.engaged === 0 && !hero.auto && hero.phase === 'free') for (const m of run.marks.dead()) { const p = run.marks.lies(m); if (this.asked.has(m) || Math.hypot(p.x - hero.x, p.z - hero.z) > 2.5) continue; this.asked.add(m); if (this.r.chance(0.34)) continue; const q = this.ctx.stage.toScreen({ x: p.x, y: 0.25, z: p.z }); o.tap = [q.x, q.y]; this.wait = 0.8; return o; }
    if (hero.auto) return o;
    if (this.o.marks) for (const m of run.marks.list) {
      if (m.done || m.waits || this.gone.has(m)) continue;
      const p = this.beside(m); if (p.no || (this.hole && Math.hypot(p.x - this.hole.x, p.z - this.hole.z) < this.hole.r + 0.1)) { this.gone.add(m); continue; }
      goal = p; this.stay += dt;
      if (Math.hypot(p.x - hero.x, p.z - hero.z) < 0.35) { if (this.stay > 14 || (this.at = (this.at || 0) + dt) > 1.4) { this.gone.add(m); this.stay = this.at = 0; } return o; }
      if (this.stay > 25) { this.gone.add(m); this.stay = 0; }
      break;
    }
    // A house of the town is between him and the way out, and it is shut (src/game/doors.js): he pushes back the piece of wood that is on that side.
    const house = goal && goal === this.exit && director.engaged === 0 && run.quests?.parts?.find((q) => q.doors?.length); if (house && house.doors.some((q) => q.state === 'shut')) {
      this.flow.target(goal.x, goal.z); const far = (q) => this.flow.dist(q.x, q.z + q.side), inside = house.within(hero), out = house.doors.reduce((a, b) => (far(b) < far(a) ? b : a)), o = inside ? out : Number.isFinite(this.flow.dist(hero.x, hero.z)) ? null : house.doors.find((q) => q !== out && q.state === 'shut') || out;
      if (o?.state === 'shut') { goal = o.mark; if (!goal.away) { this.go(0, Math.sign(goal.z - o.z), 1); return this.out; } if (Math.hypot(goal.x - hero.x, goal.z - hero.z) < 0.35) return this.out; }          // whoever has just touched it steps back first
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
