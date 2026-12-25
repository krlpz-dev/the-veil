import { SPENT } from '../anim/beside.js';
import { lerp, smooth } from '../core/mathx.js';
import { MEETS } from '../data/meets.js';
import { ironOf } from '../data/wear.js';
import { ON_FOOT, lying, standing } from '../gfx/small.js';
import { Someone, Upright, fist, wears } from './someone.js';
import { thing } from './things.js';

// Two soldiers who have seen too much, each of them against a wall.
//   Leaning    he looks at the sky, and tells what he has seen. When there is nothing left of it his head is down. Whoever has been invited is the one he was waiting for: he has a key for him, and is on duty again
//   Murmurer   he speaks to nobody, and answers nobody. A letter in a hand he knows makes him stop: he reads it, leaves his arms where they are, and goes home
const GREY = { hair: 'hair_short', beard: 'beard', top: 'harnois', legs: 'jambieres', cape: null, dyes: { hair: [4.2, 6.1, 9.4], skin: [0.98, 0.93, 0.88] } };
const DARK = { hair: 'hair_short', beard: 'beard', top: 'demi', legs: 'boots', cape: null, dyes: { hair: [0.55, 0.52, 0.5], skin: [0.94, 0.9, 0.87], top: [0.52, 0.52, 0.56], legs: [0.34, 0.33, 0.35], feet: [0.5, 0.48, 0.48] } };
const HAT = 'chapel', KEY = 'met chapel', SWORDS = ['estoc', 'courte', 'fauchon'];       // his iron hat; what is left of it, for all of them; his sword: the first of these that whoever comes has not got, the same one for all of them when there are several
const SPEAR = { foot: [-0.6, 0.13], wall: [-0.66, 1.5, -0.255], fist: [-0.36, 0.17], takes: 0.9 };                                 // metres to his left, up and in front of him: where it stands and what it leans on, and where it stands when he has it; seconds
const SIGHS = { at: 3.3, near: 7 }, VOICE = { dur: 5.5, gain: 0.34, near: 9, breath: [2.6, 5.4], every: 0.2 }, READS = 2.4;       // seconds of his round, and metres: when one hears him breathe out, and from where; seconds: how long the other one speaks, how long he does not, how often one asks where he is; how long he reads

class Soldier extends Someone {
  // His iron hat is on the ground beside him. It stays there for whoever has killed him.
  bares(x, z) { const { stage, hero } = this.me.ctx, by = hero.body?.weapons?.small; this.spot = [x, z]; if (by?.shape && stage.scene) stage.scene.add((this.hat = standing(by, ON_FOOT[HAT].id, { ...ON_FOOT[HAT], x, y: 0, z, yaw: x * 7 + z * 3 }))); }
  takes() { this.hat?.removeFromParent(); this.hat = this.spot = null; }
  leaves() { const { marks } = this.me.run, { spot } = this; this.takes(); if (spot && !marks.out.has(KEY)) marks.lay(KEY, ...spot, [thing(HAT)]); }
  dispose() { this.takes(); super.dispose(); }
}

export class Leaning extends Soldier {
  constructor(me) { super(me, GREY, null, 'gazes_out'); this.high = 1.35; this.kneels = false; }
  get makes() { return 'gazes'; }
  has(b) { b.straps?.(ironOf(GREY)); this.k = this.duty ? 1 : 0; this.spear = new Upright(b); if (this.duty) this.dons(b); else this.bares(b.x - 0.5, b.z + 0.43); }
  dons(b) { this.takes(); this.binds = wears(b, 'kettle_on'); }
  after(dt) {
    const { body: b, spear } = this; if (!b) return; this.binds?.(); if (!spear) return; if (this.duty) this.k = Math.min(1, this.k + dt / SPEAR.takes); const k = smooth(this.k), s = Math.sin(b.yaw), c = Math.cos(b.yaw), { foot, wall: [u, y, v], fist: on } = SPEAR; fist(P, b);
    P[0] = lerp(b.x + u * c + v * s, P[0], k); P[1] = lerp(y, P[1], k); P[2] = lerp(b.z - u * s + v * c, P[2], k); spear.stands(lerp(foot[0], on[0], k), lerp(foot[1], on[1], k), P);
  }
  lives() {
    const { body: b, me: { ctx: { hero, audio } } } = this; if (this.duty) { this.watches(); return; } b.look(null); const s = b.anim.still; if (!s || this.first !== 'gazes_out') return;
    const { was = 0 } = this, t = (this.was = s.t % s.clip.dur), d = Math.hypot(hero.x - b.x, hero.z - b.z); if (was < SIGHS.at && t >= SIGHS.at && d < SIGHS.near) audio.stuff?.('sigh', { dur: 1.1, gain: 0.2 * (1 - d / SIGHS.near), rate: 0.86, x: b.x - hero.x });
  }
  // The last thing of what he had to tell.
  hears(id) { if (!Object.values(MEETS[this.me.at.key].tells).includes(id)) return false; if (this.first === 'gazes_out') this.holds('gazes_kept', 1.6); return true; }
  gets() { this.here = false; this.duty = true; this.holds('gazes_duty'); if (!this.body) return; this.k = this.me.run.g.paused ? 1 : 0; this.dons(this.body); }
  *gives() { const { run, at } = this.me; yield 0.5; yield* run.marks.offers([thing('cle')], { x: at.x, z: at.z, high: 1.05 }); }
  dies(c) { this.unhands(); super.dies(c); this.body.putDown('lance'); this.leaves(); }
  unhands() { this.spear?.remove(); this.spear = null; }
  dispose() { this.unhands(); super.dispose(); }
}

