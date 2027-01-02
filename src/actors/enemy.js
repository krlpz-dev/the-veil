import { ENEMIES, LEFT } from '../data/enemies.js';
import { clamp, wrapPi, yawOf, damp } from '../core/mathx.js';
import { brainFor } from '../game/ai/index.js';
import { J, SEG } from '../anim/skeleton.js';
import { poses } from '../anim/beside.js';
import { SLIP } from './slip.js';
import { VEILED, ironOf } from '../data/wear.js';
import { WAY, nearer } from '../data/weapons.js';
import { GREAT, MOST_AT_ONCE, bites, lasts } from '../data/crowd.js';
import { harms, lives } from '../data/climb.js';
import { hash, makeRng } from '../core/rng.js';

// A corpse that still moves (a Fighter). It has senses, weight, blows and wounds; what it wants is decided by its brain.
// Time only enters through step(dt), dt may be anything up to 1/120 s.

const BIT = { head: 4, armL: 8 | 16, armR: 32 | 64, legL: 128 | 256, legR: 512 | 1024 };
const AFAR = 13;                           // metres from another player: he no longer sees who leaves
const PUSH_DECAY = 9;                      // 1/s: a shove of v m/s moves a body v / 9 metres
const TOP = 18;                            // m/s: nothing here goes faster
// Weight of a hit (light 1, heavy 2.2, true 2.5, both 3.7) needed to break a blow, by poise: before the flare, after it.
const BENDS = [2, 2.4, 2.4, 3.6], HOLDS = [2, 3.6, 3.6, 9];
// What steel cannot stop, and what throws him back all the same.
const WILD = new Set(['charge', 'slam']), CRUSH = new Set(['sweep', 'judgment']);
// Seconds between the start of the dangerous part and the moment it usually reaches him, as a share of `hit` (measured).
const LANDS = { lunge: 0.55, ram: 0.5, sweep: 0.67, thrust: 0.3, slash2: 0.3, claw2: 0.38, hack: 0.5, hack2: 0.27, stab: 0.5, mow: 0.48, fell: 0.33 }, LAND = 0.43;
const STAIN = 0.11, WORN = 0.05, FAR = 0.12, MIRROR = 0.42;      // of the black (Body.veil): on what was sent, on somebody one has been, on one the void has looked back at, on one who is only its reflection
const SORE = 6;                             // seconds one of those who are after somebody else wants him, once he has struck it
const HEDGE = 0.13;                         // of what it sees: how far it finds whoever stands in the leaves (game/park.js)
const DRAWN = 0.1;                          // seconds after its blow when what it has thrown takes it along (goesDown)
const LAID = 0.55, CLOSES = 0.14;           // seconds after a blow that has laid him on the ground: whoever gave it is done with it. After a hand that has closed on him: it holds
const HEAVY = 1.15, SENT = 1.65;            // of those who are slow (enemies.js): how much more light their blow takes, and how much faster one goes when the Void has sent it
export const CUE = 0.38;                   // seconds before contact: the cold glint that says "now". Two touches of a thumb take a tenth, the eye takes two
let serial = 0, swings = 0;

export class Enemy {
  constructor(type, spawn, ctx) {
    const kind = ENEMIES[type], far = !!(spawn.void && kind.far), def = far ? { ...kind, ...kind.far } : kind;
    this.id = ++serial; this.key = 'dead' + this.id;
    this.team = 'dead'; this.type = type; this.def = def; this.ctx = ctx; this.spawn = spawn;
    this.rng = ctx.net && spawn.nid ? makeRng(hash(ctx.build?.seed || 0, spawn.nid)) : ctx.rng.fork();          // the same one on every phone
    this.strings = null; this.nid = spawn.nid || 0;      // strings: another phone moves it (src/net/net.js)
    this.x = spawn.x; this.z = spawn.z; this.y = 0; this.yaw = spawn.yaw || 0; this.spin = 0;
    this.vx = 0; this.vz = 0;              // what it really did during the last step, m/s
    this.mx = 0; this.mz = 0;              // its own legs
    this.kx = 0; this.kz = 0;              // what pushed it
    this.sx = 0; this.sz = 0;              // the room the others need
    this.rolling = false; this.rising = false;
    this.wx = 0; this.wz = 0; this.wyaw = null; this.wturn = 1; this.lost = 0;
    this.radius = def.radius; this.mass = def.mass;
    this.weak = !!spawn.weak;              // one of a pack: dies from one blow, clumsy
    this.more = 1; this.maxHp = this.hp = spawn.hp ?? (this.weak ? Math.min(0.5, def.hp * 0.55) : def.hp * lives(this.climb, GREAT.has(type))); this.faces(this.others);      // more: how much of it there is because he is not alone
    this.poise = def.poise; this.poiseLeft = def.poise; this.steady = 0;
    this.alive = true; this.phase = 'free'; this.iframe = false; this.guard = false; this.ward = false;
    this.wounds = { total: 0, seg: {} }; this.taken = { n: 0, at: -9, by: null };
    this.weapon = spawn.weapon ?? (def.weapons ? this.rng.pick(def.weapons) : null);
    this.blows = { ...LEFT, ...def.blows };
    this.blow = null; this.act = null; this.aloft = null; this.hold = 0; this.fright = 0; this.nailed = 0; this.rests = 0; this.tips = false; this.doom = 0; this.frozen = false; this.borne = 0;
    this._b = { name: '', move: null, spin: 1, t: 0, stage: '', strike: null };
    // senses
    this.d = 99; this.dx = 0; this.dz = 1; this.yawTo = 0; this.off = 0; this.closing = 0; this.blind = false; this.burst = 1; this.los = true; this.losT = this.rng.next() * 0.1;
    this.aware = false; this.noticedAt = -99; this.suspicion = 0; this.lostFor = 0;
    this.blocked = 0; this.hitSide = 0; this._way = { x: 0, z: 0 };
    this.token = 0; this.opened = 0; this.due = 0; this.twist = 0; this.hitAt = -9; this.struckAt = -9; this.spread = 0; this.masked = false;
    this.eyes = 0; this.eyesTo = 0; this.flareT = 0; this.voiceT = this.rng.range(0.5, 5);
    this.quarry = null; this.far = 99; this.sore = 0; this.spares = 1;      // another of the dead it is after, and then it is not him any more; metres to him all the same; until when it is him it wants, because he has struck it; how much of its strength it puts into a blow against its own kind
    this.mud = 1; this.drawn = null; this.astray = 0; this.trace = { x: 0, z: 0 }; this.lookT = 0; this.seek = null; this.harks = false;      // black magic (game/works.js): what slows it, what pulls it, how long it will look for somebody who is not there any more, and where
    this.felled = false; this.lying = false; this.asleep = false; this.still = false; this.baits = this.gift = false; this.dull = 1; this.sleepPose = 'lie'; this.crawling = false; this.mode = null; this.clipNow = null; this.stance = false; this.lookAt = 0; this.posing = null; this.nerves = 0; this.ticT = 0.2; this.tics = 0; this.lastBy = null; this.lastHit = null; this.buried = false;
    const back = (this.back = type === 'precedent' ? (far ? 'far' : 'near') : null); this.look = spawn.look || null; this.body = ctx.makeBody(def.char, this.weapon, { look: this.look, back: back || kind.shape || spawn.twist || null }); if (spawn.second) this.body.bear?.(spawn.second);
    this.body.owner = this; this.kin = kind.of || type; this.board = spawn.board ?? kind.iron ?? 0; for (const n of new Set([...(spawn.wears || kind.wears || []), ...ironOf(spawn.look)])) this.body.fasten?.(n);
    if (kind.grown) this.body.graft?.(); if (kind.prowls) this.body.prowls?.(); if (kind.tint) this.body.u?.uTint?.value.set(...kind.tint); if (kind.steel) this.body.steel?.uniforms?.uTint?.value.set(...kind.steel); if (kind.plates) this.body.plates?.(kind.plates, kind.edge); if (kind.holds) this.body.bring?.(kind.holds); if (kind.ravaged && this.body.gore) this.body.gore[2] = kind.ravaged;
    const made = /^([a-z]+)_(out|kept)$/.exec(spawn.pose || ''); if (made && this.body.asset?.clips?.skel) poses(this.body.asset, made[1]);          // a way of being there that nobody recorded (anim/beside.js)
    this.sworn = this.rival = null; this.hunter = !!spawn.hunter; this.dark = 0;       // sent after him; how much of it is still in the black it came out of
    this.stain = this.hunter ? STAIN : !back ? 0 : spawn.own ? MIRROR : far ? FAR : WORN; if (kind.stain) this.stain = Math.max(this.stain, kind.stain); if (this.stain) this.body.veil?.(this.stain);
    const gone = spawn.missing || kind.missing; if (gone) this.body.lose(gone);
    if (this.hunter) this.emerge();
    if (spawn.look?.flayed) for (let s = 0; s < this.body.gore.length; s++) this.body.gore[s] = this.rng.next() ** 2 * 0.55;       // it has been at it for a long time
    this.place(); if (gone && this.legs < 2) { this.body.creeps?.(); this.crawling = true; }
    this.brain = brainFor(type, this);
    this.husk = 0; if (spawn.slain) this.slain(); else if (spawn.dead) this.sits();
  }
  // It has been dead since long before he came, and it sits there like the ones who are not. Nothing happens to it before he touches it; then it falls, like any other body.
  sits() { this.husk = STILL; this.still = true; this.alive = false; this.buried = true; this.hp = 0; this.phase = 'down'; const p = this.spawn.pose, down = p === 'lie'; this.body.anim.pose?.(down ? 'rise' : p, down ? { from: 0, rate: 0, loop: false, blend: 0 } : { loop: true, blend: 0 }); }
  // Killed a moment before he came: it lies where it has fallen.
  slain() { this.still = true; this.alive = false; this.buried = true; this.hp = 0; this.phase = 'down'; const a = this.yaw + 1.6; this.body.update(1 / 60); this.body.die({ x: Math.sin(a), y: 0.1, z: Math.cos(a) }, 0.4, { x: this.x, y: 0.6, z: this.z }); if (this.body.gore) this.body.gore[1] = 0.8; }
  topples(dir, power, p) { this.leaves(); this.body.die(dir, power, p); }
  // Nobody sits there any more, and one can walk where she was.
  leaves() { this.husk = 0; const s = this.ctx.world?.solids?.[this.spawn.solid]; if (s) s.off = true; }

