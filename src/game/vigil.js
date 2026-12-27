import { clamp, damp, smooth } from '../core/mathx.js';
import { thing } from './things.js';
import { standing } from '../gfx/small.js';

// The candle and the gallery (src/world/vigil.js). The dead lie in their open graves for as long as there is light on them. Whoever goes by in the dark hears them stir, and then they are up.
// He takes the candle in his left hand, and he cannot strike with it: the first time he wants to, he puts it down where he stands, and there it does not reach as far. Running makes it burn low, and so does the wind that comes in through the walls, in three places, for a moment, again and again.
// On the stone at the other end it opens the gate. The candle can be taken again for the way back.
//   where   'stone' where it was, 'hand', 'floor', 'far' on the other stone        k   how high it burns (0..1)
// Several of them: whoever holds it says so, and how high it burns. Each phone watches over the graves its own player walks by.
const REACH = { stone: 3.6, hand: 4.7, floor: 2.7, far: 3.9 }, LEAST = 0.3;            // metres that it lights; how much of it is left when it burns low
const HEARS = 4.3, STIRS = 0.55, WAKES = 2, CALMS = 1.6;                             // metres from him to a grave; seconds in the dark until it stirs, until it gets up; how much faster it lies down again
const RUNS = 1.75, RUNNING = 0.52, SINKS = 1.5, GROWS = 1.1;                         // metres a second from which the flame lies down, and what is left of it; how fast it goes down and comes back
const BLOWS = 2.1, RESTS = 3.3, BAND = 1.25, OUT = 0.06;                             // the wind: seconds it lasts, seconds between two; how far on both sides it is felt; what it leaves
const OPENS = 2.6, SET = ['harnois', 'jambieres', 'coif'], NEAR = 1.5;                // seconds the gate takes; what the dead man had on; how near to the other stone
const GLOW = { intensity: 1.9, color: [1, 0.66, 0.34] }, TALL = 2.1, SAYS = 0.12;

