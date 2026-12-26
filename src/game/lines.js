import { SIGHTS, DEEPER, FORMER, REMAINS, BOOK, BOSSES } from '../data/texts.js';

// The few sentences of a run. One at a time, never twice in a row, and most of the time none at all: a place says nothing when one comes in.
// What speaks is what somebody left there. One stands before it, nobody is left to fight, and one line comes.
const NEAR = 4.2, SPEAKS = 0.8; // metres; how often the thing one stands before says something

export class Lines {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.last = ''; this.bag = {}; this.since = 99; this.busy = 0; this.thing = null; this.named = new WeakSet(); this.known = new Set(); }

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
    this.known.clear();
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

  // One kill in five leaves something to the eye. Never two in twenty-five seconds.
  remains(type) {
    const list = REMAINS[type];
    if (!list || this.since < 25) return;
    const sure = type === 'precedent';
    if (!sure && !this.run.rng.chance(0.2)) return;
    if (this.say(this.pick('r:' + type, list), 2.2)) this.since = 0;
  }

  // Somebody sits there, and he has your clothes on.
  former(e) { const s = e.spawn; if (s.own) return; const k = s.buried ? 'grave' : s.void ? 'void' : this.run.node.same ? 'here' : 'else'; return this.say(this.pick('f:' + k, FORMER[k]), 2.8, 'low', 3); }

  // One of those who bar the road stands up: his name, once, and nothing else is said meanwhile. Not the one who has his own face of today (run.haunt), nor one whose painting has already said it in this place (known), nor one that others were already fighting when this phone came in.
  names(e) {
    const line = BOSSES[e.type]; if (!line || e.spawn?.own || this.named.has(e)) return; this.named.add(e); if (this.known.has(e.type) || (e.strings && e.hp < e.maxHp)) return;
    this.ctx.ui.announce(BOOK.foes[e.type].name, line); this.busy = 3.2; this.weight = 9;
  }

  update(dt) { this.since += dt; if (this.busy > 0) this.busy -= dt; }
}
