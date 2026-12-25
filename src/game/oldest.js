import { QUEST, WEAPONS as NAMES } from '../data/texts.js';
import { hash, makeRng } from '../core/rng.js';
import { yawOf } from '../core/mathx.js';
import { nearestFloor } from '../world/collide.js';
import { Errand } from './errand.js';
import { thing } from './things.js';

// The oldest of the hounds has the key of the lodge on his collar, and he only obeys his name (src/data/quests.js: chien). The names are cut over the doors of the kennel; the dogs come back while one is there.
//   hound   'named' he has heard his name, and he does not hunt this one any more        'cross' it was not his name
//   lodge   true: somebody has opened it. There are two weapons on the wall, and one of them is enough
export const KEY = 'cle_pavillon';
const ARMS = ['longue', 'estoc', 'flamberge', 'espadon'], PACK = 4, SHOWN = 3;   // what hangs in the lodge: two of these; how many dogs there are; how many names one is given to choose from
const AWAY = 3.2, LEAVES = 6.5, COMES = 2.6, STOPS = 2.9, PATIENT = 16, LATER = 1.3, FAR = 6.5; // metres: he has turned his back on the names, or he is on his way out; seconds until they are there; metres from which one can speak to him; seconds he waits; seconds until the others do as he does; metres from him, where they come in

export class Oldest extends Errand {
  constructor(quests) { super(quests, 'oldest'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (e.target && e.target === this.him && this.state === 'cross') this.run.marks.spoils(e.target, { on: [KEY] }); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.state = 'none'; this.him = null; this.at = null; this.read = false; this.t = 0; this.mark = null; this.lodge = null; }
  reset() { this.leaves(); }
  // The same names for all of them, as long as they live. of: which one is his, among those one is given to choose from.
  get names() { const r = makeRng(hash(this.run.seed ?? 1, 1747)), l = r.shuffle([...QUEST.hound.names]); return { all: l, his: l[0], some: r.shuffle(l.slice(0, SHOWN)) }; }
  get dogs() { return this.ctx.enemies.filter((e) => e.group === 'kennel'); }

  enter({ marks = {} }) {
    this.leaves(); if (marks.kennel && !this.facts.get('hound')) { this.at = marks.kennel; this.state = 'empty'; this.put('kennel', { x: marks.kennel.x, z: marks.kennel.z + 0.5 }, { high: 1.1, reach: 1.3 }); this.ctx.kit.bodies?.([{ type: 'chien' }]); }
    if (marks.lodge && !this.facts.get('lodge')) { this.lodge = this.put('lodge', { x: marks.lodge.x, z: marks.lodge.z + 0.5 }, { high: 1.1, reach: 1.3 }); }
  }
  *touched(m) { if (m.who === 'kennel') yield* this.reads(m); else if (m.who === 'lodge') yield* this.opens(m); else yield* this.calls(m); }
  *reads(m) { const { all, his } = this.names; yield* this.asks(m, 'kennel', 'hound', ['leave'], { line: QUEST.kennel.line.replace('{names}', all.join(', ')).replace('{name}', his) }); this.read = true; this.quests.begins('chien'); }

  // ---- they come back ------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0) || this.state === 'none') return; const { hero, build } = this.ctx; this.t += dt;
    if (this.state === 'empty') { if (!hero.alive || this.run.co.busy || !((this.read && Math.hypot(hero.x - this.at.x, hero.z - this.at.z) > AWAY) || build.exits.some((e) => !e.trail && Math.hypot(hero.x - e.x, hero.z - e.z) < LEAVES))) return; this.state = 'coming'; this.t = 0; this.say({ s: 'coming' }); this.ctx.audio?.stuff?.('snarl', { dur: 1.1, gain: 0.25, rate: 0.8, z: -8 }); return; }
    if (this.state === 'coming') { if (this.leads && this.t > COMES) this.sends(); this.finds(); return; }
    const { him } = this; if (this.state !== 'there' || !him) return; if (!him.alive || this.dogs.some((d) => d.hp < d.maxHp - 1e-3)) { this.turns(); return; }
    Object.assign(this.mark, { x: him.x, z: him.z }); this.mark.done = Math.hypot(him.x - hero.x, him.z - hero.z) > STOPS + 0.4; if (this.mark.done && this.t < 40) { this.met = this.t; return; } if (this.t - (this.met || 0) > PATIENT && !this.run.co.busy && this.leads) this.turns();
  }
  sends() {
    const { hero, build, director, flow, world } = this.ctx, list = [build.entry, ...build.exits, ...build.lanes.flat().map(([x, z]) => ({ x, z }))].map((p) => ({ x: p.x, z: p.z, d: Math.hypot(p.x - hero.x, p.z - hero.z) })).filter((p) => p.d > FAR && flow.dist(p.x, p.z) < 1e3).sort((a, b) => Math.abs(a.d - 9) + (director.visible(a, 0.2) ? 9 : 0) - Math.abs(b.d - 9) - (director.visible(b, 0.2) ? 9 : 0)), p = list[0] || build.entry;
    for (let i = 0; i < PACK; i++) { const q = nearestFloor(p.x + Math.sin(i * 1.7) * (i ? 1 : 0), p.z + Math.cos(i * 1.7) * (i ? 1 : 0), world, 0.35, {}); const e = director.add({ type: 'chien', x: q.x, z: q.z, yaw: yawOf(hero.x - q.x, hero.z - q.z), trigger: 'sight', pose: 'stand', group: 'kennel', sent: true, ...(!i && { oldest: true }) }); e.emerge?.(); }
  }
  // They are here, on this phone.
  finds() { const { dogs } = this, him = dogs.find((e) => e.spawn.oldest); if (!him || dogs.length < PACK) return; this.him = him; this.state = 'there'; this.t = 0; this.met = 0; for (const d of dogs) { d.brain.calm = 'comes'; d.brain.near = d === him ? 1.7 : 3.4 + d.rng.next(); } this.mark = this.put('hound', { x: him.x, z: him.z }, { high: 0.6, reach: STOPS - 0.9 }); }
  *calls(m) {
    const T = QUEST.hound, { his, some } = this.names, how = yield* this.asks(m, 'hound', 'hound', [], { page: { ways: [...some.map((n) => ({ how: n, text: T.ways.call.replace('{name}', n) })), { how: 'leave', text: T.ways.leave }], ends: Object.fromEntries(some.map((n) => [n, n === his ? T.ends.right : T.ends.wrong])) } });
    if (this.state !== 'there' || !how || how === 'leave') { this.met = this.t; return; } if (how !== his) { this.turns(); return; }
    this.sits(); this.ctx.bus.emit('deed', { of: 'park_name' }); yield 0.8; yield* this.hands([thing(KEY)], { x: m.x, z: m.z, high: 0.6 });
  }
  sits(told = false) { if (this.state === 'named') return; this.state = 'named'; if (this.mark) this.mark.done = true; for (const d of this.dogs) d.brain.calm = 'sits'; if (!told) { this.say({ s: 'named' }); this.quests.sets('hound', 'named'); } }
  // He first, and then all of them.
  turns(told = false) {
    if (this.state === 'cross' || this.state === 'named') return; this.state = 'cross'; if (this.mark) this.mark.done = true; if (!told) { this.say({ s: 'cross' }); this.quests.sets('hound', 'cross'); }
    for (const d of this.dogs) { if (!d.alive) continue; d.brain.calm = null; d.brain.holdsBack = d === this.him ? 0 : LATER; if (!d.strings) d.notice(); } this.ctx.director.cleared = false;
  }