export class Murmurer extends Soldier {
  constructor(me) {
    const { ctx } = me; super(me, DARK, null, 'murmurs_out'); this.high = 0.62; this.kneels = true; this.lull = 0.8; this.due = 0; for (let i = 0; i < 2; i++) ctx.audio.keep?.('murmur', VOICE.dur, 3);
  }
  get makes() { return 'murmurs'; }
  get sword() { const { run, ctx: { things } } = this.me; return (this.his ??= (!run.shared && SWORDS.find((id) => !things.has(id))) || SWORDS[0]); }
  has(b) {
    b.straps?.(ironOf(DARK)); const { hero, stage } = this.me.ctx; if (this.read !== undefined) { b.bring('letter', true); return; } this.bares(b.x - 0.74, b.z + 0.1);
    const arms = hero.body?.weapons, iron = arms?.meshes?.[this.sword], { material: m } = arms || {}; if (iron && stage.scene) stage.scene.add((this.iron = lying({ shape: () => iron, material: typeof m === 'function' ? m(this.sword) : m }, this.sword, b.x - 0.5, b.z + 0.34, -1.93, 1)));
  }
  lives(dt) {
    const { body: b } = this; b.look(null); if (this.here) { this.speaks(dt); return; }
    if (this.read > 0) { if ((this.read -= dt) <= 0) { b.anim.pose('murmurs_up', { loop: false, blend: 0.3 }); this.rises = 0; } return; }
    if (this.rises < SPENT.up) { this.rises += dt; if (this.rises >= SPENT.folds && this.folded !== true) { this.folded = true; b.bring(null); } if (this.rises >= SPENT.up) b.anim.pose(null, { blend: 0.3 }); return; }
    this.goes(dt, undefined, undefined, -1);
  }
  // One hears him before one sees him. The page has his voice too.
  speaks(dt) {
    const { body: b, me: { ctx: { hero, audio, ui } } } = this, x = b.x - hero.x, z = b.z - hero.z; if (this.quiet && ui.busy) return; this.quiet = false;
    if (this.song?.over) { this.song = null; this.lull = VOICE.breath[0] + Math.random() * (VOICE.breath[1] - VOICE.breath[0]); }
    if (this.song) { if ((this.due -= dt) <= 0) { this.due = VOICE.every; this.song.at(x, z); } } else if ((this.lull -= dt) <= 0 && Math.hypot(x, z) < VOICE.near) this.song = audio.sings?.('murmur', { dur: VOICE.dur, gain: VOICE.gain, rate: 0.95 + 0.08 * Math.random(), x, z }) || null;
  }
  page() { this.hush(0.5); this.quiet = true; return {}; }
  hush(fade) { this.song?.stop(fade); this.song = null; this.lull = 1.2; }
  // He leaves his arms where they are: they are for whoever has brought him the letter.
  gets() { this.hush(0.2); this.here = false; this.read = READS; this.holds('murmurs_kept'); this.body?.bring('letter', true); this.disarms(); this.takes(); }
  *gives() { const { run, at, ctx } = this.me; yield 0.6; yield* run.marks.offers([this.sword, HAT].filter((id, i) => !i || !ctx.things.has(id)).map((id) => thing(id)), { x: at.x - 0.4, z: at.z, high: 0.35 }); }
  disarms() { this.iron?.removeFromParent(); this.iron = null; }
  // The wall keeps him sitting.
  dies(c) {
    this.hush(0.05); const armed = this.here; if (this.rises === undefined) { this.bleeds(c); this.body.bring(null); this.holds('murmurs_dead', 0.4); } else super.dies(c); if (!armed) return; this.disarms(); this.body.putDown(this.sword); this.leaves();
  }
  dispose() { this.hush(0.1); this.disarms(); super.dispose(); }
}
const P = new Float32Array(3);
