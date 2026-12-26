// The forest: a trodden path that winds between old trees, one clearing, one thing left there by people.
// Order matters, as on a canvas: the way, the land, the subject, the great masses, the middle ones, the fringe, the dark in front, then the brush on the ground.
import { exact as Math } from '../core/exact.js';
import { TAU, clamp, lerp, smoothstep } from '../core/mathx.js';
import { Draft } from './draft.js';
import { Splat } from './splat.js';
import { oval, disc, slab } from './geom.js';
import { shape } from './shapes.js';
import { SCENES, sceneNames, play } from './scenes.js';
import { page } from './scenes.foret.js';
import { clues } from './clues.js';
import { detour, wider } from './detour.js';
import { meets, widens } from './meets.js';
import { overgrow } from './masonry.js';
import { lac } from './lac.js';
import { traces } from './traces.js';

const SIZE = { solitude: [17, 35, 40], meute: [18, 37, 44], silence: [17, 29, 34], embuscade: [18, 37, 44], feu: [16.5, 27, 30], page: [16.5, 28, 31], boss: [18, 31, 34], depart: [17, 28, 28] };
const RADIUS = { solitude: 3.9, meute: 5.3, silence: 4.3, embuscade: 4.8, feu: 4.5, page: 4.2, boss: 6.2, depart: 3.3 };
// Where the path stands across the place, from the entry to the exit (-1..1). Mirrored half of the time.
const FIGURES = [
  [-0.7, 0.2, 0.85, 0.1, -0.5], [0.1, 0.9, 0.15, -0.8, -0.1], [-0.2, -0.9, 0.1, 0.8, 0.3], [0.8, 0.1, -0.75, -0.4, 0.5],
  [0, 0.75, -0.6, 0.55, 0], [-0.9, -0.55, 0.15, 0.8, 0.6], [0.35, -0.6, -0.95, -0.2, 0.7], [-0.4, 0.5, 0.95, 0.75, -0.2],
];

export function foret(node, meta) {
  if (node.scene === 'lac') return lac(node, meta); if (node.scene === 'traces') return traces(node, meta);
  const [W, l0, l1] = SIZE[node.kind], d = new Draft(node, meta, W + wider(node), (l) => l.range(l0, l1)), { r, b } = d, kind = node.kind; d.limit = 129;
  const name = node.scene && SCENES.foret[node.scene] ? node.scene : r.pick(sceneNames('foret', kind)), scene = SCENES.foret[name];
  d.scene = name;
  const form = scene.form || r.pick(['sentier', 'sentier', 'futaie', 'combe']);

  // 1. the way, the clearing, the land
  const starts = kind === 'depart', C = starts ? hideout(d, scene) : way(d, form, scene.road), F = d.field();
  for (const l of d.lanes) F.ribbon(l.filter((_, i) => i % 2 === 0 || i === l.length - 1));
  F.add(oval(C.x, C.z, C.r * 1.08, C.r * 0.96, r.range(-0.4, 0.4)), 1.3); scene.floor?.(F, C);
  const nook = kind === 'boss' || starts ? null : pocket(d, C); if (nook) F.add(disc(nook.x, nook.z, 1.8), 0.9); widens(d, F, [nook]);
  F.rough(d.noise, 0.4, 3).rough(d.noise, 0.12, 0.9, 1);
  if (!starts) F.cut(slab(0, d.entry.z + 6.8, W, 5), 0.5); F.cut(slab(0, b.minZ + 4.6 - 6.9, W, 5), 0.5);
  d.land(F);
  d.reserve(d.entry.x, d.entry.z, 1.7); d.open();

  // 2. the subject
  const splat = d.splat = ground(d);
  play(d, scene, C, splat); if (kind === 'page') page(d, C, splat); d.guard(d.landmark);
  if (d.walls.length && !starts) overgrow(d, splat, 0, 2);
  if (nook) lootNook(d, nook, splat);
  if (node.exits.length > 1) fork(d); meets(d);

  // 3. the masses
  if (kind === 'solitude') scratchTree(d);
  doors(d); greatTrees(d, form === 'futaie' ? 0.8 : 1); if (form === 'futaie') inside(d, C);
  groups(d); backRow(d); fringe(d); frame(d); lantern(d); small(d, C);
  shade(d, splat); clues(d); scene.after?.(d, C);
  return d;
}

