import { MOVES, WEAPONS } from '../data/weapons.js';
import { clamp, lerp, smooth, turnTowards, wrapPi, yawOf } from '../core/mathx.js';

// The hero. Heavy but obedient: a command is answered in the very step it arrives, the weight comes after.
// The distance is never corrected for the player: the tip of the sword kills, the middle does not.
const RUN = 4.6, WALK = 1.75, TURN = 14, AIM = 12;
const REACH = { sword: 3.4, dagger: 3.2, spear: 4.4, axe: 3.4 };     // how far a blow looks for somebody to aim at
const GAP = { sword: 0.42, dagger: 0.16, spear: 0.7, axe: 0.34 };    // the step forward stops this far from their skin
export const DODGE = { dur: 0.36, dist: 3.0, safe0: 0.03, safe1: 0.25, rest: 0.4 };
const KEEP = { strike: 0.22, load: 0.45, dodge: 0.42 };              // how long a command waits for its turn: no flick is ever lost
const CHARGE = 0.25;                                                 // held this long after the wind-up: fully loaded

export class Player {
  constructor(ctx) {
    this.ctx = ctx;
    this.team = 'hero'; this.type = 'hero'; this.radius = 0.3; this.poise = 0; this.hp = this.maxHp = 1;
    this.x = this.z = this.yaw = this.vx = this.vz = 0;
    this.wounds = { total: 0, seg: {} };
    this.mods = { sight: 1 };                                        // read by the dead and by applyHit
    this.steer = { x: 0, z: 0, mag: 0 };                             // where the thumb points, in world space
    this.act = { id: '', move: null, def: null, t: 0, pt: 0, heavy: false, advance: 0, charged: false, hits: 0, slot: 0 };
    this.targets = [];
    this.body = null; this.strike = null; this.token = 0; this.slot = 0; this.noise = 0;
    this.revive();
  }

  revive() {
    this.light = 1; this.alive = true; this.phase = 'free'; this.iframe = false; this.loading = false; this.held = false;
    this.want = null; this.wantT = 0; this.wantX = this.wantZ = 0;
    this.chain = 0; this.chainT = 0; this.dodgeT = 0; this.rest = 0; this.charges = 1; this.maxCharges = 1;
    this.safe = 0; this.stagger = 0; this.reply = 0; this.target = null; this.locked = 0; this.auto = null; this.still = 0;
    this.vx = this.vz = this.kx = this.kz = 0; this.wounds.total = 0; this.wounds.seg = {}; this.token++;
    this.act.move = null;
  }

  equip(id) { this.weapon = id; this.weaponDef = WEAPONS[id]; this.chain = 0; this.body?.equip(id); }
  place(x, z, yaw) { this.x = x; this.z = z; this.yaw = yaw; this.vx = this.vz = this.kx = this.kz = 0; const b = this.body; if (b) { b.x = x; b.z = z; b.y = 0; b.yaw = yaw; } }

  // ---- commands -----------------------------------------------------------------------------------------------------
  command(e) {
    if (!this.alive || (this.locked > 0 && e.type !== 'release')) return;
    if (e.type === 'strike') this.ask('strike');
    else if (e.type === 'load') { this.held = true; this.ask('load'); }
    else if (e.type === 'release') { this.held = false; if (this.loading) this.letGo(); else if (this.want === 'load') this.wantT = Math.max(this.wantT, KEEP.load); }
    else if (e.type === 'dodge') { this.held = false; this.ask('dodge', e.x || 0, -(e.y || 0)); }      // y > 0 is up the screen, that is -z. A held finger that is thrown will never say that it lets go
    if (e.type !== 'release') this.auto = null;
  }
  ask(what, x = 0, z = 0) { if (this.want === 'dodge' && what === 'strike' && this.wantT > 0.1) return; this.want = what; this.wantT = KEEP[what]; this.wantX = x; this.wantZ = z; }

  canStrike() {
    const p = this.phase, a = this.act;
    if (p === 'free') return true;
    if (p === 'recover') return a.pt >= a.move.end * a.move.chain;
    return p === 'dodge' && this.dodgeT >= DODGE.dur * 0.78;                   // the end of a dodge flows into the blow
  }
  canDodge() {
    if (this.charges <= 0) return false;
    const p = this.phase, a = this.act;
    return p === 'free' || p === 'recover' || (p === 'wind' && (this.loading || a.t < a.move.wind * 0.6)) || (p === 'stagger' && this.stagger < 0.1) || (p === 'dodge' && this.dodgeT > 0.22);
  }

