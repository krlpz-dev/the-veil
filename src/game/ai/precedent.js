import { MOVES, WEAPONS, armOf, heft } from '../../data/weapons.js';
import { heavyOf } from '../../actors/player.js';
import { SEG } from '../../anim/skeleton.js';
import { RISES } from '../../anim/seat.js';
import { clamp, lerp, wrapPi } from '../../core/mathx.js';
import { STEP, pace, takeStep, wayOf } from '../../anim/steps.js';
import { Brain } from './brain.js';
import { Greats } from './greats.js';

// Somebody one has been. He sits on what he had, he looks at you, and he holds the one thing he has left. He lets you pass, unless you take it or strike him (game/former.js). Then he walks when you walk and waits when you wait, and he does not make a sound.
// He knows what you know, and he fights the way his hands were used to: which way his blows go, how often he draws one all the way back, whether he steps aside or puts steel in the way, whether he waits (game/manner.js).
// reach: of what goes straight ahead or falls. less: how much shorter what goes round him is.
const HAND = { sword: { reach: 1.65, ideal: 2.9, less: 0 }, dagger: { reach: 1.05, ideal: 2.4, less: 0.12 }, spear: { reach: 2.35, ideal: 3.6, less: 0.45 }, axe: { reach: 1.5, ideal: 2.8, less: 0 }, hand: { reach: 0.95, ideal: 2.2, less: 0.25 } };
const CLIPS = { left: 'light1', right: 'light2', down: 'chop', up: 'rise' };
// Somebody who did not live long enough to have a way of his own.
const ANY = { ways: { left: 0.42, right: 0.3, ahead: 0.28 }, load: 0.2, step: 0.48, parry: 0, rush: 0.4 };
const LONG = { reach: 1.28, ideal: 1.18, step: 1.25, wind: 1.12 };             // what the void has pulled on goes further, and later
const SEAT = { looks: 11, side: 1.9, long: 7.5 };                              // metres from where his eyes do not leave you, and how far round they go; metres from where one knows him
const SPENT = 0.9;                                                             // how deep his blows go, of what they would be in the hands of somebody else
const GUARD = { up: 0.42, open: 0.3 };                                         // seconds the steel is there, seconds he is late after it
const ROLL = { ...STEP, safe0: 0, safe1: 0.2 };

// Once in a while he goes through where you are (greats.js). She does it better, and twice.
const BOOKS = {
  precedent: { home: 'mirror', likes: { rushes: [2.4, 6.5, [1, 1, 1]] }, between: [[5, 8], [5, 8], [5, 8]], links: [0, 0, 0], most: [1, 1, 1], bite: 0.6 },
  dueliste: { home: 'mirror', likes: { rushes: [2, 7, [1, 1, 1]] }, again: ['rushes'], between: [[3.8, 6], [3.8, 6], [3.8, 6]], links: [0.5, 0.5, 0.5], most: [2, 2, 2], bite: 0.7 },
};

export class Precedent extends Brain {
  constructor(e) {
    super(e);
    this.home = 'mirror'; if (!WEAPONS[e.weapon]) e.weapon = null;
    const def = this.def = armOf(e.weapon), far = !!(e.spawn.void && e.def.far), L = far ? LONG : ONE, H = HAND[def.class], hand = this.hand = { reach: H.reach * L.reach, ideal: H.ideal * L.ideal };
    const h = this.how = habits(e.spawn.manner, def), w = heft(def), blow = (m, o) => ({ ...m, reach: hand.reach, near: 0, far: hand.reach + m.step * L.step, step: m.step * L.step, dmg: def.dmg, ...(e.weapon ? null : { hands: 'both' }), ...o });
    const worn = e.type === 'precedent' && !e.spawn.own ? SPENT : 1, claw = (e.claws ||= e.blows.claw); e.blows = { claw: { ...claw, clip: 'stab1', bite: claw.bite * worn }, load: blow(heavyOf(def.heavy, def.class), { bite: 0.5 * worn, tell: 0.26, wind: 0.62 * L.wind }) };
    for (const way in h.ways) {
      const m = MOVES[CLIPS[way] || def.ahead], b = e.blows[way] = blow(m, { bite: lerp(0.32, 0.42, w) * worn, tell: 0.18, wind: Math.max(0.32, m.wind + lerp(0.1, 0.16, w)) * L.wind });
      if (way === 'left' || way === 'right' || way === 'up') { b.reach -= H.less; b.far -= H.less; }
    }
    this.fists = !e.weapon; hand.ideal *= lerp(1.1, 0.88, h.rush);
    const a = e.body.anim; a.kit = def.class; a.carry?.(true, false);
    this.still = 0; this.chain = 0; this.last = ''; this.want = ''; this.rollIn = this.guardIn = 0; this.rx = this.rz = 0; this.seen = ''; this.metAt = 0; this.met = false; this.patience = 2; this.told = false;
    if (e.spawn.pose === 'seat' && !e.aware) { this.state = 'seated'; e.baits = true; }
    this.greats = BOOKS[e.type] && !e.spawn.own && !this.fists ? new Greats(this, BOOKS[e.type]) : null; if (this.greats) this.greats.next = 4;
  }

