import { Brain } from './brain.js';

// The old man who digs a grave for his wife (game/digger.js). He looks at the hole, whatever happens round him; they have to pull him down before he stops.
// He does not go anywhere: pushed, he comes back to where he was.
const AWAY = 0.35;                                                                // metres
export class Fossoyeur extends Brain {
  get digger() { return this.ctx.run.digger; }
  dormant(dt) {
    const e = this.e, { x, z, yaw } = e.spawn, { digger } = this, d = Math.hypot(e.x - x, e.z - z); e.nerves = 0; e.rest(); if (!digger?.at) { e.stop(); return; }
    if (digger.state === 'over') { const h = this.ctx.hero; e.stop(); e.watch(); e.turnTo(Math.atan2(h.x - e.x, h.z - e.z), 0.4); e.pose(digger.gave ? 'gives_kept' : 'gives_out'); return; }
    if (d > AWAY) { this.goTo(x, z, e.def.walk, dt); return; } e.stop(); e.turnTo(yaw, 0.8); if (digger.digs) e.pose('dig'); else e.watch();
  }
  noticed() {}
  resume() { this.go('dormant'); }
  after() { this.go('dormant'); }
  holds() { return true; }                                                         // nothing comes off him
}
