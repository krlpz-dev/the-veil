// Under the ground: the dead who were put there, and what has been done to them since. Seen from the south, with C.side the side of the room where the way does not go.
// form: the only plans it goes with (src/world/crypte.js). sealed: it wants a piece of bare wall in front of us, for something that is set into it.
import { exact as Math } from '../core/exact.js';
import * as belfry from './belfry.js';
import { chest, page, show, stash } from './scenes.foret.js';
import { camp } from './camps.js';
import { folk } from './folk.js';
import { shape } from './shapes.js';
import * as vigil from './vigil.js';
import * as donjon from './donjon.js';
import { GRAVE } from '../anim/grave.js';

const EARTH = 1;
// The foot of the walls of the room, the nearest to `at` first. on: 'north' the one that looks at us, 'side' the free side, 'other' the one across, 'back' all but those we see from behind. m: metres from the wall.
const foot = (d, C, on, m, at = C) => { const h = d.hall, s = C.side; return d.feet.filter((p) => p.x > h.x0 - 0.1 && p.x < h.x1 + 0.1 && p.z > h.z0 - 0.1 && p.z < h.z1 + 0.1 && (on === 'north' ? p.nz < -0.85 : on === 'side' ? p.nx * s > 0.75 : on === 'other' ? p.nx * s < -0.75 : p.nz < 0.5)).map((p) => ({ x: p.x - p.nx * m, z: p.z - p.nz * m })).sort((p, q) => Math.hypot(p.x - at.x, p.z - at.z) - Math.hypot(q.x - at.x, q.z - at.z)); };
// Something long lies askew: (x, z) is its middle, not its foot.
const LONG = /^(bier|coffin_open|gisant|slab_pushed|shroud_bench|root_mass)$/;
const lay = (d, id, x, z, o = {}) => { const S = shape(id), s = o.s ?? 1, m = o.flip ? -s : s; if (LONG.test(id) && d.props.some((p) => p.id !== id && LONG.test(p.id) && Math.abs(p.x - x) < 1.75 && Math.abs(p.z - z) < 1.2)) return null; return d.set(id, x - (S.mid ? S.mid[0] * m : 0), z - (S.mid ? S.mid[1] * s : 0), { gap: 0.3, hide: 24, exact: true, flip: false, ...o, s }); };
// n of them, one after the other along those points, at least `step` metres apart. make(x, z, i).
const row = (spots, n, step, make) => { const out = []; for (const p of spots) { if (out.length >= n) break; if (out.some((q) => Math.hypot(q.at.x - p.x, q.at.z - p.z) < step)) continue; const t = make(p.x, p.z, out.length); if (t) { t.at = p; out.push(t); } } for (const t of out) delete t.at; return out; };
const candle = (d, x, z, o = {}) => d.set(d.r.pick(['candles', 'candles_2']), x, z, { gap: 0.12, s: d.r.range(0.78, 1), hide: 40, exact: true, ...o });
const lit = (d, x, z, o = {}, l = {}) => { const c = candle(d, x, z, { gap: 0.08, ...o }); if (!c) return null; d.light('candles', c.x, c.z + 0.2, { y: 0.55, radius: 4.8, intensity: 1, ...l }); d.lit = true; return c; };
const nearest = (d, list) => list.reduce((a, p) => (!a || d.toLane(p.x, p.z) < d.toLane(a.x, a.z) ? p : a), null);
const about = (d, C, t) => { d.landmark = t || { x: C.x, z: C.z }; if (t) show(d, t, 16); return t; };
const dust = (d, splat, p, q = 1.3, k = 0.7) => splat.dab(p.x, p.z, q, EARTH, k, d.noise, 1.3);
// The hole of an open tomb as it is painted, from its middle: what falls there is gone.
const MOUTH = [[-0.83, 0.254], [-0.274, 0.661], [0.787, -0.233], [0.332, -0.673]], mouth = (d, x, z, s) => d.holes.push(MOUTH.map(([u, v]) => [x + u * s, z + v * s]));
// Where one reads down here: there, or as near as one can, away from the way and hiding nothing of what the room is about.
export function desk(d, C, at) {
  const own = d.aside(C.x, C.z, 0.42);
  for (const q of [at, own, C]) for (let k = 0; q && k < 200; k++) { const R = k && 0.12 + 0.24 * Math.sqrt(k), x = q.x + Math.cos(k * 2.4) * R, z = q.z + Math.sin(k * 2.4) * R; if (d.clear(x, z, 0.36) && d.depth(x, z) > 0.55 && !d.bumps(x, z, 0.5, 1) && d.hides(x, z, 'lectern', 1.05, false) < 12) return { x, z }; }
  return own;
}
const inCells = (d, make) => (d.cells || []).map((c, i) => make(c.x, c.z, c, i)).filter(Boolean);

