// The same numbers on every phone. A browser is free to give the last digit of a sine, an arc or a length as it likes, and two makers do not agree on it.
// It is nothing to look at; but a place is made of thousands of choices (is there room here? is this nearer than that?), and one of them falls on the other side now and then: a wall that one of them sees and the other walks through.
// So whatever takes part in making a place takes its numbers from here: only + - * / and the square root, which are the same to the last digit everywhere.
//
//   import { exact as Math } from '../core/exact.js';      the first line of a file that helps to make a place, and nothing else in it changes
//
// Sine, cosine, tangent, arcs, exponential and logarithm: after fdlibm (Sun Microsystems, 1993: "Permission to use, copy, modify, and distribute this software is freely granted, provided that this notice is preserved.").
const { sqrt, abs, floor, round, PI } = Math;
const HALF = [1.57079632673412561417e+00, 6.07710050630396597660e-11, 2.02226624879595063154e-21], PER = 6.36619772367581382433e-01;      // half of pi, in three pieces, and what one half turn is worth
const sine = (x, y) => { const z = x * x, v = z * x, r = 8.33333333332248946124e-03 + z * (-1.98412698298579493134e-04 + z * (2.75573137070700676789e-06 + z * (-2.50507602534068634195e-08 + z * 1.58969099521155010221e-10))); return x - ((z * (0.5 * y - v * r) - y) + v * 1.66666666666666324348e-01); };
const cosine = (x, y) => { const z = x * x, r = z * (4.16666666666666019037e-02 + z * (-1.38888888888741095749e-03 + z * (2.48015872894767294178e-05 + z * (-2.75573143513906633035e-07 + z * (2.08757232129817482790e-09 + z * -1.13596475577881948265e-11))))), h = 0.5 * z, w = 1 - h; return w + ((1 - w - h) + (z * r - x * y)); };
// n: how many quarters of a turn. a, b: what is left, in two pieces.
let a = 0, b = 0;
function rest(x) {
  if (abs(x) <= 0.785398163397448279) { a = x; b = 0; return 0; }
  const n = round(x * PER), r = x - n * HALF[0], w = n * HALF[1], s = r - w, w2 = n * HALF[2] - ((r - s) - w); a = s - w2; b = (s - a) - w2; return n & 3;
}
const sin = (x) => { const n = rest(x); return n === 0 ? sine(a, b) : n === 1 ? cosine(a, b) : n === 2 ? -sine(a, b) : -cosine(a, b); };
const cos = (x) => { const n = rest(x); return n === 0 ? cosine(a, b) : n === 1 ? -sine(a, b) : n === 2 ? -cosine(a, b) : sine(a, b); };
const tan = (x) => sin(x) / cos(x);

const AT = [3.33333333333329318027e-01, -1.99999999998764832476e-01, 1.42857142725034663711e-01, -1.11111104054623557880e-01, 9.09088713343650656196e-02, -7.69187620504482999495e-02, 6.66107313738753120669e-02, -5.83357013379057348645e-02, 4.97687799461593236017e-02, -3.65315727442169155270e-02, 1.62858201153657823623e-02];
const HIGH = [4.63647609000806093515e-01, 7.85398163397448278999e-01, 9.82793723247329054082e-01, 1.57079632679489655800e+00], LOW = [2.26987774529616870924e-17, 3.06161699786838301793e-17, 1.39033110312309984516e-17, 6.12323399573676603587e-17];
function atan(v) {
  if (v !== v) return v; let x = abs(v), i = -1; if (x > 1e18) return v > 0 ? PI / 2 : -PI / 2;
  if (x >= 2.4375) { i = 3; x = -1 / x; } else if (x >= 1.1875) { i = 2; x = (x - 1.5) / (1 + 1.5 * x); } else if (x >= 0.6875) { i = 1; x = (x - 1) / (x + 1); } else if (x >= 0.4375) { i = 0; x = (2 * x - 1) / (2 + x); }
  const z = x * x, w = z * z, s = z * (AT[0] + w * (AT[2] + w * (AT[4] + w * (AT[6] + w * (AT[8] + w * AT[10]))))) + w * (AT[1] + w * (AT[3] + w * (AT[5] + w * (AT[7] + w * AT[9])))), r = i < 0 ? x - x * s : HIGH[i] - ((x * s - LOW[i]) - x);
  return v < 0 ? -r : r;
}
function atan2(y, x) {
  if (x !== x || y !== y) return NaN; if (y === 0) return x > 0 || Object.is(x, 0) ? y : y > 0 || Object.is(y, 0) ? PI : -PI; if (x === 0) return y > 0 ? PI / 2 : -PI / 2;
  if (abs(x) === Infinity || abs(y) === Infinity) { const t = abs(y) !== Infinity ? 0 : abs(x) !== Infinity ? PI / 2 : PI / 4, r = x < 0 ? PI - t : t; return y < 0 ? -r : r; }
  const z = atan(abs(y / x)), r = x > 0 ? z : PI - (z - 1.2246467991473531772e-16); return y < 0 ? -r : r;
}
const asin = (x) => atan2(x, sqrt((1 - x) * (1 + x))), acos = (x) => atan2(sqrt((1 - x) * (1 + x)), x);
const hypot = (x = 0, y = 0, z = 0, w = 0) => sqrt(x * x + y * y + z * z + w * w);