// ---------------------------------------------------------------- the way
// o: what another country changes in it: radius of the clearing by kind, calm (how much it bends), wide(u) half width, uc where the clearing is (0..1).
// leads(x, z, side): the points it goes through there, when the scene knows them itself; house: what it goes through is a house, half its width and how far it goes, up and down. Then the clearing is there, and its side is the one with more room.
export function way(d, form, { radius = RADIUS, calm = form === 'futaie' ? 0.62 : 1, wide: own, uc: middle, leads = null, house = null } = {}) {
  const { r, b, node } = d, kind = node.kind, W = d.W - wider(node), two = node.exits.length > 1, A = W / 2 - 4.3, m = r.sign();
  const f = r.pick(FIGURES).map((v) => clamp(v * m * calm + r.range(-0.1, 0.1), -1, 1) * A);
  const zi = b.maxZ - 5.6, zo = b.minZ + 4.6, zAt = (u) => lerp(zi, zo, u), uc = middle ?? (form === 'combe' ? r.range(0.58, 0.64) : r.range(0.45, 0.57)), split = 0.73;
  const xAt = (u) => { const k = clamp(u) * 4, i = Math.min(3, Math.floor(k)), t = k - i, s = t * t * (3 - 2 * t); return f[i] + (f[i + 1] - f[i]) * s; };
  if (two) { f[4] = -A * 0.98; f[3] = clamp(f[3], -A * 0.4, A * 0.4); }
  if (Math.abs(f[0] - xAt(uc)) > 4.6) f[0] = xAt(uc) + Math.sign(f[0] - xAt(uc)) * 4.6; // the subject is seen from the first step
  const wide = own || ((u) => (form === 'futaie' ? (u > 0.12 && u < 0.86 ? r.range(2.7, 3.2) : 2.1) : form === 'combe' ? (u < uc - 0.1 ? r.range(1.7, 1.85) : r.range(2, 2.4)) : r.range(1.85, 2.45)));
  const pts = [[f[0] * 0.92, b.maxZ + 1.5, 1.7], [f[0], zi, 1.9]], here = leads && { side: m, x: clamp(xAt(uc), -1.4, 1.4) - m * 0.6, z: zAt(uc) }, led = here ? leads(here.x, here.z, m) : [];
  for (const u of [0.13, 0.26, 0.4, 0.52, 0.64, 0.73]) { const z = zAt(u), p = [xAt(u) + r.range(-0.25, 0.25), z, wide(u)]; if (!here || z > led[0][1] + 1.6) pts.push(p); else if (z < led.at(-1)[1] - 1.6) led.push(p); } pts.push(...led);
  pts.push(two ? [-A * 0.62, zAt(0.87), 1.9] : [xAt(0.87), zAt(0.87), wide(0.87)], [f[4], zo, 1.9], [f[4] * 1.03, b.minZ - 1, 1.7]);
  const R = radius[kind] * r.range(0.95, 1.06);
  // a throat before the clearing: a pack can only come through it two by two
  if (kind === 'meute') { const zt = zAt(uc) + R + 0.9, q = pts.reduce((a, p) => (Math.abs(p[1] - zt) < Math.abs(a[1] - zt) ? p : a)); q[1] = zt; q[2] = 1.5; d.choke = { x: q[0], z: q[1], r: 1.5 }; }
  if (kind === 'boss') { while (pts[pts.length - 1][1] < zAt(uc) + 1.5) pts.pop(); pts.push([xAt(uc), zAt(uc), 3]); } // nowhere to go from there
  d.lane(pts);
  if (two) { const s = d.at(d.uAt(zAt(split))); d.lane([[s.x, s.z, 1.9], [A * 0.6, zAt(0.87), 1.9], [A * 0.98, zo, 1.9], [A * 1.01, b.minZ - 1, 1.7]]); }
  d.entry = { x: d.at(d.uAt(zi)).x, z: zi, yaw: Math.PI };
  const sides = two ? ['left', 'right'] : ['only'];
  node.exits.forEach((e, i) => { const l = d.lanes[Math.min(i, d.lanes.length - 1)], q = d.at(d.uAt(zo, l), l); d.exits.push({ x: q.x, z: zo, r: 1.5, side: sides[i], next: e.next, to: e.to }); });
  // the clearing opens on the side where there is room
  const c = d.at(d.uAt(zAt(uc))), side = c.x > 0.6 ? -1 : c.x < -0.6 ? 1 : r.sign();
  const C = here ? { ...here, r: R, lane: c, ...(house && { house: { x0: here.x - house[0], x1: here.x + house[0], z0: here.z - house[1], z1: here.z + house[2] } }) } : { x: clamp(c.x + side * R * 0.42, b.minX + R + 1.2, b.maxX - R - 1.2), z: c.z + r.range(-0.4, 0.4), r: R, side, lane: c }; d.clearings.push(C); detour(d, C);
  return C;
}

