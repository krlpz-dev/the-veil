import { exact as Math } from '../core/exact.js';
import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { courtier, highborn, villager } from '../data/wear.js';

// Those of the park. They used to hunt here, and they have begun again (src/game/park.js).
// G: the garrison of the place (garrison.js).
const FACING = 7.5, OTHERS = 2, COST = 2.6, OFTEN = 0.62;                        // metres: from where he comes in; from somebody else. What he costs, with those he can call; how often there is one
const SWORDS = ['longue', 'longue', 'estoc', 'estoc', 'flamberge', 'espadon', 'or'], r2 = (v) => Math.round(v * 100) / 100;

// He stands before a hedge and beats it. The way passes behind his back.
export function beater(G, w) {
  const { d } = G, { entry: e } = d, l = (d.marks.hedges || []).filter((h) => Math.hypot(h[2] - h[0], h[3] - h[1]) > 1.4); let best = null, top = -1e9;
  for (let k = 0; k < 60 && l.length; k++) {
    const [x1, z1, x2, z2, r] = w.pick(l), u = w.range(0.2, 0.8), n = Math.hypot(x2 - x1, z2 - z1), s = w.sign(), nx = (-(z2 - z1) / n) * s, nz = ((x2 - x1) / n) * s, x = x1 + (x2 - x1) * u + nx * (r + 0.72), z = z1 + (z2 - z1) * u + nz * (r + 0.72);
    if (Math.hypot(e.x - x, e.z - z) < FACING || !G.free(x, z, 0.4) || d.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < OTHERS)) continue; const v = -Math.abs(d.toLane(x, z) - 1.6) - Math.abs(Math.hypot(e.x - x, e.z - z) - 11) * 0.25 + w.next(); if (v > top) { top = v; best = [x, z, yawOf(-nx, -nz)]; }
  }
  if (!best) return null; return G.add('rabatteur', ...best, { trigger: 'near', pose: 'beats', group: 'beater', weapon: 'baton', look: villager(w, 'booted') });
}
// What the place could hold, less what these cost.
export function drives(G, kind, budget) {
  const { node } = G.d, w = makeRng(hash(node.seed, 1709)); if (node.first || node.foe || node.precedent || node.peace || kind === 'silence') return budget;
  if (node.seekers) seeks(G, w, node.seekers); return ((node.place ?? 2) >= 2 && (node.chased || w.chance(kind === 'embuscade' ? OFTEN / 2 : OFTEN)) && beater(G, w)) ? Math.max(0.9, budget - COST) : budget;
}
// One of those who look for him, each by himself. He walks along the alleys; whoever lets him go by has his back.
function seeks(G, w, n) {
  const { d } = G; for (let i = 0; i < n; i++) {
    const l = w.pick(d.lanes), a = i ? 0.84 : 0.52, q = d.at(a, l), p = G.spot(q.x, q.z, 1.4); if (!p) continue; const road = []; for (let u = 0.24; u < 0.95; u += 0.1) { const s = d.at(u, l); road.push([r2(s.x), r2(s.z)]); }
    const { look, metal, her } = highborn(w), s = G.add('seigneur', p.x, p.z, G.gaze() + Math.PI, { trigger: 'sight', pose: 'stand', group: 'seeker' + i, weapon: w.pick(SWORDS), look }); if (s) Object.assign(s, { road, noble: true, ...(metal && { metal }), ...(her && { her }) });
  }
}

// ---- places of their own ---------------------------------------------------------------------------------------------------
// The husband of the lady on the bench, and two of his dogs. He is before anybody else in the place, and there is nobody else.
export function husband(G) {
  const { d } = G, { husband: m } = d.marks, w = makeRng(hash(d.node.seed, 1721)), yaw = yawOf(d.entry.x - m.x, d.entry.z - m.z); let h = highborn(w); for (let k = 0; k < 20 && h.her; k++) h = highborn(w);
  const s = G.add('seigneur', m.x, m.z, yaw, { trigger: 'sight', pose: 'stand', group: 'husband', weapon: 'chasse', look: h.look }); if (s) Object.assign(s, { husband: true, ...(h.metal && { metal: h.metal }) });
  for (const p of m.dogs) { const g = G.add('chien', p.x, p.z, yaw, { trigger: 'sight', pose: 'stand', group: 'his' }); if (g) Object.assign(g, { rests: 'sit', sent: true, still: true }); }
}
// Five of them at the gate, and none of them moves first.
export function five(G) {
  const { d } = G, { hunt: m } = d.marks, w = makeRng(hash(d.node.seed, 1723));
  for (const p of m.five) { const { look, metal, her } = highborn(w), s = G.add('seigneur', p.x, p.z, yawOf(m.x - p.x, m.z + 1.6 - p.z), { trigger: 'sight', pose: 'stand', group: 'five', weapon: w.pick(SWORDS), look }); if (s) Object.assign(s, { still: true, noble: true, ...(metal && { metal }), ...(her && { her }) }); }
}
// Whoever would be a villager anywhere else has been to court. The others are those who served at table.
export const dressed = (G, v, x, z, yaw, o) => (v.chance(0.62) ? G.add('courtisan', x, z, yaw, { weapon: 'doree', look: courtier(v), ...o, pose: o.pose === 'butcher' ? 'butcher' : 'stand' }) : null);
