// How much paint this phone can carry. Fed with the time between two pictures, answers with a level.
// Down fast (two seconds at most), up slowly, only while the picture is black between two places, and never twice into the same wall. A step down that brings nothing is given back:
// the brake is then elsewhere (battery saver, a frame that is only allowed 30 pictures a second), and paint is not the price of it.
import { LEVELS } from '../pc/screen.js';
export { LEVELS };
const WINDOW = 500, SIXTY = 1000 / 60, SLOW = 1.104, FAST = 1.044, KEY = 'the-veil.pace';        // milliseconds; parts of the time a picture should take

export class Pace {
  constructor(level = 0, last = LEVELS.length - 1) {
    this.level = Math.min(Math.max(level | 0, 0), last); this.last = last;
    this.ring = new Float64Array(90); this.n = 0; this.sum = 0; this.hold = 1500; this.mean = 0;
    this.bad = 0; this.good = 0; this.wait = 20000; this.trial = null; this.given = 0; this.deaf = 0; this.long = 0; this.ready = false; this.period = SIXTY; this.vain = 0;
  }
  // What comes right after a new place, a return to the page or a new size says nothing about the phone.
  rest(ms = 700) { this.hold = Math.max(this.hold, ms); this.n = 0; this.sum = 0; }
  // Another place, seen by nobody yet: the moment to try better paint. True when the level has changed.
  turn() { if (!this.ready || this.level < 1) return false; this.ready = false; this.trial = { up: true }; return this.go(this.level - 1); }
  // ms between two pictures. Returns true when the level has changed.
  tick(ms) {
    if (!(ms > 0)) return false;
    if (this.hold > 0) { this.hold -= Math.min(ms, 100); return false; }
    if (ms <= 250) this.long = 0; else if (++this.long < 4) { this.n = 0; this.sum = 0; return false; }      // one very long picture: something else happened
    this.ring[this.n++] = ms; this.sum += ms;
    if (this.sum < WINDOW && this.n < 90) return false;
    // The two or three longest pictures are accidents, not the pace.
    const a = this.ring.subarray(0, this.n).sort(), k = Math.max(3, Math.ceil(this.n * 0.9)); let s = 0, m = Math.min(k, this.n);
    for (let i = 0; i < m; i++) s += a[i];
    const mean = this.mean = s / m, span = this.sum; this.n = 0; this.sum = 0;
    return this.judge(mean, span);
  }
  // What a picture may last at this level: what the glass asks for, as long as there is paint to give for it (LEVELS, chase). Below that only sixty pictures a second are worth less paint.
  asked(level) { return LEVELS[level]?.chase ? Math.min(this.period, SIXTY) : SIXTY; }
  judge(mean, span) {
    const t = this.trial, slow = this.asked(this.level + 1) * SLOW, fast = this.asked(this.level) * FAST;
    if (t && !t.up && this.level < this.last && this.asked(this.level) < SIXTY && !LEVELS[this.level + 1].chase && mean > this.period * SLOW && mean > t.mean * 0.93) { if (++this.vain >= 2) { this.vain = 0; return this.back(t); } } else this.vain = 0;      // everything the glass could get was given, for nothing
    if (mean > slow) { this.bad++; this.good = 0; } else if (mean < fast) { this.good += span; this.bad = 0; } else { this.bad = 0; this.good = 0; }
    if (this.deaf > 0) { this.deaf -= span; if (this.deaf > 0) { this.bad = 0; return false; } }
    if (t && t.up) {                                                       // a step up: it holds, or it is taken back and waits three times longer
      if (this.bad >= 1) { this.trial = null; this.wait = Math.min(this.wait * 3, 600000); return this.go(this.level + 1); }
      if (this.good > 4000) this.trial = null;
      return false;
    }
    if (this.bad >= 2 && this.level < this.last) { if (!t) this.trial = { from: this.level, mean }; return this.go(this.level + (mean > 30 ? 2 : 1)); }
    if (this.bad >= 2 && t && mean > t.mean * 0.93) return this.back(t);    // all the way down and nothing gained
    if (this.good > 3000 && t) this.trial = null;                          // the step down was the right one
    this.ready = this.good > this.wait && this.level > 0;
    return false;
  }
  back(t) { this.trial = null; this.deaf = ++this.given > 1 ? Infinity : 60000; return this.go(t.from); }
  go(level) { this.level = Math.min(Math.max(level, 0), this.last); this.bad = 0; this.good = 0; this.n = 0; this.sum = 0; this.hold = 250; return true; }
}

// Beyond this many pictures a second the fight would go by steps so short that a blow would not reach quite as far (tests/desktop.test.js): one picture in two there, 120 on a glass of 240.
const FASTEST = 185;
// Every picture the glass can show, or sixty a second when he asks for that: then as regularly as the glass allows.
export class Beat {
  constructor(most = Infinity) { this.most = most; this.ring = new Float64Array(24); this.n = 0; this.period = SIXTY; this.hz = 60; this.ratio = 1; this.acc = 1; this.last = 0; }
  limit(most) { this.most = most; this.set(); }
  set() { this.ratio = this.hz < this.most * 1.3 ? 1 / Math.ceil(this.hz / FASTEST) : this.most / [90, 100, 120, 144, 165, 180, 200, 240, 280, 300, 360, 480].reduce((a, b) => (Math.abs(b - this.hz) < Math.abs(a - this.hz) ? b : a)); }
  get step() { return this.period / this.ratio; }                          // milliseconds between two pictures, when the machine keeps up
  // now: time given by the browser. Returns true when a picture is due.
  due(now) {
    const d = now - this.last; this.last = now;
    if (d > 1 && d < 60) { this.ring[this.n++] = d; if (this.n === 24) { this.n = 0; this.ring.sort(); this.period = this.ring[5]; this.hz = 1000 / this.period; this.set(); } }
    this.acc += this.ratio;
    if (this.acc < 0.999) return false;
    this.acc = Math.min(this.acc - 1, 0.999); return true;
  }
}

// The level is remembered from one visit to the next. Everything here may be refused.
export function remembered() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Date.now() - v.at < 30 * 864e5 && Number.isInteger(v.level) ? Math.min(Math.max(v.level, 0), LEVELS.length - 1) : 0; } catch { return 0; } }
export function remember(level) { try { localStorage.setItem(KEY, JSON.stringify({ level, at: Date.now() })); } catch { /* nothing is remembered */ } }
