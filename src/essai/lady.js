import { damp } from '../core/mathx.js';

// On the lake of the trial she asks nothing and gives nothing. She stands on the water, far away; whoever walks up to her sees her go down, and she is there again once he has gone.
const GLOW = { radius: 4.6, intensity: 0.5, color: [0.72, 0.95, 1.05] }, NEAR = 7.2, FAR = 9.5, SINKS = 0.34;
export class Apparition {
  constructor(run) { this.ctx = run.ctx; this.sure = null; this.due = false; this.at = null; }
  reset() {} dispose() { this.leaves(); } node(n) { return n; } after(n) { return n; } told() {} tell() {}
  leaves() { this.light?.remove?.(); this.light = this.at = null; }
  enter(build) { this.leaves(); this.at = build.marks?.lake || null; if (!this.at) return; const { stage } = this.ctx, { lady } = this.at; this.her = Object.assign(stage.lake.lady, { x: lady.x, z: lady.z, k: 1, sinks: 0 }); this.light = stage.pale(lady.x, 1.1, lady.z + 0.5, GLOW); this.gone = false; this.drip = 0; }
  update(dt) {
    if (!this.at) return; const { hero, stage } = this.ctx, q = this.her, d = Math.hypot(hero.x - q.x, hero.z - q.z), was = this.gone; if (d < NEAR) this.gone = true; else if (d > FAR) this.gone = false;
    if (this.gone && !was) { stage.lake.falls(q.x, q.z, 1); this.ctx.audio.stuff?.('drops', { dur: 0.2, gain: 0.12 }); }
    q.k = damp(q.k, this.gone ? 0 : 1, this.gone ? 0.9 : 0.5, dt); q.sinks = damp(q.sinks, this.gone ? SINKS : 0, this.gone ? 0.7 : 2, dt); this.light.intensity = GLOW.intensity * q.k;
    if ((this.drip -= dt) < 0) { this.drip = 3.5 + Math.random() * 5; const { x, z, rx, rz } = stage.zone.lake, a = Math.random() * 6.283, r = 0.2 + Math.random() * 0.55; stage.lake.falls(x + Math.cos(a) * rx * r, z + Math.sin(a) * rz * r, 0.22 + Math.random() * 0.25); }
  }
}
