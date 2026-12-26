// Castle: what the court is used for. C {x, z, r, a, side, up, k, P, H}: P(k, s, o) = beside the high wall of side k, s metres from its outer corner, o metres in;
// H(along, across) = from the middle, towards the far end, towards the long high wall. form: the plan of the place, see cour.js.
import { exact as Math } from '../core/exact.js';
import { TAU } from '../core/mathx.js';
import { before, page, onTable, stash } from './scenes.foret.js';
import { camp } from './camps.js';
import { folk, rows, gaze } from './folk.js';
import { leads } from './donjon.js';

const brazier = (d, x, z) => { const p = d.put('brazier', x, z, { gap: 0.4, hide: 40, s: 1 }); if (p) d.light('brazier', p.x, p.z); return p; };
const candle = (d, x, z, s = 1) => d.put('candles', x, z, { gap: 0.15, s, hide: 30 });
const xy = ([x, z]) => ({ x, z });
const FIGHT = ['solitude', 'meute', 'embuscade', 'silence'];
// The first of these places where something of radius r can stand without blocking a way.
const seat = (d, C, r) => { const s = C.side; for (const [x, z] of [[1.9, -1.6], [2.7, -1.9], [0, -2.9], [3.3, -0.4], [-2.4, -1.8], [2.6, 1.2], [-3.3, -0.2], [0, 0.6]]) if (d.clear(C.x + s * x, C.z + z, r)) return { x: C.x + s * x, z: C.z + z }; return { x: C.x + s * 3, z: C.z - 1 }; };

// The last place there is. What came out of the breach has fallen here for so long that the ground is pale with it, and whoever stands on it is seen from far. He writes at the far end, between two women of stone, with the only warm light; what keeps him lies across the way.
function last(d, C) {
  d.snow = 1; d.marks.medallion = { x: C.x, z: C.z }; d.landmark = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 }); d.light('moon', C.x, C.z - 0.5, { radius: 9, intensity: 1.1, far: true });
  const x = C.x, z = Math.round((C.z - 5.2) * 100) / 100, id = d.r.pick(['statue_veiled', 'statue_veiled_2']); d.marks.scribe = { x, z }; d.set('boulders_b', x, z - 0.34, { s: 0.74, flip: false, force: true, soft: true, exact: true, rot: 0 }); d.solids.push({ type: 'circle', x, z, r: 0.62, h: 0.9, cast: 0 }); d.alone(x, z + 0.3, 2.5);
  for (const k of [-1, 1]) d.set(id, x + k * 2.15, z - 0.75, { s: 1.18, force: true, exact: true, flip: k > 0 }); for (const [u, v] of [[-0.85, -0.05], [0.95, 0.2]]) d.set('candles', x + u, z + v, { force: true, s: 0.8, flip: u > 0 }); d.light('candles', x + 0.3, z + 0.6, { y: 1.1, radius: 4.6, intensity: 1.25 });
  for (const [u, v, a] of [[-1.5, 0.7, 0.4], [-0.5, 1.15, -0.5], [0.6, 1.0, 2.8], [1.55, 0.95, 0.9], [-1.0, 1.75, 3.5], [0.2, 2.0, 0.1], [1.2, 1.9, -0.8]]) d.decal('page_ground', x + u, z + v, 0.62, { rot: a });
}

