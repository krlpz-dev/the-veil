// Nothing that can be taken lies where one place ends: whoever goes for it would be gone before he has bent down.
//   ROOM      metres between the ring of a way out and whatever lies there: he can stand over it, and even go a step too far
//   near side what he reaches from where he comes in without walking through any way out. What lies behind one of them is lost to him as well
// It only depends on the place itself: it is the same for all of them.
export const ROOM = 1.2;
const DX = [1, 0, 1, -1, -1, 0, -1, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];          // as in world/flow.js
const HAND = 0.9, STEP = 0.25;                                                   // metres: how far from where he can stand something may lie; how closely the way to a better spot is looked at
const PULL = 2.4, FALLS = 3;                                                     // m/s; seconds: a corpse, or what it was holding, is drawn off a way out while it falls, and not for ever if something is in the way

const sq = (x, z) => x * x + z * z;
export const clear = (build, x, z, m = ROOM) => (build.exits || []).every((e) => sq(e.x - x, e.z - z) >= (e.r + m) * (e.r + m));

const known = new WeakMap();                                                     // world -> the cells of its near side
function side({ flow, build, world, run }) {
  let on = known.get(world); if (on) return on; on = new Uint8Array(flow.area.length); known.set(world, on); const from = run?.from || build.entry, stack = [];
  let first = -1, bd = 1e9; for (let k = 0; k < on.length; k++) if (flow.area[k] === flow.main) { const d = sq(flow.px[k] - from.x, flow.pz[k] - from.z); if (d < bd) { bd = d; first = k; } }
  if (first < 0) return on; on[first] = 1; stack.push(first);
  while (stack.length) { const c = stack.pop(); for (let q = 0; q < 8; q++) { const m = c + DX[q] + DZ[q] * flow.nx; if (!(flow.join[c] & (1 << q)) || on[m] || !clear(build, flow.px[m], flow.pz[m], 0)) continue; on[m] = 1; stack.push(m); } }
  return on;
}
// Can he stand near enough to it, and stay in this place? What nobody could reach in any case (across a gulf, up on a wall) is not for this file to judge.
export function within(ctx, x, z) {
  const { flow, build } = ctx; if (!build.exits?.length || !flow?.area) return true; if (!clear(build, x, z)) return false; const on = side(ctx); let lost = false;
  for (let k = 0; k < on.length; k++) if (flow.area[k] === flow.main && sq(flow.px[k] - x, flow.pz[k] - z) < HAND * HAND) { if (on[k]) return true; lost = true; } return !lost;
}
// The same for one cell of the map of the ground (world/flow.js), at once.
export const nearSide = (ctx) => (ctx.build.exits?.length ? side(ctx) : null);
// Where it lies instead: the nearest spot that will do, on the same side of the walls if there is one. The same point when it is good already.
export function inward(ctx, { x, z }) {
  if (within(ctx, x, z)) return { x, z }; const { flow, build } = ctx, on = side(ctx), all = [];
  for (let k = 0; k < on.length; k++) if (on[k] && clear(build, flow.px[k], flow.pz[k])) all.push({ x: flow.px[k], z: flow.pz[k], d: sq(flow.px[k] - x, flow.pz[k] - z) });
  if (!all.length) return { x, z }; all.sort((a, b) => a.d - b.d);
  const open = (p) => { const n = Math.ceil(Math.sqrt(p.d) / STEP); for (let i = 1; i < n; i++) if (!flow.ok[flow.cell(x + ((p.x - x) * i) / n, z + ((p.z - z) * i) / n)]) return false; return true; }, p = all.slice(0, 60).find(open) || all[0]; return { x: p.x, z: p.z };
}

// Those who guard a way out die in it. Their corpses, and what they were holding, are drawn off it while they fall: afterwards everything is where it can be taken.
export class Edges {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.seen = new WeakMap(); }
  update(dt) {
    const { build, enemies, hero } = this.ctx; if (!(dt > 0) || !build?.exits?.length) return;
    for (const e of enemies) { if (!e.alive && e.body?.rag && !e.def.beast) this.draws(e.body.rag, e.body, dt); this.irons(e, dt); } this.irons(hero, dt);
  }
  irons(e, dt) { for (const l of e.body?.loose || []) if (l.weapon && !l.piece.gone) this.draws(l.piece, l.piece, dt); }
  // o: what falls (physics), at: where it is.
  draws(o, at, dt) {
    const r = o.rig; let s = this.seen.get(o); const { build } = this.ctx; if (!r || o.gone) return; if (r.asleep) { if (s) s.left = FALLS; return; }
    if (!s) { this.seen.set(o, (s = { to: null, left: FALLS })); if (!within(this.ctx, at.x, at.z)) s.to = inward(this.ctx, at); } else if (!s.to && s.left > 0 && !clear(build, at.x, at.z)) s.to = inward(this.ctx, at);          // it was thrown there, or somebody has pushed it
    if (!s.to) return; const x = s.to.x - at.x, z = s.to.z - at.z, d = Math.sqrt(x * x + z * z); if ((s.left -= dt) <= 0 || d < 0.12 || within(this.ctx, at.x, at.z)) { s.to = null; return; }
    const v = Math.min(PULL, 0.5 + d * 3); for (let b = 0; b < r.nb; b++) { const i = b * 3, have = (r.v[i] * x + r.v[i + 2] * z) / d; if (have < v) { r.v[i] += (x / d) * (v - have); r.v[i + 2] += (z / d) * (v - have); } }
  }
}
