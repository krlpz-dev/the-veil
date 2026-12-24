// The cliffs: a path cut into the edge of black rock. On one side the land goes up, rock then meadow; on the other there is nothing, and the sea a long way down.
// What rises beside the way is real ground (relief.js): it stops the light and the bodies, and things stand on it. Only the path goes up there, where one leaves the place and where one has come from.
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { COT, Draft } from './draft.js';
import { Splat } from './splat.js';
import { oval, slab, simplify } from './geom.js';
import { relief, heightAt } from './relief.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues } from './clues.js';
import { meets, widens } from './meets.js';
import { chateau } from './chateau.js';
import { way } from './foret.js';
import { FLOCK } from '../data/flock.js';

const SIZE = { solitude: [18, 36, 41], meute: [18, 38, 44], silence: [18, 30, 35], embuscade: [18, 38, 44], feu: [17, 28, 31], page: [17, 28, 31] };
const RADIUS = { solitude: 4.2, meute: 5.3, silence: 4.3, embuscade: 4.7, feu: 4.5, page: 4.3 };
// bord: the path follows the edge. corniche: it has been cut in the rock itself, two men wide. pointe: it crosses a headland, with the sea on both sides. lande: the edge of the meadow, low banks and dry walls.
// plateau: wide, flat and bare, and the path only goes along the edge of it. bare: the radius of the ground where nothing grows (src/game/plateau.js).
// rock, sea: metres of flat land beyond the path, on each side. high: how high the land goes up. bays: how many times it draws back. coves: how many times the sea has bitten.
const FORMS = {
  bord: { calm: 0.9, wide: [1.8, 2.15], rock: [0.3, 1.5], sea: [0.15, 1.3], high: [2.3, 3.1], bays: [2, 3], coves: 3 },
  corniche: { calm: 1, wide: [1.5, 1.72], rock: [0.1, 0.4], sea: [0.05, 0.5], high: [3, 3.6], bays: [1, 2], coves: 4 },
  pointe: { calm: 0.75, wide: [1.75, 2.1], rock: [0.2, 1.2], sea: [0.2, 1.3], high: [2.1, 2.9], bays: [1, 2], coves: 3, cape: true },
  lande: { calm: 0.8, wide: [1.9, 2.35], rock: [0.8, 2.4], sea: [0.9, 2.4], high: [1.1, 1.7], bays: [2, 3], coves: 2 },
  plateau: { calm: 0.22, wide: [1.75, 1.95], rock: [0.2, 0.7], sea: [0.2, 0.8], high: [1.2, 1.6], bays: [0, 0], coves: 2, size: [28, 42, 45], bare: 5.2 },
};
const SUITS = { solitude: ['bord', 'bord', 'pointe', 'lande', 'corniche'], meute: ['lande', 'bord', 'lande'], silence: ['pointe', 'bord', 'corniche'], embuscade: ['corniche', 'bord', 'corniche'], feu: ['lande', 'bord'], page: ['bord'] };
const ONCE = /^(menhir|spyglass|firebasket|rope_stake|cage|shelter|rock_steps|cart|cairn)$/;                    // one of each is enough

