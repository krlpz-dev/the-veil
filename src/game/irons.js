import { SEG, J } from '../anim/skeleton.js';
import { Irons as Chain } from '../gfx/irons.js';
import { clamp } from '../core/mathx.js';
import { bites } from '../data/crowd.js';

// The two who are chained together (src/game/ai/enchaine.js). Whoever put them there, spawn.irons says which two belong together, and spawn.wrist which arm of each.
// The chain is as long as it is: whoever goes further takes the other one with him. They do not agree: now and then one of them pulls, and the other one loses his feet.
// They agree on one thing. They walk apart, the chain comes up between them, and they run: whoever is in front of it is thrown on the ground. One step to the side, past either of them, and it goes by.
// Kill one, and the other has to draw him behind him. Take off the arm that wears the iron, and the other is free.
const LONG = 2.35, APART = 1.02, BEFORE = 1.95, KNEE = 0.42;                     // metres: the chain; how far to each side of him, and in front of him, they stand before they run; how high it touches him
const NEAR = [1.2, 4.2], WALKS = 2.4, WAITS = 1.4, TAUT = 0.85, LOCKS = 0.36, RUNS = 1.2, THIN = 0.13;        // metres; seconds: to get there, to be allowed to; how long one sees it coming, the last part of it with nothing that will change; how long they run; metres
const FIRST = [1.2, 2.6], AGAIN = [4.5, 7.5], QUARREL = [4, 8], OUT = 0.5, MISSED = 0.85, PULLS = 2.6, STUCK = 1.4;      // seconds, seconds, seconds; how long the one who is pulled is out of it, and both of them when it has touched nothing; m/s; seconds until the chain passes over what holds it
const REAP = { name: 'reap', clip: 'charge', bite: 0.3, dmg: 0, stop: 0.08, knock: true, wild: true };
const BIT = (s) => 1 << s;

export class Irons {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.pairs = []; }
  dispose() { this.clear(); }
  clear() { for (const p of this.pairs) p.remove(); this.pairs.length = 0; }
  enter() { this.clear(); }
  // Those who have come in since, both of them, find one another here.
  finds() {
    const { enemies } = this.ctx; for (const a of enemies) {
      if (!a.spawn.irons || a.pair || a.spawn.wrist !== 'R' || !a.alive) continue; const b = enemies.find((o) => o !== a && o.alive && !o.pair && o.spawn.irons === a.spawn.irons && o.spawn.wrist === 'L'); if (b) this.pairs.push(new Pair(this.ctx, a, b));
    }
  }
  update(dt) { this.finds(); for (const p of this.pairs) p.update(dt); if (this.pairs.some((p) => p.gone)) this.pairs = this.pairs.filter((p) => !p.gone || p.remove()); }
}

class Pair {
  constructor(ctx, a, b) {
    this.ctx = ctx; this.two = [a, b]; this.rng = a.rng.fork ? a.rng.fork() : a.rng; this.state = 'idle'; this.t = 0; this.wait = this.rng.range(...FIRST); this.row = this.rng.range(...QUARREL); this.yaw = 0; this.held = 0; this.slack = false; this.heard = 0; this.home = this.two.map((e) => ({ x: e.x, z: e.z })); this.mood = 0; this.leads = 0; this.cut = null;
    for (const e of this.two) { e.pair = this; e.brain.pair = this; } const m = a.body.weapons?.small?.material; this.chain = m && ctx.stage?.scene ? new Chain(ctx.stage.scene, m, LONG) : null;
  }
  remove() { this.chain?.remove(); this.chain = null; for (const e of this.two) { if (e.pair === this) e.pair = null; if (e.brain?.pair === this) e.brain.pair = null; } return false; }
  other(e) { return this.two[e === this.two[0] ? 1 : 0]; }
  // Whether his arm still wears it.
  wears(e) { const s = e === this.two[0] ? BIT(SEG.armR) | BIT(SEG.foreR) : BIT(SEG.armL) | BIT(SEG.foreL); return !(e.missing & s) && !e.gone && !e.body.erased; }
  get tied() { return !this.cut && this.two.every((e) => this.wears(e)); }
  hauls(e) { return this.tied && e.alive && !this.other(e).alive; }
  // Where the iron is on him, and which way his forearm goes.
  wrist(e) {
    if (!this.wears(e)) return null; const p = e.body.pos, [h, f] = e === this.two[0] ? [J.RightHand, J.RightForeArm] : [J.LeftHand, J.LeftForeArm]; if (!p) return { p: [e.x, 0.85, e.z], d: [0, -1, 0] };
    const d = [0, 1, 2].map((j) => p[h * 3 + j] - p[f * 3 + j]), l = Math.hypot(...d) || 1; return { p: [0, 1, 2].map((j) => p[h * 3 + j] - (d[j] / l) * 0.015), d: d.map((v) => v / l) };
  }
  says(gain, rate = 1) { const [a] = this.two, { audio } = this.ctx; audio?.stuff?.('links', { dur: 0.4, gain, rate, ...a.director.from(a) }); }

