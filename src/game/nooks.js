import { draw } from './start.js';
import { thing } from './things.js';

// What grows or was dropped off the path: at the foot of a tree, against a wall, never on the way itself. Whoever strays a little finds something for his wounds.
const SOME = { herbs: 34, bandage: 12, flask: 6, none: 48 }, REST = { herbs: 40, bandage: 24, flask: 10, none: 26 };       // by a fire others have sat before him

const far = (l, x, z) => l.every((p) => Math.hypot(p.x - x, p.z - z) > p.r);
// A place against something solid, that he can reach, between 1.4 and 5 metres from the paths and away from `not`. null: there is none.
export function nook(ctx, rng, not = []) {
  const { flow, build } = ctx, lanes = (build.lanes || []).flat(), all = [{ ...build.entry, r: 4 }, ...(build.exits || []).map((e) => ({ x: e.x, z: e.z, r: 3.4 })), ...not.map((p) => ({ x: p.x, z: p.z, r: 2.4 }))], out = []; if (!flow?.area) return null;
  for (let k = 0; k < flow.area.length; k++) {
    if (flow.area[k] !== flow.main || flow.room[k] > 1.05) continue; const x = flow.px[k], z = flow.pz[k]; if (!far(all, x, z)) continue;
    let d = 1e9; for (const [a, b] of lanes) d = Math.min(d, Math.hypot(a - x, b - z)); if (d > 1.4 && d < 5) out.push({ x, z });
  }
  return out.length ? rng.pick(out) : null;
}
// What this place has for him: [{ x, z, found }]. sure: what grows there in any case, because somebody there will ask for it.
export function growing(ctx, rng, not, sure = null) {
  const { kind } = ctx.build; if (kind === 'depart' || kind === 'boss') return []; const some = draw(rng, kind === 'feu' ? REST : SOME), id = sure || some, p = id === 'none' ? null : nook(ctx, rng, not); return p ? [{ ...p, found: thing(id) }] : [];
}
