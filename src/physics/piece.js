// One loose thing: a head, an arm, a sword. A true rigid body made of one to five spheres.
import { Rig } from './rig.js';

// friction, bounce, rolling resistance
const MATS = { flesh: [0.8, 0.04, 0.22], bone: [0.55, 0.3, 0.05], metal: [0.38, 0.36, 0.05], wood: [0.5, 0.3, 0.05], cloth: [0.9, 0.02, 0.4] };

export class Piece {
  constructor(phys, o) {
    const { mass = 1, pos, quat = [0, 0, 0, 1], vel = null, ang = null, mat = 'flesh', ref = null, what = 'limb' } = o, spheres = o.spheres?.length ? o.spheres : [[0, 0.05, 0, 0.07]]; // a part without a known shape is a lump
    this.phys = phys; this.ref = ref; this.mass = mass; this.mat = mat; this.what = what; this.gone = false;
    this.pos = Float32Array.from(pos.x === undefined ? pos : [pos.x, pos.y, pos.z]); this.quat = Float32Array.from(quat.x === undefined ? quat : [quat.x, quat.y, quat.z, quat.w]);
    const n = spheres.length, r = (this.rig = new Rig(1, 0, 0, n, 1, 0));
    r.owner = this;
    // centre of mass and inertia. A fifth number weighs a sphere, else its volume does.
    let W = 0; const c = [0, 0, 0], w = spheres.map((s) => { const k = s[4] ?? s[3] ** 3; W += k; for (let i = 0; i < 3; i++) c[i] += s[i] * k; return k; });
    for (let i = 0; i < 3; i++) c[i] /= W;
    const T = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let size = 0;
    spheres.forEach((s, k) => {
      const m = (mass * w[k]) / W, d = [s[0] - c[0], s[1] - c[1], s[2] - c[2]], q = d[0] * d[0] + d[1] * d[1] + d[2] * d[2] + 0.4 * s[3] * s[3];
      for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) T[i][j] += m * ((i === j ? q : 0) - d[i] * d[j]);
      size = Math.max(size, Math.hypot(...d) + s[3]);
      r.sB[k] = 0; r.so.set(d, k * 3); r.sr[k] = s[3]; [r.sMu[k], r.sE[k], r.sRoll[k]] = MATS[mat] || MATS.flesh; if (what === 'head') r.sRoll[k] = 0.42; else if (what === 'limb') r.sRoll[k] = 0.6; // an arm flops, it does not roll away like a log
    });
    const { val, vec } = eigen(T), byLen = val[1] - val[0] > val[2] - val[1], lone = byLen ? 0 : 2; // long like a sword, or flat like a shield
    const least = 0.06 * val[2], side = Math.max(least, byLen ? (val[1] + val[2]) / 2 : (val[0] + val[1]) / 2);
    r.m[0] = mass; r.im[0] = 1 / mass; r.ia[0] = 1 / Math.max(least, val[lone]); r.it[0] = 1 / side; r.ax.set(vec[lone], 0);
    r.gyro = true; r.ad = 0.35; r.ld = 0.05;
    // one capsule for body against body, between the two spheres that are the furthest apart
    let a = 0, b = 0, far = -1; for (let i = 0; i < n; i++) for (let j = i; j < n; j++) { const d = Math.hypot(spheres[i][0] - spheres[j][0], spheres[i][1] - spheres[j][1], spheres[i][2] - spheres[j][2]); if (d > far) { far = d; a = i; b = j; } }
    r.cB[0] = 0; for (let i = 0; i < 3; i++) { r.ca[i] = spheres[a][i] - c[i]; r.cb[i] = spheres[b][i] - c[i]; } r.cr[0] = Math.max(0.02, Math.min(spheres[a][3], spheres[b][3]));
    this.size = size; this.c = c; const luck = phys.seq++ * 2.4; this.lx = Math.sin(luck); this.lz = Math.cos(luck);
    this.flat = 1e9; for (let k = 0; k < 90; k++) { const y = 1 - (k + 0.5) / 45, e = Math.sqrt(1 - y * y), x = e * Math.cos(k * 2.4), z = e * Math.sin(k * 2.4); let h = 0; for (let s = 0; s < n; s++) h = Math.max(h, r.sr[s] - r.so[s * 3] * x - r.so[s * 3 + 1] * y - r.so[s * 3 + 2] * z); if (h < this.flat) this.flat = h; } // height of its centre when it lies down
    const q = this.quat, l = Math.hypot(q[0], q[1], q[2], q[3]) || 1; for (let i = 0; i < 4; i++) r.q[i] = q[i] / l;
    const o3 = rotate(r.q, c); r.p[0] = this.pos[0] + o3[0]; r.p[1] = this.pos[1] + o3[1]; r.p[2] = this.pos[2] + o3[2];
    r.u.set(rotate(r.q, [r.ax[0], r.ax[1], r.ax[2]]), 0);
    if (ang) r.w.set(ang.x === undefined ? ang : [ang.x, ang.y, ang.z], 0);
    if (vel) { const v = vel.x === undefined ? vel : [vel.x, vel.y, vel.z], W3 = r.w; r.v[0] = v[0] + W3[1] * o3[2] - W3[2] * o3[1]; r.v[1] = v[1] + W3[2] * o3[0] - W3[0] * o3[2]; r.v[2] = v[2] + W3[0] * o3[1] - W3[1] * o3[0]; }
    this.pace = 0.8 + 1.1 * Math.hypot(r.v[0], r.v[2]);
  }
  get asleep() { return this.rig.asleep; }
  get x() { return this.rig.p[0]; } get y() { return this.rig.p[1]; } get z() { return this.rig.p[2]; }
  wake() { this.phys.wake(this.rig); }
  remove() { this.phys.drop(this); }
  // What was cut off lies down: a leg does not stay there like a boot on a shelf. Only what lies flat resists rolling.
  prepare(dt) {
    const r = this.rig;
    if (r.air[r.ns] < 0.02) { const v = r.v, s = Math.sqrt(v[0] * v[0] + v[2] * v[2]); if (s > this.pace) { v[0] *= this.pace / s; v[2] *= this.pace / s; } } // a falling body does not kick its own head across the field
    if (r.air[r.ns] < 0.02 && r.age > 0.3) { const w = r.w, l = Math.sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]), k = l > 1e-6 ? Math.max(0, 1 - (14 * dt) / l) : 1; w[0] *= k; w[1] *= k; w[2] *= k; } // on a corpse it settles, it does not rock
    if (this.what !== 'limb') return;
    const over = (r.p[1] - this.flat) / this.size, k = (over - 0.08) * 6; r.roll = k < 0 ? 1 : k > 0.95 ? 0.05 : 1 - k;
    if (over < 0.12 || r.aloft > 0.05 || r.age > 2.5) return;
    let low = 1e9, x = 0, z = 0; const { q, so, sr } = r; // away from the end that stands on the ground
    for (let k = 0; k < r.ns; k++) { at[0] = so[k * 3]; at[1] = so[k * 3 + 1]; at[2] = so[k * 3 + 2]; rotate(q, at, tmp); if (tmp[1] - sr[k] < low) { low = tmp[1] - sr[k]; x = -tmp[0]; z = -tmp[2]; } }
    x += this.lx * 0.02; z += this.lz * 0.02; const a = (FELL * dt) / Math.hypot(x, z); r.v[0] += x * a; r.v[2] += z * a;
  }
  settle() { // where the origin of the piece is now
    const { p, q } = this.rig, o = rotate(q, this.c, tmp);
    this.pos[0] = p[0] - o[0]; this.pos[1] = p[1] - o[1]; this.pos[2] = p[2] - o[2]; this.quat[0] = q[0]; this.quat[1] = q[1]; this.quat[2] = q[2]; this.quat[3] = q[3];
  }
  // power in the same unit as for a corpse. The point gives the spin.
  impulse(x, y, z, dx, dy, dz, power = 1) {
    const r = this.rig, l = Math.hypot(dx, dy, dz); if (!(l > 0)) return; dx /= l; dy /= l; dz /= l;
    const J = Math.min(20 * power, this.mass * (3 + 2 * power)), rx = x - r.p[0], ry = y - r.p[1], rz = z - r.p[2], k = J * r.it[0] * 0.5;
    r.v[0] += dx * J * r.im[0]; r.v[1] += dy * J * r.im[0]; r.v[2] += dz * J * r.im[0];
    let wx = (ry * dz - rz * dy) * k, wy = (rz * dx - rx * dz) * k, wz = (rx * dy - ry * dx) * k; const s = Math.hypot(wx, wy, wz); if (s > 16) { wx *= 16 / s; wy *= 16 / s; wz *= 16 / s; }
    r.w[0] += wx; r.w[1] += wy; r.w[2] += wz; this.pace = Math.max(this.pace, Math.hypot(r.v[0], r.v[2])); this.wake();
  }
}
const tmp = [0, 0, 0], at = [0, 0, 0], FELL = 4; // m/s2
function rotate(q, v, out = [0, 0, 0]) {
  const tx = 2 * (q[1] * v[2] - q[2] * v[1]), ty = 2 * (q[2] * v[0] - q[0] * v[2]), tz = 2 * (q[0] * v[1] - q[1] * v[0]);
  out[0] = v[0] + q[3] * tx + q[1] * tz - q[2] * ty; out[1] = v[1] + q[3] * ty + q[2] * tx - q[0] * tz; out[2] = v[2] + q[3] * tz + q[0] * ty - q[1] * tx;
  return out;
}