const LN = [6.93147180369123816490e-01, 1.90821492927058770002e-10];
// 2 to the n, n whole.
function two(n) { let r = 1, q = n < 0 ? 0.5 : 2, k = abs(n); while (k) { if (k & 1) r *= q; q *= q; k >>= 1; } return r; }
function exp(x) {
  if (x !== x) return x; if (x > 709.7) return Infinity; if (x < -700) return 0; const k = abs(x) < 0.34657359027997264 ? 0 : round(x / 0.6931471805599453), h = x - k * LN[0], l = k * LN[1], r = h - l, t = r * r;
  const c = r - t * (1.66666666666666019037e-01 + t * (-2.77777777770155933842e-03 + t * (6.61375632143793436117e-05 + t * (-1.65339022054652515390e-06 + t * 4.13813679705723846039e-08)))); return (1 - ((l - (r * c) / (2 - c)) - h)) * two(k);
}
function log(x) {
  if (!(x > 0)) return x === 0 ? -Infinity : NaN; if (x === Infinity) return x; let k = 0; while (x >= 1.4142135623730951) { x /= 2; k++; } while (x < 0.7071067811865476) { x *= 2; k--; }
  const f = x - 1, s = f / (2 + f), z = s * s, w = z * z, h = 0.5 * f * f, r = z * (6.666666666666735130e-01 + w * (2.857142874366239149e-01 + w * (1.818357216161805012e-01 + w * 1.479819860511658591e-01))) + w * (3.999999999940941908e-01 + w * (2.222219843214978396e-01 + w * 1.531383769920937332e-01));
  return k * LN[0] - ((h - (s * (h + r) + k * LN[1])) - f);
}
function pow(x, y) {
  if (y === 0) return 1; if (y !== y || x !== x) return NaN; const n = abs(y); if (n === floor(n) && n < 1024) { let r = 1, q = x, k = n; while (k) { if (k & 1) r *= q; q *= q; k >>= 1; } return y < 0 ? 1 / r : r; }
  if (y === 0.5) return sqrt(x); return x === 0 ? (y > 0 ? 0 : Infinity) : x < 0 ? NaN : exp(y * log(x));
}

// Everything else is the same everywhere already. What is not, and is not here, is not there at all: it would be asked for by mistake.
const { min, max, ceil, trunc, sign, imul, fround, random, E } = Math;
export const exact = Object.freeze({ PI, E, SQRT2: 1.4142135623730951, SQRT1_2: 0.7071067811865476, LN2: 0.6931471805599453, LN10: 2.302585092994046, sqrt, abs, floor, round, min, max, ceil, trunc, sign, imul, fround, random, sin, cos, tan, asin, acos, atan, atan2, hypot, exp, log, pow });
