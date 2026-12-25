import { QUEST } from '../data/texts.js';
import { OFFICE } from '../data/spells.js';
import { Errand, rests } from './errand.js';
import { offer } from './loot.js';

// The office (scene `office`). They are on their knees in the nave, and one who should not be there reads to them. As long as somebody reads they stay so.
// Whoever takes his book has to go on: he keeps a finger on the glass, walks backwards between them, and it wears his mind. When he stops they get up, one after the other. Whoever is out with it knows what is in it, and it is nowhere else.
//   still   the other one reads       read   he reads       up   they have heard that nobody does       out   he is out with the book
const GRACE = 1.1, FIRST = 3.4, WEARS = 0.026, SLOW = 0.62, UP = [0.35, 0.5], BEAT = 1.5;      // seconds without a word before they get up; and before the first one; of his mind every second; of his steps; seconds before the first of them is up, and from one to the next; from one noise to the next
export class Office extends Errand {
  constructor(quests) { super(quests, 'office'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (this.state === 'still' && e.target === this.him) this.wakes(); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { if (this.mine) { this.ctx.hero.inHand = null; this.ctx.hero.body?.bring?.(null); } this.state = 'none'; this.mine = false; this.at = this.him = null; this.men = []; this.queue = []; this.t = this.quiet = this.beat = 0; this.began = false; }
  reset() { this.leaves(); this.owed = false; }
  enter(build) {
    const out = this.mine && (this.state === 'read' || this.state === 'up'); this.leaves(); if (out) this.owed = true; if (this.owed) { this.owed = false; this.learns(); }
    const at = build.marks?.office; if (!at) return; const { enemies, ui } = this.ctx; this.at = at; this.state = 'still'; this.him = enemies.find((e) => e.type === 'erudit') || null; this.men = enemies.filter((e) => e.group === 'office'); ui.brings?.('office'); this.put('office', { x: at.x, z: at.z + 0.95 }, { high: 1.2, reach: 1 });
  }
  get mark() { return this.run.marks.list.find((m) => m.by === this); }
  *touched(m) { if (this.state !== 'still') { m.done = true; return; } const how = yield* this.asks(m, 'office', 'office', ['take', 'leave']); if (how !== 'take' || this.state !== 'still') return; this.takes(); this.say({ s: 'read' }); }
  // It comes out of his hands without a word, and he has nothing left to stand for.
  takes(told = false) {
    this.state = 'read'; this.quiet = 0; this.began = false; if (this.mark) this.mark.done = true; if (this.him?.alive) rests(this.him); if (told) return; const { hero, audio, ui, bus } = this.ctx; this.mine = true; hero.inHand = () => true; hero.body?.bring?.('book'); audio.play?.('page_touch', { gain: 0.8 }); ui.buzz?.(20); this.run.lines.say(QUEST.office.hold, 4, 'low', 5); bus.emit('deed', { of: 'abbaye_office' });
  }
  // A finger of his right hand is on the glass, or a key is held down.
  get reads() { if (this.held !== undefined) return this.held; const { input } = this.ctx, { touches = [], stick, pad, keys } = input || {}; return touches.some((p) => p.id !== null && p !== stick) || !!pad?.act || !!keys?.has?.('act'); }
  wakes(told = false) {
    if (this.state === 'up' || this.state === 'out' || this.state === 'none') return; this.state = 'up'; this.t = 0; if (this.mark) this.mark.done = true; if (!told) this.say({ s: 'up' }); if (this.mine) { this.ctx.hero.inHand = null; this.ctx.hero.body?.bring?.(null); } this.ctx.director.cleared = false; this.run.lines.say(QUEST.office.up, 2.8, 'low', 5);
    const { hero } = this.ctx; this.queue = this.men.filter((e) => e.alive).sort((a, b) => Math.hypot(a.x - hero.x, a.z - hero.z) - Math.hypot(b.x - hero.x, b.z - hero.z)).map((e, i) => ({ e, at: UP[0] + i * UP[1] }));
  }
  update(dt) {
    if (this.state === 'none' || !(dt > 0)) return; const { hero, audio, mind } = this.ctx, { at } = this; this.t += dt;
    if (this.state === 'still') {
      if (!this.said && this.near(at, 8.5)) { this.said = true; this.run.lines.say(QUEST.office.sees, 3.4, 'low', 4); } if ((this.beat -= dt) <= 0 && Math.hypot(hero.x - at.x, hero.z - at.z) < 12) { this.beat = BEAT; audio.stuff?.('murmur', { dur: 1.5, gain: 0.3, rate: 0.6, x: at.x - hero.x, z: at.z - hero.z }); }
      if (this.men.some((e) => !e.alive || e.aware || e.hp < e.maxHp) || (this.him?.alive && (this.him.aware || this.him.hp < this.him.maxHp))) { if (this.him?.alive && this.leads) { this.him.stirs(); this.him.notice(); } this.wakes(); } return;
    }
    if (this.state === 'read' && this.mine) {
      if (!hero.alive || (hero.phase !== 'free' && hero.phase !== 'dodge') || this.men.some((e) => !e.alive || e.aware)) { this.wakes(); return; } hero.mire = Math.min(hero.mire, SLOW);
      if (this.reads) { this.quiet = 0; this.began = true; mind.takes(WEARS * dt); if ((this.beat -= dt) <= 0) { this.beat = BEAT; audio.stuff?.('murmur', { dur: 1.5, gain: 0.45, rate: 0.85 }); } } else if ((this.quiet += dt) > (this.began ? GRACE : FIRST)) { this.wakes(); return; }
    }
    if (this.state === 'up') while (this.queue.length && this.t > this.queue[0].at) { const { e } = this.queue.shift(); if (e.alive && !e.aware && this.leads) { e.stirs(); e.notice(); } }
  }
  // What was in it. If he has no room for one more, it is worth something all the same.
  learns() { this.run.co.run(this.opens()); }
  *opens() {
    yield 1.4; const { magic, bus, hero } = this.ctx; bus.emit('deed', { of: 'abbaye_book' }); if (magic.knows(OFFICE)) { yield* this.run.marks.offers(offer(this.run, 1, { weapon: 0.4, least: 3 }), { x: hero.x, z: hero.z - 0.4, high: 0.8 }); return; }
    const full = magic.known.length >= 3, last = full && magic.known.find((t) => t !== magic.first); magic.learn(OFFICE, full ? this.ctx.things.where(last) : null); this.run.lines.say(QUEST.office.learnt, 4, 'low', 5);
  }
  told({ s }) { if (s === 'read') this.takes(true); else if (s === 'up') this.wakes(true); }
}
