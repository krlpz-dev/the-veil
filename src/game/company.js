import { QUEST } from '../data/texts.js';
import { nearestFloor } from '../world/collide.js';
import { Errand } from './errand.js';
import { LIVING } from '../data/wear.js';
import { offer } from './loot.js';
import { thing } from './things.js';

// A banner, and every hand that was on it (scene `etendard`, src/world/scenes.camp.js). Whoever takes it has them behind him, as far as the end of the camp: they get up, they walk where he walks, and they go for whatever comes near him.
// It takes one of his hands: what he strikes with weighs more. Those who fall stay where they have fallen. If he falls it falls with him, and those who are left have nobody any more.
// Where the camp ends there is a rise: whoever plants it there has what their captain was wearing.
//   n      how many of them are left, 0: nobody        by     the seat of whoever carries it (0 when he is alone)
const MOST = 6, NEAR = 7.5, HUSH = 1.1, EACH = 0.45, HEAVY = 1.05, FEEBLE = [0.9, 0.74];                  // metres round him; seconds; what a weapon weighs that wants both hands; what is left of a blow, with a light one and with a heavy one
const PLACES = [[-0.9, -1.5], [0.9, -1.5], [-1.6, -2.6], [1.6, -2.6], [0, -2.9], [0, -3.9]], POLE = [0.34, -0.1], ARMOUR = 'capitaine_cuirasse';

export class Company extends Errand {
  constructor(quests) { super(quests, 'company'); this.n = 0; this.by = null; this.land = 'camp'; this.sort = 'compagnon'; this.leaves(); }
  leaves() { this.pole?.remove?.(); this.pole = null; this.queue = []; this.men = []; this.t = 0; this.stand = null; }
  reset() { this.leaves(); this.n = 0; this.by = null; this.land = 'camp'; this.sort = 'compagnon'; }
  dispose() { this.leaves(); }
  get seat() { return this.ctx.net?.seat || 0; }
  get mine() { return this.n > 0 && this.by === this.seat; }
  // Who has it: him, or one of the others.
  get bearer() { const { hero, net } = this.ctx; return this.n <= 0 ? null : this.by === this.seat ? hero : net?.there?.find((a) => a.seat === this.by) || null; }

  enter(build) {
    this.leaves(); const { marks = {}, biome } = build, { ctx, run } = this;
    if (marks.standard) { this.men = ctx.enemies.filter((e) => e.group === 'fallen'); this.stand = ctx.stage.sprite?.('banner_tall', marks.standard.x, marks.standard.z - 0.1, { s: 1.05 }) || null; if (this.stand) this.stand.turn = 0.16; this.put('standard', { x: marks.standard.x - 0.2, z: marks.standard.z + 0.85 }, { high: 0.9, reach: 1.35 }); }
    if (this.n > 0 && biome !== this.land && !run.node?.dungeon) { this.n = 0; this.by = null; if (!marks.standard) return; }
    if (this.n > 0 && !run.node?.dungeon) { this.raise(); if (this.leads) this.follow(build); }
    this.ends(build);
  }
  // Those who are left come in behind him.
  follow({ entry: e }) {
    const { director, world } = this.ctx, s = Math.sin(e.yaw), c = Math.cos(e.yaw); for (let i = 0; i < Math.min(MOST, this.n); i++) { const [a, b] = PLACES[i], q = nearestFloor(e.x + c * a + s * (b + 2.2), e.z - s * a + c * (b + 2.2), world, 0.4, {}); this.men.push(director.add({ type: this.sort, x: q.x, z: q.z, yaw: e.yaw, weapon: this.bare ? 'troncon' : 'epee_rouillee', look: this.bare ? LIVING : null, pose: 'stand', trigger: 'follow', group: 'company' })); }
  }
  ends({ marks = {}, exits }) {
    if (this.n <= 0 || this.quests.ahead === this.land || this.hill || !exits?.length || marks.donjon) return; if (this.bare) { this.run.lines.say(QUEST.saved.last, 3.4, 'low', 4); return; } const e = exits.find((q) => !q.trail) || exits[0], { world } = this.ctx, q = nearestFloor(e.x + (e.x > 0 ? -1.2 : 1.2), e.z + 1.9, world, 0.5, {}); this.put('plant', q, { high: 1, reach: 1.3 });
  }