  update(dt) {
    const [a, b] = this.two; this.t += dt;
    if (dt > 0) {
      if (this.tied) { this.holds(dt); if (a.alive && b.alive) this.thinks(dt); else this.breaks(); } else if (!this.cut) this.parts();
    }
    this.draws(dt); if (!this.two.some((e) => this.ctx.enemies.includes(e))) this.gone = true;                                  // the place is behind him, and they are in it
  }
  draws(dt) { const { chain } = this; if (!chain) return; const l = this.two.map((e) => this.wrist(e)); chain.mesh.visible = !!(l[0] || l[1]) && this.two.some((e) => e.body.group?.visible !== false); if (l[0] || l[1]) chain.step(l[0], l[1], dt); }
  // An arm has gone, and the iron with it.
  parts() { this.cut = this.two.find((e) => !this.wears(e)) || this.two[0]; this.breaks(); this.lets(); this.says(0.7, 0.8); }
  lets() { const n = this.nailed; if (n && n.body.rag?.rig.nail === this.nail) n.body.rag.loosen(); this.nailed = this.nail = null; }

  // ---- it is as long as it is ------------------------------------------------------------------------------------------
  holds(dt) {
    const [a, b] = this.two, x = b.x - a.x, z = b.z - a.z, dead = this.two.find((e) => !e.alive); if (dead) { this.trails(dead, this.other(dead), dt); return; }
    const d = Math.hypot(x, z) || 0.01, over = d - LONG * 0.95; if (over <= 0) { this.held = 0; if (over < -0.4) this.slack = false; return; }
    if (this.slack) return; this.held += dt; if (this.held > STUCK && over > 0.25) { this.slack = true; return; }                       // a wall between the two of them: nobody is held for ever by what one cannot see
    const v = Math.min(over, PULLS * dt * 2), one = [a, b].filter((e) => !e.strings && !e.low && !e.drawn); for (const e of one) this.moves(e, (e === a ? x : -x) / d, (e === a ? z : -z) / d, v / one.length);
    if (over > 0.08 && this.t - this.heard > 0.9) { this.heard = this.t; this.says(0.35, 0.9 + 0.2 * this.rng.next()); }
  }
  moves(e, x, z, v) { const m = e.kit.moveCircle(e.x, e.z, e.radius, x * v, z * v, this.ctx.world, {}); e.x = m.x; e.z = m.z; const out = e.mx * x + e.mz * z; if (out < 0) { e.mx -= x * out; e.mz -= z * out; } }
  // The one who is dead comes by his wrist.
  trails(dead, e, dt) {
    const { rag } = dead.body, w = this.wrist(dead); if (!w || !e.alive) return; const x = e.x - w.p[0], z = e.z - w.p[2], d = Math.hypot(x, z) || 0.01; if (w.p[1] < -1.5) { this.cut = dead; this.lets(); return; }
    const far = LONG * 0.9; if (d < far - 0.12 || !rag) { this.lets(); return; } if (rag.rig.nail && rag.rig.nail !== this.nail) return;                     // somebody's blade has him
    if (!this.nail) { const s = dead === this.two[0] ? SEG.foreR : SEG.foreL; if (!rag.nail(s, w.p[0], w.p[1], w.p[2], [w.p[0], 0.3, w.p[2]], 4)) return; this.nail = rag.rig.nail; this.nailed = dead; }
    const k = (d - far + 0.6) / d; this.nail.to = [w.p[0] + x * k, clamp(0.2 + d * 0.05, 0.15, 0.4), w.p[2] + z * k]; rag.wake(); if (d > far + 0.3 && !e.strings) this.moves(e, -x / d, -z / d, Math.min(d - far - 0.3, PULLS * dt));
    if (this.t - this.heard > 1.1) { this.heard = this.t; this.says(0.3, 0.7); }
  }