  // --- what is left of it
  get missing() { return this.body.missing | 0; }
  get hasHead() { return !(this.missing & BIT.head); }
  get hasR() { return !(this.missing & BIT.armR); }
  get hasL() { return !(this.missing & BIT.armL); }
  get legs() { return (this.missing & BIT.legL ? 0 : 1) + (this.missing & BIT.legR ? 0 : 1); }
  get armed() { return !!this.weapon && this.hasR; }
  get director() { return this.ctx.director; }
  get kit() { return this.ctx.director.kit; }
  get awake() { return this.aware; }                       // GAME: does it know that the hero is here
  // On the ground, or not yet up from it: crawling, asleep, swept off its feet, or thrown there by its own leap.
  get low() { const b = this.blow; return this.husk > 0 || this.crawling || this.asleep || this.felled || !!this.body.tumble || (!!b && b.leap && b.stage === 'recover' && !b.landed); }
  get hidden() { return !!this.def.friend || this.lying; }                       // GAME: do not aim at it, it looks dead
  get now() { return this.ctx.director.time; }

  // It was not there: it comes out of the dark. What was sent keeps some of it on, for good.
  emerge() { this.dark = 1; this.body.veil?.(0.95); }
  step(dt) {
    if (this.dark > 0) { this.dark = Math.max(0, this.dark - dt / 1.25); this.body.veil?.(Math.max(this.stain, 0.95 * this.dark ** 0.8)); }
    if (!this.alive) { if (this.husk !== 1) this.body.update(dt); if (this.husk > 1) this.husk--; return; }
    if (this.strings) { this.mud = 1; this.ctx.net.hang(this, dt); return; }
    if (this.borne > 0) this.borne = Math.max(0, this.borne - this.maxHp * MOST_AT_ONCE * dt);
    if (this.mud < 1) { dt *= this.mud; this.mud = 1; }                   // what it stands in holds all of it back: its legs, its arm, its thoughts
    if (this.settles) this.settle();
    this.sense(dt);
    this.think(dt); if (this.aloft && this.act !== this.aloft) this.lands();
    if (!this.alive) { this.body.update(dt); return; }
    this.advance(dt);
    this.move(dt);
    if (!this.alive) { this.body.update(dt); return; }
    this.show(dt);
    this.place();
    this.body.update(dt); if (this.felled && this.body.tumble) { const p = this.body.pos; this.x = p[0]; this.z = p[2]; if (p[1] < this.y - 1.2) { this.fall(); return; } }        // it is where it has fallen, and there may be nothing under it
    if (this.blow && this.blow.stage === 'hit') this.cut();
  }

  place() { const b = this.body; b.x = this.x; b.y = this.y; b.z = this.z; b.yaw = this.yaw; }

  // Whoever touches it moves it from now on.
  claim() { if (this.strings && !this.barred) this.ctx.net.claim(this); }
  // It has given its word to one of the others (game/duel.js): nobody else's blade gets through.
  get barred() { const { net } = this.ctx; return this.sworn !== null && !!net?.busy && this.sworn !== net.seat; }
  // The blow that took it from the others is over with: it begins to want something again.
  settle() { this.settles = false; if (this.hold > 0 || this.blow || this.act || this.fright > 0) return; this.phase = 'free'; const b = this.brain; if (this.asleep) b.go('lying'); else if (!b.special() && this.aware) b.resume(); }

  // ------------------------------------------------------------ senses
  // What it goes after: the hero, or one of the others, or the place where he was struck out, or the last noise when it has nothing left to see him with.
  // rival: somebody else than him, for as long as he lives. Who that is, the scene says (game/brawl.js).
  get against() { return this.rival?.alive ? this.rival : null; }
  get hunts() { return this.quarry?.alive ? this.quarry : null; }
  get prey() { return this.against || this.beyond; }
  get beyond() { return this.hunts || (this.astray > 0 ? this.trace : this.blind ? this.director.sound : this.ctx.hero); }
  sense(dt) {
    const h = this.prey;
    this.dx = h.x - this.x; this.dz = h.z - this.z;
    this.d = Math.hypot(this.dx, this.dz) || 1e-4;
    this.yawTo = Math.atan2(this.dx, this.dz);
    this.off = wrapPi(this.yawTo - this.yaw); this.far = this.hunts ? Math.hypot(this.ctx.hero.x - this.x, this.ctx.hero.z - this.z) : this.d;
    this.closing = -((h.vx || 0) * this.dx + (h.vz || 0) * this.dz) / this.d;      // how fast he comes at it, m/s
    this.losT -= dt;
    if (this.losT <= 0) {
      this.losT = 0.1;
      this.los = this.blind || this.d < 1.2 || this.kit.lineOfSight(this.x, this.z, h.x, h.z, this.ctx.world) !== false;
      this.lostFor = this.los ? 0 : this.lostFor + 0.1;
    }
  }
  // It was sent, and what he has on his shoulders comes from where it comes from: it sees him badly.
  get veiled() { return this.hunter && !!this.ctx.things?.black; }
  // Seen or heard? Suspicion fills up to 1. Half-way, it stops what it was doing and listens: that is the player's warning.
  suspect(dt) {
    const h = this.ctx.hero, def = this.def, dir = this.director;
    if (!h.alive || dir.frozen) return false;
    const light = h.light ?? 1, reach = def.sight * (0.6 + 0.6 * light) * dir.stealth * this.dull * (def.voice === 'flayed' ? this.ctx.growth?.self.kin ?? 1 : 1) * (this.veiled ? VEILED.eyes : 1) * (this.ctx.stage?.fx?.drift?.veils(this.x, this.z, h.x, h.z) ?? 1);      // smoke hides him too
    let gain = 0;
    if (this.hasHead && this.los && this.d < reach && Math.abs(this.off) < def.fov) gain = 0.9 + 2.6 * (1 - this.d / reach);
    const ear = dir.noise * (def.ears || 1) * (0.7 + 0.3 * this.dull) * (1 - 0.8 * (dir.din || 0));
    if (this.d < ear && (this.los || this.d < 5)) gain = Math.max(gain, 5 + 8 * (1 - this.d / ear));             // a held step is not heard
    if (this.d < 0.95 && dir.stealth > 0) gain = Math.max(gain, 2.4);
    this.suspicion = clamp(this.suspicion + (gain > 0 ? gain : -0.35) * dt, 0, 1);
    return this.suspicion >= 1;
  }
  notice() {
    if (this.aware || !this.alive || (this.still && !this.baits) || this.sinks) return;
    if (this.strings) { this.ctx.net.rouse(this); return; }
    this.stirs(); this.aware = true; this.lying = this.asleep = false; this.suspicion = 1; this.noticedAt = this.now;
    this.eyesTo = 0.8;
    this.ctx.bus.emit('notice', { who: this });
    this.director.onNotice(this);
    this.brain.noticed();
  }
  // Among the dead, or on its knees, until something makes it get up.
  lieDown() { this.lying = true; this.sleep('lie'); }
  sleep(pose) { this.asleep = true; this.sleepPose = pose; this.eyes = this.eyesTo = 0; this.brain.go('lying'); }
  // It was not going to move, and nobody counted it. Now it is one of them.
  stirs() { if (!this.still) return; this.still = this.baits = false; const d = this.director; d.count++; d.cleared = false; }
  // He holds something else, or nothing: he does not fight the same way (former.js).
  rearms() { const { state, told } = this.brain; this.brain = brainFor(this.type, this); this.brain.told = told; this.brain.state = this.aware ? 'mirror' : state; }
  // up: another way to do it than from the ground [clip, seconds].
  getUp() {
    if (!this.asleep || this.rising || !this.alive) return;
    if (this.strings) { this.ctx.net.rouse(this); return; }
    this.stirs(); const [clip, T] = this.spawn.up || ['rise', this.def.voice === 'bone' ? 1.35 : 1.05];
    this.rising = true; this.eyesTo = 0.8; this.aware = true; this.noticedAt = this.now;
    this.ctx.bus.emit('notice', { who: this });
    this.director.onNotice(this);
    this.gesture(clip, T, { at: T * 0.35, fn: () => { this.lying = false; }, face: 0.35, then: this.brain.home || 'hunt' });
    this.asleep = false;
  }
  // Where to walk when the straight line is closed.
  way() { if (this.against && !this.against.def?.friend) return null; const q = this.against || this.hunts, f = q ? this.director.trail(q) : (this.def.plows && this.director.through) || (this.radius > 0.6 && this.director.wide) || this.ctx.flow; if (!f) return null; const o = this._way; o.x = o.z = o.d = 0; f.dir(this.x, this.z, o); return o.x || o.z ? o : null; }

