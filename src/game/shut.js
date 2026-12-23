import { RELICS } from '../data/relics.js';
import { hash, makeRng } from '../core/rng.js';
import { Someone, none } from './someone.js';
import { offer } from './loot.js';
import { BAG, thing } from './things.js';

// What is shut, and somebody who is inside, or behind it. The thing itself is all one sees of him from the way (marks.meet.door). The rest is as in strangers.js.
class Shut {
  constructor(me) { const { id, x, z, flip, s = 1 } = me.at.door; this.me = me; this.x = x; this.z = z; this.kneels = false; this.here = true; this.gone = false; this.next = 1.4; this.sprite = me.ctx.stage.sprite?.(id, x, z, { s, flip }) || { ...none }; }
  // How loud something is that comes from there: 0, he does not hear it.
  near(far) { const { hero } = this.me.ctx, d = Math.hypot(hero.x - this.me.at.x, hero.z - this.me.at.z); return d < far ? (1 - d / far) ** 0.8 : 0; }
  sound(name, o) { const { audio, hero } = this.me.ctx; audio.stuff?.(name, { ...o, x: this.x - hero.x }); }
  update() {}
  struck() { return false; }
  dispose() { this.sprite.remove(); }
}

// A carriage whose curtains are closed. Somebody coughs in there, until he has something for it.
const COUGHS = [5, 4], BARKS = [0.04, 0.36, 0.62], ASKS = 10;                  // seconds between two times, at least, and how many more; when his chest jumps, each time; metres: from there one hears him
export class Coach extends Shut {
  constructor(me) { super(me); this.high = 1.3; this.t = 9; me.ctx.audio.keep?.('cough', 1, 3); }
  update(dt) {
    this.t += dt; let k = 0; for (const b of BARKS) if (this.t > b) k += Math.exp(-(this.t - b) * 13) * Math.sin((this.t - b) * 52); this.sprite.x = this.x + 0.012 * k; if (!this.here || (this.next -= dt) > 0) return;
    this.next = COUGHS[0] + Math.random() * COUGHS[1]; const loud = this.near(ASKS); if (!loud) return; this.t = 0; this.sound('cough', { dur: 0.95 + Math.random() * 0.25, gain: 0.55 * loud, rate: 0.92 + Math.random() * 0.12 });
  }
  // Whoever has no herbs can only walk on, and come back.
  page() { return this.me.ctx.things.has('herbs') ? null : { ways: ['no'] }; }
  stays(how) { return how === 'no'; }
  turns() { this.here = false; }
  *ends() { const { run, ctx } = this.me; ctx.things.lose('herbs'); run.boons.lucky(); yield 0.4; }
}

// A mirror under a black sheet, and something breathes in through it. Under the sheet there is what will be left of him, and the iron in it is real. Whoever takes the sheet will not know.
const BREATH = [1.9, 1.7], CLOSE = 5.5;                                        // seconds: in, out; metres: from there one hears it
export class Glass extends Shut {
  constructor(me) { super(me); this.high = 1.2; this.out = false; const { audio } = me.ctx; audio.keep?.('breath', 1.5, 2); }
  update(dt) { if (!this.here || (this.next -= dt) > 0) return; this.next = BREATH[this.out ? 1 : 0]; const loud = this.near(CLOSE); if (loud) this.sound('breath', this.out ? { dur: 1.6, gain: 0.22 * loud, rate: 0.72 } : { dur: 1.5, gain: 0.3 * loud, rate: 1 }); this.out = !this.out; }
  turns(how) { this.here = false; this.sprite.id = how === 'yes' ? 'glass_fallen' : 'glass'; if (!this.me.mark?.mine) this.sound('cloth', { dur: 1.1, gain: 0.4, rate: 0.6 }); }
  *ends(how) {
    const { run, at, ctx } = this.me, { things } = ctx; if (how === 'yes') { const id = ['epee', 'or'].find((q) => !things.has(q)); if (id) { run.offered.add(id); yield* run.marks.offers([thing(id)], { x: at.x, z: at.z, high: 1 }); } return; }
    // On his shoulders at once. What was there goes where there is room for it.
    const { cape } = things.at; if (cape && !BAG.some((p) => !things.at[p])) run.marks.left([things.drops('cape')]); run.marks.puts(thing('sheet')); const p = things.where(things.of('sheet')); if (p && p !== 'cape') things.move(p, 'cape'); yield 0.5;
  }
}

