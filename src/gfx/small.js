import { BufferGeometry, Float32BufferAttribute } from 'three';

// What is in his left hand while he uses it: a flask, leaves, a roll of linen, a pot. Turned on a wheel or folded, a hand high: on a phone it is ten dots of the right colour in the right place.
// Local frame of the palm: y goes out of the fist on the side of the thumb, the thing is held by its middle.
const CLAY = [0.3, 0.17, 0.1], DARK = [0.13, 0.08, 0.055], PALE = [0.62, 0.55, 0.42], LINEN = [0.78, 0.71, 0.57], FAT = [0.5, 0.43, 0.24], GREEN = [0.2, 0.27, 0.13], DRY = [0.38, 0.36, 0.18];

const shape = (pos, col) => { const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setAttribute('uv', new Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.computeVertexNormals(); return g; };
// rings: [radius, height, colour of the band that ends there]. n: sides.
function wheel(rings, n = 9, pos = [], col = []) {
  const at = (r, y, a) => [Math.cos(a) * r, y, Math.sin(a) * r];
  for (let i = 1; i < rings.length; i++) {
    const [r0, y0] = rings[i - 1], [r1, y1, c] = rings[i];
    for (let k = 0; k < n; k++) { const a = (k / n) * 6.2832, b = ((k + 1) / n) * 6.2832, p = at(r0, y0, a), q = at(r0, y0, b), u = at(r1, y1, a), v = at(r1, y1, b); pos.push(...p, ...u, ...q, ...q, ...u, ...v); for (let j = 0; j < 6; j++) col.push(...c); }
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
const MAKE = {
  flask: () => shape(...wheel([[0, -0.085, DARK], [0.036, -0.085, DARK], [0.052, -0.05, CLAY], [0.056, -0.005, CLAY], [0.045, 0.04, CLAY], [0.02, 0.068, DARK], [0.016, 0.1, CLAY], [0.024, 0.108, PALE], [0.012, 0.108, DARK]])),
  salve: () => shape(...wheel([[0, -0.03, DARK], [0.04, -0.03, DARK], [0.05, 0.0, CLAY], [0.045, 0.028, CLAY], [0.05, 0.034, PALE], [0.04, 0.036, PALE], [0, 0.03, FAT]])),
  bandage: () => shape(...wheel([[0, -0.05, PALE], [0.036, -0.05, PALE], [0.04, -0.03, LINEN], [0.04, 0.03, LINEN], [0.036, 0.05, PALE], [0.012, 0.05, DARK]])),
  herbs: () => shape(...leaves(11, 0.17)),
};
const made = new Map();
export const small = (id) => { if (!MAKE[id]) id = 'flask'; if (!made.has(id)) made.set(id, MAKE[id]()); return made.get(id); };
