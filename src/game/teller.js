import { TALLIED } from '../anim/beside.js';
import { qrot } from '../anim/flat.js';
import { Lit } from './someone.js';

// A man who counts those who can still kill, on the stone all round him and up to his elbows. Whoever asks him to is counted too: he draws one stroke more, gets up, and goes on ahead with his candle.
// Until the end of that life there is a flat stone beside every way out, with as many strokes on it as there are who wait behind it (strokes.js).
const LOOK = { hair: null, beard: 'beard', top: 'shirt', legs: 'rags', cape: 'mantle', dyes: { hair: [5.4, 8.2, 13], skin: [0.98, 0.93, 0.88], shirt: [0.12, 0.112, 0.105], legs: [0.3, 0.28, 0.27], cape: [0.3, 0.285, 0.28] } };
const FLAME = 0.62, WICK = 0.098, FAR = 13.5, FAST = 1.8, NEAR = 3.2;                               // how large his flame is, and how far above his hand; metres: how far from everybody he is when it goes out; metres a second; from there he hears somebody
const GLOW = { radius: 3.3, intensity: 1.05, color: [1, 0.5, 0.2] }, SCRATCHES = [0.13, 0.87, 1.61, 2.35, 3.12];      // the light he takes with him: no wall stops it, so it does not go far; when the chalk is on the stone, seconds of his round

export class Teller extends Lit {
  constructor(me) { super(me, LOOK, null, 'tallies_out'); this.high = 0.95; this.kneels = false; me.ctx.audio.keep?.('chalk', 0.3, 3); }
  get makes() { return 'tallies'; }
  has(b) { b.bring('candle'); this.lights(b, FLAME); }
  after() {
    const b = this.body, f = this.flame; if (!b || !f || this.dead) return; b.palm(P, Q); qrot(P, 3, Q, 0, 0, WICK, 0); f.x = P[0] + P[3]; f.y = P[1] + P[4]; f.z = P[2] + P[5]; this.torch?.pos.set(f.x, f.y + 0.1, f.z);
  }
  lives(dt) {
    const { body: b, me: { ctx } } = this, { hero } = ctx, s = b.anim.still; if (this.up > 0) { if ((this.up -= dt) <= 0) { b.anim.style({ idle: 'tallies_stood', walk: 'tallies_walk' }); b.anim.pose(null, { blend: 0.25 }); } this.chalks(s, [TALLIED.stroke[0]]); return; }
    if (this.up !== undefined) { b.look(null); this.goes(dt, FAST, FAR); return; }
    if (this.here && Math.hypot(hero.x - b.x, hero.z - b.z) < NEAR && s && s.t % s.clip.dur > 3.9) this.watches(); else b.look(null); this.chalks(s, SCRATCHES);
  }
  // One hears it.
  chalks(s, at) {
    if (!s) return; const { was = 0, me: { ctx: { audio, hero } }, body: b } = this, u = s.loop ? s.t % s.clip.dur : s.t; this.was = u; const d = Math.hypot(hero.x - b.x, hero.z - b.z); if (d > 9) return;
    for (const v of at) if (v > was && v <= u) audio.stuff?.('chalk', { dur: 0.3, gain: 0.34 * (1 - d / 9) ** 0.7, rate: 0.9 + 0.22 * Math.random(), x: b.x - hero.x });
  }
  // The light of this place stays where it was: what he takes with him is his own.
  turns(how) {
    this.here = false; if (how !== 'yes') return; const { ctx, run } = this.me, { body: b } = this; run.strokes.follows(); if (!b) return; b.look(null); b.anim.pose('tallies_up', { loop: false, blend: 0 }); this.up = TALLIED.up; this.was = 0;
    if (this.light) this.light.lit = 0; this.torch = ctx.stage.pale?.(b.x, 0.8, b.z, GLOW) || null;
  }
  *ends() { yield 0.3; }
  fades(dt) { super.fades(dt); if (this.torch) this.torch.intensity = GLOW.intensity * (1 - this.dim); if (this.dim > 0.5) { this.flame?.remove(); this.flame = null; } if (this.gone) this.puts(); }
  puts() { this.torch?.remove(); this.torch = null; }
  dies(c) { this.puts(); super.dies(c); }
  dispose() { this.puts(); super.dispose(); }
}
const P = new Float32Array(6), Q = new Float32Array(16);