export function falaises(node, meta) {
  if (node.scene === 'chateau') return chateau(node, meta);
  const plain = SCENES.falaises[node.scene]?.form === 'plateau', [W, l0, l1] = plain ? FORMS.plateau.size : SIZE[node.kind], d = new Draft(node, meta, W, (l) => l.range(l0, l1)), { r, b } = d, kind = node.kind; d.abyss = true; d.limit = 126; d.earth = 1;
  const name = node.scene && SCENES.falaises[node.scene] ? node.scene : r.pick(sceneNames('falaises', kind, node.exits.length)), scene = SCENES.falaises[name]; d.scene = name;
  const form = d.form = scene.form || node.form || r.pick(SUITS[kind]), T = FORMS[form]; d.refuses = (id) => ONCE.test(id) && d.props.some((p) => p.id === id);

  // 1. the way, the land, what goes up beside it
  const C = way(d, 'sentier', { calm: T.calm, wide: () => r.range(...T.wide), radius: { [kind]: plain ? T.bare + 1.7 : RADIUS[kind] }, uc: plain ? 0.44 : undefined }); if (plain) apart(d, C, T.bare); const F = d.field(); const k = d.sea = scene.faces === 'mer' ? C.side : scene.faces === 'terre' ? -C.side : r.sign();   // d.sea: on which side it is
  land(d, F, C, T); widens(d, F); d.land(F, 0.06); d.reserve(d.entry.x, d.entry.z, 1.7); d.open(); raise(d, C, T);

  // 2. what this place is about
  const splat = d.splat = ground(d); play(d, scene, C, splat); if (kind === 'page') page(d, C, splat); d.guard(d.landmark);
  if (d.nook) lootNook(d, d.nook, splat); meets(d);

  // 3. the edge, the foot of the rock, the meadow
  edge(d, k); foot(d); meadow(d, form); small(d, C); soils(d, splat); if (d.snow) return d; birds(d); clues(d);
  return d;
}

