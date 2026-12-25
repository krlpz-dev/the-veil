import { clamp, wrapPi } from '../../core/mathx.js';
import { Loup } from './loup.js';

// One of the dogs of the village. There are three or four of them, thin, and most of them still have a collar. They get up when he has gone by, and they follow him, no nearer than that. They sit when he stops.
// They have learnt that it is enough to wait. As soon as he bleeds they come, each in its turn, bite and draw back. None of them wants to be hurt: the first one that is takes all the others with it.
// Some of them still obey: somebody whistles, far away, and they go.
//   dormant  nobody yet          trails  behind him          prowls, nears  he bleeds          backs  it has bitten          heeds  it has heard its name          leaves  it runs
const { atan2, cos, hypot, max, min, sin } = Math;
const BLOOD = 0.66;                                                              // of his light: below that they smell it
const FAR = [4.6, 5.8], SHY = 3.3, LOST = 16;                                     // metres: how far behind him each of them stays; nearer than that they make room; from there they give up
const BEARS = [45, 80], ENOUGH = 4;                                              // seconds they follow somebody who does not bleed; how many times one of them bites
const FROM = 1.55, CALLS = 2.6;                                                  // metres from which it bites; seconds before somebody whistles
const COATS = [[1, 1, 1], [0.72, 0.68, 0.66], [1.18, 1.1, 0.98], [0.86, 0.9, 0.96], [0.52, 0.5, 0.5]];

export class Chien extends Loup {
  constructor(e) {
    super(e); this.trailing = false; this.lasts = this.rng.range(...BEARS); this.behindBy = this.rng.range(...FAR); this.wide = 0; this.sat = 0; this.nips = 0; this.called = false; this.around = this.rng.range(-0.9, 0.9);
    e.body.u?.uTint?.value?.set?.(...this.rng.pick(COATS)); const { audio } = this.ctx; audio?.keep?.('whine', 0.45, 1); audio?.keep?.('whistle', 1.5, 1);
  }
  get others() { return this.ctx.enemies.filter((o) => o !== this.e && o.type === this.e.type && o.group === this.e.group); }
  // One of them has been hurt. It is enough.
  get afraid() { return !this.e.spawn.oldest && this.others.some((o) => !o.alive ? !o.gone : o.hp < o.maxHp - 1e-3); }
  get bleeds() { const h = this.ctx.hero; return h.alive && (this.e.spawn.sent || h.light < BLOOD); }
  // It has been called by its name, or it waits to be: it does not go for anybody.
  minds(dt) { const e = this.e, h = this.ctx.hero; e.watch(); if (this.calm === 'comes' && e.d > (this.near || 2.1)) { e.pose('stand'); this.follows(h.x, h.z, e.d > 5 ? 3.6 : 1.5); } else { e.stop(); e.faceHero(0.5); e.pose(this.calm === 'comes' ? 'wary' : 'sit'); } void dt; }
  step(dt) { if (this.calm) { this.minds(dt); return; } if (!this.leapt && this.state !== 'leaves' && this.afraid) { this.leapt = true; if (this.rng.chance(0.5)) this.says('whine', 0.45, 0.35, 1.35); this.go('leaves'); } super.step(dt); }

  // ---- nobody yet
  dormant(dt) {
    const e = this.e; if (e.still) { e.stop(); e.pose(e.spawn.rests || 'sit'); e.watch(); return; } if (this.trailing) { this.go('trails'); return; } e.stop(); e.rest(); e.pose(e.suspicion > 0.4 ? 'wary' : e.spawn.rests || 'lie'); if (e.suspicion > 0.4) e.watch();
    if (e.suspect(dt) || this.others.some((o) => o.alive && o.brain.trailing && this.t > 0.5)) { this.trailing = true; this.go('trails'); }
  }
  // Behind him, a little to one side, each at its own distance. He does not know yet whether he has company.
  on_trails() { this.sat = 0; this.e.suspicion = 0; }
  trails(dt) {
    const e = this.e, h = this.ctx.hero; e.watch(); if (this.bleeds && e.d < LOST) { e.notice(); return; }
    if ((this.lasts -= dt) <= 0 || !h.alive) { this.full = true; this.go('leaves'); return; }
    if (e.d < SHY) { this.sat = 0; e.pose('wary'); if (!this.sets(e.yawTo + Math.PI, e.d < 2 ? 3.2 : 1.6)) e.faceHero(0.6); return; }                     // he comes back towards them: they draw aside
    const v = hypot(h.vx || 0, h.vz || 0), a = h.yaw + Math.PI + this.around, x = h.x + sin(a) * this.behindBy, z = h.z + cos(a) * this.behindBy, d = hypot(x - e.x, z - e.z);
    if (v < 0.3 && e.d < 7.5) { this.sat += dt; e.stop(); e.faceHero(0.5); e.pose(this.sat > 2.4 + this.behindBy * 0.4 ? 'sit' : 'wary'); return; }
    this.sat = 0; e.pose('stand'); if (d < 0.7) { e.stop(); e.faceHero(0.5); } else if (e.d > 8) this.follows(h.x, h.z, 3.4); else if (!this.sets(atan2(x - e.x, z - e.z), min(max(v * 1.15, 1), d * 2))) e.faceHero(0.4);
  }

  // ---- he bleeds
  noticed() { if (this.calm) return; this.trailing = true; if (this.leapt) this.go('leaves'); else this.go('prowls'); }
  on_prowls() { super.on_prowls(); this.until = this.rng.range(1.2, 5) + (this.holdsBack || 0); this.holdsBack = 0; }
  prowls(dt) { if (this.whistled()) return; super.prowls(dt); }
  // Nobody has ever seen who it is.
  whistled() {
    const e = this.e; if (!e.spawn.heeds || this.called || e.now - e.noticedAt < CALLS) return false; this.called = true;
    if (!this.others.some((o) => o.alive && o.brain.called)) this.ctx.audio?.stuff?.('whistle', { dur: 1.5, gain: 0.4, x: clamp((e.x - this.ctx.hero.x) * 0.6, -5, 5), z: -9 }); this.go('heeds', this.rng.range(1.1, 1.7)); return true;
  }
  heeds() { const e = this.e; e.stop(); e.rest(); e.eyesTo = 0.3; e.pose('stand'); if (this.t < this.until) return; this.leapt = this.full = true; this.go('leaves'); }
  nears(dt) {
    const e = this.e, h = this.ctx.hero; if (this.whistled()) return; e.watch(); e.eyesTo = 1.1; e.pose('prowl'); if (this.t > 2.6) { this.go('prowls'); return; }
    if (e.d > FROM) this.follows(h.x, h.z, clamp(2 + this.t * 5, 2, 4.6)); else { e.stop(); e.faceHero(1.3); } if (e.d < FROM + 0.2 && e.los && Math.abs(e.off) < 0.5) this.may('nip', dt, { lead: 0.4 });
  }
  after() { if (++this.nips >= ENOUGH && !this.e.spawn.oldest) { this.leapt = this.full = true; this.go('leaves'); } else this.go('backs', this.rng.range(0.6, 1.1)); }
  backs() { const e = this.e; e.watch(); e.pose('prowl'); if (this.t > this.until || !this.sets(wrapPi(e.yawTo + Math.PI + this.side * 0.5), 3.2)) this.go('prowls'); }
}