  // ------------------------------------------------------------ wishes, used by the brains
  stop() { this.wx = this.wz = 0; }
  run(yaw, speed) {
    if (speed > this.top) speed = this.top; const g = this.def.gaits; if (g && speed > g[0] && speed < g[1]) speed = speed * 2 > g[0] + g[1] ? g[1] : g[0];     // a body walks or runs: in between the feet slide
    this.wx = Math.sin(yaw) * speed; this.wz = Math.cos(yaw) * speed;
    if (speed > 0.2) { this.wyaw = yaw; this.wturn = 1; }
  }
  turnTo(yaw, k = 1) { this.wyaw = yaw; this.wturn = k; }
  faceHero(k = 1) { this.wyaw = this.yawTo; this.wturn = k; }
  watch() { if (this.hasHead) this.lookAt = 1; }
  rest() { this.lookAt = 0; }
  pose(clip) { this.posing = clip; }

  // ------------------------------------------------------------ mind
  think(dt) {
    this.posing = null; this.lookAt = this.aware ? 1 : 0; this.burst = 1; this.nerves = 0;
    if (this.steady > 0) this.steady -= dt; if (this.lost > 0) this.lost -= dt;
    if (this.poiseLeft < this.poise) this.poiseLeft = Math.min(this.poise, this.poiseLeft + dt * this.poise * 0.3);
    if (this.doom > 0) { this.doom -= dt; if (this.doom <= 0) { this.perish(Math.sin(this.yaw), Math.cos(this.yaw), 0.6, 'spent'); return; } }
    if (this.hp <= 0 && !(this.doom > 0)) { this.perish(-this.dx, -this.dz, 1, 'spent'); return; }
    if (this.frozen) { this.stop(); this.wyaw = null; this.lookAt = -1; return; }
    if (this.nailed > 0) this.nailed -= dt;
    if (this.hold > 0) {                                   // staggered or on the ground
      if (this.rests > 0) this.rests -= dt;
      if (this.opened > 0) this.opened -= dt;
      if (this.twist) { const v = clamp(this.twist, -15 * dt, 15 * dt); this.yaw += v; this.twist = Math.abs(this.twist) < 0.02 ? 0 : this.twist - v; }
      this.hold -= dt; if (this.body.tumble && this.hold < 0.05) this.hold = 0.05; this.stop(); this.wyaw = null;
      if (this.hold <= 0) { this.opened = this.twist = 0; this.harks = false; this.setPhase('free'); this.goOn(); }
      return;
    }
    if (this.fright > 0) {
      this.fright -= dt; this.stop(); this.wyaw = null; this.lookAt = 0;
      if (this.fright <= 0) this.goOn();
      return;
    }
    if (this.act) {
      const a = this.act; a.t += dt; this.stop();
      if (a.face) this.faceHero(a.face);
      if (a.at >= 0 && a.t >= a.at) { a.at = -1; a.fn?.(); }
      if (this.act === a) a.run?.(a.t, dt);
      if (this.act === a && a.t >= a.dur) { this.act = null; if (a.then && !this.brain.special()) this.brain.go(a.then); else if (!a.then) this.goOn(); }
      return;
    }
    if (this.blow) return;
    if (this.lost > 0) { this.stop(); this.wyaw = null; this.lookAt = 0; return; }
    if (this.astray > 0) { this.search(dt); return; }
    this.brain.step(dt);
  }
  // Back to its own will. One without a head or without a leg has only one left. One who had seen nobody goes back to seeing nobody.
  goOn() { if (this.brain.special()) return; if (this.aware) this.brain.resume(); else this.brain.go(this.asleep ? 'lying' : 'dormant'); }

  // He was there, and he is not. It goes to where it saw him, looks on both sides of that place, and begins to doubt.
  lose(t) {
    if (this.strings || !this.alive || !this.aware || this.blind) return; const h = this.ctx.hero; if (!(this.astray > 0)) { this.trace.x = h.x; this.trace.z = h.z; this.lookT = 0; } this.astray = Math.max(this.astray, t);
    if (this.blow && !this.blow.locked) { this.cancel(); this.setPhase('free'); }
  }
  // He has gone behind it (slip.js), and it still looks where he was. What it had begun, it does there. way: seconds he takes to get there, more: how long it goes on looking
  loses(way, more) { if (!this.strings && this.alive) this.lost = Math.max(this.lost, way + more * (GREAT.has(this.type) ? SLIP.great : 1)); }
  search(dt) {
    this.astray -= dt; this.lookT += dt; this.lookAt = 0; this.guard = false;
    if (this.d > this.radius + 0.75) { this.lookT = 0; this.run(this.brain.round(this.yawTo, dt), this.def.walk * (this.hunter ? 1.5 : 1.15)); }
    else { this.stop(); const k = this.lookT % 1.7; if (k < dt) this.seek = this.yaw + (this.lookT % 3.4 < 1.7 ? 1 : -1) * this.rng.range(0.9, 1.7); if (this.seek !== null) this.turnTo(this.seek, 0.45); }
    if (this.astray <= 0) this.found();
  }
  // Either he is in front of its eyes again, or there has never been anybody. Whoever was sent always finds him, except under black cloth.
  found() {
    this.astray = 0; this.seek = null; const h = this.ctx.hero, dx = h.x - this.x, dz = h.z - this.z, d = Math.hypot(dx, dz), sees = d < this.def.sight * (this.director.hid ? HEDGE : this.veiled ? VEILED.eyes : 0.8) && Math.abs(wrapPi(Math.atan2(dx, dz) - this.yaw)) < this.def.fov * 1.3 && this.kit.lineOfSight(this.x, this.z, h.x, h.z, this.ctx.world) !== false;
    if (sees || (this.hunter && !this.veiled) || this.back || this.def.mute || this.type === 'noble') { this.noticedAt = this.now; this.goOn(); return; }
    this.aware = false; this.suspicion = 0.5; this.eyesTo = 0; this.goOn();
  }
  // A thing it does with its whole body and that can be interrupted: scream, roar, get up, scratch.
  gesture(clip, dur, { at = -1, fn = null, then = null, face = 0, armour = false, from = 0, blend, run = null } = {}) {
    this.cancel();
    this.act = { clip, t: 0, dur, at, fn, then, face, armour, run };
    this.body.anim.play(clip, { dur, from, blend });
    this.stop();
  }

  // Off the ground, for as long as what it does now lasts (game/ai/chevalier.js): y metres. Nothing reaches it there.
  soars(y) { this.aloft = this.act; this.y = y; this.iframe = true; }
  lands() { this.aloft = null; this.y = 0; this.iframe = false; }

  // It has seen this one before (game/hunt.js): an arm is there before the blade. Not while it strikes itself, and not without something to put in the way.
  brace(way) {
    if (this.strings || this.weak || !this.alive || !this.aware || this.blow || this.phase !== 'free' || this.hold > 0 || this.fright > 0 || this.nailed > 0 || this.frozen || this.doom > 0 || !this.hasHead || this.legs < 2 || (this.act && !this.act.ward)) return false;
    if (this.d > 3.6 || Math.abs(this.off) > 1.2 || !(this.armed || (way === 'left' ? this.hasL : way === 'right' ? this.hasR : this.hasL || this.hasR))) return false;
    const clip = 'ward_' + way; if (!this.body.anim.clips?.has?.(clip)) return false;
    this.act = { clip, t: 0, dur: 0.6, at: -1, fn: null, then: null, face: 1.3, armour: false, ward: way }; this.body.anim.play(clip, { dur: 0.6, blend: 0.05 }); this.stop(); return true;
  }