export class Vigil {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.list = []; }
  dispose() { this.leaves(); }
  leaves() { if (this.mine) this.frees(); for (const o of this.list) o?.remove?.(); this.list = []; this.wax?.removeFromParent?.(); this.at = this.light = this.flame = this.wax = this.bars = this.mark = this.mine = null; this.where = 'stone'; this.who = null; this.k = 1; this.t = 0; this.open = 0; this.goes = false; this.told_ = 1; this.stirs = new Map(); }

  enter(build) {
    this.leaves(); const at = build.marks?.vigil; if (!at) return; this.at = at; const { stage, audio, hero } = this.ctx, { gate } = at, { marks } = this.run; this.p = { ...at.candle };
    this.light = stage.pale?.(this.p.x, this.p.y + 0.4, this.p.z, { ...GLOW, radius: REACH.stone * 1.7 }) || null; this.flame = stage.fx?.flame?.(this.p, 1.6, 'candles') || null; this.bars = stage.sprite?.('portcullis', gate.x, gate.z + 0.02, { s: gate.w / 2, wall: 0 }) || null; this.list.push(this.light, this.flame, this.bars);
    const by = hero.body?.weapons?.small; if (by && stage.scene) { this.wax = standing(by, 'candle', { ...this.p, k: TALL }); stage.scene.add(this.wax); }
    this.mark = marks.add('candle', at.candle); const m = (this.gift = marks.add('rest', at.tomb)); m.uid = 'vigil'; m.items = SET.map(thing); marks.hears(m); marks.shows(m); for (const w of ['breath', 'gale']) audio?.keep?.(w, w === 'gale' ? BLOWS : 1.2, 2); this.moves();
  }
  get reach() { return REACH[this.where] * (LEAST + (1 - LEAST) * this.k); }
  lit(p) { return Math.hypot(p.x - this.p.x, p.z - this.p.z) < this.reach; }
  // Where the wind blows, now.
  blowing(d, i) { const T = BLOWS + RESTS; return (this.t + i * 1.9) % T < BLOWS; }

  // ---- his hand --------------------------------------------------------------------------------------------------------
  *takes(m) {
    const { hero, audio } = this.ctx, { run } = this; if (this.where === 'hand') return; run.hold(); hero.gaze = Math.atan2(this.p.x - hero.x, this.p.z - hero.z); audio.stuff?.('cloth', { dur: 0.25, gain: 0.25 }); yield 0.35; hero.gaze = null; run.release(); m.away = false;
    if (!hero.alive || hero.phase !== 'free' || this.where === 'hand') return; this.held(); this.says();
  }
  held() { const { hero } = this.ctx; this.where = 'hand'; this.mine = true; this.who = null; this.mark.done = true; hero.body?.bring?.('candle'); hero.inHand = (what) => this.puts(what); this.moves(); }
  frees() { const { hero } = this.ctx; hero.inHand = null; hero.body?.bring?.(null); this.mine = false; }
  // On the ground, there and then. True: his hand was not free, and what he wanted to do has to wait.
  puts(what = null, where = 'floor', p = null) {
    if (!this.mine) return false; const { hero, audio, kit, world } = this.ctx; this.frees(); this.where = where; if (p) this.p = { ...p }; else { const s = Math.sin(hero.yaw), c = Math.cos(hero.yaw), q = [[-0.3, -0.35], [0, 0]].map(([a, b]) => ({ x: hero.x + c * a + s * b, z: hero.z - s * a + c * b })).find((q) => kit.onFloor?.(q.x, q.z, world) ?? true) || hero; this.p = { x: q.x, y: 0.02, z: q.z }; }
    Object.assign(this.mark, { x: this.p.x, z: this.p.z, done: false, away: false, asked: false, near: 0 }); audio.stuff?.('knock', { dur: 0.09, gain: 0.35, rate: 1.7 }); this.moves(); this.says(); return what !== 'dodge';
  }
  moves() { const { wax, p } = this; if (!wax) return; wax.visible = this.where !== 'hand'; if (wax.visible) { wax.matrix.setPosition(p.x, p.y + 0.075 * TALL, p.z); wax.matrixWorld.copy(wax.matrix); } }

  // ---- every step ------------------------------------------------------------------------------------------------------
  step(dt) {
    if (!this.at || this.run.state !== 'place') return; const { hero, net } = this.ctx, { at } = this; this.t += dt;
    if (this.where === 'hand') {
      const by = this.mine ? hero : (net?.there || []).find((a) => a.seat === this.who); if (!by) { if (!this.mine && net?.leads) this.drops(); } else { const y = 1.1, s = Math.sin(by.yaw), c = Math.cos(by.yaw); Object.assign(this.p, { x: by.x + s * 0.42 + c * 0.2, y, z: by.z + c * 0.42 - s * 0.2 }); }
      if (this.mine && (!hero.alive || hero.phase === 'hit' || hero.phase === 'stagger')) this.puts(null); else if (this.mine && Math.hypot(hero.x - at.far.x, hero.z - at.far.z) < NEAR) { this.puts(null, 'far', at.far); this.unlocks(); }
    }
    if (this.where !== 'hand' || this.mine) { const wind = at.draughts.some((d, i) => Math.abs(this.p.z - d.z) < BAND && this.blowing(d, i)), to = wind ? OUT : this.mine && hero.speed > RUNS ? RUNNING : 1; this.k = damp(this.k, to, to < this.k ? SINKS : GROWS, dt); if (this.mine && Math.abs(this.k - this.told_) > SAYS) this.says(); }
    if (this.goes) this.rises(dt); this.watches(dt);
  }
  // Somebody has gone with it in his hand.
  drops() { this.where = 'floor'; this.p.y = 0.02; Object.assign(this.mark, { x: this.p.x, z: this.p.z, done: false, away: true }); this.moves(); this.says(); }
  // Those he walks by, in the dark.
  watches(dt) {
    const { hero, enemies, audio, stage, director } = this.ctx; if (!hero.alive || director.frozen) return;
    for (const e of enemies) {
      if (!e.alive || !e.asleep || e.rising || !e.spawn.lit) continue; const was = this.stirs.get(e) || 0, dark = e.d < HEARS && !this.lit(e), t = dark ? was + dt : Math.max(0, was - dt * CALMS); if (t !== was) this.stirs.set(e, t);
      if (was < STIRS && t >= STIRS) { audio.stuff?.('cloth', { dur: 0.45, gain: 0.45, rate: 0.7, x: e.x - hero.x, z: e.z - hero.z }); stage.fx?.dust?.({ x: e.x, y: 0.1, z: e.z }, 0.35, 3); } if (t >= WAKES) { this.stirs.delete(e); if (!e.strings || !e.rung) { e.rung = true; e.getUp(); } }
    }
  }

  // ---- the gate --------------------------------------------------------------------------------------------------------
  unlocks(told = false) { if (this.goes || this.open >= 1) return; this.goes = true; const { audio, stage, bus, ui } = this.ctx; audio.stuff?.('lock', { dur: 0.4, gain: 0.7, rate: 0.7 }); audio.stuff?.('rust', { dur: 1.6, gain: 0.7, rate: 0.55, delay: 0.25 }); stage.cam?.shake?.(0.05, 0.6); ui.buzz?.(24); if (!told) bus.emit('deed', { of: 'vigil' }); }
  rises(dt) {
    const { audio, stage, world, build } = this.ctx, { gate } = this.at, was = this.open; this.open = Math.min(1, was + dt / OPENS); if (this.bars) { this.bars.y = 2.15 * smooth(this.open); this.bars.alpha = 1 - 0.85 * smooth(clamp(this.open * 1.6 - 0.6)); } if (Math.floor(was * 6) !== Math.floor(this.open * 6)) { audio.stuff?.('knock', { dur: 0.14, gain: 0.35, rate: 0.5 }); stage.fx?.dust?.({ x: gate.x, y: 2.1, z: gate.z + 0.2 }, 0.4, 2); }
    if (this.open < 1) return; this.goes = false; const s = (world?.solids || build.solids)?.[gate.solid]; if (s) s.off = true;
  }

  // ---- every picture ---------------------------------------------------------------------------------------------------
  update(real) {
    const { at, light, flame, p } = this; if (!at) return; const { hero, stage, audio } = this.ctx; if (this.mine) hero.body?.hand?.(PALM, 'L'), Object.assign(p, { x: PALM.x, y: PALM.y + 0.12, z: PALM.z }); const k = LEAST + (1 - LEAST) * this.k, y = this.where === 'hand' ? p.y : p.y + 0.15 * TALL;
    if (light) { light.pos.set(p.x, y + 0.35, p.z); light.radius = this.reach * 1.7; light.intensity = GLOW.intensity * (0.55 + 0.45 * this.k); } if (flame) { flame.x = p.x; flame.y = y; flame.z = p.z; flame.target = 0.35 + 0.65 * this.k; flame.size = 1.7 * k; }
    at.draughts.forEach((d, i) => { const on = this.blowing(d, i), far = Math.hypot(hero.x, hero.z - d.z); if (on && !d.on && far < 9) audio.stuff?.('gale', { dur: BLOWS, gain: 0.42 * (1 - far / 11), rate: 0.9, x: d.x - hero.x, z: d.z - hero.z }); d.on = on; if (on && (d.next = (d.next || 0) - real) <= 0) { d.next = 0.16; stage.fx?.dust?.({ x: d.x + d.s * (0.4 + 6.4 * Math.random()), y: 0.3 + 1.1 * Math.random(), z: d.z + 1.6 * (Math.random() - 0.5) }, 0.5, 2); } });
  }

  // ---- several of them -------------------------------------------------------------------------------------------------
  says(seat) { this.told_ = this.k; const { p } = this; this.ctx.net?.say?.('vigil', { w: this.where, x: +p.x.toFixed(2), z: +p.z.toFixed(2), f: +this.k.toFixed(2), o: this.goes || this.open >= 1 ? 1 : 0 }, seat); }
  told({ w, x, z, f, o }, a) {
    if (!this.at) return; if (this.mine) this.frees(); this.where = w; this.k = f; this.who = w === 'hand' ? a?.seat : null; this.p = { x, y: w === 'far' ? this.at.far.y : w === 'stone' ? this.at.candle.y : w === 'floor' ? 0.02 : 1.1, z };
    Object.assign(this.mark, { x, z, done: w === 'hand' }); if (w !== 'hand') this.mark.away = Math.hypot(x - this.ctx.hero.x, z - this.ctx.hero.z) > 1.5; this.moves(); if (o || w === 'far') this.unlocks(true);
  }
  welcomes(seat) { if (this.at && (this.mine || (this.where !== 'hand' && this.where !== 'stone' && this.ctx.net?.leads))) this.says(seat); }
}
const PALM = { x: 0, y: 0, z: 0, set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } };
