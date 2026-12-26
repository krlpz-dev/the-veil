import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';
import { GEAR, covers } from '../data/wear.js';
import { FirstFire } from './firstfire.js';

// What you wear changes one rule each. The words are in texts.en.js and never say more than that. Where things are: things.js.
// Everything that can force a blow to be true lives here too: the ring, the void that looked back, the Eye that closed.
const BURN = { dur: 2.5, dps: 0.62, reach: 1.2 }, ECHO = 0.18, AHEAD = 0.35, RING = 3.5, DRINKS = 0.03, THIRD = 2, BEAD = [0.1, 1], BACK = 1.6;       // the echo walks a little ahead of you: the first blow has pushed them back

// The corrupted jewels: what each blow gives back of his life; how many blows before one that cuts through everything; what each death adds to his blows, and the most of it; how much of a wound goes back to whoever gave it, in parts of what it took.
// The twenty with a name. frost: seconds whoever wounds him stays frozen. queen: how close the first one of a place has to come, and how long he stays so then. ember: under so much light every blow burns. salt: how much light comes back every second, and up to where. sand: seconds taken off what a spell waits. axe: under so much of his life a blow is worth so many. crow: seconds before it can do it again. near: metres, whoever is further away does not count.
const FROST = 1.2, QUEEN = [7, 2.5], EMBER = 0.35, SALT = [0.006, 0.5], SAND = 4, AXE = [0.15, 3], CROW = 5, NEAR = 14, HOT = 1.35, BEHIND = 1.95;

export class Relics {
  constructor(ctx) {
    this.ctx = ctx; this.own = new Set(); this.all = new Set(); this.sick = []; this.cold = []; this.fires = []; this.echo = { live: false, t: 0, n: 0, i: 0, path: [], act: {}, strike: null };
    this.first = new FirstFire(ctx, this); this.hot = 0; this.m = { dmg: 1, forceTrue: false, void: false, stun: 0, echo: false };
    this.reset();
  }

  reset() {
    this.cools(); this.first.reset();
    this.marks = {};                                                            // what the master of the forges has worked on, by its name (smith.js)
    this.more = 0;                                                               // what somebody has added to his light, for as long as he lives (surgeon.js)
    this.own.clear(); this.gifts = []; this.guards = covers([]); this.iron = []; this.chilled = new WeakSet(); this.clearFires(); this.strokes = 0; this.grace = 0; this.ring = 0; this.struck = false; this.lit = new WeakSet(); this.echo.live = false; this.maxLight = 1; this.blows = this.beads = 0; this.spared = this.died = false; this.all = new Set(); this.sick.length = this.cold.length = 0; this.colds = this.crow = 0; this.oath = this.turned = this.hushed = false;
    this.apply();
  }

  // What is on him now. Nothing else acts. more: what he holds and what covers him, for those that change something too.
  wear(ids, more = []) {
    this.own = new Set(ids); this.all = new Set([...ids, ...more]); const all = ids.map((id) => RELICS[id]), { growth } = this.ctx; this.gifts = [...all, ...more.map((id) => WEAPONS[id] || GEAR[id])].map((d) => d?.gives).filter(Boolean);
    this.guards = covers(all.map((d) => d.guard)); this.iron = all.flatMap((d) => d.iron || []); if (growth?.count) growth.count(); else this.apply();
  }
  has(id) { return this.own.has(id); }
  // The same, and what covers him or is in his hands counts too.
  on(id) { return this.all.has(id); }
  // The helmet takes one blow in each place. Taking it off and putting it on again does not mend it.
  get helmet() { return this.has('casque') && !this.struck; }

  // The cameo: one wound out of two.
  get cameo() { return this.has('camee') && !this.spared; }
  // The mail with all the names: whoever has parried is owed a wound.
  get owed() { return this.oath && this.on('mille'); }
  parried() { if (this.on('mille') && !this.oath) { this.oath = true; this.apply(); } }
  // The white crow. back: how far from where he looks the blow comes. What takes nothing from him is asked for a moment later, in guard.
  spares(back) { this.turned = back > BEHIND && this.crow <= 0 && this.on('corbeau'); return this.turned; }

