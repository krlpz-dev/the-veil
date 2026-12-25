import { WOLVES } from '../data/texts.js';
import { offer } from './loot.js';
import { named } from './things.js';

// A pack round something of the Void, in the snow (scene `loups`, src/world/scenes.foret.js). It has killed two of them and it is losing its blood. None of them minds him.
//   fight   they go for it one after the other (ai/meute.js), it strikes at whoever is nearest (ai/decharne.js)
//   won     it is down, and he has not struck one of them: they eat, they go, and no wolf comes at him any more in this life (`tame`)
//   alone   it has got rid of them, or he has done that for it: then there is only him
//   over    it is down and nobody of them is left, or they have gone away from him
// Whoever strikes a wolf has all of them after him (`angry`). Whoever strikes the tall one has it after him for a moment: the wolves do the rest.
// Several of them: who strikes whom is seen on every phone, and everything here follows from that. Who leaps next is said by the phone that moves the wolves.
const PAUSE = [0.5, 1.3], KEEPS = 1.6, SORE = 2.6, ARMS = 4.2, WANDERS = 3.4;                            // seconds between two leaps; how long it goes for the same wolf, and for whoever has struck it when he is that near (metres); metres it goes from where it was found
const THINGS = 3, HEARS = 9;                                                      // what it had on it; metres

export class Pack {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.wolves = []; this.state = 'none'; this.tame = false; const { bus } = this.ctx;
    this.off = [bus.on('hit', (e) => { if (e.attacker?.team === 'hero' && !e.result.corpse) this.struck(e.target); }), bus.on('kill', (e) => { if (this.at && (e.target === this.it || this.wolves.includes(e.target))) this.falls(e.target); })];
  }
  dispose() { for (const f of this.off) f(); this.leaves(); }
  reset() { this.tame = false; }
  leaves() { this.at = this.it = this.turn = this.meal = null; this.wolves = []; this.angry = this.heard = false; this.state = 'none'; }
  enter(build) {
    this.leaves(); const at = build.marks?.pack; if (!at) return; this.at = at; const { enemies } = this.ctx; this.it = enemies.find((e) => e.type === 'decharne') || null; this.wolves = enemies.filter((e) => e.spawn.pack && e.alive); this.state = 'fight'; this.wait = 1; this.prey = null; this.held = 0; this.sore = 0; this.pays();
    for (const e of [this.it, ...this.wolves]) if (e) e.eyesTo = 0.6;
  }
  get left() { return this.wolves.filter((e) => e.alive); }

  // Before they take their step: whom each of them is after.
  step(dt) {
    if (!this.at) return; this.held -= dt; this.sore -= dt; this.wait -= dt; this.pays(); if (this.state !== 'fight' || this.angry) return; const l = this.left.filter((e) => !e.strings && !(e.hold > 0));
    if (this.turn && !this.turn.alive) this.turn = null; if (!this.turn && this.wait <= 0 && l.length) this.turn = l.reduce((a, b) => ((b.leaptAt ?? -9) < (a.leaptAt ?? -9) ? b : a));
  }
  pays() {
    const { it } = this, l = this.left; if (!it) return; for (const e of this.wolves) e.rival = this.angry || !it.alive ? null : it; if (!it.alive) return;
    if (this.sore > 0 && it.aware) { it.rival = null; return; } if (this.held <= 0 || !this.prey?.alive) { this.held = KEEPS; this.prey = l.length ? l.reduce((a, b) => (far(it, b) < far(it, a) ? b : a)) : null; } it.rival = this.prey;
  }
  // It has leapt, or it could not.
  next(e) { if (this.turn !== e) return; this.turn = null; e.leaptAt = e.now; this.wait = e.rng.range(...PAUSE); }
  // It does not go after them into the wood.
  strays(e) { const { x, z } = this.at, p = e.against; return Math.hypot(e.x - x, e.z - z) > WANDERS && Math.hypot(p.x - x, p.z - z) > Math.hypot(e.x - x, e.z - z); }

  struck(e) {
    if (!this.at) return; if (e === this.it) { if (Math.min(...[this.ctx.hero, ...(this.ctx.net?.there || [])].map((h) => far(e, h))) < ARMS) this.sore = SORE; if (!e.strings) e.notice(); return; }
    if (this.angry || !this.wolves.includes(e)) return; this.angry = true; this.tame = false; this.turn = null; this.run.lines.say(WOLVES.angry, 2.8, 'low', 5); this.pays(); for (const o of this.wolves) if (o.alive && !o.strings) o.notice();
  }
  falls(e) {
    if (e === this.it) {
      this.pays(); this.run.marks.spoils(e, { on: offer(this.run, THINGS, { weapon: 0.35 }).map(named) }); const live = this.left.length; this.state = live && !this.angry ? 'won' : 'over'; if (this.state !== 'won') return;
      this.meal = e; this.tame = true; this.ctx.audio.stuff?.('howl', { dur: 3.4, gain: 0.5, rate: 1, ...this.ctx.director.from(e) }); this.run.lines.say(WOLVES.tame, 3.4, 'low', 5); return;
    }
    if (this.state !== 'fight' || this.left.length) return; this.state = 'alone'; this.pays(); if (this.angry && !this.it.strings) this.it.notice();
  }
  update() {
    if (this.state !== 'fight' || this.heard) return; const { hero } = this.ctx; if (Math.hypot(hero.x - this.at.x, hero.z - this.at.z) < HEARS) { this.heard = true; this.run.lines.say(WOLVES.line, 3.4, 'low', 4); }
  }
}
const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
