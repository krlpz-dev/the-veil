// The village: what they were doing when it reached them, and what they had time to do. Every scene is a small picture composed round C {x, z, r, side}, seen from the south.
// Same rules as in scenes.foret.js. It burnt a few days ago: nothing here is old, everything is black, wet or covered with ash.
import { clipped, line } from './masonry.js';
import { camp } from './camps.js';
import { folk } from './folk.js';
import { page, listeners, onTable, onWall, show, chest, stash } from './scenes.foret.js';
import { corners, hearth, middle, rail, roomAt, walls } from './houses.js';

const FURROW = [1.5588, 0.9];      // from one piece of the furrow to the next, metres
const lamp = (d, ...at) => { for (let i = 0; i < at.length; i += 2) { const p = d.post(at[i], at[i + 1]); if (p) return p; } return null; };
const soot = (d, splat, x, z, r = 2.4) => { splat.dab(x, z, r, 2, 0.95, d.noise, 1.15); d.decal('ash', x, z, r, { alpha: 0.8 }); };
const dead = (d, x, z, f, side, o = {}) => folk(d, [['body', 0, 0]], x, z, f, { side, gap: 0.05, ...o })[0];
// One whole house, on the side s of the open place and behind it: as near as the way allows.
const house = (d, id, C, spots, o = {}) => d.first(id, spots.map(([a, b]) => [C.x + C.side * a, C.z + b]), { s: 1.03, gap: 0.3, hide: 12, flip: C.side < 0, ...o });
const smokes = (d, x, z, o = {}) => d.smoke(x, z, { y: 0.9, w: 1, h: 8.5, k: 0.7, hot: 0.6, ...o });
// Where the roof is gone: four walls round (x, z), and the floor between them.
const shell = (d, splat, x, z, w, h, side, o) => { const q = { x, z, w, h, a: 0, side }; soot(d, splat, x, z, Math.max(w, h) * 0.95); splat.dab(x, z, Math.min(w, h) * 0.75, 0, 0.6, d.noise, 1.3); return { q, n: roomAt(q), w: walls(d, q, o) }; };

