import { smooth } from '../core/mathx.js';
import { LIT } from '../data/spells.js';
import { kneels, reads, rises } from './reach.js';

// The great hall of the scholars (src/world/salle.js). The colours that the snow had taken come back while he walks in, and nobody there means him any harm.
// When he comes up to the oldest of them, behind the fire, the old man opens his eyes, says what he sees in him, holds out his burnt hands, and what burns in them is his from then on: a gesture (LIT, src/data/spells.js). His wounds close.
// When there are several of them it is for whoever comes up to him first; the others see it and hear it. If he is not there any more before it is his, the old man waits for the next one.
// It is given once. Nobody has to take it: the small door is open all the time.
const NEAR = 3, WALKS = 1.7, LATE = 5, WARMS = 5, SAYS = 3.8;                                   // metres from the old man; metres a second; seconds he has to get there; seconds until every colour is back; seconds for each of the two things he says
const COLD = 0.6, HANDS = { x: 0.33, y: 0.9 }, FLAME = { radius: 3, intensity: 0.6, color: [1, 0.66, 0.34] };       // how much colour is still missing when he comes in; where the painted hands are

export class Hall {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.list = []; this.off = this.ctx.bus.on('quenched', () => run.lines.say(this.words.gone, 3.4, 'low', 5)); }
  get words() { return this.ctx.ui.texts?.SPELLS?.[LIT] || {}; }
  dispose() { this.off?.(); this.leaves(); }
  leaves() { if (this.at) this.ctx.stage.post.desat = 0; for (const o of this.list) o.remove?.(); this.list = []; this.at = this.old = null; this.t = 0; this.given = false; this.by = this.fire = this.glow = null; }
  enter(build) {
    this.leaves(); const at = build.marks?.hall; if (!at) return; const { stage, ui } = this.ctx; this.at = at; stage.post.desat = COLD; ui.brings?.('scholars_hands');
    this.old = this.keeps(stage.sprite?.('master', at.x, at.z, { s: 1, flip: at.flip }));
  }
  keeps(o) { if (o) this.list.push(o); return o || null; }
  shows(id) { if (this.old) this.old.id = id; }
  // What the old man does, for all of them: 'looks', a line (its number), 'gives', 'bows', 'ends'.
  acts(a) {
    const { at, run } = this, { stage, audio } = this.ctx, dark = () => { this.fire?.remove(); this.glow?.remove(); this.fire = this.glow = null; };
    if (typeof a === 'number') { const line = this.words.master?.[a]; if (line) { run.lines.busy = 0; run.lines.say(line, SAYS, 'low', 6); } return; }
    if (a === 'burns') { const p = { x: at.x + (at.flip ? 1 : -1) * HANDS.x, y: HANDS.y, z: at.z + 0.12 }; dark(); this.fire = this.keeps(stage.fx?.flame?.(p, 2.2, 'candles')); this.glow = this.keeps(stage.pale?.(p.x, p.y + 0.3, p.z + 0.4, FLAME)); audio.stuff?.('strike', { dur: 0.4, gain: 0.25, rate: 0.7 }); return; }
    if (a === 'gives') audio.stuff?.('cloth', { dur: 0.3, gain: 0.3 }); else dark(); this.shows(a === 'ends' ? 'master' : 'master_' + a);
  }
  does(a) { this.acts(a); const { net } = this.ctx; if (net?.busy) net.say('hall', { a }); }
  told({ a }, who) { if (!this.at) return; this.by = a === 'ends' ? null : who.seat; if (a === 'bows') this.given = true; this.acts(a); }
  gone(seat) { if (this.at && this.by === seat) { this.by = null; this.acts('ends'); } }


  update(dt) {
    const { at, run } = this; if (!at) return; run.eyeAt = 1e9; if (this.t < WARMS) { this.t = Math.min(WARMS, this.t + dt); this.ctx.stage.post.desat = COLD * (1 - smooth(this.t / WARMS)); }
    const { hero, ui } = this.ctx; if (this.given || !run.playing || ui.busy || run.co.busy || !hero.alive || hero.phase !== 'free' || Math.hypot(at.x - hero.x, at.z - hero.z) > NEAR || !run.marks.reaches('hall')) return; this.given = true; run.script(this.gives());
  }
  *gives() {
    const { run, at } = this, { hero, ui, wounds, growth, mind, magic } = this.ctx, { marks } = run, from = run.g.time, still = () => hero.alive && hero.phase === 'free', { x, z } = at.to;
    run.hold(); run.look((at.x + x) / 2, at.z + 0.3, 0.7, 1.3); hero.auto = { x, z, speed: WALKS }; yield () => !still() || run.g.time - from > LATE || Math.hypot(x - hero.x, z - hero.z) < 0.25; hero.auto = null; if (!marks.has('hall')) { this.given = false; run.look(null); run.release(); return; }                    // somebody was there in the same instant
    hero.gaze = Math.atan2(at.x - hero.x, at.z - hero.z); this.does('looks'); yield 0.9; if (hero.alive) kneels(hero); yield 0.6; for (let i = 0; i < (this.words.master || []).length; i++) { this.does(i); yield SAYS + 0.5; }      // nobody hurries him
    this.does('gives'); yield 0.5; this.does('burns'); yield 1.1;
    yield* reads(run, ui.vision({ art: 'scholars_hands', pace: 'look' }), () => hero.alive);
    wounds.rest(); growth.give(9); mind.rests(); magic.learn(LIT); marks.empties('hall'); this.does('bows'); run.lines.say(this.words.says, 3.4, 'low', 5); yield 0.8;
    if (hero.alive) rises(hero); yield 1.2; this.does('ends'); hero.gaze = null; run.look(null); run.release();
  }
}
