import { BOWS, salutes } from '../../anim/salute.js';
import { Dueliste } from './dueliste.js';

// A lord or a lady of the night, who is still somebody: nothing has been scratched off, nothing shines in the eyes, and the cape has no crease in it. They are quicker than he is, and they are better.
// They have manners. They stand in the middle of the way, they lift the sword before their face when they see him, and then they wait: until he comes near enough, or for as long as one can decently wait.
// Whoever is on the ground, or has something at his lips, is not struck. Whoever strikes before the time meets steel, and it has begun.
const SEES = 8.6, BEGINS = 3.3, PATIENT = 9, STAYS = 12.5;                       // metres; metres: he has come near enough; seconds; metres from which one waits no longer, one goes back to one's place
// How they were taught, with this sword or that one.
const TAUGHT = {
  or: { ways: { left: 0.34, right: 0.34, ahead: 0.32 }, load: 0.1, step: 0.45, parry: 0.55, rush: 0.3, sure: 1 },
  longue: { ways: { left: 0.38, right: 0.24, ahead: 0.38 }, load: 0.14, step: 0.5, parry: 0.42, rush: 0.28, sure: 1 },
  estoc: { ways: { ahead: 0.72, left: 0.14, right: 0.14 }, load: 0.08, step: 0.62, parry: 0.34, rush: 0.4, sure: 1 },
  flamberge: { ways: { left: 0.4, right: 0.36, down: 0.24 }, load: 0.3, step: 0.3, parry: 0.36, rush: 0.2, sure: 1 },
  espadon: { ways: { left: 0.42, right: 0.4, down: 0.18 }, load: 0.26, step: 0.34, parry: 0.3, rush: 0.16, sure: 1 },
};
const IRON = { black: [[0.36, 0.36, 0.41], 2.4], dark: [[0.62, 0.62, 0.68], 1.7], brown: [[0.62, 0.49, 0.36], 1.7] };

export class Seigneur extends Dueliste {
  constructor(e) {
    e.spawn.manner ||= TAUGHT[e.weapon] || TAUGHT.or; super(e); this.begun = false; const { asset } = e.body; if (asset?.clips?.skel) salutes(asset.clips, asset); const c = IRON[e.spawn.metal]; if (c) e.body.plates?.(...c);
  }
  get worn() { return super.worn * 0.6; }
  get least() { return 0; }

  dormant() { const e = this.e, h = this.ctx.hero; e.stop(); e.rest(); e.pose('lord_rest'); e.ward = true; if (h.alive && e.los && e.d < SEES && !e.director.frozen && e.director.visible(e, 0.08)) e.notice(); }
  noticed() { const e = this.e; if (this.begun) { this.begins(); return; } e.ward = true; e.gesture('lord_bows', BOWS, { then: 'waits', face: 0.6, blend: 0.3 }); }
  stands() { this.begins(); }
  // Ready when he is.
  waits() {
    const e = this.e, h = this.ctx.hero; e.stop(); e.watch(); e.faceHero(0.7); e.ward = true; if (!h.alive) return;
    if (e.d > STAYS) { e.ward = true; e.aware = false; e.suspicion = 0; this.go('dormant'); return; } if ((e.d < BEGINS && this.t > 0.15) || (this.t > PATIENT && !this.spared)) this.begins();
  }
  begins() { const e = this.e; e.ward = false; this.begun = true; if (e.act) e.cancel(); this.go('mirror'); }
  // He has struck first, and his blade has gone off this one.
  parried(by) { if (!this.begun) { if (!this.e.aware) { this.begun = true; this.e.notice(); } else this.begins(); return; } super.parried(by); }
  resume() { if (!this.begun) { this.begins(); return; } super.resume(); }

  // ---- manners
  get spared() { const { phase } = this.ctx.hero; return phase === 'down' || phase === 'use'; }
  read() { if (this.spared) { this.seen = this.ctx.hero.phase; return false; } return super.read(); }
  strike(load) { if (this.spared) { if (this.state !== 'mirror') this.go('mirror'); this.t = 0; return false; } return super.strike(load); }
}