  // As he used to do it: for `up` seconds whatever comes from the front meets steel, or his arms. Then they are open for `open` more.
  parry(up, open) {
    if (this.blow || this.phase !== 'free') return false; this.cancel();
    this.act = { clip: 'parry', t: 0, dur: up + open, at: -1, fn: null, then: null, face: 1.4, armour: false, ward: 'any', up }; this.body.anim.play('parry', { dur: up + 0.07, blend: 0.05 }); this.stop(); return true;
  }

  setPhase(p, move = null) {
    if (this.phase === p) return;
    this.phase = p;
    this.ctx.bus.emit('phase', { who: this, phase: p, move: move || (this.blow ? this.blow.move : null) });
  }

  // ------------------------------------------------------------ blows
  // No wish of its brain takes it above that.
  get top() { return this.def.slow ? this.def.run * (this.hunter ? SENT : 1) * (this.brain?.load ?? 1) : Infinity; }
  // As fast as it goes.
  get fast() { return this.def.slow ? this.top : this.def.run; }
  // How far from the first places this one is (data/climb.js).
  get climb() { return this.ctx.build?.climb || 0; }
  // How many more of them there are, and what it is worth against that many. Its wounds keep their share. Whoever only watches it (strings) is told what it has left by whoever moves it.
  get others() { return (this.ctx.net?.size || 1) - 1; }
  faces(n) { const k = lasts(this.type, n), by = k / this.more; if (by === 1) return; this.more = k; this.maxHp *= by; this.hp = this.strings ? Math.min(this.hp * Math.max(by, 1), this.maxHp) : this.hp * by; }
  // What it is without them: it is what goes from one place to the next.
  left(least) { return Math.max(this.hp, this.maxHp * least) / this.more; }
  // How long an arm takes to go up, for this one and tonight.
  get tempo() { return Math.max(this.def.slow || 1, this.weak ? 1.2 : 1) * this.director.tempo; }
  // Starts a blow if the Director allows it. o: {hold, feint, mirror, clip, k (tempo), bite, reach, aim, free}
  attack(name, o = null) {
    const base = this.blows[name];
    if (!base || this.blow || this.act || this.phase !== 'free' || this.fright > 0 || !this.alive) return false;
    const k = (o?.k ?? 1) * this.tempo;
    const wind = base.wind * k + (o?.hold ?? 0), { against } = this;
    if (!o?.free && !against && !this.hunts && !this.director.may(this, wind)) return false;      // what they do to one another is no business of his
    const b = this._b, m = b.move = b.move && b.name === name ? b.move : Object.create(base);
    const mirror = o?.mirror ?? false;
    m.clip = o?.clip || base.clip || name; m.name = name;
    m.wind = wind; m.bite = b.bite = bites(this.type, this.others, harms(this.climb, base.bite * (o?.bite ?? 1) * (this.weak ? 0.8 : 1) * (this.spawn.soft ?? 1) * (this.def.slow ? HEAVY : 1)));
    m.reach = base.reach; m.mirror = mirror; m.dmg = (against ? this.def.duels ?? Math.max(base.dmg, base.bite) : base.dmg) * lives(this.climb, GREAT.has(this.type));      // what they do to one another keeps up with what they can take
    m.hands = this.armed && !base.bare ? null : mirror ? (base.hands === 'L' ? 'R' : base.hands === 'both' ? 'both' : 'L') : base.hands || 'R';
    b.name = name; b.t = 0; b.stage = 'wind'; b.wind = wind; b.hit = base.hit; b.end = base.end * (o?.end ?? 1);
    b.tell = Math.min(base.tell || 0.24, wind * 0.62); b.feint = o?.feint ? wind * this.rng.range(0.5, 0.62) : 0;
    b.locked = false; b.back = !!base.back; b.landed = false; b.touched = 0; b.leap = !!base.leap; b.step = o?.step ?? base.step; if (this.body.asset?.arms && b.step > 0) b.step = nearer(b.step); b.dist = 0; b.gone = 0; b.lead = o?.lead ?? 0.35; b.spin = o?.spin ?? 1; b.swung = false; b.released = false;
    b.yaw = this.yaw; b.late = 0; b.after = 0; b.creep = Math.min(o?.creep ?? 0, this.top); b.weaponDef = this.weaponDef(); b.serial = ++swings; b.moved = 0;
    m.wild = WILD.has(name) || !!base.wild; m.crush = CRUSH.has(name);
    b.lands = b.hit * (LANDS[name] ?? LAND); b.cued = false; this.due = wind + b.lands;
    this.blow = b;
    this.setPhase('wind', m);
    const id = b.serial;
    this.body.anim.play(m.clip, { wind, hit: b.hit, end: b.end, mirror, freeLegs: true, onPhase: (p) => this.onAnim(id, p) });
    if (m.wild) this.director.tell(this, b); else if (!o?.quiet) this.director.voice(this, 'attack');      // what cannot be stopped is announced from its very first instant, and in red
    return true;
  }
  weaponDef() { return this.armed ? ARMS[this.split ? 'pieu' : this.weapon] || ARMS.epee_rouillee : null; }

  // The body keeps the time of the dangerous part (a blade held by what it cuts lasts longer): onPhase says 'hit', 'recover', 'end'.
  advance(dt) {
    const b = this.blow; if (!b) { this.tips = false; if (this.def.yields && !(this.hold > 0)) this.opened = 0; return; }
    if (this.def.yields && !(this.hold > 0)) this.opened = b.stage === 'recover' && !b.landed ? 0.1 : 0;
    if (this.tips && b.stage === 'recover' && b.after > DRAWN) { this.goesDown(b.yaw); return; }
    b.t += dt; if (this.due > 0) this.due -= dt;
    if (!b.cued && !this.against && !b.move.wild && this.due <= CUE && !b.feint && b.stage !== 'recover') { b.cued = true; this.ctx.bus.emit('cue', { who: this, hand: b.move.hands === 'L' ? 'L' : 'R' }); }
    if (b.stage === 'wind') {
      if (!b.locked) {
        if (b.creep < 0 ? this.d < 2 : b.creep && this.d > this.radius + 0.9) { this.wx = Math.sin(this.yaw) * b.creep; this.wz = Math.cos(this.yaw) * b.creep; } else this.stop();
        if (b.back) this.turnTo(wrapPi(this.yawTo + Math.PI), b.spin); else this.faceHero(b.spin);      // back: it is behind him that it falls
        if (b.feint && b.t >= b.feint) { this.cancel(); this.setPhase('free'); if (!this.brain.special()) this.brain.feinted(b.name); return; }
        if (b.t >= b.wind - b.tell) this.lock(b);
      }
      if (!b.swung && b.t >= b.wind - 0.1) { b.swung = true; this.director.voice(this, 'swing'); }
    } else if (b.stage === 'recover' && !b.released && (b.after += dt) > 0.12) { b.released = true; this.director.release(this); }
    if (b.late > 0 && (b.late -= dt) <= 0) this.finish(b);
  }
  onAnim(serial, p) {
    const b = this.blow;
    if (!b || b.serial !== serial || !this.alive) return;
    if (p === 'hit' && b.stage === 'wind') {
      if (!b.locked) this.lock(b);
      b.stage = 'hit'; b.strike = new this.kit.Strike(this.body, b.move, b.weaponDef);
      this.setPhase('hit');
    } else if (p === 'recover' && b.stage !== 'recover') {
      if (b.move.blast && b.stage === 'hit' && b.strike) this.quake(b);
      if (this.blow !== b) return;
      b.stage = 'recover'; b.after = 0; b.strike = null;
      if (!b.landed) this.ctx.bus.emit('miss', { attacker: this });
      this.setPhase('recover');
      this.brain.spent?.(b); const k = this.def.topples?.[b.name]; if (k && !b.landed && this.rng.chance(k)) this.tips = true;
    } else if (p === 'end') {
      if (b.leap && !b.landed && this.def.fall) b.late = this.def.fall; else this.finish(b);      // it has thrown itself on the ground for nothing
    }
  }
  finish(b) { this.blow = null; this.director.release(this); this.setPhase('free'); if (!this.brain.special()) this.brain.after(b.name, b.landed); }
  // The fist reaches the ground: a shock all round it.
  quake(b) {
    const f = this.body.fists?.[b.move.hands === 'L' ? 'L' : 'R'], w = this.body.blade, s = this.armed && w?.on && !b.move.hands ? w : f?.on ? f : null;
    const x = s ? s.bx : this.x + Math.sin(this.yaw) * b.move.reach * 0.7, z = s ? s.bz : this.z + Math.cos(this.yaw) * b.move.reach * 0.7;
    this.director.quake(this, x, z, b.move.blast);
    if (b.strike.blast) this.touch(b, b.strike.blast(this.director.targetsOf(this), x, z, b.move.blast));
  }
  // The truth of a blow: the eyes flare, the blade glints, the direction will not change any more.
  lock(b) {
    const h = this.prey, t = (b.tell + b.hit * 0.5) * b.lead;
    const dx = this.dx + (h.vx || 0) * t, dz = this.dz + (h.vz || 0) * t, d = Math.hypot(dx, dz);
    b.locked = true;
    // The aim cannot leave what the body can still reach by turning.
    const want = wrapPi(Math.atan2(dx, dz) + (b.back ? Math.PI : 0) - this.yaw), room = this.def.turn * b.spin * b.tell * 0.6;
    b.yaw = this.yaw + clamp(want, -room, room);
    b.dist = b.leap && !b.move.through ? clamp(d - 0.35, b.step * 0.35, b.step) : b.step;
    this.wyaw = b.yaw; this.wturn = b.spin;
    this.flareT = b.tell + b.hit; if (b.move.wild) this.director.tell(this, b);
  }
  cancel() {
    const b = this.blow;
    if (b) {
      b.strike = null; this.blow = null;
      const v = Math.hypot(this.mx, this.mz); if (v > 2.5) { this.mx *= 2.5 / v; this.mz *= 2.5 / v; }        // a leap cut short ends where it is
    }
    this.act = null;
    this.body.anim.stop?.();
    this.director.release(this);
  }
  // Metres made by the blow itself during this step, along its line, once it is locked. The clip says when the feet travel (`drive`), the blow says how far.
  blowStep(b, dt) {
    const drive = this.body.anim.drive || 0, near = this.d < this.radius + 0.62;
    if (b.leap) return b.dist * drive;
    if (near || b.stage === 'recover') return 0;
    return b.creep && b.stage === 'wind' ? Math.max(b.step * drive, b.creep * dt) : b.step * drive;
  }
  cut() { const b = this.blow; this.touch(b, b.strike.step(this.director.targetsOf(this))); this.ctx.scrapes?.feel(this, b.strike); }
  touch(b, contacts) {
    if (!contacts) return;
    for (let i = 0; i < contacts.length; i++) {
      const c = contacts[i], t = c.target;
      if (t === this) continue;
      if (t.ally) { if (c.seg >= 0) { this.ctx.net.strike(this, t, c, b); b.landed = true; b.strike?.forget(t); } continue; }          // he will say himself what it has done to him
      if (t.team === 'hero' && this.brain.weigh) b.move.bite = b.bite * this.brain.weigh(b, c);
      const r = this.kit.applyHit(this, t, c, t.team === 'dead' ? (this.spares === 1 ? b.move : { ...b.move, dmg: b.move.dmg * this.spares }) : this.rival ? { ...b.move, dmg: this.blows[b.name].dmg } : b.move, b.weaponDef, (t.team === 'hero' && t.mods) || NOMODS);
      if (!r || r.kind === 'dodge') continue;
      if (r.kind === 'parry') return;
      if (r.kind === 'clash' || r.kind === 'none') continue;
      if (t.team === 'hero') { b.landed = true; if (b.move.push) this.repel(b.move.push, b.move.board); if (r.knock) b.late = LAID; else if (r.grips) b.late = CLOSES; } else { b.touched++; if (b.move.board) t.shove?.(t.x - this.x, t.z - this.z, b.move.push * 0.7); }
      if (this.blow !== b) return;
    }
  }

