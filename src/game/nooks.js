import { LAID, PIECES } from '../data/items.js';
import { hash, makeRng } from '../core/rng.js';
import { shape } from '../world/shapes.js';
import { air } from '../world/collide.js';
import { nearSide, within } from './edges.js';
import { draw } from './start.js';
import { thing } from './things.js';

// What grows or was dropped off the path: at the foot of a tree, against a wall, never on the way itself. Whoever strays a little finds something for his wounds.
const SOME = { herbs: 34, bandage: 12, flask: 6, none: 48 }, REST = { herbs: 40, bandage: 24, flask: 10, none: 26 };       // by a fire others have sat before him
// What burns: where somebody has cut wood, some of it is left. A flint is wherever it fell.
const CUT = /^(firewood|log|stump)(_\d+)?$/, DRY = 0.62, WARM = 0.8, ALL = Object.keys(PIECES), HAND = 0.4, BODY = 0.26;        // how often there is some, and by a fire; metres: how far from the heap he bends down, and the room he needs there

const far = (l, x, z) => l.every((p) => Math.hypot(p.x - x, p.z - z) > p.r);
// A place against something solid, that he can reach, between 1.4 and 5 metres from the paths and away from `not`. null: there is none.
export function nook(ctx, rng, not = []) {
  const { flow, build } = ctx, lanes = (build.lanes || []).flat(), all = [{ ...build.entry, r: 4 }, ...(build.exits || []).map((e) => ({ x: e.x, z: e.z, r: 3.4 })), ...not.map((p) => ({ x: p.x, z: p.z, r: 2.4 }))], out = []; if (!flow?.area) return null; const near = nearSide(ctx);          // never behind a way out either
  for (let k = 0; k < flow.area.length; k++) {
    if (flow.area[k] !== flow.main || flow.room[k] > 1.05 || (near && !near[k])) continue; const x = flow.px[k], z = flow.pz[k]; if (!far(all, x, z)) continue;
    let d = 1e9; for (const [a, b] of lanes) d = Math.min(d, Math.hypot(a - x, b - z)); if (d > 1.4 && d < 5) out.push({ x, z });
  }
  return out.length ? rng.pick(out) : null;
}
// What this place has for him: [{ x, z, found }]. sure: what grows there in any case, because somebody there will ask for it.
export function growing(ctx, rng, not, sure = null) {
  const { kind } = ctx.build; if (kind === 'depart' || kind === 'boss') return []; const some = draw(rng, kind === 'feu' ? REST : SOME), id = sure || some, p = id === 'none' ? null : nook(ctx, rng, not); return p ? [{ ...p, found: thing(id) }] : [];
}

// ---- the pieces of a fire
export const whole = ({ things }) => Object.keys(LAID).some((id) => things.has(id));
// Which one it is. Alone, one he does not have; when they are several it is the same for all of them, for what one of them has another one lacks.
export function piece(run, rng, among = ALL) { const { things } = run.ctx, l = run.shared ? among : among.filter((id) => !things.has(id)), m = l.length || run.shared ? l : ALL.filter((id) => !things.has(id)); return thing(rng.pick(m.length ? m : among)); }
// Beside something, on the side one sees best, where he can stand.
function beside({ world, flow }, p) { const R = (shape(p.id).solid || 0.2) * (p.s || 1) + HAND; for (const a of [0, 0.7, -0.7, 1.4, -1.4, 2.2, -2.2]) { const x = p.x + Math.sin(a) * R, z = p.z + Math.cos(a) * R; if (air(x, z, x, z, world, 0) > BODY && flow.area?.[flow.cell(x, z)] === flow.main) return { x, z }; } return null; }
// Where one of them lies in this place: [{ x, z, wood }], wood: which ones it can be. Whoever carries a whole fire already does not look for another one.
export function timber(run, node, not) {
  const { ctx } = run, { build, things } = ctx, { kind } = build, rng = makeRng(hash(node.seed ?? 0, 617)); if (kind === 'depart' || kind === 'boss' || (!run.shared && whole(ctx)) || !rng.chance(kind === 'feu' ? WARM : DRY)) return [];
  const dry = ALL.filter((id) => id !== 'flint'), heaps = run.shared || dry.some((id) => !things.has(id)) ? rng.shuffle((build.props || []).filter((p) => CUT.test(p.id))) : [], heap = heaps.map((p) => beside(ctx, p)).find((p) => p && within(ctx, p.x, p.z) && not.every((q) => Math.hypot(q.x - p.x, q.z - p.z) > 1.4)), p = heap || nook(ctx, rng, not);
  return p ? [{ x: p.x, z: p.z, wood: heap ? dry : ALL }] : [];
}
export const wooden = (run, node, among) => piece(run, makeRng(hash(node?.seed ?? 0, 619)), among);
