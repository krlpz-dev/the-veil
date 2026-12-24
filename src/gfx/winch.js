import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { makeRng } from '../core/rng.js';
import { Ropes } from './ropes.js';

// A windlass at the edge of a cliff: two pairs of crossed legs, a drum between them with the rope wound on it, two bars through each end of it to turn it by. The rope goes over a log at the edge and down.
//   x, z   the middle of it. u: where the rope leaves, level, one metre long. edge: where it goes over. hang: what it holds is under that. material: what small things are painted with (small.js)
export const AXLE = 0.86;                                                             // metres above the ground
const HALF = 0.5, DRUM = 0.15, COIL = 0.21, LEG = 0.045, SPIKE = 0.47, LIP = 0.09, WINDS = 9;      // metres: from its middle to the legs, how thick the drum is and what is wound on it, the legs, the bars, the log at the edge; turns of rope one sees
const WOOD = [0.082, 0.064, 0.05], DARK = [0.045, 0.037, 0.032], HEMP = [0.17, 0.125, 0.077], LINE = [0.3, 0.23, 0.145], WORN = [0.42, 0.33, 0.21];
const FRAYS = 7, LIMP = 0.55;                                                              // threads that stand off the rope when it is nearly gone; metres of it that are left when it is
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a) => { const l = Math.hypot(...a) || 1; return a.map((v) => v / l); };

