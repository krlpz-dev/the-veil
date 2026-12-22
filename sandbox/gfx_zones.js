import { makeRng } from '../src/core/rng.js';
import { PROPS } from '../src/data/props.js';

// Three places made by hand, to judge the picture without the generator.
const splatOf = (b, w, h, fn) => {
  const data = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = b.minX + ((i + 0.5) / w) * (b.maxX - b.minX), z = b.minZ + ((j + 0.5) / h) * (b.maxZ - b.minZ), v = fn(x, z), s = v[0] + v[1] + v[2] + v[3] || 1;
    for (let k = 0; k < 4; k++) data[(j * w + i) * 4 + k] = (v[k] / s) * 255;
  }
  return { w, h, data };
};
const cl = (v) => Math.max(0, Math.min(1, v));
const solidsOf = (props, walls) => {
  const out = [];
  props.forEach((p, i) => { const d = PROPS[p.id]; if (d && d.solid > 0) out.push({ type: 'circle', x: p.x, z: p.z, r: d.solid * (p.s || 1), h: d.h * (p.s || 1), prop: i }); });
  for (const w of walls) for (let i = 0; i < w.path.length - (w.closed ? 0 : 1); i++) { const a = w.path[i], b = w.path[(i + 1) % w.path.length]; out.push({ type: 'seg', x1: a[0], z1: a[1], x2: b[0], z2: b[1], r: w.t / 2, h: w.h * (1 - 0.6 * (w.ruin || 0)) }); }
  return out;
};
const base = (o) => ({ seed: 1, kind: 'solitude', props: [], decals: [], walls: [], arches: [], lights: [], entry: { x: 0, z: 12, yaw: Math.PI }, exits: [], spawns: [], marks: {}, ...o });

export function forest() {
  const b = { minX: -8, maxX: 8, minZ: -18, maxZ: 16 }, r = makeRng(5), P = [];
  const lane = (z) => Math.sin(z * 0.16 + 0.4) * 1.5 + 0.4;
  const put = (id, x, z, s = 1, flip = r.chance(0.5)) => P.push({ id, x, z, s, flip });
  put('tree_oak_a', -4.6, -3.2, 1.0, false); put('tree_oak_a', -6.3, 1.6, 0.95, true); put('tree_oak_a', 5.9, -12.4, 1.05, true); put('tree_oak_a', 1.6, 12.9, 0.9, false); put('tree_oak_a', 7.6, 5.6, 0.85, true);
  put('tree_oak_a', -6.8, -13.6, 0.95, false); put('tree_oak_a', -6.4, 12.2, 0.9, false); put('tree_red', 5.6, 2.2, 1.1); put('tree_oak_b', 8.2, -4.6, 0.9);
  put('boulders_a', 4.7, -4.6, 1.15, false); put('boulders_a', -4.4, 5.2, 0.8, true); put('slab', -3.6, 4.0, 1); put('slab', 4.4, 3.6, 1.1); put('log', 3.6, 8.4, 0.9); put('fence', 4.6, 7.4, 1); put('grave_a', 2.4, -3.0, 0.9); put('bones', -1.9, 2.7, 0.8); put('mushrooms', -2.7, -0.7, 1);
  for (const [x, z] of [[-2.4, -1.3], [-3.0, -0.4], [-3.3, 1.7], [3.4, -9.4], [2.4, -11.8], [3.4, 5.2]]) put('fern_green', x, z, r.range(0.8, 1.15));
  for (const [x, z] of [[-2.6, 4.5], [-1.0, 6.3], [2.5, 5.0], [-3.2, 6.4]]) put('fern_bronze', x, z, r.range(0.9, 1.2));
  for (const [x, z] of [[3.1, -6.4], [4.2, -2.6], [-3.6, 6.0], [5.4, 4.9], [-2.2, -5.4], [5.2, 6.3]]) put('bush_dark', x, z, r.range(0.9, 1.35));
  for (const [x, z] of [[2.2, -6.0], [4.5, -2.4], [0.4, 5.6], [-4.9, 6.6]]) put('bush_red', x, z, r.range(0.85, 1.1));
  for (let i = 0; i < 46; i++) { const z = r.range(b.minZ, b.maxZ), side = r.sign(), x = lane(z) + side * r.range(1.4, 6); put(r.pick(['grass_a', 'grass_b', 'grass_a', 'fern_green']), x, z, r.range(0.6, 1.1)); }
  for (let z = b.minZ; z < b.maxZ; z += 1.7) for (const s of [-1, 1]) if (r.chance(0.7)) put(r.pick(['bush_dark', 'fern_green', 'thorn_dead', 'bush_dark']), s * r.range(6.6, 8.4), z + r.range(-0.6, 0.6), r.range(1, 1.7));
  put('campfire', -1.7, 7.2, 1); put('canopy_a', -5, 15.5, 1.3); put('canopy_b', 4.6, 15.8, 1.3);
  return base({ biome: 'foret', bounds: b, floor: { polys: [[[-6, -20], [6, -20], [6.4, -8], [5.4, 0], [6.2, 8], [6, 18], [-6, 18], [-6.3, 8], [-5.2, 0], [-6.4, -10]]], abyss: false },
    splat: splatOf(b, 128, 256, (x, z) => { const d = Math.abs(x - lane(z)); return [cl(1.1 - cl(1.5 - d) * 1.3), cl(1.55 - d * 1.05), cl(Math.sin(x * 0.9 + 1) * Math.sin(z * 0.5 + x * 0.3) * 1.6 - 0.75), cl(Math.sin(x * 0.7 - z * 0.45) * 1.3 - 0.95) * 0.7]; }),
    props: P, decals: [{ id: 'leaves_red', x: 0.8, z: 5.4, size: 2.6, rot: 1, alpha: 0.9 }, { id: 'ash', x: -1.7, z: 7.2, size: 2.4, rot: 0, alpha: 0.9 }],
    lights: [{ kind: 'camp', x: -1.7, y: 0.35, z: 7.2, radius: 6, intensity: 1.5, color: [1, 0.44, 0.13] }], solids: solidsOf(P, []) });
}