  // Whom he fights: you, or somebody else (Enemy.rival).
  get foe() { return this.e.against || this.ctx.hero; }

  // --- before
  // Both feet on the ground, what he had under him. He does not move, he does not breathe. Only his eyes follow you, for as long as you are there.
  seated() {
    const e = this.e, near = this.ctx.hero.alive && e.los && e.d < SEAT.looks; e.stop(); e.pose((e.gift ? 'gift_' : 'gaze_') + this.def.class);
    if (near && Math.abs(e.off) < SEAT.side) e.watch(); else e.rest(); e.eyesTo = near ? 0.9 : 0.35;
    if (!this.told && e.d < SEAT.long && e.los && e.director.visible(e, 0.12)) { this.told = true; this.ctx.bus.emit('former', { who: e }); }
  }
  dormant() {
    const e = this.e; if (e.baits) { this.state = 'seated'; this.seated(); return; }          // something else has shaken him
    e.stop();
    if (e.d < 8 && e.los) { e.watch(); e.faceHero(0.4); }
    if (e.d < 6.5 && e.los && (this.t > 1.2 || e.d < 3.5)) e.notice();
  }
  // His feet are where they will be: he does not turn before he stands on them.
  noticed() {
    const e = this.e; if (this.state !== 'seated') { this.go('mirror'); return; }
    e.gesture('ungaze_' + this.def.class, RISES, { at: 1.15, fn: () => { if (e.act) e.act.face = 0.6; }, then: 'mirror' });
  }

