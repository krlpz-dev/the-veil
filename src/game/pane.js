import { Candle, Someone, hands } from './someone.js';

// A woman behind a window, with one of its panes broken and a candle on the sill. She does not come out, and nobody goes in: one speaks to her through the glass. She waits for somebody, and has forgotten his face.
// The candle goes down while she speaks. When it is low she holds her hand out through the hole, and takes whoever stands there for him.
//   He says he is     she has kept his clothes for him, and puts the light out        He says he is not     she lights another one, and whoever follows him will be sent the other way
const LOOK = { hair: 'hair_mane', beard: null, top: 'gown', legs: 'rags', cape: 'hood', dyes: { hair: [1.5, 1.45, 1.4], skin: [1.3, 1.3, 1.32], top: [0.6, 0.56, 0.52], cape: [0.62, 0.56, 0.5] } };
const ROOM = [0.62, 0.38], SILL = [0.27, 1.0, 0.13], WAX = [1.7, 0.85], LOW = 0.15;         // metres: how far behind the window the wall of her room is, and how high its foot; where the candle stands: aside, how high, behind the window; how large it is and its flame; how much shorter it is when it is low
const RAPS = { at: [6.55, 6.8], far: 9 }, NEAR = 2.3, HIS = ['coat', 'boots', 'cloak', 'gambeson'];              // seconds: when her knuckles are on the glass (`awaits`, src/anim/beside.js); metres: from there one hears them, from there she looks at him; what he had left with her

export class Waiting extends Someone {
  constructor(me) {
    super(me, LOOK, null, `${me.at.side > 0 ? 'awaits' : 'awaited'}_out`); this.high = 1.3; this.lifts = 1.5; this.kneels = false; this.t = 0; this.owes = 'fenetre_oui'; const { ctx, at } = me, { id, x = at.x, z = at.z, flip, s = 1 } = at.door || {};
    this.sprites = id ? [ctx.stage.sprite?.(id, x, z, { s, flip }), ctx.stage.sprite?.('window_room', x, z - ROOM[0], { flip, y: ROOM[1] })] : []; this.candle = new Candle(ctx, { x: x - SILL[0] * at.side, y: SILL[1], z: z - SILL[2] }, ...WAX); this.candle.lights(at.light); ctx.audio.keep?.('knock', 0.2, 2);
  }
  get makes() { return this.me.at.side > 0 ? 'awaits' : 'awaited'; }
  get light() { return this.me.ctx.stage.lights?.fires?.[this.me.at.light]; }
  get low() { return this.first.endsWith('_kept'); }
  lives() {
    const { at, ctx: { hero, audio } } = this.me, d = Math.hypot(hero.x - at.x, hero.z - at.z), was = this.t, t = (this.t = this.body.anim.still?.t ?? 0); if (this.low || d < NEAR) { this.watches(); return; } this.body.look(null);
    if (d < RAPS.far && hero.alive) for (const s of RAPS.at) if (was < s && t >= s && t - was < 0.2) audio.stuff?.('knock', { dur: 0.07, gain: 0.34 * (1 - d / RAPS.far) ** 0.7, rate: 2.2, x: at.x - hero.x });
  }
  is(how) { const name = `${this.makes}_${how}`; if (this.first === name) return; this.holds(name); this.candle.sinks(how === 'kept' ? LOW : 0); }
  hears(id) {
    if (id === 'fenetre6') { if (this.low) return false; this.is('kept'); return true; }
    if (id === 'fenetre_non') { const was = this.low, sent = this.sent; this.is('out'); this.sent = true; if (!sent) this.me.run.boons.misleads(); return was || !sent; }
    if (id === this.owes && this.here) { this.hides(); return true; } return false;
  }
  // She has seen him, as he was. She keeps that.
  gets() { this.known = true; this.is('out'); }
  *gives() { const { me } = this; yield* hands(me, HIS); if (this.known && me.who === this) yield* hands(me, HIS, 1.15); }
  // The light is out, and there is nobody at the window any more.
  hides() { const { me } = this; this.here = false; this.hid = true; this.dim = 1e-3; this.quick = 0.5; this.candle.goesOut(); if (this.light) this.light.lit = 0; if (me.mark) me.mark.done = true; }
  // Steel comes through the hole, or against the wall: she has gone before it is there.
  struck() { if (!this.here) return false; this.hides(); const { audio } = this.me.ctx; audio.play('light_out', { gain: 0.45 }); audio.stuff?.('cloth', { dur: 0.4, gain: 0.35, rate: 0.9 }); return true; }
  dispose() { super.dispose(); this.candle.dispose(); for (const s of this.sprites) s?.remove(); }
}