// He does not come from anywhere: the way begins under his feet. The scene knows where it goes from there.
export function hideout(d, scene) {
  const { r, b, node } = d, zi = b.maxZ - 7.4, zo = b.minZ + 4.6, m = r.sign();
  d.lane([...scene.way(zi, zo, m), [-m * 2.5, zo, 1.9], [-m * 2.5, b.minZ - 1, 1.7]]); d.entry = { x: d.at(0).x, z: zi, yaw: 0 }; // he comes out towards us
  const q = d.at(d.uAt(zo)), e = node.exits[0]; d.exits.push({ x: q.x, z: zo, r: 1.5, side: 'only', next: e.next, to: e.to });
  const C = { x: d.entry.x, z: zi, r: RADIUS.depart, side: m, lane: d.at(0) }; d.clearings.push(C); return C;
}

// An alcove beside the way for somebody who sat down there and did not get up.
export function pocket(d, C) {
  const { r } = d;
  for (let k = 0; k < 14; k++) {
    const q = d.at(k % 2 ? r.range(0.22, 0.34) : r.range(0.64, 0.74)), s = q.x > 0 ? -1 : 1, x = q.x + s * (q.w + 0.8), z = q.z + r.range(-0.4, 0.4);
    if (Math.hypot(x - C.x, z - C.z) < C.r + 2.4 || Math.abs(x) > d.W / 2 - 2.6 || d.toLane(x, z) < 2.2) continue;
    return { x, z, s };
  }
  return null;
}
function lootNook(d, n, splat) {
  const { r } = d, k = n.s, back = wood(d, ['tree_oak_a', 'tree_yew', 'boulders_a', 'stele_eye', 'tree_dead_a', 'tree_oak_b']);
  d.put(back, n.x + k * 1.5, n.z - 1.15, { hide: 9, gap: 0.3, s: back.startsWith('tree') ? r.range(0.9, 1.05) : 1.1, flip: k < 0 });
  const p = d.put('corpse_seated', n.x + k * 0.75, n.z - 0.15, { s: 1, flip: k > 0, gap: 0.1, exact: true }) || d.put('corpse_lying', n.x + k * 0.4, n.z, { s: 1, gap: 0.1 });
  if (!p) return;
  d.marks.loot = { x: p.x, z: p.z }; d.samples.push([p.x, p.z, 6]);
  splat.dab(p.x, p.z + 0.1, 1.3, 1, 0.75, d.noise, 1.3); d.decal('stain', p.x, p.z + 0.1, 1.3, { alpha: 0.7 });
  d.put(r.pick(['bundle', 'blankets', 'bucket', 'bowls', 'mushrooms']), p.x - k * 0.75, p.z + 0.5, { gap: 0.4 }); d.put('fern_bronze', n.x + k * 1.35, n.z + 0.7, { s: 0.9, gap: 0.5 });
}

// Where the path splits, something that both ways walk past.
function fork(d) {
  const { r } = d, s = d.lanes[1][0], x = s[0] + r.range(-0.2, 0.2), z = s[1] - r.range(3.2, 3.8), id = r.pick(['stele_eye', 'cage', 'cairn', 'grave_a', 'statue_veiled', 'lantern_post']);
  const o = { gap: 0.3, hide: 9, s: 1.1 }, p = (id === 'lantern_post' ? d.post(x, z, o, { radius: 4.2, intensity: 0.8 }) : d.put(id, x, z, o)) || d.put('cairn', x, z - 0.8, { gap: 0.3 }); if (!p) return;
  d.group([['fern_green', -0.9, 0.1, 0.9], ['boulders_b', 1.1, 0.35, 0.8], ['grass_a', 0.5, -0.35, 1], ['fern_bronze', -0.3, 0.7, 0.8]], p.x, p.z, 1, 0, 0, -1);
}

// ---------------------------------------------------------------- the masses
// Dead wood is rare: it is pale, it catches the eye, two of them say enough.
const DEAD = ['tree_dead_a', 'tree_dead_b'];
const wood = (d, list) => { const id = d.r.pick(list); return !id.startsWith('tree_dead') ? id : d.trees.filter((t) => t.id.startsWith('tree_dead')).length >= (d.dead ?? 2) ? d.r.pick(['tree_oak_a', 'tree_oak_b', 'tree_yew']) : d.r.pick(DEAD); };
const bulge = (d, i, k = 6) => { const n = d.rim.length, a = d.rim[(i + n - k) % n], b = d.rim[(i + k) % n], p = d.rim[i]; return ((a.x + b.x) / 2 - p.x) * p.nx + ((a.z + b.z) / 2 - p.z) * p.nz; };

