import { MODE } from './batch.js';
import { CELL } from './atlas.js';
import { J } from '../../anim/skeleton.js';
import { clamp, lerp } from '../../core/mathx.js';

// What is seen of the rest of black magic (game/darker.js). Methods of Black (black.js): B is the batch, v what is kept for one work, v.fires its flames. The black fire itself is in flames.js: only its torn edge is seen.
const xyz = () => ({ x: 0, y: 0, z: 0 }), P = xyz(), Q = xyz(), A = xyz(), C = xyz(), R = Math.random, FROST = [0.62, 0.66, 0.66], BARE = [0.62, 0.57, 0.46];
const h1 = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 4375.85; return v - Math.floor(v); };
const at = (p, j, o) => { o.x = p[j * 3]; o.y = p[j * 3 + 1]; o.z = p[j * 3 + 2]; return o; };
const EDGES = 9;                                                // flames along a blade
const WHERE = [J.Spine01, J.Head, J.LeftLeg, J.RightForeArm];   // where somebody burns
// Somebody drawn with what is left of him: from one joint to another, how thick at both ends, in metres
const LIMBS = [[J.Hips, J.Spine01, 0.27, 0.31], [J.Spine01, J.neck, 0.33, 0.20], [J.neck, J.Head, 0.13, 0.17], [J.Head, J.head_end, 0.21, 0.17], [J.LeftArm, J.RightArm, 0.15, 0.15], [J.LeftArm, J.LeftForeArm, 0.12, 0.09], [J.LeftForeArm, J.LeftHand, 0.09, 0.06], [J.RightArm, J.RightForeArm, 0.12, 0.09], [J.RightForeArm, J.RightHand, 0.09, 0.06], [J.LeftUpLeg, J.LeftLeg, 0.17, 0.12], [J.LeftLeg, J.LeftFoot, 0.12, 0.08], [J.RightUpLeg, J.RightLeg, 0.17, 0.12], [J.RightLeg, J.RightFoot, 0.12, 0.08]];

const HEAD = [0.13, 0.18, 0.19, 0.13];                         // from the chin up

