import { QUEST } from '../data/texts.js';
import { Errand, rests } from './errand.js';
import { thing } from './things.js';

// A sealed order. Whoever carried it did not get over the bridge; the captain it was meant for is still in front of his men, further on, and he waits for it.
//   order   'closed' it goes with whoever has taken it        'open' the seal is broken, and one knows what was in it: they were told to go home
//   captain 'rests'  he has read it, and all of them have lain down        'up'  they have got up
// Whoever has nothing for him can walk past: he looks at the road. Steel wakes them, whatever one brings.
export const ORDER = 'ordre', SWORD = 'capitaine';
const HEARS = 9, FALLS = [0.5, 0.28];                                            // metres from which something is said about them; seconds: before the first of them lies down, and from one to the next

export class Order extends Errand {
  constructor(quests) { super(quests, 'order'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (e.target === this.captain && e.target) this.run.marks.spoils(e.target, { on: [SWORD, 'heaume'].slice(0, 1) }); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.captain = null; this.men = []; this.state = 'none'; this.t = 0; this.said = false; this.queue = []; }
  reset() { this.leaves(); }

  enter({ marks = {} }) {
    this.leaves(); const { ctx } = this;
    if (marks.courier) { const { x, z } = marks.courier; ctx.stage.sprite?.('corpse_lying', x, z, { flip: x > 0 }); if (!this.facts.get('order')) this.put('courier', { x: x + 0.1, z: z + 0.3 }, { high: 0.25 }); }
    if (!marks.captain) return; this.men = ctx.enemies.filter((e) => e.group === 'company'); this.captain = this.men.find((e) => e.spawn.captain) || null; if (!this.captain) return; this.state = 'still';
    this.mark = this.put('captain', { x: this.captain.x + Math.sin(this.captain.yaw) * 0.75, z: this.captain.z + Math.cos(this.captain.yaw) * 0.75 }, { high: 1.3, reach: 1.15 }); this.mark.done = !this.brings;
  }
  get brings() { return this.ctx.things.has(ORDER) || this.facts.get('order') === 'open'; }

  *touched(m) { if (m.who === 'courier') yield* this.finds(m); else yield* this.meets(m); }
  // ---- by the bridge -------------------------------------------------------------------------------------------------------
  *finds(m) {
    const how = yield* this.asks(m, 'courier', 'messenger', ['take', 'open', 'leave'], { low: true }); if (!how || how === 'leave' || this.facts.get('order')) return; m.done = true; this.quests.begins('ordre');
    if (how === 'open') { this.breaks(); return; } let got = false; yield* this.hands([thing(ORDER)], m, () => { got = true; }); if (got) this.quests.sets('order', 'closed'); else { m.done = false; }
  }
  breaks() { this.quests.sets('order', 'open'); this.ctx.bus.emit('deed', { of: 'camp_seal' }); }

  // ---- before his men ------------------------------------------------------------------------------------------------------
  *meets(m) {
    if (this.state !== 'still') { m.done = true; return; } const closed = this.ctx.things.has(ORDER), how = yield* this.asks(m, closed ? 'captain' : 'captain_open', 'captain', closed ? ['give', 'leave'] : ['tell', 'leave']); if (!how || how === 'leave' || this.state !== 'still') return;
    if (how === 'give') { this.ctx.things.lose(ORDER); this.dismisses(); yield* this.sword(m); } else this.wakes();
  }
  *sword(m) { yield 1.6; yield* this.hands([thing(SWORD)], { ...m, high: 1 }, () => {}); }
  // He folds it, he puts it away, and he lies down. So do the others, one after the other.
  dismisses(told = false) {
    if (this.state !== 'still') return; this.state = 'rests'; this.mark.done = true; this.t = 0; const { director } = this.ctx; this.queue = [this.captain, ...this.men.filter((e) => e !== this.captain)].map((e, i) => ({ e, at: FALLS[0] + i * FALLS[1] })); void director;
    if (!told) { this.say({ s: 'rests' }); this.quests.sets('captain', 'rests'); this.ctx.bus.emit('deed', { of: 'camp_order' }); }
  }
  wakes(told = false) {
    if (this.state !== 'still') return; this.state = 'up'; if (this.mark) this.mark.done = true; if (!told) { this.say({ s: 'up' }); this.quests.sets('captain', 'up'); } this.ctx.director.cleared = false; this.t = 0;
    this.queue = this.men.filter((e) => e.alive).map((e, i) => ({ e, at: 0.2 + i * 0.35, up: true }));
  }

  update(dt) {
    if (this.state === 'none' || !(dt > 0)) return; const { captain } = this;
    if (this.state === 'still') {
      this.mark.done = !this.brings; if (!this.said && this.near(captain, HEARS)) { this.said = true; this.run.lines.say(QUEST.captain.sees, 3, 'low', 4); }
      if (this.men.some((e) => !e.alive || e.aware || e.hp < e.maxHp)) this.wakes(); return;
    }
    if (!this.queue.length) return; this.t += dt; while (this.queue.length && this.t > this.queue[0].at) { const { e, up } = this.queue.shift(); if (!e.alive) continue; if (!up) rests(e); else if (this.leads) e.getUp(); }
  }
  told({ s }) { if (s === 'rests') this.dismisses(true); else if (s === 'up') this.wakes(true); }
  welcomes(seat) { if (this.state === 'rests' || this.state === 'up') this.say({ s: this.state }, seat); }
}
