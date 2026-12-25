import { QUEST } from '../data/texts.js';
import { yawOf } from '../core/mathx.js';
import { Errand } from './errand.js';
import { offer } from './loot.js';

// Five of them wait at a gate (scene `chasse`, src/world/scenes.domaine.js). One of them turns an hourglass over and shows him the other end of the park: that is the game.
// Whoever plays it has some places to go through before the other gate, and they look for him there, each by himself (src/world/hunters.js: seeks). Whoever does not play goes on, and nobody touches him.
//   chase     'run' it has begun         'over' he has got there, or he has left the park        chase.from    the place where it began         nobles    how many of them have fallen
const MOST = 3, SAND = 24, FIVE = 5, LAG = 0.8;                                  // how many places there are at most between the two gates, the second one counted; seconds the sand takes; seconds from one of them to the next

export class Chase extends Errand {
  constructor(quests) { super(quests, 'chase'); this.leaves(); this.off = this.ctx.bus.on('kill', ({ target: e }) => { if (e?.spawn?.noble) this.falls(e); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.men = []; this.glass?.remove?.(); this.glass = null; this.state = 'none'; this.t = 0; this.mark = this.goal = null; this.next = 0; }
  reset() { this.leaves(); }
  get on() { return this.facts.get('chase') === 'run'; }
  get down() { return this.facts.get('nobles') || 0; }

  // Which place is the other gate, and how many of them are in this one. The furthest that is free, three places on; those in between belong to them.
  route(from) {
    const { run } = this, l = run.plan?.steps || [], out = []; for (let i = from; i < l.length && i < from + MOST; i++) { const n = l[i][0]; if (n.biome !== 'domaine') break; out.push({ i, free: l[i].every((q) => !(q.quest || q.meet || q.knight || q.rare || q.precedent || q.trader || q.kind === 'boss')) }); }
    const gate = out.filter((q) => q.free).at(-1)?.i ?? -1; return { gate, between: out.filter((q) => q.free && q.i < gate).map((q) => q.i) };
  }
  wants(n) {
    if (!this.on || n.biome !== 'domaine' || n.rare || n.quest) return n; const { gate, between } = this.route(this.facts.get('chase.from')), i = n.place - 1, k = between.indexOf(i);
    if (i === gate) { const { trader, meet, sign, camp, ...q } = n; return { ...q, kind: 'solitude', scene: 'grille', quest: { id: 'chasse', part: 1 }, odd: 0, seekers: 1 }; } return k < 0 || !/solitude|meute|embuscade/.test(n.kind) ? n : { ...n, seekers: 2, kind: 'solitude', scene: null };
  }

  enter(build) {
    this.leaves(); const { marks = {}, biome } = build, { ctx } = this; if (this.on && biome !== 'domaine' && !this.run.node?.dungeon) this.quests.sets('chase', 'over');
    if (marks.hunt) { this.men = ctx.enemies.filter((e) => e.group === 'five'); this.state = 'still'; this.glass = ctx.stage.sprite?.('hourglass', marks.hunt.glass.x, marks.hunt.glass.z, { s: 1, y: 0.02 }) || null; this.mark = this.put('hunt', { x: marks.hunt.x, z: marks.hunt.z }, { high: 1.2, reach: 1.5 }); }
    if (marks.goal) { this.goal = this.put('goal', marks.goal, { high: 1, reach: 1.4 }); this.goal.done = !this.on; }
  }
  *touched(m) { if (m.who === 'goal') { yield* this.ends(m); return; } if (this.state !== 'still') { m.done = true; return; } const how = yield* this.asks(m, 'hunt', 'five', ['run', 'leave']); if (!how || this.state !== 'still') return; m.done = true; if (how === 'run') this.starts(); else this.passes(); }
  starts(told = false) { if (this.state !== 'still') return; this.state = 'run'; this.t = 0; if (this.mark) this.mark.done = true; for (const e of this.men) e.brain.back = e.yaw + Math.PI; this.ctx.audio?.play?.('light_in', { gain: 0.3, rate: 1.4 }); if (told) return; this.say({ s: 'run' }); this.quests.sets('chase.from', this.run.node.place); this.quests.sets('chase', 'run'); }
  // They have laughed, and it is over.
  passes(told = false) { this.state = 'none'; if (this.mark) this.mark.done = true; if (!told) this.say({ s: 'passes' }); }

  update(dt) {
    if (this.goal) this.goal.done = !this.on; if (!(dt > 0) || (this.state !== 'still' && this.state !== 'run' && this.state !== 'come')) return; for (const e of this.men) if (e.still && e.alive && e.hp < e.maxHp) this.goes(e);
    if (this.state === 'run' && (this.t += dt) > SAND) { this.state = 'come'; this.next = 0; this.run.lines.say(QUEST.hunt.sand, 3, 'low', 5); } if (this.state !== 'come' || !this.leads || (this.next -= dt) > 0) return;
    this.next = LAG; const { hero } = this.ctx, e = this.men.filter((q) => q.alive && q.still).sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z))[0]; if (e && this.men.filter((q) => q.alive && !q.still).length < 2) this.goes(e);
  }
  // This one, and nobody else: they have manners.
  goes(e) { e.stirs(); e.brain.back = undefined; if (!e.strings) { e.brain.begun = true; e.notice(); } }
  falls() { if (!this.leads) return; this.quests.sets('nobles', this.down + 1); if (this.down >= FIVE) this.ctx.bus.emit('deed', { of: 'park_five' }); }
  *ends(m) {
    if (!this.on) { m.done = true; return; } m.done = true; this.quests.sets('chase', 'over'); const { hero, bus } = this.ctx, { run } = this; hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); run.lines.say(QUEST.hunt.end, 3, 'low', 5); bus.emit('deed', { of: 'park_gate' }); yield 0.6; hero.gaze = null; yield* this.hands(offer(run, 1, { weapon: 0.35, least: 3, dark: 0 }), m);
  }
  told({ s }) { if (s === 'run') this.starts(true); else if (s === 'passes') this.passes(true); }
}
