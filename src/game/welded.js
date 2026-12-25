import { BONES } from '../data/spells.js';
import { QUEST } from '../data/texts.js';
import { Errand } from './errand.js';

// The man in the iron (scene `fer`). They have welded it on him, and it has never been cold since: he goes round the hall, from one fire to the next. As long as it is red a blade does nothing to it.
// Under the wheel the water goes on falling. Whoever draws him there hears the plates crack, and for a while each blow takes one of them off. Near a hearth they are red again. When there are none left he is only a man, a very large one.
export const PLATES = 4;
const WET = 1.35, SOAKS = 0.7, COLD = 9, FIRE = 1.7, RED = [1.5, 0.52, 0.26], GREY = [0.34, 0.36, 0.4], BARE = [0.6, 0.5, 0.46];                     // metres round the water; seconds under it; seconds the iron stays brittle; metres to a hearth
export class Welded extends Errand {
  constructor(quests) { super(quests, 'welded'); this.leaves(); this.off = this.ctx.bus.on('kill', (e) => { if (this.him && e.target === this.him) this.falls(); }); }
  dispose() { this.off(); this.leaves(); }
  leaves() { this.him = this.at = null; this.plates = PLATES; this.soaked = this.cold = this.drop = this.said = this.t = 0; }
  reset() { this.leaves(); }
  enter(build) {
    this.leaves(); this.at = build.marks?.welded || null; if (!this.at) return; const e = (this.him = this.ctx.enemies.find((q) => q.type === 'soude') || null); if (!e) return; e.lasts = e.maxHp * 0.98; e.iron = (by, c) => this.turns(c); this.tints(RED);
  }
  tints(c) { this.him?.body?.u?.uTint?.value.set(...c); }
  // True: it has done nothing to him.
  turns(c) {
    const e = this.him; if (!this.plates || !e?.alive) return false; const { stage, audio, feel, hero } = this.ctx, k = { x: e.x - hero.x, z: e.z - hero.z }, p = { x: c.x ?? e.x, y: c.y ?? 1.2, z: c.z ?? e.z }; if (c.strike) c.strike.stopped = true;
    if (this.cold <= 0) { stage.fx?.sparks?.(p, { x: -k.x, y: 1, z: -k.z }, 12); audio.play?.('clang', { gain: 0.9, rate: 0.75, ...k }); feel?.stop?.(0.06); if (!e.aware) e.notice?.(); if (++this.said === 2) this.run.lines.say(QUEST.welded.hot, 3, 'low', 5); return true; }
    this.breaks(); this.say({ s: 'plate', n: this.plates }); stage.fx?.chips?.(p, { x: -k.x, y: 1.4, z: -k.z }, 14); feel?.stop?.(0.09); return this.plates > 0;
  }
  breaks() { const e = this.him, { audio, hero, stage } = this.ctx, k = { x: e.x - hero.x, z: e.z - hero.z }; this.plates--; audio.stuff?.('crack', { dur: 0.4, gain: 1, rate: 0.8, ...k }); audio.stuff?.('plate', { dur: 0.6, gain: 0.9, rate: 0.6, delay: 0.15, ...k }); stage.cam?.shake?.(0.07, 0.25); e.stun?.(0.7, 'stagger'); this.ctx.scorch(e, e.maxHp * 0.06, 'plate'); if (!this.plates) { e.lasts = 0; e.iron = null; this.tints(BARE); this.run.lines.say(QUEST.welded.bare, 2.8, 'low', 5); } else e.lasts = e.maxHp * (0.62 + 0.09 * this.plates); }
  update(dt) {
    const { at, him: e } = this; if (!at || !(dt > 0)) return; const { stage, audio, hero } = this.ctx, w = at.water, far = { x: w.x - hero.x, z: w.z - hero.z };
    if ((this.drop -= dt) <= 0) { this.drop = 0.16; for (let i = 0; i < 2; i++) stage.fx?.water?.({ x: w.x + (Math.random() - 0.5) * 1.3, y: 1.9 + Math.random() * 0.6, z: w.z - 0.2 + (Math.random() - 0.5) * 0.7 }, 1, 0.1); } if ((this.t -= dt) <= 0) { this.t = 1.6; audio.stuff?.('water', { dur: 1.8, gain: 0.3, rate: 0.9, ...far }); }
    if (!e?.alive || !this.plates) return; const under = Math.hypot(e.x - w.x, e.z - w.z) < WET + 0.2, fire = at.hot.some((p) => Math.hypot(e.x - p.x, e.z - p.z) < FIRE);
    if (under) { this.soaked += dt; if (Math.random() < dt * 9) stage.fx?.dust?.({ x: e.x, y: 1.6, z: e.z }, 0.5, 3); if (this.soaked > SOAKS) { if (this.cold <= 0) { audio.stuff?.('sigh', { dur: 1.8, gain: 1, rate: 1.5, ...far }); audio.stuff?.('crack', { dur: 0.3, gain: 0.7, rate: 1.4, delay: 0.5, ...far }); this.tints(GREY); this.run.lines.say(QUEST.welded.cold, 2.6, 'low', 5); } this.cold = COLD; } } else this.soaked = 0;
    if (this.cold > 0 && !under) { this.cold -= dt; if (fire) this.cold = Math.min(this.cold, 0.2); if (this.cold <= 0) { this.cold = 0; this.tints(RED); audio.play?.('fire_ignite', { gain: 0.6, rate: 0.6, x: e.x - hero.x, z: e.z - hero.z }); } } if (this.cold <= 0 && Math.random() < dt * 4) stage.fx?.embers?.({ x: e.x, y: 1.2, z: e.z, size: 1.2 }, 1);
  }
  falls() { const e = this.him; this.him = null; const { things } = this.ctx, bones = Object.keys(BONES).filter((id) => !things.has(id)); this.run.marks.spoils(e, { on: [...(things.has('soudee') ? [] : ['soudee']), ...(bones.length ? [this.run.rng.pick(bones)] : [])] }); this.ctx.bus.emit('deed', { of: 'forges_welded' }); }
  told({ s, n }) { if (s === 'plate' && this.him) while (this.plates > n) this.breaks(); }
}
