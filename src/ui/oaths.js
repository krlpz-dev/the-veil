import { OATHS } from '../data/oaths.js';
import { COLD, Sheet, grid, image, level, tones } from './press.js';

// The words he can give before he leaves (src/data/oaths.js), each under its seal of black wax. He swears on the screen of the graces (graces.js).
//   const s = await seal(ui, id, wide)       .el   .set(k)  how much light falls on it, 0..2
const ROUND = [15, 55, 290, 290];                       // where it is in its picture (tools/ui_seals.py)

export async function seal(ui, id, wide) {
  const n = Math.round(wide / grid.dot), img = await image(`${ui.base}ui/book/${OATHS[id].art}.webp`), s = new Sheet(n, n), t = img ? tones(img, n, n, ...ROUND, 0.6) : new Uint8ClampedArray(n * n); let was = -1;
  const o = { el: s.canvas, set(k) { k = Math.round(k * 24) / 24; if (k === was) return o; was = k; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) s.px[i] = (t[i] && COLD[level(x, y, Math.min(255, t[i] * k) | 0)]) || 0; s.put(); return o; } }; return o.set(0);
}
