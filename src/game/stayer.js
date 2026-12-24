import { standing } from '../gfx/small.js';
import { Someone } from './someone.js';

// The others have all left on that side, where the land ends. He has stayed, and he looks at the sea. There are two cups on the ground, and wood he has not lit.
// Whoever sits down with him has his fire, the other cup and all his strength back (fires.js), and a rope round his waist that holds him once if he goes over an edge (tether.js). Whoever goes by leaves him to the sea.
const LOOK = { hair: 'hair_short', beard: null, top: 'coat', legs: 'boots', cape: 'cloak', dyes: { hair: [6.4, 9.4, 14.5], skin: [1.02, 0.97, 0.92], top: [1.42, 0.98, 0.7], feet: [0.62, 0.58, 0.56], cape: [1.9, 2.2, 3] } };
const CUPS = [[0.5, 0.62, 0.5], [0.66, 0.78, 2.6]], BIG = 1.45;                 // where they stand, on the side of the sea and in front of him, which way; and they are larger than in a hand
const SEA = [22, 9], NEAR = 4.4, SIPS = 2.35, FIRE = 'fire met';     // where he looks, that far on the side of the sea and in front of him; from how near he hears somebody; when he drinks, seconds of his round; what his fire is called, on all the phones

export class Stayer extends Someone {
  constructor(me) { super(me, LOOK, null, 'cups_out'); this.high = 0.95; this.kneels = false; }
  get makes() { return 'cups'; }
  has(b) {
    const { ctx, at } = this.me, by = ctx.hero.body?.weapons?.small; this.cups = !by?.shape || !ctx.stage.scene ? [] : CUPS.map(([u, v, yaw]) => { const m = standing(by, 'cup', { x: b.x - u * at.side, y: 0, z: b.z + v, k: BIG, yaw }); ctx.stage.scene.add(m); return m; }); if (this.first === 'cups_kept') this.drinks();
  }
  // Nobody is there: he looks at the sea.
  lives() {
    const { body: b, me: { at, ctx: { hero, audio } } } = this, d = Math.hypot(hero.x - b.x, hero.z - b.z); if (hero.alive && d < NEAR) this.watches(); else b.look(b.x - SEA[0] * at.side, 1.1, b.z + SEA[1]);
    const s = b.anim.still; if (s?.name !== 'cups_kept') return; const u = s.t % s.clip.dur, { was = 0 } = this; this.was = u; if (was < SIPS && u >= SIPS && d < 6) audio.stuff?.('gulp', { dur: 0.6, gain: 0.14, rate: 0.9, x: b.x - hero.x, z: b.z - hero.z });
  }
  drinks() { this.body?.bring('cup'); for (const m of this.cups || []) m.visible = false; }
  // Behind the page his fire has taken, and both of them sit by it.
  turns(how) {
    const { run, at, mark, ctx } = this.me; this.here = false; if (how !== 'yes' || !at.fire) return; const { fires } = run, f = (this.fire = fires.puts(FIRE, at.fire.x, at.fire.z)); f.wood?.remove(); f.wood = null; f.in = 1; fires.lights(f); f.k = 1;
    this.holds('cups_kept'); this.drinks(); if (mark?.mine && ctx.hero.body) this.sat = fires.finds(f, 'cup');
  }
  *ends(how) { const { run } = this.me; yield 0.3; if (how !== 'yes') return; run.boons.ropes(); if (this.sat) yield* run.fires.stays(this.fire); }
  dies(c) { this.body.bring(null); super.dies(c); }
  dispose() { for (const m of this.cups || []) m.removeFromParent(); this.cups = null; super.dispose(); }
}
