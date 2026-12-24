import { damp } from '../core/mathx.js';

// Under the ground there are no birds to say that somebody is coming (omens.js). There is the air: up there, behind him, a door has been opened.
//   lies    every flame lies low
//   blows   and what burns between them and him goes out, one flame after the other: the dark comes down ahead of them
// What he sits by, what somebody else has lit and what stands by a page stay as they are.
const LOW = 0.4, DIM = 0.72, WALKS = 4.8, SPARED = 2.6, AHEAD = 0.8;                   // what is left of a flame that lies low, and of its light; seconds the dark takes to come up to him; metres: round what it spares, and how far behind him it stops
const COUNTS = new Set(['candles', 'torch', 'brazier']);

export class Draught {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.on = false; this.list = []; }
  enter(build) {
    this.on = !!build.floor?.under; this.list = []; this.low = false; this.t = 0; if (!this.on) return; const { stage, audio } = this.ctx, m = build.marks || {}, kept = [m.meet, m.trader, m.page, m.fire].filter(Boolean), flames = stage.fx?.flames?.list || [], fires = stage.lights?.fires || [];
    (build.lights || []).forEach((l, i) => { if (!COUNTS.has(l.kind) || l.far || kept.some((q) => Math.hypot(q.x - l.x, q.z - l.z) < SPARED)) return; this.list.push({ x: l.x, z: l.z, y: l.y ?? 0.6, light: fires.find((f) => f.index === i && f.kind === l.kind), flames: flames.filter((f) => f.index === i), k: 1, at: Infinity }); });
    if (this.list.length) audio?.keep?.('breath', 0.5, 2);
  }
  lies(on) { this.low = on; for (const q of this.list) for (const f of q.flames) f.target = on ? LOW : 1; }
  // From there. Whatever is nearer to him than that stays lit.
  blows(x, z) {
    if (!this.on) return; const { hero, audio, stage } = this.ctx, all = Math.hypot(hero.x - x, hero.z - z) || 1; this.lies(true); for (const q of this.list) { const d = Math.hypot(q.x - x, q.z - z); if (d < all - AHEAD && q.at === Infinity) q.at = this.t + 0.5 + (WALKS * d) / all; }
    audio?.stuff?.('gale', { dur: 4.2, gain: 0.5, rate: 0.62, x: x - hero.x, z: z - hero.z }); stage.fx?.dust?.({ x: hero.x, y: 1.6, z: hero.z + 1.4 }, 1.2, 5);
  }
  update(dt) {
    if (!this.on || !(dt > 0)) return; this.t += dt; const { hunt, omens } = this.run, low = hunt.busy || omens.quiet; if (low !== this.low) this.lies(low);
    for (let i = this.list.length - 1; i >= 0; i--) { const q = this.list[i], out = this.t >= q.at; q.k = damp(q.k, out ? 0 : low ? DIM : 1, out ? 14 : 2.4, dt); if (q.light) q.light.swell = q.k; if (out && !q.out) this.goes(q); if (q.out && q.k < 0.03) { if (q.light) { q.light.lit = 0; q.light.swell = 1; } this.list.splice(i, 1); } }
  }
  goes(q) {
    q.out = true; const { hero, audio, stage } = this.ctx, t = stage.cam?.target || hero; for (const f of q.flames) { stage.fx?.dust?.({ x: f.x, y: f.y + 0.12, z: f.z }, 0.07, 2); f.remove(); }
    audio?.stuff?.('breath', { dur: 0.5, gain: 0.26, rate: 1.5, x: q.x - t.x, z: q.z - t.z });
  }
}