  // ---- they do not agree -----------------------------------------------------------------------------------------------
  able(e) { return e.alive && !e.strings && e.aware && e.phase === 'free' && !e.blow && !e.act && !(e.hold > 0) && !(e.fright > 0) && !(e.doom > 0) && !(e.astray > 0) && !(e.nailed > 0) && !e.frozen && !e.against && !e.hunts && e.legs === 2 && !e.low; }
  // Before they have seen anybody: one goes his way, then the other.
  strays(e, dt) {
    if (e === this.two[0]) this.mood -= dt; if (this.mood <= 0) { this.mood = this.rng.range(2.5, 5); this.leads ^= 1; const l = this.two[this.leads], a = this.rng.range(0, 6.283); this.off = { x: Math.sin(a) * 1.5, z: Math.cos(a) * 1.5 }; if (l.far < 14) this.says(0.3, 1.1); }
    const i = this.two.indexOf(e), h = this.home[i]; return i === this.leads ? { x: h.x + this.off.x, z: h.z + this.off.z } : null;
  }
  thinks(dt) {
    const [a, b] = this.two, { hero, director, stage } = this.ctx; if (a.aware !== b.aware && !a.strings && !b.strings) { const e = a.aware ? b : a; if (e.now - this.other(e).noticedAt > 0.25) e.notice(); return; }
    if (this.state === 'idle') {
      this.wait -= dt; this.row -= dt; const both = this.able(a) && this.able(b); if (!both || !hero.alive) return; const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2, d = Math.hypot(hero.x - mx, hero.z - mz);
      if (this.row <= 0 && Math.min(a.d, b.d) > 2) { this.row = this.rng.range(...QUARREL); const e = this.rng.chance(0.5) ? a : b, o = this.other(e), x = o.x - e.x, z = o.z - e.z; e.stagger(OUT); e.shove(x, z, 2.2); this.says(0.6); return; }
      if (this.wait <= 0 && d > NEAR[0] && d < NEAR[1] && a.los && b.los && hero.phase !== 'down') this.goes('spreads'); return;
    }
    if (!(this.able(a) && this.able(b)) || !hero.alive) { this.breaks(); return; }
    if (this.state === 'spreads') {
      const there = this.two.every((e) => { const p = this.spot(e); return Math.hypot(p.x - e.x, p.z - e.z) < 0.4; }); if (!there && this.t < WALKS) { this.asks = 0; return; } const wide = Math.hypot(a.x - b.x, a.z - b.z);
      if ((this.asks = (this.asks || 0) + dt) > WAITS || wide < 1.3) { this.breaks(1.5); return; } if (!director.may(a, TAUT)) return; this.aims(); this.goes('taut'); this.says(0.9, 1.15); director.voice(a, 'attack'); for (const e of this.two) e.flareT = Math.max(e.flareT, 0.3);
    } else if (this.state === 'taut') {
      if (this.t < TAUT - LOCKS) this.aims(); else if (!this.flares) { this.flares = true; for (const e of this.two) e.flareT = LOCKS + 0.2; } if (this.t >= TAUT) { this.goes('sweeps'); this.done = false; this.passed = null; director.voice(b, 'attack'); this.says(0.8, 0.95); }
    } else if (this.state === 'sweeps') {
      if (this.touches(hero) && !this.done) this.reaps(hero); for (const o of this.ctx.net?.there || []) if (o.alive && this.touches(o) && this.passed !== o) { this.passed = o; this.ctx.net.strike(a, o, this.contact(o), { move: this.blow }); }
      if (stage?.fx?.dust && this.t % 0.3 < dt) stage.fx.dust({ x: (a.x + b.x) / 2, y: 0.04, z: (a.z + b.z) / 2 }, 0.4, 3);
      if (this.t > RUNS) { const hit = this.done === 'laid' || this.passed; this.breaks(); if (!hit) for (const e of this.two) { e.stagger(MISSED); e.opened = MISSED; } }          // what they ran for is not there, and the chain takes them both
    }
  }
  get blow() { const [a] = this.two; return { ...REAP, bite: bites(a.type, a.others, REAP.bite) }; }
  goes(state) { this.state = state; this.t = 0; this.flares = false; for (const e of this.two) e.brain.go(state); }
  // They were going to, and they are not any more.
  breaks(wait = 0) {
    if (this.state === 'idle') return; const [a] = this.two; this.state = 'idle'; this.t = 0; this.heard = 0; this.wait = wait || this.rng.range(...AGAIN); this.asks = 0; a.director.release(a); for (const e of this.two) if (e.alive && e.brain.together) { e.stop(); e.brain.go('hunt'); }
  }
  // The place of each: on his side of the line that goes to him, and in front of him.
  spot(e) {
    const { hero } = this.ctx, [a, b] = this.two, x = hero.x - (a.x + b.x) / 2, z = hero.z - (a.z + b.z) / 2, l = Math.hypot(x, z) || 1, ux = x / l, uz = z / l, s = (a.x - b.x) * uz - (a.z - b.z) * ux > 0 ? 1 : -1, k = e === a ? s : -s; return { x: hero.x - ux * BEFORE + uz * APART * k, z: hero.z - uz * BEFORE - ux * APART * k };
  }
  aims() { const { hero } = this.ctx, [a, b] = this.two; this.yaw = Math.atan2(hero.x - (a.x + b.x) / 2, hero.z - (a.z + b.z) / 2); }
  touches(h) { const [a, b] = this.two, x = b.x - a.x, z = b.z - a.z, l = x * x + z * z || 1, k = clamp(((h.x - a.x) * x + (h.z - a.z) * z) / l); return Math.hypot(h.x - a.x - x * k, h.z - a.z - z * k) < (h.radius || 0.3) + THIN; }
  contact(h) { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { target: h, seg: SEG.shinR, t: 0.5, along: 0.4, u: 1, order: 0, edge: 'body', weapon: false, waist: false, level: 0, strike: null, speed: 5, point: { x: h.x - s * 0.15, y: KNEE, z: h.z - c * 0.15 }, vel: { x: s * 5, y: 0, z: c * 5 } }; }
  reaps(h) {
    const [a] = this.two, r = a.kit.applyHit(a, h, this.contact(h), this.blow, null, h.mods || {}); this.done = r && r.kind === 'dodge' ? 'over' : 'laid'; if (this.done === 'laid') this.says(1, 0.7);
  }
}
