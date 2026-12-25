import { BLOWN, SOUNDS, rouses } from '../../anim/rouse.js';
import { Gueux } from './gueux.js';

// He beats the hedges for those who hunt here (src/world/hunters.js). By himself he is not much. He has a horn, and whoever he sees with enough time to lift it has the pack after him (game/park.js).
// He is heard before he is seen, and he turns his back most of the time.
const LEAST = 2.6, PATIENT = 3.2;                                                // metres: any nearer and his hand has no time for it; seconds between two tries

export class Rabatteur extends Gueux {
  constructor(e) { super(e); this.blew = false; this.waits = 0; const { asset } = e.body; if (asset?.clips?.skel) rouses(asset.clips, asset); this.ctx.audio?.keep?.('horn', 3.4, 1); }
  get park() { return this.ctx.run?.quests?.by?.park; }
  get can() { const e = this.e; return !this.blew && e.hasL && e.hasHead && !!this.park?.waits; }
  toil() { if (this.works('beats') >= 0) this.park?.rustles(this.e, 0.5); }
  step(dt) { this.waits -= dt; super.step(dt); }

  hunt(dt) { if (!this.calls()) super.hunt(dt); }
  noticed() { if (!this.calls()) super.noticed(); }
  // It takes him nearly two seconds, and he sees nothing else while he does it.
  calls() {
    const e = this.e; if (!this.can || this.waits > 0 || e.d < LEAST) return false; this.waits = PATIENT; e.eyesTo = 0.8;
    e.gesture('sounds', SOUNDS, { at: BLOWN, fn: () => { this.blew = true; this.park?.sounds(e); }, then: 'hunt', face: 0.7, blend: 0.2 }); return true;
  }
}
