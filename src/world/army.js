import { exact as Math } from '../core/exact.js';
import { clamp, yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { soldier, taken } from '../data/wear.js';

// Those of the last camp. They came here together and they are still in what they were given: whoever would be a villager anywhere else is a soldier here, and there is an archer behind him, or somebody who carries the banner.
// G: the garrison of the place (garrison.js).
const FACING = 9.5, OTHERS = 1.6;                                                // metres: from where he comes in, for somebody who looks that way; from somebody else
const COSTS = { archer: 1.3, etendard: 2.2 };

// Behind the others: further on than they are, with nothing between him and the way.
function behind(G, w, type, [a, b], o) {
  const { d } = G, { entry: e } = d;
  for (let k = 0; k < 50; k++) {
    const q = d.at(w.range(a, b), w.pick(d.lanes)), s = w.sign() * w.range(0.1, 0.85), x = q.x + q.nx * s * q.w, z = q.z + q.nz * s * q.w; if (Math.hypot(e.x - x, e.z - z) < FACING || !G.free(x, z, 0.5) || d.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < OTHERS)) continue;
    return G.add(type, x, z, yawOf(e.x - x, e.z - z) + w.range(-0.5, 0.5), { trigger: 'sight', pose: 'stand', group: 'army', ...o });
  }
  return null;
}
// What the place could hold, less what these cost.
export function musters(G, kind, budget) {
  const { node } = G.d, w = makeRng(hash(node.seed, 1613)), place = node.place ?? node.step ?? 1; if (node.foe || node.first || node.precedent || kind === 'silence') return budget;
  if (kind !== 'embuscade' && place >= 3 && budget > COSTS.etendard + 1.2 && w.chance(0.34) && behind(G, w, 'etendard', [0.6, 0.84], { weapon: 'troncon', look: soldier(w, true) })) budget -= COSTS.etendard;
  for (let n = kind === 'meute' ? 2 : 1; n > 0 && budget > COSTS.archer + 1; n--) if (w.chance(0.5) && behind(G, w, 'archer', [0.55, 0.9], { look: soldier(w) })) budget -= COSTS.archer;
  return budget;
}
// All of them, once they are there.
export function dresses(G) { const w = makeRng(hash(G.d.node.seed, 1621)); for (const s of G.d.spawns) { if (/^(gueux|bouclier|moignon|archer)$/.test(s.type) && !s.aide) s.look = soldier(w, w.chance(0.2)); if (/^(gueux|bouclier|moignon|garde|archer|etendard)$/.test(s.type)) s.ranks = true; } }

// ---- places of their own ---------------------------------------------------------------------------------------------------
// The captain in front of his men (src/game/quests.js). None of them moves before somebody has spoken to him, or struck one of them.
export function ranks(G) {
  const { d } = G, w = makeRng(hash(d.node.seed, 1627)), { captain: c, company } = d.marks, yaw = yawOf(d.entry.x - c.x, d.entry.z - c.z), o = { trigger: 'wake', pose: 'stand', group: 'company' }, n = clamp(4 + Math.round((d.node.climb || 0) * 3), 4, 7);
  const s = G.add('garde', c.x, c.z, yaw, { ...o, weapon: 'capitaine' }); if (s) Object.assign(s, { still: true, captain: true, wears: ['helm', 'plate', 'greave', 'bracer'] });
  company.slice(0, n).forEach((p, i) => { const q = G.add(i % 4 === 3 ? 'archer' : 'gueux', p.x, p.z, yaw, { ...o, weapon: i % 4 === 3 ? null : w.pick(['troncon', 'fourche', 'gourdin', 'troncon']), look: soldier(w), weak: i > 1 }); if (q) q.still = true; });
}
// Whoever ran away with her instruments (src/game/quests.js). He goes on with what he has seen her do.
export function aide(G) {
  const { d } = G, { x, z } = d.marks.aide, w = makeRng(hash(d.node.seed, 1637)), look = { ...soldier(w), top: 'jerkin' }, s = G.add('gueux', x, z, w.sign() * 1.7, { trigger: 'near', pose: 'butcher', group: 'aide', weapon: 'scie', look }); if (s) Object.assign(s, { aide: true, hp: 2.1 });
  G.d.set('corpse_lying', x + Math.sin(s?.yaw || 0) * 0.85, z + Math.cos(s?.yaw || 0) * 0.85, { s: 1, force: true, any: true });
  const q = d.at(0.8), p = G.spot(q.x, q.z, 1.8); if (p) G.add('gueux', p.x, p.z, G.gaze(), { group: 1, weapon: 'troncon', look: soldier(w), weak: true });
}
// They have a hand on the pole, all of them (src/game/company.js).
export function fallen(G) {
  const { d } = G; for (const p of d.marks.fallen) { const s = G.add('compagnon', p.x, p.z, p.yaw, { trigger: 'wake', pose: 'lie', group: 'fallen', weapon: 'epee_rouillee' }); if (s) s.still = true; }
}
// It comes down the road, from its far end to the machine (src/game/siege.js).
export function siege(G) {
  const { d } = G, { siege: m } = d.marks, l = d.lanes[0], road = []; for (let u = 0.96; u > 0.02; u -= 0.03) { const q = d.at(u, l); if (Math.hypot(q.x - m.x, q.z - m.z) < 3.4 || q.z > m.z - 1.6) break; road.push([Math.round(q.x * 100) / 100, Math.round(q.z * 100) / 100]); }
  const [x, z] = road[0], [a, b] = road[1], s = G.add('colosse', x, z, yawOf(a - x, b - z), { trigger: 'siege', pose: 'stand', group: 'siege' }); m.look = soldier(makeRng(hash(d.node.seed, 1663))); if (s) Object.assign(s, { still: true, road, halts: true, look: taken(makeRng(hash(d.node.seed, 1667)), 'geant') });
}
// It has gone on without him, and here it is.
export function looms(G) { const { d } = G, q = d.at(0.8), p = G.near(q.x, q.z, 2.5, 1.1) || G.spot(q.x, q.z, 2); if (p) G.add('colosse', p.x, p.z, G.gaze(), { trigger: 'sight', pose: 'stand', group: 'tide', look: taken(makeRng(hash(d.node.seed, 1667)), 'geant') }); }
