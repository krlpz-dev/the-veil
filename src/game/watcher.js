import { LOOK } from './scribe.js';
import { Someone } from './someone.js';

// Whoever has read who he was sees him now and then: a black hood far ahead, in the middle of the way, with his back to him. Nobody has ever come near him.
const AHEAD = 10.2, NEAR = 7, SEEN = 13, STAYS = 8, PALE = 0.85;                // metres from where one comes in; closer than that he is gone; from there one can see him; seconds he stays once he has been seen; the light in front of him, against which one sees that he is there
export class Watcher extends Someone {
  constructor(me) {
    const { build: { entry, lanes: [l] } } = me; let i = 0; while (i < l.length - 2 && Math.hypot(l[i][0] - entry.x, l[i][1] - entry.z) < AHEAD) i++; const [a, b] = [l[i], l[i + 1]];
    me.at = { x: a[0], z: a[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; super(me, LOOK, null, null); this.quick = 1.4; this.t = 0;
  }
  get nobody() { return true; }                                                // nothing holds him, and nothing touches him
  stands(b) { b.anim.loco(0, b.yaw); this.light = this.me.ctx.stage.pale?.(b.x + Math.sin(b.yaw) * 0.9, 0.7, b.z + Math.cos(b.yaw) * 0.9, { radius: 3, intensity: PALE }) || null; }
  fades(dt) { super.fades(dt); if (this.light) this.light.intensity = PALE * (1 - this.dim); if (this.gone) this.dark(); }
  dark() { this.light?.remove(); this.light = null; }
  dispose() { this.dark(); super.dispose(); }
  struck() { return false; }
  lives(dt) {
    const { body: b, me: { ctx: { hero, net, audio } } } = this, d = Math.min(...[hero, ...(net?.there || [])].map((h) => Math.hypot(h.x - b.x, h.z - b.z))); b.anim.loco(0, b.yaw); if (d < SEEN) this.t += dt;
    if (d < NEAR || this.t > STAYS) { this.dim = 1e-3; audio.play('light_out', { gain: 0.12, rate: 0.6 }); }
  }
}