  // ---- one step -----------------------------------------------------------------------------------------------------
  step(dt) {
    const b = this.body;
    if (!this.alive) { b.update(dt); return; }
    const a = this.act;
    a.t += dt; a.pt += dt;
    if (this.safe > 0) this.safe -= dt;
    if (this.reply > 0) this.reply -= dt;
    if (this.locked > 0) this.locked -= dt;
    if (this.noise > 0) this.noise -= dt;
    if (this.phase === 'free' && this.chainT > 0) { this.chainT -= dt; if (this.chainT <= 0) this.chain = 0; }
    if (this.phase !== 'dodge' && this.charges < this.maxCharges) { this.rest -= dt; if (this.rest <= 0) this.charges = this.maxCharges; }
    if (this.phase === 'stagger') { this.stagger -= dt; if (this.stagger <= 0) this.setPhase('free'); }
    if (this.phase === 'dodge') { this.dodgeT += dt; if (this.dodgeT >= DODGE.dur) { this.setPhase('free'); this.chainT = 0.35; } }
    if (this.want) this.serve(dt);
    this.iframe = this.safe > 0 || (this.phase === 'dodge' && this.dodgeT >= DODGE.safe0 && this.dodgeT <= DODGE.safe1);
    if (this.loading) this.hold();
    this.face(dt);
    this.walk(dt);
    b.x = this.x; b.z = this.z; b.yaw = this.yaw;
    b.update(dt);
    if (this.phase === 'hit' && this.strike) this.cut();
  }

  serve(dt) {
    const w = this.want;
    if (w === 'dodge' ? this.canDodge() : this.canStrike()) {
      this.want = null;
      if (w === 'dodge') this.dodge(this.wantX, this.wantZ); else if (w === 'load') this.blow(true); else this.blow(false);
      return;
    }
    if (w === 'load' && this.held) return;                                    // a finger that stays down keeps asking
    this.wantT -= dt; if (this.wantT > 0) return;
    this.want = null; if (this.loading && !this.held) this.letGo();            // the dodge could not be had: the blow it came from leaves
  }

  setPhase(p) { if (p === this.phase) return; this.phase = p; if (p === 'free') { this.strike = null; this.act.move = null; } this.ctx.bus.emit('phase', { who: this, phase: p, move: this.act.id }); }

  // ---- blows --------------------------------------------------------------------------------------------------------
  blow(heavy) {
    const w = this.weaponDef, a = this.act, list = w.light, slot = this.chain % list.length;
    a.heavy = heavy; a.slot = slot; a.id = heavy ? w.heavy : list[slot];
    a.def = heavy ? heavyOf(a.id, w.class) : MOVES[a.id]; a.move = a.def;
    a.t = a.pt = 0; a.advance = 0; a.charged = false; a.hits = 0; a.swung = false;
    this.chain = heavy ? 0 : slot + 1; this.chainT = 0.6;
    this.loading = heavy; this.auto = null; this.still = 0;
    this.target = this.aim();
    const low = this.target ? null : this.fallen(); this.body.aimAt = low; if (low) this.aimYaw = yawOf(low.x - this.x, low.z - this.z);
    const token = ++this.token, m = a.move;
    this.strike = new this.ctx.kit.Strike(this.body, m, w); this.cleave = null;
    this.setPhase('wind');
    this.body.anim.play(m.clip, { wind: m.wind, hit: m.hit, end: m.end, hold: heavy, blend: heavy ? 0.12 : 0.07, onPhase: (p) => { if (token === this.token) this.onPhase(p); } });
    this.ctx.relics?.onStrike(a);
    if (heavy && !this.held) this.letGo();
  }

  onPhase(p) {
    if (!this.alive) return;
    this.act.pt = 0;
    if (p === 'hit') { this.loading = false; this.setPhase('hit'); }
    else if (p === 'recover') { if (this.phase === 'hit' && !this.act.hits) this.ctx.bus.emit('miss', { attacker: this }); this.setPhase('recover'); }
    else if (p === 'end' && this.phase !== 'dodge' && this.phase !== 'stagger') this.setPhase('free');
  }

  hold() {
    const a = this.act;
    if (!a.charged && a.t >= a.move.wind + CHARGE) { a.charged = true; this.ctx.bus.emit('charged', { hero: this }); }
  }
  letGo() { this.loading = false; this.body.anim.release?.(); }

