import { Vector3 } from 'three';
import { hash, makeRng } from '../core/rng.js';
import { twin } from '../anim/flesh.js';
import { BEHIND } from '../anim/seat.js';
import { price, SOLD } from '../data/prices.js';
import { BURNT, ASKS } from '../data/dealer.js';
import { ironOf } from '../data/wear.js';
import { Trader } from './trader.js';
import { thing } from './things.js';

// Another one who sells, and nobody announces him. He was a knight of a great house, and he has been in a fire: his iron is black, some of it is gone, and there is a mask where his face was. He sits with his sword across his knees and a black cloth in front of him.
// There are only black bones on it, and they are dear. He says nothing and he buys nothing. One kneels in front of him once: when one has looked, or bought, or struck him, he comes apart like whatever the Void takes, and nothing is left there. Further on he sits there once more.
//   where he is met: src/world/plan.js. How often: src/data/seldom.js. What he asks: src/data/dealer.js. All the rest is like the other one (trader.js)
const LOOK = { hair: null, beard: null, top: 'harnois', legs: 'jambieres', cape: 'voile', dyes: { skin: [0.2, 0.19, 0.19], shirt: [0.12, 0.12, 0.12] } };
const GONE = ['shoulder_l', 'arm_r', 'knee_l'], SOOT = [0.3, 0.28, 0.27], MASK = [0.55, 0.55, 0.57], ASH = [4, 3.7, 3.45], EDGES = 1.8;      // what the fire has taken off him; the colour of his sword, of his mask, of the black iron that is left (it is painted almost black, and ash lies on it), and how much of the sky its edges catch
const FADES = 1.5, SNUFF = 0.55, SEEN = 1.9;                                     // seconds: until there is nothing left of him; when his candle goes out; how long one stays there to see it
const SHELF = 4, CREAKS = [7, 15];                                              // so many bones; seconds between two sounds of his iron

export function bones(seed) { const rng = makeRng(hash(seed, 929)); return rng.shuffle([...SOLD.bone]).slice(0, SHELF).map((id) => thing(id)); }

export class Dealer extends Trader {
  get who() { return BURNT; }
  get name() { return 'chevalier_brule'; }
  get art() { return 'burnt'; }
  get look() { return LOOK; }
  get noise() { return { of: 'plate', dur: 0.5, gain: 0.13, every: CREAKS }; }
  lays(node) { return bones(node.seed ?? 1); }
  brings(put, at, flip, him) { const s = Math.sin(at.yaw), c = Math.cos(at.yaw); return [put('boulders_b', { x: him.x - s * BEHIND, z: him.z - c * BEHIND - 0.04 }, { flip, s: 0.62 }), put('dealer_wares', at.cloth, { flip }), put('candles', at.candle, { s: 0.9 })]; }
  sits(b) {
    const iron = [...ironOf(LOOK).filter((id) => !GONE.includes(id)), 'gorget', 'mask'], on = () => { if (this.body !== b || !b.straps) return; b.straps(iron); b.plates?.(ASH, EDGES); const face = b.stuck?.find((o) => o.name === 'mask')?.mesh; if (face?.material?.uniforms) { face.material = twin(face.material); face.material.uniforms.uTint = { value: new Vector3(...MASK) }; } b.steel?.uniforms?.uTint?.value.set(...SOOT); };
    b.anim.pose('sewheresword', { loop: true, blend: 0 }); on(); this.ctx.assets?.gear?.(iron)?.then(on, () => {});
  }
  get arm() { return 'or'; }
  // He sits somewhere else later on, whatever has been done to him here. went: the places he has gone from.
  enter(build, node) { this.leaves(); this.place = node.id; this.gone = this.went.includes(node.id); super.enter(build, node); }
  get whose() { return { who: BURNT, at: this.place }; }
  ends(told) { if (this.gone) return false; this.gone = true; this.went.push(this.place); if (!told) this.ctx.net?.say?.('fled', this.whose); if (this.mark) this.mark.done = true; return true; }
  asks(t) { return Math.max(1, Math.round((ASKS[t.id] ?? price(t) * 3) * (this.ctx.growth?.m?.price ?? 1))); }
  get his() { return null; }
  sells() { return 0; }
  // Several of them can be on their knees there. Each closes his page when he wants to: on his phone he goes only then.
  *after() { const { hero } = this.ctx; this.reading = false; if (!this.at || this.gone) return; this.flees(this.late); if (hero.alive && hero.phase === 'free') yield SEEN; }
  // at: where that was, when one of the others has done it. He may not have got there yet.
  flees(told = false, where = this.place) {
    if (where !== this.place) { if (!this.went.includes(where)) this.went.push(where); return; } if (told && this.reading) { this.late = true; return; } const { ctx, run, at, body: b } = this, { stage, audio, hero } = ctx; if (!this.ends(told) || !at) return;
    const x = at.x - hero.x, back = b && run.g.juice.takes(b, FADES), f = stage.lights?.fires?.[at.light], lit = f?.lit; audio.play('whisper', { gain: 0.34, rate: 0.55, x }); audio.stuff?.(this.noise.of, { dur: 0.7, gain: 0.3, rate: 0.6, x });
    b?.group.traverse?.((o) => { if (o.isMesh && o.visible && ![b.mesh, b.capeMesh, b.wmesh, b.smesh].includes(o)) run.g.juice.vanish(o, FADES); });      // and all that is strapped to him
    if (b) for (const [y, r, n] of [[1.1, 0.5, 8], [0.7, 0.6, 7], [0.2, 0.7, 6]]) stage.fx.dust({ x: b.x, y, z: b.z }, r, n);
    let t = 0, out = false; const here = () => this.at === at; run.script((function* (me) {
      yield (dt) => {
        if (!here()) return true; t += dt; const k = Math.max(0, 1 - t / FADES); for (const o of me.load) o.alpha = k; if (f && !out) f.lit = lit * Math.max(0, 1 - t / SNUFF);
        if (!out && t >= SNUFF) { out = true; for (const o of me.fires) o.remove(); audio.play('light_out', { gain: 0.4, x }); } return t >= FADES + 0.1;
      };
      if (!here()) return; for (const o of me.load) o.remove(); me.empties(at); if (b) { b.group.visible = false; back(); }
    })(this));
  }
  reset() { this.reading = this.late = false; super.reset(); this.went = []; this.place = null; }
  // The others have gone on while his page was open: that was it for this place.
  leaves() { if (this.reading || this.late) { this.ends(this.late); this.reading = this.late = false; } super.leaves(); }
  page() { this.reading = true; return Object.assign(super.page(), { art: this.art, says: '' }); }
}