export function ruins() {
  const b = { minX: -9, maxX: 9, minZ: -18, maxZ: 16 }, r = makeRng(9), P = [];
  const put = (id, x, z, s = 1, flip = r.chance(0.5)) => P.push({ id, x, z, s, flip });
  const poly = [[-7.8, -19], [6.2, -19], [6.9, -14.5], [5.6, -10.5], [7.6, -7.2], [7.9, -2.6], [5.9, 1.4], [6.8, 4.6], [6.2, 7.6], [2.9, 9.4], [0.6, 7.4], [-0.2, 5.2], [-1.6, 7.6], [-3.6, 11.4], [-4.4, 17], [-9, 17], [-9, 5.5], [-8.6, 2.6], [-5.0, 0.9], [-4.3, -2.3], [-5.6, -4.4], [-5.2, -7.6], [-8.2, -9.2]];
  const curve = (pts) => { const out = []; for (let i = 0; i < pts.length - 1; i++) { const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)]; for (let k = 0; k < 4; k++) { const t = k / 4, a = (j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t * t + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t * t * t); out.push([a(0), a(1)]); } } out.push(pts[pts.length - 1]); return out; };
  const walls = [
    { path: curve([[-8.6, 2.5], [-6.4, 1.2], [-4.9, 0.7], [-4.1, -1.2], [-4.5, -3.2]]), h: 0.75, t: 0.5, ruin: 0.45, seed: 1 },
    { path: curve([[-8.6, 3.2], [-6, 4.0], [-3.4, 4.9], [-1.4, 5.2], [0, 4.6]]), h: 0.7, t: 0.5, ruin: 0.5, seed: 2 },
    { path: curve([[0.4, -3.4], [2.1, -2.7], [3.9, -1.4], [5.2, 0.5], [5.7, 1.6]]), h: 1.1, t: 0.45, ruin: 0.55, seed: 3 },
    { path: curve([[-9, -9], [-7, -8.9], [-5.6, -7.7], [-5.1, -5.8]]), h: 1.3, t: 0.6, ruin: 0.5, seed: 4 },
    { path: curve([[-4.4, -6.7], [-2.2, -6.1], [0.6, -6.4], [3, -7.6]]), h: 1.2, t: 0.5, ruin: 0.5, seed: 5 },
    { path: [[4.0, -8.6], [7.5, -9.6]], h: 2.9, t: 0.7, ruin: 0.28, seed: 6 },
    { path: curve([[2.6, 9.0], [4.4, 8.6], [6.1, 7.4], [6.6, 5.0], [5.8, 2.4]]), h: 0.7, t: 0.5, ruin: 0.35, seed: 7 },
    { path: Array.from({ length: 12 }, (_, i) => [2.9 + Math.cos(i / 12 * 6.283) * 1.05, 1.2 + Math.sin(i / 12 * 6.283) * 0.95]), h: 1.0, t: 0.35, ruin: 0.1, crenel: true, closed: true, seed: 8 },
    { path: [[1.2, -0.7], [1.5, -0.1]], h: 2.3, t: 0.55, ruin: 0.3, seed: 9 },
  ];
  for (const [x, z] of [[-3.0, -2.7], [-2.1, -2.2], [-1.0, -2.6], [2.4, -1.7], [-2.9, 2.3], [-1.6, 2.7], [-0.3, 2.3], [-5.4, 5.0], [-3.0, 6.1], [4.4, -5.5], [2.0, -9.4], [-1.6, -9.2], [5.8, -4.0], [4.2, 5.0], [3.0, 6.8]]) put('bush_dark', x, z, r.range(0.7, 1.2));
  for (let i = 0; i < 34; i++) { const x = r.range(-7.4, 6.5), z = r.range(-17, 14); if (x > -3 && z > 6 && x < 0.5) continue; put(r.pick(['grass_a', 'grass_b', 'thorn_dead', 'fern_green']), x, z, r.range(0.5, 0.95)); }
  put('column_broken', -2.8, -13.5, 1); put('column', 0.4, -14.5, 1); put('rubble_a', -1.9, 6.4, 1); put('rubble_b', 1.7, 1.8, 1); put('column_fallen', -4.6, -12.7, 1); put('statue_headless', 5.6, -6.6, 1); put('boulders_a', 5.9, -12.4, 0.8); put('brazier', 4.6, -7.4, 1); put('bones', -3.8, 8.7, 0.9); put('grave_a', -6.2, -4.0, 1);
  return base({ biome: 'ruines', bounds: b, floor: { polys: [poly], abyss: true }, walls,
    splat: splatOf(b, 128, 256, (x, z) => { const n = Math.sin(x * 1.1 + z * 0.4) * Math.sin(z * 0.9 - x * 0.35); return [1, cl(n * 1.5 - 0.55), cl(-n * 1.4 - 0.8), cl(Math.sin(x * 0.6 - z * 0.8) * 1.2 - 0.95)]; }),
    props: P, lights: [{ kind: 'brazier', x: 4.6, y: 1.1, z: -7.4, radius: 6, intensity: 1.3, color: [1, 0.46, 0.15] }], solids: solidsOf(P, walls) });
}