  *touched(m) {
    if (m.who === 'plant') { yield* this.plants(m); return; } if (this.n > 0) { m.done = true; return; }
    const how = yield* this.asks(m, 'standard', 'banner', ['take', 'leave']); if (how !== 'take' || this.n > 0) return; m.done = true; this.takes(this.seat);
  }
  takes(seat, told = false) {
    this.by = seat; this.men = this.men.filter((e) => e.alive); this.n = this.men.length; this.t = 0; this.stand?.remove?.(); this.stand = null; this.raise(); const { audio } = this.ctx, { x, z } = this.ctx.build.marks.standard, far = (e) => Math.hypot(e.x - x, e.z - z);
    this.queue = [...this.men].sort((a, b) => far(a) - far(b)).map((e, i) => ({ e, at: HUSH + i * EACH })); audio.stuff?.('cloth', { dur: 1, gain: 0.5, rate: 0.6 }); if (told) return; this.say({ s: 'takes', b: seat }); this.ctx.bus.emit('deed', { of: 'camp_banner' }); this.run.lines.say(QUEST.standard.up, 3, 'low', 5); this.ends(this.ctx.build);
  }
  *plants(m) {
    if (!this.mine) return; const how = yield* this.asks(m, 'plant', 'banner', ['plant', 'leave']); if (how !== 'plant' || !this.mine) return; m.done = true; this.over({ x: m.x, z: m.z }); this.say({ s: 'planted', x: m.x, z: m.z }); this.ctx.bus.emit('deed', { of: 'camp_planted' });
    yield 1.2; const { things } = this.ctx; yield* this.hands(things.has(ARMOUR) ? offer(this.run, 1, { weapon: 0, least: 3 }) : [thing(ARMOUR)], { ...m, high: 0.9 });
  }
  // They have got where they were going.
  over(at) { this.n = 0; this.by = null; this.pole?.remove?.(); this.pole = null; if (at) { this.stand = this.ctx.stage.sprite?.('banner_tall', at.x, at.z - 0.25, { s: 1.05 }) || null; } this.queue = this.alive.map((e, i) => ({ e, at: 0.5 + i * 0.4, down: true })); this.t = 0; }
  // Nobody carries it any more, and they do not know him.
  turns(told = false) {
    if (this.n <= 0) return; if (this.bare) { this.n = 0; this.by = null; return; } const { director } = this.ctx, l = this.alive; this.n = 0; this.by = null; this.pole?.remove?.(); this.pole = null; if (!told) this.say({ s: 'turns' }); if (!this.leads) return;
    for (const e of l) { const { x, z, yaw } = e; e.quits(); director.add({ type: 'garde', x, z, yaw, weapon: 'epee_rouillee', trigger: 'hunt', group: 'company' }); } director.cleared = false;
  }
  // Somebody who has nobody else follows him, without a banner (scaffold.js).
  get bare() { return this.sort !== 'compagnon'; }
  joins(e, land, seat = this.seat, told = false) { if (this.n > 0) return; this.sort = e.type; this.land = land; this.by = seat; this.n = 1; this.men = [e]; this.t = 0; this.queue = [{ e, at: 0.8 }]; if (!told) this.say({ s: 'joins', b: seat, l: land, n: e.nid }); }
  raise() { if (this.bare) return; this.pole ||= this.ctx.stage.sprite?.('banner_tall', 0, -99, { s: 0.95, own: 0.2 }) || null; }
  get alive() { return this.ctx.enemies.filter((e) => e.type === this.sort && e.alive && !e.still); }
  // Where he should be, behind whoever carries it.
  place(e) { const b = this.bearer, i = this.slots?.indexOf(e) ?? -1; if (!b || i < 0) return null; const [u, v] = PLACES[i % PLACES.length], s = Math.sin(b.yaw), c = Math.cos(b.yaw); return { x: b.x + c * u + s * v, z: b.z - s * u + c * v, yaw: b.yaw }; }