export const MORE = {
  // The same as ink (black.js), with an edge that does not jump from one stretch to the next: for what has a shape one has to know. Thick at a, thick at b, in short steps.
  _limb(B, a, b, wa, wb, edge = 0.022) {
    const n = Math.max(2, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) / 0.055)), dx = (b.x - a.x) / n, dy = (b.y - a.y) / n, dz = (b.z - a.z) / n;
    for (let i = 0; i < n; i++) { const x = a.x + dx * i, y = a.y + dy * i, z = a.z + dz * i, w = lerp(wa, wb, (i + 0.5) / n); B.put(x, y, z, w + edge, x + dx, y + dy, z + dz, MODE.STREAK, BARE[0], BARE[1], BARE[2], 1, CELL.soft ?? CELL.square, 1.9, 0, 0.5); this.late.push(x, y, z, x + dx, y + dy, z + dz, w); }
  },
  // One flame more of this work, or the one that is there. Its size follows k.
  _fire(v, i, x, y, z, size, kind) { const l = (v.fires ||= []), f = (l[i] ||= this.flames.add(x, y, z, size, kind, 7 + i * 3 + ((v.seed * 10) | 0))); f.x = x; f.y = y; f.z = z; f.size = size; return f; },
  _out(v) { for (const f of v.fires || []) f.remove(); v.fires = null; },
  // From the guard to the point, each of them leaning up on its own.
  flame(B, v) {
    const { w } = v, b = w.who.body; if (w.over || !b) { this._out(v); return false; } const e = b.blade, on = e?.on; if (!on) b.hand?.(A, 'R');
    for (let i = 0; i < EDGES; i++) { const u = (i + 0.35) / EDGES, x = on ? lerp(e.ax, e.bx, u) : A.x, y = on ? lerp(e.ay, e.by, u) : A.y, z = on ? lerp(e.az, e.bz, u) : A.z; this._fire(v, i, x, y - 0.02, z, Math.max(0.01, w.k * (on ? 0.5 + 0.75 * h1(i * 1.7 + v.seed) : 0.5)), 'blackedge'); }
    return true;
  },
  burning(B, v) {
    const { w } = v, e = w.target, p = e.body?.pos, big = w.big ? 1.6 : 1; if (w.over) { this._out(v); return false; } if (!p) return true;
    for (let i = 0; i < WHERE.length; i++) { at(p, WHERE[i], P); this._fire(v, i, P.x, Math.max(0.02, P.y - (i ? 0.1 : 0.35)), P.z + 0.04, Math.max(0.01, w.k * big * (i ? 0.38 : 0.5)), 'black'); }
    return true;
  },
  // The wave is in the picture itself (post.js, heaves). Here is what lay on the ground, and goes with it.
  wave(B, v) {
    const { w } = v; if (w.over) return false; const g = (v.g ||= Array.from({ length: 90 }, () => ({ a: R() * 6.283, s: 0.72 + 0.32 * R(), l: 0.12 + 0.35 * R(), y: 0.03 + 0.5 * R() ** 3, k: 0.5 + 0.6 * R() })));
    for (const o of g) { const c = Math.cos(o.a), s = Math.sin(o.a), r = w.r * o.s, q = r + o.l; B.put(w.x + c * r, o.y, w.z + s * r, 0.018, w.x + c * q, o.y, w.z + s * q, MODE.STREAK, 0.5 * o.k, 0.5 * o.k, 0.46 * o.k, clamp(1.6 - w.t * 3.6), CELL.square, 1.6, 0, 0.5); }
    return true;
  },
  // A shape without anybody in it. tear: 0 whole, 1 in pieces.
  _shape(B, v, p, k, tear, time) {
    if (!p || k <= 0) return;
    if (tear <= 0) LIMBS.forEach(([a, b, wa, wb], n) => { if (h1(n * 1.9 + v.seed) > k * 1.05) return; at(p, a, P); at(p, b, Q); const s = 0.012 * Math.sin(time * 4 + n); P.x += s; Q.x += s; if (n === 3) { for (let i = 0; i < 4; i++) { A.x = P.x; A.z = P.z; C.x = P.x; C.z = P.z; A.y = P.y - 0.04 + i * 0.062; C.y = A.y + 0.062; this._limb(B, A, C, HEAD[i], HEAD[i]); } } else this._limb(B, P, Q, wa, wb); });
    else LIMBS.forEach(([a, b, wa, wb], n) => {                              // torn: it goes off in small pieces, like burnt cloth
      at(p, a, P); at(p, b, Q); const N = Math.max(2, Math.ceil(Math.hypot(Q.x - P.x, Q.y - P.y, Q.z - P.z) / 0.07));
      for (let i = 0; i < N; i++) for (let m = -1; m < 2; m++) {
        const id = n * 31 + i * 3 + m + v.seed, w = lerp(wa, wb, i / N), s = h1(id), late = clamp(tear * 1.7 - 0.7 * s), an = h1(id * 3.3) * 6.283, off = late * (0.12 + 0.75 * h1(id * 5.1)), u = (i + 0.5) / N; if (late >= 1) continue;
        const big = (0.30 * w + 0.016) * (1 - late * late), l = 0.05 * (1 - 0.6 * late); A.x = lerp(P.x, Q.x, u) + m * w * 0.31 + Math.cos(an) * off; A.y = lerp(P.y, Q.y, u) + off * (0.35 + 0.6 * s); A.z = lerp(P.z, Q.z, u) + Math.sin(an) * off * 0.6;
        C.x = A.x + Math.cos(an * 3) * l; C.y = A.y + l; C.z = A.z; this._limb(B, A, C, big, big * 0.5, 0.010);
      }
    });
    this.flush(B);
  },
  // He was there: his outline stays for as long as it takes to look twice, and comes apart.
  step(B, v, dt, time) { const { w } = v; if (w.over) return false; this._shape(B, v, w.shape, w.k, 1 - w.k, time); return true; },
  double(B, v, dt, time) { const { w } = v; if (w.over) return false; this._shape(B, v, w.shape, w.k, w.torn > 0 ? clamp(w.torn / 0.5) : 0, time); return true; },
  // It comes along his arm in threads of frost, from the other one to him. What is cold keeps some of it.
  leech(B, v, dt, time) {
    const { w } = v, { a, b } = w; if (w.over) return false; const L = Math.hypot(b.x - a.x, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L;
    if (w.k > 0) for (let i = 0; i < 46; i++) { const s = h1(i + v.seed), u = 1 - ((time * (1.1 + s) + s * 7) % 1), q = Math.max(0, u - 0.07), wide = 0.05 + 0.26 * u, o = (h1(i * 3 + v.seed) - 0.5) * 2 * wide, h = (h1(i * 7 + v.seed) - 0.5) * wide * 2, t = 0.6 + 0.6 * s, m = 1 - 0.07 / Math.max(u, 0.07); B.put(lerp(a.x, b.x, u) + nx * o, lerp(a.y, b.y, u) + h, lerp(a.z, b.z, u) + nz * o, 0.017, lerp(a.x, b.x, q) + nx * o * m, lerp(a.y, b.y, q) + h * m, lerp(a.z, b.z, q) + nz * o * m, MODE.STREAK, FROST[0] * t, FROST[1] * t, FROST[2] * t, w.k, CELL.square, 1.8, 0, 0.5); }
    const p = w.target.body?.pos; if (p && w.cold > 0) for (let i = 0; i < 40; i++) { const [j, k, wa] = LIMBS[i % LIMBS.length], u = h1(i * 2.3 + v.seed), an = h1(i * 5.1) * 6.283; if (h1(i * 1.7) > w.cold) continue; at(p, j, P); at(p, k, Q); const x = lerp(P.x, Q.x, u) + Math.cos(an) * wa * 0.45, y = lerp(P.y, Q.y, u) + 0.04 * (h1(i * 9) - 0.5), z = lerp(P.z, Q.z, u) + 0.12; B.put(x, y, z, 1 + (i % 4 === 0), 0, 0, 0.2, MODE.PIXEL, FROST[0], FROST[1], FROST[2], 1, CELL.square, 0, 0, 0.5); }
    return true;
  },
  // Slack from one chest to the next, and stretched when one of them is opened.
  knot(B, v, dt, time) {
    const { w } = v; if (w.over) return false; const l = w.held.filter((e) => e.body?.pos), n = l.length, N = 12;
    for (let i = 0; i < (n > 2 ? 3 : n - 1); i++) {
      const p = l[i].body.pos, q = l[(i + 1) % n].body.pos; at(p, J.Spine01, A); at(q, J.Spine01, C); const L = Math.hypot(C.x - A.x, C.z - A.z), sag = (0.10 + 0.05 * L) * (1 - w.beat), hum = 0.035 * w.beat, pt = (u, o) => { const s = Math.sin(Math.PI * u); o.x = lerp(A.x, C.x, u) + s * hum * Math.sin(time * 90 + u * 20); o.y = lerp(A.y, C.y, u) - s * sag + 0.02 * Math.sin(time * 2.3 + u * 9 + i); o.z = lerp(A.z, C.z, u); };
      for (let j = 0; j < N * w.k; j++) { pt(j / N, P); pt(Math.min(1, (j + 1) / N), Q); this.ink(B, P, Q, 0.028 + 0.02 * w.beat, i * 20 + j + v.seed); }
    }
    this.flush(B); return true;
  },
  // Arms out of the ground: round the legs of those they have, and elsewhere looking for some.
  hands(B, v, dt, time) {
    const { w } = v; if (w.over) return false; let n = 0;
    const arm = (x, z, tx, ty, tz, s, open) => {
      const K = 5, bend = 0.12 * (h1(s) - 0.5), pt = (u, o) => { o.x = lerp(x, tx, u) + Math.sin(u * 3.14) * bend + 0.03 * u * Math.sin(time * 2.1 + s * 9); o.y = ty * (1 - (1 - u) ** 1.6); o.z = lerp(z, tz, u * u) + Math.sin(u * 3.14) * bend * 0.6; };
      for (let i = 0; i < K; i++) { pt(i / K, P); pt((i + 1) / K, Q); this._limb(B, P, Q, 0.088 - 0.034 * (i / K), 0.088 - 0.034 * ((i + 1) / K)); } const hx = Q.x, hy = Q.y, hz = Q.z;
      for (let f = 0; f < 5; f++) { const a = (f - 2) * (0.30 + 0.12 * open) + 0.15 * Math.sin(time * 3 + s * 5 + f), len = (f ? 0.115 : 0.08) * (0.8 + 0.2 * open), dir = tx > x ? 1 : -1, fx = open > 0.5 ? Math.sin(a) : dir * Math.cos(a) * 0.9, fy = open > 0.5 ? Math.cos(a) : Math.sin(a) * 0.7 + 0.1; P.x = hx; P.y = hy; P.z = hz + 0.01; Q.x = hx + fx * len; Q.y = hy + fy * len; Q.z = hz + 0.03; this._limb(B, P, Q, 0.030, 0.024, 0.014); A.x = Q.x; A.y = Q.y; A.z = Q.z; Q.x += fx * len * 0.5; Q.y += (fy - (open > 0.5 ? 0.5 : 0)) * len * 0.6; this._limb(B, A, Q, 0.024, 0.014, 0.012); }
    };
    for (const e of w.held) { const p = e.body?.pos; if (!p || !e.alive || !(e.nailed > 0)) continue; for (let i = 0; i < 3 && n < 12; i++, n++) { const s = h1(n * 3.7 + v.seed), a = s * 6.283, j = i % 2 ? J.LeftLeg : J.RightLeg; at(p, j, C); const up = C.y * (0.55 + 0.5 * h1(n + v.seed)) * w.k; arm(e.x + Math.cos(a) * 0.42, e.z + Math.sin(a) * 0.30 + 0.1, C.x + Math.cos(a) * 0.08, up, C.z + 0.08, s, 0); } }
    w.spots.forEach(({ x, z, s }) => { const late = clamp(w.k * 1.5 - s * 0.5); if (late > 0.05) arm(x, z, x + 0.12 * Math.sin(time * 1.3 + s * 20), (0.38 + 0.34 * s) * late, z, s + x, 1); });
    this.flush(B); return true;
  },
};