// The trunk that the first of them scratches: inside the first picture, at the edge of the wood or on the open ground beside the path, nothing in front of it.
export function scratchTree(d, only = null) {
  const { r, entry: e } = d, list = [], hw = 4.2, cx = clamp(e.x, d.b.minX + hw, d.b.maxX - hw); // cx: middle of the first picture
  const add = (x, z, nx, nz, on, v) => list.push({ x, z, nx, nz, on, v: v + d.hides(x + nx * 0.4, z + nz * 0.4, 'tree_dead_a', 1.2) + Math.max(0, Math.abs(x - cx) - 2.6) * 7 + r.next() * 1.5 });
  for (const p of d.rim) { const u = (e.z - p.z) / (e.z - d.b.minZ - 4.6); if (u > 0.26 && u < 0.6 && p.nz < 0.1) add(p.x, p.z, p.nx, p.nz, false, Math.abs(u - 0.4) * 14 + (1 + p.nz) * 3 + Math.abs(p.x - d.at(u).x) * 0.5); }
  for (const u of [0.3, 0.34, 0.38, 0.43]) for (const k of [-1, 1]) { const q = d.at(u); add(q.x + q.nx * k * 1.95, q.z + q.nz * k * 1.95, 0, -1, true, 5 + Math.abs(u - 0.38) * 14); }
  list.sort((a, b) => a.v - b.v);
  for (const k of [0.8, 1.2]) for (let i = 0; i < list.length && i < 30; i++) {
    const p = list[i], id = wood(d, only || (p.on ? ['tree_dead_a', 'tree_dead_a', 'tree_yew'] : ['tree_oak_a', 'tree_dead_a', 'tree_yew', 'tree_oak_b', 'tree_oak_a'])), s = r.range(0.95, 1.08), q = shape(id).solid * s, o = p.on ? 0 : q * k, a = q + 0.46 - o; // a: where he stands
    const x = p.x - p.nx * a, z = p.z - p.nz * a; if (d.gap(x, z) < 0.4 || d.depth(x, z) < 0.36 || Math.hypot(x - e.x, z - e.z) < 5.6) continue;
    const t = d.put(id, p.x + p.nx * o, p.z + p.nz * o, { s, hide: 13, gap: 0.4, flip: p.on ? undefined : p.nx < 0 });
    if (t) { d.scratch = t; d.reserve(p.x - p.nx * (a + 0.3), p.z - p.nz * (a + 0.3), 0.6); d.guard({ x, z }, 4); return; }
  }
}

// Two trunks on each side of every way out: the path goes into the dark between them.
function doors(d) {
  const { r } = d;
  for (const e of d.exits) for (const k of [-1, 1]) {
    if (d.trees.some((t) => Math.abs(t.x - e.x - k * 3.2) < 2 && Math.abs(t.z - e.z) < 2.6)) continue;
    const id = wood(d, ['tree_oak_a', 'tree_yew', 'tree_oak_b']);
    for (const o of [2.9, 3.3, 3.8]) if (d.put(id, e.x + k * (o + r.range(-0.1, 0.2)), e.z + r.range(-1.2, 0.5), { s: r.range(0.92, 1.1), hide: 7, gap: 0.6, flip: k < 0 })) break;
  }
}

