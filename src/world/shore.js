// The outline of a lake: metres to its shore, less than 0 in the water. l: { x, z, rx, rz, a, b }. SHORE_GLSL says the same to the shader that draws it.
import { exact as Math } from '../core/exact.js';
const WAVES = [[2, 0.06, 'a'], [3, 0.05, 'b'], [5, 0.022, 'a'], [9, 0.010, 'b']];                   // no lake is round
export function shore(l, x, z) {
  const u = (x - l.x) / l.rx, v = (z - l.z) / l.rz, t = Math.atan2(v, u); let r = 1; for (const [n, k, p] of WAVES) r += k * Math.sin(n * t + l[p]);
  return (Math.hypot(u, v) - r) * Math.min(l.rx, l.rz);
}
export const SHORE_GLSL = /* glsl */`
uniform vec4 uLake; uniform vec2 uWaves;
float shore(vec2 p) {
  vec2 u = (p - uLake.xy) / uLake.zw; float t = atan(u.y, u.x);
  return (length(u) - 1.0${WAVES.map(([n, k, p]) => ` - ${k.toFixed(3)} * sin(${n.toFixed(1)} * t + uWaves.${p === 'a' ? 'x' : 'y'})`).join('')}) * min(uLake.z, uLake.w);
}`;
