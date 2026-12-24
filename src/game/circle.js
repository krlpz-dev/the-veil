import { clamp, lerp } from '../core/mathx.js';
import { hash } from '../core/rng.js';
import { ENEMIES } from '../data/enemies.js';
import { IMBUED } from '../data/taint.js';
import { WEAPONS } from '../data/weapons.js';
import { RELICS } from '../data/relics.js';
import { bone } from './pockets.js';
import { offer } from './loot.js';
import { thing } from './things.js';

// The circle, in the wood (scenes.foret.js): some of the flayed stand round a breach that was there before him, their heads back, and all of them sway together. They keep it where it is, and it keeps them. They neither see nor hear him.
//   sways   he can walk past them. While he is there and watches, one of them walks into the black, then another one, and it comes a little higher each time
//   broken  somebody has touched one of them: they turn round, all of them. The breach belongs to whoever is left (rift.js: his hand, or his cape). When most of them had already gone in, something comes out all the same, before it was finished
//   still   the last one has gone in, and nothing moves any more
//   out     they come back, all of them at once, in one body. What they had on them has stayed in there for a long time
// The dead of the ring are ordinary ones: while they are in it, brain.js (entranced) holds them. One phone decides who goes and when, each one lets those it moves go down.
const R = 2.3, LOW = 0.22, HIGH = 0.72, SPENT = 0.1;               // the breach: its radius; how high the black stands when he comes in, when all of them are in it, and when it has given back what it had
const WATCHES = 10.5, LEAVES = 14, FIRST = 7, PACE = [6, 3.4];                    // metres from the middle: from where it goes on, and from where it waits for him; seconds until the first one goes, and from one to the next
const LOOKS = 8;                                                                   // metres: from where the picture leans towards it
const SINKS = 0.8, UNDER = 1.95, WET = 0.12;                                      // metres a second; how far down there is nothing left to see of him; how deep in the black he begins to go down
const TURN = 0.55, HALF = 0.5;                                                     // seconds until the others turn round; from which share of them on something comes out all the same
const HUSH = 2.8, RISES = 2.1, DEPTH = 2.3, FULL = 1.3, EARLY = 0.7, MORE = 0.5;                     // what comes out: seconds of nothing before it, how long it takes, from how deep; how much it can take, of what the others like it can, when all of them are in it and when it was too early; and for each one more who plays
const YOUNG = 0.7;                                                                 // what it has of all that, for whoever has only just begun
const BEAT = 4.6, HEARD = 9;                                                       // they breathe together: seconds, metres