  // --- the other side of the glass
  // Has he still got what he fights with?
  get whole() { const e = this.e; return this.fists ? e.hasR && e.hasL : e.armed; }
  get far() { return this.hand.reach + 0.55; }
  // Neither of you is made of iron: after half a minute he waits less, and he is less often out of the way.
  get worn() { return clamp((this.e.now - this.e.noticedAt - 7) / 25); }
  on_mirror() { this.patience = lerp(3.2, 1.1, this.how.rush) * this.rng.range(0.8, 1.3) * (1 - 0.5 * this.worn); }
  mirror(dt) {
    const e = this.e, h = this.foe, I = this.hand.ideal, { rush } = this.how; this.cool(dt);
    if (!this.whole) { this.bare(dt); return; }
    if (this.greats && !e.against && this.greats.tick(dt)) return;
    e.watch();
    const ux = e.dx / e.d, uz = e.dz / e.d, along = h.vx * ux + h.vz * uz, ax = h.vx - along * ux, az = h.vz - along * uz;
    const err = clamp((e.d - I) * 1.1, -1, 1);
    const x = ax * 0.95 + ux * (-along * 0.6 + err * 1.8), z = az * 0.95 + uz * (-along * 0.6 + err * 1.8);
    const v = Math.hypot(x, z), top = e.def.run;
    if (v > 0.12) e.run(this.round(Math.atan2(x, z), dt), Math.min(v, top)); else e.stop();
    e.faceHero();
    const calm = Math.hypot(h.vx, h.vz) < 0.6 && h.phase === 'free';
    this.still = calm ? this.still + dt : 0;
    if (this.read()) return;
    // You come at him: he goes first.
    if (e.closing > 1.3 && e.now > this.metAt && Math.abs(e.off) < 0.5) {
      const d = e.d - e.closing * 0.4;
      if (d < this.far - 0.25 && e.d < this.far + 2.2) { this.metAt = e.now + this.rng.range(0.5, 1.1); if (this.rng.chance(lerp(0.4, 0.8, rush))) { this.strike(0); return; } }
    }
    // You wait: how long he bears it is how long you used to.
    if (this.still > lerp(1.05, 0.35, rush) * (0.8 + 0.5 * this.nerve) * (1 - 0.4 * this.worn) && e.d < I + 0.9) { this.strike(); return; }
    if (this.t > this.patience) this.strike();
  }
  cool(dt) { this.rollIn -= dt; this.guardIn -= dt; }
  // What you have just begun, or just finished.
  read() {
    const e = this.e, h = this.foe, was = this.seen; if (h.phase === was) return false;
    this.seen = h.phase;
    if (h.phase === 'wind' && e.d < 2.7) { if (this.fend(h.loading)) return true; if (this.rng.chance(0.45)) return this.strike(0); }
    if (h.phase === 'recover' && e.d < this.far + 0.5 && this.rng.chance(0.7)) return this.strike(this.how.load + 0.2);
    if (h.phase === 'use' && this.rng.chance(0.85)) return this.strike(0.5);                                                     // he knows what is in the flask
    if (was === 'dodge' && e.d < this.far + 0.7 && this.rng.chance(0.4)) return this.strike(0);
    return false;
  }
  // Your blow is on its way. One that falls with all of your weight, no steel stops: he knows that too.
  fend(loaded) {
    const { step, parry } = this.how, all = step + parry;
    if (!this.rng.chance(clamp(0.25 + 0.9 * all, 0.25, 0.85) * (loaded ? 0.6 : 1) * (1 - 0.4 * this.worn))) return false;
    if (!loaded && this.whole && this.guardIn <= 0 && this.rng.chance(all > 0 ? parry / all : 0)) { this.go('raise', this.rng.range(0.02, 0.1)); return true; }
    if (this.rollIn > 0) return false; this.go('slip', this.rng.range(0.04, 0.13)); return true;
  }

  // --- his blows
  // Which way the next one goes. Two in a row on the same side are for those who knew nothing else.
  pick() {
    const w = this.how.ways, k = {}; let s = 0; for (const id in w) s += k[id] = w[id] * (id === this.last && w[id] < 0.75 ? 0.15 : 1);
    let u = this.rng.next() * s, last = ''; for (const id in k) { last = id; if ((u -= k[id]) <= 0) break; } return last;
  }
  // load: the chance that this one is drawn all the way back.
  strike(load = clamp(this.how.load, 0.08, 0.7)) {
    if (!this.whole) { if (this.state !== 'mirror') this.go('mirror'); return false; }
    this.still = 0; this.chain = 0; return this.give(this.rng.chance(load) ? 'load' : this.pick());
  }
  give(id, k = 1) {
    const e = this.e; if (e.d > e.blows[id].far + 0.1) { this.want = id; this.go('close', 0.9); return true; }
    if (e.attack(id, { lead: 0.5, k })) { this.last = id; return true; } this.go('mirror'); return false;
  }
  close(dt) {
    const e = this.e, id = this.want; this.cool(dt);
    this.chase(e.def.run, 0, dt); e.faceHero();
    if (e.d < e.blows[id].far - 0.1) { if (e.attack(id, { lead: 0.5 })) this.last = id; else this.go('mirror'); return; }
    if (this.t > this.until) this.go('mirror');
  }
  after(name, landed) {
    const e = this.e; this.rollIn -= 0.5; this.guardIn -= 0.5;
    if (!landed && name !== 'load' && name !== 'claw' && this.chain < 2 && this.whole && this.rng.chance(0.35 + 0.4 * this.how.rush)) { const id = this.pick(); if (e.d < e.blows[id].far && e.attack(id, { lead: 0.5, k: 0.92 })) { this.chain++; this.last = id; return; } }
    if (landed && this.rng.chance(0.5)) { this.go('slip', 0.05); return; }
    this.go('mirror');
  }