export function court() {
  const b = { minX: -10, maxX: 10, minZ: -16, maxZ: 14 }, r = makeRng(3), P = [];
  const put = (id, x, z, s = 1, flip = false, o = {}) => P.push({ id, x, z, s, flip, ...o });
  const poly = [[-10.5, -5.5], [-0.8, -14.2], [10.5, -8], [10.5, 3.6], [0.4, 11.2], [-10.5, 8]];
  const walls = [
    { path: [[-10.5, -5.6], [-5.3, -10.3]], h: 3.6, t: 0.9, ruin: 0, crenel: true, seed: 11 }, { path: [[-3.5, -11.9], [-0.9, -14.2]], h: 3.6, t: 0.9, ruin: 0, crenel: true, seed: 12 },
    { path: [[-0.6, -14.2], [10.5, -8.2]], h: 3.6, t: 0.9, ruin: 0, crenel: true, seed: 13 },
    { path: [[10.5, 3.6], [5.2, 7.6]], h: 1.3, t: 0.9, ruin: 0, crenel: true, seed: 14 }, { path: [[5.0, 7.8], [0.2, 11.4]], h: 1.3, t: 0.9, ruin: 0.1, crenel: true, seed: 15 }, { path: [[0.0, 11.4], [-10.5, 8.2]], h: 1.3, t: 0.9, ruin: 0, crenel: true, seed: 16 },
    { path: [[-1.3, 10.4], [0.9, 10.4], [0.9, 12.4], [-1.3, 12.4]], h: 2.1, t: 0.7, ruin: 0, crenel: true, closed: true, seed: 17 },
  ];
  for (let i = 0; i < 30; i++) put(r.pick(['grass_a', 'grass_b', 'fern_green']), r.range(-8, 8), r.range(-8, 8), r.range(0.5, 0.9), r.chance(0.5));
  put('weapon_rack', -5.8, -7.0, 1); put('statue_veiled', 5.6, -8.0, 1); put('brazier', 0, 11.4, 0.9); put('brazier', 6.4, 3.8, 1); put('brazier', -6.4, 3.4, 1); put('barrel', 8.0, -6.2); put('crates', 7.2, -6.8, 1, true); put('tree_oak_a', -6, 13.6, 0.8); put('tree_oak_a', 5.4, 13.9, 0.9, true); put('bones', 3.2, 1.6, 0.8); put('bush_dark', -8.6, -3.8, 1.1); put('bush_dark', 1.8, -11.2, 1);
  put('banner', -7.9, -7.3, 1, false, { y: 1.1 }); put('banner', 3.6, -11.2, 1, false, { y: 1.1 });
  return base({ biome: 'cour', kind: 'boss', bounds: b, floor: { polys: [poly], abyss: true }, walls, arches: [{ x: -4.4, z: -11.1, rot: 0.837, w: 2.2, h: 3.6, t: 0.9 }],
    splat: splatOf(b, 128, 200, (x, z) => { const n = Math.sin(x * 1.3 + z * 0.5) * Math.sin(z * 1.1 - x * 0.45); return [1, cl(n * 1.7 - 1.0), cl(-n * 1.4 - 1.0), 0]; }),
    props: P, decals: [{ id: 'medallion', x: 0, z: 0, size: 7.2, rot: 0.3, alpha: 1 }],
    lights: [{ kind: 'brazier', x: 6.4, y: 1.1, z: 3.8, radius: 6.5, intensity: 1.4, color: [1, 0.46, 0.15] }, { kind: 'brazier', x: -6.4, y: 1.1, z: 3.4, radius: 6.5, intensity: 1.4, color: [1, 0.46, 0.15] }, { kind: 'brazier', x: 0, y: 2.6, z: 11.4, radius: 6, intensity: 1.4, color: [1, 0.46, 0.15] }],
    solids: solidsOf(P, walls), marks: { medallion: { x: 0, z: 0 } } });
}
export const ZONES = { foret: forest, ruines: ruins, cour: court };