// ---------------------------------------------------------------- the land
// The middle of the plateau, as far from the way as it takes for whoever stays on it never to walk on the bare ground.
function apart(d, C, bare) { const off = () => d.lanes.reduce((m, l) => l.reduce((n, q) => Math.min(n, Math.hypot(q[0] - C.x, q[1] - C.z)), m), 99); while (off() < bare + 1.15) C.x += C.side * 0.1; }
// The same way, wider on one side: k = +1 to the right. The width is never the same twice.
const beside = (d, l, k, [a, c], ch) => l.filter((_, i) => i % 2 === 0 || i === l.length - 1).map(([x, z, w]) => { const m = lerp(a, c, clamp(0.5 + d.noise(x, z, 5, ch) * 0.75)); return [x + (k * m) / 2, z, w + m / 2]; });
function land(d, F, C, T) {
  const { r, b, W } = d, k = d.sea; for (const l of d.lanes) { F.ribbon(beside(d, l, -k, T.rock, 9)); F.ribbon(beside(d, l, k, T.sea, 10)); }
  F.add(oval(C.x, C.z, C.r * 1.06, C.r * 0.94, r.range(-0.3, 0.3)), 1.2);
  const front = d.front = d.lanes[k > 0 ? d.lanes.length - 1 : 0], back = d.lanes[k > 0 ? 0 : d.lanes.length - 1], far = (x, z, m) => Math.hypot(x - C.x, z - C.z) > C.r + m && d.exits.every((e) => Math.hypot(e.x - x, e.z - z) > m + 2) && Math.hypot(d.entry.x - x, d.entry.z - z) > m + 1.4, taken = [];
  // where the rock draws back: the far side of such a room looks at us
  for (let n = r.int(...T.bays), i = 0; i < 40 && n > 0; i++) {
    const q = d.at(r.range(0.12, 0.86), back), x = q.x - k * (q.w + r.range(0.7, 1.2)), z = q.z, rx = r.range(1.5, 2.1), rz = r.range(1.2, 1.7); if (!far(x, z, 1.7) || Math.abs(x) > W / 2 - 1.6 || taken.some((t) => Math.hypot(t.x - x, t.z - z) < 4.6)) continue;
    F.add(oval(x, z, rx, rz, r.range(-0.4, 0.4)), 0.55); taken.push({ x, z, s: -k }); n--;
  }
  d.nook = taken[0] || null; d.bays = taken;
  // where the sea has bitten, down to the path
  let z = b.maxZ - r.range(5, 8); d.coves = [];
  for (let i = 0; i < T.coves && z > b.minZ + 6; i++) { const q = d.at(d.uAt(z, front), front), rx = r.range(2.6, 4), rz = r.range(1.5, 2.6), x = q.x + k * (q.w * 0.72 + rx); if (far(x - k * rx, z, 0.2)) { F.cut(oval(x, z, rx, rz, k * r.range(-0.1, 0.5)), 0.4); d.coves.push({ x, z, rx, rz }); } z -= rz + r.range(2.4, 5); }
  for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1)); F.add(oval(C.x, C.z, C.r * 0.98, C.r * 0.88, 0), 0.5);
  F.rough(d.noise, 0.34, 2.6).rough(d.noise, 0.12, 0.8, 1);
  for (const l of d.lanes) F.ribbon(l.map((q) => [q[0], q[1], 1.38]));                                   // whatever the noise has eaten, two may still pass
  F.cut(slab(0, d.entry.z + 6.8, W, 5), 0.5); F.cut(slab(0, b.minZ + 4.6 - 6.9, W, 5), 0.5);
}
// Where the raised land ends: the line of the path that is nearest the sea, and beyond both ends of the place a coast that wanders.
function raise(d, C, T) {
  const { r, b, noise, F, front } = d, k = d.sea, z0 = b.minZ + 2.7, z1 = d.entry.z + 1.8, n = front[front.length - 1], s = d.lanes[0][0], turn = r.range(-0.25, 0.4), back = r.range(-0.3, 0.3);
  const axis = (z) => { let best = front[0], bd = 1e9; for (const q of z > front[0][1] ? d.lanes[0] : front) { const v = Math.abs(q[1] - z); if (v < bd) { bd = v; best = q; } } return best[0]; };
  const shore = (z, x) => { let o = 0.5; while (o < 7 && F.at(x + k * o, z) < 0) o += 0.1; return x + k * o; }, xn = shore(z0 + 0.5, n[0]), xf = shore(z1 - 0.5, s[0]);     // it goes on from where the place ends
  // the paths that climb out of the place, and the one he has come down
  const climb = (x, z, t, slope) => { const p = [[x, z - t * 0.3, 1.05]]; let a = r.range(-0.35, 0.35), q = x; for (let i = 1; i < 5; i++) { q += a * 3; p.push([q, z + t * i * 3, 0.95]); a = clamp(a + r.range(-0.4, 0.4) - (q - x) * 0.06, -0.6, 0.6); } p.slope = slope; return p; };
  d.paths = [...d.exits.map((e) => climb(e.x, z0, -1, r.range(0.4, 0.5))), climb(d.entry.x, z1, 1, 0.3)];
  const room = (z) => d.paths.reduce((m, p) => { for (let i = 1; i < p.length; i++) { const a = p[i - 1], c = p[i], t = (z - a[1]) / (c[1] - a[1]); if (t >= 0 && t <= 1) m = Math.max(m, k * (a[0] + (c[0] - a[0]) * t) + 2.1); } return m; }, -1e9);      // the coast never comes across them
  const wander = (z) => (z < z0 + 0.6 ? xn + k * ((z0 - z) * turn + noise(z, 3, 5, 11) * 1.5 * smoothstep(z0, z0 - 4, z)) : z > z1 - 0.6 ? xf + k * ((z - z1) * back + noise(z, 9, 5, 12) * 1.4 * smoothstep(z1, z1 + 4, z)) : axis(z));
  const xs = []; for (let z = b.minZ - 14; z <= b.maxZ + 12; z += 0.5) xs.push(k * Math.max(k * wander(z), room(z)));
  const coast = (z) => { const u = clamp((z - b.minZ + 14) * 2, 0, xs.length - 1.001), i = u | 0; return lerp(xs[i], xs[i + 1], u - i); };
  const cape = T.cape ? { z: C.z + r.range(-0.5, 0.5), h: C.r + r.range(0.6, 1.8) } : null;                     // there the land falls on both sides
  const up = (d.up = (x, z) => { let u = (coast(z) - x) * k; if (cape) u = Math.min(u, (Math.abs(z - cape.z + noise(x, 4, 4, 13) * 1.2) - cape.h) * 1.2); return u; });
  const h0 = r.range(...T.high), high = (x, z) => h0 + noise(x, z, 6, 8) * 0.5 + clamp(F.at(x, z), 0, 7) * 0.12;
  d.relief = relief(d, { up, high, ways: d.paths });
  // nobody goes through it, nor does the light: a line along its foot, and the height of it a step behind
  const ring = d.polys[0], line = simplify([...ring, ring[0]], 0.12, false), y = (x, z) => heightAt(d.relief, x, z);
  for (let i = 1; i < line.length; i++) {
    const [ax, az] = line[i - 1], [bx, bz] = line[i], l = Math.hypot(bx - ax, bz - az); if (l < 0.05) continue; let nx = (bz - az) / l, nz = -(bx - ax) / l; const mx = (ax + bx) / 2, mz = (az + bz) / 2; if (F.at(mx + nx * 0.3, mz + nz * 0.3) < F.at(mx - nx * 0.3, mz - nz * 0.3)) { nx = -nx; nz = -nz; }
    const h = Math.max(y(mx + nx * 0.9, mz + nz * 0.9), y(mx + nx * 1.3, mz + nz * 1.3)); if (h < 0.25) continue;
    d.bar(ax + nx * 0.1, az + nz * 0.1, bx + nx * 0.1, bz + nz * 0.1, 0.12, Math.max(1.4, h)); d.solids.at(-1).dark = 0.12; d.solids.at(-1).rock = true;
    const q = { type: 'seg', x1: ax + nx * 0.75, z1: az + nz * 0.75, x2: bx + nx * 0.75, z2: bz + nz * 0.75, r: 0.1, h: h * 0.92, rock: true }; for (const v of ['x1', 'z1', 'x2', 'z2', 'h']) q[v] = Math.round(q[v] * 1000) / 1000; d.solids.push(q);
  }
}