  // ------------------------------------------------------------ weight
  // Something has hold of its chest: it goes there in `dur` seconds, whatever its feet do about it, and over an edge if there is one in between.
  drag(x, z, dur) { this.claim(); this.drawn = { x0: this.x, z0: this.z, x, z, t: 0, dur }; this.mx = this.mz = this.kx = this.kz = 0; }
  tow(dt) {
    const d = this.drawn, a = d.t / d.dur, b = (d.t = Math.min(d.dur, d.t + dt)) / d.dur, k = b * b * (3 - 2 * b) - a * a * (3 - 2 * a), x0 = this.x, z0 = this.z, m = this.kit.moveCircle(x0, z0, this.radius, (d.x - d.x0) * k, (d.z - d.z0) * k, this.ctx.world, this.great ? WALKING : PUSHED);
    this.x = m.x; this.z = m.z; this.vx = clamp((m.x - x0) / dt, -TOP, TOP); this.vz = clamp((m.z - z0) / dt, -TOP, TOP); if (d.t >= d.dur) this.drawn = null;
    if (this.kit.floorAt(this.x, this.z, this.ctx.world) < -1) { this.drawn = null; this.kx = this.vx; this.kz = this.vz; this.fall(); }
  }
  move(dt) {
    if (dt <= 0) return;
    if (this.drawn) { this.tow(dt); return; }
    const def = this.def, b = this.blow, world = this.ctx.world;
    // turning
    if (this.wyaw !== null && !(this.nailed > 0) && !(this.lost > 0)) {
      const err = wrapPi(this.wyaw - this.yaw), max = def.turn * this.wturn * (this.legs < 2 ? 0.55 : 1);
      const want = clamp(err * 14, -max, max), lim = def.turn * (def.mass > 2 ? 4 : 12) * dt;
      this.spin += clamp(want - this.spin, -lim, lim);
      const st = this.spin * dt;
      this.yaw = wrapPi(this.yaw + (Math.abs(st) > Math.abs(err) && st * err > 0 ? err : st));
    } else this.spin = damp(this.spin, 0, 14, dt);
    // legs
    let wx = this.wx, wz = this.wz, over = 0;
    if (b && b.locked) {
      const s = this.blowStep(b, dt), v = Math.min(s / dt, TOP); wx = Math.sin(b.yaw) * v; wz = Math.cos(b.yaw) * v;
      if (b.stage !== 'recover' || b.leap) { this.mx = wx; this.mz = wz; over = s - v * dt; }       // a step of the hit stop lasts nearly nothing: what is above the top speed moves the body, it is not momentum
    }
    else if (!this.rolling) { wx += this.sx + (this.blownX || 0); wz += this.sz + (this.blownZ || 0); }
    if (this.nailed > 0) { wx = wz = this.mx = this.mz = 0; }
    const ex = wx - this.mx, ez = wz - this.mz, e = Math.hypot(ex, ez);
    if (e > 1e-5) {
      const faster = wx * this.mx + wz * this.mz >= this.mx * this.mx + this.mz * this.mz;
      const lim = (faster ? def.acc * this.burst : def.brake) * dt, k = e > lim ? lim / e : 1;
      this.mx += ex * k; this.mz += ez * k;
    }
    // shoves
    const f = Math.exp(-PUSH_DECAY * dt), kick = Math.hypot(this.kx, this.kz);
    const px = (this.kx * (1 - f)) / PUSH_DECAY, pz = (this.kz * (1 - f)) / PUSH_DECAY;
    this.kx *= f; this.kz *= f;
    const dx = this.mx * dt + px + (over ? Math.sin(b.yaw) * over : 0), dz = this.mz * dt + pz + (over ? Math.cos(b.yaw) * over : 0);
    if (dx === 0 && dz === 0) { this.vx = this.vz = 0; this.blocked = Math.max(0, this.blocked - dt); return; }
    const loose = (kick > 1.6 && !this.great) || (b && b.leap && b.stage === 'hit' && b.name === 'charge');   // can go over an edge. Nobody throws a great one off it
    const x0 = this.x, z0 = this.z; if (def.plows) this.director.plows(this);
    const m = this.kit.moveCircle(x0, z0, this.radius, dx, dz, world, loose ? PUSHED : WALKING);
    this.x = m.x; this.z = m.z;
    this.vx = clamp((this.x - x0) / dt, -TOP, TOP); this.vz = clamp((this.z - z0) / dt, -TOP, TOP);
    // how much of the wanted way was refused
    const want = Math.hypot(this.mx, this.mz), made = Math.hypot(this.vx, this.vz);
    if (want > 0.5 && made < want * 0.45) {
      this.blocked += dt;
      const cross = this.mx * this.vz - this.mz * this.vx; this.hitSide = cross === 0 ? 0 : cross > 0 ? -1 : 1;
      if (b && b.leap && b.stage === 'hit' && this.brain.crash) this.brain.crash(want);
      this.mx = this.vx; this.mz = this.vz;
    } else this.blocked = Math.max(0, this.blocked - dt * 2);
    if (loose && this.kit.floorAt(this.x, this.z, world) < -1) this.fall();
  }
  // Another body in the same place.
  // Out of the picture of every one of them.
  get unseen() { return !this.director.visible(this, 1) && !(this.ctx.net?.there || []).some((a) => Math.hypot(a.x - this.x, a.z - this.z) < AFAR); }
  nudge(dx, dz) { if (this.strings) return; const m = this.kit.moveCircle(this.x, this.z, this.radius, dx, dz, this.ctx.world, WALKING); this.x = m.x; this.z = m.z; }
  // Nobody has killed it and it is not there any more. told: another phone has said so.
  quits(told = false) {
    if (!this.alive || this.gone) return; if (!told) this.ctx.net?.quits?.(this); if (this.blow || this.act) this.cancel(); this.alive = false; this.gone = this.buried = true; this.phase = 'down'; this.eyes = this.eyesTo = 0; this.body.fade?.(1); this.director.release(this);
  }
  shove(dx, dz, v) { const l = Math.hypot(dx, dz) || 1; v /= this.mass; this.kx += (dx / l) * v; this.kz += (dz / l) * v; }