  // The rules that are simply true as long as you wear the thing, over what your body has become (growth.js).
  apply() {
    const h = this.ctx.hero, g = this.ctx.growth, k = (path) => (g ? g.factor(path) : 1); let max = 1 + (g?.self?.light || 0) + (g?.life || 0);
    for (const id of this.own) max += RELICS[id].light || 0;
    this.maxLight = max = Math.max(0.2, max - (this.ctx.wounds?.less ?? 0) + (this.more || 0));                                                                 // what is open on him (wounds.js)
    if (!h) return;
    h.lungs = (this.has('dent') ? 0.7 : 1) * k('breath'); h.force = (this.has('corde') ? 1.35 : 1) * k('strength'); h.dexterite = (this.has('aiguille') ? 1.35 : 1) * k('dexterity');
    h.mods.sight = (this.has('meche') ? 0.65 : 1) * (g?.seen ?? 1); h.mods.bite = this.ctx.run?.graces?.veil || this.helmet || this.cameo || this.owed ? 0 : g?.bite ?? 1;   // the helmet takes the whole bite, once
    h.light = Math.min(h.light, max);
  }

  onZone() { this.struck = this.died = this.hushed = false; this.sick.length = this.cold.length = 0; this.beads = 0; this.chilled = new WeakSet(); this.apply(); this.clearFires(); this.lit = new WeakSet(); this.echo.live = false; this.cools(); this.first.reset(); }

  // ---- blows --------------------------------------------------------------------------------------------------------
  get forced() { return this.grace > 0 || this.ring > 0; }
  onStrike(act) {
    act.forced = !!this.ctx.growth?.opens(act); if (this.has('sceau') && this.blows >= THIRD) act.forced = true; act.told = act.rung = act.cold = false; const { counts } = this.ctx.hero.weaponDef || {}; act.last = !!counts && this.strokes >= counts[0] - 1; act.counted = false; if (act.last) this.ctx.bus.emit('relic', { id: 'heure' });
    if (this.has('alliance') && !act.heavy) { const e = this.echo; e.live = true; e.t = 0; e.n = e.i = 0; e.done = false; e.strike = null; e.act.id = act.id; e.act.move = act.move; e.act.heavy = false; e.act.charged = false; e.act.hits = 0; e.act.forced = false; }
  }

  modsFor(hero, target, act, echo) {
    const m = this.m;
    if (!act.forced && this.forced) { act.forced = true; if (this.ring > 0) this.ring = 0; else { this.grace--; this.ctx.bus.emit('grace', { left: this.grace }); } }
    m.dmg = (act.charged ? 1.25 : 1) * (echo ? 0.4 : 1) * (this.ctx.growth?.dmg(target, act) ?? 1) * (this.has('chapelet') ? 1 + Math.min(BEAD[1], BEAD[0] * this.beads) : 1);
    m.dmg *= this.ctx.run?.quests?.by.company.blow(hero.weaponDef) ?? 1;
    if (target.alive) { if (this.has('doigt') && target.hp < target.maxHp * AXE[0]) m.dmg *= AXE[1]; const { lone } = hero.weaponDef || {}; if (lone && this.alone(target)) m.dmg *= lone; }
    if (this.hot > 0) m.dmg *= HOT;
    if (act.last) m.dmg *= hero.weaponDef?.counts?.[1] ?? 1;
    m.forceTrue = act.forced; m.void = this.has('page'); m.echo = echo; m.stun = 0; m.reply = hero.reply > 0;
    return m;
  }

  // Nobody else is left on his feet round here.
  alone(target) { const { hero, enemies } = this.ctx; return !enemies.some((e) => e !== target && e.alive && !e.still && !e.def?.friend && Math.hypot(e.x - hero.x, e.z - hero.z) < NEAR); }

  // What the weapons with a name leave behind them.
  after(t, r, act, w) {
    if (w.counts && !act.counted) { act.counted = true; this.strokes = act.last ? 0 : this.strokes + 1; }
    if (act.heavy && w.tolls && !act.rung) { act.rung = true; this.around(w.tolls[0], w.tolls[1], t); this.ctx.bus.emit('relic', { id: 'fondeur', target: t }); }
    if (w.first && !r.spell) this.first.struck(t, r, act, w);
    if (!t.alive) return; if (this.hot > 0) this.ignite(t, this.white);
    if (act.heavy && w.burns) this.ignite(t); if (w.venom) this.poisons(t, w.venom); if (r.truth && w.reels) t.stun?.(w.reels, 'stagger');
    if (w.colds && !act.cold && (act.cold = true) && ++this.colds >= w.colds[0]) { this.colds = 0; this.freezes(t, w.colds[1]); }
  }