export const SCENES = {
  // They stood in line from the well to the house, and handed the water on. The buckets are where they let go of them.
  seaux: { form: 'place', idea: 'seaux', people: true, kinds: ['solitude', 'embuscade', 'silence', 'meute'], run(d, C, splat) {
    const s = C.side, h = house(d, 'cottage_burnt', C, [[1.9, -C.r * 0.72], [2.4, -C.r * 0.6], [2.9, -C.r * 0.45], [3.3, -C.r * 0.3], [1.4, -C.r * 0.9]]); if (!h) return; const [cx, cz] = middle(h);
    soot(d, splat, cx, cz + 0.4, 3); d.fires = (d.fires ?? 0) + 1; hearth(d, cx, cz, h.s, 0.9); const e = [h.x - s * 1.55, h.z - 0.05]; let w = null, m = 0;
    for (const n of [3, 4, 2]) if ((w = d.set('well', e[0] - s * 1.63 * n - s * 0.7, e[1] + 0.76 * n + 0.5, { s: 1.04, gap: 0.2, hide: 40, flip: s < 0 }))) { m = n; break; }
    for (let k = 0; k < (m || 3); k++) d.set('buckets', e[0] - s * 1.63 * (k + 0.45), e[1] + 0.76 * (k + 0.45), { s: 1, gap: 0.05, over: true, flip: s < 0 });
    d.landmark = w || { x: e[0] - s * 1.6, z: e[1] + 0.7 }; if (w) { d.decal('puddle', w.x + s * 0.9, w.z + 0.9, 1.8); splat.dab(w.x, w.z + 0.5, 1.9, 1, 0.9, d.noise, 1.3); }
    const q = dead(d, e[0] - s * 1.7, e[1] + 1.75, s > 0, 0) || dead(d, e[0] - s * 3.1, e[1] + 0.1, s > 0, 0); if (q) d.decal('puddle', q.x - s * 0.6, q.z + 0.3, 1.5);
  } },
  // A cellar, bolted from above. The table has been pushed aside to do it.
  cave: { idea: 'cave', kinds: ['page', 'silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, x = C.x + s * C.r * 0.42, z = C.z - C.r * 0.22, { n } = shell(d, splat, x + s * 0.5, z - 0.3, 3, 2.5, s);
    if (d.node.kind === 'page') page(d, { ...C, x: C.x - s * 0.4, z: C.z - C.r * 0.1 }, splat);
    let t = null; for (const [a, b] of [[-0.6, 0.35], [0, 0.4], [0.5, 0.2], [-0.2, 0.9], [1, 0.5]]) if ((t = d.set('door_down', x + s * a, z + b, { s: 1.12, gap: 0.05, flip: s < 0, over: true }))) break; d.landmark = t || { x, z };
    d.set('table', ...n(s * 1.9, 0.6), { s: 1, gap: 0.1, hide: 30, flip: s > 0 }); d.set('chair', ...n(s * 0.8, -1.5), { gap: 0.1, hide: 20 }); d.set('barrel', ...n(s * 2.3, -1.6), { gap: 0.1, hide: 20 }); d.set('timbers', ...n(-s * 1.7, -1.7), { s: 0.85, gap: 0.05, hide: 20 });
    if (t) { d.decal('scratches', t.x + s * 0.2, t.z + 0.9, 1.3, { rot: r.range(-0.3, 0.3), alpha: 0.8 }); d.set('candles', t.x - s * 1.05, t.z - 0.5, { gap: 0.1, hide: 40, s: 0.95 }) && d.light('candles', t.x - s * 1.05, t.z - 0.4, { radius: 4.2, intensity: 0.95 }); }
    smokes(d, ...n(-s * 2, -2.1), { w: 0.6, h: 6, k: 0.5 });
  } },
  // Of the house, only the front is left, and its door. It was barred from the street. Those who were inside lie behind it.
  porte: { idea: 'porte', people: true, kinds: ['solitude', 'silence', 'embuscade'], run(d, C, splat) {
    const s = C.side, x0 = C.x + s * C.r * 0.62, L = (x, z, a, b, c, e, o) => clipped(d, line(x + a, z + b, x + c, z + e, 0.4), { t: 0.5, min: 0.5, edge: true, tall: true, ...o }); let x = x0, z = C.z - C.r * 0.18, best = -1e9;
    for (const a of [0, 0.4, 0.8, 1.2, 1.6]) for (const b of [0, -0.6, -1.2, 0.5]) { const X = x0 + s * a, Z = C.z - C.r * 0.18 + b, v = Math.min(1.75, d.toLane(X - s * 1.5, Z)) * 2 + Math.min(1.75, d.toLane(X - s * 1.5, Z - 2.6)) * 1.4 - a * 0.5 - Math.abs(b) * 0.2; if (v > best) { best = v; x = X; z = Z; } }
    soot(d, splat, x, z - 1.8, 2.8); const front = L(x, z, -1.75, 0, 1.75, 0, { h: 2.75, ruin: 0.2 }); d.landmark = { x, z: z + 0.5 };
    L(x, z, 1.75, -0.2, 1.8, -3.4, { h: 1.1, ruin: 0.55 }); L(x, z, -1.75, -0.6, -1.8, -3.4, { h: 0.6, ruin: 0.6 }); L(x, z, -1.75, -3.5, 1.8, -3.5, { h: 0.8, ruin: 0.55 });
    const door = onWall(d, front, 'door_barred', x, 0.02, 1.05, 1.6); if (door) d.guard({ x, z: z + 1 }, 12);
    for (const [a, b] of [[-0.3, -3.05], [0.7, -2.95]]) dead(d, x + a, z + b, a > 0, 0, { any: true }); d.set('beam', x + s * 0.5, z - 1.9, { s: 0.9, gap: 0.05, hide: 30, over: true }); smokes(d, x + s * 0.6, z - 2.4); d.set('bucket', x - s * 1.5, z + 0.75, { gap: 0.1 }); lamp(d, x - s * 2.6, z + 0.4, x + s * 2.6, z + 0.7);
  } },
  // It has been burning since the day before.
  brasier: { idea: 'brasier', kinds: ['solitude', 'embuscade', 'meute', 'silence'], run(d, C, splat) {
    const s = C.side, h = house(d, 'cottage_burnt', C, [[1.9, -C.r * 0.45], [2.3, -C.r * 0.25], [2.7, 0], [1.6, -C.r * 0.75], [3.2, 0.2]], { s: 1.08 }); if (!h) return; const [cx, cz] = middle(h); d.landmark = { x: h.x, z: h.z + 0.6 };
    d.fires = 2; hearth(d, cx, cz, h.s, 1.15); soot(d, splat, cx, cz + 0.6, 3.6); const [a, , , e] = corners(h), k = [(a[0] + e[0]) / 2, (a[1] + e[1]) / 2];
    d.set('timbers', k[0] - s * 0.95, k[1] + 0.85, { s: 0.95, gap: 0.1, hide: 20 }); d.set('beam', a[0] + s * 1.7, a[1] - 0.25, { s: 1, gap: 0.1, hide: 20, over: true }); d.set('barrel_burnt', a[0] - s * 0.2, a[1] + 0.75, { gap: 0.1, hide: 20 }); d.set('bundle', a[0] + s * 1.1, a[1] + 0.9, { gap: 0.1 });
  } },
  // The roof came down in one piece on those who had run inside.
  toit: { idea: 'toit', people: true, kinds: ['solitude', 'embuscade', 'silence'], run(d, C, splat) {
    const s = C.side, h = house(d, 'roof_down', C, [[2.2, -C.r * 0.3], [2.6, -C.r * 0.1], [1.9, -C.r * 0.6], [3.1, 0.2]], { s: 1.02, flip: s > 0 }); if (!h) return; const [a, , , e] = corners(h); d.landmark = { x: h.x, z: h.z + 0.5 }; soot(d, splat, h.x, h.z - 0.6, 3);
    dead(d, h.x - s * 0.55, h.z + 0.75, s > 0, 0); d.set('thatch', (a[0] + e[0]) / 2 - s * 0.9, (a[1] + e[1]) / 2 + 0.7, { gap: 0.1, hide: 20 }); d.set('ladder', h.x + s * 1.9, h.z + 0.35, { s: 1, gap: 0.05, over: true }); d.set('beam', h.x - s * 2.6, h.z + 0.7, { gap: 0.1, over: true }); smokes(d, h.x + s * 0.4, h.z - 2, { y: 1.8 }); lamp(d, h.x - s * 1.9, h.z + 1.2, h.x + s * 2.2, h.z + 1);
  } },
  // Those who had loaded everything. The fire went faster than the mules.
  charrettes: { idea: 'charrette', people: true, kinds: ['embuscade', 'meute', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side; let n = 0, first = null;
    for (const [a, b, id] of [[0.5, -0.05, 'cart_burnt'], [0.62, -0.62, 'cart_burnt'], [0.4, 0.55, 'cart']]) {
      const p = d.first(id, [[C.x + s * C.r * a, C.z + C.r * b], [C.x + s * C.r * (a + 0.2), C.z + C.r * b], [C.x + s * C.r * (a + 0.35), C.z + C.r * (b - 0.1)]], { s: r.range(1, 1.08), gap: 0.3, hide: 40, flip: s > 0, exact: true }); if (!p) continue; first ||= p; if (id === 'cart_burnt') { soot(d, splat, p.x, p.z + 0.2, 1.7); if (n++ === 0) { d.light('camp', p.x + s * 0.2, p.z - 0.1, { y: 0.75, radius: 5.4, intensity: 1.05, size: 0.75, also: [[-0.6, 0.55, 0.1, 0.5]] }); smokes(d, p.x, p.z - 0.2, { w: 0.6, h: 7.5, hot: 1 }); } }
    }
    if (!first) return; d.landmark = first; d.fires = (d.fires ?? 0) + 1; dead(d, first.x - s * 1.4, first.z + 1.05, s > 0, 0);
    const m = d.set('mule', first.x + s * 0.4, first.z + 1.9, { s: 1, gap: 0.15, hide: 30, flip: s > 0 }); if (m) d.decal('stain', m.x, m.z + 0.15, 2, { alpha: 0.8 }); for (const [a, b, id] of [[-0.4, 1.2, 'bundle'], [1.6, 0.9, 'crates'], [-1.8, 0.1, 'bundle'], [1.3, -1.2, 'chair'], [-1.1, 2.1, 'doll']]) d.set(id, first.x + s * a, first.z + b, { gap: 0.15, hide: 12 });
  } },
  // Every house of this row was made of wood, except this.
  cheminees: { idea: 'cheminees', kinds: ['silence', 'solitude', 'meute'], run(d, C, splat) {
    const s = C.side; let n = 0;
    for (const [a, b] of [[0.5, 0.18], [0.62, -0.42], [0.74, -1.02]]) {
      const p = d.first('chimney', [[C.x + s * C.r * a, C.z + C.r * b], [C.x + s * C.r * (a + 0.18), C.z + C.r * b], [C.x + s * C.r * (a + 0.36), C.z + C.r * b]], { s: 1 - n * 0.03, gap: 0.2, hide: 16, flip: s > 0, exact: true }); if (!p) continue; if (!n++) d.landmark = p;
      soot(d, splat, p.x - s * 0.3, p.z + 0.4, 2.1); d.set(n % 2 ? 'ash_heap' : 'timbers', p.x - s * 1.25, p.z + 0.55, { s: 0.85, gap: 0.1, hide: 12 }); if (n !== 2) smokes(d, p.x + s * 0.05, p.z - 0.2, { y: 4.1 * p.s, w: 0.4, h: 5, k: 0.5, hot: 0 });
      clipped(d, line(p.x + s * 1.4, p.z - 0.9, p.x + s * 1.5, p.z + 1.2, 0.4), { h: 0.55, t: 0.44, ruin: 0.55, min: 0.6, edge: true });
    }
  } },
  // Four walls, the sky, and a table that was laid.
  table: { idea: 'table', people: true, kinds: ['silence', 'solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, f = s > 0, x = C.x + s * C.r * 0.5, z = C.z - C.r * 0.3, { n, w } = shell(d, splat, x + s * 0.4, z - 0.2, 2.9, 2.4, s), p = d.first('table_long', [[x + s * 0.3, z - 0.1], [x + s * 0.7, z - 0.1], [x + s * 1.1, z + 0.1]], { s: 1, gap: 0.1, hide: 40, flip: f }); d.landmark = p || { x, z }; if (!p) return;
    onTable(d, p); dead(d, p.x - s * 0.35, p.z + 1.05, f, s); dead(d, p.x + s * 1.7, p.z + 0.65, f, 0); onWall(d, w.back, 'window_bars', x + s * 0.7, 0.95, 0.85, 1.7); d.set('barrel', ...n(s * 2.3, -1.6), { gap: 0.1, hide: 20 }); d.set('chimney', ...n(s * 2.6, -2.1), { s: 0.9, gap: 0.05, hide: 14 }); d.set('beam', ...n(-s * 1.9, 1.2), { s: 0.9, gap: 0.05, over: true });
  } },
  // It hung over the square. It fell through both floors.
  cloche: { idea: 'cloche', kinds: ['silence', 'solitude', 'embuscade'], run(d, C, splat) {
    const s = C.side, p = d.first('bell', [[C.x + s * C.r * 0.35, C.z - C.r * 0.25], [C.x + s * C.r * 0.55, C.z - C.r * 0.2], [C.x + s * C.r * 0.75, C.z - C.r * 0.1]], { s: 1.15, gap: 0.3, hide: 40, flip: s < 0 }); if (!p) return; d.landmark = p;
    soot(d, splat, p.x + s * 0.3, p.z, 2.2); d.decal('cracks', p.x, p.z + 0.3, 2.6, { alpha: 0.95 }); for (const [id, a, b, q] of [['timbers', 1.7, -0.5, 1], ['beam', -0.4, 1.0, 1], ['slates', 0.4, -1.6, 0.95], ['beam', 1.9, 0.9, 0.9], ['shutter', -1.6, -0.3, 1]]) d.set(id, p.x + s * a, p.z + b, { s: q, gap: 0.1, hide: 14, over: true });
    clipped(d, line(p.x - s * 1.5, p.z - 2.7, p.x + s * 2.9, p.z - 2.8, 0.4), { h: 2.4, t: 0.55, ruin: 0.5, min: 0.8, edge: true, tall: true }); clipped(d, line(p.x + s * 2.95, p.z - 2.8, p.x + s * 3.05, p.z + 0.6, 0.4), { h: 1.3, t: 0.55, ruin: 0.55, min: 0.6, edge: true }); smokes(d, p.x + s * 2, p.z - 1.6, { w: 0.6, h: 7, k: 0.55 }); lamp(d, p.x - s * 1.6, p.z + 0.5, p.x - s * 1.4, p.z - 1);
  } },
  // The belfry came down whole, and stands in the middle of the square with its bell. Nobody is there, and there is a rope: src/game/bell.js. Only where the way was drawn for it (PLACES, src/data/seldom.js).
  tocsin: { form: 'place', idea: 'cloche', kinds: [], run(d, C, splat) {
    const s = 1, x = C.x, z = C.z - C.r * 0.55, p = d.set('belfry', x, z, { s, flip: false, force: true, exact: true }); if (!p) return; d.quiet = true; d.bar(x - 1.05, z - 0.1, x + 1.05, z - 0.1, 0.32, 4.6); d.landmark = { x, z: z + 1.5 }; d.marks.bell = { x: p.x, z: p.z, s, dx: 0, to: { x: p.x, z: p.z + 1.45 }, doors: [] }; d.reserve(x, z + 1.6, 1.5);
    soot(d, splat, x, z, 2.6); d.decal('cracks', x, z + 0.4, 3, { alpha: 0.95 }); for (const [id, a, b, q] of [['slates', -2.1, 0.1, 0.9], ['beam', 2.2, 0.35, 0.9], ['rubble_b', -1.3, 0.75, 0.9], ['rubble_b', 1.35, 0.6, 0.8], ['timbers', 2.5, -1.1, 0.9]]) d.set(id, x + a, z + b, { s: q, gap: 0.05, hide: 14, over: true });
    lamp(d, x - 2.6, z + 1.5, x + 2.7, z + 1.5, x - 3, z + 0.6);
  } },
  // Two men, a chest that is open, and nothing else in the square: src/game/brawl.js.
  vivants: { form: 'place', idea: 'coffre', kinds: [], run(d, C, splat) {
    const s = C.side, p = d.first('chest', [[C.x + s * C.r * 0.3, C.z - C.r * 0.42], [C.x + s * C.r * 0.45, C.z - C.r * 0.3], [C.x + s * C.r * 0.1, C.z - C.r * 0.5]], { s: 1, gap: 0.5, hide: 20, flip: s < 0, exact: true }); if (!p) return; d.props.splice(d.props.indexOf(p), 1);       // the game puts it there itself, open
    const l = d.lanes[0], road = [], x = p.x - s * 1.5, z = p.z + 2.2, r2 = (v) => Math.round(v * 100) / 100; for (let k = d.uAt(p.z) * l.total + 1; k < l.total - 0.3; k += 1) { const q = d.at(k / l.total); if (d.exits.some((e) => q.z < e.z + 0.2)) break; road.push([r2(q.x), r2(q.z)]); }
    d.landmark = { x, z }; d.reserve(x, z, 2.6); d.reserve(p.x, p.z + 0.9, 1); d.guard({ x, z }, 14); d.marks.brawl = { x: p.x, z: p.z, flip: !!p.flip, to: { x: r2(p.x), z: r2(p.z + 0.95) }, men: [{ x: r2(x - 1), z: r2(z + 0.3) }, { x: r2(x + 1), z: r2(z - 0.2) }], road };
    soot(d, splat, x, z, 2.4); d.decal('stain', x - 0.5, z + 0.4, 1.4, { alpha: 0.6 }); lamp(d, p.x + s * 1.2, p.z + 0.2, p.x + s * 1.3, p.z + 0.9, p.x - s * 1.2, p.z - 0.3);
  } },
  // The house has burnt, and the trapdoor in its floor is open. What is under it: src/world/cellar.js, src/game/sleepers.js. Never drawn (src/data/seldom.js).
  dormeurs: { idea: 'cave', kinds: [], run(d, C, splat) {
    const s = C.side, x = C.x + s * C.r * 0.42, z = C.z - C.r * 0.22, { n } = shell(d, splat, x + s * 0.5, z - 0.3, 3.1, 2.6, s, { open: true }), here = { exact: true, over: true, any: true }, [tx, tz] = n(-s * 0.1, 0.15), t = d.put('trapdoor', tx, tz, { ...here, s: 1.02, force: true, flip: s < 0 }), e = d.node.exits[0]; d.quiet = true; d.landmark = { x: t.x, z: t.z }; d.reserve(t.x, t.z, 1.5); d.reserve(t.x - s * 1.6, t.z + 1, 0.9);
    d.exits.push({ x: Math.round(t.x * 100) / 100, z: Math.round((t.z + 0.12) * 100) / 100, r: 0.62, side: 'trail', next: e.next, to: e.to, trail: true });
    for (const [id, a, b, q] of [['table', s * 2.1, 0.9, 1], ['chair', s * 1.5, -1.7, 0.95], ['timbers', -s * 1.7, -1.8, 0.85], ['shoes', -s * 1.5, 1.5, 1], ['bundle', s * 0.6, 1.75, 0.9]]) d.set(id, ...n(a, b), { s: q, gap: 0.1, hide: 24, flip: s > 0 });
    const c = d.set('candles', t.x + s * 1.25, t.z - 0.5, { gap: 0.05, hide: 50, s: 0.9, exact: true, over: true }); if (c) d.light('candles', c.x, c.z + 0.1, { radius: 4.4, intensity: 0.95 }); smokes(d, ...n(-s * 2, -2.1), { w: 0.6, h: 6, k: 0.5 });
  } },
  // Nobody opened the pen.
  enclos: { idea: 'auge', kinds: ['solitude', 'embuscade', 'silence'], run(d, C, splat) {
    const s = C.side, p = d.first('mule', [[C.x + s * C.r * 0.45, C.z - C.r * 0.1], [C.x + s * C.r * 0.65, C.z - C.r * 0.1], [C.x + s * C.r * 0.8, C.z]], { s: 1.05, gap: 0.2, hide: 40, flip: s > 0 }); if (!p) return; d.landmark = p; splat.dab(p.x + s * 0.4, p.z, 2.8, 1, 0.95, d.noise, 1.2); d.decal('stain', p.x, p.z + 0.2, 1.8, { alpha: 0.6 }); d.decal('puddle', p.x + s * 1.4, p.z - 0.9, 1.7);
    d.set('trough', p.x + s * 1.2, p.z - 1.75, { gap: 0.15, hide: 20, flip: s < 0 }); d.set('mule', p.x + s * 2.3, p.z + 0.4, { s: 0.98, gap: 0.1, hide: 30, flip: s < 0 }); rail(d, p.x - s * 0.9, p.z - 2.6, 3, s); rail(d, p.x + s * 0.5, p.z + 1.35, 2, s); rail(d, p.x - s * 1.5, p.z - 2.2, 1, -s); d.set('thatch', p.x + s * 3.1, p.z - 1.4, { gap: 0.1, hide: 14 });
  } },
  // The smith's yard. His fire was the only one they had not been afraid of.
  forge: { idea: 'forge', people: true, kinds: ['solitude', 'embuscade', 'meute'], run(d, C, splat) {
    const s = C.side, p = d.first('chimney', [[C.x + s * C.r * 0.62, C.z - C.r * 0.55], [C.x + s * C.r * 0.8, C.z - C.r * 0.5], [C.x + s * C.r * 0.95, C.z - C.r * 0.35]], { s: 1.02, gap: 0.2, hide: 20, flip: s > 0, exact: true }); if (!p) return; d.landmark = { x: p.x - s * 0.5, z: p.z + 0.9 }; soot(d, splat, p.x - s * 0.6, p.z + 1, 2.7);
    const k = p.flip ? -1 : 1; d.light('embers', p.x - k * 0.25, p.z + 0.55, { y: 0.5, radius: 4.6, intensity: 1.2 }); smokes(d, p.x, p.z - 0.2, { y: 4.1, w: 0.42, h: 5.5, k: 0.6, hot: 0 }); for (const [id, a, b, q] of [['anvil', -1.45, 1.35], ['trough', 1.2, 1.6, { flip: s < 0 }], ['firewood', 1.9, 0.1], ['barrel', -1.9, -0.2], ['crates', 2.5, 1.1]]) d.set(id, p.x + s * a, p.z + b, { gap: 0.12, hide: 16, ...q }); dead(d, p.x - s * 0.35, p.z + 1.9, s > 0, 0);
    clipped(d, line(p.x - s * 1.2, p.z - 1.1, p.x + s * 2.9, p.z - 1.15, 0.4), { h: 1.7, t: 0.5, ruin: 0.5, min: 0.7, edge: true, tall: true });
  } },
  // Somebody had begun to bury them, in the kitchen garden, one after the other.
  jardin: { idea: 'tombes', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, s = C.side, p = d.first('grave_open', [[C.x + s * C.r * 0.35, C.z + C.r * 0.05], [C.x + s * C.r * 0.55, C.z], [C.x + s * C.r * 0.75, C.z]], { s: 1.05, gap: 0.3, hide: 40, flip: s < 0 }); if (!p) return; d.landmark = p; splat.dab(p.x, p.z, 1.9, 0, 0.95, d.noise, 1.25);
    for (const [q, n, u] of [[-1.7, 3, 0.1], [-3.1, 3, 0.7]]) for (let k = 0; k < n; k++) { const g = d.set(k === 1 ? 'grave_b' : 'grave_a', p.x + s * (u + k * 1.2), p.z + q + r.range(-0.06, 0.06), { gap: 0.35, hide: 40, s: r.range(0.92, 1), flip: s < 0 }); if (g) splat.dab(g.x, g.z + 0.7, 0.72, 0, 0.85, d.noise, 1.5, 1.57); }
    d.set('corpse_lying', p.x + s * 1.9, p.z + 0.55, { s: 1, gap: 0.1, hide: 30, exact: true }); rail(d, p.x - s * 1.4, p.z - 4, 3, s); lamp(d, p.x - s * 1.6, p.z - 0.6, p.x + s * 1.8, p.z - 0.6, p.x - s * 1.4, p.z + 0.9);
  } },
  // One furrow, perfectly straight. It comes from where one cannot see, goes over the road and through a fence, and stops at a plough. No beast, and nobody at the handles. The share has struck something.
  sillon: { form: 'lisiere', idea: 'sillon', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const s = C.side, p = d.first('plough', [[C.x + s * C.r * 0.4, C.z], [C.x + s * C.r * 0.55, C.z - C.r * 0.15], [C.x + s * C.r * 0.4, C.z + C.r * 0.3], [C.x + s * C.r * 0.7, C.z + C.r * 0.1], [C.x + s * C.r * 0.3, C.z - C.r * 0.3]], { s: 1, gap: 0.3, hide: 40, flip: s < 0, exact: true }); if (!p) return; d.landmark = { x: p.x, z: p.z }; d.light('moon', p.x, p.z + 0.4, { radius: 5.5, intensity: 0.9, far: true });
    const [u, v] = FURROW, at = (k, off = 0) => [p.x - s * (u * k + 0.5 * off), p.z - v * k + 0.866 * off], here = { s: 1, flip: s < 0, force: true, exact: true, rot: 0 };
    d.set('yoke', p.x + s * 2.1, p.z + 0.85, { ...here, force: false, gap: 0.05, hide: 40, over: true }); const [cx, cz] = [p.x + s * 1.1, p.z + 0.98]; if (d.toLane(cx, cz) > 1.8 && d.set('crock', cx, cz, { ...here, live: true })) { d.hoard = { what: 'crock', id: 'crock', x: cx, z: cz, flip: s < 0 }; d.reserve(cx, cz + 0.4, 0.7); d.guard({ x: cx, z: cz }, 14); }
    let fence = 0; for (let k = 1; k < 12; k++) { const [x, z] = at(k); if (fence || d.toLane(x, z) < 1.6 || x * s > p.x * s - 2) continue; for (const [m, n] of [[1, 1], [2, 2], [-1, -1], [-2, -2]]) if (d.set('fence', x + s * 1.16 * m, z - 0.64 * n, { gap: 0.1, s: 1, flip: s < 0, hide: 12, exact: true })) fence++; if (fence) d.set('beam', x + s * 0.2, z + 0.75, { s: 0.55, gap: 0, hide: 20, over: true, flip: s < 0 }); }
    for (let k = 0; k < 15; k++) { const [x, z] = at(k + 0.07); if (Math.abs(x) > d.W / 2 + 3.5 || z < d.b.minZ - 2) break; d.set(k % 2 ? 'furrow_b' : 'furrow', x, z, here); splat.dab(x, z, 0.85, 0, 0.7, d.noise, 2, s * 0.52); if (k) { d.reserve(x, z, 0.75); d.reserve(x + s * u / 2, z + v / 2, 0.75); } }
  } },
  // They had put everything on it. It went over in the middle of the street, and what was on top has rolled the farthest: a horse made of wood, which has fallen on its feet and looks the other way.
  renversee: { form: 'rue', idea: 'jouet', people: true, kinds: ['solitude', 'embuscade', 'silence'], run(d, C, splat) {
    const s = C.side, near = [2.5, 2.9, 3.3, 3.8].flatMap((m) => [-0.35, -0.15, -0.5, 0, 0.2].map((k) => { const z = C.z + C.r * k; return [d.at(d.uAt(z)).x + s * m, z]; }));       // as close to the way as it can lie
    const p = d.first('cart_over', near, { s: 1.04, gap: 0.3, hide: 40, flip: s < 0, exact: true, wide: 0 }); if (!p) return; d.landmark = { x: p.x, z: p.z + 0.4 };
    splat.dab(p.x, p.z + 0.4, 2.2, 1, 0.8, d.noise, 1.4); for (const [id, a, b, q] of [['bundle', -0.9, 1.15, 1], ['bundle', 0.35, 1.0, 0.9], ['bowls', -0.2, 1.55, 1], ['chair', 1.35, 0.75, 0.95], ['blankets', -1.75, 0.95, 1], ['shoes', 0.95, 1.75, 1], ['bucket', -2.2, 0.1, 1]]) d.set(id, p.x + s * a, p.z + b, { s: q, gap: 0.05, hide: 30, over: true, flip: s < 0 });
    const w = d.at(Math.max(0.12, d.uAt(p.z + 2.2))), round = (v) => Math.round(v * 100) / 100; d.marks.toy = { id: 'horse', x: round(w.x), z: round(w.z), yaw: -s * 1.3 }; d.reserve(w.x, w.z, 0.9); d.guard({ x: w.x, z: w.z }, 14); lamp(d, p.x - s * 1.9, p.z - 0.4, p.x + s * 1.9, p.z + 0.2, p.x - s * 2.1, p.z + 0.6);
  } },
  // A fire they have lit where one could still sit down: in the street, or between four walls.
  feu: { kinds: ['feu'], run(d, C, splat) {
    const { r } = d, s = C.side, { x, z, id } = camp(d, C.x, C.z, s, splat, 0), k = r.next(); d.most = 0;
    if (k < 0.5 && id !== 'grange') walls(d, { x: x + s * 0.9, z: z - 0.5, w: 3.3, h: 2.9, a: 0, side: s }); else if (!/fuite|grange/.test(id)) d.put('cart_burnt', x + s * C.r * 0.75, z - C.r * 0.66, { gap: 0.3, hide: 30 }); d.post(x - s * C.r * 0.8, z - C.r * 0.5, {}, { radius: 3.6, intensity: 0.7 });
  } },
  // Somebody read aloud in the only house that still had its walls. Those who listened died there.
  pupitre: { people: true, idea: 'lecture', kinds: ['page'], run(d, C, splat) { page(d, C, splat); listeners(d, C, splat); const m = d.marks.page; walls(d, { x: m.x + C.side * 0.7, z: m.z - 0.3, w: 3.4, h: 2.7, a: 0, side: C.side }); soot(d, splat, m.x + C.side * 1.6, m.z - 1.6, 2); d.set('timbers', m.x + C.side * 3, m.z - 1.7, { s: 0.9, gap: 0.1, hide: 14 }); } },
  // Where a life begins (see STARTS in scenes.foret.js). He went down the well and held on to the rope, until there was nobody left to hear him.
  // back: the top of its near side is as deep as the inner edge of the stones. Hands on the stones are in front of it, what is still in the well is behind.
  puits: { kinds: ['depart'], form: 'rue', wake: 'well', way: (zi, zo, m) => [[0, zi, 1.6], [m * 2.0, zi - 0.4, 1.5], [m * 2.6, zi - 2.4, 1.6], [m * 2.4, zi - 5.0, 1.8], [m * 1.0, zi - 7.9, 2.3], [m * 0.3, zi - 10.5, 2.5], [-m * 1.4, zi - 12.8, 2.4]], run(d, C, splat) {
    const m = C.side, { x, z } = C, n = (a, b) => [x + m * a, z + b], f = m < 0, s = 1.1, c = z - 1.5, o = { s, force: true, exact: true, over: true, flip: f }; d.landmark = { x, z: c };
    show(d, d.put('well_deep', x, c - 0.646 * s, o), 14); d.put('well_front', x, c + 0.531 * s, { ...o, back: 0.15 }); d.solids.push({ type: 'circle', x: x - m * 0.22, z: c, r: 0.88, h: 0.9, cast: 0.7 });      // a little aside: whoever walks straight on slides round it, on the side of the way d.reserve(x, c, 1.3); splat.dab(x, z - 0.2, 1.7, 1, 0.95, d.noise, 1.5);
    // what he will need is against the stones; what they hid hangs from the other rope
    chest(d, d.r.pick(['chest', 'barrel', 'chest']), ...n(-2.05, -0.75), { flip: !f }); d.put('bucket', ...n(-1.3, 0.7), { gap: 0.1 });
    // the house they were trying to save
    let h = null; for (const a of [-3.0, -3.4, -3.8, -4.3]) if ((h = d.set('cottage_burnt', ...n(a, -4.7), { s: 1.03, gap: 0.2, hide: 40, exact: true, flip: f }))) break; if (h) { const [cx, cz] = middle(h); show(d, h); soot(d, splat, cx, cz + 0.6, 3.4); hearth(d, cx, cz, h.s, 1.05); d.fires = 1; }
    d.set('buckets', ...n(-1.55, -2.75), { s: 1, gap: 0.05, over: true, flip: !f }); dead(d, ...n(-0.65, -4.5), f, 0); dead(d, ...n(3.1, -6.9), !f, 0, { any: true }); dead(d, ...n(-1.9, -10.9), f, 0);
    const k = d.set('cart_burnt', ...n(4.5, -8.9), { s: 1.02, gap: 0.25, hide: 40, flip: !f }); if (k) { soot(d, splat, k.x, k.z + 0.2, 1.8); smokes(d, k.x, k.z - 0.2, { w: 0.6, h: 7, k: 0.55 }); }
    d.set('bundle', ...n(4.2, -3.2), { gap: 0.15 }); d.set('timbers', ...n(-2.7, -9.6), { s: 0.95, gap: 0.2, hide: 20 }); lamp(d, ...n(3.9, -1.0), ...n(2.9, -10.3), ...n(-3.4, -9.6));
    stash(d, n(-0.95, -0.35), n(4.2, -3.9), n(-2.2, -10.3), n(3.5, -8.4));
  } },
};