// A wall somebody has just built, and three knocks behind it. When it is opened, whoever is there comes out: as he was, or as they all are. When he only gets an answer, he pushes out what he had kept.
const KNOCKS = [4, 2], GAP = 0.42, FAR = 11, FLAT = ['aiguille', 'alliance', 'clou', 'page', 'meche', 'dent'], STEPS = 1.5, PUSHED = [6, 7], KEPT = [4, 5];      // seconds; metres; what goes under a stone; seconds until he is out of the hole; coins, at least and how many more: what is pushed out when there is nothing else, and what he has on him
const GOES = 4;                                                                // seconds the others look at him before he goes
const FREED = { hair: 'hair_mane', beard: 'beard', top: 'shirt', legs: 'rags', cape: null, dyes: { hair: [2.1, 1.9, 1.75], skin: [1.25, 1.28, 1.32], shirt: [0.9, 0.88, 0.86], legs: [0.95, 0.92, 0.9] } };
// He has been in there for some days. His eyes do not know the light any more.
class Freed extends Someone {
  constructor(me, z) { super(Object.create(me, { at: { value: { ...me.at, z, yaw: 0 } } }), FREED, null, null); this.to = me.at.z + 0.35; this.t = 0; }
  stands(b) { b.fade(1); b.anim.loco(0, b.yaw); }
  lives(dt) {
    const b = this.body; if (this.leaves) { this.goes(dt); return; } this.t += dt; b.fade(Math.max(0, 1 - this.t / 0.9)); const left = this.to - b.z; if (left > 0.02) { b.z += Math.min(left, 0.75 * dt); b.anim.loco(0.75, b.yaw); return; } b.anim.loco(0, b.yaw); this.watches();
  }
  struck(c) { return this.t > 0.9 && super.struck(c); }
}
export class Walled extends Shut {
  constructor(me) { super(me); this.high = 1.25; const r = (this.dice = makeRng(hash(me.build.seed ?? 1, 331))); this.alive = r.chance(0.5); this.nid = 'met'; }
  get body() { return this.one?.body; }
  get dead() { return !!this.one?.dead; }
  update(dt) {
    if (this.one) { if (this.waits > 0 && (this.waits -= dt) <= 0) this.one.leaves = true; this.one.update(dt); return; } if (!this.here || (this.next -= dt) > 0) return; this.next = KNOCKS[0] + Math.random() * KNOCKS[1]; const loud = this.near(FAR); if (!loud) return; const { run, at, ctx } = this.me;
    run.co.run((function* (it) { for (let i = 0; i < 3 && it.here; i++) { it.sound('knock', { dur: 0.22, gain: 0.6 * loud, rate: 0.62 }); ctx.stage.fx.dust({ x: at.x + (Math.random() - 0.5) * 0.7, y: 0.7 + Math.random() * 0.6, z: it.z + 0.1 }, 0.14, 2); yield GAP; } })(this));
  }
  // What there is under the wall is known before he answers: the painting shows it.
  page() { const { things } = this.me.ctx, { run } = this.me; if (this.gift === undefined) { const l = FLAT.filter((id) => RELICS[id] && !run.offered.has(id) && !things.has(id)); this.gift = l.length ? run.rng.pick(l) : null; } return { gift: this.gift ? `plate_${this.gift}` : 'large/purse' }; }
  turns(how) { this.here = false; if (how !== 'yes') return; this.sprite.id = 'walled_open'; this.me.ctx.stage.fx.dust({ x: this.me.at.x, y: 0.4, z: this.z + 0.3 }, 0.8, 12); if (!this.me.mark?.mine) for (const [name, rate] of [['knock', 0.5], ['earth', 0.7]]) this.sound(name, { dur: 0.6, gain: 0.8, rate }); }
  *ends(how) {
    const { run, at } = this.me, p = { x: at.x, z: at.z }; if (how === 'yes') {
      this.comes(); if (!this.alive) { yield 0.2; return; } yield STEPS; if (!this.one || this.dead) return; yield* run.marks.gives({ coins: KEPT[0] + Math.floor(run.rng.next() * KEPT[1]) }, p); yield 0.7; if (!this.dead) yield* run.marks.offers(offer(run, 1, { weapon: 0.55 }), { ...p, high: 1.05 }); this.one.leaves = true; return;
    }
    yield 0.25; if (this.gift) { run.offered.add(this.gift); yield* run.marks.offers([thing(this.gift)], { ...p, high: 0.12 }); } else { yield* run.marks.gives({ coins: PUSHED[0] + Math.floor(run.rng.next() * PUSHED[1]) }, p); yield 0.4; }
  }
  // One of the others has opened it. Whoever comes out has given him what he had.
  sinks() { if (this.me.how !== 'yes') return; this.comes(); this.waits = GOES; }
  comes() {
    if (this.came) return; this.came = true; const { ctx, at } = this.me, { director, net } = ctx, z = this.z + 0.14; if (this.alive) { this.one = new Freed(this.me, z); return; }
    if (net?.busy && !net.leads) return; const e = director.add({ type: 'ancien', x: at.x, z: z + 0.1, yaw: 0, group: 'wall', trigger: 'sight', has: 'walled' }); director.cleared = false; e?.emerge?.();
  }
  struck(c) { return !!this.one?.struck(c); }
  dispose() { super.dispose(); this.one?.dispose(); this.one = null; }
}
