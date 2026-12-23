import { SIGHTS, DEEPER, FORMER, REMAINS, WEAPONS as WORDS } from '../data/texts.en.js';

// The few sentences of a run. One at a time, never twice in a row, and most of the time none at all: a place says nothing when one comes in.
// What speaks is what somebody left there. One stands before it, nobody is left to fight, and one line comes.
const NEAR = 4.2, SPEAKS = 0.8; // metres; how often the thing one stands before says something

export class Lines {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.last = ''; this.bag = {}; this.since = 99; this.busy = 0; this.thing = null; }

  // Draws from a shuffled bag, so that a sentence only comes back once the others have been heard.
  pick(key, list) {
    if (!this.bag[key]?.length) this.bag[key] = this.run.rng.shuffle(list);
    const bag = this.bag[key], i = Math.max(0, bag.findIndex((t) => t !== this.last));
    return (this.last = bag.splice(i, 1)[0]);
  }

  say(text, dur = 2.6, where = 'low', weight = 1) {
    if (!text || (this.busy > 0 && weight <= this.weight)) return false;
    this.busy = dur + 0.4; this.weight = weight;
    this.ctx.ui.whisper(text, { dur, where });
    return true;
  }

  // What stands in this place, and whether it will speak this time.
  enter(build) {
    const key = `${build.biome}_${build.scene}`, list = SIGHTS[key]?.lines;
    this.thing = build.landmark && list?.length && this.run.rng.chance(SPEAKS) ? { key, list, x: build.landmark.x, z: build.landmark.z } : null;
  }
  look(hero, calm) {
    const s = this.thing; if (!s || !calm || this.busy > 0 || Math.hypot(hero.x - s.x, hero.z - s.z) > NEAR) return;
    this.thing = null; this.say(this.pick(s.key, s.list), 3);
  }
  deeper(depth) { this.say(DEEPER[Math.min(depth, DEEPER.length) - 1] || DEEPER[0], 3.2, 'low', 5); }
  // A fire speaks once one sits by it: of whoever sat there before, or of itself.
  fire() { const camp = `feu_${this.ctx.build.camp}`, key = SIGHTS[camp]?.lines.length && this.run.rng.chance(0.65) ? camp : 'feu'; this.say(this.pick(key, SIGHTS[key].lines), 3.2, 'low', 2); }

  // The first time a weapon kills the way it wants to: its secret, once in a life.
  truth(weapon) {
    const { meta } = this.ctx;
    if (meta.truths.includes(weapon)) return false;
    this.run.g.remember(this.ctx.kit.meta.knowTruth, weapon);
    this.say(WORDS[weapon].truth, 2.6, 'low', 3);
    this.since = 0;
    return true;
  }

  // One kill in five leaves something to the eye. Never two in twenty-five seconds.
  remains(type) {
    const list = REMAINS[type];
    if (!list || this.since < 25) return;
    const sure = type === 'precedent';
    if (!sure && !this.run.rng.chance(0.2)) return;
    if (this.say(this.pick('r:' + type, list), 2.2)) this.since = 0;
  }

  // Somebody sits there, and he has your clothes on.
  former(e) { const s = e.spawn; if (s.own) return; const k = s.void ? 'void' : this.run.node.same ? 'here' : 'else'; this.say(this.pick('f:' + k, FORMER[k]), 2.8, 'low', 3); }

  update(dt) { this.since += dt; if (this.busy > 0) this.busy -= dt; }
}