  onHit(contact, r, act, echo) {
    const t = contact.target;
    if (!r || r.kind === 'dodge' || r.kind === 'none' || r.corpse) return;
    const w = this.ctx.hero.weaponDef; if (r.truth && w?.drinks && !echo) this.ctx.growth?.give(w.drinks); if (r.truth && w?.clears && !echo) this.ctx.mind?.clears(w.clears);
    if (w?.stills && !echo && t.alive && !this.chilled.has(t)) { this.chilled.add(t); t.stun?.(w.stills, 'freeze'); this.ctx.bus.emit('relic', { id: 'aiguillon', target: t }); }
    if (this.has('medaillon') && !echo) this.ctx.growth?.give(DRINKS);
    if (this.has('sceau') && !echo && !act.told) { act.told = true; this.blows = act.forced ? 0 : this.blows + 1; }
    if (r.truth && this.has('cendre') && !r.void) this.ignite(t); if (this.has('braise') && this.ctx.hero.light < EMBER && t.alive) this.ignite(t); if (w && !echo) this.after(t, r, act, w);
    if (act.heavy && this.has('clou') && t.alive && !echo) { t.stun?.(1.2, 'nail'); this.ctx.bus.emit('nail', { target: t }); }
  }

  onDodge() {}
  onPerfect(attacker = null) {
    if (this.has('bague')) this.ring = RING; if (this.on('braises') && attacker?.alive && attacker.stun) this.ignite(attacker);
    if (this.has('sablier')) { const l = (this.ctx.magic?.known || []).filter((t) => t.wait > 0); for (const t of l) t.wait = Math.max(0, t.wait - SAND); if (l.length) this.ctx.bus.emit('relic', { id: 'sablier' }); }
  }
  onKill(target, r) {
    if (target && this.has('chapelet')) this.beads++;
    if (r?.spell && this.has('pendentif')) this.ctx.magic?.returns(r.spell);
    const w = this.ctx.hero.weaponDef; if (w?.quakes && target && !r?.burn && !r?.spell) { this.around(w.quakes, 0.8, target); this.ctx.bus.emit('relic', { id: 'couperet', target }); }
    if (w?.first && target && !r?.burn && !r?.spell) this.first.killed(target, w);
    if (w?.reaps && target && !r?.burn && !r?.spell) { this.ctx.hero.inhale?.(w.reaps[0]); this.ctx.growth?.give(w.reaps[1]); } return (this.has('fiole') ? 1.6 : 1) * (this.ctx.run?.graces?.more('morts', 'light') ?? 1) * (this.ctx.growth?.light ?? 1); }       // how much more light the dead give back

  // The dented helmet: the first wound of each place costs nothing. True: it took this one.
  guard(attacker) {
    const id = this.ctx.run?.graces?.hides() ? 'voile' : this.turned ? 'corbeau' : this.helmet ? 'casque' : this.owed ? 'mille' : this.cameo ? 'camee' : null; if (!id) return false;
    if (id === 'corbeau') { this.turned = false; this.crow = CROW; } else if (id === 'casque') this.struck = true; else if (id === 'mille') this.oath = false; else if (id === 'camee') this.spared = true; this.apply();
    const h = this.ctx.hero; h.safe = Math.max(h.safe, 0.5);
    const dx = h.x - (attacker?.x ?? h.x), dz = h.z - (attacker?.z ?? h.z), l = Math.hypot(dx, dz) || 1; h.kx = dx / l * 3.5; h.kz = dz / l * 3.5;
    this.ctx.bus.emit('relic', { id });
    return true;
  }

  onHurt(bite = 0, attacker = null) {
    if (this.spared) { this.spared = false; this.apply(); }
    if (attacker?.alive && attacker.hp > 0 && attacker !== this.ctx.hero && this.has('epingle')) { this.ctx.scorch(attacker, bite * BACK); this.ctx.bus.emit('relic', { id: 'epingle', target: attacker }); }
    if (attacker?.alive && attacker !== this.ctx.hero && attacker.stun && (this.has('glacial') || this.ctx.run?.graces?.acts('froid'))) this.freezes(attacker, FROST);
    if (this.has('cloche')) { this.around(4, 0.9); this.ctx.bus.emit('relic', { id: 'cloche' }); } }