// ---------------------------------------------------------------- what stands there
// Metres of rock or grass between a point and the land one walks on, straight behind it.
const ahead = (d, x, z) => { for (let t = 0; t < 14; t += 0.4) if (d.F.at(x, z - t) < -0.25) return t; return 99; };
// On what goes up, at its own height, and never in front of the way.
export function above(d, id, x, z, o = {}) {
  const S = shape(id), s = o.s ?? d.r.range(0.92, 1.12), y = heightAt(d.relief, x, z), flip = o.flip ?? d.r.chance(0.5), a = Math.min(0.9, S.w * s * 0.35); if (y < 0.2 || d.up(x, z) < 0.5) return null;
  if (Math.max(Math.abs(heightAt(d.relief, x - a, z) - y), Math.abs(heightAt(d.relief, x + a, z) - y)) > (o.lean ?? 0.45) || d.bumps(x, z, S.foot * s, o.gap ?? 0.8, true)) return null;
  if (S.crown ? d.hides(x, z - y * COT, id, s, flip) > (o.hide ?? 3) : (y + S.h * s * 0.8) * COT > ahead(d, x, z) + 0.45) return null;
  return d.set(id, x, z, { ...o, s, flip, y, any: true, force: true });
}
// i metres inside a point of the rim, and never beyond another bend of it.
const inside = (d, id, p, i, o) => { const x = p.x - p.nx * i, z = p.z - p.nz * i; return d.depth(x, z) > 0.03 ? d.put(id, x, z, { ...o, any: true }) : null; };
// Along the void: what holds on to the last metre, and now and then the rope somebody has put up.
function edge(d, k) {
  const { r, rim } = d; let ropes = 0;
  for (const p of r.shuffle(rim)) {
    if (d.up(p.x + p.nx * 0.6, p.z + p.nz * 0.6) > 0 || Math.abs(p.z) > d.L / 2 - 3) continue;
    if (!d.snow && ropes < 2 && Math.abs(p.nx * p.nz) > 0.28 && d.set('ropeposts', p.x - p.nx * 0.42, p.z - p.nz * 0.42, { gap: 0.5, flip: p.nx * p.nz > 0, s: r.range(0.92, 1.02), any: true })) { ropes++; continue; }
    if (r.chance(0.34)) inside(d, r.pick(['grass_a', 'grass_b', 'heather', 'grass_a', 'heather', 'grass_b', 'boulders_b']), p, r.range(0.1, 0.4), { gap: 0.6, s: r.range(0.62, 0.95) });
  }
}
// At the foot of the rock: what has come down from it.
function foot(d) {
  const { r, rim } = d;
  for (const p of r.shuffle(rim)) {
    if (d.up(p.x + p.nx * 0.6, p.z + p.nz * 0.6) < 0.4 || d.paths.some((l) => Math.hypot(l[0][0] - p.x, l[0][1] - p.z) < 1.9)) continue; const soft = p.nz > 0.3; if (!r.chance(soft ? 0.85 : 0.42)) continue;
    const v = r.next() * (soft ? 0.8 : 1), i = soft ? r.range(0.04, 0.2) : r.range(0.05, 0.4);                                                             // a bank that goes up towards us shows no rock: only what grows at its foot says where it begins
    if (soft && v > 0.3) inside(d, v < 0.7 ? 'heather' : 'grass_b', p, i, { gap: 0.5, s: r.range(0.75, 1.05), hide: 5 }); else inside(d, v < 0.34 ? 'grass_b' : v < 0.56 ? 'grass_a' : v < 0.74 ? 'heather' : v < 0.93 ? 'boulders_b' : 'boulders_a', p, i, { gap: 0.62, s: v > 0.93 ? r.range(0.6, 0.8) : r.range(0.7, 1), hide: 5 });
  }
}
// The meadow above: heather by patches, a thorn bent by the wind, a stone somebody raised, a wall nobody mends.
function meadow(d, form) {
  const { r, b, noise, relief: q } = d; let thorns = 0, walls = 0;
  const at = []; for (let z = b.minZ - 9; z < b.maxZ + 8; z += 1.15) for (let x = b.minX - 3; x < b.maxX + 3; x += 1.15) { const u = x + r.range(-0.5, 0.5), v = z + r.range(-0.5, 0.5); if (d.up(u, v) > 0.6 && heightAt(q, u, v) > 0.5 && !d.paths.some((l) => l.some((p, i) => i && near(u, v, l[i - 1], p) < 1.5))) at.push([u, v]); }
  const out = r.shuffle(at); let n = 0;
  if (r.chance(form === 'lande' ? 0.8 : 0.3)) for (const [x, z] of out) if (above(d, 'menhir', x, z, { s: r.range(0.95, 1.1), hide: 2 })) break;
  for (const [x, z] of out) if (thorns < (form === 'lande' ? 3 : 2) && d.props.every((p) => p.id !== 'hawthorn' || Math.hypot(p.x - x, p.z - z) > 7) && above(d, 'hawthorn', x, z, { flip: d.sea > 0, s: r.range(0.92, 1.08), hide: 3 })) thorns++;                              // they all lean the same way
  for (const [x, z] of out) if (walls < (form === 'lande' ? 5 : 2) && (!walls || form === 'lande') && above(d, 'drywall', x, z, { gap: 0.6, lean: 0.8 })) walls++;
  for (const [x, z] of out) { if (n > 34) break; const thick = noise(x, z, 3.4, 14); if (thick < -0.15 && !r.chance(0.35)) continue; if (above(d, thick > 0.15 ? r.pick(['heather', 'heather', 'grass_b']) : r.pick(['grass_a', 'grass_b', 'grass_a', 'boulders_b', 'heather']), x, z, { s: r.range(0.8, 1.2), gap: 0.62, lean: 0.9 })) n++; }
}
const near = (x, z, a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], t = clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1e-6)); return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t); };
function lootNook(d, n, splat) {
  const { r } = d, k = n.s, p = d.put('corpse_seated', n.x + k * 0.55, n.z - 0.1, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.3, n.z, { s: 1, gap: 0.1 }); if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]); splat.dab(p.x, p.z + 0.1, 1.2, 1, 0.7, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 }); d.put(r.pick(['bundle', 'blankets', 'bag', 'bowls']), p.x - k * 0.75, p.z + 0.5, { gap: 0.4 });
}
// Something raised them all from the edge at once, and they have never got any further: black birds, torn, stopped in the middle of what they were doing, and nothing moves them any more.
// Some are far down over the water, some between the rock and us, a few so near to us that they are as big as he is. No two of them are the same.
// Where each one hangs comes from what one sees: a point of the path he will walk through, where the bird is in the picture then (metres from him, to the right and up), and how much nearer to us than he is.
const SIN = 0.669, COS = 0.743, FAR = 66;
const hangs = (q, u, v, near) => { const m = FAR / (FAR - near); return { x: q.x + u / m, y: (v / m) * COS + near * SIN, z: q.z - (v / m) * SIN + near * COS, m }; };
const seen = (b, q) => { const x = b.x - q.x, z = b.z - q.z, m = FAR / Math.max(FAR - b.y * SIN - z * COS, 8); return [x * m, (b.y * COS - z * SIN) * m, m]; };
function birds(d) {
  const { r, F } = d, k = d.sea, lane = d.front, open = []; for (const l of d.lanes) for (let u = 0; u <= 1; u += 0.02) open.push(d.at(u, l));
  for (const c of d.clearings) for (let i = 0; i < 14; i++) { const a = i * 2.399, q = Math.sqrt((i + 0.5) / 14) * c.r * (d.marks.plateau ? 0.85 : 0.6); open.push({ x: c.x + Math.cos(a) * q, z: c.z + Math.sin(a) * q }); }
  const M = d.marks.meet; if (M) for (const p of [M, M.at, M.fire]) if (p) for (const u of [-0.8, 0, 0.8]) open.push({ x: p.x + u, z: p.z });               // nor before somebody one speaks to
  const out = [], all = FLOCK.birds.map((_, i) => i), pool = [...r.shuffle(all), ...r.shuffle(all)], plumes = [];
  // never over him nor over those he fights, wherever they are; and those that are low have to be over the water
  const free = (b) => (b.y > 1.5 || (d.up(b.x, b.z) < -0.6 && F.at(b.x, b.z) > 0.5)) && b.y > d.up(b.x, b.z) + 1.2 && open.every((q) => { const [u, v, m] = seen(b, q), h = 0.6 * b.s * m; return Math.abs(u) > h * 0.9 + 0.55 || v > h + 1.95 || v < -h - 0.6; });
  const from = (b) => b.z - (b.y * COS) / SIN;                                  // where he is when it is in the middle of the picture
  // way: where they were going, degrees. Those of the sheet go to the right: the others are turned round.
  const add = (b, way) => {
    if (!pool.length || !free(b) || out.some((o) => Math.hypot(o.x - b.x, (o.y - b.y) * COS - (o.z - b.z) * SIN) < 0.62 * (o.s + b.s))) return false;                    // each of them stands alone against what is behind it
    const off = (i, f) => Math.abs((((f ? -1 : 1) * FLOCK.birds[i][6] - way + 540) % 360) - 180); let best = 999, at = -1, flip = false;
    for (let n = 0; n < Math.min(pool.length, 14) && best > 40; n++) if (!out.some((o) => o.bird === pool[n] && Math.abs(from(o) - from(b)) < 26)) for (const f of [false, true]) { const o = off(pool[n], f); if (o < best) { best = o; at = n; flip = f; } }                    // never the same one twice in a picture
    if (at < 0) return false;
    out.push({ x: b.x, y: b.y, z: b.z, s: b.s, bird: pool.splice(at, 1)[0], flip, soft: b.soft || 0 }); return true;
  };
  // They left in handfuls. How high a handful is, from the water up to well above his head: metres nearer to us, how many of them. The sea is behind them, or the rock that goes down to it: black shows best on what is pale.
  const HIGH = [[-13, -6, 4, 6], [-3, 7, 4, 6], [10, 20, 3, 4]], water = (b, far) => F.at(b.x, from(b)) > far;
  for (let u = r.range(0.02, 0.08), h = r.int(0, 2); u < 0.98; u += r.range(0.07, 0.11), h++) {
    const q = d.at(u, lane), [lo, hi, few, many] = HIGH[h % 3], way = k * r.range(35, 135); let c = null, U = 0, V = 0, near = 0;
    for (let t = 0; t < 14 && !c; t++) { U = k * r.range(1.4, 4); V = r.range(-5, 6); near = r.range(lo, hi); const b = hangs(q, U, V, near); if (water(b, 1)) c = b; }
    if (!c) { near = r.range(12, 22); U = r.sign() * r.range(2.4, 3.6); V = r.range(-4, 5); }                                       // no sea from here: some of them are above the meadow, high up
    for (let i = 0, n = c ? r.int(few, many) : r.int(2, 3), t = 0; i < n && t < 60; t++) { const b = { ...hangs(q, U + r.range(-1.8, 1.8), V + r.range(-3, 3), near + r.range(-3, 4)), s: r.range(1, 1.5) }; if ((!c || water(b, 0.4)) && add(b, way + r.range(-38, 38))) i++; }
  }
  // and a few of them are close to our eye
  for (let i = 0, n = r.int(3, 5), t = 0; i < n && t < 90; t++) { const g = r.range(26, 42); if (add({ ...hangs(d.at(clamp((i + r.next()) / n, 0.03, 0.97), lane), (r.chance(0.65) ? k : -k) * r.range(3, 4.9), r.range(-5, 5), g), s: r.range(0.95, 1.25), soft: (g - 22) / 22 }, k * r.range(20, 160))) i++; }
  for (const b of out) if (r.chance(0.5)) for (let i = r.int(1, 2); i > 0; i--) { const a = r.range(0, TAU), l = r.range(0.7, 1.5) * b.s, p = { x: b.x + Math.cos(a) * l, y: b.y + r.range(-0.9, 0.5), z: b.z + Math.sin(a) * l * 0.8, s: b.s * r.range(0.9, 1.25) }; if (free(p)) plumes.push({ ...p, plume: r.int(0, FLOCK.plumes.length - 1), flip: r.chance(0.5), soft: b.soft }); }
  d.hanging = [...out, ...plumes].slice(0, 96);
}
// Small things on the open ground: few, leaving rest for the eye.
function small(d, C) {
  const { r } = d, lane = d.lanes[0];
  for (let s = 1.5; s < lane.total - 2; s += r.range(2.4, 4.8)) { const q = d.at(s / lane.total), k = r.sign(), o = r.range(0.66, 1.04) * q.w; d.put(r.pick(['grass_a', 'grass_b', 'boulders_b', 'grass_a', 'heather']), q.x + q.nx * k * o, q.z + q.nz * k * o, { s: r.range(0.55, 0.85), gap: 0.9 }); }
  for (let i = 0; i < 4; i++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * C.r * 0.95; d.put(r.pick(['grass_a', 'grass_b', 'heather']), C.x + Math.cos(a) * q, C.z + Math.sin(a) * q, { gap: 1.1, s: r.range(0.6, 0.85) }); }
}

