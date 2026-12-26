// Those who are where a scene of the town, of the forges or of the abbey wants them: nobody is drawn at random there.
import { exact as Math } from '../core/exact.js';
import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { LIVING, soldier, taken, villager } from '../data/wear.js';

const r2 = (v) => Math.round(v * 100) / 100, TOOLS = ['gourdin', 'fourche', 'troncon', 'serpe'];
// For the scene: list [[type, dx, dz, o]] round p. o: what each of them has of his own (weapon, trigger, weak, look...). gaze: they look at p. still: nothing but the story of the place wakes them.
export function stands(d, p, list, { gaze = false, ...all } = {}) {
  const l = (d.marks.folks ||= []); for (const [type, a, b, o] of list) { const x = r2(p.x + a), z = r2(p.z + b); l.push({ type, x, z, ...(gaze && { yaw: r2(yawOf(p.x - x, p.z - z)) }), ...all, ...o }); d.reserve(x, z, 0.5); }
}
// For the garrison (garrison.js). Whoever has no room where he was wanted stands as near as he can; whoever must be there (exact) is there.
export function called(G) {
  const { d } = G, v = makeRng(hash(d.node.seed, 1811));
  for (const { type, x, z, yaw, still, exact, spread = 1.4, look, more, ...o } of d.marks.folks) {
    const p = exact || G.free(x, z, 0.4) ? { x, z } : G.spot(x, z, spread, 0.5); if (!p) continue; const as = { pose: 'stand', trigger: 'sight', ...o }, to = yaw ?? G.gaze() + v.range(-0.3, 0.3);
    if (type === 'gueux') as.weapon ??= v.pick(TOOLS); if (type === 'veilleur') as.weapon ??= 'hallebarde'; if (type === 'sauve') as.look = LIVING; if (type === 'bourreau') as.weapon ??= 'supplice'; if (type === 'apprenti') as.weapon ??= 'masse_apprenti'; if (/^(erudit|doyen)$/.test(type)) as.look = look || monk(v, true); else if (/^(gueux|planche|fondeur)$/.test(type)) as.look = look || villager(v, type === 'fondeur' ? 'worker' : null); else if (/^(veilleur|archer)$/.test(type)) as.look = look || soldier(v, true); else if (type === 'bourreau') as.look = look || HANGMAN; else if (/^(geant|soude|apprenti)$/.test(type)) as.look = look || taken(v, 'geant');
    const s = G.add(type, p.x, p.z, to, as); if (!s) continue; if (still) s.still = true; if (more) Object.assign(s, more);
  }
  delete d.marks.folks;
}

// He has a hood with nothing in it, and an apron.
const HANGMAN = { flayed: true, hair: null, beard: null, top: 'jerkin', legs: 'boots', cape: 'hood', dyes: { skin: [0.6, 0.55, 0.53], shirt: [0.2, 0.18, 0.18], top: [0.3, 0.25, 0.23], legs: [0.3, 0.28, 0.27], cape: [0.13, 0.11, 0.11], feet: [0.4, 0.38, 0.36] } };
// Those of the abbey are still in what they wore there. One who has read has let his hair grow.
const WOOLS = [[0.115, 0.095, 0.08], [0.15, 0.13, 0.115], [0.09, 0.085, 0.085]];
export function monk(v, scholar = false) { const l = villager(v), wool = v.pick(WOOLS); return { ...l, hair: scholar ? 'hair_mane' : v.chance(0.6) ? 'hair_ring' : null, beard: null, top: 'shirt', legs: scholar ? 'hose' : 'rags', cape: scholar ? 'mantle' : v.chance(0.5) ? 'hood' : null, dyes: { ...l.dyes, shirt: scholar ? [0.05, 0.05, 0.06] : wool, legs: wool, cape: scholar ? [0.12, 0.12, 0.14] : wool, hair: [0.5, 0.48, 0.46] } }; }
export function robes(G) { const v = makeRng(hash(G.d.node.seed, 1847)); for (const s of G.d.spawns) if (/^(gueux|bouclier|moignon)$/.test(s.type)) s.look = monk(v); }

// Who lives only there, among the others: he takes his share of what the place can hold.
const OWN = { ville: 'veilleur', forges: 'fondeur', abbaye: 'erudit' }, COSTS = { veilleur: 2.4, fondeur: 1.9, erudit: 2.3 }, FACING = 9.5, OTHERS = 1.8;
export function one(G, type, x, z, yaw, o = {}) { const v = makeRng(hash(G.d.node.seed, 1823 + G.n)); return G.add(type, x, z, yaw, { ...o, ...(type === 'veilleur' && { weapon: 'hallebarde' }), look: type === 'veilleur' ? soldier(v, true) : type === 'erudit' ? monk(v, true) : villager(v, 'worker') }); }
export function joins(G, kind, budget) {
  const { d } = G, { node, entry: e } = d, type = OWN[node.biome], v = makeRng(hash(node.seed, 1831)), place = node.place ?? node.step ?? 1; if (!type || node.foe || node.first || node.precedent || kind === 'silence') return budget;
  for (let n = kind === 'meute' && place > 5 ? 2 : 1; n > 0 && budget > COSTS[type] + 0.9; n--) {
    if (!v.chance(0.5)) continue;
    for (let k = 0; k < 50; k++) {
      const q = d.at(v.range(0.5, 0.88), v.pick(d.lanes)), s = v.sign() * v.range(0.1, 0.75), x = q.x + q.nx * s * q.w, z = q.z + q.nz * s * q.w; if (Math.hypot(e.x - x, e.z - z) < FACING || !G.free(x, z, 0.5) || d.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < OTHERS)) continue;
      const m = one(G, type, x, z, yawOf(e.x - x, e.z - z) + v.range(-0.5, 0.5), { group: 'own' + n }); if (m) { budget -= COSTS[type]; if (type === 'veilleur') m.beat = beat(d, q, v); } break;
    }
  }
  return budget;
}
// Where he goes and comes back: a stretch of the way.
function beat(d, q, v) { const l = [], u = d.uAt(q.z), side = v.range(-0.4, 0.4); for (const k of [-0.13, -0.045, 0.045, 0.13]) { const p = d.at(Math.min(0.9, Math.max(0.34, u + k))); l.push([r2(p.x + p.nx * side * p.w), r2(p.z)]); } return l; }
