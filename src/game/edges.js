// Nothing that can be taken lies where one place ends: whoever goes for it would be gone before he has bent down.
//   ROOM      metres between the ring of a way out and whatever lies there: he can stand over it, and even go a step too far
//   near side what he reaches from where he comes in without walking through any way out. What lies behind one of them is lost to him as well
// It only depends on the place itself: it is the same for all of them.
import { lying } from '../gfx/small.js';

export const ROOM = 1.2;
const DX = [1, 0, 1, -1, -1, 0, -1, 1], DZ = [0, 1, 1, 1, 0, -1, -1, -1];          // as in world/flow.js
const HAND = 0.9, STEP = 0.25;                                                   // metres: how far from where he can stand something may lie; how closely the way to a better spot is looked at
const PULL = 2.4, FALLS = 3, SETTLES = 1.6;                                      // m/s; seconds: a weapon is drawn off a way out while it falls, and not for ever if something is in the way; from when on a corpse lies where it lies

const sq = (x, z) => x * x + z * z;
// A way out is its ring, and all that is straight behind it: whoever comes round the ring has left the place as well, and does not stand there among the trees with nowhere to go. A way down (trail) is only its ring.
//   m    metres more, all round
export function out(e, x, z, m = 0) {
  const u = x - e.x, v = z - e.z, r = e.r + m; if (sq(u, v) < r * r) return true; if (e.trail) return false;
  const [a, b] = e.out || [0, -1], l = Math.sqrt(sq(a, b)); return u * a + v * b > 0 && Math.abs(u * b - v * a) < r * l;
}
export const clear = (build, x, z, m = ROOM) => !(build.exits || []).some((e) => out(e, x, z, m));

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
//   not   what lies there already: two things never lie on each other
export function inward(ctx, { x, z }, not = []) {
  if (within(ctx, x, z)) return { x, z }; const { flow, build } = ctx, on = side(ctx), all = [];
  for (let k = 0; k < on.length; k++) if (on[k] && clear(build, flow.px[k], flow.pz[k]) && not.every((q) => sq(q.x - flow.px[k], q.z - flow.pz[k]) > 0.3)) all.push({ x: flow.px[k], z: flow.pz[k], d: sq(flow.px[k] - x, flow.pz[k] - z) });
  if (!all.length) return { x, z }; all.sort((a, b) => a.d - b.d);
  const open = (p) => { const n = Math.ceil(Math.sqrt(p.d) / STEP); for (let i = 1; i < n; i++) if (!flow.ok[flow.cell(x + ((p.x - x) * i) / n, z + ((p.z - z) * i) / n)]) return false; return true; }, p = all.slice(0, 60).find(open) || all[0]; return { x: p.x, z: p.z };
}

// Those who guard a way out die in it. The corpse stays where it fell; what was on it lies at the nearest good spot, in a purse he can see, and it is there that he bends down. The weapon falls on this side by itself.
//   spots   body -> where its things are, once it lies still
export class Edges {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.seen = new WeakMap(); this.spots = new Map(); }
  enter() { this.clears(); }
  clears() { for (const s of this.spots.values()) s.mesh?.removeFromParent(); this.spots.clear(); }
  // Where he has to go for what is on this one.
  of(body) { return this.spots.get(body) || body; }
  update(dt) {
    const { build, enemies, hero } = this.ctx; if (!(dt > 0) || !build?.exits?.length) return;
    for (const e of enemies) { if (!e.alive && e.body?.rag && !e.def.beast) this.lays(e); this.irons(e, dt); } this.irons(hero, dt);
  }
  lays(e) {
    const { body } = e, { rig } = body.rag, had = this.spots.get(body), { marks } = this.run; if (had && Math.abs(had.bx - body.x) + Math.abs(had.bz - body.z) > 0.4) { had.mesh?.removeFromParent(); this.spots.delete(body); return; }          // somebody has pushed it
    if (had) { if (had.mesh && !marks.holds(e)) { had.mesh.removeFromParent(); had.mesh = null; } return; }
    if (this.seen.get(body) === body.x || !(rig.asleep || rig.age > SETTLES)) return; this.seen.set(body, body.x); if (within(this.ctx, body.x, body.z)) return;
    const p = inward(this.ctx, body, [...this.spots.values(), ...marks.list.filter((m) => !m.done)]), { stage } = this.ctx, by = this.ctx.hero.body?.weapons?.small, s = { ...p, bx: body.x, bz: body.z, mesh: null }; this.spots.set(body, s);
    if (by && stage.scene && marks.holds(e)) { s.mesh = lying(by, 'pouch', p.x, p.z, e.x * 7); stage.scene.add(s.mesh); }          // shut: what is in it is only known when he puts his hand there
  }
  irons(e, dt) { for (const l of e.body?.loose || []) if (l.weapon && !l.piece.gone) this.draws(l.piece, dt); }
  draws(o, dt) {
    const r = o.rig; let s = this.seen.get(o); const { build } = this.ctx; if (r.asleep) { if (s) s.left = FALLS; return; }
    if (!s) { this.seen.set(o, (s = { to: null, left: FALLS })); if (!within(this.ctx, o.x, o.z)) s.to = inward(this.ctx, o); } else if (!s.to && s.left > 0 && !clear(build, o.x, o.z)) s.to = inward(this.ctx, o);          // it was thrown there, or somebody has pushed it
    if (!s.to) return; const x = s.to.x - o.x, z = s.to.z - o.z, d = Math.sqrt(x * x + z * z); if ((s.left -= dt) <= 0 || d < 0.12 || within(this.ctx, o.x, o.z)) { s.to = null; return; }
    const v = Math.min(PULL, 0.5 + d * 3), have = (r.v[0] * x + r.v[2] * z) / d; if (have < v) { r.v[0] += (x / d) * (v - have); r.v[2] += (z / d) * (v - have); }
  }
}
