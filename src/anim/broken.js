import { BufferAttribute, BufferGeometry } from 'three';

// A haft that gives way: the same geometry cut across, what stays in the fist and what does not. Wood does not break clean: it climbs on one side, and splinters stand out of both ends. Iron breaks clean.
const made = new Map(), PALE = { tools: [0.5, 0.11, 2], weapons: [0.548, 0.246, 0.5], arms: [0.5, 0.07, 2] }, GREY = [0.86, 0.47, 0.5];      // where each sheet shows wood that has never seen the light, and iron; how far one can move from there
const SPIKES = [[0.7, 1], [2.7, 0.6], [4.6, 1.35], [5.6, 0.45]];                 // round the haft, and how long

export function broken(id, geometry, y, sheet = 'tools', iron = false) {
  const own = `${id} ${y}`; if (made.has(own)) return made.get(own);
  const names = Object.keys(geometry.attributes), A = names.map((n) => geometry.attributes[n]), I = geometry.index, count = I ? I.count : A[0].count, P = geometry.attributes.position;
  const pale = iron ? GREY : PALE[sheet] || PALE.tools, level = (x, z) => { if (iron) return y + 0.7 * x + 0.006 * Math.sin(x * 260); const a = Math.atan2(z, x); return y + 0.026 * Math.sin(a + 1) + 0.01 * Math.sin(3 * a + 0.4); };
  const read = (i) => names.map((n, k) => Array.from({ length: A[k].itemSize }, (_, c) => A[k].getComponent(i, c))), mix = (p, q, t) => p.map((v, k) => v.map((a, c) => a + (q[k][c] - a) * t));
  const at = names.indexOf('position'), nor = names.indexOf('normal'), uv = names.indexOf('uv'), out = [[], []], rim = [];
  for (let i = 0; i < count; i += 3) {
    const v = [0, 1, 2].map((k) => { const j = I ? I.getX(i + k) : i + k; return { p: read(j), s: P.getY(j) - level(P.getX(j), P.getZ(j)) }; });
    for (let side = 0; side < 2; side++) {                                       // 0: under the break, 1: above
      const sg = side ? 1 : -1, poly = [], cut = [];
      for (let k = 0; k < 3; k++) {
        const a = v[k], b = v[(k + 1) % 3]; if (a.s * sg >= 0) poly.push(a.p);
        if (a.s * b.s < 0) { const m = mix(a.p, b.p, a.s / (a.s - b.s)); poly.push(m); cut.push(m); }
      }
      for (let k = 1; k + 1 < poly.length; k++) out[side].push(poly[0], poly[k], poly[k + 1]);
      if (cut.length === 2) { if (!side) rim.push(...cut); out[side].cut = (out[side].cut || []).concat([cut]); }
    }
  }
  // the two wounds of the wood
  let cx = 0, cz = 0, r = 0; for (const p of rim) { cx += p[at][0]; cz += p[at][2]; } cx /= rim.length || 1; cz /= rim.length || 1; for (const p of rim) r += Math.hypot(p[at][0] - cx, p[at][2] - cz); r /= rim.length || 1;
  const wood = (x, h, z, n) => names.map((_, k) => (k === at ? [x, h, z] : k === nor ? n : k === uv ? [pale[0] + (x - cx) * pale[2], pale[1] + (z - cz) * pale[2] * 0.5] : Array(A[k].itemSize).fill(0)));
  for (let side = 0; side < 2; side++) {
    const up = side ? -1 : 1, n = [0, up, 0], l = 0.035 + r * 1.3;
    for (const [p, q] of out[side].cut || []) out[side].push(wood(...p[at], n), wood(...q[at], n), wood(cx, y - up * 0.012, cz, n));
    if (rim.length && !iron) for (const [a, k] of SPIKES) {
      const t = a + side * 1.3, x = (o) => cx + Math.cos(t + o) * r * 0.82, z = (o) => cz + Math.sin(t + o) * r * 0.82, h = level(Math.cos(t), Math.sin(t)) - up * 0.012, m = [Math.cos(t) * 0.8, up * 0.6, Math.sin(t) * 0.8];
      out[side].push(wood(x(-0.55), h, z(-0.55), m), wood(x(0.55), h, z(0.55), m), wood(cx + Math.cos(t) * r * 0.5, h + up * l * k, cz + Math.sin(t) * r * 0.5, m));
    }
  }
  const [haft, end] = out.map((list) => { const g = new BufferGeometry(); names.forEach((n, k) => { const s = A[k].itemSize, d = new Float32Array(list.length * s); list.forEach((v, i) => d.set(v[k], i * s)); g.setAttribute(n, new BufferAttribute(d, s)); }); return g; });
  const o = { haft, iron: end, r }; made.set(own, o); return o;
}
