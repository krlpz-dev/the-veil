import { air, onFloor } from '../world/collide.js';
import { covered } from '../world/meets.js';

// Flat stones beside the ways out, with one stroke of chalk for each of those who wait behind them: a man goes ahead and counts them (teller.js). A stone with nothing on it: nobody is there.
// All of them are counted, also those who lie among the dead and those who come later. What the void sends after him is not: nobody could have seen it coming.
const MOST = 12, BACK = [2.3, 2.8, 1.8, 3.4, 4.1], ASIDE = [0.95, 1.2, 0.72, 1.5], FREE = 0.42, HALF = 0.5, FOOT = 0.25, SEEN = 0.05;      // as many strokes as a stone holds (tools/env_sprites.py, slate_0 .. slate_12); metres: how far before the way out it lies, and how far from the middle of the way; the room round it, half its width, half its depth; and how much chalk shows in the dark

export class Strokes {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.reset(); }
  reset() { this.on = false; this.leaves(); }
  leaves() { for (const s of this.list) s.sprite?.remove(); this.list = []; this.due = []; }
  dispose() { this.leaves(); }
  // He has gone: from the next place on he has been there before.
  follows() { this.on = true; }

  enter(build) {
    this.leaves(); if (!this.on) return; this.level = this.run.regard.level;
    for (const exit of (build.exits || []).filter((e) => !e.trail)) { const n = this.awaits(exit), p = n === null ? null : beside(build, exit, this.ctx.world, this.list); if (p) this.list.push({ exit, ...p, n, sprite: null }); }
    for (const s of this.list) this.draws(s);
  }
  // How many wait behind this way out, as things stand: those who only sleep do not count. null: nobody knows what is there.
  awaits(exit) {
    const { run, ctx: { kit } } = this, next = kit.nextNode(run.plan, exit); if (!next) return null; const b = kit.generateZone(run.meets.locks(kit.ripe(next, run.regard.level)), run.world); return (b.spawns || []).filter((s) => !s.still).length;
  }
  draws(s) { s.sprite?.remove(); s.sprite = this.ctx.stage.sprite?.(`slate_${Math.min(MOST, s.n)}`, s.x, s.z, { own: SEEN }) || null; }
  // The longer it looks at him, the more of them there are (regard.js): then the stones say so too, one after the other, and never while he fights.
  update() {
    if (!this.list.length || !this.run.playing || this.ctx.director.engaged > 0) return; const { level } = this.run.regard; if (level !== this.level) { this.level = level; this.due = [...this.list]; }
    const s = this.due.shift(); if (!s) return; const n = this.awaits(s.exit); if (n !== null && n !== s.n) { s.n = n; this.draws(s); }
  }
}

// Beside the way, a few steps before it ends: on firm ground, where nothing stands on it or in front of it.
export function beside(build, exit, world, others = []) {
  const lane = build.lanes.reduce((a, l) => (off(l, exit) < off(a, exit) ? l : a)); let worst = null;
  for (const tight of [1, 0.6]) for (const back of BACK) { const q = before(lane, exit, back); for (const out of ASIDE) for (const k of [1, -1]) {
    const x = q.x + q.nx * out * k, z = q.z + q.nz * out * k; if ([[0, 0], [HALF, 0], [-HALF, 0], [0, FOOT], [0, -FOOT]].some(([a, b]) => !onFloor(x + a, z + b, world))) continue; const p = { x, z }; worst ||= p;
    if (air(x - HALF * 0.6, z, x + HALF * 0.6, z, world, 0) > FREE * tight && !covered(build, x, z) && !others.some((o) => Math.hypot(o.x - x, o.z - z) < 1.5) && !(build.props || []).some((o) => o.flat !== false && Math.hypot(o.x - x, o.z - z) < 0.7 * tight)) return p;
  } }
  return worst;
}
const off = (l, e) => l.reduce((a, [x, z]) => Math.min(a, Math.hypot(x - e.x, z - e.z)), 99);
// The point of the way that is so far from there, and the direction across it. The way itself goes on a little behind the exit.
function before(lane, e, back) {
  let i = lane.length - 1, left = back; for (let k = i - 1, d = Math.hypot(lane[i][0] - e.x, lane[i][1] - e.z); k > 0; k--) { const f = Math.hypot(lane[k][0] - e.x, lane[k][1] - e.z); if (f < d) { d = f; i = k; } else if (f > d + 3) break; }
  while (i > 0) { const [x1, z1] = lane[i], [x0, z0] = lane[i - 1], l = Math.hypot(x1 - x0, z1 - z0) || 1e-6; if (l >= left || i === 1) { const u = Math.min(1, left / l), tx = (x1 - x0) / l, tz = (z1 - z0) / l; return { x: x1 + (x0 - x1) * u, z: z1 + (z0 - z1) * u, nx: tz, nz: -tx }; } left -= l; i--; }
  const [x, z] = lane[0]; return { x, z, nx: 1, nz: 0 };
}
