import { BufferAttribute, BufferGeometry } from 'three';

// The mouth that has eaten the rest of a face: gums as black as his flesh, nothing behind them, and teeth that have not stopped growing. Two pieces, held by the skull. The lower one hangs and opens (Body.gape).
// On a phone one dot of the picture is three centimetres of him: few teeth, long ones, and pale.
const TEETH = 11, TURN = 2.5, W = 0.18, D = 0.31, GUM = 0.036;                                     // teeth in each jaw; radians of the arc, from one corner to the other; metres: half its width, how far it comes forward, how thick the gum is
const FLESH = [0.022, 0.017, 0.019], THROAT = [0.03, 0.004, 0.005], TOOTH = [0.4, 0.35, 0.265], ROOT = [0.12, 0.05, 0.04];
// Where they sit, for Body.fasten. at: metres from the bone, in the space of the body at rest. hinge: how far it hangs, how far it opens (radians). own: it has its own colours.
export const MAWS = {
  maw: { on: 'Head', seg: 2, at: [0, 0.105, 0.01], kg: 1.2, own: true, balls: [[0, 0, 0.16, 0.09]] },
  maw_low: { on: 'Head', seg: 2, at: [0, 0.075, 0.01], kg: 1.2, own: true, balls: [[0, -0.02, 0.16, 0.08]], hinge: [0.16, 1.05] },
};
const odd = (k) => { const v = Math.sin(k * 127.1) * 43758.5; return v - Math.floor(v); };

// up: 1 for the teeth of the lower jaw, -1 for those of the upper one.
function jaw(up) {
  const pos = [], col = [], idx = [], N = 18, M = 6, put = (x, y, z, c) => { pos.push(x, y, z); col.push(...c); return pos.length / 3 - 1; };
  const arc = (t) => { const a = (t - 0.5) * TURN; return [Math.sin(a) * W, Math.cos(a) * D, Math.sin(a), Math.cos(a)]; }, tri = (a, b, c) => { if (up > 0) idx.push(a, b, c); else idx.push(a, c, b); };
  for (let k = 0; k <= N; k++) {
    const t = k / N, [x, z, s, c] = arc(t), r = GUM * (0.6 + 0.4 * Math.sin(t * Math.PI)) * (0.88 + 0.24 * odd(k + up));
    for (let i = 0; i <= M; i++) { const a = (i / M) * Math.PI * 2, o = Math.cos(a) * r; put(x + s * o, Math.sin(a) * r * 1.2 - up * 0.02, z + c * o, FLESH); }
    if (k) for (let i = 0; i < M; i++) { const a = (k - 1) * (M + 1) + i, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  // the palate, or what is under the tongue: what one sees when it is open
  const mid = put(0, -up * 0.05, D * 0.3, THROAT), edge = Array.from({ length: N + 1 }, (_, k) => { const [x, z] = arc(k / N); return put(x * 0.96, -up * 0.012, z * 0.96, THROAT); }); for (let k = 0; k < N; k++) tri(mid, edge[k], edge[k + 1]);
  for (let k = 0; k < TEETH; k++) {
    const [x, z, s, c] = arc((k + 0.5 + (odd(k * 3 + up) - 0.5) * 0.5) / TEETH), l = 0.035 + 0.15 * odd(k * 7 + up * 5) ** 1.6, r = 0.015 + 0.007 * odd(k * 5 + up), out = 0.02 + 0.03 * (odd(k * 11 + up) - 0.3), side = (odd(k * 13 + up) - 0.5) * 0.05;
    const base = Array.from({ length: 5 }, (_, i) => { const a = (i / 5) * Math.PI * 2; return put(x + s * 0.012 + Math.cos(a) * r, up * 0.004, z + c * 0.012 + Math.sin(a) * r, ROOT); }), tip = put(x + s * out + c * side, up * l, z + c * out - s * side, TOOTH);
    const waist = base.map((b) => put(pos[b * 3] * 0.8 + pos[tip * 3] * 0.2, up * l * 0.3, pos[b * 3 + 2] * 0.8 + pos[tip * 3 + 2] * 0.2, TOOTH)); for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; tri(base[i], waist[i], base[j]); tri(base[j], waist[i], waist[j]); tri(waist[i], tip, waist[j]); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
export const maws = () => ({ maw: jaw(-1), maw_low: jaw(1) });
