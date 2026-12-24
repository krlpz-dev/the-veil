import { standing } from '../gfx/small.js';
import { Candle, Lit } from './someone.js';
import { thing } from './things.js';

// A scholar who has got out of the fire with one line, the only one he has copied, and he has liked that. He hides his hands. Whoever wants to see them sees what it has done to them, and has his line: it is a black page like the others (marks.js).
// Whoever only stays with him sees him die, and has his spectacles. Struck, he dies as well, and they are on the ground.
const LOOK = { hair: 'hair_mane', beard: 'beard_long', top: 'gown', legs: 'rags', cape: 'mantle', singed: true, dyes: { hair: [0.6, 0.55, 0.52], skin: [0.96, 0.92, 0.88], arms: [0.05, 0.053, 0.064], top: [0.86, 0.78, 0.66], cape: [0.5, 0.45, 0.4] } };
const LEAVES = [['leaf', -0.86, 0.02, 0.5], ['leaf_b', -0.62, 0.52, 2.3], ['leaf', 0.46, 0.92, -0.7], ['leaf_b', 1.02, 0.36, 1.2]];                     // what he has saved, and cannot read any more: x, z, which way
const LAMP = [0.62, 0.3], FLAME = 0.6, KEY = 'met lunettes', COUGHS = [5.0, 5.34], HEARD = 9;      // where his candle stands, on his left and in front of him, as the light of the place (data/meets.js); how large its flame is; what he leaves, for all of them; seconds of his round; metres

export class Copyist extends Lit {
  constructor(me) { super(me, LOOK, null, 'inks_out'); this.high = 0.62; this.kneels = true; }
  get makes() { return 'inks'; }
  has(b) {
    const { ctx, at } = this.me; this.candle = new Candle(ctx, { x: b.x + LAMP[0], y: 0, z: b.z + LAMP[1] }, 1.5, FLAME); if (!this.out) this.candle.lights(at.light);
    const by = ctx.hero.body?.weapons?.small; this.leaves = !by?.shape || !ctx.stage.scene ? [] : LEAVES.map(([id, u, v, yaw]) => { const m = standing(by, id, { x: b.x + u, y: 0.004, z: b.z + v, k: 1.25, yaw }); ctx.stage.scene.add(m); return m; });
  }
  goesOut() { this.candle?.goesOut(); return super.goesOut(); }
  lives() {
    this.watches(); if (this.first !== 'inks_out') return; const { body: b, me: { ctx: { audio, hero } } } = this, s = b.anim.still, d = Math.hypot(hero.x - b.x, hero.z - b.z), { was = 0 } = this; if (!s) return; const u = (this.was = s.t % s.clip.dur); if (d > HEARD) return;
    for (const v of COUGHS) if (was < v && u >= v) audio.stuff?.('cough', { dur: 0.4, gain: 0.3 * (1 - d / HEARD), rate: 0.82 + 0.1 * Math.random(), x: b.x - hero.x });
  }
  turns(how) { this.here = false; if (how === 'yes') this.holds('inks_kept'); else { this.dead = true; this.body?.look(null); this.holds('inks_dead'); this.goesOut(); } }
  *ends(how) {
    const { run, at, ctx } = this.me, { marks } = run; yield 0.6; if (how !== 'yes') { yield* marks.offers([thing('lunettes')], { x: at.x, z: at.z, high: 0.6 }); return; }
    const m = marks.written(Object.assign(marks.add('page', { x: at.at.x, z: at.at.z - 0.45 }), { key: null }), Math.floor(run.rng.next() * 1e9)); m.low = m.asked = true; m.away = false; yield* marks.page(m); ctx.hero.gaze = null;
  }
  // The stone keeps him sitting.
  dies(c) { const { run, at } = this.me; this.bleeds(c); this.holds('inks_dead', 0.4); if (this.goesOut()) this.me.ctx.audio.play('light_out', { gain: 0.3 }); if (!run.marks.out.has(KEY)) run.marks.lay(KEY, at.x - 0.44, at.z + 0.46, [thing('lunettes')]); }
  dispose() { this.candle?.dispose(); this.candle = null; for (const m of this.leaves || []) m.removeFromParent(); this.leaves = null; super.dispose(); }
}