  // ------------------------------------------------------------ wounds
  // Asked by applyHit before anything else: does the guard stop this blade?
  parries(by, contact, move, weapon) {
    if (contact.board) return this.bears(by, contact, move, weapon);
    if (contact.seg === 2 && this.bareheaded(by, contact, move)) return true;
    if (this.barred) { this.repel(4); return true; }
    if (this.ward) { this.repel(9); this.brain.parried?.(by); return true; }          // it does not even look
    if (this.act?.ward) return this.meets(by, contact, move);
    if (!this.guard || !this.aware || this.phase !== 'free' || this.fright > 0 || this.frozen || this.act) return false;
    if (move?.hold || move?.heavy || by.reply > 0) return false;                    // a heavy blow, or a reply
    if (contact.seg >= 7 && contact.seg <= 10) return false;                        // the legs
    if (Math.abs(wrapPi(yawOf(by.x - this.x, by.z - this.z) - this.yaw)) > 1.1) return false;
    this.shove(this.x - by.x, this.z - by.z, 1.3);
    this.brain.parried?.(by);
    return true;
  }
  // It has met what is strapped to his arm, and goes no further. Not for ever: it was half a shield, soon it is less, then it is an arm. What falls with all of its weight pushes the arm away.
  bears(by, contact, move, weapon) {
    const heavy = !!(move?.heavy || move?.hold), was = this.board, v = contact.vel, l = contact.speed || 1; this.board = Math.max(0, was - (heavy ? 2 : 1) * (weapon?.class === 'axe' ? 2 : 1));
    const way = [(v.x / l) * 1.6, 1.5, (v.z / l) * 1.6], off = was > 1 ? ['shield_half'] : []; if (!this.board) off.push('shield'); for (const n of off) this.sheds(n, way);
    if (heavy || !this.board) this.thrown(by, move); else { this.shove(this.x - by.x, this.z - by.z, 1.7); this.brain.parried?.(by); }
    return true;
  }
  // The first blow to his head only takes what was on it.
  bareheaded(by, contact, move) {
    const v = contact.vel, l = contact.speed || 1; if (!this.sheds('helm', [(v.x / l) * 2.6, 2.4, (v.z / l) * 2.6])) return false;
    if (move?.heavy || move?.hold) this.thrown(by, move); else { this.shove(this.x - by.x, this.z - by.z, 1.7); this.brain.parried?.(by); } return true;
  }
  // What the iron on him keeps of a blow there, unless it is a true one. On his chest only from the front: behind, there is a strap and nothing else.
  cloth(seg, back = 0, by = null) { if (by && this.brain.shell) return this.brain.shell(by); for (const o of this.body.stuck || []) if (IRON[o.name] && o.seg === seg && back < IRON[o.name]) return KEEPS; return 0; }
  // One thing less on him.
  sheds(name, vel = [0, 0.8, 0]) {
    if (name === 'wood') { if (!this.brain?.splits?.()) return false; this.ctx.bus.emit('shed', { who: this, name, vel, point: { x: this.x + Math.sin(this.yaw) * 0.6, y: 0.9, z: this.z + Math.cos(this.yaw) * 0.6 } }); return true; }      // what he holds breaks in two (planche.js)
    const o = this.body.stuck?.find((k) => k.name === name); if (!o) return false; const at = { x: o.p[0], y: o.p[1], z: o.p[2] }; this.body.unfasten(name, vel, [this.rng.range(-6, 6), this.rng.range(-3, 3), this.rng.range(-6, 6)]);
    this.brain?.bared?.(name); this.ctx.bus.emit('shed', { who: this, name, vel, point: at }); return true;
  }
  // What he had on him when he came, and has no longer.
  get bare() { const l = (this.spawn.wears || this.def.wears || []).filter((n) => !this.body.has(n)); if (this.split) l.push('wood'); return l; }
  // The arm is where he always strikes. It stops nothing else, nothing that goes under it, and nothing that falls with all of his weight.
  meets(by, contact, move) {
    const a = this.act, all = a.ward === 'any'; if (all ? a.t > a.up : a.ward !== WAY[move?.clip] || (contact.seg >= 7 && contact.seg <= 10)) return false;
    if (move.heavy || move.hold || by.reply > 0 || Math.abs(wrapPi(yawOf(by.x - this.x, by.z - this.z) - this.yaw)) > 1.3) return false;
    a.dur = Math.min(a.dur, a.t + 0.2); this.shove(this.x - by.x, this.z - by.z, 1.3); this.brain.parried?.(by); if (all) this.body.anim.recoil?.(0.7); else this.ctx.bus.emit('ward', { who: this, by, way: a.ward, point: contact.point }); return true;
  }
  // What no wound can take from it for now.
  get least() { return this.lasts || this.brain.least || 0; }
  // A blow that opens three bones is one blow. Counts them, and forgets when they stop coming.
  tally(r, within = 1.5) {
    const s = this.wounds.strike, t = this.now, c = this.taken;
    if (t - c.at > within) c.n = 0; c.at = t;
    if (s && s === c.by) return 0; c.by = s; c.n += r.heavy ? 2 : 1; return c.n;
  }
  // It tears itself away from what held it: the pain, the blow it was giving.
  wrest() { this.cancel(); this.hold = this.opened = this.twist = this.fright = 0; this.setPhase('free'); }
  // Asked before something comes off (never for the last blow): true when it holds.
  holds(r) { return (this.great && r.sever === SEG.head) || !!this.brain.holds?.(r); }
  // The great ones (data/crowd.js): how much they can still lose now, and what is really taken from them when dmg is asked for.
  get great() { return GREAT.has(this.type); }
  get room() { return this.great ? Math.max(0, this.maxHp * MOST_AT_ONCE - this.borne) : Infinity; }
  bleeds(dmg) { const d = Math.min(dmg, this.room); if (this.great) this.borne += d; return d; }
  // Throws the hero back, or along (x, z), without a wound. v / 9 = metres.
  repel(v, over = false, x = this.dx / this.d, z = this.dz / this.d) {
    const h = this.ctx.hero; if (!h.alive || h.iframe) return; if (this.hunts) { x = (h.x - this.x) / (this.far || 1); z = (h.z - this.z) / (this.far || 1); } if (over && h.brink?.(x, z)) { this.ctx.bus.emit('plunge', { hero: h, attacker: this, x, z }); return; }
    h.kx = (h.kx || 0) + x * v; h.kz = (h.kz || 0) + z * v;
  }
  // Asked before it dies: true when the body goes on without knowing.
  clings(result, contact) {
    if (this.doom > 0 || this.weak) return false;
    const head = result.sever === 2 || (contact && contact.seg === 2 && result.sever);
    if (!head || !this.brain.headless) return false;
    const t = this.brain.headless(); if (!(t > 0)) return false;
    this.hp = 0.01; this.doom = t; this.eyesTo = 0; this.eyes = 0; this.blind = true;
    if (!this.aware) { this.aware = true; this.noticedAt = this.now; }        // it had not seen anything coming: the arms still leave you the usual moment
    return true;
  }
  onHit(r, contact, by) {
    this.lastBy = by || this.lastBy; this.lastHit = r; if (by?.team === 'hero') this.sore = this.now + SORE;
    if (!this.alive) { this.over(); return; }
    this.woken(by); if (this.harks) { this.harks = false; this.hold = Math.min(this.hold, 0.2); this.opened = 0; }      // it hears you now
    if (r.kind === 'clash' || (r.dmg <= 0 && !r.stun)) return;
    const b = this.blow, gone = Number.isInteger(r.sever) && r.sever >= 0; if (contact.seg === 2 && this.body.has?.('hat')) { const v = contact.vel, l = contact.speed || 1; this.sheds('hat', [(v.x / l) * 1.9, 1.7, (v.z / l) * 1.9]); }      // a hat stops nothing
    const weight = (r.crit ? 2.5 : 1) + (r.heavy ? 1.2 : r.power > 1.35 && !r.crit ? 1 : 0);      // the last one is an axe: even its plain blows weigh
    // They do not feel. An ordinary cut never stops a blow that has begun: only a true or a heavy one does, or taking the arm that strikes.
    // Once the eyes have flared, the older ones do not even stop for that.
    const committed = b && b.stage !== 'recover' && !(gone && this.disarms(b)) && weight < (b.locked ? HOLDS : BENDS)[this.poise];
    if (by) this.shove(this.x - by.x, this.z - by.z, (1.3 + 24 * (r.stop || 0.05) + (r.crit ? 1 : 0)) * (committed ? 0.3 : 1) * (r.push || 1));
    if (gone) this.maim(); else if (r.fells && !committed && this.fell(contact)) { this.brain.hurt(r, by); return; }
    const armoured = committed || this.steady > 0 || (this.act && this.act.armour);
    this.poiseLeft -= weight;
    if (this.poiseLeft <= 0 && !armoured) {
      this.poiseLeft = this.poise;
      if (weight < 2 && !gone && this.brain.shrugs?.(r)) { this.brain.hurt(r, by); return; }     // it has not felt anything
      if (this.poise >= 1) this.steady = this.poise > 2 ? 4 : 2.2;
      this.stagger(0.24 + 0.1 * weight);
    }
    this.brain.hurt(r, by);
  }
  // Does this blow still have something to be done with?
  disarms(b) {
    if (this.legs < 2 || !this.hasHead) return true;
    const h = b.move.hands; if (!h && this.def.habits?.[this.weapon]?.two && !(this.hasR && this.hasL)) return true;      // what is held with both hands
    return !h || h === 'R' ? !this.hasR : h === 'L' ? !this.hasL : !(this.hasR || this.hasL);
  }
  // Its blade has met another one: the arc is lost.
  onClash() { const b = this.blow; if (b && b.stage === 'hit' && b.strike) b.strike.stopped = true; }
  woken(by) {
    if (!this.aware && by && by.team === 'hero') { if (this.asleep && this.spawn.up) this.stirs(); this.notice(); this.noticedAt = this.now - 0.2; }
  }
  stagger(t) {
    if (this.act && this.act.armour) return;
    this.cancel();
    this.hold = Math.max(this.hold, t);
    this.setPhase('stagger');
    this.body.anim.play(this.brain.reels || 'hurt', { dur: t + 0.06, blend: 0.06 });      // reels: how he takes it where he is now
  }
  // What he was standing with has gone out of him: whatever he was about to do, he does it on his knees. Those who crawl are there already.
  kneel(t, name = 'knees') {
    const clip = this.legs > 1 && !this.low && this.body.anim.clips?.has?.(name); this.act = null; this.steady = 0; if (!clip) { this.stagger(t); return; }
    this.cancel(); this.fright = this.twist = 0; this.hold = Math.max(this.hold, t); this.opened = this.hold; this.setPhase('stagger'); this.body.anim.play(name, { dur: this.hold + 0.04, blend: 0.05 });
  }
  // Somebody has said nothing, and it has heard it. It stands there with its arms down, and listens. What touches it then goes all the way in.
  hark(t) {
    this.cancel(); this.steady = this.fright = this.twist = 0; this.hold = Math.max(this.hold, t); this.opened = this.hold; this.harks = true; this.setPhase('stagger');
    if (this.legs > 1 && !this.low && this.body.anim.clips?.has?.('listen')) this.body.anim.play('listen', { dur: this.hold + 0.04, blend: 0.22 }); else this.body.anim.play('hurt', { dur: this.hold + 0.06, blend: 0.2 });
  }
  // Swept off its feet: it falls like a thing, lies there, and gets up. Not the heavy ones, and not twice in a row.
  fell({ vel, speed, point, strike }) {
    if (this.low || this.legs < 2 || this.mass > 1.5 || this.steady > 0 || this.doom > 0 || this.nailed > 0 || this.act?.armour || !this.body.flatten || (this.great && this.ctx.world?.abyss)) return false; const l = Math.max(speed, 1e-3);
    this.cancel(); this.fright = this.opened = this.twist = 0; this.poiseLeft = this.poise; this.felled = true; this.hold = 0.9; this.setPhase('down'); strike?.forget(this);                 // the sweep that takes him off his feet does not find him again on the way down
    this.body.flatten({ x: vel.x / l - (this.dx / this.d) * 0.7, y: 0.15, z: vel.z / l - (this.dz / this.d) * 0.7 }, 1.5, { x: this.x, y: Math.max(point.y, 1), z: this.z }); return true;
  }
  // What it has thrown takes it along: nobody has touched it, and it falls with its own blow.
  goesDown(yaw) {
    this.tips = false; if (this.low && !this.blow || this.legs < 2 || !this.body.flatten) return; this.cancel(); this.fright = this.twist = this.steady = 0; this.felled = true; this.rests = this.hold = this.opened = this.def.lies || 1; this.setPhase('down');
    const s = Math.sin(yaw), c = Math.cos(yaw); this.body.flatten({ x: s * 0.9 - c * 0.35, y: -0.25, z: c * 0.9 + s * 0.35 }, 1.6, { x: this.x + s * 0.2, y: this.def.height * 0.72, z: this.z + c * 0.2 }); this.director.falls?.(this, this.x + s * 0.6, this.z + c * 0.6);
  }
  // How it gets up, and how long it takes.
  get rises() { return this.back || !this.body.anim.clips?.has?.('rise') ? { clip: 'unseat_' + (this.brain.def?.class || 'hand'), from: 0.3, dur: 1.15 } : { clip: 'rise', from: 0, dur: this.def.lies ? 1.9 : this.def.voice === 'bone' ? 1.3 : 1.12 }; }
  onRise(x, z, yaw) {
    if (!this.alive) return; const { clip, from, dur } = this.rises, m = this.kit.moveCircle(x, z, this.radius, 0, 0, this.ctx.world, WALKING);
    this.x = m.x; this.z = m.z; this.yaw = yaw; this.spin = this.mx = this.mz = this.kx = this.kz = 0; this.hold = 0; this.steady = dur + 1.6; if (this.kit.floorAt(x, z, this.ctx.world) < -1) { this.fall(); return; }
    this.gesture(clip, dur, { at: dur * 0.5, fn: () => { this.felled = false; }, then: this.brain.home || 'hunt', from, blend: 0.4 }); this.setPhase('free');
  }
  // Steel met its blow: the arm goes behind, the chest is open. The heavy ones only lose their balance. spin: the clash turned it round, its back is there.
  thrown(by, move, spin) {
    this.claim(); if (this.brain.unbroken?.(by)) return; const t = this.brain.opens || (this.mass > 4 ? 0.62 : this.mass > 1.5 ? 0.72 : 0.92);
    this.act = null; this.cancel(); this.fright = 0; this.steady = 0; this.poiseLeft = Math.min(this.poiseLeft, 1);
    this.hold = this.opened = t; this.setPhase('stagger');
    this.shove(this.x - by.x, this.z - by.z, 3.2);
    const off = wrapPi(yawOf(by.x - this.x, by.z - this.z) - this.yaw); if (spin && this.mass < 4) this.twist = (off > 0 ? -1 : 1) * 2.5 + off;
    this.body.anim.play(this.body.anim.clips?.has?.('parried') ? 'parried' : 'hurt', { dur: t, blend: 0.045, mirror: !!this.def.iron });
  }
  // From outside (relics, bell, another corpse).
  // kind: 'stagger' (the body gives way), 'freeze' (it stops and stares), 'nail' (the feet do not come any more, the arms do), 'knees' (nothing it was doing goes on), 'haul' (the same, but its chest goes first), 'listen' (it hears something else).
  stun(t, kind = 'stagger') {
    if (!this.alive || this.def.friend) return; this.claim();
    if (kind === 'freeze') { if (!this.aware) return; if (this.blow && this.blow.locked) return; if (this.blow || this.act) { this.cancel(); this.setPhase('free'); } this.fright = Math.max(this.fright, t); }
    else if (kind === 'nail') { this.nailed = Math.max(this.nailed, t); this.stagger(Math.min(t, 0.55)); }
    else if (kind === 'knees' || kind === 'haul') this.kneel(t, kind === 'haul' ? 'hauled' : 'knees');
    else if (kind === 'listen') this.hark(t);
    else this.stagger(t);
  }
  fear(t) {
    if (this.strings || !this.alive || !this.aware || this.doom > 0 || (this.blow && this.blow.locked) || this.hold > 0) return;
    if (this.blow || this.act) { this.cancel(); this.setPhase('free'); }
    this.fright = Math.max(this.fright, t);
  }
  // Something was cut off: the body falls on one side, the mind finds another way.
  maim() {
    if (this.weapon && !this.hasR) this.weapon = null;
    if (this.board > 0 && this.legs < 2) for (const n of ['shield_half', 'shield']) this.sheds(n);                  // one does not hold that up and crawl
    this.brain.maimed();
    if (this.legs < 2 && !this.crawling) {                 // it falls on the side that is not there, and starts again from the ground
      this.crawling = true; this.guard = false;
      this.cancel(); this.hold = Math.max(this.hold, 0.75); this.fright = 0; this.setPhase('down');
    }
  }
  // The body has fallen like a thing, on the side that was not there any more. It goes on from where it lies.
  onFall(x, z, yaw) {
    if (!this.alive) return; this.felled = false;
    if (this.kit.floorAt(x, z, this.ctx.world) < -1) { this.x = x; this.z = z; this.fall(); return; }
    const m = this.kit.moveCircle(x, z, this.radius, 0, 0, this.ctx.world, WALKING);
    this.x = m.x; this.z = m.z; this.yaw = yaw; this.spin = this.mx = this.mz = this.kx = this.kz = 0; this.hold = clamp(this.hold, 0.3, 0.45);
    if (!(this.hasR || this.hasL)) this.doom = 4;                          // nothing left to pull itself with
  }
  freeze(on) {
    if (this.frozen === on || this.strings) return;
    this.frozen = on;
    if (on) { if (this.blow || this.act) { this.cancel(); this.setPhase('free'); } this.eyesTo = 0.25; }
    else { this.eyesTo = this.aware ? 0.8 : 0; if (this.aware && !(this.hold > 0)) this.goOn(); }
  }
  // Over the edge.
  fall() { this.perish(this.kx + this.mx, this.kz + this.mz, 0.4, 'fall'); }
  // Death that does not come straight from a blade: blood spent, fire, abyss.
  perish(dx, dz, power, kind) {
    if (!this.alive) return;
    const l = Math.hypot(dx, dz) || 1;
    this.alive = false; this.doom = 0;
    this.body.die({ x: dx / l, y: 0.1, z: dz / l }, power, { x: this.x, y: 1.2, z: this.z });
    this.over();
    const r = this.lastHit && kind !== 'fall' ? { ...this.lastHit, kill: true, kind } : { dmg: 0, crit: false, truth: null, sever: -1, kill: true, stop: 0, bite: 0, kind };
    this.ctx.bus.emit('kill', { target: this, attacker: this.lastBy, result: r });
  }
  // Once, when life has left, whoever took it.
  over() {
    if (this.buried) return;
    this.buried = true;
    const b = this.blow; if (b) { b.strike = null; this.blow = null; }
    this.act = null; this.phase = 'down'; this.eyesTo = 0; this.eyes = 0; this.guard = false; this.crawling = false;
    this.director.release(this);
    this.director.voice(this, 'death');
  }