export class Winch {
  constructor(scene, material, { x, z, u, edge, hang }, seed = 1) {
    const r = makeRng(seed), [ux, uz] = u, vx = -uz, vz = ux; this.scene = scene; this.u = u; this.x = x; this.z = z; this.edge = edge; this.hang = hang; this.turn = 0; this.wear = 0; this.broken = false;
    const still = [[], [], []], turns = [[], [], []], at = (o, y, v) => [x + ux * o + vx * v, y, z + uz * o + vz * v];
    const log = ([pos, nor, col], a, b, thick, c, n = 6, end = thick) => {
      const d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), p = unit(cross(d, Math.abs(d[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), q = cross(d, p), dir = (k) => { const w = (k / n) * 6.2832, s = Math.sin(w), t = Math.cos(w); return [0, 1, 2].map((i) => p[i] * t + q[i] * s); }, on = (e, f, m) => e.map((v, i) => v + f[i] * m);
      const tri = (l, m, t) => { for (const v of l) { pos.push(...v); nor.push(...m); col.push(c[0] * t, c[1] * t, c[2] * t); } };
      for (let k = 0; k < n; k++) { const e = dir(k), f = dir(k + 1), m = unit([0, 1, 2].map((i) => e[i] + f[i])), t = 0.82 + 0.36 * r.next(), A = on(a, e, thick), B = on(a, f, thick), C = on(b, f, end), D = on(b, e, end); tri([A, B, C, A, C, D], m, t); tri([a, B, A], d.map((v) => -v), 0.8 * t); tri([b, D, C], d, 0.9 * t); }
    };
    for (const s of [-1, 1]) {
      for (const k of [-1, 1]) log(still, at(k * 0.42, -0.02, s * (HALF + 0.05)), at(-k * 0.13, AXLE + 0.27, s * HALF), LEG * 1.15, WOOD, 5, LEG);
      log(still, at(-0.36, 0.17, s * (HALF + 0.07)), at(0.36, 0.17, s * (HALF + 0.07)), LEG * 0.8, DARK, 5);
    }
    for (const o of [-0.3, 0.3]) log(still, at(o, 0.24, -HALF - 0.16), at(o, 0.24, HALF + 0.16), LEG * 0.8, WOOD, 5);
    log(still, [edge.x - ux * 0.12 - vx * 0.42, LIP - 0.02, edge.z - uz * 0.12 - vz * 0.42], [edge.x - ux * 0.12 + vx * 0.42, LIP - 0.02, edge.z - uz * 0.12 + vz * 0.42], LIP, DARK, 7);
    // what turns: round the axle, as if that went through (0, 0, 0)
    const on = (o, y, v) => [ux * o + vx * v, y, uz * o + vz * v]; log(turns, on(0, 0, -HALF - 0.2), on(0, 0, HALF + 0.2), 0.05, DARK, 6); log(turns, on(0, 0, -HALF + 0.08), on(0, 0, HALF - 0.08), DRUM, WOOD, 8);
    for (let i = 0; i < WINDS; i++) { const a = -0.3 + (0.6 * i) / WINDS, b = a + 0.6 / WINDS; log(turns, on(0, 0, a), on(0, 0, (a + b) / 2), COIL * 0.9, HEMP, 8, COIL); log(turns, on(0, 0, (a + b) / 2), on(0, 0, b), COIL, HEMP.map((q) => q * 0.72), 8, COIL * 0.9); }
    for (const s of [-1, 1]) for (const k of [0, 1]) { const a = k * 1.5708 + (s > 0 ? 0.785 : 0), c = Math.cos(a) * SPIKE, h = Math.sin(a) * SPIKE; log(turns, on(-c, -h, s * (HALF - 0.12)), on(c, h, s * (HALF - 0.12)), 0.026, WOOD, 5); }
    const mesh = ([pos, nor, col]) => { const g = new BufferGeometry(); for (const [n, l, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', new Float32Array((pos.length / 3) * 2), 2]]) g.setAttribute(n, new BufferAttribute(new Float32Array(l), k)); const m = new Mesh(g, material); m.frustumCulled = false; m.matrixAutoUpdate = false; scene.add(m); return m; };
    this.legs = mesh(still); this.drum = mesh(turns); this.rope = new Ropes(scene, material, 1, -99, LINE); this.frays = new Ropes(scene, material, FRAYS, -99, WORN); this.lays();
  }
  // a: how far it has turned, radians. low: metres from the edge down to what hangs there. wear: 0 to 1.
  sets(a, low, wear) { this.turn = a; this.low = low; this.wear = wear; this.lays(); }
  snaps() { this.broken = true; this.lays(); }
  lays() {
    const { x, z, u: [ux, uz], edge, hang, turn, low = 9, wear } = this, vx = -uz, vz = ux, c = Math.cos(turn), s = Math.sin(turn);
    // round the axle v: what is towards the sea goes down on the far side as it lets go, and comes back over the top as it winds
    const k = 1 - c, w = [vx, 0, vz], m = [c + k * w[0] * w[0], -w[2] * s, k * w[0] * w[2], w[2] * s, c, -w[0] * s, k * w[0] * w[2], w[0] * s, c + k * w[2] * w[2]]; this.drum.matrix.set(m[0], m[1], m[2], x, m[3], m[4], m[5], AXLE, m[6], m[7], m[8], z, 0, 0, 0, 1); this.drum.matrixWorldNeedsUpdate = true;
    const from = [x + ux * 0.05, AXLE + COIL, z + uz * 0.05], lip = [edge.x - ux * 0.1, LIP * 2, edge.z - uz * 0.1], over = [edge.x + ux * 0.1, LIP, edge.z + uz * 0.1]; if (this.broken) this.rope.lay(0, [from, [x + ux * (COIL + 0.05), AXLE - 0.05, z + uz * (COIL + 0.05)], [x + ux * (COIL + 0.09), AXLE - LIMP, z + uz * (COIL + 0.09)]], 0); else this.rope.lay(0, [from, lip, over, [hang.x, -low, hang.z]], 0.015); this.rope.sent();
    const n = this.broken ? 3 : Math.round(FRAYS * Math.max(0, wear - 0.2) * 1.25); for (let i = 0; i < FRAYS; i++) {
      if (i >= n) { this.frays.lay(i, [[x, -60, z], [x, -60.01, z]], 0); continue; } const q = this.broken ? 1 : 0.5 + 0.38 * ((i * 0.618) % 1), a = i * 2.4, l = 0.09 + 0.09 * ((i * 0.37) % 1), p = this.broken ? [x + ux * (COIL + 0.09), AXLE - LIMP + 0.02, z + uz * (COIL + 0.09)] : from.map((v, j) => v + (lip[j] - v) * q);
      this.frays.lay(i, [p, [p[0] + vx * Math.cos(a) * l * 0.7 - ux * 0.03, p[1] + Math.sin(a) * l * 0.6 + 0.02, p[2] + vz * Math.cos(a) * l * 0.7 - uz * 0.03], [p[0] + vx * Math.cos(a) * l, p[1] + Math.sin(a) * l - 0.05, p[2] + vz * Math.cos(a) * l]], 0);
    } this.frays.sent();
  }
  remove() { for (const m of [this.legs, this.drum]) { this.scene.remove(m); m.geometry.dispose(); } this.rope.remove(); this.frays.remove(); }
}