// Old trees where they weigh most: inside the bends, one side after the other, never two abreast, never over the fight.
export function greatTrees(d, k) {
  const { r, rim } = d, list = [], bag = r.shuffle(['tree_oak_a', 'tree_oak_b', 'tree_oak_a', 'tree_yew', 'tree_oak_b', 'tree_oak_a', r.pick(DEAD), 'tree_yew']);
  for (let i = 0; i < rim.length; i++) {
    const p = rim[i]; if (p.nz > 0.4 || Math.abs(p.z) > d.L / 2 - 1.5) continue;
    list.push({ p, b: bulge(d, i), j: r.next() });
  }
  const want = Math.round((d.L / 5.2) * k); let done = 0;
  for (let n = 0; n < want * 2 && done < want; n++) {
    const id = wood(d, [bag[n % bag.length]]), s = r.range(0.92, 1.2); let best = null, bs = 1e9;
    for (const q of list) {
      if (q.off) continue;
      const o = 1.35, x = q.p.x + q.p.nx * o, z = q.p.z + q.p.nz * o, flip = q.p.nx < 0, seen = (q.h ||= {})[id] ??= d.hides(x, z, id, 1.06, flip); let v = seen * 0.55 - q.b * 1.6 + q.j * 1.2; // the crown of the leaning oak looks away from the path
      for (const t of d.trees) { const g = Math.hypot(t.x - x, (t.z - z) * 0.9); if (g < 4.4) v += 99; else if (g < 7) v += (7 - g) * 0.7; else if (Math.abs(t.z - z) < 2) v += 0.8; }
      if (v < bs) { bs = v; best = { q, x, z, flip }; }
    }
    if (!best || bs > 20) continue;
    const t = d.put(id, best.x, best.z, { s, flip: best.flip, hide: 10, gap: 0.55 }); best.q.off = true;
    if (!t) { for (const q of list) if (Math.hypot(q.p.x - best.q.p.x, q.p.z - best.q.p.z) < 1.2) q.off = true; continue; }
    done++;
    // what grows and rests at its foot
    const ax = -best.q.p.nz, az = best.q.p.nx, ox = best.q.p.nx, oz = best.q.p.nz, dead = id.startsWith('tree_dead');
    d.group(r.pick(dead ? FOOT_DEAD : FOOT), t.x, t.z, ax, az, ox, oz, { mirror: r.chance(0.5) }); d.decal('roots_flat', t.x - ox * 0.5, t.z + 0.3 - oz * 0.4, r.range(3.6, 4.8), { alpha: 0.85 });
  }
}
const FOOT = [
  [['fern_green', -1.7, -0.9, 1], ['fern_green', 1.9, -0.7, 0.85], ['mushrooms', -0.9, -1.25, 1], ['bush_dark', 2.7, 0.3, 1.1]],
  [['fern_bronze', 1.6, -0.9, 1], ['boulders_b', -1.9, -0.6, 0.95], ['fern_green', -2.6, -0.4, 0.8], ['grass_a', 0.9, -1.4, 1]],
  [['bush_red', 2.0, -0.6, 1], ['fern_bronze', 1.2, -1.2, 0.85], ['bush_dark', -2.2, -0.1, 1.1], ['fern_green', -1.3, -1.1, 0.85]],
  [['cairn', 1.5, -1.0, 1], ['fern_green', 2.2, -0.6, 0.9], ['bush_dark', -2.1, -0.2, 1.1]],
];
const FOOT_DEAD = [
  [['thorn_dead', 1.3, -0.5, 1], ['bones', -0.8, -1.2, 1], ['fern_bronze', -1.4, -0.7, 0.9], ['thorn_dead', -1.9, 0.2, 0.9]],
  [['fern_bronze', 1.1, -0.9, 1], ['mushrooms', -0.8, -0.9, 1], ['bush_dark', 1.8, 0, 1.1], ['grass_a', -1.4, -0.6, 1]],
];
// A few trunks stand on the open ground itself: one fights round them.
function inside(d, C) {
  const { r } = d; let side = r.sign(), n = 0;
  for (const u of r.shuffle([0.2, 0.34, 0.66, 0.78])) {
    const q = d.at(u + r.range(-0.03, 0.03)), o = r.range(2.15, 2.6), x = q.x + q.nx * side * o, z = q.z + q.nz * side * o; if (Math.hypot(x - C.x, z - C.z) < C.r + 0.8) continue;
    const t = d.put(wood(d, ['tree_red', 'tree_dead_b', 'tree_red', 'tree_yew']), x, z, { s: r.range(0.95, 1.15), hide: 6, gap: 0.6 }); if (!t) continue;
    d.group([['fern_green', 0.8, 0.5, 0.85], ['grass_a', -0.7, 0.55, 1], ['mushrooms', 0.2, 0.75, 1]], t.x, t.z, 1, 0, 0, 1, { mirror: r.chance(0.5) }); side = -side; if (++n > 2) break;
  }
}