export const SCENES = {
  // One candle, a gallery of open graves, and a gate: it has a plan of its own, and it is never drawn (src/data/seldom.js).
  cierge: { kinds: [], plan: vigil, run: vigil.run },
  // What is under a trapdoor or at the foot of some stairs, beside the way (src/data/dungeons.js). No way goes there by itself.
  cellier: { kinds: [], plan: donjon, run: donjon.run },
  souterrain: { kinds: [], plan: donjon, run: donjon.run },
  tombeau: { kinds: [], plan: donjon, run: donjon.run },
  // One floor of the tower of the abbey, for whoever goes up (src/game/belfry.js).
  clocher: { kinds: [], plan: belfry, run: belfry.run },
  // Lords, or people who had the means to be carved as if they were asleep.
  gisants: { form: 'salle nef croix rotonde galerie', kinds: ['solitude', 'meute', 'silence', 'embuscade'], run(d, C, splat) {
    const s = C.side, f = s < 0, one = (k) => (x, z) => { const p = lay(d, 'gisant', x, z, { flip: k, s: 1 }); if (p) dust(d, splat, p, 1.3, 0.55); return p; };
    let all = inCells(d, (x, z, c) => lay(d, 'gisant', x - c.s * 0.3, z, { s: 0.86, flip: c.s < 0, over: true, gap: 0.1 }));
    if (!all.length) all = [...row(foot(d, C, 'side', 1.3), 3, 1.9, one(f)), ...row(foot(d, C, 'other', 1.3), 2, 2.2, one(!f))];
    const p = about(d, C, nearest(d, all.filter((q) => (q.x - (d.hall.x0 + d.hall.x1) / 2) * s > 0))); if (p) candle(d, p.x + s * 0.2, p.z + 0.55, { out: true });
  } },
  // One candle for each of the living, in the village above. Three of them are still burning.
  cierges: { form: 'salle rotonde croix', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, [a] = row(foot(d, C, 'north', 0.95, { x: C.x + s * 1.1, z: C.z - 3 }), 1, 1, (x, z) => d.set('wax_altar', x, z, { s: 1.08, gap: 0.2, hide: 30, flip: s < 0 })); about(d, C, a); const c = a || C;
    for (const k of [-1, 1]) d.set('wax_altar', c.x + k * 1.5, c.z + 0.18, { s: 0.86, gap: 0.15, hide: 30, flip: k > 0 });
    const all = []; for (let k = 0; k < 260 && all.length < 40; k++) { const a = r.range(0, 6.283), q = Math.sqrt(r.next()), x = c.x + Math.cos(a) * q * 2.5, z = c.z + 2.15 + Math.sin(a) * q * 1.5; if (all.every((o) => Math.hypot(o[0] - x, (o[1] - z) * 1.1) > 0.44)) all.push([x, z]); }
    r.shuffle(all); const burn = []; for (const [x, z] of all) { if (burn.length < 3 && burn.every((q) => Math.hypot(q[0] - x, q[1] - z) > 1.5) && lit(d, x, z, {}, burn.length ? { radius: 1.9, intensity: 0.5 } : { radius: 5, intensity: 1.1 })) { burn.push([x, z]); continue; } if (d.props.length < d.limit - 34) candle(d, x, z, { out: true, gap: 0.08, s: r.range(0.62, 0.95) }); }
  } },
  // Bones, put away by length. Those that are black have been set apart.
  ossuaire: { form: 'salle nef croix', kinds: ['meute', 'solitude', 'silence'], run(d, C, splat) {
    const s = C.side, sizes = [1.14, 0.98, 0.84, 0.7, 0.58], h = d.hall, corner = { x: s > 0 ? h.x1 : h.x0, z: h.z0 };
    const all = row(foot(d, C, 'back', 0.74, corner).filter((p) => (p.x - (h.x0 + h.x1) / 2) * s > -0.3), 5, 1.24, (x, z, i) => d.set('bone_stack', x, z, { s: sizes[i], gap: 0.1, hide: 24, flip: s < 0, over: true })); about(d, C, nearest(d, all));
    row(foot(d, C, 'back', 1.75, corner).filter((p) => (p.x - (h.x0 + h.x1) / 2) * s > 0), 3, 1.1, (x, z, i) => d.set('skulls', x, z, { s: 1 - i * 0.16, gap: 0.12, hide: 24 }));
    const [b] = row(foot(d, C, 'other', 1.0), 1, 1, (x, z) => d.set('bones_black', x, z, { s: 1.15, gap: 0.6, hide: 40, exact: true })); if (b) { d.set('skull_black', b.x + s * 0.1, b.z + 0.7, { s: 1.1, gap: 0.1, exact: true }); dust(d, splat, b, 1.25, 0.9); d.alone(b.x, b.z, 0.9); lit(d, b.x - s * 0.55, b.z - 0.5); }
  } },
  // Its lid has been turned over. The inside is worn, very finely.
  dalle: { form: 'salle nef croix rotonde galerie', kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, f = s < 0; let p = null, lid = null; for (const q of [...inCells(d, (x, z, c) => (c.big ? { x: x - c.s * 0.8, z } : null)), { x: C.x + s * 1.0, z: C.z - 0.5 }, { x: C.x + s * 1.6, z: C.z + 0.3 }, { x: C.x + s * 0.4, z: C.z - 1.1 }, ...foot(d, C, 'side', 1.6)]) if ((p = lay(d, 'pit', q.x, q.z, { flip: f, s: 1, gap: 0.25 }))) break;
    if (!p) { d.landmark = { x: C.x, z: C.z }; return; } for (const [a, b] of [[-0.75, 1.12], [-1.15, 0.85], [0.9, 1.1], [-0.5, 1.3]]) if ((lid = d.set('lid_worn', p.x + s * a, p.z + b, { flip: !f, s: 1.04, gap: 0.05, hide: 60, exact: true }))) break;
    about(d, C, p); if (lid) { d.landmark = lid; show(d, lid, 18); for (const [a, b] of [[-1.15, -0.1], [1.15, 0.15], [0, 0.75]]) if (lit(d, lid.x + s * a, lid.z + b, { s: 0.9 })) break; } dust(d, splat, { x: p.x, z: p.z + 0.7 }, 1.8, 0.75); d.set('rubble_b', p.x + s * 1.35, p.z - 0.5, { s: 0.7, gap: 0.2, hide: 40 });
  } },
  // Three who were to be buried the next day.
  bieres: { form: 'salle nef', kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const s = C.side, f = s < 0, all = row(foot(d, C, 'side', 1.35), 3, 1.62, (x, z) => { const p = lay(d, 'bier', x, z, { flip: f, s: 1.05, gap: 0.15 }); if (p) dust(d, splat, p, 1.1, 0.35); return p; }), p = about(d, C, nearest(d, all));
    row(foot(d, C, 'other', 1.2), 1, 1, (x, z) => lay(d, 'coffin_open', x, z, { flip: !f, s: 0.95 })); if (p) { candle(d, p.x + s * 0.1, p.z + 0.5, { out: true }); lit(d, p.x - s * 0.95, p.z - 0.3); }
  } },
  // Those who had been washed and sewn up in a sheet, and the bowls that were used for it.
  linceuls: { form: 'salle nef rotonde galerie', kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const s = C.side, f = s < 0; let all = inCells(d, (x, z, c) => (c.big ? null : lay(d, 'shroud_bench', x - c.s * 0.15, z, { s: 0.88, flip: c.s < 0, over: true, gap: 0.1 }))); if (!all.length) all = row(foot(d, C, 'side', 1.1), 3, 1.6, (x, z) => lay(d, 'shroud_bench', x, z, { flip: f, s: 1.02, gap: 0.15 }));
    const p = about(d, C, nearest(d, all)); if (!p) return; dust(d, splat, p, 1.2, 0.4); d.set('bowls', p.x - s * 0.95, p.z + 0.2, { gap: 0.1, hide: 40 }); d.set('blankets', p.x - s * 0.55, p.z + 0.85, { gap: 0.2, s: 0.8, hide: 40, flip: f });
  } },
  // Ashes, in jars. Some of them have been opened.
  urnes: { kinds: ['solitude', 'meute', 'page'], run(d, C, splat) {
    const { r } = d, s = C.side, h = d.hall, far = { x: s > 0 ? h.x1 : h.x0, z: h.z0 }; if (d.node.kind === 'page') { const [q] = foot(d, C, 'north', 1.05, { x: C.x + s * 0.4, z: h.z0 }); page(d, C, splat, desk(d, C, q)); }
    const all = row(foot(d, C, 'back', 0.6, far), 7, 1.0, (x, z, i) => { const u = d.set('urns', x, z, { s: r.range(0.84, 1.08), gap: 0.1, hide: 24, over: true }); if (u && i % 3 === 1) d.decal('ash', u.x + r.range(-0.3, 0.3), u.z + 0.35, 1.5, { alpha: 0.9 }); return u; }); if (!d.landmark) about(d, C, nearest(d, all));
    const [q] = row(foot(d, C, 'other', 0.8), 1, 1, (x, z) => d.set('urns', x, z, { s: 0.9, gap: 0.2, hide: 24 })); if (q) d.decal('ash', q.x, q.z + 0.4, 1.3);
  } },
  // A tree stands above. It has come down through the vault, and lifted the floor.
  racines: { form: 'salle nef croix boyau', kinds: ['solitude', 'meute', 'embuscade'], run(d, C, splat) {
    const { r } = d, s = C.side, h = d.hall, far = { x: s > 0 ? h.x1 - 1.1 : h.x0 + 1.1, z: h.z0 }, [t] = row([...foot(d, C, 'north', 1.35, far), ...foot(d, C, 'side', 1.6)], 1, 1, (x, z) => d.set('root_mass', x, z, { s: 1.08, gap: 0.15, hide: 30, flip: s > 0, over: true })); about(d, C, t); if (!t) return;
    splat.dab(t.x, t.z + 0.4, 2.6, EARTH, 0.95, d.noise, 1.3); splat.dab(t.x - s * 1.6, t.z + 1.4, 1.5, 2, 0.6, d.noise, 1.3); d.decal('roots_flat', t.x - s * 0.3, t.z + 0.9, 3, { alpha: 0.9 });
    for (const q of d.niches) if (q.h > 2.1 && Math.hypot(q.x - t.x, q.z - t.z) < 4.6 && Math.abs(q.x - t.x) > 0.9) d.hang('roots_hang', q.x + r.range(-0.4, 0.4), q.z + 0.03, 0, { y: 0.72, s: r.range(0.8, 0.95), force: true });
    lay(d, 'slab_pushed', t.x - s * 2.1, t.z + 1.9, { flip: s < 0, s: 0.92 }) || d.set('roots', t.x - s * 1.8, t.z + 1.3, { gap: 0.3 }); for (let k = 0; k < 7; k++) d.put('mushrooms', t.x + r.range(-2.4, 2.4), t.z + r.range(0.3, 2.6), { s: r.range(0.8, 1.15), gap: 0.2, hide: 40 });
  } },
  // The vault of one family. The key is with them.
  grille: { form: 'salle', kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const h = d.hall, s = h.x1 - d.doors[0][0] > d.doors[0][0] - h.x0 ? 1 : -1, X = s > 0 ? h.x1 : h.x0; let g = null; for (const [a, b] of [[1.55, 1.5], [1.45, 1.75], [1.7, 1.4], [1.35, 1.35]]) if ((g = d.set('grave_gate', X - s * a, h.z0 + b, { s: 1.02, flip: s < 0, gap: 0.1, hide: 40, exact: true, over: true, any: true }))) break; about(d, C, g); if (!g) return;
    d.set('statue_headless', X - s * 0.72, h.z0 + 0.85, { s: 0.98, gap: 0.05, hide: 60, flip: s < 0, over: true }); d.set('urns', X - s * 1.75, h.z0 + 0.55, { s: 0.78, gap: 0.05, hide: 60, over: true }); lit(d, X - s * 1.2, h.z0 + 1.0, { s: 0.85 });
    row(foot(d, C, 'side', 1.2, { x: X, z: C.z + 2 }), 1, 1, (x, z) => lay(d, 'gisant', x, z, { flip: s < 0, s: 0.95 })); dust(d, splat, g, 1.7, 0.6);
  } },
  // Somebody is working here. His lantern is lit.
  pelle: { form: 'salle rotonde croix galerie', kinds: ['solitude', 'embuscade', 'silence'], run(d, C, splat) {
    const s = C.side, f = s < 0; let p = null; for (const q of [{ x: C.x + s * 0.9, z: C.z - 0.6 }, { x: C.x + s * 1.5, z: C.z }, ...foot(d, C, 'side', 1.55)]) if ((p = lay(d, 'slab_pushed', q.x, q.z, { flip: f, s: 1.02, gap: 0.25 }))) break; about(d, C, p); if (!p) return;
    dust(d, splat, p, 2.3, 0.95); let w = null; for (const [a, b] of [[-1.55, 0.35], [1.6, 0.6], [-1.3, -0.9], [0.4, 1.05]]) if ((w = d.set('spade_lantern', p.x + s * a, p.z + b, { s: 0.95, flip: s * a > 0, gap: 0.12, hide: 40, exact: true }))) break;
    if (w) { d.light('candles', w.x + 0.36 * (w.flip ? -1 : 1), w.z + 0.2, { y: 0.5, radius: 5.4, intensity: 1.15 }); d.lit = true; } row(foot(d, C, 'north', 1.0), 1, 1, (x, z) => lay(d, 'coffin_open', x, z, { flip: !f, s: 0.92 })); d.set('bones', p.x + s * 0.3, p.z + 0.9, { gap: 0.1 });
  } },
  // He digs in the middle of the room. She is waiting on her bench, and there is one flame for the two of them: src/game/digger.js.
  tombe: { form: 'salle rotonde', kinds: [], run(d, C, splat) {
    const s = C.side, r2 = (v) => Math.round(v * 100) / 100, k = 1.12, here = { force: true, exact: true, over: true, flip: false }, x = C.x + s * 0.7, z = C.z - 0.1; d.put('pit', x, z, { ...here, s: k }); mouth(d, x, z, k); d.landmark = { x, z }; d.guard({ x, z }, 18); d.reserve(x, z, 1.9);
    splat.dab(x, z, 2.5, EARTH, 0.95, d.noise, 1.35); splat.dab(x + s * 1.2, z - 1, 1.2, EARTH, 1, d.noise, 1.4); const him = { x: r2(x - s * 1.5), z: r2(z + 0.12), yaw: r2(s * 1.5) }; d.reserve(him.x, him.z, 1);
    let her = null; for (const p of [...foot(d, C, 'north', 1.0, { x: x + s * 0.8, z: d.hall.z0 }), ...foot(d, C, 'side', 1.05)]) if (Math.hypot(p.x - x, p.z - z) > 1.7 && (her = lay(d, 'shroud_bench', p.x, p.z, { flip: s < 0, s: 1 }))) break; if (her) d.props.splice(d.props.indexOf(her), 1);      // the game puts her there itself
    d.marks.digger = { x: r2(x), z: r2(z), s: k, him, her: her && { x: her.x, z: her.z, s: her.s, flip: !!her.flip }, ways: d.nook ? [{ x: r2(d.nook.x), z: r2(d.nook.z) }] : [] };
    for (const [a, b] of [[-0.35, -1.35], [0.2, -1.5], [-0.9, -1.4], [1.7, -0.5]]) if (lit(d, x + s * a, z + b, { s: 0.95 }, { radius: 6.6, intensity: 1.4 })) break;
  } },
  // Some of the living came down to sleep among them, because nothing came down here.
  refuge: { form: 'salle rotonde nef galerie', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, f = s < 0, beds = row(foot(d, C, 'side', 1.0), 3, 1.35, (x, z, i) => d.set('blankets', x, z, { s: [1.05, 0.95, 0.8][i], gap: 0.12, hide: 40, flip: f, exact: true, over: true })), p = beds[0]; if (!p) { d.landmark = { x: C.x, z: C.z }; return; } about(d, C, p);
    folk(d, [['body', 0, 0]], p.x - s * 1.4, p.z - 0.5, f, { side: s }); const e = lit(d, p.x - s * 0.9, p.z + 0.75, { s: 0.8 }); d.set('bowls', p.x - s * 0.35, p.z + 0.95, { gap: 0.1, hide: 40 }); d.set('doll', beds.at(-1).x - s * 0.55, beds.at(-1).z + 0.2, { gap: 0.05, hide: 40 });
    row(foot(d, C, 'north', 0.7, { x: C.x + s * 2, z: d.hall.z0 }), 2, 0.95, (x, z, i) => d.set(['bundle', 'bag'][i], x, z, { gap: 0.1, hide: 24, over: true })); dust(d, splat, { x: p.x - s * 0.6, z: p.z }, 1.9, 0.6); if (e) d.landmark = { x: (p.x + e.x) / 2, z: (p.z + e.z) / 2 };
  } },
  // A new wall in an old passage.
  muree: { form: 'salle boyau croix', kinds: ['page', 'silence', 'solitude', 'embuscade'], sealed: true, run(d, C, splat) {
    const s = C.side, q = d.sealed; if (!q) { d.landmark = { x: C.x, z: C.z }; return; } const m = { x: q.x, z: q.z + 0.9 }; if (d.node.kind === 'page') page(d, C, splat, desk(d, C, { x: q.x - s * 0.95, z: q.z + 1.0 }));
    d.set('bricked', q.x, q.z + 0.03, { s: 1, flip: false, force: true, exact: true, soft: true }); d.landmark = { x: q.x, z: q.z + 0.3 }; d.guard({ x: q.x, z: q.z + 0.4 }, 20); d.alone(q.x, q.z + 0.6, 0.5); dust(d, splat, m, 1.5, 0.85); d.decal('ash', q.x, q.z + 0.5, 1.5, { alpha: 0.8 });
    d.set('bucket', q.x + s * 0.85, q.z + 0.5, { gap: 0.1, hide: 40 }); d.set('rubble_a', q.x + s * 1.6, q.z + 0.62, { s: 0.62, gap: 0.1, hide: 24, over: true }); if (!d.marks.page) lit(d, q.x - s * 0.95, q.z + 0.95, {}, { intensity: 0.75 }); d.set('stool', q.x + s * 0.7, q.z + 1.35, { gap: 0.1, hide: 40 });
  } },
  // They prayed here, when they still came down.
  chapelle: { form: 'salle nef croix', kinds: ['solitude', 'silence', 'page'], run(d, C, splat) {
    const s = C.side, h = d.hall; if (d.node.kind === 'page') { const [q] = foot(d, C, 'north', 1.05, { x: C.x + s * 0.4, z: h.z0 }); page(d, C, splat, desk(d, C, q)); }
    let a = null; if (!d.marks.page) { for (const p of foot(d, C, 'north', 1.05, { x: C.x + s * 0.8, z: h.z0 })) if ((a = d.set('altar', p.x, p.z, { s: 0.95, gap: 0.12, hide: 30, flip: s < 0, exact: true, over: true }))) break; about(d, C, a); }
    const m = d.marks.page || a || C; for (const k of [-1.35, 1.35]) d.set('statue_headless', m.x + k, m.z - 0.3, { s: 0.9, gap: 0.05, hide: 24, flip: k > 0, over: true }) || candle(d, m.x + k, m.z, { out: true });
    if (!d.marks.page) lit(d, m.x - s * 0.95, m.z + 0.45); let sits = 3; for (const [u, v] of [[-0.2, 1.75], [0.2, 2.75], [2.2, 2.0], [1.3, 1.8], [1.5, 2.9], [-1.6, 1.9], [-1.4, 2.9], [2.5, 3.1], [0.4, 3.7]]) if (sits && d.set('bench', m.x + s * u, m.z + v, { gap: 0.15, hide: 30, flip: s < 0, exact: true })) sits--; dust(d, splat, { x: m.x, z: m.z + 2 }, 1.7, 0.4);
  } },
  // A piece of the vault has come down, and a little of the night with it.
  eboulis: { form: 'salle rotonde nef croix', kinds: ['solitude', 'meute', 'silence'], run(d, C, splat) {
    const { r } = d, s = C.side; let p = null; for (const q of [{ x: C.x + s * 1.2, z: C.z - 0.8 }, { x: C.x + s * 1.7, z: C.z }, ...foot(d, C, 'side', 1.4)]) if ((p = d.set('rubble_a', q.x, q.z, { s: 1.3, gap: 0.2, hide: 30, exact: true }))) break; about(d, C, p); if (!p) return;
    for (const [a, b, k, id] of [[1.15, -0.7, 1, 'rubble_a'], [-0.85, 0.6, 0.9, 'rubble_b'], [0.7, 0.8, 1.05, 'rubble_b'], [-0.3, -1.1, 0.8, 'rubble_a'], [1.5, 0.35, 0.8, 'rubble_b']]) d.set(id, p.x + s * a, p.z + b, { s: k, gap: 0.15, hide: 30 });
    d.sky = { x: Math.round((p.x + s * 0.1) * 100) / 100, z: Math.round((p.z - 0.1) * 100) / 100, r: 2.15 }; d.light('moon', p.x, p.z + 0.3, { y: 1.5, radius: 5.4, intensity: 0.75, far: true }); splat.dab(p.x, p.z, 2.4, EARTH, 0.95, d.noise, 1.3); for (let k = 0; k < 5; k++) d.decal(r.pick(['leaves_brown', 'leaves_brown', 'moss']), p.x + r.range(-1.8, 1.8), p.z + r.range(-1.2, 1.6), r.range(1.2, 1.9), { alpha: 0.85 });
    d.set('roots', p.x - s * 1.3, p.z - 0.4, { gap: 0.2, hide: 40 }); for (let k = 0; k < 3; k++) d.put(r.pick(['fern_bronze', 'grass_b']), p.x + r.range(-1.6, 1.6), p.z + r.range(-0.6, 1.5), { s: 0.8, gap: 0.2, hide: 40 });
  } },
  // Somebody buried him, in a hurry, and somebody else left something on the grave. The next one is open.
  fosse: { form: 'salle', kinds: ['depart'], wake: 'grave', run(d, C, splat) {
    const { x, z } = d.entry, h = d.hall, s = 1.15, sin = Math.sin(GRAVE.turn), cos = Math.cos(GRAVE.turn), n = (a, b) => [x + a * cos + b * sin, z - a * sin + b * cos], here = { force: true, exact: true, over: true, flip: false }, [gx, gz] = n(...GRAVE.mid);      // along the grave, towards his head; across it, towards us
    d.marks.grave = { x: Math.round(gx * 1000) / 1000, z: Math.round(gz * 1000) / 1000, s }; const g = d.put('pit_left', gx, gz, { ...here, s }); d.landmark = { x: gx, z: gz }; d.guard({ x: gx, z: gz + 0.5 }, 18); d.reserve(gx, gz, 1.6); show(d, g, 18); mouth(d, gx, gz, s);
    splat.dab(gx, gz, 2.3, EARTH, 0.95, d.noise, 1.35); d.put('grave_b_2', ...n(1.62, GRAVE.mid[1] + 0.02), { ...here, s: 1.02 });
    const [ox, oz] = [x - 2.95, z + 1.0]; d.put('pit', ox, oz, { ...here, s }); mouth(d, ox, oz, s); d.guard({ x: ox, z: oz + 0.5 }, 14); d.reserve(ox, oz, 1.6); splat.dab(ox, oz - 0.3, 2.2, EARTH, 0.9, d.noise, 1.3);
    const w = d.set('spade_lantern', ox - 0.55, oz - 1.5, { s: 1, flip: false, gap: 0.05, hide: 60, exact: true }) || d.put('spade_lantern', ox - 0.3, oz - 1.55, { s: 1, flip: false, force: true, exact: true }); d.light('candles', w.x + 0.36, w.z + 0.2, { y: 0.5, radius: 5.2, intensity: 1.1 }); d.lit = true;
    // what somebody brought down
    const [px, pz] = n(1.0, -0.35); chest(d, 'bag', px, pz, { flip: false }); d.set('bowls', px + 0.62, pz + 0.12, { gap: 0.04, hide: 60, exact: true }); lit(d, px + 0.25, pz - 0.5, { s: 0.85, gap: 0.04 }, { radius: 4.6, intensity: 0.9 });
    for (const p of foot(d, C, 'side', 1.05, { x: h.x1, z: h.z0 + 1.6 })) if (lay(d, 'shroud_bench', p.x, p.z, { flip: false, s: 1 })) break;
    stash(d, [ox + 1.45, oz - 1.25], [h.x1 - 0.95, z + 2.0], [h.x1 - 1.6, h.z0 + 1.1], [h.x0 + 0.9, h.z0 + 1.0]);
  } },
  feu: { kinds: ['feu'], run(d, C, splat) { camp(d, C.x + C.side * C.r * 0.15, C.z, C.side, splat, EARTH); } },
  // Somebody was copying names, to know who was missing.
  pupitre: { idea: 'lecture', kinds: ['page'], run(d, C, splat) {
    const s = C.side, h = d.hall, [q] = foot(d, C, 'north', 1.1, { x: C.x + s * 0.4, z: h.z0 }); page(d, C, splat, desk(d, C, q)); const m = d.marks.page; row(foot(d, C, 'side', 1.05), 2, 1.7, (x, z) => lay(d, 'shroud_bench', x, z, { flip: s < 0, s: 1 }));
    folk(d, [['body', 0, 0]], m.x + s * 1.45, m.z + 1.5, s < 0, { side: s }); for (const [a, b] of [[-1.05, -0.3], [1.0, -0.4]]) candle(d, m.x + s * a, m.z + b, { out: true });
  } },
};
