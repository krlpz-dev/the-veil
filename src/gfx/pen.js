import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { makeRng } from '../core/rng.js';
import { PEN } from '../anim/pen.js';

// A cage for one man, of the kind that is carried on a cart and set down where one stops: four posts, bars all round and over him, boards and straw under him, a door towards us. One can sit in it and not stand. Its bolt is drawn back.
// Its wood is that of the painted door, its iron that of the painted grille (props of env.json): the same sheet as everything that stands beside it.
//   x, z   the middle of its threshold; the rest of it is behind that. material: takes that sheet, and the colours of the points. props: where things are in it
const POST = 0.052, RAIL = 0.044, BAR = 0.0135, APART = 0.13, BAND = 0.021, LATCH = 0.62;    // metres: half a post, half a rail, a bar and how far apart they are, half a band, how high the bolt is
const INK = 0.011;                                                                          // and the black line round everything that is painted here: the same piece, a little larger, turned inside out
const BOARDS = 6, STALKS = 80, PPM = 90, IRON = 1.25, RUST = [1.5, 0.95, 0.75], STRAW = [1.75, 1.3, 0.68];
// In pixels of those two pictures. PLANKS: from x to x, between two irons (from y to y). RODS: the two bars at the edge of the grille, all along. BANDS: how high each of its flat irons is, and how thick. PALE: the stone of the door, for what is lighter than anything of wood
const PLANKS = { x: [[45, 58], [59, 74], [74.5, 89], [90, 103.5]], y: [95, 145] }, RODS = { x: [12, 165], half: 2, y: [44, 214] }, BANDS = { y: [32.5, 66, 100, 133, 166, 200], half: 3.6, x: [18, 158] }, PALE = [8, 90];
const SIX = [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1], 1, 1, 1.45], [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1], 2, 1, 0.92], [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1], 0, 1, 0.6], [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1], 0, -1, 0.6], [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1], 2, -1, 0.5]];       // four corners, across which axis, on which side of it, how light
 const UNDER = [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], 1, -1];

