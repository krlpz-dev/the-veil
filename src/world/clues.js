// What waits behind each way out, told without a word.
export function clues(d) {
  const { r } = d, sheet = (x, z, size) => { if (d.depth(x, z) > 0.4) d.decal('page_ground', x, z, size, { rot: r.range(-0.7, 0.7) + (r.chance(0.5) ? Math.PI : 0) }); };
  const p = d.marks.page; if (p) for (let k = 0, a = r.range(0, 6); k < 5; k++, a += r.range(1, 1.5)) sheet(p.x + Math.cos(a) * r.range(0.9, 2.3), p.z + Math.sin(a) * r.range(0.9, 1.9), r.range(0.52, 0.74)); // the same torn sheets lie there
  for (const e of d.exits) {
    const s = e.x > 0 ? 1 : -1;
    if (e.next === 'feu') d.light('camp', e.x - (d.abyss ? 0 : s * 0.6), e.z - (d.abyss ? 1.5 : 3), { y: 0.8, radius: 7, intensity: 1.4, far: true }); // its light comes to meet us through the opening
    else if (e.next === 'page') for (const [x, z, k] of [[-0.5, 2.5, 0.68], [0.5, 1.5, 0.58], [-0.1, 0.4, 0.76]]) sheet(e.x + s * x + r.range(-0.15, 0.15), e.z + z, k); // blown here from over there
    else if (e.next === 'silence') { d.put('shoes', e.x + s * 0.9, e.z + 1.0, { gap: 0.2 }); d.put('candles', e.x - s * 1.25, e.z + 0.9, { gap: 0.2, s: 0.8 }); } // somebody went in on tiptoe
    else if (e.next === 'meute' || e.next === 'embuscade') { d.decal('scratches', e.x + 0.5, e.z + 1.3, 1.5); d.decal('drag_marks', e.x - 0.2, e.z + 0.2, 2.8, { rot: Math.PI / 2 + r.range(-0.3, 0.3) }); 
      const f = e.x < 0, g = f ? 0.72 : -0.72; // a crowd: their backs, a little farther on. An ambush: somebody who did not get through
      if (e.next === 'meute') { d.put('bones', e.x - s * 1.1, e.z + 1.2, { gap: 0.6 }); for (const [x, z, id] of [[-0.75, -2.5, 'stand_a'], [0.35, -2.9, 'stand_b'], [1.15, -2.3, 'stand_a'], [-0.2, -3.8, 'stand_a']]) { const u = e.x + x + g * 0.4, v = e.z + z; if (d.depth(u, v) > 0.35) d.set(id, u, v, { gap: 0.15, any: true, hide: 40, flip: f, exact: true }); } } else d.put('corpse_lying', e.x - s * 1.3, e.z + 1.5, { gap: 0.3 });
    }
  }
}

// The forest far below shows its crowns: black ones in front of the lens, grey ones deep in the mist, wherever there is nothing under the feet.
export function crowns(d) {
  const { r, b } = d, e = d.entry, tree = (x, z, s, y = 0) => { if (d.F.at(x, z - s * 1.6 - y) > 0.4) d.put(r.pick(['canopy_a', 'canopy_a', 'canopy_b']), x, z, { s: s * r.range(0.92, 1.1), force: true, y }); };
  for (const [x, z, s] of [[-7.4, -0.2, 1.45], [7.3, 0, 1.45], [-4.2, 1.6, 1.2], [4.3, 1.4, 1.25]]) if (Math.abs(x - e.x) > 3 || z > 1) tree(x + r.range(-0.6, 0.6), b.maxZ + z, s);
  for (const x of [-6.5, -1.5, 3.5, 8]) tree(x + r.range(-1.2, 1.2), b.maxZ + r.range(2.5, 4), r.range(1.2, 1.5), -r.range(1.6, 3.4));
  for (const x of [-7.8, 7.8]) tree(x + r.range(-0.5, 0.5), b.minZ + r.range(1.2, 2.4), 1.4);
  // in the holes of the place itself
  let n = 0; for (let k = 0; k < 40 && n < 5; k++) { const x = r.range(b.minX, b.maxX), z = r.range(b.minZ + 2, b.maxZ - 3); if (d.F.at(x, z) < 1.7 || d.props.some((p) => p.y < -1 && Math.hypot(p.x - x, p.z - z) < 4)) continue; d.put(r.pick(['canopy_a', 'canopy_b']), x, z, { s: r.range(1, 1.35), force: true, y: -r.range(2.2, 3.4) }); n++; }
}
