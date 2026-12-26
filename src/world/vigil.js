// One candle at the end of a long gallery of open graves, and a gate at the other end (src/game/vigil.js). The way through the crypts does not go there: it goes from one side of the room at the entrance to the other.
// Seen from the south: the way he has come by, the room with the candle, the gallery, the gate, and the tomb that nobody has opened.
//   marks.vigil   { candle: { x, y, z } on its stone, far: the same at the other end, gate: { x, z, w, solid }, draughts: [{ x, z, s }], tomb: { x, z } }
import { exact as Math } from '../core/exact.js';
import { villager } from '../data/wear.js';

export const SIZE = [17.4, 43, 43];
const HALF = 1.35, WIDE = 3.75, HALL = 3.6, STONE = 0.62, TOP = 0.66;                  // half of a way, of the gallery, of the first room; how large the stones are on which a candle stands, and how high they are
const GRAVES = 7, STEP = 3.05, ASIDE = 2.28, SOME = 11;                              // on each side; metres from one to the next; from the middle; how many of them hold somebody
const WHO = ['gueux', 'frais', 'gueux', 'frais_f', 'ancien'], LIES = 0.89, BACK = 0.73,       // how a grave lies; how far behind his feet the middle of somebody lying is
  r2 = (v) => Math.round(v * 100) / 100;

export function digs(d) {
  const { r, b, node } = d, m = r.sign(), boxes = (d.boxes = []); d.rounds = []; d.nook = null; const way = (x0, z0, x1, z1) => boxes.push([Math.min(x0, x1) - HALF, Math.min(z0, z1) - HALF, Math.max(x0, x1) + HALF, Math.max(z0, z1) + HALF]);
  const ex = m * 1.6, zi = b.maxZ - 5.6, hs = zi - 1.6, hn = hs - 5.2, ze = hs - 1.9, gs = hn - 1.6, gn = gs - GRAVES * STEP - 1.6, ts = gn - 1.7, tn = ts - 4.4, A = d.W / 2 - 0.4 - HALF, two = node.exits.length > 1;
  way(ex, b.maxZ - 0.4 - HALF, ex, hs); boxes.push([-HALL, hn, HALL, hs]); for (const k of two ? [-1, 1] : [-m]) way(0, ze, k * A, ze); way(0, hn, 0, gs); boxes.push([-WIDE, gn, WIDE, gs]); way(0, gn, 0, ts); boxes.push([-2.9, tn, 2.9, ts]);
  const W = 1.2, sides = two ? [-1, 1] : [-m], out = (k) => [[ex, b.maxZ - 3.6, W], [ex, zi, W], [ex, hs - 0.2, W], [ex * 0.6, ze, 1.5], [k * HALL, ze, W], [k * (A + 0.6), ze, W]]; d.lane([[ex, b.maxZ - 3.6, W], [ex, zi, W], [ex, hs - 0.2, W], [0, ze - 1, 1.5], [0, hn - 0.8, W], [0, gs - 1, 1.1], [0, gn + 1, 1.1], [0, ts, W], [0, ts - 1.4, W]]); for (const k of sides) d.lane(out(k));
  d.entry = { x: ex, z: zi, yaw: Math.PI }; node.exits.forEach((e, i) => { const k = sides[Math.min(i, sides.length - 1)]; d.exits.push({ x: r2(k * (A - 0.2)), z: r2(ze), r: 1.35, side: two ? (k < 0 ? 'left' : 'right') : 'only', next: e.next, to: e.to, out: [k, 0] }); });
  d.hall = { x0: -WIDE, x1: WIDE, z0: gn, z1: gs }; d.doors = [[0, hn], [0, gn]]; d.bend = null; const C = { x: 0, z: (gs + gn) / 2, r: WIDE - 0.2, side: m }; d.clearings.push({ x: C.x, z: C.z, r: C.r }); d.vigil = { hs, hn, ze, gs, gn, ts, tn, m }; return C;
}

export function run(d, C, splat) {
  const { r } = d, { hn, gs, gn, ts, tn, m } = d.vigil, here = { force: true, exact: true, over: true, gap: 0.05, hide: 90 }, stone = (x, z) => { const p = d.put('altar', x, z, { ...here, s: STONE, flip: x < 0 }); return { x: r2(p.x), y: TOP, z: r2(p.z + 0.03) }; };
  const candle = stone(-m * 2.35, hn + 1.15), far = stone(-m * 2.3, gn + 0.95); d.landmark = { x: candle.x, z: candle.z }; for (const q of [candle, far]) { d.reserve(q.x, q.z, 1.1); d.reserve(q.x, q.z + 1, 0.8); }
  // the graves, and who lies in them
  const all = []; for (let i = 0; i < GRAVES; i++) for (const s of [-1, 1]) all.push({ s, x: s * (ASIDE + r.range(-0.06, 0.06)), z: gs - 1.75 - i * STEP - (s === m ? 0.7 : 0) + r.range(-0.15, 0.15), i }); const last = all.filter((q) => Math.hypot(q.x - far.x, q.z - far.z) > 1.9), full = new Set(r.shuffle([...last]).slice(0, SOME)); d.graves = last;
  for (const q of last) {
    const f = q.s < 0; d.put('pit_full', q.x, q.z, { ...here, s: 1, flip: f }); d.reserve(q.x, q.z, 1.15); if (!full.has(q)) { d.put(r.pick(['bones', 'skulls', 'bones']), q.x + r.range(-0.2, 0.2), q.z + 0.05, { ...here, s: 0.8 }); continue; }
    const type = r.pick(WHO), yaw = (f ? 1 : -1) * LIES + (r.chance(0.5) ? Math.PI : 0), k = type === 'ancien' ? 0 : BACK;
    d.spawns.push({ type, x: r2(q.x + Math.sin(yaw) * k), z: r2(q.z + Math.cos(yaw) * k), yaw: r2(yaw), group: 100 + d.spawns.length, trigger: 'sight', weapon: '', pose: 'lie', lit: 1, ...(type === 'gueux' && { look: villager(r) }) });
  }
  // the wind comes in through the walls, in three places
  const draughts = [0.2, 0.5, 0.78].map((k, i) => ({ x: (i & 1 ? 1 : -1) * WIDE, z: r2(gs - (gs - gn) * k + r.range(-0.5, 0.5)), s: i & 1 ? -1 : 1 })), z = r2(gn - 0.25);
  d.bar(-HALF, z, HALF, z, 0.2, 2.5); const gate = { x: 0, z, w: HALF * 2, solid: d.solids.length - 1 };
  const t = d.put('gisant', 0.1, tn + 1.35, { ...here, s: 1.05, flip: false }); for (const k of [-1, 1]) d.put('urns', k * 2.25, tn + 0.75, { ...here, s: 0.72, flip: k < 0 }); splat.dab(t.x, t.z, 1.8, 1, 0.5, d.noise, 1.3);
  d.marks.vigil = { candle, far, gate, draughts, tomb: { x: r2(t.x - 0.1), z: r2(tn + 2.55) } }; d.reserve(0, ts - 1, 1.2);
}