class Parts {
  constructor(r, { door, portcullis }) { this.r = r; this.door = door; this.grille = portcullis; this.pos = []; this.nor = []; this.col = []; this.uv = []; }
  at(pic, x, y) { this.uv.push(pic.u0 + ((pic.u1 - pic.u0) * x) / pic.w, pic.v0 + ((pic.v1 - pic.v0) * y) / pic.h); }
  low(y) { return 0.6 + 0.4 * Math.min(1, Math.max(0, y) / 0.55); }                            // what stands on the ground is darker near it, as in the paintings
  // A piece of a beam along the axis i: its middle, its half sizes; s, t: pixels of the painting at its two ends
  piece(m, h, i, pic, across, s, t, tone) {
    for (const [p, q, u, v, axis, side, k] of SIX) for (const c of [p, q, u, p, u, v]) {
      const w = [0, 1, 2].map((j) => m[j] + c[j] * h[j]), n = [0, 0, 0]; n[axis] = side; this.pos.push(...w); this.nor.push(...n); const o = [0, 1, 2].find((j) => j !== i && j !== axis) ?? (i + 1) % 3, end = axis === i, l = end ? s + (t - s) * 0.1 * (1 + c[o]) : s + ((t - s) * (c[i] + 1)) / 2, a = across[0] + ((across[1] - across[0]) * ((end ? c[(i + 1) % 3] : c[o]) + 1)) / 2;
      if (pic === this.door) this.at(pic, a, l); else this.at(pic, l, a); const f = k * tone * this.low(w[1]) * (end ? 1.2 : 1); this.col.push(f, f, f);
    }
  }
  ink(m, h) { for (const [p, q, u, v, axis, side] of [...SIX, UNDER]) for (const c of [p, u, q, p, v, u]) { const n = [0, 0, 0]; n[axis] = -side; this.pos.push(...m.map((w, j) => w + c[j] * (h[j] + INK))); this.nor.push(...n); this.at(this.door, ...PALE); this.col.push(0, 0, 0); } }
  // The painting goes to and fro along it, so that nothing of it is cut.
  beam(a, b, h, tone = 1, iron = false) {
    const i = [0, 1, 2].reduce((m, j) => (Math.abs(b[j] - a[j]) > Math.abs(b[m] - a[m]) ? j : m), 0), long = b[i] - a[i], [y0, y1] = iron ? BANDS.x : PLANKS.y, span = (y1 - y0) / PPM / (iron ? 0.5 : 1), y = this.r.pick(BANDS.y), across = iron ? [y - BANDS.half, y + BANDS.half] : this.r.pick(PLANKS.x), half = typeof h === 'number' ? [h, h, h] : [...h], f = tone * (0.86 + 0.28 * this.r.next()); this.ink(a.map((v, j) => (v + b[j]) / 2), half.map((v, j) => (j === i ? Math.abs(long) / 2 : v)));
    for (let from = 0, k = this.r.int(0, 1), first = this.r.next(); from < Math.abs(long) - 1e-4; k++, first = 0) { const to = Math.min(Math.abs(long), from + span * (1 - first)), e = (to - from) / span, p = first, q = first + e, [s, t] = (k % 2 ? [1 - p, 1 - q] : [p, q]).map((v) => y0 + (y1 - y0) * v), m = a.map((v, j) => (j === i ? v + Math.sign(long) * ((from + to) / 2) : (v + b[j]) / 2)); half[i] = (to - from) / 2; this.piece(m, half, i, iron ? this.grille : this.door, across, long > 0 ? s : t, long > 0 ? t : s, f); from = to; }
  }
  bar(a, b, h = BAR, n = 5) {
    const d = [0, 1, 2].map((j) => b[j] - a[j]), l = Math.hypot(...d), [x, y, z] = d.map((v) => v / l), u = Math.abs(y) > 0.8 ? [1, 0, 0] : [0, 1, 0], p = [u[1] * z - u[2] * y, u[2] * x - u[0] * z, u[0] * y - u[1] * x], m = Math.hypot(...p), P = p.map((v) => v / m), Q = [y * P[2] - z * P[1], z * P[0] - x * P[2], x * P[1] - y * P[0]], rings = Math.max(1, Math.round(l / 0.3)), bend = [this.r.range(-1, 1) * 0.007, this.r.range(-1, 1) * 0.007];
    const at = (k, s) => { const w = (k / n) * 6.2832, o = Math.sin((s / rings) * Math.PI), C = Math.cos(w), S = Math.sin(w); return [[0, 1, 2].map((j) => a[j] + (d[j] * s) / rings + P[j] * (C * h + bend[0] * o) + Q[j] * (S * h + bend[1] * o)), [0, 1, 2].map((j) => P[j] * C + Q[j] * S)]; }, from = RODS.y[0] + this.r.next() * Math.max(0, RODS.y[1] - RODS.y[0] - l * PPM), on = this.r.pick(RODS.x), rusty = this.r.next() ** 2, tone = [0, 1, 2].map((j) => IRON * (1 + (RUST[j] - 1) * rusty) * (0.85 + 0.3 * this.r.next() * (j ? 0 : 1)));
    for (let s = 0; s < rings; s++) for (let k = 0; k < n; k++) for (const [i, o] of [[k, s], [k + 1, s + 1], [k + 1, s], [k, s], [k, s + 1], [k + 1, s + 1]]) { const [q, e] = at(i, o); this.pos.push(...q.map((v, j) => v + e[j] * INK * 0.8)); this.nor.push(...e.map((v) => -v)); this.at(this.door, ...PALE); this.col.push(0, 0, 0); }
    for (let s = 0; s < rings; s++) for (let k = 0; k < n; k++) for (const [i, o] of [[k, s], [k + 1, s], [k + 1, s + 1], [k, s], [k + 1, s + 1], [k, s + 1]]) { const [q, e] = at(i, o); this.pos.push(...q); this.nor.push(...e); this.at(this.grille, on + RODS.half * Math.cos((i / n) * 6.2832), Math.min(RODS.y[1], from + (l * o * PPM) / rings)); const f = this.low(q[1]); this.col.push(tone[0] * f, tone[1] * f, tone[2] * f); }
  }
  stalk(x, y, z, a, l, w, t) { const c = Math.cos(a), s = Math.sin(a); for (const [e, f] of [[-l, -w], [l, -w], [l, w], [-l, -w], [l, w], [-l, w]]) { this.pos.push(x + e * c - f * s, y, z - e * s - f * c); this.nor.push(0, 1, 0); this.at(this.door, ...PALE); this.col.push(...STRAW.map((q) => q * t)); } }
  mesh(scene, material) { const g = new BufferGeometry(); for (const [name, l, k] of [['position', this.pos, 3], ['normal', this.nor, 3], ['color', this.col, 3], ['uv', this.uv, 2]]) g.setAttribute(name, new BufferAttribute(new Float32Array(l), k)); const m = new Mesh(g, material); m.frustumCulled = false; m.matrixAutoUpdate = false; m.name = 'pen'; scene.add(m); return m; }
}

