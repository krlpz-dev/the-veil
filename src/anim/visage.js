import { BufferAttribute, BufferGeometry } from 'three';

// The only pale thing on her: a long narrow face, as still as if it had been cut out of bone. Two holes, a ridge between them, and a line that has not been opened for a very long time.
const COLS = 14, ROWS = 20, W = 0.073, H = 0.135, BONE = [0.5, 0.465, 0.41], DARK = [0.012, 0.011, 0.012];
export const VISAGE = { visage: { on: 'Head', seg: 2, at: [0, 0.105, 0.042], kg: 0.6, own: true, balls: [[0, 0, 0.04, 0.09]] } };
const well = (x, y, X, Y, a, b) => Math.max(0, 1 - ((x - X) / a) ** 2 - ((y - Y) / b) ** 2);
export function visage() {
  const pos = [], col = [], idx = [];
  for (let r = 0; r <= ROWS; r++) for (let c = 0; c <= COLS; c++) {
    const v = (r / ROWS) * 2 - 1, u = (c / COLS) * 2 - 1, half = Math.sqrt(Math.max(0, 1 - Math.abs(v) ** 2.5)) * (v < 0 ? 1 + v * 0.4 : 1), x = u * half, y = v, ax = Math.abs(x);
    const eye = well(ax, y, 0.42, 0.14, 0.27, 0.2), mouth = well(x, y, 0, -0.56, 0.34, 0.045), nose = Math.exp(-((x / 0.13) ** 2)) * (y > -0.28 && y < 0.3 ? 1 - Math.abs(y + 0.18) * 1.4 : 0), cheek = well(ax, y, 0.5, -0.3, 0.3, 0.3);
    let z = 0.085 * Math.sqrt(Math.max(0, 1 - 0.8 * u * u * half - 0.55 * y * y)) + 0.018 * Math.max(0, nose) - 0.022 * eye - 0.008 * cheek + (y > 0.3 && y < 0.42 ? 0.006 : 0); if (r === 0 || r === ROWS || c === 0 || c === COLS) z -= 0.03;
    pos.push(x * W, y * H, z); const k = Math.min(1, eye * 3.2 + mouth * 4), edge = 1 - 0.55 * Math.max(0, Math.abs(u) - 0.72) / 0.28 - 0.35 * Math.max(0, y - 0.5); col.push(...BONE.map((b, i) => (b * edge * (1 - 0.3 * cheek)) * (1 - k) + DARK[i] * k));
  }
  for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const a = r * (COLS + 1) + c, b = a + COLS + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(Float32Array.from(pos), 3)); g.setAttribute('color', new BufferAttribute(Float32Array.from(col), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
