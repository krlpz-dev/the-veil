import { QUEST } from '../data/texts.js';
import { Errand } from './errand.js';
import { offer } from './loot.js';
import { on } from './hearths.js';

// The hall under the great furnace (scene `coulee`). It is full, the gutters are empty, and nobody has opened it. Three points decide which way the metal will go: the first one left or right, the two others along the wall or through the middle.
// Those who stand in its way when the valve opens are not there any more. The chest stands in the middle, and iron melts as well. Whoever is left has heard it.
const RUNS = 0.95, DEEP = 0.62, COINS = 24;                                        // seconds for each part of the way; metres from the middle of a gutter where one is in it; what is in the chest besides
export class Casting extends Errand {
  constructor(quests) { super(quests, 'casting'); this.leaves(); }
  leaves() { this.at = null; this.sets_ = [0, 0, 0]; this.state = 'none'; this.ways = []; this.light?.remove?.(); this.light = null; }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); const at = build.marks?.casting; if (!at) return; this.at = at; this.state = 'still'; const { stage, world } = this.ctx; for (const s of world?.solids || []) if (s.molten >= at.from) s.off = true;
    at.points.forEach((p, i) => { this.put(`point ${i}`, p, { high: 0.5, reach: 0.95 }).i = i; }); this.put('valve', at.valve, { high: 0.9, reach: 1.05 });
    this.chest = this.run.marks.trunk(at.chest, { uid: 'casting', who: 'casting', s: 1.25, fill: () => ({ items: offer(this.run, 2, { weapon: 0.6, least: 3 }), coins: COINS }), sprite: stage.sprite?.('chest', at.chest.x, at.chest.z, { s: 1.25 }) || null });
  }
  // Which gutters: the first one, the side, and the one along the wall or through the middle. Seen from the side of the way.
  get path() { const [a, b, c] = this.sets_; return [0, a ? 2 : 1, a ? (c ? 5 : 6) : b ? 4 : 3].map((i) => this.at.from + i); }
  *touched(m) {
    if (this.state !== 'still') { m.done = true; return; }
    if (m.who === 'valve') { const how = yield* this.asks(m, 'valve', 'pour', ['open', 'leave']); if (how !== 'open' || this.state !== 'still') return; this.say({ s: 'open', l: this.sets_ }); this.opens(); return; }
    const { i } = m, T = QUEST.point, was = this.sets_[i], left = this.at.s > 0 ? 0 : 1, line = i ? (was ? T.middle : T.wall) : (was === left ? T.left : T.right), how = yield* this.asks(m, 'point', 'pour', ['turn', 'leave'], { line }); if (how !== 'turn' || this.state !== 'still') return; this.turns(i, was ? 0 : 1); this.say({ s: 'turn', i, v: this.sets_[i] });
    this.run.lines.say(i ? (was ? T.wall : T.middle) : (was === left ? T.right : T.left), 2.4, 'low', 4);
  }
  turns(i, v) { this.sets_[i] = v; const p = this.at.points[i]; this.ctx.audio.stuff?.('beam', { dur: 0.4, gain: 0.35, rate: 1.2, x: p.x - this.ctx.hero.x }); }
  opens() {
    const { audio, stage, bus } = this.ctx, { mouth } = this.at; this.state = 'runs'; this.t = 0; this.ways = this.path; for (const m of this.run.marks.list) if (m.by === this) m.done = true; audio.stuff?.('hinge', { dur: 1.4, gain: 0.9, rate: 0.4 }); audio.play?.('fire_ignite', { gain: 1, rate: 0.45, delay: 0.5 }); stage.cam?.shake?.(0.08, 1); this.light = stage.pale?.(mouth.x, 0.8, mouth.z, { radius: 6.5, intensity: 1.6, color: [1, 0.36, 0.1] }) || null; bus.emit('deed', { of: 'forges_casting' });
  }
  update(dt) {
    if (this.state !== 'runs' || !(dt > 0)) return; const { build, stage, world, enemies, hero, flow } = this.ctx; this.t += dt; const { molten } = build.marks;
    this.ways.forEach((w, n) => {
      const k = Math.min(1, Math.max(0, (this.t - 0.6 - n * RUNS * 0.8) / (RUNS * (n === 2 ? 1.8 : 1)))); if (k <= 0) return; const g = molten[w]; stage.molten?.gives(w, k); const { path } = g, last = Math.max(1, Math.round(k * (path.length - 1))), run = { path: path.slice(0, last + 1), w: g.w }, [x, z] = path[last]; if (this.light && k < 1) this.light.pos.set(x, 0.8, z); if (k < 1 && Math.random() < dt * 14) stage.fx?.sparks?.({ x, y: 0.15, z }, { x: 0, y: 1, z: 0 }, 4);
      if (this.leads) for (const e of enemies) if (e.alive && !e.strings && on(run, e.x, e.z, DEEP - g.w)) { this.quests.by.hearths.takes(e, true); this.took = (this.took || 0) + 1; }
      if (this.chest && !this.chest.gone_ && on(run, this.at.chest.x, this.at.chest.z, 0.45)) this.melts();
      if (k >= 1 && g.dry) { g.dry = false; for (const s of world?.solids || []) if (s.molten === w) s.off = false; if (on(g, hero.x, hero.z, 0.25)) { const dx = hero.x - this.at.x || 1; hero.kx = Math.sign(dx) * 4; } flow?.refresh?.(); }
    });
    if (!this.woken && this.t > 0.7 + RUNS * 3.4) { this.woken = true; this.ctx.director.cleared = false; if (this.leads) for (const e of enemies) if (e.alive && e.group === 'casting' && !e.aware) e.notice?.(); this.run.lines.say(QUEST.valve.heard, 2.8, 'low', 5); }
    if (this.t > RUNS * 5) { this.state = 'over'; this.light?.remove?.(); this.light = null; if ((this.took || 0) >= 4) this.ctx.bus.emit('deed', { of: 'forges_poured' }); }
  }
  melts() { const c = this.chest; c.gone_ = true; c.done = true; c.items = []; c.coins = 0; c.fill = null; c.sprite?.remove?.(); c.sprite = null; const { marks } = this.run; marks.list.splice(marks.list.indexOf(c), 1); this.ctx.stage.fx?.sparks?.({ x: this.at.chest.x, y: 0.4, z: this.at.chest.z }, { x: 0, y: 1, z: 0 }, 18); this.run.lines.say(QUEST.valve.melts, 2.8, 'low', 5); }
  told({ s, i, v, l }) { if (s === 'turn') this.turns(i, v); else if (s === 'open' && this.state === 'still') { this.sets_ = l; this.opens(); } }
}
