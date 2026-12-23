import { SEG } from '../anim/skeleton.js';
import { ITEMS } from '../data/items.js';

// What the blows have left open on him. One that goes deep enough opens what it has reached: his head, his chest, an arm or a leg, each of them once.
// As long as it is open he can hold less life, and it costs him one thing. Herbs, a bandage or a salve close it: he uses one where he stands and the worst wound is taken care of, or he looks at himself and chooses which (src/ui/pack.js). A fire closes them all.
//   wounds.list     { part, side: -1 | 1, seg, bite }
//   events          wound { hero, wound }    healed { hero, wound, thing }
const DEEP = 0.22, LESS = 0.09;                                                 // how much life a blow must take before it opens anything; how much less of it he can hold for each
const COST = { head: { window: 0.75 }, chest: { back: 0.68 }, arm: { blow: 1.3 }, leg: { pace: 0.8 } };      // how long his blade stays up, how fast his breath comes back, what a blow takes of it, how fast he walks
const PART = { [SEG.head]: 'head', [SEG.torso]: 'chest', [SEG.pelvis]: 'chest', [SEG.armL]: 'arm', [SEG.foreL]: 'arm', [SEG.armR]: 'arm', [SEG.foreR]: 'arm', [SEG.thighL]: 'leg', [SEG.shinL]: 'leg', [SEG.thighR]: 'leg', [SEG.shinR]: 'leg' };
const OPEN = 0.85, SHUT = 0.2;                                                  // how much blood there is on him where it is open, and once it is not

export class Wounds {
  constructor(ctx) {
    this.ctx = ctx; this.list = [];
    this.off = [ctx.bus.on('hurt', (e) => this.opens(e)), ctx.bus.on('use', (e) => { if (e.hero === ctx.hero && e.what === 'done' && !e.chosen && ITEMS[e.thing?.id]?.closes) this.closes(this.worst, e.thing); })];
  }
  dispose() { for (const f of this.off) f(); }
  reset() { this.list.length = 0; }

  has(part) { return this.list.some((o) => o.part === part); }
  get worst() { return this.list.reduce((a, o) => (a && a.bite >= o.bite ? a : o), null); }
  get less() { return LESS * this.list.length; }
  // What is left of one thing: window, back, pace; or how much more it takes: blow.
  cost(what) { for (const o of this.list) { const v = COST[o.part][what]; if (v) return v; } return 1; }

  opens({ hero, bite, contact }) {
    const { ctx } = this; if (hero !== ctx.hero || !(bite >= DEEP) || !(hero.light > 0)) return;
    const seg = contact?.seg ?? -1, part = PART[seg] || 'chest', p = contact?.point, was = this.list.find((o) => o.part === part); if (was) { was.bite = Math.max(was.bite, bite); return; }
    const left = p ? (p.x - hero.x) * Math.cos(hero.yaw) - (p.z - hero.z) * Math.sin(hero.yaw) : 1, o = { part, side: left < 0 ? -1 : 1, seg: PART[seg] ? seg : SEG.torso, bite };
    this.list.push(o); ctx.relics.apply(); ctx.bus.emit('wound', { hero, wound: o });
  }
  closes(o, thing = null) {
    const { hero, relics, bus } = this.ctx, i = this.list.indexOf(o); if (i < 0) return false;
    this.list.splice(i, 1); if (hero.body?.gore) hero.body.gore[o.seg] = SHUT; relics.apply(); bus.emit('healed', { hero, wound: o, thing }); return true;
  }
  rest() { while (this.list.length) this.closes(this.list[0]); }

  // Nobody is near and he looks at himself: it takes no time. o: the wound he has chosen, or none, and the remedy only gives back what it gives.
  heals(t) { return !!ITEMS[t.id]?.closes; }
  treats(t, o = null) {
    const { things, hero, growth, bus } = this.ctx, item = ITEMS[t.id]; if (!item || !hero.alive || (o && !(item.closes && this.list.includes(o))) || !things.lose(t)) return false;
    if (item.breath) hero.inhale(item.breath); if (o) this.closes(o, t); growth.give(item.light * growth.heal); bus.emit('use', { hero, thing: t, item, what: 'done', rate: 1, chosen: true }); return true;
  }

  // It does not dry.
  step() { const g = this.ctx.hero.body?.gore; if (g) for (const o of this.list) if (g[o.seg] < OPEN) g[o.seg] = OPEN; }
}