  // ---- the lodge -----------------------------------------------------------------------------------------------------------
  *opens(m) {
    const { things } = this.ctx, key = things.has(KEY), how = yield* this.asks(m, 'lodge', 'things', key ? ['open', 'leave'] : ['leave']); if (how !== 'open' || !things.has(KEY) || this.facts.get('lodge')) return;
    things.lose(KEY); m.done = true; this.quests.sets('lodge', true); this.ctx.audio?.stuff?.('hinge', { dur: 0.8, gain: 0.35, rate: 0.9 }); yield 0.5; const r = makeRng(hash(this.run.seed ?? 1, 1753)), two = r.shuffle(ARMS.filter((id) => !things.has(id))).slice(0, 2); if (!two.length) return;
    m.done = false; const T = QUEST.lodge, id = two.length < 2 ? two[0] : yield* this.asks(m, 'lodge', 'things', [], { page: { line: T.ends.open, ways: [...two.map((w) => ({ how: w, text: NAMES[w].name })), { how: 'leave', text: T.ways.leave }], ends: {} } }); m.done = true; if (id && id !== 'leave') yield* this.hands([thing(id)], { x: m.x, z: m.z, high: 1 });
  }
  told({ s }) { if (s === 'coming' && this.state === 'empty') { this.state = 'coming'; this.t = 0; } else if (s === 'named') this.sits(true); else if (s === 'cross') this.turns(true); }
}
