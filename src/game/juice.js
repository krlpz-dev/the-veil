import { shown } from '../core/glass.js';
import { LATER } from './later.js';
import { bus } from '../core/bus.js';
import { BIOMES } from '../data/biomes.js';
import { OFFICE, pale } from '../data/spells.js';
import { WEAPONS } from '../data/weapons.js';
import { clamp, damp, smooth } from '../core/mathx.js';
import { SEG } from '../anim/skeleton.js';
import { stuffOf } from '../ui/stuff.js';

// Everything that happens gets its share of stillness, sound, blood and movement. Restraint: if everything shouts, nothing does.
//   a wound        a short stop, a small push of the picture along the blade
//   a true blow    a white star, two frames of flash, the rest of the world goes quiet for half a second
//   the last one   time itself hesitates
const LEAD = { swing_light: 0.09, swing_sword: 0.12, swing_heavy: 0.25 };   // where each swing is loudest
const SEWS = 8;                                                        // metres: from there one hears a thread go through cloth
const GUIDE = { see: 5.5, out: 0.8, wait: 2.4, round: 3.4, far: 2, rest: 8, slow: 1.4 };   // metres and seconds: how far from him the light may look, towards somebody or up the road; how long after a gesture it stays with him; how gently it comes back when he strikes at nothing
const LOUD = { bouclier: 'shield', garde: 'plate' };                     // who is heard walking, as long as he has that on
const vec = () => ({ x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
const steel = (id) => { const w = WEAPONS[id]; return !!w?.leaves || (!w?.poor && (w?.class === 'sword' || w?.class === 'dagger')); };      // its blade breaks, and not its haft
const V = vec(), W = vec(), AX = vec(), BX = vec(), UP = { x: 0, y: 0.6, z: 0 };
const GRACE = 1.5;                                                       // seconds: the voices of a level
const LIMB = { [SEG.head]: 2.4, [SEG.torso]: 2.2, [SEG.thighL]: 2, [SEG.thighR]: 2 };   // seconds a stump goes on beating

export class Juice {
  constructor(game) {
    this.g = game; this.ctx = game.ctx; this.owed = []; this.musicK = null; this.quiet = 0; this.warned = new WeakMap(); this.low = 0; this.lowSent = -1; this.voids = []; this.steel = new WeakSet(); this.greats = new WeakMap();
    this.ahead = { x: 0, z: 0, dx: 0, dz: 0 };                                  // the point the light looks at
    this.ctx.audio.keep?.('grace', GRACE, 1);                                   // made now, not in the middle of a fight
    this.calm = !!globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.lost = this.still = 0; this.round = 9; this.fork = 0; this.road = { x: 0, z: 0, on: false };
    const on = (n, f) => bus.on(n, f.bind(this));
    this.off = [
      on('phase', this.phase), on('hit', this.hit), on('sever', this.sever), on('burst', this.burst), on('worn', this.worn), on('torn', this.torn), on('wound', this.wound), on('break', this.snap), on('kill', this.kill), on('clash', this.clash), on('shed', this.shed), on('parry', this.parry), on('guard', this.guard), on('cue', this.cue), on('gasp', this.gasp), on('cast', this.cast), on('work', this.work), on('use', this.use), on('hurt', this.hurt), on('perfect', this.perfect), on('dodge', this.dodge), on('slip', this.slip),
      on('charged', this.charged), on('foot', this.foot), on('land', this.land), on('slide', this.slide), on('sleep', this.sleep), on('clear', this.clear), on('burn', this.burn), on('first', this.firsts), on('heat', this.heat), on('relic', this.relic), on('nail', this.nail), on('grab', this.grab), on('sews', this.sews), on('scrape', this.scrape), on('sheath', this.sheath), on('bump', this.bump), on('learn', this.learn), on('notch', this.notch), on('level', this.level), on('power', this.power), on('mood', this.mood),
    ];
  }
  dispose() { for (const f of this.off) f(); }

  // Somebody has walked into him.
  bump({ who, hero }) {
    if (hero !== this.ctx.hero) return; const { stage } = this.ctx, dx = hero.x - who.x, dz = hero.z - who.z, l = Math.hypot(dx, dz) || 1; hero.body?.react?.shove(hero.body.pos, dx / l, 0, dz / l, 0.45, 1, hero.x - (dx / l) * 0.2, 1.3, hero.z - (dz / l) * 0.2);
    this.play('body_fall', this.at(who.x, who.z, { gain: 0.5, rate: 1.3 })); stage.cam.kick(dx / l, dz / l, 0.06); stage.cam.shake(0.04, 0.18); this.buzz(18);
  }
  // ---- small helpers ------------------------------------------------------------------------------------------------
  play(name, o) { this.ctx.audio.play(name, o); }
  at(x, z, o = {}) { const h = this.ctx.hero; o.x = x - (this.g.tx ?? h.x); o.z = z - (this.g.tz ?? h.z); return o; }
  buzz(ms) { if (this.ctx.meta.settings.vibration && globalThis.navigator?.vibrate) { try { navigator.vibrate(ms); } catch { /* not allowed here */ } } }
  kind(t) { return t?.body?.asset?.flesh || 'red'; }
  // The void took this one: no blood, nothing falls.
  erased(who, r) { return !!r && !r.corpse && (r.void || (!!r.truth && this.mine(who) && this.ctx.relics.has('page'))); }
  mine(who) { const h = this.ctx.hero; return who === h || who?.echoOf === h; }

  // ---- the hero's blade ---------------------------------------------------------------------------------------------
  phase({ who, phase }) {
    const h = this.ctx.hero;
    if (who !== h) return;
    const swing = h.weaponDef.swing, a = h.act;
    if (phase === 'hit' && a.move && !a.heavy) {                                  // a wrist whistles, a whole back roars
      this.play(swing, { gain: 0.62 + 0.36 * a.amp, rate: 1.14 - 0.26 * a.amp, delay: a.move.hit * 0.45 - (LEAD[swing] || 0.1) });
      if (a.amp > 0.55) this.ctx.stage.cam.kick(Math.sin(h.yaw), Math.cos(h.yaw), 0.05 * (a.amp - 0.3));
    } else if (phase === 'hit' && a.heavy) { this.play('swing_heavy', { gain: 1, rate: 1.12, delay: -0.14 }); this.play(swing === 'swing_heavy' ? 'swing_sword' : swing, { gain: 0.7, rate: 0.9, delay: -0.05 }); this.ctx.stage.cam.kick(Math.sin(h.yaw), Math.cos(h.yaw), 0.04); }
  }

  // Alone, he puts it away: one hears it because nothing else is to be heard.
  sheath({ what, dur, id }) {
    const { audio, hero } = this.ctx, small = id === 'dague' ? 1.3 : id === 'or' ? 0.88 : 1, haft = !!hero.body.sheath.at?.loop;
    if (haft) { if (what === 'home') audio.leather?.('hang', { gain: 0.3 }); else if (what === 'out') audio.leather?.('hang', { gain: 0.16, rate: 1.25 }); }
    else audio.leather?.(what, { dur, rate: small, gain: what === 'home' ? 0.24 : what === 'in' ? 0.16 : 0.2 });
  }

  // He has learnt something, in the middle of it: the bar shows, and a nail on stone for a new rank. A whole level: light falls on him once, a few voices answer it, and some of his own comes back to him (growth.js).
  learn({ path, v }) { if (v > 0.005) this.ctx.ui.powers?.learn(path); }
  notch({ path, n }) { this.ctx.audio.stone?.('grind', { dur: 0.13, gain: 0.2, rate: 1.9 }); this.ctx.ui.powers?.learn(path, n); }
  level() { const { hero, stage } = this.ctx; this.ctx.audio.stuff?.('grace', { dur: GRACE, gain: 0.62 }); this.ctx.ui.graces?.(shown(stage.toScreen({ x: hero.x, y: 0, z: hero.z }))); stage.fx.wave(V.set(hero.x, 0.02, hero.z), 2.6, 0.9); stage.fx.embers(V.set(hero.x, 0.4, hero.z), 10); this.buzz([14, 60, 24]); }
  // A card he uses with his thumb. What it does to the others is seen on them.
  power({ hero, id, target }) {
    const { stage, kit } = this.ctx, mine = hero === this.ctx.hero, feel = mine ? this.ctx.feel : null, { fx } = stage, low = V.set(hero.x, 0.02, hero.z), wave = (r, t) => fx.wave(low, r, t), up = (y) => W.set(hero.x, y, hero.z); if (mine) this.buzz(18);
    if (id === 'cry') { this.play('bell_far', { gain: 1, rate: 0.8 }); this.play('abom_slam', { gain: 0.4, rate: 1.3 }); wave(5, 0.5); stage.cam.shake(0.1, 0.35); feel?.stop(0.05); }
    else if (id === 'verdict') { this.play('clang', { gain: 0.35, rate: 1.7 }); const b = kit.blade?.(hero.body); if (b) fx.glint(AX.set(b.bx, b.by, b.bz), 1.4, 'load'); }
    else if (id === 'nail') this.play('swing_light', { gain: 0.6, rate: 1.5 });
    else if (id === 'second') { this.play('dodge', { gain: 0.6, rate: 0.7 }); fx.dust(low, 0.7, 7); }
    else if (id === 'bleed') { this.play('sever', { gain: 0.35, rate: 1.5 }); fx.blood(up(1.1), BX.set(0.4, 0.6, 0.4), 0.5); stage.decals.splat(hero.x, hero.z, 0.3); }
    else if (id === 'stone') { this.ctx.audio.stone?.('grind', { dur: 0.5, gain: 0.7, rate: 0.7 }); this.play('step_stone', { gain: 0.9, rate: 0.6 }); fx.dust(low, 0.9, 12); fx.chips(up(0.6), BX.set(0, 1.4, 0), 6); }
    else if (id === 'suture') { this.play('light_in', { gain: 0.7, rate: 1.1 }); fx.embers(up(0.9), 8); }
    else if (id === 'smoke') { this.play('light_out', { gain: 0.8, rate: 0.8 }); fx.dust(low, 1.6, 26); wave(3.5, 0.7); }
    else if (id === 'cinder') { this.play('fire_ignite', { gain: 1, rate: 0.9 }); fx.embers(up(0.5), 26); wave(4.5, 0.5); }
    else if (id === 'blackstep') { this.play('void_open', { gain: 0.7, rate: 1.5 }); fx.dust(low, 0.8, 10); wave(1.6, 0.5); }
    else if (id === 'offering') { this.play('sever', { gain: 0.4, rate: 0.8 }); this.play('abom_slam', { gain: 0.3, rate: 0.8 }); fx.blood(up(1.1), BX.set(0.2, 0.9, 0.2), 0.8); stage.decals.splat(hero.x, hero.z, 0.5); wave(2, 0.6); }
    else if (id === 'fever') { this.play('dodge', { gain: 0.7, rate: 1.4 }); fx.embers(up(1), 7); wave(1.6, 0.35); }
    else if (id === 'gust') { this.play('dodge', { gain: 1, rate: 0.5 }); fx.dust(low, 2.2, 30); wave(4.5, 0.4); stage.cam.shake(0.07, 0.25); }
    else if (id === 'knell') { this.play('bell_far', { gain: 1, rate: 0.55 }); wave(6.5, 1); feel?.stop(0.09); stage.cam.shake(0.06, 0.4); }
    else if (id === 'dice') { this.play('step_stone', { gain: 0.35, rate: 2.2 }); const b = kit.blade?.(hero.body); if (b) fx.glint(AX.set(b.bx, b.by, b.bz), 1.1, 'load'); }
    else if (id === 'twice') this.play('light_in', { gain: 0.4, rate: 1.5 });
    else if (id === 'vanish') { this.play('light_out', { gain: 0.6, rate: 1.1 }); fx.dust(low, 1, 14); }
    else if (target && (id === 'mirror' || id === 'trick' || id === 'ram' || id === 'quake' || id === 'bundle' || id === 'hooked')) {
      const there = AX.set(target.x, 0.02, target.z), far = (o) => this.at(target.x, target.z, o);
      if (id === 'mirror') { this.play('hit_flesh', far({ gain: 0.7, rate: 1.2 })); fx.blood(W.set(target.x, 1.2, target.z), BX.set(target.x - hero.x, 0.5, target.z - hero.z), 0.4); }
      else if (id === 'trick') fx.dust(there, 0.6, 6);
      else if (id === 'ram') { this.play('body_fall', far({ gain: 0.6, rate: 1.3 })); fx.dust(there, 0.7, 8); stage.cam.shake(0.05, 0.15); }
      else if (id === 'quake') { this.play('abom_slam', far({ gain: 0.5, rate: 1.2 })); fx.wave(there, 2.6, 0.4); fx.dust(there, 1.2, 12); }
      else if (id === 'bundle') { this.play('fire_ignite', far({ gain: 0.8 })); fx.embers(W.set(target.x, 0.5, target.z), 16); }
      else this.play('swing_light', { gain: 0.7, rate: 0.7 });
    }
    else if (id === 'held') { this.play('bell_far', { gain: 0.5, rate: 0.5 }); this.play('light_in', { gain: 0.5, rate: 0.5 }); }
    else if (id === 'grace') { this.play('light_in', { gain: 1, rate: 0.55 }); this.play('bell_far', { gain: 0.6, rate: 0.7 }); feel?.stop(0.14); feel?.slow?.(0.2, 0.9); wave(5, 0.9); if (mine) this.flash(); }
    else if (id === 'doll') { this.play('limb_drop', { gain: 0.8, rate: 0.8 }); this.play('light_in', { gain: 0.9, rate: 0.7 }); feel?.stop(0.12); feel?.slow?.(0.2, 0.6); wave(4, 0.7); if (mine) this.flash(); }
  }

  charged({ hero }) {
    const { stage } = this.ctx, b = this.ctx.kit.blade?.(hero.body);
    if (b) stage.fx.glint(V.set(b.bx, b.by, b.bz), 1, 'load');
    this.play('clang', { gain: 0.12, rate: 1.9 });
    this.buzz(8);
  }

  hit({ attacker, target, contact, result: r }) {
    const { hero, stage, feel, audio } = this.ctx;
    if (target === hero || !r || r.kind === 'none' || r.kind === 'dodge') return;
    if (r.spell) { this.taken(attacker, target, contact.point, r); return; }
    const mine = this.mine(attacker), echo = !!attacker?.echoOf, p = contact.point, v = contact.vel, voided = this.erased(attacker, r), kind = voided ? 'void' : this.kind(target), bone = kind === 'black', cut = r.sever >= 0, truth = r.truth && !r.corpse;
    if (mine) {
      if (!echo) feel.stop(truth ? 0.078 : r.stop || 0.05);
      const l = Math.hypot(v.x, v.z) || 1;
      stage.cam.kick(v.x / l, v.z / l, truth ? 0.17 : r.corpse ? 0.04 : 0.07 + 0.05 * Math.min(1, r.dmg));
      this.buzz(truth ? 25 : 12);
    }
    const soft = (mine ? 1 : 0.6) * (r.corpse ? 0.7 : 1);
    if (truth) {
      stage.fx.glint(p, 1.15, 'true');
      if (!echo) { this.flash(); audio.duck(0.75, 0.5); }
      stage.cam.shake(0.05, 0.22);
      this.play('hit_crit', this.at(p.x, p.z, { gain: soft }));
    } else this.play(bone ? 'hit_bone' : 'hit_flesh', this.at(p.x, p.z, { gain: 0.9 * soft, rate: r.kind === 'blunt' ? 0.82 : 0.95 + Math.random() * 0.1 }));
    if (!voided) {
      stage.fx.blood(p, v, clamp((truth ? 0.8 : r.corpse ? 0.2 : r.kind === 'blunt' ? 0.14 : 0.3) + (cut ? 0.2 : 0) + (r.kill ? 0.15 : 0)), kind, mine ? this.from(attacker) : undefined);
      if (truth) this.play('blood_splat', this.at(p.x, p.z, { gain: 0.6 * soft, delay: 0.16 }));
    }
    if (r.great && !r.corpse) this.great(attacker, target, contact, mine, bone);
    if (r.iron) { this.play('clang', this.at(p.x, p.z, { gain: 0.5 * soft, rate: 0.72 })); audio.stuff?.('plate', { dur: 0.3, gain: 0.8 * soft, rate: 1.15, x: p.x, z: p.z, made: true }); stage.fx.sparks(p, V.set(-v.x * 0.03, 0.7, -v.z * 0.03), 8); }          // most of it has stayed in what he has on
    if ((bone || cut) && !voided) stage.fx.chips(p, v, bone ? 6 : 3);
    if (r.kill && voided) this.swallow(target);
  }
  // All of his weight behind it, and it went in where it had to: the air opens along the blade, everything is held a little longer, then the ground takes what is left of the blow.
  // Once for a blow: whoever else it goes through has the wound and the sound of it, not the ground again.
  great(who, target, { point: p, vel: v, strike }, mine, bone) {
    const { stage, feel, audio } = this.ctx, { fx, cam } = stage, last = this.greats.get(who); if (last && (strike ? strike === last.strike : this.g.time - last.t < 0.8)) return; this.greats.set(who, { strike, t: this.g.time });      // the blow of somebody else comes without its name: two of them are never that close
    const o = this.at(p.x, p.z), l = Math.hypot(v.x, v.z) || 1, big = target.def?.big ? 1.25 : 1, low = W.set(target.x, 0.02, target.z), b = /^(thrust|stab)/.test(who.act?.id || '') && who.body?.blade;      // a thrust goes the way the blade points, not the way its edge slides
    fx.cleave(p, b ? V.set(b.bx - b.ax, b.by - b.ay, b.bz - b.az) : v, who, big * (who.weaponDef?.class === 'dagger' ? 0.75 : 1), !!b); fx.wave(low, 1.5 * big, 0.38); fx.dust(low, 0.8, 8); stage.post.heaves?.(target.x, target.z);
    this.play('swing_heavy', { ...o, gain: 0.95, rate: 1.45 }); this.play('abom_slam', { ...o, gain: 0.62, rate: 0.82, delay: 0.03 }); this.play('hit_bone', { ...o, gain: 0.85, rate: bone ? 0.6 : 0.68, delay: 0.02 }); audio.stone?.('thud', { dur: 0.1, gain: 0.9, rate: 0.7, delay: 0.05, x: o.x, z: o.z, made: true });
    if (!mine) { cam.shake(0.05, 0.25); return; }
    feel.stop(0.14); feel.slow(0.32, 0.2); cam.kick(v.x / l, v.z / l, 0.2); cam.shake(0.13, 0.36); if (!this.calm) cam.punch?.(0.045); this.buzz([45, 30, 70]);
  }
  // Two pictures of white, never twice in half a second: a scythe through a crowd must not blink. None at all when the phone asks for calm.
  flash() { if (this.calm || this.g.time - (this.flashed ?? -9) < 0.5) return; this.flashed = this.g.time; this.ctx.stage.post.flash?.(); }
  from(a) { FROM.from.x = a.x; FROM.from.z = a.z; return FROM; }

  sever({ target, seg, point, dir, result }) {
    const { stage } = this.ctx, b = target.body, kind = this.kind(target), voided = this.erased(target.lastBy || this.ctx.hero, result);
    this.play('sever', this.at(point.x, point.z, { gain: 0.95 }));
    if (voided) { const l = b.part?.(seg); if (l?.mesh) this.vanish(l.mesh, 0.7); else if (l) l.piece.remove?.(); return; }
    stage.fx.gibs(point, dir, kind === 'black' ? 3 : 5, kind);
    const dur = (LIMB[seg] || 1.4) * (kind === 'black' ? 0.45 : 1) * (result?.corpse ? 0.4 : 1);
    if (b?.stump) stage.fx.spurt((o) => (b.stump(seg, o, W), o), (o) => (b.stump(seg, V, o), o), dur, kind);
    // what was cut off bleeds too, for a shorter while
    const l = b?.part?.(seg);
    if (l && kind === 'red') stage.fx.spurt((o) => o.set(l.piece.pos[0], l.piece.pos[1], l.piece.pos[2]), (o) => o.set(0, 0.35, 0.2), dur * 0.35, kind);
  }

  // What does not cut leaves nothing of a head that could roll away.
  burst({ target, seg, point: p, dir, result }) {
    const { stage } = this.ctx, b = target.body, kind = this.kind(target), dry = kind === 'black', o = this.at(p.x, p.z); if (this.erased(target.lastBy || this.ctx.hero, result)) return;
    this.play('hit_bone', { ...o, gain: 1.15, rate: 0.68 }); this.play('sever', { ...o, gain: 0.55, rate: 0.7 }); this.play('blood_splat', { ...o, gain: 0.75, rate: 0.84, delay: 0.09 });
    stage.fx.gibs(p, dir, dry ? 4 : 8, kind); stage.fx.chips(p, dir, 8, dry ? 'black' : 'bone'); stage.fx.blood(p, V.set((dir?.x || 0) * 3, 3.2, (dir?.z || 0) * 3), dry ? 0.5 : 0.8, kind);
    if (b?.stump) stage.fx.spurt((q) => (b.stump(seg, q, W), q), (q) => (b.stump(seg, V, q), q), LIMB[seg] * (dry ? 0.45 : 1.1), kind);
    stage.cam.shake(0.07, 0.24);
  }

  // What he picked up: it says so a few times, then it says nothing. Wood cracks along the grain, iron rings short.
  weak(h, k) { const b = h.body.blade; return V.set(b.ax + (b.bx - b.ax) * k, b.ay + (b.by - b.ay) * k, b.az + (b.bz - b.az) * k); }
  worn({ hero: h, id, left }) {
    const { stage, audio } = this.ctx, iron = steel(id), p = this.weak(h, iron ? 0.45 : 0), mine = h === this.ctx.hero, o = this.at(p.x, p.z), gain = 0.62 - 0.07 * left;
    if (iron) { this.play('clang', { ...o, gain: gain * 0.4, rate: 1.9, delay: 0.05 }); stage.fx.sparks(p, UP, 3); } else { audio.stuff?.('crack', { dur: 0.2 - 0.03 * left, gain, delay: 0.05, ...o }); stage.fx.chips(p, UP, left < 3 ? 3 : 2, 'wood'); }
    if (mine) this.buzz([0, 40, 9]);
  }
  // What covered him comes off in pieces.
  torn({ hero: h, thing: t }) {
    const { stage, audio } = this.ctx, iron = stuffOf(t) === 'iron', p = { x: h.x, y: 1.1, z: h.z }, o = this.at(p.x, p.z);
    if (iron) { this.play('clang', { ...o, gain: 0.5, rate: 0.8, delay: 0.04 }); stage.fx.sparks(p, UP, 6); } audio.stuff?.(iron ? 'snap' : 'cloth', { dur: 0.35, gain: 0.8, rate: 0.8, ...o }); if (h === this.ctx.hero) this.buzz([20, 30, 40]);
  }
  snap({ hero: h, id, stuck }) {
    const { stage, feel, audio } = this.ctx, iron = steel(id), p = this.weak(h, iron ? 1 : 0.12), mine = h === this.ctx.hero, o = this.at(p.x, p.z);
    if (iron) { this.play('clang', { ...o, gain: 0.95, rate: 1.42 }); stage.fx.sparks(p, UP, 12); } else stage.fx.chips(p, UP, 12, 'wood');
    audio.stuff?.('snap', { dur: 0.3, gain: iron ? 0.5 : 1.15, ...o }); if (stuck) this.play('hit_bone', { ...o, gain: 0.5, rate: 0.8, delay: 0.02 });
    if (!mine) return; feel.stop(0.1); stage.cam.shake(0.09, 0.26); this.buzz([28, 26, 46]);
  }

  // The void does not break: it takes. A body, or a piece of it, is black, then it is not.
  vanish(mesh, dur) {
    const u = mesh.material?.uniforms; if (!u?.uVoid) { mesh.visible = false; return; }
    this.ctx.stage.fx.void(mesh, { dur, onDone: () => { mesh.visible = false; } });
  }
  swallow(target) {
    const b = target.body; target.voided = true;
    if (!b.mesh) return;
    for (const m of [b.mesh, b.capeMesh, b.wmesh, b.smesh, ...b.loose.map((l) => l.mesh)]) if (m) this.vanish(m, 1.1); if (b.u?.uVoid) this.voids.push({ b, t: 0 });
    this.play('void_open', this.at(target.x, target.z, { gain: 0.35, rate: 1.5, delay: -0.95 }));
  }

  // The same for somebody who is not dead, all of him at once. What it gives back undoes it: his body is still there in another life.
  takes(b, dur) {
    const l = [b.mesh, b.capeMesh, b.wmesh, b.smesh, ...(b.loose || []).map((o) => o.mesh)].filter((m) => m?.visible); for (const m of l) this.vanish(m, dur);
    return () => { for (const m of l) { m.visible = true; const u = m.material?.uniforms; if (u?.uVoid) u.uVoid.value = 0; } };
  }

  kill({ attacker, result }) {
    const { hero, feel } = this.ctx;
    if (attacker === hero && result && !result.burn && !result.truth) feel.stop(0.07);
  }

  // Old iron on somebody's arm: it rings low, the wood behind it knocks.
  board(a, b, p, heavy) {
    const { stage, feel, audio } = this.ctx, dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, o = this.at(p.x, p.z);
    this.play('clang', { ...o, gain: 0.7, rate: 0.62 }); audio.stuff?.('knock', { dur: 0.2, gain: 0.9, rate: heavy ? 0.7 : 0.86, x: o.x, z: o.z, made: true }); stage.fx.sparks(p, V.set(dx / l * 0.4, 0.8, dz / l * 0.4), 7); stage.fx.chips(p, V.set(dx / l * 0.5, 0.6, dz / l * 0.5), heavy ? 10 : 5, 'wood');
    if (a === this.ctx.hero) { feel.stop(heavy ? 0.1 : 0.08); stage.cam.kick(-dx / l, -dz / l, 0.06); stage.cam.shake(0.07, 0.2); this.buzz(heavy ? [26, 24, 18] : 24); }
  }
  // Something has come off him: half a shield, a helmet.
  shed({ point: p, name }) { if (name === 'hat') { this.soft(p.x, p.z, 0.7); return; } const { stage, audio } = this.ctx, o = this.at(p.x, p.z), wood = /^(shield|wood)/.test(name); if (wood) audio.stuff?.('burst', { dur: 0.35, gain: 1, x: o.x, z: o.z }); this.play('clang', { ...o, gain: 0.6, rate: wood ? 0.5 : 0.8, delay: 0.05 }); stage.fx.chips(p, V.set(0, 1, 0), wood ? 14 : 5, wood ? 'wood' : 'stone'); }

  clash({ a, b, point, contact, move }) {
    const { stage, feel, hero } = this.ctx; if (contact?.board) { this.board(a, b, point, !!(move?.heavy || move?.hold)); return; }
    if (b !== hero && b.act?.ward && !b.armed) { this.bone(a, b, point); return; }
    this.play('clang', this.at(point.x, point.z, { gain: 1 }));
    stage.fx.sparks(point, V.set(0, 1, 0), 14);
    if (a === hero || b === hero) { feel.stop(0.07); stage.cam.shake(0.06, 0.2); this.buzz(18); }
  }

  // It knew. The blade is in the bone of an arm, as in a dry trunk, and it stays there.
  bone(a, b, p) {
    const { stage, feel } = this.ctx, dx = a.x - b.x, dz = a.z - b.z, l = Math.hypot(dx, dz) || 1, o = this.at(p.x, p.z);
    this.play('hit_bone', { ...o, gain: 1.2, rate: 0.66 }); this.play('clang', { ...o, gain: 0.34, rate: 0.52 });
    stage.fx.chips(p, V.set(dx / l * 0.5, 0.5, dz / l * 0.5), 9, 'black'); stage.fx.sparks(p, V, 3);
    feel.stop(0.095); stage.cam.kick(-dx / l, -dz / l, 0.08); stage.cam.shake(0.07, 0.2); this.buzz([22, 30, 14]);
  }

  // The best instant of the night: everything stops, one clear note, the picture leans towards the one who is thrown open, then time comes back slowly.
  parry({ hero, attacker, point: p, x, z, heavy }) {
    const { stage, feel, audio } = this.ctx, dx = attacker.x - hero.x, dz = attacker.z - hero.z, l = Math.hypot(dx, dz) || 1, o = this.at(p.x, p.z);
    feel.stop(0.09); feel.slow(0.28, heavy ? 0.42 : 0.34);
    audio.duck(0.7, 0.5);
    this.play('clang', { ...o, gain: 1.25, rate: heavy ? 0.78 : 1.04 }); this.play('hit_bone', { ...o, gain: 0.7, rate: 0.72 }); this.play('swing_heavy', { gain: 0.6, rate: 0.55, delay: 0.02 });
    W.set(dx / l * 4 - x * 5, 2.4, dz / l * 4 - z * 5); stage.fx.sparks(p, W, heavy ? 34 : 26); stage.fx.sparks(p, V.set(-dz / l * 3, 3, dx / l * 3), 8);
    stage.fx.glint(p, 1.5, 'true'); this.flash();
    stage.cam.kick(dx / l, dz / l, 0.19); stage.cam.shake(heavy ? 0.12 : 0.07, 0.22);
    stage.fx.dust(V.set(hero.x, 0.04, hero.z), 0.4, heavy ? 12 : 6);
    this.buzz(heavy ? 55 : 35);
  }
  guard() { this.play('swing_light', { gain: 0.4, rate: 1.45, delay: -0.05 }); this.play('clang', { gain: 0.07, rate: 2.1 }); }
  // Now. Always the same star, always the same small dry sound, on the hand or on the point that is coming.
  cue({ who, hand }) {
    const { stage, hero } = this.ctx, b = who.body; if (Math.hypot(who.x - hero.x, who.z - hero.z) > 7) return;
    if (who.armed && b.tip) b.tip(V); else if (b.hand) b.hand(V, hand); else V.set(who.x, who.def.height * 0.75, who.z);
    stage.fx.glint(V, who.def.height > 2.3 ? 1.7 : 1.25, 'load');
    this.play('ui_tick', this.at(who.x, who.z, { gain: 1, rate: 0.8 }));
  }
  // Nothing left in the chest.
  gasp({ hero: h }) { this.play('hurt', { gain: 0.4, rate: 0.64 }); this.ctx.stage.fx.dust(V.set(h.x + Math.sin(h.yaw) * 0.3, 1.5, h.z + Math.cos(h.yaw) * 0.3), 0.12, 3); this.buzz(10); }

  // He drinks, he chews, he ties a knot. rate: how fast his hands go; the sounds follow them.
  use({ hero: h, item, what, rate, chosen }) {
    const { audio, stage } = this.ctx, how = item.how, s = 1 / rate; if (h !== this.ctx.hero || chosen) return;                 // chosen: he is looking at himself, and that page has sounds of its own
    if (what === 'begin') { audio.stuff?.('cloth', { dur: 0.34, gain: 0.3 }); if (how === 'bind') audio.stuff?.('linen', { dur: 0.34 * s, gain: 0.34, delay: 0.5 * s }); }
    else if (what === 'take') { if (how === 'drink') audio.stuff?.('gulp', { dur: 0.72 * s, gain: 0.55, delay: 0.52 * s }); else if (how === 'eat') audio.stuff?.('chew', { dur: 0.62 * s, gain: 0.5, delay: 0.24 * s }); else for (let i = 0; i < 3; i++) audio.stuff?.('cloth', { dur: 0.3 * s, gain: 0.32, rate: 1.1 + 0.08 * i, delay: (0.4 + 0.38 * i) * s }); }
    else if (what === 'done') { this.play('light_in', { gain: 0.4, rate: 0.7 }); stage.gaze.feed?.(0.12); this.buzz([8, 40, 14]); this.play('hurt', { gain: 0.2, rate: 0.6, delay: 0.12 }); }
    else if (what === 'broken') { audio.stuff?.('cloth', { dur: 0.2, gain: 0.4, rate: 0.8 }); if (how === 'drink') this.play('clang', { gain: 0.1, rate: 0.6 }); }
  }

  // ---- black magic --------------------------------------------------------------------------------------------------
  // It makes no light and it does not shout. Everything else goes quiet first, and what it does is heard as something that is missing.
  cast({ hero: h, id, bone, what, call: c, work, empty, nobody }) {
    const { stage, audio, feel } = this.ctx, mine = h === this.ctx.hero, F = stage.fx.field, o = this.at(h.x, h.z), hand = (l) => { const s = Math.sin(h.yaw), k = Math.cos(h.yaw); l.ax = h.x + s * 0.5; l.az = h.z + k * 0.5; l.ay = 1.2; return l; };
    if (what === 'deaf') { if (!mine) return; audio.stuff?.('cloth', { dur: 0.18, gain: 0.3 }); this.play('ui_tick', { gain: 0.35, rate: nobody ? 0.8 : empty ? 0.42 : 0.6 }); this.buzz(6); }
    else if (pale(id)) { if (what === 'begin') audio.stuff?.('cloth', { dur: 0.3, gain: 0.32, ...o }); else if (what === 'sent') { audio.stuff?.('strike', { dur: 0.5, gain: 0.35, rate: 0.7, ...o }); if (mine) this.buzz([10, 40, 18]); } }      // a flame: nothing goes quiet
    else if (id === OFFICE && what === 'sent') { F?.close(true); audio.stuff?.('murmur', { dur: 1.6, gain: 0.8, rate: 0.6, ...o }); this.play('bell_far', { ...o, gain: 0.35, rate: 0.7 }); stage.fx.wave?.(V.set(h.x, 0.02, h.z), 8.5, 0.8); if (mine) this.buzz([20, 60, 30]); }
    else if (what === 'begin') {
      if (mine) audio.duck(0.8, c.wind + 0.5); audio.stuff?.('cloth', { dur: 0.3, gain: 0.32, ...o }); this.play('whisper', { ...o, gain: 0.5, rate: 1.5 }); if (bone) audio.stuff?.('crack', { dur: 0.16, gain: 0.5, delay: c.wind * 0.6, ...o });
      if (id === 'tear' || (id === 'thread' && !c.target)) F?.open((l) => { hand(l); l.bx = h.x + Math.sin(h.yaw) * c.def.reach; l.bz = h.z + Math.cos(h.yaw) * c.def.reach; l.by = 1.12; });
      else if (c.target) F?.open((l) => { hand(l); l.bx = c.target.x; l.bz = c.target.z; l.by = 1.15; }, 0.4);
      else if ((id === 'noon' || id === 'hands') && c.at) F?.open((l) => { hand(l); l.ay = 0.35; l.bx = c.at.x; l.bz = c.at.z; l.by = 0.02; }, 0.35);
    } else if (what === 'broken') { F?.close(false); audio.stuff?.('cloth', { dur: 0.2, gain: 0.35, rate: 0.8, ...o }); }
    else if (what === 'sent') {
      F?.close(true); if (bone) { this.play('bone_break', { ...o, gain: 0.8 }); stage.fx.gibs(V.set(h.x + Math.sin(h.yaw) * 0.5, 1.2, h.z + Math.cos(h.yaw) * 0.5), W.set(0, 0.4, 0), 4, 'void'); } stage.fx.black?.add(work); if (LATER[id]) LATER[id](this, { h, o, mine, work, c });
      if (id === 'tear') {
        stage.post.torn = work; if (mine) feel.stop(0.075); stage.cam.kick(-work.ux, -work.uz, 0.16); stage.cam.shake(0.05, 0.3);
        audio.stuff?.('tear', { dur: 0.26, gain: 1.1, rate: 0.62, ...o }); this.play('void_bolt', { ...o, gain: 0.75, rate: 1.1 }); this.buzz([34, 30, 12]);
      } else if (id === 'thread') { audio.stuff?.('nail', { dur: 0.13, gain: 0.8, rate: 1.5, ...o }); this.play('swing_light', { ...o, gain: 0.5, rate: 1.7 }); if (mine) this.buzz(12); }
      else if (id === 'noon') {
        const at = this.at(work.x, work.z); this.play('void_open', { ...at, gain: 0.95, rate: 0.62 }); this.play('abom_slam', { ...at, gain: 0.3, rate: 0.55 }); audio.stuff?.('tear', { dur: 0.42, gain: 0.7, rate: 0.45, ...at });
        if (mine) { feel.stop(0.05); audio.duck(0.75, 1.6); this.buzz([16, 50, 40]); } stage.cam.shake(0.06, 0.5); stage.fx.dust(V.set(work.x, 0.05, work.z), 1.8, 14);
      } else if (id === 'rubbed') { for (let i = 0; i < 7; i++) audio.stuff?.('nail', { dur: 0.075, gain: 0.75, rate: i % 2 ? 0.92 : 1.12, delay: 0.05 * i, ...o }); if (mine) this.buzz([8, 42, 8, 42, 8, 42, 8]); }
      else if (id === 'cloth') { audio.stuff?.('cloth', { dur: 0.5, gain: 0.7, rate: 0.62, ...o }); audio.stuff?.('cloth', { dur: 0.36, gain: 0.45, rate: 0.8, delay: 0.24, ...o }); this.play('void_open', { ...o, gain: 0.3, rate: 1.7 }); if (mine) this.buzz([10, 60, 10]); }
      else if (id === 'hush') { stage.still = work; for (const b of [h.body, this.ctx.hero.body]) b?.apart?.(1); audio.hush(0.75, 0.5); audio.duck(1, Math.max(0.8, work.left - 0.4)); if (mine) feel.stop(0.06); this.buzz(24); }
    }
  }
  // What has left his hand goes on, and something comes of it (game/works.js).
  work({ hero: h, id, what, work: w, target: e, gives }) {
    const { stage, audio, feel, hero } = this.ctx, mine = h === hero, p = e || w.target || h, o = this.at(p.x, p.z); if (LATER[id]) { LATER[id + '_' + what]?.(this, { h, o, mine, work: w, e, p, gives }); return; }
    if (id === 'thread' && what === 'has') { this.play('hit_bone', { ...o, gain: 0.6, rate: 0.5 }); audio.leather?.('hang', { gain: 0.5, rate: 0.8 }); if (mine) feel.stop(0.05); }
    else if (id === 'thread' && what === 'pulls') { audio.stuff?.('cloth', { dur: 0.3, gain: 0.7, rate: 1.5, ...o }); audio.stuff?.('crack', { dur: 0.12, gain: 0.55, rate: 1.3, ...o }); if (mine) { const l = Math.hypot(p.x - h.x, p.z - h.z) || 1; stage.cam.kick(-(p.x - h.x) / l, -(p.z - h.z) / l, 0.12); this.buzz([10, 24, 30]); } }
    else if (id === 'noon' && what === 'has') this.play('whisper', { ...o, gain: 0.55, rate: 0.62 });
    else if (id === 'cloth' && what === 'takes') { audio.hush?.(0.16, 0.5); this.play('void_open', { ...o, gain: 0.55, rate: 1.5, delay: 0.12 }); if (mine) { feel.stop(0.1); feel.slow?.(0.35, 0.35); this.buzz(46); } }
    else if (id === 'cloth') audio.stuff?.('cloth', { dur: 0.4, gain: 0.4, rate: 0.75, ...o });
    else if (id === 'rubbed') { audio.stuff?.('nail', { dur: 0.16, gain: 0.45, rate: 0.7, ...o }); audio.stuff?.('cloth', { dur: 0.2, gain: 0.3, ...o }); }
    else if (id === 'hush') { for (const b of [h.body, hero.body]) b?.apart?.(0); if (mine) this.play('whisper', { gain: 0.4, rate: 1.2 }); }
  }
  // One of them was there. No blood, and no star: it is only that something of him is not there any more.
  taken(by, target, p, r) {
    const { stage, feel } = this.ctx, v = W.set(target.x - by.x, 1, target.z - by.z), o = this.at(p.x, p.z);
    this.play('hit_bone', { ...o, gain: 0.55, rate: 0.55 }); this.play('sever', { ...o, gain: 0.5, rate: 0.6 }); if (r.corpse) return; if (this.mine(by)) { feel.stop(0.05); this.buzz(18); }
    stage.fx.blood(p, v, r.kill ? 0.55 : 0.75, 'void'); if (r.kill) this.swallow(target);
  }

  // It has gone deep: what it has opened is said at the top of the picture, where his bag hangs, because that is where it can be taken care of.
  wound({ hero, wound }) { if (hero === this.ctx.hero) this.ctx.ui.wounded?.(wound); }

  // ---- the hero's body ----------------------------------------------------------------------------------------------
  hurt({ hero, bite, attacker, contact, result }) {
    if (!(bite > 0)) return;                                                   // the helmet took it
    const { stage, feel, audio } = this.ctx, dx = hero.x - (attacker?.x ?? hero.x), dz = hero.z - (attacker?.z ?? hero.z), l = Math.hypot(dx, dz) || 1;
    const holds = !!result?.grips; feel.stop(holds ? 0.05 : 0.11); feel.slow(0.45, 0.16);
    stage.cam.kick(dx / l, dz / l, holds ? 0.06 : 0.2); stage.cam.shake(0.1 + 0.12 * bite, 0.35);
    stage.post.hit?.(bite); this.buzz(60);
    const p = contact?.point; V.set(p?.x ?? hero.x, p?.y ?? 1.25, p?.z ?? hero.z); W.set(dx / l * 5, 1.5, dz / l * 5);
    const flat = !!result?.knock; stage.fx.blood(V, W, holds ? 0.16 : flat ? 0.3 : 0.45 + bite * 0.45, 'red'); if (flat) { this.play('clang', { gain: 0.5, rate: 0.46 }); feel.slow(0.3, 0.3); }          // the flat of an iron, as wide as a face
    stage.gaze.wound?.(bite);
    audio.duck(0.85, 0.45);                                                    // the fight goes away for an instant: only his own body is heard
    if (holds) { audio.stuff?.('slap', { dur: 0.24, gain: 0.9, rate: 0.78, made: true }); this.play('hurt', { gain: 0.8, delay: 0.03 }); return; }          // nothing is broken. Something has him
    this.play('hit_flesh', { gain: 1, rate: 0.86 }); this.play('hurt', { gain: 1.25, delay: 0.03 });
  }

  dodge({ hero, perfect }) {
    if (perfect || hero !== this.ctx.hero) return;
    this.play('dodge', { gain: 0.7 });
    this.ctx.stage.fx.dust(V.set(hero.x, 0.05, hero.z), 0.35, 5);
  }

  // He is behind them: a run one hardly hears, or nothing at all and an outline that comes apart.
  slip({ hero: h, shade, what, work }) {
    const { stage } = this.ctx, mine = h === this.ctx.hero, o = this.at(h.x, h.z);
    if (what === 'there') { stage.fx.black?.add(work); LATER.step(this, { h, o, mine, work }); return; }
    if (shade) { this.ctx.audio.stuff?.('cloth', { dur: 0.18, gain: 0.35, rate: 0.7, ...o }); return; }
    this.play('swing_light', { ...o, gain: 0.45, rate: 0.72 }); this.ctx.audio.stuff?.('cloth', { dur: 0.3, gain: 0.4, rate: 1.25, ...o }); stage.fx.dust(V.set(h.x, 0.05, h.z), 0.5, 8); if (mine) this.buzz(12);
  }

  // Something lethal went through where he was. Time belongs to him for an instant.
  perfect({ hero }) {
    const { stage, feel, audio } = this.ctx;
    feel.slow(0.3, 0.4);
    audio.duck(0.6, 0.45);
    this.play('swing_heavy', { gain: 0.75, rate: 0.6, delay: -0.08 }); this.play('light_in', { gain: 0.5, rate: 1.32 });
    this.buzz(15);
  }

  // Something has changed under the veil of the last one. The ground says it first, then a voice that is not his.
  mood({ who, mood }) {
    const { stage, feel, audio } = this.ctx, o = this.at(who.x, who.z), last = mood > 2;
    feel.stop(0.08); feel.slow(0.35, 0.5); audio.duck(0.75, 0.9);
    stage.fx.wave(V.set(who.x, 0.02, who.z), last ? 4.2 : 3, 0.6); stage.cam.shake(0.16, 0.5);
    this.play('void_open', { ...o, gain: 0.85, rate: last ? 0.72 : 0.95 }); this.play('whisper', { gain: 0.7, rate: 0.8, delay: 0.25 });
    this.buzz([40, 50, 40]);
  }

  // A hand closes on the ankle.
  grab({ hero }) {
    const { stage } = this.ctx;
    stage.cam.kick(0, 1, 0.12); stage.cam.shake(0.05, 0.3); this.buzz([20, 30, 20]);
    this.play('limb_drop', { gain: 0.8, rate: 0.8 }); this.play('hurt', { gain: 0.45, rate: 1.1, delay: 0.05 });
    stage.fx.dust(V.set(hero.x, 0.03, hero.z), 0.4, 6);
  }

  // She goes on with it. The thread goes through the cloth, and it catches the light when it is tight.
  sews({ who, what }) {
    const { audio, stage, hero } = this.ctx, d = Math.hypot(who.x - hero.x, who.z - hero.z); if (d > SEWS) return;
    if (what === 'pulls') audio.stuff?.('thread', { dur: 1.1, gain: 0.34 * (1 - d / SEWS) ** 0.8, rate: 0.88 + Math.random() * 0.1, ...this.at(who.x, who.z) }); else if (who.body.hand) { who.body.hand(V, 'R'); V.z += 0.03; stage.fx.glint(V, 0.5, 'load'); }
  }

  // The point runs along the ground.
  scrape({ who, x, z, speed }) {
    const { hero, stage, build } = this.ctx, mine = who === hero, k = clamp(((speed || 6) - 4) / 10); if (!mine && Math.hypot(x - hero.x, z - hero.z) > 8) return;
    V.set(x, 0.04, z);
    if (BIOMES[build?.biome]?.soft) { stage.fx.dust(V, 0.2, 3); this.play('step_grass', this.at(x, z, { gain: 0.18 + 0.2 * k, rate: 0.7 })); }
    else { stage.fx.sparks(V, W.set(Math.sin(who.yaw || 0), 0.6, Math.cos(who.yaw || 0)), 3 + 5 * k); this.play('clang', this.at(x, z, { gain: 0.1 + 0.14 * k, rate: 1.7 })); }
  }

  foot({ who, x, z, speed, yaw, hand, side }) {
    const { hero, stage, build } = this.ctx, biome = BIOMES[build?.biome]; if (!biome || !who) return;
    const mine = who === hero, big = !!who.def?.big, near = Math.abs(x - hero.x) < 7 && Math.abs(z - hero.z) < 11;
    if (!near) return;
    if (who.def?.mute || who.def?.hushed) { stage.decals.walk?.(who, x, z, yaw ?? who.yaw); return; }                                          // he leaves his steps on the ground, not in the air
    if (hand) {                                                                                                                // somebody who has no legs left. On some, leather comes down with it: that is what one hears first
      const leather = who.body.has?.(side === 'L' ? 'sole_l' : 'sole_r'); if (leather && !biome.soft) this.ctx.audio.stuff?.('slap', { dur: 0.24, gain: 0.5 + 0.35 * clamp((speed || 0) / 1.6), rate: 0.9 + Math.random() * 0.16, ...this.at(x, z) }); else this.play('limb_drop', this.at(x, z, { gain: 0.16, rate: 1.25 }));
      if (leather) stage.fx.dust(V.set(x, 0.03, z), 0.1, 2); return;
    }
    const v = clamp((speed || 0) / 3.6), wet = stage.decals.wet?.(x, z) || 0, din = this.ctx.director?.din || 0, left = 1 - (mine ? 0.45 : 0.75) * din;     // under the wind (game/wind.js)
    if (big) { this.play('abom_step', this.at(x, z, { gain: (0.5 + 0.4 * v) * left })); stage.cam.shake(0.02 + 0.03 * v, 0.18); stage.fx.dust(V.set(x, 0.03, z), 0.5, 6); }
    else if (biome.prints && this.ctx.audio.stuff) { const deep = this.ctx.trail?.soil(x, z).water > 0.45; this.ctx.audio.stuff(deep ? 'wade' : 'sand', { dur: deep ? 0.3 : 0.2, gain: ((mine ? 0.26 : 0.17) + 0.36 * v * (mine ? 1 : 0.7)) * left, rate: 0.9 + Math.random() * 0.18, ...this.at(x, z) }); }      // sand that keeps his steps is heard too
    else this.play(biome.step, this.at(x, z, { gain: ((mine ? 0.2 : 0.13) + 0.3 * v * (mine ? 1 : 0.7)) * left, rate: 0.94 + Math.random() * 0.12 }));
    if (LOUD[who.type] && who.body.has?.(LOUD[who.type])) this.ctx.audio.stuff?.('plate', { dur: 0.3, gain: (0.2 + 0.2 * v) * left, rate: who.type === 'bouclier' ? 0.8 : 1, ...this.at(x, z) });          // one hears that he is coming
    const rush = mine && !hand ? hero.rush || 0 : 0;                                                                          // he runs: one hears what he carries, and each step is felt a little
    if (rush > 0.35) { const load = this.ctx.things?.dressed || 0; this.ctx.audio.stuff?.('cloth', { dur: 0.22, gain: (0.1 + 0.1 * rush) * left, rate: 0.78 + Math.random() * 0.12 }); if (load > 2) this.ctx.audio.stuff?.('plate', { dur: 0.26, gain: Math.min(0.22, 0.04 * load) * rush * left, rate: 0.8 }); stage.cam.shake(0.014 * rush, 0.13); }
    if (wet > 0.3 && mine) this.play('limb_drop', { gain: 0.1 + 0.12 * v, rate: 1.5 });      // one walks in it
    if (v > 0.6 && !big) stage.fx.dust(V.set(x, 0.03, z), 0.12, 2);
    stage.decals.walk?.(who, x, z, yaw ?? who.yaw);
  }

  // ---- what falls ---------------------------------------------------------------------------------------------------
  land({ x, z, speed, mat, what, ref, body }) {
    const { stage } = this.ctx, k = clamp((speed - 0.8) / 5), rag = (body?.rig?.nb ?? 1) > 1, big = !!ref?.def?.big;
    if (k <= 0) return;
    if (rag) {
      if (what === 'body') {
        if (!this.once(body, 0.35)) return;
        this.play('body_fall', this.at(x, z, { gain: 0.45 + 0.5 * k, rate: big ? 0.72 : 1 })); stage.fx.dust(V.set(x, 0.04, z), big ? 1 : 0.5, 5 + 6 * k); if (big) stage.cam.shake(0.12, 0.4);
      } else if (k > 0.25 && this.once(body, 0.35)) this.play('limb_drop', this.at(x, z, { gain: 0.3 * k + 0.1, rate: 0.9 }));
      return;
    }
    if (!this.once(body || ref, 0.1)) return; if (mat === 'cloth') { this.soft(x, z, 0.3 + 0.3 * k); return; }
    this.play(mat === 'metal' ? 'clang' : mat === 'bone' ? 'hit_bone' : 'limb_drop', this.at(x, z, { gain: (mat === 'metal' ? 0.3 : 0.55) * (0.4 + 0.6 * k), rate: 1.05 + Math.random() * 0.15 }));
    if (mat === 'flesh') stage.decals.splat(x, z, 0.12 + 0.16 * k, Math.random() * 6.28, 1 + k, this.kind(ref));
  }
  soft(x, z, gain) { const o = this.at(x, z); this.ctx.audio.stuff?.('cloth', { dur: 0.22, gain, rate: 0.8, x: o.x, z: o.z }); }                  // felt, leather: nothing that rings
  once(ref, s) { if (!ref) return true; const t = this.ctx.time, l = this.warned.get(ref) ?? -9; if (t - l < s) return false; this.warned.set(ref, t); return true; }
  slide({ x, z, x0, z0, ref, mat, body }) { if (x0 !== undefined && mat === 'flesh' && !ref?.voided && (ref?.wounds?.total > 0 || (body?.rig?.nb ?? 1) === 1)) this.ctx.stage.decals.drag?.(x0, z0, x, z, (body?.rig?.nb ?? 1) > 1 ? 0.26 : 0.12, 'red'); }
  sleep({ x, y, z, what, ref, mat, body }) {
    if (mat === 'metal' || mat === 'cloth' || ref?.voided || y < -0.5) return;
    const k = this.kind(ref), w = ref?.wounds?.total || 0;
    if ((body?.rig?.nb ?? 1) > 1) { if (w) this.ctx.stage.decals.pool(x, z, (k === 'black' ? 0.28 : 0.5) + 0.07 * Math.min(w, 5), 6, k); }
    else this.ctx.stage.decals.pool(x, z, k === 'black' ? 0.12 : what === 'half' ? 0.5 : 0.24, 4, k);
  }

  // The last one of the place is down.
  clear() { const { feel, hero, build } = this.ctx; if (hero.alive && build?.kind !== 'boss') feel.slow(0.25, 0.45); }

  burn({ target, on, fire }) {
    target.body?.burn?.(on ? 1 : 0);
    if (on) { fire.flame = this.ctx.stage.fx.flame(V.set(target.x, 0.7, target.z), (target.radius > 0.6 ? 1.1 : 0.75) * (fire.pale ? 5 : 1), fire.pale ? 'first' : 'camp'); this.play('fire_ignite', this.at(target.x, target.z, { gain: 0.7, rate: 1.15 })); }
    else { fire.flame?.remove(); fire.flame = null; }
  }
  // The first fire makes no more noise than a breath, and then one hears what it was.
  firsts({ x, z, rate, gain }) { const at = (o) => this.at(x, z, o); this.play('fire_ignite', at({ gain, rate: rate * 0.8 })); this.ctx.audio.stuff?.('breath', { dur: 0.7, gain: 0.5 * gain, rate: 0.55 * rate, x: x - this.ctx.hero.x, z: z - this.ctx.hero.z }); if (gain > 0.9) this.play('body_fall', at({ gain: 0.45, rate: 0.7 })); }
  // The blade is hot: two small flames run along it, and it gives some light.
  heat({ on, white }) { const { stage, hero } = this.ctx; if (this.iron) { for (const f of this.iron.flames) f?.remove?.(); this.iron.light?.remove?.(); this.iron = null; } if (!on) { this.ctx.audio.stuff?.('sigh', { dur: 0.8, gain: 0.3, rate: 1.8 }); return; } this.play('fire_ignite', { gain: 0.6, rate: 1.4 }); this.iron = { white, t: 0, flames: white ? [0, 1, 2, 3].map(() => stage.fx.flame({ x: hero.x, y: 1, z: hero.z }, 2.2, 'first')) : [], light: stage.pale?.(hero.x, 1, hero.z, { radius: white ? 4.2 : 3.4, intensity: 1, color: white ? [1, 0.75, 0.45] : [1, 0.36, 0.1] }) }; }
  irons(dt) {
    const i = this.iron, b = this.ctx.hero.body?.blade; if (!i || !b) return; const { relics, stage } = this.ctx, k = Math.min(1, relics.hot / 2.5); i.flames.forEach((f, j) => { const u = 0.35 + 0.2 * j; f.x = b.ax + (b.bx - b.ax) * u; f.y = b.ay + (b.by - b.ay) * u - 0.05; f.z = b.az + (b.bz - b.az) * u; f.target = k; }); if (i.light) { i.light.pos.set((b.ax + b.bx) / 2, (b.ay + b.by) / 2, (b.az + b.bz) / 2); i.light.intensity = (i.white ? 1.5 : 1.1) * k; }
    if ((i.t -= dt) <= 0) { i.t = 0.1 + 0.25 * (1 - k); const u = 0.3 + 0.7 * Math.random(); stage.fx.embers?.({ x: b.ax + (b.bx - b.ax) * u, y: b.ay + (b.by - b.ay) * u - 0.2, z: b.az + (b.bz - b.az) * u, size: 0.35 }, 1); }
  }
  // Fire follows what it eats, standing or lying.
  fires() {
    for (const f of this.ctx.relics.fires) {
      const p = f.e.body?.pos, fl = f.flame; if (!fl) continue;
      fl.x = p ? p[0] : f.e.x; fl.y = Math.max(0, (p ? p[1] : 0.9) - 0.25); fl.z = p ? p[2] : f.e.z; fl.target = Math.min(1, f.t * 2.2);
    }
  }
  nail({ target }) { this.play('clang', this.at(target.x, target.z, { gain: 0.5, rate: 0.7 })); this.ctx.stage.fx.chips(V.set(target.x, 0.1, target.z), W.set(0, 2, 0), 5); }

  relic({ id, target }) {
    const { hero, stage, feel } = this.ctx;
    if (id === 'voile') { feel.stop(0.06); this.play('dodge', { gain: 0.8, rate: 0.6 }); this.play('light_out', { gain: 0.7, rate: 1.3 }); stage.fx.wave?.(V.set(hero.x, 0.02, hero.z), 1.8, 0.4); this.buzz(20); }
    if (id === 'casque') { feel.stop(0.09); this.play('clang', { gain: 1, rate: 0.72 }); this.play('body_fall', { gain: 0.5 }); stage.fx.sparks(V.set(hero.x, 1.65, hero.z), W.set(0, 1, 0), 18); stage.cam.shake(0.12, 0.3); this.buzz(40); }
    else if (id === 'cloche') { this.play('bell_far', { gain: 0.9, rate: 1.35 }); stage.fx.wave(V.set(hero.x, 0.02, hero.z), 4, 0.6); }
    else if (id === 'os_noir') {
      feel.stop(0.13); feel.slow(0.15, 0.7); this.play('bone_break', { gain: 1 }); stage.fx.gibs(V.set(hero.x, 1.3, hero.z), W.set(0, 1, 0), 7, 'void');
      stage.fx.wave(V.set(hero.x, 0.02, hero.z), 5, 0.6); this.flash(); stage.post.hit?.(0.9); this.buzz([30, 40, 80]);
    } else if (id === 'fondeur' && target) { this.play('bell_far', this.at(target.x, target.z, { gain: 0.8, rate: 1.1 })); stage.fx.wave(V.set(target.x, 0.02, target.z), 4, 0.5); stage.cam.shake(0.06, 0.25); }
    else if (id === 'heure') { this.play('bell_far', { gain: 0.45, rate: 1.7 }); this.buzz(20); }
    else if (id === 'glacial' && target) { this.play('clang', this.at(target.x, target.z, { gain: 0.22, rate: 2.8 })); stage.fx.chips(V.set(target.x, 1.1, target.z), W.set(0, 1.4, 0), 7); }
    else if (id === 'guivre' && target) stage.decals.pool(target.x + (Math.random() - 0.5) * 0.4, target.z + (Math.random() - 0.5) * 0.4, 0.09, 3, 'black');
    else if (id === 'mille' || id === 'camee') { feel.stop(0.06); this.play('clang', { gain: 0.6, rate: 1.5 }); stage.fx.sparks(V.set(hero.x, 1.25, hero.z), W.set(0, 1, 0), 9); this.buzz(24); }
    else if (id === 'corbeau') { this.play('body_fall', { gain: 0.35, rate: 1.6 }); stage.fx.dust(V.set(hero.x, 1.2, hero.z), 0.3, 6); this.buzz(18); }
    else if (id === 'sablier') this.play('light_in', { gain: 0.3, rate: 1.4 });
    else if (id === 'main' && target) this.play('flayed_alert', this.at(target.x, target.z, { gain: 0.35, rate: 1.2 }));
  }

  // ---- souls: what one lives on -------------------------------------------------------------------------------------
  souls(target, gain, n) {
    const { stage } = this.ctx, debt = { left: n, each: gain / n, t: 0 }, p = target.body?.dead ? target.body.pos : null;
    this.owed.push(debt);
    stage.fx.soul(V.set(p ? p[0] : target.x, p ? Math.max(0.3, p[1]) : 0.9, p ? p[2] : target.z), (o) => { const h = this.ctx.hero; o.x = h.x; o.y = 1.25; o.z = h.z; return o; }, n, (i) => {
      if (debt.left <= 0) return;
      debt.left--; this.pay(debt.each);
      this.play('light_in', { gain: 0.3 + 0.03 * n, rate: 0.92 + 0.07 * ((i ?? 0) % 6) });
    });
  }
  pay(v) { const { hero, relics } = this.ctx; hero.feed(v); hero.light = Math.min(hero.light, relics.maxLight); }

  // ---- every picture ------------------------------------------------------------------------------------------------
  frame(real, sim) {
    const { hero, stage, audio, director, build, kit, relics } = this.ctx;
    for (let i = this.owed.length - 1; i >= 0; i--) { const d = this.owed[i]; d.t += sim; if (d.left > 0 && d.t > 4) { this.pay(d.left * d.each); d.left = 0; } if (d.left <= 0) this.owed.splice(i, 1); }
    // life
    if (hero.alive) stage.gaze.set?.(hero.light);
    const white = relics.grace > 0 ? 1 : 0; if (white !== this.white) { this.white = white; stage.gaze.setWhite?.(white); }
    const low = hero.alive && this.g.run.playing ? clamp((0.3 - hero.light) / 0.2) : 0;
    this.low = damp(this.low, low, 4, real); if (this.low < 0.004) this.low = 0;
    if (Math.abs(this.low - this.lowSent) > 0.02 || (this.low === 0) !== (this.lowSent === 0)) { this.lowSent = this.low; audio.muffle(this.low); }
    // blade
    if (hero.body && kit.blade && hero.alive) {
      const b = kit.blade(hero.body), k = hero.phase === 'hit' ? (hero.act.heavy ? 1 : 0.85) : hero.phase === 'wind' && !hero.loading && hero.act.t > hero.act.move.wind - 0.05 ? 0.5 : hero.phase === 'recover' && hero.act.pt < 0.06 ? 0.45 : 0;
      if (b && (k > 0 || this.trailing)) { AX.set(b.ax, b.ay, b.az); BX.set(b.bx, b.by, b.bz); stage.fx.trail('hero', AX, BX, k); this.trailing = k > 0; }
    }
    // the steel of the others: one sees at once what struck
    for (const e of this.ctx.enemies) {
      const s = e.body?.blade, on = !!s?.on && e.alive && e.phase === 'hit'; if (!on && !this.steel.has(e)) continue;
      if (s) stage.fx.trail(e, AX.set(s.ax, s.ay, s.az), BX.set(s.bx, s.by, s.bz), on ? 0.7 : 0);
      if (on) this.steel.add(e); else this.steel.delete(e);
    }
    if (relics.fires.length) this.fires(); if (this.iron) this.irons(real);
    for (let i = this.voids.length - 1; i >= 0; i--) { const v = this.voids[i]; v.t += sim; if (v.t > 1.1 || v.b.gone) { if (!v.b.gone) v.b.group.visible = false; this.voids.splice(i, 1); } }
    // somebody near is about to strike: the light tightens
    let fear = 0;
    for (const e of this.ctx.enemies) if (e.alive && e.phase === 'wind' && Math.hypot(e.x - hero.x, e.z - hero.z) < 4) fear = 1;
    stage.gaze.fear = fear;
    this.lead(real);
    this.music(real, director, build);
  }

  // In a fight the light leans a little towards the one he must see coming. When he hesitates and nobody is near, it looks up the
  // road for a moment, then comes back to him.
  lead(real, snap = false) {
    const { hero, stage } = this.ctx, l = this.ahead, on = !snap && hero.alive && this.g.run.playing, f = on ? hero.threatNear(GUIDE.see) : null;
    let x = 0, z = 0;
    if (f) { const dx = f.x - hero.x, dz = f.z - hero.z, d = Math.hypot(dx, dz) || 1, a = Math.min(GUIDE.out, d * 0.3); x = dx / d * a; z = dz / d * a; }
    if (hero.phase !== 'free') this.still = GUIDE.rest; else if (this.still > 0) this.still -= real;                    // he strikes at nothing: were the light away just then, it would leap back on him with every blow
    if (on && !f && !this.g.run.eyeOpen && !(this.still > 0) && hero.phase === 'free' && hero.speed < 0.3) {
      this.lost += real; const t = this.lost - GUIDE.wait, r = this.road;
      if (t > 0) {
        const u = t % GUIDE.round; if (u < this.round) this.way(r); this.round = u;
        if (r.on) { const k = smooth(clamp(u / 0.9)) * (1 - smooth(clamp((u - 1.9) / 0.9))), dx = r.x - hero.x, dz = r.z - hero.z, d = Math.hypot(dx, dz) || 1, a = Math.min(GUIDE.far, d) * k; x = dx / d * a; z = dz / d * a; }
      }
    } else { this.lost = 0; this.round = 9; }
    const rate = !f && this.still > 0 ? GUIDE.slow : 5; l.dx = snap ? 0 : damp(l.dx, x, rate, real); l.dz = snap ? 0 : damp(l.dz, z, rate, real);
    l.x = hero.x + l.dx; l.z = hero.z + l.dz;
    if (snap) stage.gaze.follow?.(l, true);
  }
  // Where it looks: a hand that is still closed, a fire, otherwise the road; one road, then the other. Never the black page.
  way(r) {
    const { hero, build } = this.ctx, lanes = build.lanes || [], goal = this.g.run.goal; let bd = 13; r.on = false;
    if (goal) { r.x = goal.x; r.z = goal.z; r.on = true; return; }
    for (const m of this.g.run.marks.list) { if (m.done || m.waits || m.seen || m.kind === 'page') continue; const d = Math.hypot(m.x - hero.x, m.z - hero.z); if (d < bd) { bd = d; r.x = m.x; r.z = m.z; r.on = true; } }
    if (r.on || !lanes.length) return;
    let lane = lanes[this.fork++ % lanes.length], near = 0;
    for (let turn = 0; turn < 2; turn++) {
      let d2 = 1e9; near = 0; for (let i = 0; i < lane.length; i++) { const dx = lane[i][0] - hero.x, dz = lane[i][1] - hero.z, d = dx * dx + dz * dz; if (d < d2) { d2 = d; near = i; } }
      if (near > 0 || d2 < 9 || lane === lanes[0]) break; lane = lanes[0];     // this road only begins further on
    }
    const p = lane[Math.min(near + 8, lane.length - 1)]; r.x = p[0]; r.z = p[1]; r.on = true;
  }

  // Silence is the default. Drums only when somebody is really coming for you.
  music(real, director, build) {
    const r = this.g.run, a = this.ctx.audio; let want = this.musicK;
    if (!r.playing || !build) want = r.state === 'place' ? this.musicK : r.score ?? null;
    else if (build.kind === 'boss') want = director.engaged > 0 ? 'boss' : null;
    else if (director.hushed) want = null;
    else if ((director.threat || 0) > 0.45) { want = 'combat'; this.quiet = 0; }
    else if (this.musicK === 'combat') { this.quiet += real; if (this.quiet > 3.5) want = null; }
    else want = r.score ?? null;
    if (want !== this.musicK) { this.musicK = want; a.music(want, { fade: want === 'combat' ? 0.8 : want ? 2.5 : 3 }); }
  }
}
const FROM = { from: { x: 0, z: 0 } };