  // ------------------------------------------------------------ appearance
  show(dt) {
    const a = this.body.anim, still = !this.blow && !this.act && !(this.hold > 0);
    if (this.flareT > 0) this.flareT -= dt;
    const to = this.def.living ? 0 : this.flareT > 0 ? 1.7 : this.eyesTo * (this.fright > 0 ? 0.35 : 1);
    this.eyes = damp(this.eyes, to, this.flareT > 0 ? 40 : 7, dt);
    if (still) {
      const p = this.posing;
      if (this.clipNow !== p) { this.clipNow = p; if (p === 'lie') a.pose('rise', { from: 0, rate: 0, loop: false }); else a.pose(p); }
    } else this.clipNow = null;
    // The legs go on walking under the loaded arm until the blow makes its own step.
    const b = this.blow, v = Math.hypot(this.vx, this.vz), legs = still || (b && b.stage === 'wind' && !b.locked);
    if (b) b.gone += a.drive || 0;
    a.loco(legs ? v : 0, v > 0.05 ? Math.atan2(this.vx, this.vz) : this.yaw);
    if (this.nerves > 0 && !b) this.twitch(dt);
    if (this.def.wears?.includes('maw_low')) { const open = b ? (b.stage === 'recover' ? 0.1 : b.stage === 'hit' ? 0 : Math.min(1, b.t * 3)) : this.brain.state === 'gathers' ? 0.75 : 0.12 + 0.1 * Math.sin(this.now * 2.6); this.body.gape = damp(this.body.gape || 0, open, b?.stage === 'hit' ? 40 : 9, dt); }
    if (this.guard !== this.stance) { this.stance = this.guard; this.brain.stance?.(a, this.guard); }
    const h = this.prey;
    if (this.lookAt === 1 && this.hasHead) this.body.look(h.x, 1.5, h.z);
    else if (this.lookAt === -1) this.body.look(this.x + Math.sin(this.yaw) * 0.7, 0, this.z + Math.cos(this.yaw) * 0.7);
    else this.body.look(null);
  }
  // They have forgotten how to stand still: the head, the back, one arm jump by themselves. `nerves`: how many times a second, asked by the brain.
  twitch(dt) {
    const r = this.body.react; if (!r?.kick || (this.ticT -= dt * this.nerves) > 0) return;
    const n = ++this.tics * 11 + this.id * 3.7, any = (k) => { const v = Math.sin((n + k) * 91.73) * 43758.5; return (v - Math.floor(v)) * 2 - 1; };      // looks only: the dice of the fight are not touched
    this.ticT = 0.4 + 1.2 * Math.abs(any(0));
    r.kick(J.Head, 15 * any(1), 19 * any(2), 16 * any(3)); r.kick(J.Spine, 8 * any(4), 7 * any(5), 8 * any(6));
    r.kick(any(7) > 0 ? J.LeftArm : J.RightArm, 17 * any(8), 8 * any(9), 17 * any(10));
  }
  dispose() { this.director?.release?.(this); this.body.dispose?.(); }
}