  // Who is this blow for? The stick decides, otherwise whoever stands in front, then whoever is close.
  aim() {
    const s = this.steer, led = s.mag > 0.25, face = led ? yawOf(s.x, s.z) : this.yaw, reach = REACH[this.weaponDef.class];
    let best = null, bs = 1e9;
    for (const e of this.ctx.enemies) {
      if (!e.alive || e.hidden) continue;
      const dx = e.x - this.x, dz = e.z - this.z, d = Math.hypot(dx, dz) - e.radius;
      if (d > reach) continue;
      const off = Math.abs(wrapPi(yawOf(dx, dz) - face));
      if (led && off > 1.31) continue;
      const s0 = d + off * (led ? 1.6 : 0.9) - (e === this.target ? 0.35 : 0) - (e.phase === 'wind' || e.phase === 'hit' ? 0.3 : 0);
      if (s0 < bs) { bs = s0; best = e; }
    }
    if (!best && led) this.aimYaw = face; else this.aimYaw = best ? null : this.yaw;
    return best;
  }

  // Nobody stands here any more: the blow bends down to what lies in front.
  fallen() {
    const face = this.aimYaw ?? this.yaw; let best = null, bd = 2.4;
    for (const e of this.ctx.enemies) {
      const b = e.body; if (e.alive || e.voided || !b?.rag || b.rag.gone) continue;
      const dx = b.x - this.x, dz = b.z - this.z, d = Math.hypot(dx, dz); if (d < bd && Math.abs(wrapPi(yawOf(dx, dz) - face)) < 1.2) { bd = d; best = b; }
    }
    return best;
  }

  cut() {
    const list = this.targets, a = this.act; list.length = 0;
    for (const e of this.ctx.enemies) if (e.alive && Math.abs(e.x - this.x) < 5 && Math.abs(e.z - this.z) < 5) list.push(e);
    const cs = this.strike.step(list);
    for (let i = 0; i < cs.length; i++) { a.hits++; this.land(cs[i], a, false); }
    this.hack(a);
  }
  // What has just fallen can still be cut. It does not slow the blade meant for the living.
  hack(a) {
    const list = this.targets; list.length = 0;
    for (const e of this.ctx.enemies) { const b = e.body; if (!e.alive && !e.voided && b.rag && !b.rag.gone && Math.abs(b.x - this.x) < 3 && Math.abs(b.z - this.z) < 3) list.push(e); }
    if (!list.length) return;
    const s = this.cleave ||= new this.ctx.kit.Strike(this.body, a.move, this.weaponDef), cs = s.step(list);
    for (let i = 0; i < cs.length && i < 2; i++) { const c = cs[i]; c.target.lastBy = this; this.ctx.kit.applyHit(this, c.target, c, a.move, this.weaponDef, NOMODS); }
  }

  // Every blow that touches goes through here, the echo of the wedding ring too.
  land(contact, a, echo, who = this) {
    const { kit, relics } = this.ctx, mods = relics ? relics.modsFor(this, contact.target, a, echo) : this.mods;
    const r = kit.applyHit(who, contact.target, contact, a.move, this.weaponDef, mods);
    relics?.onHit(contact, r, a, echo);
    return r;
  }

  // ---- dodge --------------------------------------------------------------------------------------------------------
  dodge(x, z) {
    let l = Math.hypot(x, z);
    if (l < 0.2) { const s = this.steer; if (s.mag > 0.15) { x = s.x; z = s.z; } else { x = -Math.sin(this.yaw); z = -Math.cos(this.yaw); } l = Math.hypot(x, z) || 1; }
    this.token++; this.strike = null; this.loading = false; this.stagger = 0; this.auto = null; this.still = 0;
    this.dx = x / l; this.dz = z / l; this.dodgeT = 0; this.charges--; this.rest = DODGE.rest;
    this.perfect = false; this.seen = null;
    const yaw = yawOf(this.dx, this.dz), back = Math.abs(wrapPi(yaw - this.yaw)) > 2.0;     // backwards: eyes stay on them
    this.dodgeYaw = back ? yaw + Math.PI : yaw; this.dodgeBack = back;
    this.setPhase('dodge');
    this.body.anim.play(back ? 'dodge' : 'roll', { dur: DODGE.dur + 0.1, blend: 0.05 });
    this.ctx.relics?.onDodge();
    this.ctx.bus.emit('dodge', { hero: this, perfect: false, attacker: null });
  }
  // A blow has just gone through where you were.
  onPerfect(attacker) { if (this.phase !== 'dodge' || this.perfect) return false; this.perfect = true; this.reply = 1.2; this.replyTo = attacker; this.rest = Math.min(this.rest, 0.15); return true; }