// Middle masses between the trees. [id, along the edge, away from the path, scale]
const GROUPS = [
  [['boulders_a', 0, 0.75, 1.1], ['bush_red', 1.6, 0.6, 1], ['fern_green', -1.35, 0.15, 0.95], ['slab', 0.6, -0.4, 0.8], ['bush_dark', -1.5, 1.3, 1.1]],
  [['boulders_a', 0.2, 0.9, 1.2], ['boulders_b', -1.55, 0.35, 1], ['bush_dark', 1.8, 0.8, 1.1], ['grass_a', 0.95, -0.1, 1]],
  [['boulders_a', 0, 0.8, 1.05], ['fern_green', -1.5, 0.3, 1], ['bush_red', -1.2, 1.2, 1.1], ['fern_bronze', 1.45, 0.35, 0.95], ['boulders_b', 0.9, -0.15, 0.75]],
  [['boulders_b', -0.6, 0.6, 1.1], ['boulders_a', 1.0, 1.1, 1.0], ['fern_bronze', -1.7, 0.4, 1], ['bush_red', 2.5, 0.7, 0.95], ['fern_green', 0.5, 0, 0.8]],
  [['log', 0, 0.4, 1.1], ['mushrooms', -0.95, 0.05, 1], ['fern_bronze', 1.4, 0.35, 1], ['bush_red', 0.2, 1.4, 1.1]],
  [['tree_red', 0, 0.7, 1], ['boulders_b', 1.05, 0.5, 0.95], ['fern_green', -0.85, 0.2, 0.9], ['bush_dark', -1.5, 1.1, 1]],
  [['tree_red', 0.3, 0.8, 1.1], ['bush_red', -1.1, 0.5, 1], ['fern_bronze', 1.2, 0.3, 1], ['fern_green', -0.3, 0, 0.8]],
  [['stump', 0, 0.5, 1], ['mushrooms', 0.7, 0, 1], ['fern_bronze', -0.95, 0.2, 1], ['thorn_dead', 1.4, 0.7, 1]],
  [['bush_red', 0, 0.5, 1.15], ['bush_dark', -1.3, 0.7, 1.15], ['fern_bronze', 1.1, 0.25, 1], ['fern_bronze', 0.4, -0.15, 0.8]],
  [['grave_a', 0, 0.35, 1], ['fern_green', 0.85, 0.3, 0.9], ['bush_dark', -1.0, 0.8, 1], ['grass_b', 0.1, -0.25, 1]],
];
// What may stand between the camera and the way: nothing taller than a bush.
const LOW = [
  [['log', 0, 0.75, 1], ['fern_bronze', 1.3, 0.5, 0.9], ['mushrooms', -0.8, 0.35, 1]], [['bush_dark', 0, 0.85, 0.95], ['fern_green', 1.0, 0.45, 0.85], ['fern_green', -1.0, 0.6, 0.8]],
  [['boulders_b', 0, 0.75, 0.9], ['fern_bronze', -0.95, 0.4, 0.85], ['grass_a', 0.8, 0.2, 1]], [['fence', 0, 0.6, 1], ['grass_a', 0.9, 0.3, 1], ['bush_red', -1.1, 0.8, 0.85]],
];
export function groups(d) {
  const { r, rim } = d; let bag = r.shuffle(GROUPS), low = r.shuffle(LOW); const at = [];
  for (const i of r.shuffle(rim.map((_, k) => k))) {
    if (at.length > d.L / 3.6) break;
    const p = rim[i]; if (Math.abs(p.z) > d.L / 2 - 2 || at.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 3.9) || d.trees.some((t) => Math.hypot(t.x - p.x, t.z - p.z) < 2.5)) continue;
    const front = p.nz > 0.45; if (!bag.length) bag = r.shuffle(GROUPS); if (!low.length) low = r.shuffle(LOW);
    if (d.group((front ? low : bag).pop(), p.x, p.z, -p.nz, p.nx, p.nx, p.nz, { mirror: r.chance(0.5), k: r.range(0.94, 1.1) }) > 1) at.push(p);
  }
}

// The low green line where the walkable ground ends. It breathes: thick, then almost nothing, with the dark bushes behind.
export function fringe(d) {
  const { r, rim } = d, n = rim.length, near = (x, z, m) => d.props.some((q) => Math.abs(q.x - x) < m && Math.abs(q.z - z) < m && Math.hypot(q.x - x, q.z - z) < m * (q.id.startsWith('tree') ? 1.3 : 1));
  for (let i = 0; i < n; i += 3) { const p = rim[i], o = r.range(1.25, 2.1), x = p.x + p.nx * o, z = p.z + p.nz * o; if (!near(x, z, 1.15) && Math.abs(p.z) < d.L / 2 - 1) { const k = r.next(); d.put(k < 0.68 ? 'bush_dark' : k < 0.84 ? 'bush_red' : k < 0.93 ? 'boulders_a' : 'tree_red', x, z, { s: r.range(1.0, 1.35), gap: 0.5, hide: 3 }); } }
  for (let i = 0; i < n; i++) {
    const p = rim[i], thick = d.noise(p.x, p.z, 4, 6); if (Math.abs(p.z) > d.L / 2 - 1.2 || r.chance(thick > 0 ? 0.3 : 0.72)) continue;
    const o = r.range(-0.15, 0.75), x = p.x + p.nx * o, z = p.z + p.nz * o; if (near(x, z, thick > 0 ? 0.55 : 0.8)) continue;
    d.put(thick > 0.35 ? r.pick(['fern_green', 'fern_green', 'fern_bronze', 'bush_dark']) : thick > -0.1 ? r.pick(['fern_bronze', 'fern_green', 'fern_green', 'grass_b', 'roots', 'boulders_b']) : r.pick(['grass_a', 'fern_bronze', 'grass_b', 'thorn_dead', 'fern_green']), x, z, { s: r.range(0.75, 1.2), gap: 0.55 });
  }
  // no invisible wall: every stretch of the edge carries something one can see
  for (let i = 0; i < n; i += 2) { const p = rim[i]; if (Math.abs(p.z) < d.L / 2 - 1.5 && !near(p.x, p.z, 1.15)) d.put(r.pick(['fern_green', 'bush_dark', 'fern_bronze', 'grass_b']), p.x + p.nx * 0.35, p.z + p.nz * 0.35, { gap: 0.5, s: r.range(0.85, 1.1) }); }
}

