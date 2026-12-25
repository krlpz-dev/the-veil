import { ENCOUNTERS } from '../data/texts.js';
import { Errand } from './errand.js';
import { Someone } from './someone.js';
import { thing } from './things.js';

// Two people who have the same ring. She sits on a bench with her veil folded on her knees; he hunts in the park (src/data/quests.js: voile).
//   veil   'has' somebody carries it to him       'back' he has it: there is no hunt any more, as far as the park goes       'kept' somebody has only wanted the veil. They want it back, and they come without being called (park.js)
// As long as it is on somebody the Void has less of a hold on him (mind.js).
export const VEIL = 'voile_dame', BLADE = 'chasse';
const BLACK = { hair: 'hair_tied', beard: null, top: 'skirts', legs: 'rags', cape: null, dyes: { hair: [0.34, 0.31, 0.3], skin: [1.2, 1.18, 1.16], top: [0.12, 0.12, 0.14], shirt: [0.16, 0.16, 0.18], feet: [0.2, 0.2, 0.22] } };

// Beside her, nobody is looked for.
export class Lady extends Someone {
  constructor(me) { super(me, BLACK, null, me.run.quests.facts.get('veil') ? 'smooths_kept' : 'smooths_out'); this.high = 1.1; this.kneels = false; this.sat = false; }
  get makes() { return 'smooths'; }
  get facts() { return this.me.run.quests.facts; }
  lives() { this.watches(); }
  page() {
    const T = ENCOUNTERS.dame_banc, veil = this.facts.get('veil'); return { ways: [...(veil ? [] : ['take']), ...(this.sat ? [] : ['sit']), 'no'], line: !veil ? T.line : this.me.ctx.things.has(VEIL) ? T.has : T.after, ends: { sit: T.sat, take: T.told, no: T.left } };
  }
  plays(way) {
    const { run, ctx } = this.me; if (way === 'sit') { this.sat = true; run.hunt.passes?.(); ctx.hero.inhale?.(1); this.me.run.quests.by.park.stops(); }
    if (way === 'take') { run.quests.begins('voile'); this.me.owes = true; } return way;
  }
  // It leaves her knees when somebody has really taken it.
  *gives() { const { at, run } = this.me; let got = false; yield* run.quests.by.ring.hands([thing(VEIL)], { x: at.x, z: at.z + 0.3, high: 0.8 }, () => { got = true; }); if (got) { run.quests.sets('veil', 'has'); this.holds('smooths_kept'); } }
  stays() { return true; }
  turns() {}
}

// He is in front of his dogs. He begins like the others of his kind, unless somebody comes near him who has her veil.
//   still   he has not been spoken to       up   he fights       gone   he has what he was looking for
export class Ring extends Errand {
  constructor(quests) { super(quests, 'ring'); this.leaves(); }
  leaves() { this.him = null; this.dogs = []; this.state = 'none'; this.mark = null; }
  reset() { this.leaves(); }
  enter({ marks = {} }) {
    this.leaves(); if (!marks.husband) return; const { enemies } = this.ctx; this.him = enemies.find((e) => e.spawn.husband) || null; this.dogs = enemies.filter((e) => e.group === 'his'); if (!this.him) return; this.state = 'still';
    this.mark = this.put('ring', { x: this.him.x + Math.sin(this.him.yaw) * 0.95, z: this.him.z + Math.cos(this.him.yaw) * 0.95 }, { high: 1.2, reach: 1.6 }); this.mark.done = !this.has;
  }
  get has() { return this.ctx.things.has(VEIL); }
  // One of them has it, whoever comes nearer first.
  get known() { return this.facts.get('veil') === 'has'; }
  update() {
    if (this.state !== 'still') return; const { him } = this; this.mark.done = !this.has; him.brain.patient = this.known;
    if (!him.alive || him.hp < him.maxHp || this.dogs.some((d) => !d.alive || d.hp < d.maxHp) || (him.brain.begun && him.aware)) this.wakes();
  }
  wakes(told = false) { if (this.state !== 'still') return; this.state = 'up'; this.mark.done = true; const { him } = this; him.brain.patient = false; if (!told) this.say({ s: 'up' }); if (him.alive && !him.strings) { if (!him.aware) him.notice(); him.brain.begins(); } for (const d of this.dogs) if (d.alive) { d.stirs(); if (!d.strings) d.notice(); } }
  *touched(m) {
    if (this.state !== 'still' || !this.has) return; const how = yield* this.asks(m, 'ring', 'ringed', ['show', 'keep', 'leave']); if (!how || how === 'leave' || this.state !== 'still') return;
    if (how === 'keep') { this.quests.sets('veil', 'kept'); this.ctx.bus.emit('deed', { of: 'park_kept' }); this.wakes(); return; }
    this.ctx.things.lose(VEIL); this.quests.sets('veil', 'back'); this.goes(); this.ctx.bus.emit('deed', { of: 'park_veil' }); yield 1.4; yield* this.hands([thing(BLADE)], { x: m.x, z: m.z, high: 0.4 });
  }
  // He goes, and the dogs with him. Nobody else hunts here any more.
  goes(told = false) { if (this.state !== 'still') return; this.state = 'gone'; this.mark.done = true; this.quests.by.park.stops(); if (!told) this.say({ s: 'gone' }); for (const e of [this.him, ...this.dogs]) if (e.alive) { e.stirs(); e.quits(true); } }
  told({ s }) { if (s === 'up') this.wakes(true); else if (s === 'gone') this.goes(true); }
  welcomes(seat) { if (this.state === 'up' || this.state === 'gone') this.say({ s: this.state }, seat); }
}