  // The split black bone breaks instead of you.
  onDeath() {
    if (this.has('perles') && !this.died) { const h = this.ctx.hero; this.died = true; h.light = Math.min(this.maxLight, 0.5); h.safe = 1.4; this.around(5, 1.3); this.ctx.bus.emit('relic', { id: 'perles' }); return true; }
    if (!this.has('os_noir')) return false;
    this.ctx.things.lose('os_noir');
    const h = this.ctx.hero; h.light = 0.15; h.safe = 1.4;
    this.around(5, 1.3);
    this.ctx.bus.emit('relic', { id: 'os_noir' });
    return true;
  }

  around(radius, dur, h = this.ctx.hero) {
    for (const e of this.ctx.enemies) if (e.alive && e !== h && Math.hypot(e.x - h.x, e.z - h.z) < radius + e.radius) e.stun?.(dur, 'stagger');
  }

  // ---- things that last ---------------------------------------------------------------------------------------------
  // The iron itself: red from a hearth (src/game/hearths.js), white from the first fire. Every blow sets fire to somebody and goes deeper, until it is cold again.
  heats(lasts, white = false) { this.hot = lasts; this.white = white; this.ctx.bus.emit('heat', { on: true, white }); }
  cools() { if (!(this.hot > 0)) return; this.hot = 0; this.ctx.bus.emit('heat', { on: false }); }
  // pale: it is the first fire, not the one of a hearth.
  ignite(e, pale = false, lasts = BURN.dur) {
    for (const f of this.fires) if (f.e === e) { f.t = Math.max(f.t, lasts); return; }
    const f = { pale, e, t: lasts, tick: 0.3, flame: null };
    this.fires.push(f);
    this.ctx.bus.emit('burn', { target: e, on: true, fire: f });
  }
  // The tooth: it goes on in him, and begins again each time.
  poisons(e, [dur, dps]) { const s = this.sick.find((q) => q.e === e); if (s) { s.t = dur; return; } this.sick.push({ e, t: dur, tick: 0.5, dps }); }
  // Whoever is in the middle of a blow does not stop for it. He stops as soon as it is over.
  freezes(e, dur) { this.cold = this.cold.filter((c) => c.e !== e); this.cold.push({ e, dur, t: 1.4 }); this.chills(0); }
  chills(dt) {
    for (let i = this.cold.length - 1; i >= 0; i--) {
      const c = this.cold[i], { e } = c; c.t -= dt; const over = !e.alive || c.t <= 0; if (!over && (e.blow?.locked || !e.aware)) continue;
      this.cold.splice(i, 1); if (!over) { e.stun?.(c.dur, 'freeze'); this.ctx.bus.emit('relic', { id: 'glacial', target: e }); }
    }
  }
  clearFires() { for (const f of this.fires) this.ctx.bus.emit('burn', { target: f.e, on: false, fire: f }); this.fires.length = 0; }