  // Before they take their step: whom each of them goes for, and who goes for them.
  step() {
    if (this.n <= 0) return; const { enemies, hero, net } = this.ctx, men = (this.slots = this.alive.filter((e) => !e.asleep)), b = this.bearer || hero, foes = enemies.filter((e) => e.alive && !e.def.friend && !e.asleep && !e.still && !e.def.trails && (e.aware || !e.spawn?.goes) && (e.aware || Math.hypot(e.x - b.x, e.z - b.z) < NEAR * 0.7)), all = [hero, ...(net?.there || [])].filter((h) => h.alive);
    for (const e of men) { e.aware = true; let best = null, bd = NEAR + 2; for (const o of foes) { if (Math.hypot(o.x - b.x, o.z - b.z) > NEAR) continue; const d = Math.hypot(o.x - e.x, o.z - e.z) + (e.rival === o ? -0.8 : 0); if (d < bd) { bd = d; best = o; } } e.rival = best; }
    for (const o of foes) { if (o.sworn !== null || (o.rival && !o.rival.def.trails) || o.def.big) continue; let m = null, md = 5; for (const e of men) { const d = Math.hypot(o.x - e.x, o.z - e.z) + (o.rival === e ? -0.7 : 0); if (d < md) { md = d; m = e; } } const h = Math.min(99, ...all.map((p) => Math.hypot(p.x - o.x, p.z - o.z))); o.rival = m && md < h + 0.3 ? m : null; if (o.rival && !o.aware && !o.strings) o.notice(); }
  }
  update(dt) {
    if (!(dt > 0)) return; this.t += dt; while (this.queue.length && this.t > this.queue[0].at) { const { e, down } = this.queue.shift(); if (e.alive && down) e.perish(0, -1, 0.3, 'spent'); else if (e.alive && !e.strings) e.getUp(); }
    if (this.n <= 0) return; const b = this.bearer, { hero } = this.ctx; if (!this.queue.length && this.t > 2) { const n = this.alive.length; if (n !== this.n) { this.n = n; for (const e of this.ctx.enemies) if (e.type === this.sort && !e.alive) this.run.marks.searched.add(e); if (!n) { this.over(null); if (this.by === null) this.run.lines.say(QUEST.standard.alone, 3, 'low', 4); return; } } }
    if (!b || !b.alive) { if (this.leads && (b === hero || !this.ctx.net?.busy || b)) this.turns(); return; }
    if (this.pole) { const s = Math.sin(b.yaw), c = Math.cos(b.yaw); this.pole.x = b.x + c * POLE[0] + s * POLE[1]; this.pole.z = b.z - s * POLE[0] + c * POLE[1]; this.pole.flip = s < 0; this.pole.turn = 0.05 * Math.sin(this.t * 1.4); }
  }
  // What is left of a blow, for whoever has only one hand for it.
  blow(weapon) { return !this.mine || this.bare ? 1 : (weapon?.weight ?? 1) > HEAVY ? FEEBLE[1] : FEEBLE[0]; }

  told({ s, b, n, x, z, l, o }) { if (s === 'joins') { const e = this.ctx.enemies.find((q) => q.nid === n); if (e) this.joins(e, l, b, true); return; } if (s === 'takes') { if (this.n <= 0) this.takes(b, true); } else if (s === 'planted') this.over({ x, z }); else if (s === 'turns') this.turns(true); else if (s === 'has') { this.n = n; this.by = b; if (o) { this.sort = o; this.land = l; } this.raise(); this.men = this.alive; } }
  welcomes(seat) { if (this.n > 0) this.say({ s: 'has', n: this.n, b: this.by, l: this.land, o: this.sort }, seat); }
}
