import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three';

// What is in his left hand while he uses it: a flask, leaves, a roll of linen, a pot, a black bone. Turned on a wheel, folded or bent, a hand high: on a phone it is ten dots of the right colour in the right place.
// Local frame of the palm: y goes out of the fist on the side of the thumb, the thing is held by its middle.
const GOLD = [0.75, 0.47, 0.13], CLAY = [0.3, 0.17, 0.1], DARK = [0.13, 0.08, 0.055], PALE = [0.62, 0.55, 0.42], LINEN = [0.78, 0.71, 0.57], FAT = [0.5, 0.43, 0.24], GREEN = [0.2, 0.27, 0.13], DRY = [0.38, 0.36, 0.18], COAL = [0, 0, 0], WAX = [0.72, 0.64, 0.49], WORN = [0.4, 0.38, 0.345], IRON = [0.052, 0.055, 0.061], RIM = [0.135, 0.139, 0.147], RUST = [0.085, 0.055, 0.038], NIGHT = [0.0055, 0.0058, 0.0075], FELT = [0.034, 0.025, 0.019];

const HIDE = [0.24, 0.16, 0.1], BRASS = [0.5, 0.39, 0.17];
const LOG = [0.105, 0.078, 0.055], HEMP = [0.36, 0.27, 0.16], SPLIT = [0.42, 0.32, 0.2], STICK = [0.17, 0.135, 0.1], FLINT = [0.06, 0.064, 0.072];
const shape = (pos, col) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g; };
// rings: [radius, height, colour of the band that ends there]. n: sides. grain: how much darker some of them are.
function wheel(rings, n = 9, pos = [], col = [], grain = 0) {
  const at = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 1; i < rings.length; i++) {
    const [r0, y0] = rings[i - 1], [r1, y1, c] = rings[i];
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, p = at(r0, y0, a), q = at(r0, y0, b), u = at(r1, y1, a), v = at(r1, y1, b); pos.push(...p, ...u, ...q, ...q, ...u, ...v); const d = 1 - grain * (((k * 7) % 5) / 4); for (let j = 0; j < 6; j++) col.push(...(grain ? c.map((x) => x * d) : c)); }
  }
  return [pos, col];
}
// A handful of stems, leaning out of the fist: narrow leaves, each one bent once.
function leaves(n, long, pos = [], col = []) {
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, out = 0.18 + 0.5 * ((i * 0.618) % 1), l = long * (0.7 + 0.45 * ((i * 0.37) % 1)), dx = Math.cos(a), dz = Math.sin(a), w = 0.012 + 0.006 * (i % 3), c = i % 3 ? GREEN : DRY, y0 = -0.05;
    const mid = [dx * out * l * 0.35, y0 + l * 0.6, dz * out * l * 0.35], tip = [dx * out * l, y0 + l * (1 - out * 0.45), dz * out * l], base = [dx * 0.008, y0, dz * 0.008], sx = -dz * w, sz = dx * w;
    pos.push(...base, mid[0] + sx, mid[1], mid[2] + sz, mid[0] - sx, mid[1], mid[2] - sz, mid[0] - sx, mid[1], mid[2] - sz, mid[0] + sx, mid[1], mid[2] + sz, ...tip); for (let j = 0; j < 6; j++) col.push(...c.map((v) => v * (j > 2 ? 1.25 : 0.9)));
  }
  return [pos, col];
}
// A bone: round, and as thick as r(t) says, along at(t), t from 0 to 1. Worn where it is thick, black in between. by: something else than a bone, of this colour.
function bone(at, r, n = 10, sides = 6, pos = [], col = [], by = null) {
  const ring = (t) => {
    const p = at(t), a = at(Math.max(0, t - 0.02)), b = at(Math.min(1, t + 0.02)), d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d) || 1, [x, y, z] = d.map((v) => v / l), k = Math.hypot(y, z) || 1, u = [0, z / k, -y / k], v = [y * u[2] - z * u[1], z * u[0] - x * u[2], x * u[1] - y * u[0]];
    return Array.from({ length: sides + 1 }, (_, i) => { const c = Math.cos((i / sides) * 6.2832) * r(t), s = Math.sin((i / sides) * 6.2832) * r(t); return [0, 1, 2].map((j) => p[j] + u[j] * c + v[j] * s); });
  };
  let q = ring(0), thick = 0; for (let i = 0; i <= n; i++) thick = Math.max(thick, r(i / n));
  for (let i = 1; i <= n; i++) { const w = ring(i / n), k = (r((i - 0.5) / n) / thick) ** 6, c = by || COAL.map((v, j) => v + (WORN[j] - v) * k); for (let j = 0; j < sides; j++) { pos.push(...q[j], ...q[j + 1], ...w[j], ...w[j], ...q[j + 1], ...w[j + 1]); for (let m = 0; m < 6; m++) col.push(...c); } q = w; }
  return [pos, col];
}
const FACES = 2.34;                                                               // rad, round the grip: from the back of the fist to where the arrow goes
// A bow: metres from the wood to the string, half of the string, the arrow. at: a point of it, in the palm.
export const STRUNG = { back: 0.15, half: 0.71, long: 0.74, at: (y, z) => [z * Math.sin(FACES), y, z * Math.cos(FACES)] };
// Something that has feathers, along z: rings [how thick, how high, how far]. Dark above, pale below. beak: from this ring on it is horn.
const SLATE = [0.036, 0.036, 0.040], BREAST = [0.46, 0.40, 0.32], HORN = [0.10, 0.085, 0.06];
function feathers(rings, beak = 99, sides = 8, pos = [], col = []) {
  const at = ([r, y, z], k) => { const a = (k / sides) * 6.2832; return [Math.sin(a) * r * 0.92, y - Math.cos(a) * r, z]; };
  for (let i = 1; i < rings.length; i++) for (let k = 0; k < sides; k++) { const p = at(rings[i - 1], k), q = at(rings[i - 1], k + 1), u = at(rings[i], k), v = at(rings[i], k + 1), low = Math.cos(((k + 0.5) / sides) * 6.2832); pos.push(...p, ...q, ...u, ...u, ...q, ...v); for (let m = 0; m < 6; m++) col.push(...(i >= beak ? HORN : low > 0.3 && i > 2 ? BREAST : SLATE).map((c) => c * (0.85 + 0.3 * ((i * 7 + k * 5) % 3) / 2))); }
  return [pos, col];
}
// One wing, open: from its shoulder outwards, three long feathers wide.
function wing(k) {
  const pos = [], col = [], edge = [[0, 0, 0.040], [0.070, 0.010, 0.052], [0.150, 0.006, 0.030], [0.215, -0.004, -0.024]], back = [[0, 0, -0.062], [0.066, 0.004, -0.072], [0.132, 0.000, -0.070], [0.190, -0.006, -0.066]], put = (a, b, c, d) => { for (const [p, q, r] of [[a, b, c], [c, b, d], [a, c, b], [c, d, b]]) pos.push(p[0] * k, p[1], p[2], q[0] * k, q[1], q[2], r[0] * k, r[1], r[2]); };
  for (let i = 1; i < 4; i++) { put(edge[i - 1], edge[i], back[i - 1], back[i]); for (let m = 0; m < 12; m++) col.push(...SLATE.map((c) => c * (m > 5 ? 2.2 : 0.8 + 0.25 * i))); } return [pos, col];
}
// Roots, each of them through its points, as thick as that at one end and at the other: round, with knots, and furrows that run along them. In metres, from the middle of whoever sits in them; x to his left, z in front of him.
// part: what is left of one that has been cut, and it is pale there. The points of the others are where they are lost behind the tree or in the ground.
const BARK = [0.060, 0.057, 0.053], SAP = [0.34, 0.28, 0.20], SIDES = 8;
// A rope round a waist: half of it across, half of it from front to back, and where its middle is. It goes round twice, is tied in front, and what is left of it hangs in a coil at his side.
function girdle(a, b, z) {
  const g = bone((t) => { const w = t * 12.5664 + 0.3; return [Math.sin(w) * a, 0.065 + (t * 2 - 1) * 0.0125 - 0.012 * Math.cos(w), z + Math.cos(w) * b]; }, () => 0.0118, 60, 5, [], [], HEMP);
  bone((t) => [0.028 + 0.05 * t, 0.058 + 0.018 * Math.sin(t * 3.1416), z + b + 0.010], () => 0.021, 4, 6, ...g, HEMP); for (const [x, l, out] of [[0.040, 0.20, 0.012], [0.072, 0.14, 0.03]]) bone((t) => [x + out * t, 0.055 - l * t, z + b + 0.012 + 0.016 * Math.sin(t * 3.1416)], () => 0.0095, 6, 5, ...g, HEMP);
  bone((t) => { const w = t * 18.85; return [a + 0.012 + 0.014 * (t * 2 - 1), -0.045 + 0.105 * Math.cos(w), z - 0.02 + 0.062 * Math.sin(w) * (1 - 0.18 * Math.cos(w))]; }, () => 0.0112, 54, 5, ...g, HEMP); return shape(...g);
}
function roots(list) {
  const pos = [], nor = [], col = [];
  list.forEach(([points, [thick, thin], part = [0, 1]], id) => {
    const n = points.length - 1, [from, to] = part, rings = Math.max(6, Math.round(n * 5 * (to - from))), wild = (v, k) => Math.sin(v * n * 2.3 + id * 2.1 + k * 1.9) * 0.6 + Math.sin(v * n * 5.1 + id * 0.7 + k * 2.7) * 0.4;
    const at = (v) => { const u = Math.max(0, Math.min(n - 1e-6, v * n)), i = Math.floor(u), f = u - i, [a, b, c, d] = [-1, 0, 1, 2].map((k) => points[Math.max(0, Math.min(n, i + k))]); return [0, 1, 2].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f) + wild(v, j) * thick * 0.28); };
    const ring = (v) => {
      const p = at(v), q = at(v - 0.01), w = at(v + 0.01), d = [0, 1, 2].map((j) => w[j] - q[j]), l = Math.hypot(...d) || 1, [x, y, z] = d.map((c) => c / l), k = Math.hypot(y, z) || 1, e = [0, z / k, -y / k], g = [y * e[2] - z * e[1], z * e[0] - x * e[2], x * e[1] - y * e[0]], r = (thick + (thin - thick) * v) * (1 + 0.24 * wild(v * 1.7, 5) + 0.42 * Math.max(0, Math.sin(v * n * 3.7 + id * 2.9)) ** 9);
      return Array.from({ length: SIDES + 1 }, (_, i) => { const s = i % SIDES, h = (s / SIDES) * 6.2832 + v * 2.2, R = r * (1 + 0.24 * Math.sin(s * 2.7 + id + v * n * 1.3)), c = [0, 1, 2].map((j) => e[j] * Math.cos(h) + g[j] * Math.sin(h)), dark = 0.12 + 1.9 * Math.abs(Math.sin(s * 1.9 + id * 1.3 + v * n * 0.8)) ** 3; return { p: p.map((o, j) => o + c[j] * R), n: c, c: BARK.map((o) => o * dark) }; });
    };
    const put = (...l) => { for (const o of l) { pos.push(...o.p); nor.push(...o.n); col.push(...o.c); } }; let q = null;
    for (let i = 0; i <= rings; i++) { const w = ring(from + ((to - from) * i) / rings); if (q) for (let j = 0; j < SIDES; j++) put(q[j], q[j + 1], w[j], w[j], q[j + 1], w[j + 1]); q = w; }
    if (to < 1) { const m = at(to), a = at(to - 0.02), d = m.map((c, j) => c - a[j]), l = Math.hypot(...d) || 1, f = d.map((c) => c / l); for (let j = 0; j < SIDES; j++) put({ p: q[j].p, n: f, c: SAP }, { p: q[j + 1].p, n: f, c: SAP }, { p: m, n: f, c: SAP.map((c) => c * 1.3) }); }
  });
  const g = new BufferGeometry(); for (const [name, l, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', new Float32Array((pos.length / 3) * 2), 2]]) g.setAttribute(name, new Float32BufferAttribute(l, k)); return g;
}
// Over his chest, over his belly, round one arm and before his shins: those can be cut. On both sides of him, those that nobody could cut. And the thin ones, that are everywhere.
const OVER = [[[[0.33, 1.42, -0.44], [0.37, 1.20, -0.35], [0.33, 1.02, -0.20], [0.20, 0.88, 0.02], [0.04, 0.74, 0.15], [-0.14, 0.60, 0.195], [-0.31, 0.44, 0.18], [-0.43, 0.20, 0.25], [-0.52, -0.04, 0.38]], [0.044, 0.026]], [[[-0.40, 1.16, -0.44], [-0.45, 0.98, -0.34], [-0.38, 0.82, -0.18], [-0.25, 0.72, 0.02], [-0.07, 0.61, 0.18], [0.14, 0.53, 0.245], [0.35, 0.47, 0.26], [0.48, 0.24, 0.37], [0.47, -0.04, 0.60]], [0.038, 0.022]],
  [[[0.62, 0.98, -0.44], [0.58, 0.84, -0.33], [0.53, 0.76, -0.14], [0.46, 0.68, 0.05], [0.34, 0.60, 0.19], [0.14, 0.55, 0.33], [0.03, 0.40, 0.46], [0.02, 0.16, 0.56], [0.08, -0.04, 0.74]], [0.042, 0.020]], [[[-0.62, -0.02, 0.36], [-0.44, 0.15, 0.54], [-0.18, 0.24, 0.62], [0.06, 0.20, 0.64], [0.28, 0.25, 0.62], [0.52, 0.10, 0.60], [0.66, -0.03, 0.64]], [0.027, 0.018]]];
const ASIDE = [[[[-0.52, 0.80, -0.45], [-0.62, 0.66, -0.33], [-0.68, 0.52, -0.08], [-0.63, 0.36, 0.20], [-0.60, 0.18, 0.46], [-0.70, 0.02, 0.72], [-0.88, -0.06, 0.90]], [0.074, 0.034]], [[[0.70, 0.70, -0.45], [0.78, 0.58, -0.32], [0.80, 0.45, -0.05], [0.70, 0.30, 0.24], [0.68, 0.14, 0.50], [0.80, 0.01, 0.74], [1.00, -0.06, 0.88]], [0.070, 0.032]]];
const THIN = [[[[-0.62, 0.22, 0.40], [-0.52, 0.12, 0.60], [-0.42, 0.02, 0.76], [-0.36, -0.03, 0.92]], [0.026, 0.008]], [[[0.68, 0.18, 0.44], [0.58, 0.10, 0.64], [0.52, 0.02, 0.82], [0.42, -0.03, 0.98]], [0.026, 0.008]], [[[-0.68, 0.12, 0.62], [-0.84, 0.06, 0.70], [-1.02, 0.01, 0.66], [-1.20, -0.03, 0.74]], [0.020, 0.006]], [[[0.76, 0.10, 0.62], [0.94, 0.05, 0.62], [1.10, 0.01, 0.52], [1.28, -0.03, 0.56]], [0.020, 0.006]], [[[-0.46, 0.03, 0.72], [-0.30, 0.025, 0.86], [-0.10, 0.015, 0.90], [0.10, -0.02, 1.02]], [0.013, 0.005]], [[[0.50, 0.03, 0.84], [0.34, 0.025, 0.92], [0.20, 0.01, 1.04], [0.04, -0.02, 1.08]], [0.012, 0.005]]];
const knob = (t, a, w) => Math.exp(-(((t - a) / w) ** 2)), curve = (r, from, to) => (t) => { const a = from + (to - from) * t; return [Math.cos(a) * r, Math.sin(a) * r, 0]; };
const EBONY = [0.030, 0.023, 0.021], GILT = [0.46, 0.36, 0.17], SILK = [0.26, 0.24, 0.22], GEM = [0.82, 0.80, 0.74];
// A box: its middle, half its size, its colour. up: how far it is turned round its back edge (y, z), radians.
function box([x, y, z], [w, h, l], c, pos, col, up = 0, [hy, hz] = [0, 0]) {
  const s = Math.sin(up), k = Math.cos(up), p = (a, b, d) => { const Y = y + b * h - hy, Z = z + d * l - hz; return [x + a * w, hy + Y * k - Z * s, hz + Y * s + Z * k]; };
  for (const [u, v, n, f, light] of [[[1, 0, 0], [0, 1, 0], [0, 0, 1], 1, 1], [[0, 0, 1], [0, 1, 0], [1, 0, 0], -1, 0.8], [[1, 0, 0], [0, 0, 1], [0, 1, 0], -1, 1.25]]) for (const q of [1, -1]) {
    const at = (a, b) => p(...[0, 1, 2].map((i) => u[i] * a + v[i] * b + n[i] * q)), [A, B, C, D] = [at(-1, -1), at(1, -1), at(-1, 1), at(1, 1)]; pos.push(...(q * f > 0 ? [...A, ...B, ...C, ...C, ...B, ...D] : [...A, ...C, ...B, ...B, ...C, ...D])); for (let m = 0; m < 6; m++) col.push(...c.map((o) => o * light));
  }
}
function casket(open) {
  const g = [[], []], back = [0.022, -0.040], up = open ? -1.75 : 0, put = (at, size, c, lid) => box(at, size, c, ...g, lid ? up : 0, back);
  put([0, 0, 0], [0.066, 0.022, 0.040], EBONY); put([0, -0.020, 0], [0.069, 0.004, 0.043], GILT); put([0, 0.018, 0.0415], [0.066, 0.0035, 0.0015], GILT);
  for (const x of [-0.060, 0.060]) { put([x, 0, 0], [0.007, 0.023, 0.0425], GILT); for (const z of [-0.034, 0.034]) put([x, -0.034, z], [0.008, 0.011, 0.007], GILT); }
  put([0, 0.031, 0], [0.066, 0.009, 0.040], EBONY, true); put([0, 0.044, 0], [0.052, 0.005, 0.029], EBONY, true); for (const x of [-0.060, 0.060]) put([x, 0.032, 0], [0.007, 0.010, 0.0425], GILT, true); put([0, 0.050, 0], [0.010, 0.003, 0.010], GILT, true); put([0, 0.024, 0.043], [0.010, 0.013, 0.003], GILT, true);
  if (open) { put([0, 0.0225, 0], [0.057, 0.0015, 0.033], SILK); put([0, 0.028, 0.004], [0.012, 0.006, 0.009], GEM); } return shape(...g);
}
// An iron hat. up: where its brim is; nod: degrees it goes down on his forehead
function kettle([x0, y0, z0] = [0, 0, 0], nod = 0) {
  const n = 24, rows = [[0.204, 0], [0.198, 0.011], [0.150, 0.030], [0.113, 0.043], [0.111, 0.060], [0.106, 0.099], [0.088, 0.136], [0.052, 0.160], [0.001, 0.168]], pos = [], col = [], s = Math.sin((nod * Math.PI) / 180), c = Math.cos((nod * Math.PI) / 180);
  const at = (i, j) => { const a = (i / n) * 6.2832, [r, h] = rows[j], w = j > 3 ? 0.0016 * Math.sin(i * 4.7 + j * 2.9) : 0.004 * Math.sin(i * 1.9), y = h + w + (j > 4 && i % 12 === 0 ? 0.010 : 0), z = Math.cos(a) * r * 1.06; return [x0 + Math.sin(a) * r * 0.92, y0 + y * c - z * s, z0 + z * c + y * s]; };
  for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
    const p = at(i, j - 1), q = at(i + 1, j - 1), u = at(i, j), v = at(i + 1, j), k = 0.84 + 0.34 * Math.abs(Math.sin(i * 12.9 + j * 78.2)), comb = j > 4 && (i % 12 === 0 || i % 12 === 11), t = (j === 1 || j === 4 || comb ? RIM : j < 4 && i % 7 === 2 ? RUST : IRON).map((x) => x * k); pos.push(...p, ...q, ...u, ...u, ...q, ...v); for (let m = 0; m < 6; m++) col.push(...t);
    if (y0 && j < 4) { pos.push(...q, ...p, ...u, ...q, ...u, ...v); for (let m = 0; m < 6; m++) col.push(...IRON.map((x) => x * 0.5)); }          // from below one sees under its brim
  }
  return shape(pos, col);
}
// A leaf of paper on the ground, written on, and a fire has been at one of its corners.
function paper(burnt) {
  const pos = [], col = [], W = 6, H = 9, at = (i, j) => { const u = i / W - 0.5, v = j / H - 0.5; return [u * 0.2, 0.004 + 0.03 * Math.max(0, u * burnt + v - 0.35) + 0.012 * Math.max(0, -u * burnt - v - 0.3) + 0.0016 * Math.sin(i * 2.1 + j * 1.3), v * 0.28]; };
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const u = (i + 0.5) / W - 0.5, v = (j + 0.5) / H - 0.5, e = u * burnt * 1.1 + v + 0.09 * Math.sin(i * 3.7 + j * 2.3); if (e > 0.56) continue; const [p, q, r, t] = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)], ends = W - 1 - ((j * 5) % 3), c = (e > 0.46 ? CHAR : e > 0.3 ? BROWN : j > 0 && j < H - 1 && i > 0 && i < ends && j % 2 ? WRITTEN : PAPER).map((v) => v * (0.86 + 0.14 * Math.sin(i * 5.3 + j * 7.1)));
    pos.push(...p, ...q, ...r, ...p, ...r, ...t); for (let k = 0; k < 6; k++) col.push(...c);
  }
  return [pos, col];
}
const PAPER = [0.33, 0.29, 0.215], WRITTEN = [0.245, 0.212, 0.155], BROWN = [0.15, 0.095, 0.05], CHAR = [0.018, 0.015, 0.013], TIN = [0.2, 0.205, 0.21], SHINE = [0.36, 0.365, 0.37], BREW = [0.03, 0.022, 0.016], GLASS = [0.3, 0.34, 0.35];
const PINE = [0.40, 0.29, 0.17], MANE = [0.16, 0.115, 0.075];
const MAKE = {
  // a toy, on its four feet, looking along z
  horse: () => {
    const g = bone((t) => [0, 0.057 + 0.003 * Math.cos(t * 6.28), t * 0.082 - 0.042], (t) => 0.0175 + 0.004 * knob(t, 0.12, 0.25) + 0.004 * knob(t, 0.86, 0.25), 9, 7, [], [], PINE); bone((t) => [0, 0.060 + t * 0.038, 0.034 + t * 0.017], (t) => 0.0155 - 0.0045 * t, 5, 6, ...g, PINE); bone((t) => [0, 0.101 - t * 0.017, 0.043 + t * 0.036], (t) => 0.0110 - 0.0035 * t, 5, 6, ...g, PINE);
    box([0, 0.090, 0.034], [0.0022, 0.018, 0.007], MANE, ...g); bone((t) => [0, 0.066 - t * 0.036 + 0.007 * Math.sin(t * 3), -0.043 - 0.018 * Math.sin(t * 2.2)], (t) => 0.0065 - 0.0025 * t, 6, 5, ...g, MANE); for (const s of [-1, 1]) { box([s * 0.0062, 0.114, 0.042], [0.0026, 0.0065, 0.0026], PINE, ...g); for (const z of [-0.029, 0.027]) box([s * 0.0135, 0.0245, z], [0.0056, 0.0245, 0.0070], SPLIT, ...g); }
    return shape(...g);
  },
  // An ox horn, with a rim of iron at each end.
  horn: () => { const at = (t) => [0, -0.05 + 0.17 * t - 0.2 * t * t, 0.16 - 0.4 * t], g = bone(at, (t) => 0.043 - 0.034 * t ** 0.7, 12, 8, [], [], STICK); bone((t) => at(t * 0.07), () => 0.047, 2, 8, ...g, TIN); return shape(...g); },
  // The hand that holds it is turned a good quarter from the arrow: so is the wood, or its belly and its string would be on the wrong side. The fist is round the middle of it.
  bow: () => { const { at } = STRUNG, g = bone((t) => { const u = t * 2 - 1, k = Math.abs(u); return at(u * 0.72, -0.2 * u * u + (k > 0.86 ? (k - 0.86) * 0.5 : 0)); }, (t) => 0.019 - 0.011 * Math.abs(t * 2 - 1), 16, 6, [], [], STICK), { back, half, long } = STRUNG, string = g[0].length / 3;
    for (const y of [-half, half]) bone((t) => at(y * (1 - t), -back), () => 0.0035, 1, 4, ...g, LINEN); const from = g[0].length / 3; bone((t) => at(0, t * long - back), () => 0.005, 1, 4, ...g, SPLIT); bone((t) => at(0, long - back + t * 0.05), (t) => 0.011 * (1 - t) + 0.001, 1, 4, ...g, IRON); bone((t) => at(0, 0.03 + t * 0.13 - back), () => 0.016, 1, 3, ...g, WORN);
    const o = shape(...g); Object.assign(o.userData, { string, arrow: from }); return o; },
  leaf: () => shape(...paper(1)), leaf_b: () => shape(...paper(-1)),
  // tin, with something dark in it
  cup: () => { const g = wheel([[0, 0, TIN], [0.034, 0, TIN], [0.037, 0.006, TIN], [0.036, 0.066, TIN], [0.040, 0.074, SHINE], [0.036, 0.074, SHINE], [0.034, 0.058, TIN], [0, 0.058, BREW]], 10); bone((t) => [0.036 + 0.026 * Math.sin(t * 3.1416), 0.016 + t * 0.044, 0], () => 0.0045, 6, 4, ...g, TIN); return shape(...g); },
  // a cup of gold, on a foot
  goblet: () => shape(...wheel([[0, 0, GOLD], [0.046, 0, GOLD], [0.042, 0.01, GOLD], [0.012, 0.022, GOLD], [0.010, 0.05, GOLD], [0.018, 0.058, GOLD], [0.010, 0.066, GOLD], [0.034, 0.084, GOLD], [0.048, 0.112, GOLD], [0.050, 0.15, GOLD], [0.046, 0.15, GOLD], [0.040, 0.11, DARK], [0, 0.092, DARK]], 14)),
  // two glasses that touch each other
  lunettes: () => { const g = [[], []]; for (const x of [-0.036, 0.036]) { const a = g[0].length / 3; for (let i = 0; i < 12; i++) { const p = (i / 12) * 6.2832, q = ((i + 1) / 12) * 6.2832; g[0].push(x, 0.004, 0, x + Math.cos(q) * 0.029, 0.004, Math.sin(q) * 0.029, x + Math.cos(p) * 0.029, 0.004, Math.sin(p) * 0.029); } for (let i = a; i < g[0].length / 3; i++) g[1].push(...GLASS); bone((t) => [x + Math.cos(t * 6.2832) * 0.03, 0.004, Math.sin(t * 6.2832) * 0.03], () => 0.0034, 14, 4, ...g, SHINE); } return shape(...g); },
  flask: () => shape(...wheel([[0, -0.085, DARK], [0.036, -0.085, DARK], [0.052, -0.05, CLAY], [0.056, -0.005, CLAY], [0.045, 0.04, CLAY], [0.02, 0.068, DARK], [0.016, 0.1, CLAY], [0.024, 0.108, PALE], [0.012, 0.108, DARK]])),
  // the same without its cork: one sees the dark in its neck
  vial: () => shape(...wheel([[0, -0.085, DARK], [0.036, -0.085, DARK], [0.052, -0.05, CLAY], [0.056, -0.005, CLAY], [0.045, 0.04, CLAY], [0.02, 0.068, CLAY], [0.016, 0.088, CLAY], [0.025, 0.096, PALE], [0.013, 0.094, DARK], [0, 0.07, DARK]])),
  salve: () => shape(...wheel([[0, -0.03, DARK], [0.04, -0.03, DARK], [0.05, 0.0, CLAY], [0.045, 0.028, CLAY], [0.05, 0.034, PALE], [0.04, 0.036, PALE], [0, 0.03, FAT]])),
  bandage: () => shape(...wheel([[0, -0.05, PALE], [0.036, -0.05, PALE], [0.04, -0.03, LINEN], [0.04, 0.03, LINEN], [0.036, 0.05, PALE], [0.012, 0.05, DARK]])),
  herbs: () => shape(...leaves(11, 0.17)),
  // a rib, a finger, a vertebra and its three thorns, a jaw, a shoulder blade, the smallest bone of an ear
  bone_tear: () => shape(...bone(curve(0.13, -0.95, 1.05), (t) => 0.012 + 0.009 * knob(t, 0, 0.12) + 0.004 * t, 12)),
  bone_thread: () => shape(...bone((t) => [0.012 * Math.sin(t * 2.6), t * 0.2 - 0.09, 0], (t) => 0.01 + 0.009 * (knob(t, 0, 0.07) + knob(t, 0.45, 0.07) + knob(t, 0.78, 0.06)), 14)),
  bone_noon: () => { const g = bone((t) => [0, t * 0.07 - 0.035, 0], (t) => 0.034 + 0.008 * Math.abs(t * 2 - 1), 4, 8); for (const a of [-1.9, 0, 1.9]) bone((t) => [Math.sin(a) * (0.02 + t * 0.09), t * 0.02, Math.cos(a) * (0.02 + t * 0.09)], (t) => 0.016 - 0.011 * t, 3, 5, ...g); return shape(...g); },
  bone_rubbed: () => shape(...bone(curve(0.075, -2.5, 2.5), (t) => 0.015 + 0.007 * (knob(t, 0, 0.1) + knob(t, 1, 0.1)), 14)),
  bone_cloth: () => { const g = bone((t) => [0.05 - t * 0.09, t * 0.19 - 0.1, 0], (t) => 0.012 + 0.012 * knob(t, 1, 0.12), 6); bone((t) => [0.05 - t * 0.02, t * 0.19 - 0.1, 0], (t) => 0.03 - 0.02 * Math.abs(t - 0.6), 6, 4, ...g); return shape(...g); },
  // a shin, a skull, a breastbone and its ribs, a heel, a tooth, half of a pair of hips, a tailbone, a hand
  bone_flame: () => shape(...bone((t) => [0.01 * Math.sin(t * 3), t * 0.3 - 0.15, 0], (t) => 0.015 + 0.016 * (knob(t, 0, 0.1) + 0.7 * knob(t, 1, 0.09)), 12)),
  bone_pyre: () => { const g = bone((t) => [0, 0.075 - t * 0.13, 0.03 * t], (t) => 0.064 * Math.sqrt(Math.max(0.02, 1 - (t * 1.5 - 0.72) ** 2)), 9, 9); bone((t) => [0, -0.03 - t * 0.055, 0.045], (t) => 0.034 - 0.006 * t, 3, 7, ...g); return shape(...g); },
  bone_wave: () => { const g = bone((t) => [0, 0.1 - t * 0.2, 0], (t) => 0.026 - 0.016 * t + 0.014 * knob(t, 0.06, 0.12), 8, 7); for (let i = 0; i < 6; i++) { const s = i % 2 ? 1 : -1, y = 0.05 - (i >> 1) * 0.04; bone((t) => [s * (0.012 + t * 0.05), y - t * 0.01, -0.01 * t], () => 0.007, 2, 4, ...g); } return shape(...g); },
  bone_step: () => shape(...bone((t) => [t * 0.12 - 0.06, 0.012 * Math.sin(t * 5), 0], (t) => 0.022 + 0.018 * knob(t, 0.15, 0.25) + 0.008 * knob(t, 0.95, 0.15), 9, 7)),
  bone_leech: () => { const g = bone((t) => [0, 0.05 - t * 0.055, 0], (t) => 0.028 + 0.006 * knob(t, 0.4, 0.4), 5, 7); for (const s of [-1, 1]) bone((t) => [s * (0.013 + 0.012 * Math.sin(t * 2.4)), -t * 0.06, 0], (t) => 0.013 - 0.010 * t, 5, 5, ...g); return shape(...g); },
  bone_double: () => { const g = bone(curve(0.045, -2.9, 3.2), () => 0.014, 12); bone((t) => [0.02 - t * 0.05, 0.04 + t * 0.11, 0], (t) => 0.02 + 0.034 * Math.sin(Math.min(1, t * 1.05) * 2.6), 7, 7, ...g); return shape(...g); },
  bone_knot: () => { const g = [[], []]; for (let i = 0; i < 5; i++) bone((t) => [0.012 * i, 0.075 - i * 0.034 - t * 0.024, 0], () => 0.027 - 0.0042 * i, 2, 6, ...g); return shape(...g); },
  bone_hands: () => { const g = bone((t) => [t * 0.05 - 0.025, -0.055, 0], () => 0.017, 3, 6); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.27, l = [0.10, 0.145, 0.155, 0.14, 0.11][i]; bone((t) => [(i - 2) * 0.012 + Math.sin(a) * l * t, -0.05 + Math.cos(a) * l * t, 0.02 * t * t], (t) => 0.0065 + 0.003 * (knob(t, 0.45, 0.07) + knob(t, 0.72, 0.06)), 9, 4, ...g); } return shape(...g); },
  // a thigh bone that has been split along its length: two halves, open at both ends
  bone_split: () => { const g = [[], []]; for (const s of [-1, 1]) bone((t) => [s * (0.008 + 0.022 * Math.abs(t * 2 - 1) ** 1.6), t * 0.26 - 0.13 + s * 0.012, 0], (t) => 0.013 + 0.004 * Math.abs(t * 2 - 1) - 0.011 * (knob(t, 0, 0.05) + knob(t, 1, 0.05)), 10, 5, ...g); return shape(...g); },
  // what a fire is made of: a log, pale where it was cut; an armful of dead wood; a stone that breaks like glass
  log: () => shape(...wheel([[0, -0.225, SPLIT], [0.044, -0.225, SPLIT], [0.052, -0.215, LOG], [0.055, -0.07, LOG], [0.051, 0.06, LOG], [0.054, 0.215, LOG], [0.045, 0.225, SPLIT], [0, 0.225, SPLIT]], 9, [], [], 0.55)),
  twigs: () => { const g = [[], []]; for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.012 + 0.016 * ((i * 0.618) % 1), l = 0.15 + 0.06 * ((i * 0.37) % 1), x = Math.cos(a) * r, z = Math.sin(a) * r, w = 0.6 + 0.7 * ((i * 0.53) % 1); bone((t) => [x * (1 + (t - 0.5) * 1.6) + 0.006 * Math.sin(t * 5 + i), (t * 2 - 1) * l, z * (1 + (t - 0.5) * 1.6)], (t) => 0.0085 - 0.003 * t, 3, 4, ...g, STICK.map((v) => v * w)); } return shape(...g); },
  // A thick black ring that stands on its edge, and a stone as large as a coin in it, lighter than what holds it, with a dark slit.
  ring_eye: () => {
    const g = bone(curve(0.042, 0, 6.2832), (t) => 0.013 + 0.006 * knob(t, 0.75, 0.2), 14, 6, [], [], [0.05, 0.052, 0.058]); const [pos, col] = g, N = 8, oval = (rx, ry, z, c) => { for (let i = 0; i < N; i++) { const a = (i / N) * 6.2832, b = ((i + 1) / N) * 6.2832; pos.push(0, 0, z, Math.cos(a) * rx, Math.sin(a) * ry, z, Math.cos(b) * rx, Math.sin(b) * ry, z); for (let j = 0; j < 3; j++) col.push(...c); } };
    oval(0.034, 0.046, 0.016, WORN); oval(0.008, 0.026, 0.018, COAL); return shape(pos, col);
  },
  // a hoop of gold, heavy and plain, a little out of true: it lies flat, and is held by its edge
  circlet: () => shape(...bone((t) => { const a = t * 6.2832; return [Math.cos(a) * 0.088, 0.004 * Math.sin(a * 2 + 0.6), Math.sin(a) * 0.081]; }, () => 0.0125, 20, 5, [], [], GOLD)),
  // a jewel, whichever it is, in the palm of somebody one has been (game/former.js): old gold round a pale stone
  jewel: () => { const g = bone(curve(0.05, 0, 6.2832), () => 0.014, 14, 5, [], [], GOLD.map((v) => Math.min(1, v * 1.25))); wheel([[0, -0.03, LINEN], [0.03, 0, LINEN], [0, 0.034, [0.9, 0.94, 0.92]]], 6, ...g); return shape(...g); },
  // a ring of iron as wide as a hand, and two long keys on it
  keys: () => {
    const g = bone((t) => [Math.cos(t * 6.2832) * 0.045, 0.045 + Math.sin(t * 6.2832) * 0.045, 0], () => 0.006, 12, 5, [], [], RIM);
    for (const [a, l] of [[-0.22, 0.15], [0.26, 0.12]]) { const x = Math.sin(a), y = -Math.cos(a); bone((t) => [x * l * t, y * l * t, 0.006], () => 0.0085, 2, 5, ...g, WORN); for (const k of [0.78, 0.96]) bone((t) => [x * l * k - y * 0.032 * t, y * l * k + x * 0.032 * t, 0.006], () => 0.007, 2, 4, ...g, WORN); } return shape(...g);
  },
  // a small casket of black wood, bound with old gold, on four feet; and the same with its lid up, and something pale in it
  casket: () => casket(false), casket_open: () => casket(true),
  flint: () => shape(...wheel([[0, -0.034, FLINT], [0.026, -0.024, FLINT], [0.037, 0.002, FLINT], [0.024, 0.03, WORN], [0, 0.037, FLINT]], 5, [], [], 0.6)),
  // what the watch carries: a cage of iron, and horn in it that lets the light through
  lantern: () => shape(...wheel([[0, -0.13, COAL], [0.062, -0.13, COAL], [0.066, -0.105, DARK], [0.05, -0.1, DARK], [0.052, 0.035, [1, 0.78, 0.4]], [0.07, 0.045, DARK], [0.03, 0.1, COAL], [0.012, 0.105, COAL], [0.012, 0.13, DARK], [0, 0.13, DARK]], 7)),
  // a stub of candle that has run down on one side
  candle: () => { const g = wheel([[0, -0.075, WAX], [0.026, -0.075, WAX], [0.023, -0.03, WAX], [0.0205, 0.045, WAX], [0.022, 0.066, PALE], [0.014, 0.062, WAX], [0.0035, 0.06, WAX], [0.003, 0.082, COAL], [0, 0.083, COAL]], 8); return shape(...bone((t) => [0.021, 0.055 - t * 0.075, 0.006], (t) => 0.004 + 0.005 * knob(t, 0.9, 0.3), 4, 5, ...g, WAX)); },
  // a band of linen wound twice round somebody's eyes, and its knot behind. In metres, where his head has it when he only stands there
  blindfold: () => {
    const pos = [], col = [], n = 18, rows = [[-0.030, 0], [-0.012, 0.006], [0.001, 0.0015], [0.016, 0.007], [0.030, 0.001]];
    const at = (i, [h, out]) => { const a = (i / n) * 6.2832, c = Math.cos(a), w = 0.0022 * Math.sin(i * 2.7 + h * 90) + 0.0015 * Math.sin(i * 5.1); return [Math.sin(a) * (0.0965 + out + w), 1.642 + h - 0.012 * c + 0.003 * Math.sin(i * 1.9), 0.034 + c * (0.124 + out + w)]; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const p = at(i, rows[j - 1]), q = at((i + 1) % n, rows[j - 1]), u = at(i, rows[j]), v = at((i + 1) % n, rows[j]), k = j === 2 ? 0.62 : j === 4 ? 0.86 : i % 3 ? 1 : 0.9; pos.push(...p, ...q, ...u, ...u, ...q, ...v); for (let m = 0; m < 6; m++) col.push(...LINEN.map((x) => x * k)); }
    return shape(...bone((t) => [0.02 - t * 0.05, 1.66 - t * 0.02, -0.1], (t) => 0.012 + 0.008 * knob(t, 0.5, 0.3), 4, 6, pos, col, PALE));
  },
  // a hat with a wide brim, that has been rained on. Its brim is at its foot, and is not flat any more
  hat: () => {
    const n = 22, rows = [[0.215, 0.006], [0.205, 0.000], [0.150, 0.004], [0.108, 0.014], [0.102, 0.040], [0.094, 0.092], [0.078, 0.122], [0.040, 0.118], [0, 0.108]], pos = [], col = [];
    const at = (i, j) => { const a = (i / n) * 6.2832, [r, y] = rows[j], far = Math.max(0, (r - 0.11) / 0.1), dent = j > 5 ? 0.018 * Math.cos(a) ** 2 : 0; return [Math.sin(a) * r * (j < 3 ? 1 + 0.03 * Math.sin(i * 2.3) : 0.88), y + far * (0.022 * Math.cos(a * 2 + 0.4) + 0.008 * Math.sin(i * 3.1)) - dent, Math.cos(a) * r]; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
      const p = at(i, j - 1), q = at(i + 1, j - 1), u = at(i, j), v = at(i + 1, j), k = 0.75 + 0.5 * Math.abs(Math.sin(i * 12.9 + j * 78.2)), c = (j === 4 ? COAL : FELT).map((x) => x * k * (j === 1 ? 1.5 : j > 4 ? 0.6 : 1)); pos.push(...p, ...q, ...u, ...u, ...q, ...v); for (let m = 0; m < 6; m++) col.push(...c);
      if (j < 4) { pos.push(...q, ...p, ...u, ...q, ...u, ...v); for (let m = 0; m < 6; m++) col.push(...FELT.map((x) => x * 0.5)); }
    }
    return shape(pos, col);
  },
  // the same in iron, as those who stand on walls have it: a comb from front to back, and a brim that goes down all round. On its foot; on his head; and there too, said from its own middle (gear.json)
  kettle: () => kettle(), kettle_on: () => kettle([0, 1.678, 0.022], -5), kettle_worn: () => kettle([0, -0.08, -0.004], -5),
  // a letter he holds by both its sides, folded twice. Between his hands: y goes from one to the other, x down, and what is written is on his side
  letter: () => {
    const pos = [], col = [], W = 4, H = 6, at = (i, j) => { const u = i / W - 0.5, v = j / H - 0.5; return [v * 0.19, u * 0.216, v * 0.035 + (i === W / 2 ? 0.013 : 0) + (j === H / 2 ? 0.007 : 0)]; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const p = at(i, j), q = at(i + 1, j), u = at(i, j + 1), v = at(i + 1, j + 1), k = (i < W / 2 ? 1.06 : 0.86) * (j < H / 2 ? 1 : 0.9); pos.push(...p, ...u, ...q, ...q, ...u, ...v); for (let m = 0; m < 6; m++) col.push(...PAPER.map((x) => x * k * 1.25));
      pos.push(...p.map((x, n) => x - (n === 2 ? 0.002 : 0)), ...q.map((x, n) => x - (n === 2 ? 0.002 : 0)), ...u.map((x, n) => x - (n === 2 ? 0.002 : 0)), ...q.map((x, n) => x - (n === 2 ? 0.002 : 0)), ...v.map((x, n) => x - (n === 2 ? 0.002 : 0)), ...u.map((x, n) => x - (n === 2 ? 0.002 : 0))); for (let m = 0; m < 6; m++) col.push(...(j % 2 ? WRITTEN : PAPER));
    }
    return shape(pos, col);
  },
  // an iron cap that comes down over the neck and leaves his face open; a thin black cloth in front of somebody's face, down to his chest; a thread that goes through both his lips. In metres too, where his head is when he only stands there
  helm: () => {
    const n = 24, rows = [[1.510, 0.110], [1.548, 0.116], [1.602, 0.1205], [1.645, 0.122], [1.650, 0.1285], [1.673, 0.1285], [1.677, 0.1215], [1.712, 0.1145], [1.750, 0.0985], [1.786, 0.074], [1.814, 0.044], [1.830, 0.001]], pos = [], col = [], quad = (p, q, u, v, c) => { pos.push(...p, ...q, ...u, ...u, ...q, ...v); for (let m = 0; m < 6; m++) col.push(...c); };
    const at = (i, j) => { const a = (i / n) * 6.2832, [y, r] = rows[j], R = r + (j > 5 && i % 12 === 0 ? 0.007 : j === 4 || j === 5 ? 0 : 0.0024 * Math.sin(i * 4.7 + j * 2.9) + 0.0018 * Math.sin(i * 9.1 - j * 1.7)); return [Math.sin(a) * R * 0.88, y, 0.020 + Math.cos(a) * R * 1.10]; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) {
      if (j < 4 && Math.abs(((i + 0.5) / n) * 2 - 1) > 0.70) continue; const k = 0.62 + 0.62 * Math.abs(Math.sin(i * 12.9 + j * 78.2)), comb = j > 5 && (i % 12 === 0 || i % 12 === 11);
      quad(at(i, j - 1), at(i + 1, j - 1), at(i, j), at(i + 1, j), (j === 5 ? RIM : comb ? RIM.map((v) => v * 0.72) : j < 3 && i % 5 < 2 ? RUST : IRON).map((v) => v * k));
    }
    quad([-0.008, 1.592, 0.178], [0.008, 1.592, 0.178], [-0.012, 1.662, 0.164], [0.012, 1.662, 0.164], RIM); return shape(pos, col);
  },
  veil: () => {
    const n = 14, rows = [[1.772, 0.092], [1.722, 0.134], [1.650, 0.150], [1.575, 0.146], [1.505, 0.141], [1.435, 0.146], [1.372, 0.154], [1.318, 0.160]], pos = [], col = [];
    const at = (i, j) => { const a = ((i / n) * 2 - 1) * 1.12, [y, r] = rows[j], w = 0.011 * Math.sin(i * 2.4) * (j / 7); return [Math.sin(a) * (r + w) * 0.84, y + (j === 7 ? 0.026 * Math.sin(i * 1.7) : 0), 0.014 + Math.cos(a) * (r + w)]; };
    for (let j = 1; j < rows.length; j++) for (let i = 0; i < n; i++) { const p = at(i, j - 1), q = at(i + 1, j - 1), u = at(i, j), v = at(i + 1, j), c = NIGHT.map((x) => x * (0.35 + 1.5 * Math.max(0, Math.sin(i * 2.4 + 1)) ** 2)); pos.push(...u, ...v, ...p, ...p, ...v, ...q); for (let m = 0; m < 6; m++) col.push(...c); }
    return shape(pos, col);
  },
  stitches: () => { const g = bone((t) => [t * 0.062 - 0.031, 1.583, 0.158 - 0.010 * (t * 2 - 1) ** 2], () => 0.0032, 4, 4, [], [], COAL); for (let i = 0; i < 7; i++) { const x = (i - 3) * 0.0092; bone((t) => [x + 0.002 * (i % 2), 1.569 + t * 0.028, 0.161 - x * x * 9], () => 0.0026, 2, 4, ...g, COAL); } return shape(...g); },
  // what lies on the ground: a purse with its string, a few coins
  pouch: () => shape(...wheel([[0, -0.052, DARK], [0.04, -0.05, HIDE], [0.055, -0.02, HIDE], [0.047, 0.018, HIDE], [0.017, 0.042, DARK], [0.019, 0.05, PALE], [0.034, 0.07, HIDE], [0, 0.058, DARK]], 9, [], [], 0.35)),
  coins: () => { const pos = [], col = []; [[0, 0, 0], [0.036, 0.012, 0.004], [-0.03, 0.026, 0], [0.012, -0.042, 0], [-0.046, -0.026, 0.004], [0.062, -0.028, 0]].forEach(([x, y, z], i) => { for (let k = 0; k < 8; k++) { const a = (k / 8) * 6.2832, b = ((k + 1) / 8) * 6.2832, r = 0.019, h = z + 0.006; pos.push(x, y, h, x + Math.cos(a) * r, y + Math.sin(a) * r, h, x + Math.cos(b) * r, y + Math.sin(b) * r, h); for (let m = 0; m < 3; m++) col.push(...BRASS.map((c) => c * (0.75 + 0.25 * (i % 3)))); } }); return shape(pos, col); },
  // where half of a face is missing: black, and a pale broken edge all round. In metres, where a head is when one only stands there; FACE is how far the left half of it comes out, in millimetres
  hollow: () => {
    const pos = [], col = [], n = 22, FACE = [[0, 0, 0, 0, 0, 0], [144, 138, 125, 107, 60, 40], [145, 142, 134, 123, 103, 60], [152, 149, 139, 131, 116, 74], [167, 154, 138, 133, 120, 91], [158, 146, 136, 132, 124, 106], [146, 141, 140, 137, 126, 109], [149, 149, 147, 143, 134, 110], [146, 146, 145, 140, 129, 94], [143, 142, 139, 134, 120, 83], [133, 132, 128, 121, 103, 56]];
    const out = (x, y) => { const u = Math.min(4.999, Math.max(0, x / 0.0125)), v = Math.min(9.999, Math.max(1, (y - 1.50) / 0.02)), i = u | 0, j = v | 0, a = FACE[j], b = FACE[Math.min(10, j + 1)], f = u - i, g = v - j; return ((a[i] * (1 - f) + a[i + 1] * f) * (1 - g) + (b[i] * (1 - f) + b[i + 1] * f) * g) / 1000; };
    const rough = (i) => 1 + 0.13 * Math.sin(i * 2.9 + 0.6) + 0.10 * Math.sin(i * 5.3), at = (i, k, up) => { const a = (i / n) * 6.2832, x = 0.0345 + Math.cos(a) * 0.027 * rough(i % n) * k, y = 1.632 + Math.sin(a) * 0.069 * rough((i % n) + 3) * k; return [x, y, out(x, y) + up]; };
    const face = (p, q, u, c) => { pos.push(...p, ...q, ...u); for (let m = 0; m < 3; m++) col.push(...c); };
    for (let i = 0; i < n; i++) {
      for (const [k0, k1] of [[0, 0.45], [0.45, 0.8], [0.8, 1]]) { const p = at(i, k0, 0.006), q = at(i + 1, k0, 0.006), u = at(i, k1, 0.006), v = at(i + 1, k1, 0.006); if (k0) face(p, u, q, COAL); face(q, u, v, COAL); }
      const c = PALE.map((v) => v * (0.8 + 0.5 * ((i * 7) % 5) / 4)), p = at(i, 0.97, 0.008), q = at(i + 1, 0.97, 0.008), u = at(i, 1.17, 0.003), v = at(i + 1, 1.17, 0.003); face(p, u, q, c); face(q, u, v, c);
    }
    return shape(pos, col);
  },
  // a metre of thread, for whoever pulls it between two points
  thread: () => shape(...bone((t) => [0, t, 0], () => 0.0055, 1, 4, [], [], LINEN)),
  // the roots of a tree round an old man who sits at its foot; and what is left of them when they have been cut
  roots_hold: () => roots([...OVER, ...ASIDE, ...THIN]),
  roots_cut: () => roots([...ASIDE, ...THIN, ...OVER.flatMap(([p, r], i) => [[p, r, [0, i > 2 ? 0.14 : 0.26]], [[...p].reverse(), [r[1], r[0]], [0, i > 2 ? 0.15 : 0.22]]])]),
  // a rope one has tied round one's waist (src/data/girdle.js). In metres, from his hips
  girdle_shirt: () => girdle(0.184, 0.143, 0.022), girdle_jerkin: () => girdle(0.207, 0.153, 0.018), girdle_coat: () => girdle(0.230, 0.168, -0.012),
  // a leather collar, and the ring where there was a rope. Across the neck of a dog, which goes up and forward
  collar: () => { const s = 0.7, g = bone((t) => { const w = t * 6.2832; return [Math.sin(w) * 0.066, Math.cos(w) * 0.084 * s, -Math.cos(w) * 0.084 * s]; }, () => 0.0135, 22, 5, [], [], HIDE); bone((t) => { const w = t * 6.2832; return [Math.sin(w) * 0.017, -0.066 - 0.018 + Math.cos(w) * 0.017, 0.074]; }, () => 0.0055, 10, 4, ...g, RIM); return shape(...g); },
  bone_hush: () => shape(...bone(curve(0.03, -1.9, 2.4), (t) => 0.007 + 0.006 * knob(t, 0, 0.16), 8, 5)),
  // what a fist has not let go of: two turns of a gold chain that hang out of it, and a cup crushed between the fingers
  hoard: () => { const g = bone((t) => [0.05 * Math.sin(t * 6.2832), -0.05 - 0.24 * Math.sin(t * 3.1416), 0.04 + 0.03 * Math.cos(t * 6.2832)], (t) => 0.011 + 0.006 * Math.abs(Math.sin(t * 44)), 44, 5, [], [], GOLD); bone((t) => [0.02 + 0.045 * Math.sin(t * 6.2832), -0.04 - 0.16 * Math.sin(t * 3.1416), -0.03 + 0.03 * Math.cos(t * 6.2832)], (t) => 0.009 + 0.006 * Math.abs(Math.sin(t * 36)), 36, 5, ...g, GOLD); return shape(...wheel([[0.05, 0.1, GOLD], [0.036, 0.04, GOLD], [0.02, -0.02, GOLD], [0.05, -0.08, GOLD]], 9, ...g)); },
  // a small bird, larger than it would be: its body with the wings shut, from its tail on, its head, and each of its wings when they are open. It looks along z; its feet are at 0, its neck at BIRD.neck, its shoulders at BIRD.wing
  bird: () => shape(...feathers([[0.001, 0.034, -0.196], [0.011, 0.036, -0.150], [0.015, 0.040, -0.110], [0.037, 0.049, -0.066], [0.054, 0.058, -0.014], [0.053, 0.069, 0.034], [0.038, 0.088, 0.066], [0.029, 0.103, 0.080]])),
  bird_head: () => shape(...feathers([[0.026, -0.010, -0.010], [0.036, 0.008, 0.002], [0.034, 0.017, 0.020], [0.020, 0.015, 0.040], [0.008, 0.012, 0.050], [0.0055, 0.010, 0.060], [0.0008, 0.006, 0.076]], 4)),
  bird_wing_l: () => shape(...wing(1)), bird_wing_r: () => shape(...wing(-1)),
};
export const BIRD = { neck: [0, 0.100, 0.076], wing: [0.036, 0.082, 0.028] };
const made = new Map();
export const small = (id) => { if (!MAKE[id]) id = 'flask'; if (!made.has(id)) made.set(id, MAKE[id]()); return made.get(id); };
// It stands there, k times as large as in a hand. y: where its foot is. foot: how far that is under its middle.
export function standing(by, id, { x, y, z, k = 1, yaw = 0, foot = 0 }) {
  const m = new Mesh(by.shape(id), by.material), c = Math.cos(yaw) * k, s = Math.sin(yaw) * k; m.matrixAutoUpdate = false; m.name = 'small'; m.matrix.set(c, 0, s, x, 0, k, 0, y + foot * k, -s, 0, c, z, 0, 0, 0, 1); m.matrixWorld.copy(m.matrix); return m;
}
// On the ground, on its side, and larger than it was in the hand: from where one looks at it, it has to be seen. by: { shape, material }, as his hands have it.
const LARGER = 1.75;
// Which of these shapes something has when it lies there. What has none of its own is in a purse.
export const looks = (t) => (t.coins ? 'coins' : t.kind === 'fire' ? 'log' : t.id === 'kindling' ? 'twigs' : MAKE[t.id] ? t.id : 'pouch');
// What does not lie there, but stands on the ground: which shape it has, and how much larger than it is.
export const ON_FOOT = { chapel: { id: 'kettle', k: 1.15 }, horse: { id: 'horse', k: 2.4 } };
export function lying(by, id, x, z, yaw = 0, k = LARGER) {
  const m = new Mesh(by.shape(id), by.material), c = Math.cos(yaw) * k, s = Math.sin(yaw) * k; m.matrixAutoUpdate = false; m.name = 'small';
  m.matrix.set(s, c, 0, x, 0, 0, k, 0.05, c, -s, 0, z, 0, 0, 0, 1); m.matrixWorld.copy(m.matrix); return m;
}