export const SCENES = {
  // Nothing but the eye, and the light that waits round it.
  boss: { kinds: ['boss'], run(d, C) {
    if (d.node.end) { last(d, C); return; }
    d.marks.medallion = { x: C.x, z: C.z }; d.landmark = { x: C.x, z: C.z }; d.decal('medallion', C.x, C.z, 7.2, { rot: 0 });
    const id = d.r.pick(['statue_veiled', 'statue_veiled_2']); // two women of stone, the same one twice, behind him
    for (const k of [-1, 1]) { const p = C.P(k, C.a * 1.4, 1.15), q = C.P(k, C.a * 0.42, 1.2); d.put(id, p[0], p[1], { s: 1.18, gap: 0.3, hide: 40, exact: true, flip: k > 0 }); brazier(d, q[0], q[1]); }
  } },
  // The last watch. They built the barricade on the wrong side: it faces the castle.
  garde: { form: 'lice', people: true, kinds: FIGHT, run(d, C) {
    const { H, up } = C, f = up > 0; d.landmark = xy(H(1.4, 2.2));
    for (const [id, u, v, o] of [['weapon_rack', 1.4, 2.45, { flip: f }], ['weapon_rack', 4.4, 2.45, { flip: f }], ['crates', 2.3, 1.15], ['barrel', 2.4, 2.1], ['stakes', -3.7, -1.5], ['stakes', 3.7, 1.35], ['crates', -3.6, -2.55], ['barrel', -1.9, -2.6], ['weapon_rack', -5.4, -2.5, { flip: f }]]) d.put(id, ...H(u, v), { gap: 0.35, hide: 20, ...o });
    d.set('helmets', ...H(0.9, 1.6), { gap: 0.1, flip: !f, exact: true }); folk(d, [['body', 0, 0], ['body', 0.1, 1.05]], ...H(5.4, 1.55), f, { gap: 0.2 }); brazier(d, ...H(-1.6, -1.75));
  } },
  // A trough for the horses. There were no horses.
  auge: { form: 'lice', people: true, idea: 'auge', kinds: FIGHT, run(d, C, splat) {
    const { H, up } = C, q = H(1.5, 2.4), p = d.set('trough', q[0], q[1], { gap: 0.3, hide: 40, s: 1.1, flip: up < 0 }); d.landmark = p || xy(H(1.4, 2)); if (!p) return;
    for (const u of [1.05, 2.05]) folk(d, [['body', 0, 0]], ...H(u, 1.3), up < 0, { gap: 0.1 }); folk(d, [['body', 0, 0]], ...H(-4.6, -2.1), up > 0); d.decal('puddle', ...H(1.2, 1.3), 2.2); splat.dab(p.x, p.z, 1.6, 2, 0.6, d.noise);
    for (const [u, v] of [[-4.4, 2.4], [-3.3, 2.5]]) d.put('bowls', ...H(u, v), { gap: 0.2 }); d.put('barrel', ...H(-5.2, 2.4), { gap: 0.3 }); d.put('cage', ...H(4.4, 2.2), { gap: 0.4, hide: 16 }); brazier(d, ...H(3.3, 2.5));
  } },
  // The bread is cut. Nobody has begun, and a few of them are still on the floor.
  banquet: { form: 'nef', people: true, idea: 'table', kinds: FIGHT, run(d, C) {
    const { H, up } = C, f = up < 0; let n = 0;
    for (const u of [-3.3, -0.55, 2.2]) { const q = H(u, 1.75), p = d.set('table_long', q[0], q[1], { gap: 0.2, hide: 50, s: 1.05, flip: f, exact: true }); if (!p) continue; if (!n++) d.landmark = p; onTable(d, p, 0.82, 0.9); if (u > -1) d.light('candles', p.x, p.z + 0.2, { y: 1.3, radius: 4.4, intensity: 0.95 }); }
    d.landmark ||= xy(H(0, 1.7)); folk(d, [-4.2, -3.1, -1.95, -0.85, 0.28, 1.4, 2.5].map((u) => ['body', 0, u * (up > 0 ? 1 : -1)]), ...H(0, 0.42), f, { gap: 0.2 });
    d.put('chair', ...H(4.1, 1.7), { gap: 0.3, flip: f }); d.put('barrel', ...H(-5.6, 2.6), { gap: 0.3 }); d.decal('stain', ...H(0.4, 0.4), 1.6);
  } },
  // They died before a chair with a sheet over it.
  audience: { form: 'nef', people: true, idea: 'audience', kinds: FIGHT, run(d, C, splat) {
    const { H, up, L } = C, end = Math.max(L[1], L[-1]) / 2, q = H(end - 1.25, 2.35), p = d.set('chair_covered', q[0], q[1], { gap: 0.2, hide: 60, s: 1.2, flip: up > 0, exact: true }); d.landmark = p || xy(H(end - 1.4, 2)); if (!p) return; d.reserve(p.x, p.z + 0.5, 1.5); // nothing of the walls comes in front of it
    for (const [u, v] of [[-0.55, -0.75], [-0.75, 0.55]]) candle(d, ...H(end - 1.25 + u, 2.35 + v)); d.light('candles', p.x, p.z + 0.7, { radius: 5, intensity: 1.05 });
    rows(d, ['body', 'couple', 'body'], [3, 3, 3, 2], ...H(end - 3.7, 1.55), up > 0, { step: 0.98, deep: 1.3, gap: 0.2 }); splat.dab(...H(end - 3, 1.6), 2, 2, 0.5, d.noise, 1.7, -up * Math.PI / 4);
  } },
  // The king has gone, his chair is there, and so is what he had on his head. An event by itself: src/game/crown.js.
  trone: { form: 'nef', kinds: [], run(d, C) {
    const { H, up, L } = C, end = Math.max(L[1], L[-1]) / 2, U = end - 1.25, V = 0.2, q = H(U, V), p = d.set('chair_covered', q[0], q[1], { gap: 0.2, hide: 60, s: 1.35, flip: up > 0, exact: true }) || { x: q[0], z: q[1] }; d.landmark = p; d.reserve(p.x, p.z + 0.5, 1.5);
    for (const [u, v] of [[-0.2, -1.15], [-0.15, 1.2]]) candle(d, ...H(U + u, V + v)); d.light('candles', p.x, p.z + 0.7, { radius: 5.4, intensity: 1.2 });
    const to = H(U - 1, V), spots = [[-2.5, -1.25], [-2.7, 1.2], [-2.3, -2.45], [-2.35, 2.4], [-3.8, -0.95], [-3.65, -2.15], [-3.9, 1.05], [-3.75, 2.2], [-5, -1.4], [-5.1, 1.3], [-4.9, -2.6]].map(([u, v]) => H(U + u, V + v)); for (const [x, z] of spots) d.reserve(x, z, 0.4);
    d.marks.crown = { x: p.x, z: p.z, side: up > 0 ? -1 : 1, to: xy(to), spots };
  } },
  // They have shut it in there, they have died, and they still walk round it. An event by itself: src/game/cage.js. The side one sees best is the door, and the game hangs it there itself.
  bete: { form: 'cage', kinds: [], run(d, C, splat) {
    const { x, z, side: s } = C, h = 1.35, q = h * Math.SQRT1_2, w = h * Math.SQRT2; d.landmark = { x, z }; d.reserve(x, z, 3.4); d.marks.cage = { x, z, side: s, solid: d.solids.length, to: { x: x + s * 1.42, z: z + 1.42 } };
    d.bar(x, z + w, x + s * w, z, 0.1, 3.4); d.bar(x, z + w, x - s * w, z, 0.1, 3.4); d.bar(x, z - w, x + s * w, z, 0.1, 3.4); d.bar(x, z - w, x - s * w, z, 0.1, 3.4);
    for (const [u, v, k] of [[-s * q, q, -s], [-q, -q, 1], [q, -q, -1]]) d.hang('portcullis', x + u, z + v, (k * Math.PI) / 4, { force: true, y: 0, s: h });
    d.decal('stain', x, z, 2.6); d.decal('stain', x + s * 1.2, z + 1.3, 1.6); splat.dab(x, z, 3, 2, 0.7, d.noise); { const p = d.set('brazier', x - s * 0.85, z + 1.95, { gap: 0, force: true, exact: true, s: 1 }) || { x: x - s * 0.85, z: z + 1.95 }; d.light('brazier', p.x, p.z, { y: 1.5, radius: 6.4, intensity: 1.25 }); d.put('candles', x + s * 0.5, z - 0.9, { force: true, s: 1 }); d.light('candles', x + s * 0.4, z - 0.5, { y: 0.9, radius: 3.4, intensity: 1.1 }); }
  } },
  // It came down on them. It still burns.
  lustre: { form: 'nef', people: true, idea: 'lustre', kinds: FIGHT, run(d, C, splat) {
    const { up } = C; let o = 0, p = null; for (o of [0, -1.1, -2.2, 1]) if ((p = d.set('chandelier', ...C.H(0.2 + o, 1.7), { gap: 0.1, hide: 60, s: 1.35 }))) break; const H = (u, v) => C.H(u + o, v); d.landmark = p || xy(H(0, 1.3)); if (!p) return;
    d.decal('cracks', p.x, p.z, 3.4); d.light('candles', p.x, p.z + 0.3, { y: 0.7, radius: 5.4, intensity: 1.15 }); d.set('corpse_lying', ...H(0.2, 0.62), { gap: 0.05, flip: up > 0 }); d.decal('stain', ...H(0.1, 0.8), 2);
    folk(d, [['body', 0, -2.5], ['body', 0, -1.45], ['body', 0, 1.45], ['body', 0, 2.5]], ...H(0.2, 0.5), up < 0, { gap: 0.1 }); for (const u of [-4.4, 4.3]) d.put('bench', ...H(u, 2.2), { gap: 0.3, flip: up > 0 }); splat.dab(p.x, p.z, 1.7, 2, 0.55, d.noise);
  } },
  // A loom, and those who died round it.
  metier: { people: true, idea: 'metier', kinds: FIGHT, run(d, C, splat) {
    const s = C.side, f = s > 0, g = gaze(f); let p = null; for (const [t, u, o] of [[s, 1.16, 1.75], [s, 1.3, 1.9], [s, 1.0, 1.75], [s, 0.85, 1.9], [s, 1.5, 2], [s, 0.7, 2.1], [s, 0.5, 2.3], [s, 1.62, 1.6]]) if ((p = d.set('loom', ...C.P(t, C.a * u, o), { gap: 0.2, hide: 60, s: 1.1, flip: !f, exact: true }))) break; d.landmark = p || { x: C.x + s * 2.5, z: C.z - 3 }; if (!p) return;
    folk(d, [['body', 0, 0]], p.x - g[0] * 1.55, p.z - g[1] * 1.3, f, { gap: 0.1 }); const w = rows(d, ['body'], [2, 3], p.x - g[0] * 3.1, p.z - g[1] * 2.7, f, { side: s, step: 0.95, deep: 1.1, gap: 0.2 });
    candle(d, p.x + s * 1.5, p.z + 0.5); d.light('candles', p.x + s * 0.4, p.z + 1, { radius: 5, intensity: 1.05 }); d.put('blankets', p.x + s * 2.1, p.z + 1.4, { gap: 0.1 }); splat.dab(w.x, w.z, 1.7, 2, 0.45, d.noise);
  } },
  // A block, and those who died in front of it.
  supplice: { people: true, idea: 'supplice', kinds: FIGHT, run(d, C) {
    const s = C.side, f = s < 0, g = gaze(f), o = seat(d, C, 0.6), p = d.set('block', o.x - s * 0.5, o.z - 0.5, { gap: 0.2, hide: 40, s: 1.1, exact: true, flip: !f }) || d.set('block', o.x, o.z, { gap: 0.2, hide: 40, s: 1.1, exact: true, flip: !f }); d.landmark = p || { x: C.x, z: C.z - 2 }; if (!p) return;
    d.decal('stain', p.x, p.z + 0.3, 2.6); folk(d, [['body', -0.9, 0], ['body', -2.1, 0.05], ['body', -3.1, -0.05], ['body', -4.1, 0.08], ['couple', -5.3, 0]], p.x, p.z, f, { gap: 0.15 });
    const w = C.P(s, C.a * 1.1, 1.3); d.put('corpse_pile', w[0], w[1], { gap: 0.3, hide: 40 }); const q = C.P(s, C.a * 0.62, 1.4); brazier(d, q[0], q[1]);
  } },
  // The smith died beside his forge.
  forge: { people: true, idea: 'forge', kinds: FIGHT, run(d, C, splat) {
    const s = C.side, f = s > 0, g = gaze(f); let p = null; for (const u of [1.2, 1.05, 0.9, 1.35]) { const q = C.P(s, C.a * u, 2.1); if ((p = brazier(d, q[0], q[1]))) break; } d.landmark = p || { x: C.x + s * 2.5, z: C.z - 3 }; if (!p) return;
    folk(d, [['body', 0, 0]], p.x - g[0] * 0.95, p.z - g[1] * 0.8, f, { gap: 0 });
    for (const [u, v] of [[-0.2, 2.15], [0.6, 2.2], [1.1, 1.6], [-1.5, 1.2], [1.5, 0.6]]) if (d.set('anvil', p.x + s * u, p.z + v, { gap: 0.15, hide: 24, flip: f })) break;
    for (const [id, x, z, q] of [['trough', s * 1.9, 1.5, { flip: !f }], ['firewood', s * 1.35, -0.55], ['crates', -s * 1.5, -0.9], ['weapon_rack', s * 2.9, -0.2, { flip: !f }], ['barrel', s * 3.2, 2.2]]) d.set(id, p.x + x, p.z + z, { gap: 0.2, hide: 24, ...q }); splat.dab(p.x, p.z + 0.8, 2.2, 2, 0.75, d.noise);
  } },
  // Stairs that were not there before. All the tracks go down.
  escalier: { idea: 'escalier', kinds: FIGHT, run(d, C) {
    const s = C.side; let p = null; for (const [u, v] of [[2.7, -1.6], [3.1, -2.3], [3.7, -0.9], [0.4, -4.4], [2.2, -3.6], [4.2, 0.3], [-3.6, 0.2], [0, -5]]) if ((p = d.set('stairs_down', C.x + s * u, C.z + v, { gap: 0.2, hide: 40, s: 1.05, flip: s > 0, exact: true, soft: true }))) break; d.landmark = p || { x: C.x, z: C.z - 2 }; if (!p) return; leads(d, p.x, p.z + 0.1, 'tombeau'); const g = gaze(s > 0);
    for (const [u, v, id] of [[-1.7, -0.6, 'bundle'], [-2.5, 0.6, 'blankets']]) d.set(id, p.x + g[0] * u - g[1] * v, p.z + g[1] * u + g[0] * v, { gap: 0.1, flip: s < 0 });
    for (const [x, z] of [[-1.35, 0.55], [1.35, 0.5], [0.2, -1.15]]) candle(d, p.x + x, p.z + z); d.light('candles', p.x, p.z + 0.4, { y: 0.35, radius: 4.8, intensity: 1.05 }); for (const [x, z, w] of [[-s * 1.8, 1.4, 0.75], [-s * 0.9, 2.1, 1.1]]) d.decal('drag_marks', p.x + x, p.z + z, 2.8, { rot: s > 0 ? -w : Math.PI + w });
    const q = C.P(s, C.a * 0.6, 1.1); d.put('weapon_rack', q[0], q[1], { gap: 0.3, flip: s < 0 });
  } },
  // Somebody counted, and made one for each. They died beside theirs.
  cercueils: { form: 'aile', people: true, idea: 'cercueils', kinds: FIGHT, run(d, C) {
    const { P, k } = C, f = k < 0; d.landmark = xy(P(k, 2.4, 6.4));
    for (const [s, o, id, q] of [[1.5, 6.9, 'coffins', 1], [1.7, 5.2, 'coffins', 0.95], [8.6, 1.9, 'coffins', 1], [3.1, 2.4, 'scaffold', 1], [9.6, 7.2, 'coffins', 0.9]]) d.set(id, ...P(k, s, o), { gap: 0.25, hide: 30, s: q, flip: k > 0 });
    folk(d, [['body', 0, 0], ['body', 0.05, 1.5], ['body', -1.4, 0.8]], ...P(k, 3.5, 6), f, { gap: 0.2 }); const c = candle(d, ...P(k, 2.9, 7.3)); d.light('candles', c?.x ?? d.landmark.x, c?.z ?? d.landmark.z, { radius: 4.8, intensity: 1.05 }); d.put('firewood', ...P(k, 1.4, 2.2), { gap: 0.3 });
  } },
  // They were closing the wall, from the inside.
  chantier: { form: 'aile', people: true, idea: 'chantier', kinds: FIGHT, run(d, C, splat) {
    const { P, k } = C, q = P(k, 9, 2), f = k < 0; const p = d.set('scaffold', q[0], q[1], { gap: 0.2, hide: 40, s: 1.15, flip: k > 0 }); d.landmark = p || xy(P(k, 8.8, 2));
    folk(d, [['body', 0, 0], ['body', -1.0, 1.0], ['body', -1.2, -0.8]], ...P(k, 8.2, 5.6), f, { gap: 0.2 }); for (const [s, o, id] of [[2.2, 6.6, 'collapse'], [1.6, 2.3, 'crates'], [3.3, 5.3, 'bucket'], [10.6, 6.2, 'rubble_a'], [2.9, 2, 'barrel']]) d.set(id, ...P(k, s, o), { gap: 0.25, hide: 40, flip: k > 0 }); splat.dab(...P(k, 8.2, 5.8), 1.7, 2, 0.7, d.noise); brazier(d, ...P(k, 3.7, 6.9));
  } },
  // The post of the guard, before the gate.
  releve: { form: 'front', idea: 'escalier', kinds: ['solitude', 'silence', 'meute'], run(d, C, splat) {
    const s = C.side, x = C.x + s * 0.9, z = C.z - 2.3; d.landmark = { x, z };
    d.set('helmets', x + s * 0.4, z + 0.1, { gap: 0.15, flip: s < 0, s: 1, exact: true }); for (const [id, u, v] of [['bench', 1.7, 0.75], ['corpse_seated', 0.35, 1.5], ['crates', 2.9, 1.9], ['bucket', 1.6, 2.2], ['barrel', 3.5, 1.3], ['weapon_rack', 2.6, -1.3], ['weapon_rack', 1.0, -1.45]]) d.put(id, x + s * u, z + v, { gap: 0.3, hide: 30, flip: id === 'corpse_seated' ? s > 0 : s < 0 }); splat.dab(x + s, z + 1, 2, 2, 0.35, d.noise);
    brazier(d, x + s * 3.6, z + 0.6); weight(d, splat, [[-s * 4.6, C.z - 1], [-s * 5.4, C.z - 2]]);
  } },
  // They died at the edge.
  citerne: { form: 'puits', people: true, idea: 'citerne', kinds: FIGHT, run(d, C, splat) {
    const e = d.exits.length === 1 ? C.k : C.side, f = e < 0, q = [C.x + e * 1.86, C.z + 1.86], g = gaze(f); d.landmark = { x: C.x, z: C.z };
    folk(d, [['body', 0, -1.45], ['body', 0.02, -0.5], ['body', 0, 0.45], ['body', 0, 1.4]], q[0], q[1], f, { gap: 0.1, hide: 60 });
    for (const [x, z] of [[e * 3.5, -0.5], [e * 2.9, -1.4]]) d.put('bucket', C.x + x, C.z + z, { gap: 0.2 }); d.decal('puddle', q[0] - g[0] * 1.3, q[1] - g[1] * 1.3, 2); splat.dab(q[0], q[1], 1.5, 1, 0.6, d.noise); brazier(d, ...C.P(e, C.a * 0.55, 1.3)) || brazier(d, ...C.P(-e, C.a * 1.4, 1.3));
  } },
  // A row of stalls, and no horse. Their names are still on the doors. One of the doors is on the ground: a man slept there, and what he had on lies in the hay as he lay.
  ecuries: { form: 'yard', kinds: ['solitude', 'silence', 'meute'], run(d, C, splat) {
    const { r } = d, { m, gx } = C, W = 1.66, n = r.int(5, 6), z = C.wall + 2.22, inner = gx - m * 2.35, x0 = m > 0 ? inner - n * W : inner, open = r.int(2, n - 2), names = r.shuffle([0, 1, 2, 3, 4, 5]);
    for (let i = 0; i < n; i++) {
      const x = x0 + i * W, id = i === open ? 'stall_open' : i !== open - 1 && r.chance(0.3) ? 'stall_kicked' : 'stall_shut', o = { force: true, exact: true, flip: false, s: 1 }; d.set(id, x, z + i * 0.004, o); d.reserve(x + W / 2, z, 0.7); splat.dab(x + W / 2, z + 0.4, 1.1, 2, 0.8, d.noise, 1.5);
      if (i !== open) d.set('horse_' + names.pop(), x + (id === 'stall_kicked' ? 0.74 : W / 2 + 0.02), z + 0.05, { ...o, y: 0.62 }); // one of them is missing two boards: the name has slid
    }
    d.set('stall_end', x0 + n * W, z + n * 0.004, { force: true, exact: true, flip: false, s: 1 });
    const x = x0 + (open + 0.5) * W, L = d.landmark = { x, z: z + 0.3 }; d.set('stall_door', x + r.range(-0.12, 0.12), z + 1.15, { force: true, exact: true, flip: false, s: 1 }); d.post(x0 + (open + (m > 0 ? 1 : 0)) * W + m * 0.25, z + 0.85, { force: true, flip: m > 0 }, { radius: 6.6, intensity: 1.05 });
    stash(d, [L.x, z + 0.75], [L.x + 0.5, z + 0.9], [L.x - 0.5, z + 0.9]);
    // what the yard is for, on the side where nobody walks
    const s = C.zs - 1.2; d.put('trough', C.x - m * 0.4, s, { gap: 0.3, hide: 24, flip: r.chance(0.5) }); d.put('cart', C.x + m * 3.6, s - 0.3, { gap: 0.3, hide: 30, flip: m > 0 }); for (const [id, u] of [['bucket', -1.9], ['barrel', 1.5], ['barrel', 5.6]]) d.put(id, C.x + m * u, s + r.range(-0.3, 0.3), { gap: 0.3, hide: 20 });
  } },
  // The benches have been turned round. They look at the door, and whoever comes in by it; the altar is behind them.
  chapelle: { form: 'chapel', kinds: ['silence', 'solitude'], run(d, C, splat) {
    const { r } = d, { m, zw } = C, o = { force: true, exact: true, s: 1 }, a = d.set('altar_cloth', 0, zw + 1.5, { ...o, flip: false }); d.landmark = { x: 0, z: a.z };
    for (const k of [-1, 1]) d.set('candles', k * 0.62, a.z + 0.14, { ...o, y: 1.55, s: 0.8, flip: k > 0 }); d.light('candles', 0, a.z + 0.5, { y: 1.75, radius: 5.6, intensity: 1.25 });
    for (const x of [-2.3, 2.3]) C.row.some('banner', x, 1.05); C.row.some('window_bars', 0, 1);
    // four rows on each side of the way; on two of them somebody is still waiting
    const seats = []; for (let i = 0; i < 4; i++) for (const k of [-1, 1]) { const p = d.set(r.chance(0.3) ? 'pew_worn' : 'pew', k * 2.42 + r.range(-0.03, 0.05) * k, zw + 5.15 + i * 1.46 + r.range(-0.05, 0.05), { ...o, flip: r.chance(0.5) }); seats.push([p, k, i]); }
    const who = r.shuffle(['corpse_seated', 'corpse_seated_2', 'corpse_seated']), at = r.shuffle(seats.filter(([, , i]) => i > 0)).slice(0, 3); // never on the first ones, which nobody sees from the door
    at.forEach(([p, k], i) => d.set(who[i], p.x + r.range(-0.55, 0.55), p.z + 0.03, { ...o, y: 0.64, flip: who[i] === 'corpse_seated' ? k < 0 : r.chance(0.5) }));
    d.put('brazier', -m * 1.95, C.zs + 0.02, { force: true, y: 1.4, s: 0.7, flip: false }); d.light('brazier', -m * 1.95, C.zs + 0.02, { y: 1.9, radius: 6.8, intensity: 1.1 }); // on a jamb of the door, so that those who sit there are seen from it
    stash(d, [-m * 2.4, zw + 1.9], [-m * 3.4, zw + 2.4], [-m * 4.4, zw + 3]); d.put('statue_headless', -m * 4.7, zw + 1.7, { gap: 0.3, hide: 30 }); splat.dab(0, zw + 3, 2.2, 2, 0.4, d.noise);
  } },
  // One tree in the middle of the stones. It has eaten well.
  arbre: { kinds: FIGHT, run(d, C, splat) {
    const s = C.side, o = seat(d, C, 0.7), p = d.put(d.r.chance(0.6) ? 'tree_red' : 'tree_dead_a', o.x, o.z, { s: 1.35, gap: 0.3, hide: 90 }); d.landmark = p || { x: C.x, z: C.z }; if (!p) return;
    splat.dab(p.x, p.z + 0.1, 1.9, 1, 1, d.noise, 1.15); splat.dab(p.x, p.z, 0.8, 2, 0.8, d.noise); d.decal('roots_flat', p.x, p.z + 0.3, 3.4, { alpha: 0.8 }); d.put('bench', p.x - s * 1.7, p.z + 0.1, { gap: 0.3, flip: s < 0 }); d.put('skulls', p.x + s * 1, p.z + 0.7, { gap: 0.3 }); d.put('corpse_seated_2', p.x + s * 0.2, p.z - 1.2, { gap: 0.1, exact: true }); d.decal('leaves_red', p.x + 0.5, p.z + 0.9, 2.6); d.decal('leaves_red', p.x - 1.2, p.z + 0.4, 2.2, { alpha: 0.7 });
    for (const [x, z] of [[0.6, 1.1], [-0.9, 0.9], [1.4, -0.2]]) d.put('grass_a', p.x + x, p.z + z, { gap: 0.3 }); const q = C.P(-s, C.a * 1.2, 1.4); brazier(d, q[0], q[1]);
  } },
  pupitre: { kinds: ['page'], run(d, C, splat) { page(d, C, splat); const m = d.marks.page; for (let k = 0; k < 7; k++) { const a = (k * TAU) / 7; d.put('candles', m.x + Math.cos(a) * 1.9, m.z + Math.sin(a) * 1.6, { gap: 0.2 }); } } },
  // Benches in front of it, as in a chapel. One of those who came is still there.
  plis: { idea: 'plis', kinds: ['page'], run(d, C, splat) { page(d, C, splat); before(d, C, splat, ['bench'], [2, 2], { step: 1.75, deep: 1.25, exact: true }); const m = d.marks.page; d.put('weapon_rack', m.x - C.side * 2.3, m.z - 1.1, { gap: 0.3, hide: 30 }); } },
  // The gate of the castle and the last fire before it. Who sat there: camps.js.
  porte: { form: 'front', kinds: ['feu'], run(d, C, splat) { const s = C.side, f = camp(d, C.x - s * d.r.range(0.7, 1.2), C.z + d.r.range(-0.8, 0.6), s, splat); weight(d, splat, [[-s * 3.4, C.z - 3.4], [-s * 4.6, C.z - 2.6], [f.x - s * 6, C.z - 1]]); } },
  barbacane: { form: 'angle', kinds: ['feu'], run(d, C, splat) { const s = -Math.sign(d.exits[0]?.x || 1); camp(d, C.x + s * d.r.range(1.2, 2.4), C.z + d.r.range(-0.9, 0.5), s, splat); weight(d, splat, [[C.x - s * 4.3, C.z + 1.3], [C.x - s * 3.4, C.z + 2.3], [C.x - s * 5, C.z + 0.6]]); } },
};
// One thing on the other side of the court: the picture needs it, and the fire must not be alone.
function weight(d, splat, spots) {
  const id = d.r.pick(['statue_headless', 'statue_veiled', 'well', 'bell', 'tree_red', 'sarcophagus', 'stakes', 'cage']);
  for (const [x, z] of spots) { const p = d.put(id, x, z, { gap: 0.3, hide: 30 }); if (p) { splat.dab(p.x, p.z + 0.1, 1.2, 1, 0.75, d.noise, 1.2); d.put('ivy', p.x + 0.8, p.z + 0.3, { gap: 0.3 }); d.put('grass_a', p.x - 0.8, p.z + 0.5, { gap: 0.3 }); return; } }
}
