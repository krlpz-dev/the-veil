import { Net } from '../net/net.js';
import { floorAt } from '../world/collide.js';
import { plain } from './kept.js';

// A place he goes away from for a moment, and comes back to: what is under the ground beside the way (donjon.js) is only a parenthesis. Nothing of it stands while he is away; what has happened there is written down, and told again when he is back.
// It is told in the words that two phones already have for whoever comes in later than the others (src/net/net.js, welcomes): here he tells them to himself. Only what is plain is written, because it goes with the place: into what is kept of a life, and to the other phones.
//   recalls(run)        what there is to say of the place where he is: { spawns, crowd, keys, words }
//   tells(run, m)       the same place has been built again: what was dead lies there, what was taken is not there any more
//   mouth(ctx, b, at)   where he comes out: in front of the way down, and turned away from it
const HIS = new Set(['grant', 'mine', 'shed', 'ledge', 'lake', 'volley', 'wrath']), CARRIED = new Set(['dog', 'key', 'mercy']), SITS = new Set(['sits', 'goes']);          // what goes with him, whatever the place
const LEAST = 0.05, STEPS = [0.75, 1.1, 1.5, 2], WALKS = 1.3;                         // of its life, what is left at least of whoever is wounded; metres from the edge of the hole; metres he walks when he arrives
const place = ({ k, how, f, p }) => !HIS.has(k) && !(k === 'met' && CARRIED.has(how)) && !(k === 'fire' && SITS.has(how)) && !(k === 'quest' && (f || p === 'company'));

// Somebody who hears and speaks as the net does, and is nobody else.
function ear(ctx, say = () => {}) {
  const e = Object.create(Net.prototype), { net } = ctx, is = (value) => ({ value, writable: true });
  return Object.defineProperties(e, { game: is(net?.game || { run: ctx.run, witness() {}, remember() {} }), ctx: is(ctx), seat: is(net?.seat || 0), now: is(0), epoch: is(0), allies: is([]), births: is([]), later: is([]), goners: is([...(net?.goners || [])]), pending: is(new Map()), dress: is(''), busy: is(true), leads: is(true), scene: is({ on: false, welcomes() {}, drops() {} }), send: is(say) });
}
const as = (ctx, net, f) => { const was = ctx.net; ctx.net = net; try { f(net); } finally { ctx.net = was; } };

export function recalls(run) {
  const { ctx } = run, { build, enemies } = ctx, words = [], spawns = plain(build.spawns || []); as(ctx, ear(ctx, (m) => words.push(m)), (net) => net.on_here({}, { seat: -1 }));
  for (const e of enemies) {
    const s = spawns[e.nid - 1]; if (!s || e.husk) continue; if (!e.alive) { if (!e.gone && floorAt(e.x, e.z, ctx.world) > -0.5) { s.x = +e.x.toFixed(2); s.z = +e.z.toFixed(2); s.yaw = e.yaw; } if (e.missing) s.missing = e.missing; continue; }
    if (e.hp < e.maxHp || e.missing) Object.assign(s, { hp: Math.max(e.hp, e.maxHp * LEAST) / e.more, missing: e.missing, weapon: (!e.split && e.weapon) || '', ...(e.body.worn && { wears: plain(e.body.worn), board: e.board }) });
  }
  return plain({ spawns, crowd: build.crowd || 0, keys: run.marks.list.map((m) => m.key).filter(Boolean), words: words.filter(place).map(({ e: _, ...m }) => m) });
}
export function tells(run, { words = [], keys = [] }) {
  const { ctx, marks } = run; for (const m of [...marks.list]) if (m.key && !keys.includes(m.key)) marks.taken(m.key);          // what grows there depends on what he has: nothing comes up behind his back
  as(ctx, ear(ctx), (net) => { for (const m of words) try { net['on_' + m.k]?.(m, { seat: -1, x: ctx.hero.x, z: ctx.hero.z }); } catch (e) { console.error('[memory]', m.k, e); } });          // one thing that cannot be said again must not keep him out of the place
}
export function mouth({ kit, world, flow }, b, [x, z, r]) {
  flow.target(b.entry.x, b.entry.z); const far = (p, u, v) => Math.hypot(p.x - u, p.z - v), free = (u, v, du, dv) => { const m = kit.moveCircle(u, v, 0.35, du, dv, world, {}); return Math.hypot(m.x - u - du, m.z - v - dv) < 0.06; }; let best = null, top = -1e9, near = 1e9, way = { x, z: z + 1 };
  for (const l of b.lanes || []) for (const [u, v] of l) { const d = Math.hypot(u - x, v - z); if (d < near) { near = d; way = { x: u, z: v }; } } const l = Math.hypot(way.x - x, way.z - z) || 1;
  for (const o of STEPS) for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), u = x + s * (r + o), v = z + c * (r + o); if (kit.floorAt(u, v, world) < -0.5 || !free(u, v, 0, 0) || flow.dist(u, v) > 1e3 || b.exits.some((e) => far(e, u, v) < e.r + 0.4)) continue;
    const k = (s * (way.x - x) + c * (way.z - z)) / l + c * 0.35 + (free(u, v, s * WALKS, c * WALKS) ? 1 : 0) - o * 0.4; if (k > top) { top = k; best = { x: u, z: v, yaw: a }; }
  }
  return best || b.entry;
}