// A second row, darker, so that the eye never finds the end of the forest: each mass goes where the wood is emptiest.
// What a thing fills in the picture: [x, z, half width, half depth], the crown of a tree apart from its foot.
const fills = (p) => { const q = shape(p.id), c = q.crown, s = p.s; return c ? [[p.x + (c[3] || 0) * s * (p.flip ? -1 : 1), p.z - (c[1] + c[2]) * s * 0.555, c[0] * s, (c[2] - c[1]) * s * 0.555], [p.x, p.z - 0.6, 0.8 * s, 1.1 * s]] : q.w > 0.8 ? [[p.x, p.z - 0.25, q.w * 0.5 * s, q.w * 0.42 * s]] : []; };
// stand(x, z, room): puts something down there, room: how far the nearest one is.
export function behind(d, stand, most = 26) {
  const { r, b } = d, spots = []; for (let x = b.minX; x <= b.maxX; x += 0.9) for (let z = b.minZ + 1; z < b.maxZ - 2.6; z += 0.9) if (d.F.at(x, z) > 0.9) spots.push([x, z, 9]);
  const add = (p) => { for (const [x, z, w, h] of fills(p)) for (const q of spots) { const v = (Math.hypot((q[0] - x) / w, (q[1] - z) / h) - 1) * Math.min(w, h); if (v < q[2]) q[2] = v; } };
  for (const p of d.props) add(p);
  for (let n = 0; n < most; n++) {
    let q = null; for (const o of spots) if (!q || o[2] > q[2]) q = o; if (!q || q[2] < 0.95) return;
    const x = q[0] + r.range(-0.3, 0.3), z = q[1] + r.range(-0.3, 0.3), p = stand(x, z, q[2]); if (p) add(p); else q[2] = 0;
  }
}
export function backRow(d) {
  const { r } = d, o = { hide: 3, gap: 0.5 }, open = (x, z) => d.trees.every((t) => Math.hypot(t.x - x, t.z - z) > 3);
  behind(d, (x, z, room) => (room > 1.5 && open(x, z) && d.put(wood(d, ['tree_yew', 'tree_oak_a', 'tree_oak_b', 'tree_yew', 'tree_oak_b']), x, z + 0.8, { ...o, s: r.range(0.9, 1.15) })) || (room > 1.2 && d.put(r.pick(['canopy_a', 'canopy_b']), x, z + 0.5, { ...o, s: r.range(0.66, 0.85) })) || d.put(r.pick(['bush_dark', 'bush_dark', 'boulders_a']), x, z + 0.3, { ...o, s: r.range(1.3, 1.7) }));
}

// Black foliage in front of the lens: the bottom, the top and the corners of the picture.
export function frame(d) {
  const { r, b } = d, e = d.entry, id = () => r.pick(['canopy_a', 'canopy_a', 'canopy_b']), k = d.at(0.12).x > e.x ? -1 : 1; // heavy on the side the path does not take
  const leaf = (x, z, s) => d.put(id(), x, z, { s: s * r.range(0.94, 1.08), force: true });
  leaf(e.x + k * r.range(3.3, 3.9), b.maxZ - r.range(0.3, 0.7), 1.5); leaf(e.x - k * r.range(4.2, 4.8), b.maxZ + r.range(0, 0.5), 1.3); leaf(e.x + k * r.range(0.6, 1.4), b.maxZ + r.range(1.3, 1.8), 1.15);
  for (const s of [-1, 1]) for (let x = e.x + s * 7.4; Math.abs(x) < d.W / 2 + 1.5; x += s * r.range(3, 3.8)) leaf(x, b.maxZ - r.range(0.2, 1), r.range(1.3, 1.6));
  for (let x = b.minX - 0.3; x <= b.maxX + 0.5; x += r.range(2.9, 3.9)) if (d.exits.every((q) => Math.abs(q.x - x) > 2.6)) leaf(x, b.minZ + r.range(1.2, 2.6), r.range(1.15, 1.5));
  // the camera sees a little farther than the place: the wood goes on, row behind row, and closes over the path
  for (const z of [b.maxZ + 3.5, b.maxZ + 6.4]) for (const u of [-5.4, 0, 5.4]) leaf(e.x + u + r.range(-1, 1), z + r.range(-0.5, 0.5), r.range(1.45, 1.7));
  for (const [z, w] of [[b.minZ - 1.7, 5.2], [b.minZ - 5, 6.4]]) for (let x = b.minX + r.range(0, 2); x <= b.maxX; x += w) leaf(x, z + r.range(-0.5, 0.5), r.range(1.4, 1.7));
}

