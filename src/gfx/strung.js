import { STRUNG } from './small.js';

// The string of a bow follows the hand that draws it, and the arrow lies on it, past the fist. One of these for each bow somebody holds: it has points of its own.
const { at, back, half } = STRUNG, REST = at(0, -back), AHEAD = at(0, 1), REACH = 0.24, OVER = 0.024;    // metres: how near the string his hand has to be for an arrow to be there; how far over the fist it passes
export class Strung {
  constructor(shape) {
    const g = (this.geometry = shape.clone()), p = g.attributes.position, from = shape.userData.arrow, { string } = shape.userData; this.from = from; this.was = Float32Array.from(p.array); this.pull = new Float32Array(from); this.shown = null; this.nock = [...REST];
    // The wood stays as it is. What hangs behind it follows the hand, the more the nearer it is to the middle.
    for (let i = 0; i < from; i++) this.pull[i] = i < string ? 0 : Math.max(0, 1 - Math.abs(p.getY(i)) / half);
  }
  // n: where the string is held, in the palm; null: it is let go. arrow: whether there is one on it.
  set(n, arrow) {
    const [x, y, z] = n || REST, o = this.nock; if (this.shown === arrow && Math.abs(x - o[0]) + Math.abs(y - o[1]) + Math.abs(z - o[2]) < 1e-4) return; o[0] = x; o[1] = y; o[2] = z; this.shown = arrow;
    const p = this.geometry.attributes.position, a = p.array, b = this.was, dx = x - REST[0], dy = y - REST[1], dz = z - REST[2];
    for (let i = 0; i < this.from; i++) { const k = this.pull[i], j = i * 3; if (k) { a[j] = b[j] + dx * k; a[j + 1] = b[j + 1] + dy * k; a[j + 2] = b[j + 2] + dz * k; } }
    let ax = -x, ay = OVER - y, az = -z; const l = Math.hypot(ax, ay, az) || 1; ax /= l; ay /= l; az /= l; const h = Math.hypot(ax, az) || 1, sx = az / h, sz = -ax / h, ux = sz * ay, uy = sx * az - sz * ax, uz = -sx * ay;       // along it, across it, over it
    for (let i = this.from; i < p.count; i++) {
      const j = i * 3; if (!arrow) { a[j] = x; a[j + 1] = y; a[j + 2] = z; continue; } const f = b[j] - REST[0], g = b[j + 2] - REST[2], v = b[j + 1], w = f * AHEAD[0] + g * AHEAD[2], s = f * AHEAD[2] - g * AHEAD[0];
      a[j] = x + ax * w + sx * s + ux * v; a[j + 1] = y + ay * w + uy * v; a[j + 2] = z + az * w + sz * s + uz * v;
    }
    p.needsUpdate = true;
  }
  // hand: where the other palm is, in this one. draws: it has the string, or is on its way to it. shot: the arrow has gone.
  follows(hand, { draws = false, shot = false, able = true }) {
    const [x, y, z] = hand, behind = -(x * AHEAD[0] + z * AHEAD[2]), near = Math.hypot(x - REST[0], y - REST[1], z - REST[2]) < REACH, has = able && draws && !shot && behind > back; this.set(has ? hand : null, able && !shot && (has || near));
  }
  dispose() { this.geometry.dispose(); }
}