// Jacobi: eigenvalues in growing order and their unit vectors.
function eigen(M) {
  const a = M.map((r) => r.slice()), v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
  for (let it = 0; it < 24; it++) {
    let p = 0, q = 1; if (Math.abs(a[0][2]) > Math.abs(a[p][q])) { p = 0; q = 2; } if (Math.abs(a[1][2]) > Math.abs(a[p][q])) { p = 1; q = 2; }
    if (Math.abs(a[p][q]) < 1e-14) break;
    const th = (a[q][q] - a[p][p]) / (2 * a[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
    for (let k = 0; k < 3; k++) { const x = a[k][p], y = a[k][q]; a[k][p] = c * x - s * y; a[k][q] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = a[p][k], y = a[q][k]; a[p][k] = c * x - s * y; a[q][k] = s * x + c * y; }
    for (let k = 0; k < 3; k++) { const x = v[k][p], y = v[k][q]; v[k][p] = c * x - s * y; v[k][q] = s * x + c * y; }
  }
  const o = [0, 1, 2].sort((i, j) => a[i][i] - a[j][j]);
  return { val: o.map((i) => a[i][i]), vec: o.map((i) => [v[0][i], v[1][i], v[2][i]]) };
}

// Ready-made shapes, in the local space of the thing (blade towards +Y, origin at the grip).
// def: an entry of weapons.json. A fifth number is the weight of the sphere.
const HAFTED = { fourche: [2.3, 0.05, 1.3], beche: [2.6, 0.07, 2], gourdin: [2.4, 0.055, 3.4], faux: [2.4, 0.03, 1.4], serpe: [0.7, 0.02, 1.2], planche: [2.6, 0.05, 3], porte: [3.4, 0.08, 3], banc: [3.8, 0.07, 3.2], pince: [0.8, 0.03, 1.2], burin: [0.5, 0.015, 1.1] };      // kilos, half width of what is at the end, and its weight against the haft
export const WOODEN = new Set(['gourdin', 'planche', 'porte', 'banc']);                                                // no iron at the end of it
export function weaponShape(id, def = {}) {
  const [y0, y1] = def.blade || [0.12, 0.82], end = -Math.max(0.08, (def.length ?? y1 + 0.2) - y1);
  if (id === 'lance') return { spheres: [[0, end, 0, 0.018, 1], [0, y1, 0, 0.012, 0.8], [0, y0, 0, 0.03, 0.9], [0, (end + y0) / 2, 0, 0.018, 1.4]], mass: 2.2, mat: 'wood', what: 'weapon' };
  if (HAFTED[id]) { const [mass, w, k] = HAFTED[id], x = id === 'serpe' ? 0.1 : w; return { spheres: [[0, end, 0, 0.018, 0.8], [0, (end + y0) / 2, 0, 0.018, 1], [-w * 0.6, y0, 0, 0.018, 0.3 * k], [x, (y0 + y1) / 2, 0, 0.02, 0.4 * k], [0, y1, 0, 0.016, 0.4 * k]], mass, mat: 'wood', what: 'weapon' }; }
  if (id === 'hache' || id === 'hachette') { const k = id === 'hache' ? 1 : 0.7; return { spheres: [[0, end, 0, 0.02, 0.5], [0.13 * k, y1 - 0.06 * k, 0, 0.014, 1], [0.12 * k, y0 + 0.02, 0, 0.014, 0.8], [-0.03, y1 - 0.03, 0, 0.03, 1]], mass: 2.6 * k, mat: 'metal', what: 'weapon' }; }
  const g = id === 'dague' ? 0.05 : 0.1;
  return { spheres: [[0, end, 0, 0.022, 0.55], [g, y0 - 0.02, 0, 0.014, 0.35], [-g, y0 - 0.02, 0, 0.014, 0.35], [0, y1, 0, 0.009, 0.3], [0, (y0 + y1) / 2, 0, 0.012, 0.75]], mass: id === 'dague' ? 0.6 : 1.5, mat: 'metal', what: 'weapon' };
}
// What is beyond the break, `y` metres from the grip.
export function splitShape(id, def, y) {
  const [y0, y1] = def.blade, w = HAFTED[id]?.[1] || 0.03, m = y0 > y + 0.05 ? y0 : (y + y1) / 2;
  return { spheres: [[0, y + 0.02, 0, 0.018, 0.5], [w, m, 0, 0.018, 0.8], [-w, m, 0, 0.018, 0.8], [0, y1, 0, 0.016, 0.8]], mass: (HAFTED[id]?.[0] || 1.4) * 0.45, mat: WOODEN.has(id) ? 'wood' : 'metal', what: 'weapon' };
}
// A severed part from its capsules: [{a:[x,y,z], b:[x,y,z], r}] already in the local space of the piece.
export function limbShape(caps, { mass = 4, mat = 'flesh', what = 'limb' } = {}) {
  const spheres = [], limb = what === 'limb';
  for (const { a, b, r } of caps) {
    const L = Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), R = r * 0.92, w = (L + 1.33 * r) * r ** 1.4; // clothes make a thigh look heavier than it is
    const put = (t, k) => spheres.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t, R, limb ? w * k : R ** 3]);
    if (L < 0.02) put(0, 1); else if (!limb || L < 3 * r) { put(0, 0.5); put(1, 0.5); } else { put(0, 1 / 6); put(1, 1 / 6); put(0.5, 2 / 3); } // a bone weighs along its whole length
  }
  if (what === 'head' && caps.length) { const { a, b, r } = caps[0]; spheres.unshift([a[0] * 0.6 + b[0] * 0.4, a[1] * 0.6 + b[1] * 0.4, a[2] * 0.6 + b[2] * 0.4 + r * 0.5, r * 0.62, r ** 3 * 0.15]); } // the face: a head wobbles and settles on a cheek, it is no ball
  return { spheres: spheres.slice(0, 12), mass, mat, what };
}
