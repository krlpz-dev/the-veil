// What waits behind each way out, told without a word. The choice of the way is the only one the game asks for: it must be read at a glance, so nothing here
// depends on the room that is left. The way itself is always free, and what stands on it can be walked through or waits beyond the threshold.
const ON = { force: true };
export function clues(d) {
  const { r } = d, page = (x, z, size) => { if (d.depth(x, z) > 0.4) d.decal('page_ground', x, z, size, { rot: r.range(-0.7, 0.7) + (r.chance(0.5) ? Math.PI : 0) }); };
  const p = d.marks.page; if (p) for (let k = 0, a = r.range(0, 6); k < 5; k++, a += r.range(1, 1.5)) page(p.x + Math.cos(a) * r.range(0.9, 2.3), p.z + Math.sin(a) * r.range(0.9, 1.9), r.range(0.52, 0.74)); // the same torn sheets lie there
  for (const e of d.exits) {
    const s = e.x > 0 ? 1 : -1, [ox, oz] = e.out || [0, -1];                                    // which way it leads
    const at = (ahead, side) => [e.x + ox * ahead - oz * side, e.z + oz * ahead + ox * side];   // metres beyond the threshold, metres to its right
    SIGNS[e.next]?.(d, e, s, at, page);
  }
}
const SIGNS = {
  // Its light comes to meet us through the opening.
  feu(d, e, s) { d.light('camp', e.x - (d.abyss ? 0 : s * 0.6), e.z - (d.abyss ? 1.5 : 3), { y: 0.8, radius: 7, intensity: 1.4, far: true }); },
  // Black sheets, blown here from over there.
  page(d, e, s, at, page) { for (const [a, b, k] of [[-3.1, 0.55, 0.6], [-2.2, -0.45, 0.78], [-1.2, 0.35, 0.68], [-0.2, -0.2, 0.84]]) { const [x, z] = at(a + d.r.range(-0.12, 0.12), b + d.r.range(-0.12, 0.12)); page(x, z, k); } },
  // Somebody went in on tiptoe: a pair of shoes on the way, a candle on each side of it.
  silence(d, e, s, at) {
    for (const b of [-1.15, 1.15]) { const [x, z] = at(-0.9, b); d.put('candles', x, z, { ...ON, s: 0.95 }); }
    const [x, z] = at(-1.0, 0.12); d.put('shoes', x, z, { ...ON, s: 1, flip: s > 0 }); d.light('candles', ...at(-0.8, 0), { radius: 3, intensity: 0.75 });
  },
  // A crowd: their backs, on the other side. A gate in a slanting wall hides what is behind it: there they stand in the gate itself, and he goes out before he touches them.
  meute(d, e, s, at) {
    const gate = !!e.out, list = gate ? [[0.35, -s * 0.95 - 0.3, 'stand_a'], [0.35, -s * 0.95 + 0.4, 'stand_b'], [-0.45, -0.66, 'stand_b'], [-0.5, 0.02, 'stand_a'], [-0.45, 0.68, 'stand_a']]
      : [[1.0, -0.62, 'stand_a'], [1.15, 0.55, 'stand_b'], [1.75, -0.05, 'stand_a'], [2.0, 0.95, 'stand_a'], [2.1, -1.0, 'stand_b']];
    for (const [a, b, id] of list) { const [x, z] = at(a, b); if (d.depth(x, z) > (d.abyss ? 0.15 : -0.4)) d.set(id, x, z, { ...ON, flip: s > 0, exact: true, s: d.r.range(0.96, 1.06), soft: true }); }
    d.light('moon', ...at(gate ? -0.6 : 1.2, 0), { far: true });
  },
  // Somebody did not get through on his own feet. He held on to the ground.
  embuscade(d, e, s, at) {
    const r = d.r, w = r.range(0.42, 0.52), bend = r.range(0.75, 1.15), way = [[-2.7, 0.5], [-2.0, 0.42], [-1.3, 0.12], [-0.6, -0.16], [0.1, -0.2], [0.8, 0.05], [1.5, 0.3]].map(([a, b], i) => at(a, s * b * bend + (i ? r.range(-0.09, 0.09) : 0))), [x, z] = way[0];
    d.bleed({ x, z, r: r.range(0.52, 0.68) }); for (let i = 1; i < way.length; i++) d.bleed({ x: way[i - 1][0], z: way[i - 1][1], x1: way[i][0], z1: way[i][1], w: w * (1 - i * 0.05) });
    d.decal('scratches', ...at(-1.5, -s * 0.75), 1.5); d.light('moon', ...at(-1.6, 0), { radius: 3, intensity: 0.5, far: true });
  },
};

// The forest far below shows its crowns: black ones in front of the lens, grey ones deep in the mist, wherever there is nothing under the feet.
export function crowns(d) {
  const { r, b } = d, e = d.entry, tree = (x, z, s, y = 0) => { if (d.F.at(x, z - s * 1.6 - y) > 0.4) d.put(r.pick(['canopy_a', 'canopy_a', 'canopy_b']), x, z, { s: s * r.range(0.92, 1.1), force: true, y }); };
  for (const [x, z, s] of [[-7.4, -0.2, 1.45], [7.3, 0, 1.45], [-4.2, 1.6, 1.2], [4.3, 1.4, 1.25]]) if (Math.abs(x - e.x) > 3 || z > 1) tree(x + r.range(-0.6, 0.6), b.maxZ + z, s);
  for (const x of [-6.5, -1.5, 3.5, 8]) tree(x + r.range(-1.2, 1.2), b.maxZ + r.range(2.5, 4), r.range(1.2, 1.5), -r.range(1.6, 3.4));
  for (const x of [-7.8, 7.8]) tree(x + r.range(-0.5, 0.5), b.minZ + r.range(1.2, 2.4), 1.4);
  // in the holes of the place itself
  let n = 0; for (let k = 0; k < 40 && n < 5; k++) { const x = r.range(b.minX, b.maxX), z = r.range(b.minZ + 2, b.maxZ - 3); if (d.F.at(x, z) < 1.7 || d.props.some((p) => p.y < -1 && Math.hypot(p.x - x, p.z - z) < 4)) continue; d.put(r.pick(['canopy_a', 'canopy_b']), x, z, { s: r.range(1, 1.35), force: true, y: -r.range(2.2, 3.4) }); n++; }
}
