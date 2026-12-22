import { PLACES, REMAINS, WEAPONS as WORDS } from '../data/texts.en.js';

// The first words after having looked into the pupil. Once, twice, and from then on.
const DEEPER = [PLACES.silence[1], PLACES.ruines[2], PLACES.cour[2]];

// What a sentence names has to be there: [its word, where it may be said, the place it was written for].
const has = (re) => (b) => b.props.some((p) => re.test(p.id)), scene = (id) => (b) => b.scene === id, NEVER = () => false;
const NAMED = [
  [/lantern/, has(/^lantern/), NEVER],
  [/dog was tied/, has(/^(fence|stakes|cart|well|door)/), NEVER],
  [/laid for six/, scene('table'), scene('table')],
  [/^Knees/, has(/^(statue|stele|altar|head|hand|plaque)/), scene('autel')],
  [/^Every door/, () => true, scene('maison')],
  [/no bell/, (b) => !has(/^bell/)(b), NEVER],
  [/banners/, has(/^banner/), NEVER],
  [/all standing/, has(/^stand_/), scene('audience')],
  [/kept your place/, () => true, scene('banquet')],
  [/two bowls/, (b) => b.props.filter((p) => p.id === 'bowls').length === 1, NEVER],
];
// 0: it would be a lie here. 1: it may be said. 2: it is about this very place.
export function suits(text, build) {
  const n = build && NAMED.find((q) => q[0].test(text));
  return !n ? 1 : n[2](build) ? 2 : n[1](build) ? 1 : 0;
}

// The few sentences of a run. One at a time, never twice in a row, and most of the time none at all.
export class Lines {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.last = ''; this.bag = {}; this.since = 99; this.busy = 0; this.sincePlace = 1; }

  // Draws from a shuffled bag, so that a sentence only comes back once the others that could be said have been heard.
  best(key, build) {
    let t = '', most = 0;
    for (const s of this.bag[key] || []) { const v = s === this.last ? 0 : suits(s, build); if (v > most) { most = v; t = s; } }
    return t;
  }
  pick(key, list, build) {
    let t = this.best(key, build);
    if (!t) { this.bag[key] = this.run.rng.shuffle(list); t = this.best(key, build) || list[0]; }
    this.bag[key].splice(this.bag[key].indexOf(t), 1);
    return (this.last = t);
  }

  say(text, dur = 2.6, where = 'low', weight = 1) {
    if (this.busy > 0 && weight <= this.weight) return false;
    this.busy = dur + 0.4; this.weight = weight;
    this.ctx.ui.whisper(text, { dur, where });
    return true;
  }

  // About one place out of three speaks. The silent ones speak more: there is nothing else to hear. So does the gate of the castle, once a run.
  // A place that one of the sentences was written for says it, whatever happens there.
  place(build) {
    const k = build.kind, biome = build.biome, gate = k === 'feu' && biome === 'cour';
    if (k === 'boss' || (k === 'feu' && !gate) || this.busy > 0) return;       // the king has his own words; a fire speaks once one sits
    if (!this.bag[biome]) this.bag[biome] = this.run.rng.shuffle(PLACES[biome]);
    const own = suits(this.best(biome, build), build) > 1, key = k === 'silence' && !own ? 'silence' : biome;
    if (!this.run.rng.chance(own ? 0.95 : k === 'silence' || gate ? 0.75 : 0.34 + 0.22 * Math.min(this.sincePlace, 2))) { this.sincePlace++; return; }
    this.sincePlace = 0;
    this.say(this.pick(key, PLACES[key], build), 3);
  }
  deeper(depth) { this.say(DEEPER[Math.min(depth, DEEPER.length) - 1] || PLACES.silence[1], 3.2, 'low', 5); }
  fire() { this.say(this.pick('feu', PLACES.feu, this.ctx.build), 3.2, 'low', 2); }

  // The first time a weapon kills the way it wants to: its secret, once and for ever.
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

  update(dt) { this.since += dt; if (this.busy > 0) this.busy -= dt; }
}