export class Pen {
  constructor(scene, material, props, { x, z }, seed = 1) {
    const r = makeRng(seed), p = new Parts(r, props), { wide: W, deep: D, high: H, gap: G, leaf: L, floor: FLOOR } = PEN, n = z - D, top = H - RAIL; this.scene = scene; this.x = x; this.z = z;
    for (const [a, b] of [[-1, 0], [1, 0], [-1, -D], [1, -D]]) { const h = H + r.range(0.02, 0.09), t = POST * r.range(0.94, 1.12); p.beam([x + a * W, -0.02, z + b], [x + a * W, h, z + b], [t, t, t]); }
    for (const y of [FLOOR - 0.04, top]) { for (const s of [-1, 1]) p.beam([x + s * W, y, n], [x + s * W, y, z], RAIL); for (const q of [z, n]) p.beam([x - W, y, q], [x + W, y, q], RAIL); }
    for (let i = 0; i < BOARDS; i++) { const d = D / BOARDS, v = n + (i + 0.5) * d; p.beam([x - W + 0.03, FLOOR - 0.03, v], [x + W - 0.03, FLOOR - 0.03, v], [0, 0.03, d / 2 - 0.004], 0.3 + 0.16 * (i / BOARDS)); }
    // the bars, and the band that holds them half way up
    const rods = (a, b, low = FLOOR, high = top) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), k = Math.max(1, Math.round(l / APART)); for (let i = 1; i < k; i++) { const u = a[0] + ((b[0] - a[0]) * i) / k, v = a[1] + ((b[1] - a[1]) * i) / k; p.bar([u, low, v], [u, high, v]); } p.beam([a[0], (low + high) / 2, a[1]], [b[0], (low + high) / 2, b[1]], [BAND * 0.6, BAND, BAND * 0.6], IRON, true); };
    rods([x - W, n], [x + W, n]); for (const s of [-1, 1]) { rods([x + s * W, n], [x + s * W, z]); rods([x + Math.min(s * W, s * G), z], [x + Math.max(s * W, s * G), z]); p.beam([x + s * (G + 0.022), FLOOR, z], [x + s * (G + 0.022), top, z], 0.021, IRON, true); }
    const over = Math.round((2 * W) / APART); for (let i = 1; i < over; i++) p.bar([x - W + (2 * W * i) / over, H - 0.01, n], [x - W + (2 * W * i) / over, H - 0.01, z]); p.beam([x - W, H, (z + n) / 2], [x + W, H, (z + n) / 2], [BAND, BAND * 0.6, BAND], IRON, true);
    p.beam([x - G - 0.1, LATCH, z + 0.03], [x - G, LATCH, z + 0.03], [0.05, 0.035, 0.014], IRON, true);                 // where the bolt would go
    for (let i = 0; i < STALKS; i++) { const v = n + 0.1 + r.next() * (D + 0.12); p.stalk(x + r.range(-1, 1) * (W - 0.14), (v > z - 0.05 ? 0.012 : FLOOR + 0.004) + 0.012 * r.next(), v, r.next() * 6.2832, r.range(0.04, 0.12), 0.0075, 0.45 + 0.6 * r.next()); }
    this.still = p.mesh(scene, material);
    // its door, as if its hinges were at (0, 0, 0) and it were shut
    const q = new Parts(r, props), lo = FLOOR + 0.02, hi = top - RAIL - 0.02; for (const u of [0, L]) q.beam([-u, lo, 0], [-u, hi, 0], 0.018, IRON, true); for (const y of [lo, (lo + hi) / 2, hi]) q.beam([-L, y, 0], [0, y, 0], 0.018, IRON, true);
    const k = Math.round(L / APART); for (let i = 1; i < k; i++) q.bar([(-L * i) / k, lo, 0], [(-L * i) / k, hi, 0]); q.beam([-L, LATCH, 0.014], [-L + 0.15, LATCH, 0.014], [0.07, 0.055, 0.012], IRON, true); q.beam([-L + 0.03, LATCH, 0.036], [-L + 0.19, LATCH, 0.036], [0.07, 0.014, 0.012], IRON * 1.5, true); for (const y of [lo + 0.12, hi - 0.12]) q.beam([-0.13, y, 0.012], [0.02, y, 0.012], [0.07, 0.022, 0.012], IRON, true);
    this.leaf = q.mesh(scene, material); this.turn = 0;
  }
  // How far the door is open, radians, towards us.
  get turn() { return this.a; }
  set turn(a) { this.a = a; const c = Math.cos(a), s = Math.sin(a), m = this.leaf.matrix; m.set(c, 0, s, this.x + PEN.gap - 0.01, 0, 1, 0, 0, -s, 0, c, this.z + 0.03, 0, 0, 0, 1); this.leaf.matrixWorldNeedsUpdate = true; }
  remove() { for (const m of [this.still, this.leaf]) { this.scene.remove(m); m.geometry.dispose(); } }
}
