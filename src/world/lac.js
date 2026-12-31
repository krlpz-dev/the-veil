// The lake of the White Lady: a way between old trees that comes out on black water. It is a place of the forest, and nobody lives there.
// The way arrives on the shore, right in front of her, and goes round the water to the north. When one is there: src/game/lake.js. The water itself: src/gfx/lake.js.
import { exact as Math } from '../core/exact.js';
import { Draft } from './draft.js';
import { backRow, frame, fringe, greatTrees, ground, groups, shade } from './foret.js';
import { disc } from './geom.js';
import { shore } from './shore.js';

const WET = /^(tree|canopy|bush|boulders|log|stump|fence|grave|slab|cairn)/;                      // what does not stand with its foot in the water, nor right at its edge

export function lac(node, meta) {
  const d = new Draft(node, meta, 21, 36), { r, b } = d, k = r.sign(), zi = b.maxZ - 5.6, zo = b.minZ + 4.6; d.scene = 'lac'; d.limit = 150; d.dead = 1; d.quiet = true;
  const W = d.lake = { x: k * 3.4, z: -4.2, rx: 6.4, rz: 6.6, a: r.range(0, 6.28), b: r.range(0, 6.28) }, wet = (x, z) => shore(W, x, z);
  // where he stands to look at her: the edge of the water, straight below its middle
  let zs = W.z + W.rz + 2; while (wet(W.x - k * 0.9, zs) > 0.02 && zs > W.z) zs -= 0.05; const S = { x: W.x - k * 0.9, z: zs + 0.62 };

  // 1. the way, the shore, the land
  const x0 = S.x + k * r.range(0.4, 1.6), west = -k * 6.9;
  d.lane([[x0, b.maxZ + 1.5, 1.7], [x0, zi, 1.8], [x0 - k * 0.7, zi - 4, 1.8], [S.x, S.z + 2.4, 2.3], [S.x - k * 2.6, S.z + 1.3, 1.9], [west + k * 0.9, S.z - 1.8, 1.7], [west, W.z + 1, 1.6], [west + k * 0.3, W.z - 4.5, 1.7], [west + k * 1.4, zo, 1.8], [west + k * 1.6, b.minZ - 1, 1.7]]);
  d.entry = { x: x0, z: zi, yaw: Math.PI }; const q = d.at(d.uAt(zo)), e = node.exits;
  // As many ways out as the place it stands for: a second one leaves beside the first.
  // The two touch each other: nobody walks between them into the wood (Karl, 31/12/2026).
  e.forEach((o, i) => d.exits.push({ x: q.x + (e.length > 1 ? (i ? 1.55 : -1.55) : 0), z: zo, r: e.length > 1 ? 1.6 : 1.9, side: e.length > 1 ? ['left', 'right'][i] : 'only', next: o.next, to: o.to }));
  const F = d.field(); F.ribbon(d.lanes[0]); F.add(disc(S.x, S.z + 0.9, 2.5), 1); if (e.length > 1) F.add(disc(q.x, zo + 0.4, 3.3), 0.8); F.rough(d.noise, 0.35, 3).rough(d.noise, 0.1, 0.9, 1);
  const edge = (x, z) => wet(x, z) - 0.12; edge.box = [W.x - W.rx - 2, W.z - W.rz - 2, W.x + W.rx + 2, W.z + W.rz + 2]; F.cut(edge, 0.12);
  d.land(F); d.reserve(x0, zi, 1.7); d.open(); d.clearings.push({ x: S.x, z: S.z + 0.9, r: 2.5 }); d.reserve(S.x, S.z + 0.7, 1.9);

  // 2. the water is what one looks at: nothing stands in it, nothing hides it
  const L = { x: W.x - k * 0.7, z: W.z - 2.0 }; d.marks.lake = { x: S.x, z: S.z, lady: L }; d.landmark = { x: L.x, z: L.z };
  for (let x = -W.rx; x <= W.rx; x += 0.8) for (let z = -W.rz; z <= W.rz; z += 0.8) if (wet(W.x + x, W.z + z) < -0.3) d.samples.push([W.x + x, W.z + z, z < -W.rz * 0.55 ? 0.4 : 1.4]);
  d.guard(S); d.guard(L, 8);
  d.refuses = (id, x, z, h) => { const w = wet(x, z); return w < (WET.test(id) && !/^(boulders_b|slab)/.test(id) ? 0.55 : -0.15) || (h > 0.7 && w < 1.3 && z > W.z + 1.5); };
  const splat = (d.splat = ground(d));
  for (let i = 0; i < 6; i++) splat.dab(S.x + (i - 2.5) * 0.9, S.z + 0.35 + r.range(-0.2, 0.3), 1.0, 1, 0.8, d.noise, 1.3);                 // bare earth where the water comes and goes

  // 3. reeds and low grass on this side, black trees on the other one
  for (let a = 0; a < 6.28; a += r.range(0.07, 0.15)) {
    let far = 4; const c = Math.cos(a), s = Math.sin(a), out = r.range(-0.12, 0.3); while (wet(W.x + c * far, W.z + s * far) < out && far < 10) far += 0.05;
    const x = W.x + c * far, z = W.z + s * far; if (Math.hypot(x - S.x, z - S.z) < 1.5 || d.noise(x, z, 2.2, 3) < -0.35) continue;
    const stone = r.chance(s < 0.2 ? 0.16 : 0.09); d.put(stone ? r.pick(['boulders_b', 'boulders_b_2', 'slab']) : s < -0.3 ? r.pick(['fern_green', 'fern_green_2', 'grass_a', 'grass_b', 'thorn_dead', 'fern_bronze']) : r.pick(['grass_a', 'grass_a_2', 'grass_b', 'grass_b_2', 'fern_bronze_2']), x, z, { s: stone ? r.range(0.45, 0.7) : s > 0.3 ? r.range(0.6, 0.95) : r.range(0.8, 1.2), gap: 0.2, any: true, hide: 60 });
  }
  greatTrees(d, 1); groups(d); backRow(d); fringe(d); frame(d); shade(d, splat);
  for (let i = 0; i < 4; i++) { const p = d.at(r.range(0.08, 0.9)); if (wet(p.x, p.z) > 1) d.decal(r.pick(['leaves_brown', 'moss']), p.x + r.range(-1.2, 1.2), p.z, r.range(1.6, 2.4), { alpha: r.range(0.5, 0.8) }); }
  return d;
}
