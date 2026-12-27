import { lives } from '../data/climb.js';
import { clamp, smooth, wrapPi, yawOf } from '../core/mathx.js';
import { CAGE } from '../data/texts.js';
import { ENEMIES } from '../data/enemies.js';
import { RELICS } from '../data/relics.js';
import { WEAPONS } from '../data/weapons.js';
import { IMBUED } from '../data/taint.js';
import { offer } from './loot.js';
import { bone } from './pockets.js';
import { thing } from './things.js';
import { standing } from '../gfx/small.js';

// Something of the Void in a cage, in a court (scenes.cour.js: bete). Those who guard it still walk round it, one behind the other, and one of them has the key at his belt.
// One can slip past behind their backs. One can fight them, and leave the cage as it is. Or one takes the key, from his belt or from his body, and stands in front of the door for a moment:
// it kills them one after the other, and then it wants whoever has let it out, with the wounds they have given it. Whoever opens it when he has killed them himself has all of it against him, and what it leaves is worth it.
//   key     belt, down (it lies where whoever had it has died, or where one of them has let it fall), held (seat: by whom), used
// As long as it is in there it is only a body: it is one of the enemies when it comes out. When there are several of them the key is said as the gold circle is (crown.js): whoever does something with it says so, n is how many times that has happened.
const ROUND = 3.2, PACE = 0.92, AHEAD = 0.5, EYES = 0.3, SOFT = 2.4;                             // metres from the middle, metres a second; how far along the ring each of them looks, radians; how much of their eyes they still have for anything else; metres a second: how fast one can come behind them and not be heard
const REACH = 1.22, BACK = 1.75, STEALS = 0.28, PICKS = 0.8;                         // metres and radians: from where a hand gets to his belt; seconds that takes; metres from which it is picked up
const DOOR = 1.05, TURNS = 0.55, SWINGS = 1.1;                                       // metres from the door, seconds in front of it, seconds until it is wide open
const HALF = 1.35, WIDE = 1.5;                                                       // half a side of the cage; how far the door goes, radians
const SEEN = 5.5, RAGES = [5, 9], LOOKS = 1.3;                                       // metres from which it knows him; seconds between two times it throws itself against the bars; how fast it turns
const WORN = 0.8, SPARES = 0.42, NEAR = 2.2;                                                      // what is left of it when they are still there to strike it through the bars as the door opens; how much of their strength they have against it after that; metres from which one he has struck goes on wanting him all the same
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Cage {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.ctx.cage = this; this.off = this.ctx.bus.on('kill', (e) => { if (this.at && e.target?.spawn?.caged) this.leaves(e.target); }); this.clear(); }
  dispose() { this.off?.(); this.clear(); }
  clear() { this.body?.dispose?.(); this.door?.remove?.(); this.drops(); this.at = this.body = this.door = this.mark = null; this.key = 'none'; this.seat = this.n = this.by = 0; this.open = false; this.turn = -1; this.t = this.near = this.rage = this.gleam = 0; this.spot = { x: 0, z: 0 }; }
  get me() { const { net } = this.ctx; return net?.busy ? net.seat : 0; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  get mine() { return this.key === 'held' && this.seat === this.me; }
  get guards() { return this.ctx.enemies.filter((e) => e.spawn.rounds && e.alive); }
  get bearer() { return this.ctx.enemies.find((e) => e.spawn.keys) || null; }
  get beast() { return this.open ? this.ctx.enemies.find((e) => e.spawn.caged) : null; }

  enter(build) {
    this.clear(); const at = build.marks?.cage; if (!at) return; const { ctx } = this, { stage, kit } = ctx; this.at = at; this.key = 'belt'; this.door = stage.sprite?.('portcullis', at.x, at.z, { s: HALF, wall: 0 }) || null; this.swings(0); this.known = false; this.yaw = yawOf(build.entry.x - at.x, build.entry.z - at.z);
    const make = () => { if (this.at !== at || this.open) return; const b = (this.body = ctx.makeBody('abomination')); b.x = at.x; b.y = 0; b.z = at.z; b.yaw = this.yaw; b.update(1 / 60); }, wait = kit.bodies?.([{ type: 'abomination' }]); if (wait?.then) wait.then(make, () => {}); else make();
  }

  // ---- the door -------------------------------------------------------------------------------------------------------
  // k: how far it is open. It turns round its outer edge, towards whoever stands in front of it.
  swings(k) {
    const { door: o, at } = this; if (!o) return; const s = at.side, a = Math.PI * 1.25 + WIDE * k, f = s > 0 ? a : Math.PI - a, c = Math.cos(f), n = Math.sin(f), hx = at.x + s * HALF * Math.SQRT2; o.x = hx + c * HALF; o.z = at.z - n * HALF; o.wall = c < 0 ? wrapPi(f - Math.PI) : wrapPi(f); o.x += Math.sin(o.wall) * 0.02; o.z += Math.cos(o.wall) * 0.02;
  }
  ear(p) { const { director } = this.ctx; return director.from ? director.from(p) : {}; }
  opens(mine) {
    if (this.open) return; const { world, flow, director, audio, stage, bus } = this.ctx, { at } = this, alone = !this.guards.length; this.open = true; this.turn = 0; const s = world.solids[at.solid]; if (s) s.off = true; flow?.refresh?.();
    audio.stuff?.('lock', { dur: 0.4, gain: 0.6, rate: 0.7, ...this.ear(at) }); audio.stuff?.('rust', { dur: 1.2, gain: 0.7, rate: 0.6, delay: 0.2, ...this.ear(at) }); stage.fx.dust?.({ x: at.to.x, y: 0.1, z: at.to.z }, 0.5, 5); this.hand(null); for (const e of this.guards) director.rouse(e, 0.2 + e.rng.next() * 0.5);
    if (!mine) return; bus.emit('deed', { of: 'cage' });
    const e = director.add({ type: 'abomination', x: at.x, z: at.z, yaw: this.body?.yaw ?? this.yaw, trigger: 'hunt', group: 'cage', caged: alone ? 2 : 1, ...(!alone && { hp: ENEMIES.abomination.hp * WORN * lives(this.ctx.build.climb, true) }) }); director.cleared = false; e.brain.go('roar'); this.frees();
  }
  // It is one of them now, and what stood there in its place is not needed any more.
  frees() { this.body?.dispose?.(); this.body = null; }

  // ---- the key --------------------------------------------------------------------------------------------------------
  hand(who) { if (this.held === who) { if (who?.body && !who.body.small && (who !== this.ctx.hero || who.phase === 'free')) who.body.bring?.('keys'); return; } this.held?.body?.bring?.(null); this.held = who; who?.body?.bring?.('keys'); }
  drops() { this.iron?.removeFromParent(); this.iron = null; this.hand(null); }
  shows(x, y, z, yaw = 0) { const { hero, stage } = this.ctx, by = hero.body?.weapons?.small; if (!by?.material || !stage.scene) return; if (!this.iron) stage.scene.add((this.iron = standing(by, 'keys', { x, y, z, k: 1.7 }))); const m = this.iron.matrix, e = m.elements, c = Math.cos(yaw) * 1.7, s = Math.sin(yaw) * 1.7; e[0] = c; e[2] = -s; e[8] = s; e[10] = c; e[12] = x; e[13] = y; e[14] = z; this.iron.matrixWorld.copy(m); }
  hides() { this.iron?.removeFromParent(); this.iron = null; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('cage', m, seat); }
  now() { const { n, by, key: k, seat, spot: { x, z } } = this; return { n, by, s: k, seat, x: +x.toFixed(2), z: +z.toFixed(2) }; }
  turns(key, o = {}) { this.n++; this.by = this.me; this.becomes(key, o, true); this.say(this.now()); }
  told(m) { if (!this.at || m.n < this.n || (m.n === this.n && m.by >= this.by)) return; this.n = m.n; this.by = m.by; this.becomes(m.s, m, false); }
  welcomes(seat) { if (this.at && this.n && this.leads) this.say(this.now(), seat); }
  becomes(key, { seat = 0, x = this.spot.x, z = this.spot.z }, mine) {
    const { audio, run } = { audio: this.ctx.audio, run: this.run }; this.key = key; this.seat = seat; this.spot.x = x; this.spot.z = z; this.near = 0; if (key !== 'down') this.hides(); this.hand(key === 'held' ? this.who() : null);
    if (key === 'used') { this.opens(mine); return; } audio.stuff?.('tin', { dur: 0.25, gain: 0.45, rate: 1.3 }); if (key === 'held' && this.mine && !this.said) { this.said = true; run.lines.say(CAGE.key, 2.8, 'low', 5); }
  }
  who() { return this.seat === this.me ? this.ctx.hero : this.ctx.net?.there?.find((a) => a.seat === this.seat) || null; }

  behind(e) { const { hero } = this.ctx; return Math.abs(wrapPi(Math.atan2(hero.x - e.x, hero.z - e.z) - e.yaw)) > BACK; }

  // ---- those who guard it ---------------------------------------------------------------------------------------------
  moves(b, dt) {
    const { e } = b, { beast } = this; if (!this.at) return false;
    if (e.spawn.caged) { let near = null; if (!(e.sore > e.now)) for (const g of this.guards) if (!near || dist(g, e) < dist(near, e)) near = g; e.quarry = near; return false; }
    if (e.aware) { e.dull = 1; e.spares = SPARES; e.quarry = beast?.alive && !(e.sore > e.now && e.far < NEAR) ? beast : null; return false; }
    const { x, z } = this.at, a = Math.atan2(e.x - x, e.z - z) + AHEAD, to = Math.atan2(x + Math.sin(a) * ROUND - e.x, z + Math.cos(a) * ROUND - e.z); e.rest(); e.nerves = 0; e.dull = EYES; if (this.behind(e) && this.ctx.hero.speed < SOFT) e.suspicion = Math.max(0, e.suspicion - dt);
    if (e.suspicion > 0.5) { e.stop(); e.watch(); e.faceHero(0.35); } else e.run(b.round(to, dt), PACE); if ((e.far > SEEN || !this.behind(e) || this.ctx.hero.speed > SOFT) && e.suspect(dt)) e.notice(); return true;
  }

  // ---- him ------------------------------------------------------------------------------------------------------------
  step(dt) {
    if (!this.at || this.run.state !== 'place') return; const { ctx, at, spot } = this, { hero, world } = ctx, free = hero.alive && this.run.playing && hero.phase !== 'stagger';
    if (this.turn >= 0 && this.turn < 1) { this.turn = Math.min(1, this.turn + dt / SWINGS); this.swings(smooth(this.turn)); }
    if (this.open) { if (this.body && this.beast) this.frees(); return; } const e = this.bearer;
    if (this.key === 'belt' && e) {
      if (!e.alive) { if (this.leads) { const p = ctx.director.kit.nearestFloor?.(e.x + 0.35, e.z + 0.3, world, 0.4, {}) || e; this.turns('down', { x: p.x, z: p.z }); } } else {
        this.near = free && !e.aware && dist(hero, e) < REACH && this.behind(e) ? this.near + dt : 0; if (this.near > STEALS) this.turns('held', { seat: this.me });
        const p = e.body.pos, c = Math.cos(e.yaw), s = Math.sin(e.yaw); if (this.key === 'belt') this.shows(e.x + c * 0.2 - s * 0.1, (p?.[1] ?? 0.95) - 0.12, e.z - s * 0.2 - c * 0.1, e.yaw);
      }
    } else if (this.key === 'down') { this.shows(spot.x, 0.1, spot.z); if (free && dist(hero, spot) < PICKS) this.turns('held', { seat: this.me }); } else if (this.key === 'held') {
      this.hand(this.who()); if (this.mine) { if (!hero.alive) this.turns('down', { x: hero.x, z: hero.z }); else { this.near = free && dist(hero, at.to) < DOOR && hero.speed < 0.5 ? this.near + dt : 0; if (this.near > TURNS) this.turns('used'); } } else if (this.leads) { const a = this.who(); if (!a?.alive) this.turns('down', a ? { x: a.x, z: a.z } : at.to); }
    }
    if ((this.gleam -= dt) <= 0) { this.gleam = 1.1; if (this.iron && this.key !== 'held') { const m = this.iron.matrix.elements; ctx.stage.fx.glint?.({ x: m[12], y: m[13], z: m[14] }, 0.8); } else if (this.mine) ctx.stage.fx.glint?.({ x: (at.to.x + at.x) / 2, y: 1.1, z: (at.to.z + at.z) / 2 + 0.1 }, 0.9); }
    this.waits(dt);
  }
  // It has been in there for a long time. It turns towards whoever is near, and now and then it tries the bars again.
  waits(dt) {
    const { body: b, at } = this, { hero, audio, stage } = this.ctx; if (!b) return; const d = dist(hero, at), sees = hero.alive && d < SEEN, g = sees ? hero : this.guards.sort((p, q) => dist(p, at) - dist(q, at))[0]; if (g) b.yaw = wrapPi(b.yaw + clamp(wrapPi(Math.atan2(g.x - at.x, g.z - at.z) - b.yaw), -LOOKS * dt, LOOKS * dt));
    if (g) b.look?.(g.x, 1.4, g.z); if (sees && !this.known) { this.known = true; this.rage = Math.min(this.rage, 0.6); }
    if ((this.rage -= dt) <= 0) { this.rage = RAGES[0] + Math.random() * (RAGES[1] - RAGES[0]); b.anim.play?.('roar', { dur: 1.25 }); audio.play?.('abom_roar', { gain: sees ? 0.6 : 0.3, rate: 0.9, ...this.ear(at) }); audio.stuff?.('drop', { dur: 0.7, gain: 0.35, rate: 0.5, ...this.ear(at) }); if (d < 8) stage.cam?.shake?.(0.05, 0.4); stage.fx.dust?.({ x: at.x, y: 0.1, z: at.z + 0.6 }, 0.6, 4); }
    b.x = at.x; b.z = at.z; b.update(dt);
  }

  // ---- what it leaves -------------------------------------------------------------------------------------------------
  leaves(e) {
    const { run } = this, { things, magic, director, world, bus } = this.ctx, all = e.spawn.caged > 1, was = run.rng, rng = (run.rng = run.dice(9)), items = []; if (all) bus.emit('deed', { of: 'cage_end' });
    try {
      if (all) { const l = IMBUED.filter((id) => id !== 'or' && !RELICS[id]?.alone && !WEAPONS[id]?.poor && (run.shared || (!run.offered.has(id) && !things.has(id)))); if (l.length) { const id = rng.pick(l); run.offered.add(id); items.push(thing(id)); } }
      items.push(...offer(run, all ? 2 : 1, { weapon: 0.6, dark: all ? 6 : 2 })); if (all) items.push(bone(run.shared ? null : magic, rng));
    } finally { run.rng = was; }
    const z = e.z + 1.15, m = run.marks.add('rest', director.kit.onFloor(e.x, z, world) ? { x: e.x, z } : e); Object.assign(m, { items, after: 1.6, falls: true, uid: 'cage' }); run.marks.hears(m);
  }
}