  step(dt) {
    const { hero, enemies, stage } = this.ctx;
    if (this.ring > 0) this.ring -= dt; if (this.hot > 0 && (this.hot -= dt) <= 0) { this.hot = 0.001; this.cools(); } this.first.step(dt);
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i], e = f.e;
      f.t -= dt; f.tick -= dt;
      if (f.t <= 0) { this.fires.splice(i, 1); this.ctx.bus.emit('burn', { target: e, on: false, fire: f }); continue; }
      if (f.tick > 0) continue;
      f.tick += 0.3;
      for (const o of enemies) if (o !== e && o.alive && this.fires.length < 6 && !this.burning(o) && Math.hypot(o.x - e.x, o.z - e.z) < BURN.reach) { this.ignite(o); break; }
      if (e.alive) this.ctx.scorch(e, BURN.dps * 0.3);
    }
    if (this.has('main') && hero.alive) {
      const r = (stage.lights.gaze.radius || 5) * 0.8;
      for (const e of enemies) if (e.alive && !this.lit.has(e) && Math.hypot(e.x - hero.x, e.z - hero.z) < r) { this.lit.add(e); e.stun?.(0.5, 'freeze'); this.ctx.bus.emit('relic', { id: 'main', target: e }); }
    }
    for (let i = this.sick.length - 1; i >= 0; i--) {
      const s = this.sick[i]; s.t -= dt; s.tick -= dt; if (s.t <= 0 || !s.e.alive) { this.sick.splice(i, 1); continue; }
      if (s.tick <= 0) { s.tick += 0.5; this.ctx.scorch(s.e, s.dps * 0.5); this.ctx.bus.emit('relic', { id: 'guivre', target: s.e }); }
    }
    if (this.cold.length) this.chills(dt); if (this.crow > 0) this.crow -= dt;
    if (hero.alive && this.has('masque') && !this.hushed) for (const e of enemies) if (e.alive && e.aware && !e.def?.friend && Math.hypot(e.x - hero.x, e.z - hero.z) < QUEEN[0]) { this.hushed = true; this.freezes(e, QUEEN[1]); break; }
    if (hero.alive && this.has('profondeurs') && hero.light < SALT[1] && !(this.ctx.director?.engaged > 0)) hero.light = Math.min(SALT[1], this.maxLight, hero.light + SALT[0] * dt);
    if (this.echo.live) this.stepEcho(dt);
  }
  burning(e) { for (const f of this.fires) if (f.e === e) return true; return false; }

  // The ring engraved with your name: the path of the blade is remembered and drawn again, a breath later, by nobody.
  stepEcho(dt) {
    const e = this.echo, { hero, kit, enemies, stage } = this.ctx, b = kit.blade(hero.body);
    e.t += dt;
    if (!b) { e.live = false; return; }
    if (hero.phase === 'hit' && e.act.id === hero.act.id && !hero.act.heavy) {
      const p = e.path[e.n] ||= new Float32Array(7);
      const x = Math.sin(hero.yaw) * AHEAD, z = Math.cos(hero.yaw) * AHEAD;
      p[0] = e.t + ECHO; p[1] = b.ax + x; p[2] = b.ay; p[3] = b.az + z; p[4] = b.bx + x; p[5] = b.by; p[6] = b.bz + z; e.n++;
    } else if (e.n > 0) e.done = true;
    if (e.i < e.n && e.t >= e.path[e.i][0]) {
      const g = e.ghost ||= makeGhost(hero);
      if (!e.strike) { g.body.weapon = hero.weapon; g.body.blade.r = b.r || 0.022; e.strike = new kit.Strike(g.body, e.act.move, hero.weaponDef); aim(g.body.blade, e.path[0]); aim(g.body.blade, e.path[0]); }
      while (e.i < e.n && e.t >= e.path[e.i][0]) {
        const p = e.path[e.i++]; aim(g.body.blade, p); g.body.dt = dt;
        const cs = e.strike.step(enemies);
        for (let i = 0; i < cs.length; i++) hero.land(cs[i], e.act, true, g);
        A.x = p[1]; A.y = p[2]; A.z = p[3]; B.x = p[4]; B.y = p[5]; B.z = p[6]; stage.fx.trail('echo', A, B, 0.55);
      }
    }
    if (e.done && e.i >= e.n) { e.live = false; e.strike = null; }
  }
}

const A = { x: 0, y: 0, z: 0 }, B = { x: 0, y: 0, z: 0 };
// Somebody with your name and your blade, but no body to feel the blow.
function makeGhost(hero) {
  const seg = () => ({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, px: 0, py: 0, pz: 0, qx: 0, qy: 0, qz: 0, r: 0.022, on: true });
  const g = Object.create(hero); g.echoOf = hero;
  Object.defineProperty(g, 'body', { value: { weapon: hero.weapon, blade: seg(), haft: { on: false }, fists: { R: { on: false }, L: { on: false } }, capsules: [], dt: 1 / 120 } });
  return g;
}
function aim(s, p) { s.px = s.ax; s.py = s.ay; s.pz = s.az; s.qx = s.bx; s.qy = s.by; s.qz = s.bz; s.ax = p[1]; s.ay = p[2]; s.az = p[3]; s.bx = p[4]; s.by = p[5]; s.bz = p[6]; }
