import { tongue } from '../data/texts.js';
// What a life comes to, in plain figures: how far he walked, how long he lasted, how many fell. The death screen shows them as they are.
export class Tally {
  constructor(ctx) { this.ctx = ctx; this.off = [ctx.bus.on('parry', ({ hero } = {}) => { if (!hero || hero === ctx.hero) this.parries++; })]; this.reset(); }
  dispose() { for (const f of this.off) f(); }
  reset() { this.walked = this.time = this.parries = this.unseen = 0; this.x = null; }
  // unseen: how many had not seen him when he killed them (chronicle.js).
  // Another place: what lies between the two is not counted twice.
  moved() { this.x = null; }
  // Every simulated step of his life.
  step(dt) {
    const { hero } = this.ctx; if (!hero.alive) return; this.time += dt;
    if (this.x !== null) { const d = Math.hypot(hero.x - this.x, hero.z - this.z); if (d < 1) this.walked += d; } this.x = hero.x; this.z = hero.z;
  }
}
// 640 m, 1.24 km. 9:05, 1:12:30.
export const metres = (m) => (m < 1000 ? `${Math.round(m)} m` : `${(m / 1000).toFixed(m < 10000 ? 2 : 1).replace('.', tongue === 'fr' || tongue === 'de' ? ',' : '.')} km`);
export const clockOf = (s) => { const t = Math.floor(s), h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60, two = (v) => String(v).padStart(2, '0'); return h ? `${h}:${two(m)}:${two(t % 60)}` : `${m}:${two(t % 60)}`; };