const STILL = 6;                           // steps until a body that never moves is where it is: after that it costs nothing
const WALKING = {}, PUSHED = { pushed: true }, NOMODS = {};
const IRON = { plate: 1.7, greave: 9, greave_r: 9, greave_l: 9, bracer: 9 }, KEEPS = 0.5;                  // radians from what he faces: how far round each piece goes; share of a blow it keeps
// Weapons of the dead: only what COMBAT needs to know about them.
const ARMS = {
  scie: { mesh: 'scie', class: 'axe', weight: 1.1, dmg: 1, crit: 1, truth: null, swing: 'swing_heavy' },
  capitaine: { mesh: 'capitaine', class: 'sword', weight: 1.15, dmg: 1, crit: 1, truth: null },
  chasse: { mesh: 'chasse', class: 'sword', weight: 0.8, dmg: 1, crit: 1, truth: null },
  epee_rouillee: { mesh: 'epee_rouillee', class: 'sword', weight: 1.05, dmg: 1, crit: 1, truth: null },
  hachette: { mesh: 'hachette', class: 'axe', weight: 0.9, dmg: 1, crit: 1, truth: null },
  lance: { mesh: 'lance', class: 'spear', weight: 1.1, dmg: 1, crit: 1, truth: null },
  or: { mesh: 'or', class: 'sword', weight: 0.9, dmg: 1, crit: 1, truth: null },
  fourche: { mesh: 'fourche', class: 'spear', weight: 1.1, dmg: 1, crit: 1, truth: null, swing: 'swing_sword' },
  serpe: { mesh: 'serpe', class: 'dagger', weight: 0.5, dmg: 1, crit: 1, truth: null },
  gourdin: { mesh: 'gourdin', class: 'axe', weight: 1.35, dmg: 1, crit: 1, truth: null, dull: true, swing: 'swing_heavy' },
  faux: { mesh: 'faux', class: 'axe', weight: 1.25, dmg: 1, crit: 1, truth: null, swing: 'swing_heavy' },
  troncon: { mesh: 'troncon', class: 'sword', weight: 0.7, dmg: 1, crit: 1, truth: null },
  doree: { mesh: 'doree', class: 'dagger', weight: 0.5, dmg: 1, crit: 1, truth: null },
  veille: { mesh: 'veille', class: 'sword', weight: 1.6, dmg: 1, crit: 1, truth: null, swing: 'swing_heavy' },
  beche: { mesh: 'beche', class: 'axe', weight: 1.3, dmg: 1, crit: 1, truth: null, swing: 'swing_heavy' },
  planche: { mesh: 'planche', class: 'axe', weight: 1.35, dmg: 1, crit: 1, truth: null, dull: true, swing: 'swing_heavy' },
  porte: { mesh: 'porte', class: 'axe', weight: 1.45, dmg: 1, crit: 1, truth: null, dull: true, swing: 'swing_heavy' },
  banc: { mesh: 'banc', class: 'axe', weight: 1.5, dmg: 1, crit: 1, truth: null, dull: true, swing: 'swing_heavy' },
  pince: { mesh: 'pince', class: 'dagger', weight: 0.55, dmg: 1, crit: 1, truth: null },
  hallebarde: { mesh: 'hallebarde', class: 'spear', weight: 1.35, dmg: 1, crit: 1, truth: null, swing: 'swing_heavy' },
  supplice: { mesh: 'supplice', class: 'axe', weight: 1.7, dmg: 1, crit: 1, truth: null, swing: 'swing_heavy' },
  masse_apprenti: { mesh: 'masse_apprenti', class: 'axe', weight: 1.9, dmg: 1, crit: 1, truth: null, dull: true, swing: 'swing_heavy' },
  burin: { mesh: 'burin', class: 'dagger', weight: 0.4, dmg: 1, crit: 1, truth: null },
  pieu: { mesh: 'planche', class: 'spear', weight: 0.8, dmg: 1, crit: 1, truth: null, swing: 'swing_sword' },
};
export { ARMS as DEAD_ARMS };
