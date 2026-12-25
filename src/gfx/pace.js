// How much paint this phone can carry. Fed with the time between two pictures, answers with a level.
// Down fast (two seconds at most), up slowly, only while the picture is black between two places, and never twice into the same wall. A step down that brings nothing is given back:
// the brake is then elsewhere (battery saver, a frame that is only allowed 30 pictures a second), and paint is not the price of it.
export const LEVELS = [
  { width: 1, out: 2, cast: 1, mist: true, air: 6 },            // as it was painted. air: how many times one looks into the fog on the way to the ground, wet: whether the puddles show what stands there (gfx/fine.js)
  { width: 1, out: 1.5, cast: 1, mist: true, air: 6 },          // the same painting, laid on fewer pixels of the screen
  { width: 0.9, out: 1.4, cast: 1, mist: true, air: 5 },
  { width: 0.8, out: 1.25, cast: 1, mist: true, air: 5, wet: false },
  { width: 0.7, out: 1.1, cast: 2, mist: false, air: 4, wet: false },         // cast: the moving shadows are drawn one picture in two, and tremble a little under those who walk
  { width: 0.6, out: 1, cast: 2, mist: false, air: 3, wet: false },
];
const WINDOW = 500, SLOW = 18.4, FAST = 17.4, KEY = 'the-veil.pace';        // milliseconds

export class Pace {
  constructor(level = 0, last = LEVELS.length - 1) {
    this.level = Math.min(Math.max(level | 0, 0), last); this.last = last;
    this.ring = new Float64Array(90); this.n = 0; this.sum = 0; this.hold = 1500; this.mean = 0;
    this.bad = 0; this.good = 0; this.wait = 20000; this.trial = null; this.given = 0; this.deaf = 0; this.long = 0; this.ready = false;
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
  judge(mean, span) {
    const t = this.trial;
    if (mean > SLOW) { this.bad++; this.good = 0; } else if (mean < FAST) { this.good += span; this.bad = 0; } else { this.bad = 0; this.good = 0; }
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

// The screens that refresh 90, 120, 144 times a second would only heat the phone: 60 pictures a second, 75 at most, as regularly as the screen allows.
export class Beat {
  constructor() { this.ring = new Float64Array(24); this.n = 0; this.period = 16.7; this.ratio = 1; this.acc = 1; this.last = 0; this.seen = 0; }
  // now: time given by the browser. Returns true when a picture is due.
  due(now) {
    const d = now - this.last; this.last = now;
    if (d > 1 && d < 60) {
      this.ring[this.n++] = d;
      if (this.n === 24) { this.n = 0; this.ring.sort(); this.period = this.ring[5]; const hz = 1000 / this.period; this.hz = hz; this.ratio = hz < 80 ? 1 : 60 / [90, 120, 144, 165, 240].reduce((a, b) => (Math.abs(b - hz) < Math.abs(a - hz) ? b : a)); }
    }
    this.acc += this.ratio;
    if (this.acc < 0.999) return false;
    this.acc = Math.min(this.acc - 1, 0.999); return true;
  }
}

// The level is remembered from one visit to the next. Everything here may be refused.
export function remembered() { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && Date.now() - v.at < 30 * 864e5 && Number.isInteger(v.level) ? Math.min(Math.max(v.level, 0), LEVELS.length - 1) : 0; } catch { return 0; } }
export function remember(level) { try { localStorage.setItem(KEY, JSON.stringify({ level, at: Date.now() })); } catch { /* nothing is remembered */ } }
