import { clamp, wrapPi, yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { WAITS } from '../anim/beside.js';

// Those who are not like the others. One of them at a time, not in every place, and never in the first one: what there is of them is taken from what the place could hold.
// G: the garrison of the place (garrison.js). Each of these returns what is left of the budget, or null when there was no room for it.
const STEPS = (d) => d.node.step ?? 1, r2 = (v) => Math.round(v * 1000) / 1000;
const ENTRY = 6.2, OTHERS = 2.2, THINGS = 1.7, SEAT = 0.3, ROOM = 1.25;                // metres: from where he comes in, from somebody else, from what he could want to look at; how thick somebody is who sits on her heels; what the way keeps for itself

export function strays(G, kind, budget) {
  const { d } = G, { node } = d, w = (G.w = makeRng(hash(node.seed, 947))), step = STEPS(d);
  if (node.foe) { const left = ONE[node.foe]?.(G, w); if (left !== undefined && left !== null) d.marks.foe = true; return left == null ? budget : 0; }          // somebody wants to see this one, and nobody else (testers)
  if (node.first) return budget;
  return waits(G, w, kind, step, budget);
}
const ONE = {
  assise: (G, w) => { const a = seated(G, w, [0.42, 0.62], false); return a && (seated(G, w, [0.25, 0.8], true), 0); },
};

// ---- she waits ------------------------------------------------------------------------------------------------------------
// A woman on her heels, her back to whoever comes, her work on her knees. Most of them have been dead for a long time, and one learns that first. The one who is not lets him go past.
function waits(G, w, kind, step, budget) {
  const dead = (p) => w.chance(p) && seated(G, w, [0.22, 0.85], true);
  if (kind === 'meute') return budget;                                                  // nobody sits still in there
  if (step <= 2 || kind === 'silence') { if (kind !== 'embuscade') dead(0.3); return budget; }
  if (!w.chance(kind === 'solitude' ? 0.36 : 0.45)) return budget;
  const COST = 1.2, lives = budget >= COST && w.chance(kind === 'solitude' ? 0.5 : 0.7) && seated(G, w, [0.34, 0.74], false); if (lives) budget -= COST; dead(lives ? 0.45 : 1); return budget;
}
// Beside the way, where there is something to lean one's eyes on: she could have been there before the path.
function seated(G, w, [a, b], dead) {
  const { d } = G, { marks: m } = d, things = [m.loot, m.page, m.fire, m.chest, m.meet, m.trader, m.lock, ...(m.stash || [])].filter(Boolean); let best = null, top = -1e9;
  for (let k = 0; k < 60; k++) {
    const q = d.at(w.range(a, b)), s = w.sign(), u = w.range(0.4, 0.95), x = q.x + q.nx * s * q.w * u + w.range(-0.3, 0.3), z = q.z + q.nz * s * q.w * u + w.range(-0.3, 0.3), far = (p) => Math.hypot(p.x - x, p.z - z);
    if (far(d.entry) < ENTRY || !G.free(x, z, 0.55) || d.toLane(x, z) < (dead ? ROOM + SEAT : 0.9) || d.bumps(x, z, 0.4, 0.8) || d.spawns.some((p) => far(p) < OTHERS) || things.some((p) => far(p) < THINGS) || d.exits.some((p) => far(p) < 2)) continue;
    const lit = Math.min(6, ...d.lights.filter((l) => !l.far).map((l) => far(l) / (l.radius / 5))), v = -Math.abs(d.gap(x, z) - 1) * 0.8 - Math.max(0, Math.abs(x) - 3.2) * 0.5 - d.veiled(x, z, 0.7) * 5 - Math.max(0, lit - 2.6) * 0.5 - (lit < 1.3 ? 2 : 0) + w.next(); if (v > top) { top = v; best = { x, z }; }          // where some light falls on her back
  }
  if (!best) return null; const s = G.add('frais_f', best.x, best.z, Math.PI + w.range(-0.42, 0.42), { trigger: 'wake', pose: dead ? 'waits_kept' : 'waits_out', group: 'seated' + d.spawns.length }); if (!s) return null;
  if (dead) { Object.assign(s, { dead: true, still: true, has: 'laid', solid: d.solids.push({ type: 'circle', x: s.x, z: s.z, r: SEAT, h: 0.8, cast: 0 }) - 1 }); d.decal('stain', s.x, s.z + 0.05, 1.5, { alpha: 0.55 }); }
  else Object.assign(s, { up: ['waits_up', WAITS.up], feigns: true });
  return s;
}
void clamp; void wrapPi; void yawOf; void r2;