// One warm point in the cold, not everywhere.
function lantern(d) {
  const { r } = d; if (d.lit || d.lights.length || r.chance(0.3)) return;
  for (let k = 0; k < 20; k++) {
    const p = d.rim[r.int(0, d.rim.length - 1)]; if (p.nz > 0.3 || Math.abs(p.z) > d.L / 2 - 8) continue;
    const q = d.post(p.x - p.nx * 0.15, p.z - p.nz * 0.15, { gap: 0.6, hide: 5 }, { radius: 4.4, intensity: 0.85 }); if (!q) continue;
    d.put('fern_bronze', q.x + 0.6, q.z + 0.35, { gap: 0.4 }); d.put('bush_red', q.x - 1.0, q.z - 0.2, { gap: 0.5 }); return;
  }
}

// Small things on the open ground: few, in pairs, leaving rest for the eye.
function small(d, C) {
  const { r } = d, lane = d.lanes[0], starts = d.node.kind === 'depart';
  for (let s = starts ? 5.5 : 1.5; s < lane.total - 2; s += r.range(1.8, 4)) {
    const q = d.at(s / lane.total), k = r.sign(), o = r.range(0.55, 1.02) * q.w, x = q.x + q.nx * k * o, z = q.z + q.nz * k * o;
    if (d.put(r.pick(['grass_a', 'grass_b', 'fern_green', 'mushrooms', 'slab', 'roots', 'fern_bronze']), x, z, { s: r.range(0.7, 0.95), gap: 0.9 }) && r.chance(0.35)) d.put('grass_b', x + r.range(-0.7, 0.7), z + r.range(0.2, 0.5), { s: r.range(0.6, 0.85), gap: 0.7 });
  }
  for (let k = starts ? 6 : 0; k < 6; k++) { const a = r.range(0, TAU), q = Math.sqrt(r.next()) * C.r * 0.95; d.put(r.pick(['grass_a', 'grass_b', 'grass_b', 'slab']), C.x + Math.cos(a) * q, C.z + Math.sin(a) * q, { gap: 1.1, s: r.range(0.7, 1) }); }
  for (let k = 0; k < 5; k++) { const q = d.at(r.range(0.08, 0.92)), id = r.pick(['leaves_brown', 'leaves_red', 'leaves_brown', 'moss']); if (!d.snow) d.decal(id, q.x + r.range(-2.2, 2.2), q.z + r.range(-1, 1), r.range(1.8, 2.8), { alpha: r.range(0.55, 0.9) }); }
}

// ---------------------------------------------------------------- the brush on the ground
// A lawn from edge to edge, one trodden line of earth across it, dead leaves only in the dark under the trees, mud only where a scene asks for it.
export function ground(d) {
  const { noise } = d, P = d.A;
  return new Splat(d.b, 4).fill((x, z, o) => {
    const n = noise(x, z, 2.6), n2 = noise(x, z, 0.8, 1), t = P.at(x, z) + n * 0.1 + n2 * 0.1, out = d.F.at(x, z), wear = 0.5 + n * 0.12;
    const dirt = 1 - smoothstep(wear, wear + 0.22, t), leaves = clamp(smoothstep(0.9, 2.6, out + n * 0.6) * 0.8);
    o[1] = dirt; o[2] = leaves * (1 - dirt); o[0] = Math.max(0.04, 1 - o[1] - o[2]);
  });
}
// Leaves gather at the foot of the trunks, a little bare earth between the roots.
export function shade(d, splat) {
  const { r } = d;
  for (const t of d.trees) { if (Math.abs(t.x) > d.W / 2 + 0.5) continue; splat.dab(t.x + r.range(-0.4, 0.4), t.z + 0.1, r.range(1.05, 1.5) * t.s, 2, 0.75, d.noise, 1.35, r.range(-0.4, 0.4)); if (!t.id.startsWith('tree_red')) splat.dab(t.x, t.z + 0.2, 0.7 * t.s, 1, 0.6, d.noise, 1.4); }
}
