import { Precedent } from './precedent.js';

// The noblewoman of the second sword (game/duel.js). She fights like somebody who has learnt it: she waits, she steps aside, she puts her steel in the way, and what she looks for is the moment after your blow.
const HERS = { ways: { left: 0.32, right: 0.3, ahead: 0.38 }, load: 0.1, step: 0.62, parry: 0.42, rush: 0.12, sure: 1 };
export class Dueliste extends Precedent {
  constructor(e) { e.spawn.manner ||= HERS; super(e); }
  // Both hands on her sword. Until somebody takes the other one she looks at nobody, and whatever comes near her meets hers.
  dormant() { const e = this.e; e.stop(); e.rest(); e.pose('kneel'); e.ward = true; }
  get least() { return this.e.ward && !this.e.aware ? this.e.maxHp : 0; }
  // She has done this for years: it takes a long fight to tire her, and nothing comes off her before the last blow.
  get worn() { return Math.min(0.7, Math.max(0, (this.e.now - this.e.noticedAt - 15) / 60)); }
  holds() { return true; }
  noticed() { const e = this.e; e.ward = false; e.posing = null; e.body.anim.pose(null, { blend: 0.45 }); this.go('stands'); }
  stands() { const e = this.e; e.stop(); e.watch(); e.faceHero(0.5); if (this.t > 1.1) this.go('mirror'); }
  // You have struck, and your arm is not back yet: that is what she was waiting for.
  read() {
    const e = this.e, h = this.ctx.hero, opens = h.phase === 'recover' && this.seen !== 'recover' && e.d < this.far + 0.7;
    if (opens && this.rng.chance(0.5)) { this.seen = h.phase; return this.strike(0); } return super.read();
  }
}
