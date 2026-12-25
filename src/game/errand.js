import { QUEST } from '../data/texts.js';
import { yawOf } from '../core/mathx.js';
import { kneels, reads, rises } from './reach.js';

// Something to be done that has its own places (src/data/quests.js, src/data/seldom.js). One object for each of them, all of them held by quests.js: nothing else in the game has to know that they are there.
//   name            what it is called when it speaks to the other phones          enter(build), update(dt), step(dt), reset(), dispose()          told(m), welcomes(seat)
//   *touched(m)     somebody stands before the mark that it has put (put(...)), and the world waits
export class Errand {
  constructor(quests, name) { this.quests = quests; this.run = quests.run; this.ctx = this.run.ctx; this.name = name; }
  reset() {} enter() {} update() {} step() {} told() {} welcomes() {} dispose() {} *touched() {}
  get facts() { return this.quests.facts; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('quest', { p: this.name, ...m }, seat); }
  // Where a hand goes. reach: from how far; high: how high it is; who: which of them, for touched().
  put(who, at, o = {}) { const m = this.run.marks.add('quest', at); Object.assign(m, { by: this, who, uid: `${this.name} ${who}`, high: 0.4, ...o }); return m; }
  near(p, d) { const { hero } = this.ctx; return hero.alive && Math.hypot(hero.x - p.x, hero.z - p.z) < d; }

  // texts, ends: what an answer is called here, and what is said after it, when that changes from one time to the next. price: what an answer costs.
  // A painting, what is said, and what can be answered. page: the parts of it that are not the same every time (line, ways, ends). of: QUEST in texts.*.json { line, ways: { how: text }, ends: { how: what is said then } }. Gives back the answer, or null: he could not stay.
  *asks(m, of, art, hows, { low = false, line, next, page: own, texts = {}, ends = {}, price = {} } = {}) {
    const { run, ctx } = this, { hero, ui } = ctx, T = QUEST[of], { marks } = run; if (!marks.reaches(m.uid)) { m.away = false; return null; } let how = null; const page = (Q, l) => ({ line: Q.line, ways: l.map((k) => ({ how: k, text: texts[k] ?? Q.ways[k], ...(price[k] && { cost: price[k], short: ctx.things.coins < price[k] }) })), ends: { ...Q.ends, ...ends } });
    run.hold(); hero.gaze = yawOf(m.x - hero.x, m.z - hero.z); run.look((m.x + hero.x) / 2, Math.min(m.z, hero.z) - 0.5, 0.9, 1.5); if (low) kneels(hero); yield low ? 0.7 : 0.3; const still = () => hero.alive && hero.phase === 'free' && !m.done;
    if (still()) how = yield* reads(run, ui.meet({ art, ...page(T, hows), ...own, ...(line && { line }), ...(next && { next: Object.fromEntries(Object.entries(next).map(([k, l]) => [k, page(QUEST[`${of}_${k}`], l)])) }) }), still);
    if (low) rises(hero); hero.gaze = null; run.look(null); yield 0.15; run.release(); m.away = false; m.asked = true; marks.lets(m.uid); return how;
  }
  // He is given something, and it is his: at his feet if he does not want it now.
  *hands(items, at, kept) { yield* this.run.marks.offers(items, { x: at.x, z: at.z, high: at.high ?? 0.8 }, { kept }); }
}
// They lie down again, all at once, and nothing has struck them.
export function rests(e) {
  if (!e.alive) return; const a = e.yaw + 0.4; e.director.release(e); if (e.blow || e.act) e.cancel(); e.alive = false; e.buried = true; e.hp = 0; e.phase = 'down'; e.eyes = e.eyesTo = 0; e.asleep = e.lying = false; e.body.die({ x: Math.sin(a), y: 0.05, z: Math.cos(a) }, 0.25, { x: e.x, y: 0.9, z: e.z });
}
