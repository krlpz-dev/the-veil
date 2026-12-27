import { WOODEN } from '../physics/piece.js';
import { MOLTEN } from '../data/crowd.js';
import { QUEST } from '../data/texts.js';
import { Errand } from './errand.js';

// The forges of the kingdom. Whoever holds his blade over a hearth for a moment has it red, and it burns those it strikes until it is cold again (relics.heats). And whoever is thrown into a gutter does not get out of it (marks.molten).
const NEAR = 1.45, TAKES = 0.9, LASTS = 20, AGAIN = 6;                             // metres from the middle of the fire; seconds he holds it there; seconds it stays hot; it is not heated again before it has cooled so much
const THROWN = 2.2, LIP = 0.16, GREAT = 0.4;                                       // metres a second: slower, he only stumbles against it; metres beyond the metal; what it takes from whoever is as large as three men, in parts of his life
export class Hearths extends Errand {
  constructor(quests) { super(quests, 'hearths'); this.leaves(); }
  leaves() { this.fires = []; this.runs = []; this.held = 0; this.met = new WeakMap(); }
  reset() { this.leaves(); this.said = false; }
  enter({ marks = {}, biome }) { this.leaves(); if (biome !== 'forges') return; this.fires = marks.hearths || []; this.runs = marks.molten || []; }
  get iron() { const { hero } = this.ctx; return hero.alive && hero.weapon && !WOODEN.has(hero.weapon) && hero.phase === 'free' && this.run.state === 'place' && !this.run.focus; }
  update(dt) {
    if (!(dt > 0)) return; const { hero, relics, audio, stage } = this.ctx;
    if (this.fires.length) {
      const p = this.iron && !(relics.hot > LASTS - AGAIN) ? this.fires.find((f) => this.near(f, NEAR)) : null;
      if (!p || hero.speed > 2.4) this.held = 0; else { if (!this.held) audio.stuff?.('breath', { dur: 0.9, gain: 0.35, rate: 0.6, x: p.x - hero.x, z: p.z - hero.z }); if ((this.held += dt) > TAKES) { this.held = 0; relics.heats(LASTS); stage.fx?.sparks?.({ x: p.x, y: 0.8, z: p.z + 0.2 }, { x: 0, y: 1, z: 0 }, 9); this.ctx.bus.emit('deed', { of: 'forges_heat' }); if (!this.said) { this.said = true; this.run.lines.say(QUEST.hearth.hot, 3.2, 'low', 4); } } }
    }
  }
  // Every step of the world: whoever goes too fast against the metal is in it.
  step() { if (!this.runs.length || !this.leads) return; for (const e of this.ctx.enemies) if (e.alive && !e.strings && Math.hypot(e.kx, e.kz) > THROWN && !(this.met.get(e) > this.ctx.time) && this.runs.some((r) => !r.dry && on(r, e.x + e.kx * 0.06, e.z + e.kz * 0.06, LIP + (e.radius || 0.3)))) this.takes(e); }
  // True when it has caught him: not again before it has let go of him.
  takes(e, all = false) {
    if (this.met.get(e) > this.ctx.time) return false;
    const { stage, audio, hero } = this.ctx, k = { x: e.x - hero.x, z: e.z - hero.z }; this.met.set(e, this.ctx.time + 1.5); stage.fx?.sparks?.({ x: e.x, y: 0.3, z: e.z }, { x: 0, y: 1, z: 0 }, 16); stage.fx?.embers?.({ x: e.x, y: 0.2, z: e.z, size: 1.6 }, 12); audio.play?.('fire_ignite', { gain: 0.9, rate: 0.7, ...k }); audio.stuff?.('sigh', { dur: 1.2, gain: 0.7, rate: 1.7, ...k });
    const great = !all && (e.mass || 1) > 3; if (!e.least) this.ctx.scorch(e, e.great ? e.maxHp * MOLTEN : great ? e.maxHp * GREAT : e.hp + 1, 'metal'); if (e.alive) this.ctx.relics.ignite(e); else this.ctx.bus.emit('deed', { of: 'forges_metal' }); return true;
  }
}
// Is that point over the metal, or less than m from it?
export function on({ path, w }, x, z, m = 0) {
  for (let i = 1; i < path.length; i++) { const [a, b] = path[i - 1], [c, d] = path[i], u = c - a, v = d - b, k = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v || 1))); if (Math.hypot(a + u * k - x, b + v * k - z) < w + m) return true; } return false;
}
