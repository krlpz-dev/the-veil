import { segSeg } from '../core/mathx.js';
import { thing } from './things.js';

// The small white cairn of the cliffs (scene `dents`, src/world/scenes.falaises.js). It is made of teeth, laid in rings, all of one size, and the last one, on top, is gold. She who has built it is on her knees behind it, one hand round it, and she has not finished looking at it.
// She lets people go by, however near. Whoever takes the gold one, puts his foot in the rest, or lets his blade go through it, has her on her feet.
// Whatever happens to it happens once. Several of them: whoever has done it says so to the others.
const FOOT = 0.3, HIGH = 0.42, ROUND = 0.2;                                   // metres from its middle
const SEES = 0.55, GOES = 0.75;                                               // seconds: from the moment the gold one is gone until she lifts her head, and from then on until she gets up through what is left
const HIT = { s: 0, t: 0, d2: 0 };

export class Proud {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.off = run.ctx.bus?.on('foot', (f) => { if (this.at && !this.down) this.foot(f); }); }
  dispose() { this.off?.(); this.clear(); }
  clear() { this.heap?.remove?.(); this.heap = this.box = this.at = null; this.down = this.bare = false; this.left = this.falling = 0; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('proud', m, seat); }

  enter(build) {
    this.clear(); const t = build.marks?.teeth; if (!t) return; this.at = t; this.stands('cairn_teeth');
    this.box = this.run.marks.trunk({ x: t.x, z: t.z }, { uid: 'teeth', who: 'teeth', id: 'bag', items: [thing('dent_or')], open: true });
  }
  stands(id) { const { at, heap } = this; heap?.remove?.(); this.heap = this.ctx.stage.sprite?.(id, at.x, at.z, { flip: at.flip }) || null; }
  get her() { return this.ctx.enemies.find((e) => e.group === 'teeth'); }
  // He minds where he puts his feet when he leans over it.
  foot({ who, x, z, hand }) { if (hand || !who?.alive || who.strings || (who === this.ctx.hero && !this.run.playing)) return; if (Math.hypot(x - this.at.x, z - this.at.z) < FOOT) this.falls(); }
  wakes() { const { her } = this; if (her?.alive && her.asleep && !her.rising) her.getUp(); }

  // Two hundred of them, and each of them is heard.
  falls(told = false) {
    if (!this.at || this.down) return; this.down = true; this.stands('cairn_teeth_down'); if (told === 'late') return; const { at } = this, { hero, audio, stage } = this.ctx, o = { x: at.x - hero.x, z: at.z - hero.z };
    for (let i = 0; i < 6; i++) audio.stuff?.('tooth', { dur: 0.4, gain: 0.85 - i * 0.1, rate: 0.8 + Math.random() * 0.6, delay: i * 0.055 + Math.random() * 0.05, ...o }); stage.fx?.chips?.({ x: at.x, y: 0.2, z: at.z }, { x: 0, y: 1, z: 0.2 }, 14, 'bone');
    if (told) return; this.say({ s: 'falls' }); this.left = 0; this.wakes();
  }
  // Every step of the clock: is there steel in it?
  step() {
    if (!this.at || this.down) return; const { hero } = this.ctx, e = hero.phase === 'hit' && hero.weapon ? hero.body?.blade : null, { x, z } = this.at; if (!e?.on) return;
    if (segSeg(e.ax, e.ay, e.az, e.bx, e.by, e.bz, x, 0.1, z, x, HIGH, z, HIT).d2 < (ROUND + e.r) ** 2) this.falls();
  }
  update(dt) {
    if (!this.at || this.down || !(dt > 0) || this.run.state !== 'place') return; const { her } = this;
    if (this.box.done && !this.bare) { this.bare = true; this.stands('cairn_teeth_b'); this.left = SEES; }
    if (this.left > 0 && (this.left -= dt) <= 0) this.wakes();
    if (her && (!her.alive || her.aware)) { if ((this.falling += dt) > GOES || !her.alive) this.falls(); }
  }

  told({ s }) { if (s === 'falls') this.falls(true); else if (s === 'down') this.falls('late'); }
  welcomes(seat) { if (this.down) this.say({ s: 'down' }, seat); }
}
