import { WAY } from '../data/weapons.js';

// What his hand does without asking him. He does not count. Something else does, and it tells those it sends.
//   ways    how often each way of striking has touched somebody since he woke; the old blows fade
//   known   the ways that those who hunt him now have already seen, the last one first
const FADE = 0.96, ENOUGH = 7, OFTEN = [0.42, 0.3], TWICE = 2;

export class Habit {
  constructor() { this.reset(); }
  reset() { this.ways = {}; this.n = 0; this.known = []; this.seen = {}; this.last = null; }
  // One more blow has gone in. A blow that opens three bodies is one blow.
  add(way, strike = null) { if (!way || (strike && strike === this.last)) return false; this.last = strike; for (const k in this.ways) this.ways[k] *= FADE; this.ways[way] = (this.ways[way] || 0) + 1; this.n++; return true; }
  share(way) { let s = 0; for (const k in this.ways) s += this.ways[k]; return s > 0 ? (this.ways[way] || 0) / s : 0; }
  // What he does most, if there is such a thing.
  most(n) { return this.n < ENOUGH ? [] : Object.keys(this.ways).sort((a, b) => this.ways[b] - this.ways[a]).slice(0, n).filter((w, i) => this.share(w) >= OFTEN[Math.min(i, 1)]); }

  // Others are on their way. They have been told.
  tell(n) { this.known = this.most(n); this.seen = {}; }
  // It has gone in twice the same way in front of them: they will not be opened a third time like that. They only have so much room for it.
  learn(way, n) { if (!way || this.known.includes(way) || (this.seen[way] = (this.seen[way] || 0) + 1) < TWICE) return false; this.known.unshift(way); if (this.known.length > n) this.seen[this.known.pop()] = 0; return true; }
  knows(clip) { return this.known.includes(WAY[clip]); }
}
