import { BufferAttribute, BufferGeometry, Mesh } from 'three';
import { makeRng } from '../core/rng.js';
import { Ropes } from './ropes.js';

// A bridge of boards over a gulf, with a post at each corner and two ropes to hold on to. Its near end is made fast to two posts: when those are cut it swings down, tears itself away from the other side, and is gone.
//   x, a, b, w   its middle, where it begins (towards the lens) and where it ends, half its width. material: what small things are painted with (small.js)
const BOARD = 0.27, GAP = 0.035, THICK = 0.075, SHORT = 0.16, GONE = 0.06;             // metres: how deep a board is, what is left between two of them, how much shorter some of them are; how many of them are missing
const POST = 1.02, HAND = 0.86, SAG = 0.13, SPANS = 4, OUT = 0.12;                    // metres: the posts, the ropes; in how many parts each rope hangs; how far outside the boards
const WOOD = [0.125, 0.1, 0.08], WET = [0.05, 0.042, 0.038], SWING = 2.6, HANGS = 1.5;   // how fast it goes down, and how far, in radians
const TEARS = 0.95, FALLS = 7, DEEP = 9;                                              // radians at which the other end gives way too; metres a second, each second; metres until one does not see it any more
export class Deck {
  constructor(scene, material, { x, a, b, w }, seed = 1, bare = false) {
    const r = makeRng(seed), pos = [], nor = [], col = [], out = OUT + w; this.scene = scene; this.x = x; this.a = a; this.b = b; this.out = out;
    const box = (cx, cy, cz, hx, hy, hz, c, yaw = 0, roll = 0) => {
      const s = Math.sin(yaw), k = Math.cos(yaw), at = (u, v, q) => { const X = u * hx, Z = q * hz; return [cx + X * k + Z * s, cy + v * hy + X * roll, cz - X * s + Z * k]; };
      const face = (p, n, f) => { const N = [n[0] * k + n[2] * s, n[1], -n[0] * s + n[2] * k]; for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(...at(...p[i])); nor.push(...N); const t = f * (0.88 + 0.24 * r.next()); col.push(c[0] * t, c[1] * t, c[2] * t); } };
      face([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], [0, 1, 0], 1); face([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 0, 1], 0.55); face([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], [1, 0, 0], 0.6); face([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], [-1, 0, 0], 0.6);
    };
    for (const k of [-1, 1]) box(x + k * w * 0.72, -THICK * 1.9, (a + b) / 2, 0.07, 0.08, (a - b) / 2 + 0.35, WET);                                  // the two beams under it
    for (let z = a + 0.3, n = 0; z > b - 0.3; z -= BOARD + GAP, n++) {
      if (n > 3 && z < a - 1 && z > b + 1 && r.chance(GONE)) continue; const t = 0.62 + 0.55 * r.next(), c = WOOD.map((v, i) => v * t + WET[i] * (1 - t) * 0.5), l = w - (r.chance(0.3) ? r.range(0.4, 1) * SHORT : 0);
      box(x + r.range(-0.05, 0.05), -THICK / 2 + r.range(-0.012, 0), z, l, THICK / 2, BOARD / 2, c, r.range(-0.018, 0.018), r.range(-0.008, 0.008));
    }
    const g = (this.g = new BufferGeometry()); for (const [n, l, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', new Float32Array((pos.length / 3) * 2), 2]]) g.setAttribute(n, new BufferAttribute(new Float32Array(l), k));
    this.mesh = new Mesh(g, material); this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; scene.add(this.mesh);
    pos.length = nor.length = col.length = 0; this.bare = bare; for (const s of bare ? [] : [-1, 1]) for (const z of [a + 0.25, b - 0.25]) box(x + s * out, POST / 2 - 0.05, z, 0.075, POST / 2 + 0.05, 0.075, WOOD, r.range(-0.2, 0.2), 0);
    const p = (this.p = new BufferGeometry()); for (const [n, l, k] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['uv', new Float32Array((pos.length / 3) * 2), 2]]) p.setAttribute(n, new BufferAttribute(new Float32Array(l), k));
    this.posts = new Mesh(p, material); this.posts.matrixAutoUpdate = false; scene.add(this.posts); this.ropes = new Ropes(scene, material, SPANS * 2, -99); this.turn = 0; this.v = 0; this.falls = false; this.lays();
  }
  // Where a point of it is, z metres along and y above the boards, when it hangs.
  at(y, z) { const s = Math.sin(this.turn), c = Math.cos(this.turn), d = z - this.b; return [y * c - d * s - (this.low || 0), this.b + d * c + y * s]; }
  lays() {
    if (this.bare) return;                                                  // only boards, from one edge to the other: nothing to hold on to
    const L = this.a + 0.25 - (this.b - 0.25); for (const [j, s] of [[0, -1], [1, 1]]) for (let i = 0; i < SPANS; i++) { const e = (k) => { const z = this.b - 0.25 + (L * k) / SPANS, [y, q] = this.turn ? this.at(HAND * Math.max(0.2, 1 - this.turn * 0.4), z) : [HAND, z]; return [this.x + s * this.out, y, q]; }; this.ropes.lay(j * SPANS + i, [e(i), e(i + 1)], SAG * (1 + (i % 2) * 0.4)); } this.ropes.sent();
  }
  cut() { this.falls = true; }
  step(dt) {
    if (!this.falls || this.low > DEEP) return; this.v += SWING * Math.cos(this.turn) * dt + 0.4 * dt; this.turn = Math.min(HANGS, this.turn + this.v * dt); if (this.turn > TEARS) { this.drop = (this.drop || 0) + FALLS * dt; this.low = (this.low || 0) + this.drop * dt; } const s = Math.sin(this.turn), c = Math.cos(this.turn), { b, low = 0 } = this;
    if (low > DEEP) { this.mesh.visible = this.ropes.mesh.visible = false; return; } this.mesh.matrix.set(1, 0, 0, 0, 0, c, -s, s * b - low, 0, s, c, b - c * b, 0, 0, 0, 1); this.mesh.matrixWorldNeedsUpdate = true; this.lays();
  }
  down() { this.falls = true; this.low = DEEP + 1; this.mesh.visible = this.ropes.mesh.visible = false; }
  remove() { for (const m of [this.mesh, this.posts]) this.scene.remove(m); this.g.dispose(); this.p.dispose(); this.ropes.remove(); }
}