// ---------------------------------------------------------------- the brush on the ground
// Turf, worn down to the earth where everybody walked, and down to the rock along the void.
function ground(d) {
  const { noise, A, F } = d;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.4), n2 = noise(x, z, 0.8, 1), t = A.at(x, z) + n * 0.24 + n2 * 0.14, out = F.at(x, z), u = d.up(x, z), sea = 1 - smoothstep(-0.2, 1.2, u), e = smoothstep(-0.75 - n * 0.35, 0.05, out + n2 * 0.2);
    const trod = clamp((1 - smoothstep(0.55, 1.15, t)) * (0.95 + n * 0.3)), goes = d.paths.reduce((m, p) => Math.min(m, near(x, z, p[0], p[1])), 9), rock = clamp(e * lerp(0.75, 1.15, sea) * smoothstep(0.7, 1.7, goes) + smoothstep(0.35, 0.8, noise(x, z, 3.2, 5)) * 0.6 * (1 - trod));
    o[2] = rock; o[1] = trod * (1 - rock * 0.8); o[0] = Math.max(0.04, 1 - o[1] - o[2]); o[3] = 0;
  });
}
function soils(d, splat) { for (const p of d.props) if (!p.y && /^(menhir|cairn|rope_stake|spyglass|firebasket|hawthorn|grave_a|grave_b)$/.test(p.id)) splat.dab(p.x, p.z + 0.1, shape(p.id).foot * p.s * 1.7, 1, 0.75, d.noise, 1.2); }