  // ---- facing and walking -------------------------------------------------------------------------------------------
  // Walking softly near one of them: he does not take his eyes off it. Running: he goes where he goes.
  threatNear(range) {
    let best = null, bd = range;
    for (const e of this.ctx.enemies) { if (!e.alive || e.awake === false || e.hidden) continue; const d = Math.hypot(e.x - this.x, e.z - this.z) - e.radius; if (d < bd) { bd = d; best = e; } }
    return best;
  }
  face(dt) {
    const p = this.phase, s = this.steer;
    if (p === 'wind') {
      const t = this.target;
      if (t && t.alive) this.yaw = turnTowards(this.yaw, yawOf(t.x - this.x, t.z - this.z), AIM * dt);
      else if (this.loading && s.mag > 0.2) this.yaw = turnTowards(this.yaw, yawOf(s.x, s.z), AIM * 0.6 * dt);
      else if (this.aimYaw !== null) this.yaw = turnTowards(this.yaw, this.aimYaw, AIM * dt);
      if (this.loading && (!t || !t.alive)) this.target = this.aim();
    } else if (p === 'dodge') this.yaw = turnTowards(this.yaw, this.dodgeYaw, 30 * dt);
    else if (p === 'free') {
      const run = s.mag >= 0.45, foe = run ? null : this.threatNear(s.mag > 0.08 ? 5 : 3.6);
      if (foe) this.yaw = turnTowards(this.yaw, yawOf(foe.x - this.x, foe.z - this.z), (s.mag > 0.08 ? TURN * 0.7 : 6) * dt);
      else if (s.mag > 0.08) this.yaw = turnTowards(this.yaw, yawOf(s.x, s.z), TURN * dt);
      else if (this.auto) this.yaw = turnTowards(this.yaw, yawOf(this.auto.x - this.x, this.auto.z - this.z), TURN * 0.5 * dt);
      else if (this.gaze != null) this.yaw = turnTowards(this.yaw, this.gaze, 5 * dt);
    }
  }

  walk(dt) {
    const p = this.phase, s = this.steer, a = this.act, free = this.locked <= 0;
    let gx = 0, gz = 0, up = RUN / 0.12, down = RUN / 0.09;
    if (s.mag >= 0.08) this.auto = null;                                                                  // the thumb takes over for good, or he would go back to where he was being led once it lets go
    if ((p === 'free' || p === 'recover' || (p === 'wind' && this.loading)) && free) {
      const m = s.mag; let v = m < 0.08 ? 0 : m < 0.45 ? lerp(0.7, WALK, (m - 0.08) / 0.37) : lerp(WALK, RUN, smooth((m - 0.45) / 0.12));
      if (this.loading) v = Math.min(v, RUN * 0.35);
      if (p === 'recover') { const k = a.move ? a.pt / a.move.end : 1; v *= smooth((k - 0.45) / 0.4); if (k > 0.8 && m > 0.3) { this.token++; this.body.anim.stop?.(); this.setPhase('free'); } }
      if (v > 0) { gx = s.x / m * v; gz = s.z / m * v; }
    }
    if (p === 'free' && this.auto && s.mag < 0.08) {
      const ax = this.auto.x - this.x, az = this.auto.z - this.z, l = Math.hypot(ax, az);
      if (l < 0.12) { this.auto.done?.(); this.auto = null; } else { const v = Math.min(this.auto.speed || WALK, l * 5); gx = ax / l * v; gz = az / l * v; }
    }
    let vx = this.vx, vz = this.vz;
    if (p === 'dodge') {
      const k = clamp(this.dodgeT / DODGE.dur), v = DODGE.dist / DODGE.dur * 1.6 * Math.pow(1 - k, 0.6);   // integrates to exactly DODGE.dist
      vx = this.dx * v; vz = this.dz * v;
    } else {
      const ex = gx - vx, ez = gz - vz, e = Math.hypot(ex, ez), faster = gx * gx + gz * gz > vx * vx + vz * vz;
      const lim = (p === 'wind' && !this.loading ? 34 : p === 'hit' ? 60 : faster ? up : down) * dt;
      if (e <= lim) { vx = gx; vz = gz; } else { vx += ex / e * lim; vz += ez / e * lim; }
    }
    this.vx = vx; this.vz = vz;
    let dx = vx * dt, dz = vz * dt;
    if (a.move && (p === 'wind' || p === 'hit') && !(this.loading && s.mag > 0.08)) {                       // the step that carries the blow; a loaded one begins it too, unless he is already walking
      const drive = this.body.anim.drive; let part = drive;
      if (drive === undefined) { const wind = a.move.wind, f = p === 'hit' ? 0.62 + 0.38 * clamp(a.pt / a.move.hit) : 0.62 * smooth((Math.min(a.t, wind) / wind - 0.4) / 0.6); part = Math.max(0, f - a.advance); a.advance = Math.max(a.advance, f); }
      const go = this.room(part * a.move.step);
      dx += Math.sin(this.yaw) * go; dz += Math.cos(this.yaw) * go;
    }
    if (this.kx || this.kz) { dx += this.kx * dt; dz += this.kz * dt; const f = Math.exp(-9 * dt); this.kx *= f; this.kz *= f; if (this.kx * this.kx + this.kz * this.kz < 0.01) this.kx = this.kz = 0; }
    if (p !== 'dodge') { const o = this.apart(dt); dx += o.x; dz += o.z; }
    const m = this.ctx.kit.moveCircle(this.x, this.z, this.radius, dx, dz, this.ctx.world);
    this.x = m.x; this.z = m.z;
    this.speed = Math.hypot(vx, vz); this.moving = this.speed > 0.3;
    if (this.speed > 3.2 && p === 'free') this.noise = 0.3;                                                // a run can be heard
    this.still = this.speed < 0.15 && p === 'free' ? this.still + dt : 0;
    if (p === 'free' || this.loading) this.body.anim.loco(this.speed, this.speed > 0.05 ? yawOf(vx, vz) : this.yaw);
    else this.body.anim.loco(0, this.yaw);
  }