  // --- his guard, his step
  raise() { const e = this.e; e.stop(); e.faceHero(1.4); if (this.t < this.until) return; this.guardIn = this.rng.range(0.7, 1.6); if (!e.parry(GUARD.up, GUARD.open)) this.go('mirror'); }
  // Your steel went off his. What comes next is not long, and it is not quick either: your arms have the time to come back.
  parried() { this.met = true; this.guardIn = Math.min(this.guardIn, 0.5); }
  resume() {
    if (this.met) { this.met = false; if (this.whole && this.rng.chance(0.75)) { this.chain = 1; const id = this.pick(); if (this.e.d < this.e.blows[id].far + 0.1) { this.give(id, 1.2); return; } } }
    if (this.rollIn <= 0 && this.rng.chance(clamp(0.35 + 0.6 * this.how.step, 0.35, 0.85) * (1 - 0.5 * this.worn))) this.go('slip', 0); else this.go('mirror');
  }
  slip(dt) {
    const e = this.e; e.stop(); e.faceHero(0.5); void dt;
    if (this.t < this.until) return;
    let a = e.yawTo + Math.PI + this.side * this.rng.range(0.3, 1.3); this.side = -this.side;
    // not into a wall, not over an edge
    for (let i = 0; i < 5; i++) { const m = e.kit.moveCircle(e.x, e.z, e.radius, Math.sin(a) * 2.6, Math.cos(a) * 2.6, this.ctx.world), room = Math.hypot(m.x - e.x, m.z - e.z); if (room > 1.8) break; a += this.side * 0.9; }
    this.rx = Math.sin(a); this.rz = Math.cos(a); this.rollIn = this.rng.range(0.9, 1.9);
    takeStep(e.body.anim, wayOf(wrapPi(a - e.yaw)));
    this.go('roll_');
  }
  roll_() {
    const e = this.e, v = pace(this.t);
    e.mx = this.rx * v; e.mz = this.rz * v; e.wx = e.mx; e.wz = e.mz; e.rolling = true;
    e.iframe = this.t > ROLL.safe0 && this.t < ROLL.safe1;
    if (this.t < ROLL.dur) return;
    e.iframe = false; e.rolling = false; e.stop(); this.go('mirror');
    if (this.whole && e.d < this.far + 1.2 && this.rng.chance(lerp(0.4, 0.75, this.how.rush))) this.strike();
  }

  // Without his weapon he still has your other hand.
  bare(dt) {
    const e = this.e; e.watch();
    if (this.read()) return;
    if (e.d > 1.5) { this.chase(e.def.run, 0, dt); return; }
    e.stop(); e.faceHero();
    if (Math.abs(e.off) < 0.6) this.may('claw', dt, { mirror: !e.hasR });
  }
  holds(r) { const s = r.sever; return s >= SEG.thighL || s === SEG.torso || ((s === SEG.armR || s === SEG.foreR) && this.e.hp > this.e.maxHp * 0.45); }
  // The point of his sword hurts more, like yours.
  weigh(b, c) { const t = this.def.truth; return !t ? 1 : t.type === 'tip' && c.t >= t.from ? 1.4 : t.type === 'back' && Math.abs(wrapPi(Math.atan2(this.e.x - c.target.x, this.e.z - c.target.z) - c.target.yaw)) > t.from ? 1.6 : 1; }
}
const ONE = { reach: 1, ideal: 1, step: 1, wind: 1 };

// What is left of a way of fighting, over the one everybody has: the better he was known, the more it shows. A dagger or a spear does not fall on anybody: that share goes straight ahead.
export function habits(m, def) {
  const k = m ? 0.4 + 0.6 * m.sure : 0, mix = (a, b) => (m ? lerp(a, b, k) : a), ways = {}, falls = def.class !== 'dagger' && def.class !== 'spear';
  for (const w of new Set([...Object.keys(ANY.ways), ...Object.keys(m?.ways || {})])) { const id = w === 'down' && !falls ? 'ahead' : w, v = mix(ANY.ways[w] || 0, m?.ways[w] || 0); if (v > 0.03) ways[id] = (ways[id] || 0) + v; }
  return { ways, load: mix(ANY.load, m?.load), step: mix(ANY.step, m?.step), parry: mix(ANY.parry, m?.parry), rush: mix(ANY.rush, m?.rush) };
}
