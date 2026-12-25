// Those who are where a scene of the town, of the forges or of the abbey wants them: nobody is drawn at random there.
import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { soldier, taken, villager } from '../data/wear.js';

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
    if (type === 'gueux') as.weapon ??= v.pick(TOOLS); if (/^(gueux|planche|fondeur|erudit)$/.test(type)) as.look = look || villager(v); else if (/^(veilleur|archer)$/.test(type)) as.look = look || soldier(v, true); else if (/^(bourreau|geant|soude|apprenti)$/.test(type)) as.look = look || taken(v, 'geant');
    const s = G.add(type, p.x, p.z, to, as); if (!s) continue; if (still) s.still = true; if (more) Object.assign(s, more);
  }
  delete d.marks.folks;
}