  // How far the blow may still carry him before he walks into somebody.
  room(want) {
    if (want <= 0) return 0;
    const fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), gap = GAP[this.weaponDef.class];
    for (const e of this.ctx.enemies) {
      if (!e.alive) continue;
      const dx = e.x - this.x, dz = e.z - this.z, f = dx * fx + dz * fz, side = Math.abs(dx * fz - dz * fx);
      if (f > 0 && side < e.radius + 0.25) want = Math.min(want, Math.max(0, f - e.radius - this.radius - gap));
    }
    return want;
  }

  // Bodies do not occupy the same place.
  apart(dt) {
    let ox = 0, oz = 0;
    for (const e of this.ctx.enemies) {
      if (!e.alive || e.phase === 'down') continue;
      const dx = this.x - e.x, dz = this.z - e.z, min = this.radius + e.radius, d2 = dx * dx + dz * dz;
      if (d2 >= min * min || d2 < 1e-6) continue;
      const d = Math.sqrt(d2), push = Math.min((min - d) * 12 * dt, min - d);
      ox += dx / d * push; oz += dz / d * push;
    }
    APART.x = ox; APART.z = oz; return APART;
  }

  // ---- wounds -------------------------------------------------------------------------------------------------------
  // Called last by applyHit: the light has already been taken.
  onHit(r, contact, attacker) {
    if (!this.alive) return;
    if (!(r.bite > 0) && this.ctx.relics?.guard(attacker)) return;            // the dented helmet took it
    this.token++; this.strike = null; this.loading = false; this.held = false; this.want = null; this.auto = null; this.chain = 0;
    const heavy = clamp((r.bite || 0.3) / 0.6, 0.6, 1.5);
    let dx = this.x - (attacker?.x ?? this.x), dz = this.z - (attacker?.z ?? this.z), l = Math.hypot(dx, dz) || 1;
    this.kx = dx / l * 6.5 * heavy; this.kz = dz / l * 6.5 * heavy; this.vx = this.vz = 0;
    this.safe = 0.55; this.stagger = 0.24 + 0.1 * heavy; this.phase = 'free'; this.setPhase('stagger');
    this.body.anim.play('hurt', { dur: this.stagger + 0.12, blend: 0.05 });
  }

  feed(v) { if (this.alive) this.light = clamp(this.light + v, 0, 1); }
}

const APART = { x: 0, z: 0 }, NOMODS = { dmg: 1 };
const HEAVY = {};
// Weapons without a proper heavy clip load the thrust: slower, deeper. A dagger has no shaft for the other hand: one long step, one arm.
export function heavyOf(id, cls) {
  const m = MOVES[id]; if (m.hold) return m;
  const clip = cls === 'dagger' ? 'light3' : m.clip;
  return (HEAVY[clip] ||= { ...m, clip, wind: 0.42, end: 0.56, step: 1.25, dmg: 2, sever: 1.6, stop: 0.1, chain: 0.8, hold: true });
}
