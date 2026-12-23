import { WAY } from '../data/weapons.js';

// How he fights, as somebody who had only watched him would tell it. It stays in his body when he dies, and whoever meets that body meets this (ai/precedent.js).
//   ways    which way his blows go: shares, 1 for all of them together        load   the share he draws all the way back
//   step    side steps for each blow                                         parry  parries for each blow
//   rush    0 he waits for them, 1 he does not leave them a breath
const HOLDS = 24, KEEPS = 0.985;                                               // how many blows it takes to know somebody; how slowly the old ones are forgotten
const SLOW = 0.3, FAST = 1.05;                                                 // blows per second with somebody in front of him
const round = (v) => Math.round(v * 100) / 100, clamp = (v) => Math.max(0, Math.min(1, v));

export class Manner {
  constructor() { this.reset(); }
  reset() { this.ways = {}; this.n = 0; this.loads = 0; this.steps = 0; this.parries = 0; this.time = 0; }
  // Another life goes over the old one: what he did long ago counts for less.
  fade() { for (const k in this.ways) this.ways[k] *= KEEPS; for (const k of ['n', 'loads', 'steps', 'parries', 'time']) this[k] *= KEEPS; }
  blow(clip, loaded) { const w = WAY[clip]; if (!w) return; this.fade(); this.ways[w] = (this.ways[w] || 0) + 1; this.n++; if (loaded) this.loads++; }
  aside() { this.steps++; }
  guard() { this.parries++; }
  // Seconds with one of them within reach.
  near(dt) { this.time += dt; }

  // What is left of it. Null when he has not fought enough to have a way of his own.
  sum() {
    const n = this.n; if (n < 4) return null; const ways = {}; let s = 0; for (const k in this.ways) s += this.ways[k];
    for (const k in this.ways) { const v = round(this.ways[k] / s); if (v >= 0.04) ways[k] = v; }
    return { ways, load: round(this.loads / n), step: round(Math.min(1.5, this.steps / n)), parry: round(Math.min(1.5, this.parries / n)), rush: round(clamp((n / Math.max(this.time, 1) - SLOW) / (FAST - SLOW))), sure: round(clamp(n / HOLDS)) };
  }
}

// Read back from a save: numbers where there should be numbers, or nothing.
export function cleanManner(m) {
  if (!m || typeof m !== 'object' || !m.ways || typeof m.ways !== 'object') return null;
  const num = (v, most = 1) => (Number.isFinite(v) ? Math.max(0, Math.min(most, v)) : 0), ways = {}; for (const w of new Set(Object.values(WAY))) { const v = num(m.ways[w]); if (v > 0) ways[w] = v; }
  return Object.keys(ways).length ? { ways, load: num(m.load), step: num(m.step, 1.5), parry: num(m.parry, 1.5), rush: num(m.rush), sure: num(m.sure) } : null;
}