export class Circle {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); this.off = [this.ctx.bus.on('kill', (e) => { this.falls(); this.leaves(e.target); })]; }
  dispose() { for (const f of this.off) f(); this.clear(); }
  clear() { this.state = 'none'; this.at = null; this.all = []; this.gone = 0; this.t = 0; this.left = FIRST; this.beat = 0; this.him = null; this.owes = 0; this.ready = this.woke = this.watched = false; this.looks = null; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  // Those who are still standing in it.
  get ring() { return this.ctx.enemies.filter((e) => e.spawn.trance && e.alive && !e.aware); }

  // After the breaches: this one is not like the others.
  enter(build) {
    this.clear(); const at = build.marks?.circle; if (!at) return; const { ctx, run } = this; this.at = at; this.state = 'sways'; this.all = ctx.enemies.filter((e) => e.spawn.trance);
    run.rift.holds(at.x, at.z, hash(build.seed ?? 1, 151), R, LOW); const w = ctx.kit?.bodies?.([{ type: 'abomination' }]), ok = () => { if (this.at === at) this.ready = true; }; if (w?.then) w.then(ok, () => {}); else ok();
    for (const what of ['breath', 'split', 'breach']) ctx.audio?.keep?.(what, what === 'split' ? 0.55 : 1.5, 1);
  }
  tell(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('circle', m, seat); }

  // Every simulated step, before the dead take theirs.
  step(dt) {
    if (this.state === 'none' || this.run.state !== 'place') return; const { enemies } = this.ctx; this.t += dt;
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].spawn.trance && enemies[i].alive && enemies[i].called) this.sinks(enemies[i], dt);
    if (this.state === 'sways') this.sways(dt); else if (this.state === 'broken') this.falls(); else if (this.state === 'still' && this.leads && this.t > HUSH) this.opens();
    if (this.him) this.climbs(this.him, dt); this.frames();
  }
  // While he stands there and watches, the picture leans a little towards it. Nothing is taken from his thumb.
  frames() {
    const { run, at } = this, { hero } = this.ctx, on = hero.alive && run.playing && (this.state === 'sways' || this.state === 'still' || (this.state === 'out' && this.him)) && Math.hypot(hero.x - at.x, hero.z - at.z) < LOOKS;
    if (on && !run.focus) { run.look(at.x, at.z, 0.4); this.looks = run.focus; } else if (!on && this.looks) { if (run.focus === this.looks) run.look(null); this.looks = null; }
  }
  // Whoever is nearest, of all of them who play.
  get near() { const { hero, net } = this.ctx, d = (p) => Math.hypot(p.x - this.at.x, p.z - this.at.z); return Math.min(hero.alive ? d(hero) : 99, ...(net?.there || []).filter((a) => a.alive).map(d)); }
  sways(dt) {
    const { ring } = this, { rift } = this.run, n = this.all.length; this.gone = this.all.filter((e) => e.gone).length;
    if (this.all.some((e) => !e.gone && (!e.alive || e.aware))) { this.breaks(); return; }
    rift.hold.to = lerp(LOW, HIGH, n ? this.gone / n : 0); this.breathes(dt); if (!this.leads) return;
    if (!ring.length) { if (this.ready) this.waits(FULL); return; }
    const d = this.near, stand = ring.filter((e) => !e.called); this.watched = d < (this.watched ? LEAVES : WATCHES); if (!this.watched || !this.run.playing || !stand.length || (this.left -= dt) > 0) return;
    if (stand.length === 1 && !this.ready) return; const e = stand[(this.gone * 2 + ring.length) % stand.length]; this.goes(e); this.tell({ w: 'goes', n: e.nid }); this.left = lerp(...PACE, clamp(1 - stand.length / n));
  }
  goes(e) { if (e.called) return; e.called = true; this.ctx.audio.stuff?.('split', { dur: 0.4, gain: 0.3, rate: 0.8, ...this.run.rift.at(this.at.x, this.at.z) }); }
  // One sound for all of them, and it comes from the middle.
  breathes(dt) { if ((this.beat -= dt) > 0) return; this.beat = BEAT; const { hero, audio } = this.ctx, d = Math.hypot(hero.x - this.at.x, hero.z - this.at.z); if (d < HEARD && this.ring.length) audio.stuff?.('breath', { dur: 1.9, gain: 0.3 * (1 - d / HEARD) * Math.min(1, 0.4 + this.ring.length / 6), rate: 0.55, ...this.run.rift.at(this.at.x, this.at.z) }); }

  // He walks, and the ground is not there any more. Every phone sees him go down; the one that moves him says when he is gone.
  sinks(e, dt) {
    const { rift } = this.run; if (!e.sinks) { if (rift.depth(e) < WET) return; e.sinks = true; } e.y = Math.max(-UNDER, e.y - SINKS * dt); e.body.veil?.(clamp(-e.y / UNDER) * 0.9); if (e.y < -0.6) e.lying = true;
    if (e.y > -UNDER || e.strings) return; e.quits(); const { audio, ui, stage } = this.ctx; audio.stuff?.('split', { dur: 0.6, gain: 0.45, rate: 0.6, ...rift.at(e.x, e.z) }); ui?.buzz?.([14]); stage?.cam?.shake?.(0.035, 0.3);
  }

  // It is over: they have felt it.
  breaks(told = false) {
    if (this.state !== 'sways') return; this.state = 'broken'; this.t = 0; const { director, enemies } = this.ctx, { rift } = this.run; if (!told) this.tell({ w: 'breaks' }); this.owes = this.gone >= this.all.length * HALF ? EARLY : 0;
    for (const e of enemies) if (e.spawn.trance && e.alive && !e.sinks) { e.called = false; if (!e.aware && !e.strings) director.rouse(e, TURN + e.rng.range(0, 0.5)); }
    rift.hold.to = this.owes ? LOW : HIGH; rift.hold.shut = !!this.owes;
  }
  // The last of them has fallen. It has to be there before the place believes that it is empty.
  falls() { if (this.state === 'sways' && this.all.some((e) => !e.alive && !e.gone)) this.breaks(); if (this.state === 'broken' && this.owes && this.leads && this.ready && !this.ctx.enemies.some((e) => e.spawn.trance && e.alive)) this.waits(this.owes); }

  // Nothing moves. What is coming is already down there.
  waits(k) {
    const { director, build, net } = this.ctx, { x, z } = this.at; this.state = 'still'; this.t = 0; this.run.rift.hold.shut = true; const hp = ENEMIES.abomination.hp * k * (this.run.step < 4 ? YOUNG : 1) * (1 + MORE * ((net?.size || 1) - 1));
    const e = director.add({ type: 'abomination', x, z, yaw: Math.atan2((build.entry?.x ?? x) - x, (build.entry?.z ?? z + 1) - z), trigger: 'sight', pose: 'lie', group: 'circle', hp, has: 'many', many: k >= 1 ? 2 : 1, up: ['rise', RISES + 0.5] }); director.cleared = false; this.holds(e); this.tell({ w: 'still' });
  }
  // On every phone: it is there and nobody sees it.
  holds(e) { this.him = e; e.y = -DEPTH; e.dark = 0; e.body.veil?.(0.95); if (e.body.group) e.body.group.visible = false; }
  opens(told = false) {
    if (this.state === 'out') return; this.state = 'out'; this.t = 0; if (!told) this.tell({ w: 'opens' }); const { audio, ui, stage, director } = this.ctx, { rift } = this.run, { x, z } = this.at, at = rift.at(x, z);
    audio.stuff?.('breach', { dur: 1.5, gain: 1.25, ...at }); ui?.buzz?.([36, 40, 80]); stage?.cam?.shake?.(0.17, 0.8); stage?.post?.heaves?.(x, z); if (stage?.fx) rift.crumbs(14, 9, 1); this.run.omens.birds?.scare(x, z, 40, 0.6); director.sound.x = x; director.sound.z = z;
  }
  climbs(e, dt) {
    if (this.state !== 'out') return; if (!e.alive) { this.him = null; return; } if (e.body.group) e.body.group.visible = true;
    if (!this.woke) { this.woke = true; e.emerge(); e.hunter = true; e.stain = 0.16; if (!e.strings) e.getUp(); } e.y = Math.min(0, -DEPTH * (1 - this.t / RISES) ** 1.4 || 0); if (this.t < RISES) return; e.y = 0; e.noticedAt = e.now + 0.4; this.him = null; this.woke = false; this.run.rift.hold.to = SPENT;
  }

  // What stays when it is down: something that has been in there, and one of their bones. When they are several it is the same for all of them, whatever each of them has already. In front of the body: under it nobody would see them.
  leaves(e) {
    if (!e?.spawn?.many) return; const { run } = this, { things, magic } = this.ctx, rng = run.dice(7), was = run.rng; run.rng = rng; const items = []; try {
      if (e.spawn.many > 1) { const l = IMBUED.filter((id) => id !== 'or' && !RELICS[id]?.alone && !WEAPONS[id]?.poor && (run.shared || (!run.offered.has(id) && !things.has(id)))); if (l.length) { const id = rng.pick(l); run.offered.add(id); items.push(thing(id)); } else items.push(...offer(run, 1, { dark: 9 })); }
      items.push(bone(run.shared ? null : magic, rng));
    } finally { run.rng = was; }
    const { director, world } = this.ctx, z = e.z + 1.15, m = run.marks.add('rest', director.kit.onFloor(e.x, z, world) ? { x: e.x, z } : e); Object.assign(m, { items, after: 1.6, falls: true, uid: 'circle' }); run.marks.hears(m);
  }

  // ---- several of them ------------------------------------------------------------------------------------------------
  echo(m) {
    if (this.state === 'none') return; const { enemies } = this.ctx, down = () => enemies.find((e) => e.spawn.many);
    if (m.w === 'goes') { const e = enemies.find((q) => q.nid === m.n); if (e) this.goes(e); } else if (m.w === 'breaks') this.breaks(true); else if (m.w === 'still') { this.state = 'still'; this.t = 0; this.run.rift.hold.shut = true; } else if (m.w === 'opens') this.opens(true);
    else if (m.w === 'is') { if (m.s === 'sways') return; if (m.s === 'broken') { this.state = 'broken'; this.owes = m.o; } else { this.state = m.s; this.t = m.t; } Object.assign(this.run.rift.hold, { to: m.to, shut: m.shut }); }
    if (!this.him && (m.w === 'still' || m.w === 'opens') && down()) this.holds(down());
  }
  // It is born on the others' phones a moment later than the word that says so, or a moment before.
  born(e) { if (this.at && e.spawn.many && !this.him && e.y === 0 && (this.state !== 'out' || this.t < RISES)) this.holds(e); }
  welcomes(seat) { if (this.state === 'none' || !this.leads) return; const { to, shut } = this.run.rift.hold; this.tell({ w: 'is', s: this.state, t: this.t, o: this.owes, to, shut }, seat); }
}
