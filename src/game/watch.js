import { standing } from '../gfx/small.js';
import { Errand } from './errand.js';

// The lanterns of the watch (game/ai/veilleur.js). Each of them has one as long as he goes round: a light that walks down a street, and one knows where he is long before he knows that somebody is there.
// Once he has seen somebody he puts it on the ground, because the halberd wants both hands. It goes on burning where it is. When he is killed before that it falls with him and goes out.
const GLOW = { radius: 4.6, intensity: 1.25, color: [1, 0.62, 0.28] }, SIDE = 0.34, AHEAD = 0.22, HIGH = 0.72, OUT = 0.5;       // metres from the middle of him; seconds until it is out
export class Watch extends Errand {
  constructor(quests) { super(quests, 'watch'); this.all = new Map(); }
  clear() { for (const o of this.all.values()) this.wipes(o); this.all.clear(); }
  wipes(o) { o.light?.remove?.(); o.mesh?.removeFromParent?.(); o.flame?.remove?.(); o.light = o.mesh = o.flame = null; }
  reset() { this.clear(); }
  dispose() { this.clear(); }
  enter() { this.clear(); }
  // Out of his hand, and on the ground.
  sets(o) {
    const { stage, hero } = this.ctx, by = hero.body?.weapons?.small; o.e.body?.bring?.(null); if (by?.shape && stage.scene) { o.mesh = standing(by, 'lantern', { x: o.x, y: 0, z: o.z, k: 1.25, foot: 0.13 }); stage.scene.add(o.mesh); } if (o.light) o.light.y = 0.35; if (!o.dies) o.flame = stage.fx?.flame?.({ x: o.x, y: 0.1, z: o.z }, 0.5, 'candles') || null;
  }
  update(dt) {
    const { enemies, stage, audio, hero } = this.ctx; if (!(dt > 0)) return;
    for (const e of enemies) if (e.type === 'veilleur' && e.alive && !this.all.has(e)) { const light = stage.pale?.(e.x, HIGH, e.z, GLOW) || null; e.body?.bring?.('lantern'); this.all.set(e, { e, light, down: false, out: 0 }); }
    for (const o of this.all.values()) {
      const { e, light } = o; if (o.gone) continue;
      if (!o.down) {
        const s = Math.sin(e.yaw), c = Math.cos(e.yaw), x = e.x + c * SIDE + s * AHEAD, z = e.z - s * SIDE + c * AHEAD; o.x = x; o.z = z; if (light) { light.x = x; light.z = z; }
        if (!e.alive || e.strings) { o.down = o.dies = true; this.sets(o); audio.stuff?.('tin', { dur: 0.3, gain: 0.4, rate: 0.7, x: x - hero.x, z: z - hero.z }); } else if (e.aware) { o.down = true; this.sets(o); audio.stuff?.('tin', { dur: 0.2, gain: 0.3, rate: 1, x: x - hero.x, z: z - hero.z }); }
      }
      if (o.dies) { o.out += dt / OUT; if (light) light.intensity = GLOW.intensity * Math.max(0, 1 - o.out); if (o.out >= 1) { light?.remove?.(); o.light = null; o.gone = true; } }
    }
  }
}
