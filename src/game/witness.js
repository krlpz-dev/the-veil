import { ironOf } from '../data/wear.js';
import { Someone } from './someone.js';

// A guard on the ground, his back against a wheel. He talks to nobody, and what he tells is the night they came: also where those who still shoot stand (src/game/volley.js). His pay is under the wheel; he has nothing left to buy with it but what one brings him.
const IRON = { hair: 'hair_short', beard: 'beard', top: 'demi', legs: 'acier', cape: null, dyes: { hair: [2.6, 3.4, 4.8], skin: [0.98, 0.93, 0.88], top: [0.62, 0.6, 0.62] } };
const PAY = [19, 10], KNOWS = 'archers', DRINKS = 2.2;                          // coins: at least, and up to how many more; seconds

export class Witness extends Someone {
  constructor(me) { super(me, IRON, null, 'murmurs_out'); this.high = 0.66; this.kneels = true; }
  get makes() { return 'murmurs'; }
  has(b) { b.straps?.(ironOf(IRON)); }
  lives(dt) { if (this.t > 0 && (this.t -= dt) <= 0) this.holds('murmurs_out', 1.2); }
  // He has counted them: from now on they are drawn on the ground, for all of them.
  hears(id) { if (id !== KNOWS) return false; this.me.run.volley.learns(); return true; }
  gets() { this.holds('murmurs_kept'); this.t = DRINKS; }
  *gives() { const { run, at } = this.me; yield 0.6; this.me.ctx.audio.stuff?.('earth', { dur: 0.5, gain: 0.3, rate: 0.9 }); yield* run.marks.gives({ coins: PAY[0] + Math.floor(run.rng.next() * PAY[1]) }, { x: at.x + 0.35, z: at.z + 0.2 }); }
  // The wheel keeps him sitting.
  dies(c) { this.bleeds(c); this.holds('murmurs_dead', 0.4); }
}
