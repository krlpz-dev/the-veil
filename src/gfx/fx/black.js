import { MODE } from './batch.js';
import { CELL } from './atlas.js';
import { J } from '../../anim/skeleton.js';
import { lightUniforms } from './lighting.js';
import { clamp, lerp } from '../../core/mathx.js';
import { MORE } from './blacker.js';
import { DOOM } from './doom.js';

// What is seen of black magic once it has left the hand: it reads the numbers that each work keeps (game/works.js). Nothing in here gives light.
// What is black cannot be seen in the night. Wherever it touches the picture, the picture is torn, and it is the bare fibre of it, one or two dots wide, that draws the shape.
const BARE = [0.62, 0.57, 0.46], ASH = [0.50, 0.50, 0.46], R = Math.random;
const N = 30, LOOPS = 3, ROUND = 16, GRAINS = 150, LINES = 7;
const xyz = () => ({ x: 0, y: 0, z: 0 }), P = xyz(), Q = xyz(), A = xyz(), C = xyz(), D = xyz(), E = xyz();
const unit = (x, y, z, o) => { const l = Math.hypot(x, y, z) || 1; o.x = x / l; o.y = y / l; o.z = z / l; return o; };
const h1 = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 4375.85; return v - Math.floor(v); };

export class Black {
  constructor() { this.list = []; this.late = []; this.pits = lightUniforms.uPit.value; }
  add(w) { if (!w || !this[w.id]) return; const v = { w, t: 0, seed: R() * 50, dead: 0 }; if (w.id === 'noon') v.pit = this.pits.find((p) => !this.list.some((o) => o.pit === p)) || this.pits[0]; this.list.push(v); }
  clear() { for (const v of this.list) for (const f of v.fires || []) f.remove(); this.list.length = 0; for (const p of this.pits) p.z = 0; }
  draw(B, dt, time) {
    for (let i = this.list.length - 1; i >= 0; i--) { const v = this.list[i]; v.t += dt; if (v.w.over) v.dead += dt; if (this[v.w.id](B, v, dt, time) === false) { if (v.pit) v.pit.z = 0; this.list.splice(i, 1); } }
  }
  // One stretch of something black, as wide as w metres, and here and there the picture torn on both sides of it. n: which stretch it is, so that it is always torn in the same places.
  ink(B, a, b, w, n = 0) {
    const g = 0.020 + 0.045 * Math.max(0, h1(n * 1.37) - 0.35); B.put(a.x, a.y, a.z, w + g, b.x, b.y, b.z, MODE.STREAK, BARE[0], BARE[1], BARE[2], 1, CELL.square, 1.9, 0, 0.5);
    this.late.push(a.x, a.y, a.z, b.x, b.y, b.z, w);
  }
  // What is black goes over every torn edge.
  flush(B) { const l = this.late; for (let i = 0; i < l.length; i += 7) B.put(l[i], l[i + 1], l[i + 2], l[i + 6], l[i + 3], l[i + 4], l[i + 5], MODE.STREAK, 0, 0, 0, 1, CELL.square, 0, 0, 0.5); l.length = 0; }

  // ---- the thread: slack, then stretched, then on the ground, in pieces
  thread(B, v, dt, time) {
    const { w } = v, { a, b } = w, L = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, nx = -(b.z - a.z) / L, nz = (b.x - a.x) / L, slack = 1 - w.taut, hum = w.taut >= 1 ? Math.exp(-(w.t - 0.17) * 7) * 0.05 : 0, f = (v.f ||= new Float32Array((N + 1) * 3)), late = w.loose;
    for (let i = 0; i <= N; i++) {
      const u = (i / N) * w.out, o = i * 3, body = Math.sin(Math.PI * Math.min(1, u / Math.max(w.out, 0.01)));
      if (late <= 0) {
        const wave = (Math.sin(u * 11 - w.t * 46 + v.seed) * 0.17 + Math.sin(u * 23 + w.t * 31) * 0.07) * slack * body + hum * Math.sin(time * 190) * body;
        f[o] = lerp(a.x, b.x, u) + nx * wave; f[o + 1] = lerp(a.y, b.y, u) - slack * 0.05 * L * body + wave * 0.5; f[o + 2] = lerp(a.z, b.z, u) + nz * wave;
      } else {                                                                 // nobody holds it any more: it comes back a little on itself, and falls
        const s = late * 0.45 - 0.05 * h1(i + v.seed), y0 = f[o + 1]; if (s > 0) { f[o + 1] = Math.max(0.02, y0 - 9 * s * dt - 0.6 * dt); if (f[o + 1] > 0.03) { f[o] += Math.sin(i * 1.7 + v.seed) * 0.5 * dt; f[o + 2] += Math.cos(i * 2.3 + v.seed) * 0.5 * dt; } }
      }
    }
    for (let i = 0; i < N; i++) { if (late > 0.35 && h1(i * 3.1 + v.seed) < (late - 0.35) * 1.6) continue; const o = i * 3; P.x = f[o]; P.y = f[o + 1]; P.z = f[o + 2]; Q.x = f[o + 3]; Q.y = f[o + 4]; Q.z = f[o + 5]; this.ink(B, P, Q, 0.03, i + v.seed); }
    // round his chest, as one ties what has to be carried: it leans with him
    const e = w.target, p = e?.body?.pos; if (w.has && p && late < 0.5 && !e.voided && e.body.ready) {
      const k = e.body.scale || 1, at = (j, o) => { o.x = p[j * 3]; o.y = p[j * 3 + 1]; o.z = p[j * 3 + 2]; return o; }, low = at(J.Spine02, A), top = at(J.neck, C), l = at(J.LeftArm, D), r = at(J.RightArm, E), side = unit(r.x - l.x, r.y - l.y, r.z - l.z, D), ux = top.x - low.x, uy = top.y - low.y, uz = top.z - low.z;
      const f = unit(uy * side.z - uz * side.y, uz * side.x - ux * side.z, ux * side.y - uy * side.x, E), n = clamp((w.t - 0.08) / 0.07) * LOOPS * ROUND;
      const turn = (q, o) => { const g = (q / ROUND) * Math.PI * 2, m = q / (LOOPS * ROUND), h = 0.30 + 0.46 * m + 0.05 * Math.cos(g + 1.1 * Math.floor(q / ROUND)), x = Math.cos(g) * (0.165 + 0.035 * m) * k, z = Math.sin(g) * 0.135 * k; o.x = low.x + ux * h + side.x * x + f.x * z; o.y = low.y + uy * h + side.y * x + f.y * z; o.z = low.z + uz * h + side.z * x + f.z * z; };
      for (let i = 0; i < n; i++) { if (late > 0 && h1(i * 1.9) < late * 2) continue; turn(i, P); turn(i + 1, Q); this.ink(B, P, Q, 0.024, i * 3 + v.seed); }
    }
    this.flush(B); return !w.over;
  }

  // ---- the noon: the hole itself is in the light (gfx/light.js); here is what falls into it
  noon(B, v, dt) {
    const { w } = v, p = v.pit; p.x = w.x; p.y = w.z; p.z = w.over ? 0 : w.r; p.w = v.seed; if (w.over) return false;
    const g = (v.g ||= Array.from({ length: GRAINS }, () => ({ a: R() * 6.283, s: R() * 1.3, v: 0, k: R(), l: R(), w: R() })));
    for (const o of g) {
      o.v += dt * (0.25 + 1.5 * (1 - clamp(o.s / 1.3)) ** 2) * (w.t < 0.5 ? 6 : 1); o.s -= o.v * dt; o.a += dt * 0.05 * (o.k - 0.5); if (o.s < -0.16) { o.s = 0.25 + R() * 1.1; o.v = 0; o.a = R() * 6.283; o.w = 0; } o.w += dt;
      const r = w.r + o.s, r2 = r + 0.03 + o.v * 0.10 + 0.05 * o.l, c = Math.cos(o.a), s = Math.sin(o.a), gone = o.s < 0 ? clamp(1 + o.s / 0.16) : 1, a = clamp(o.w * 3) * gone * clamp(w.open * 1.4); if (a < 0.05) continue; const t = 0.6 + 0.8 * o.k, y = 0.02 + (o.k > 0.8 ? 0.10 * Math.max(0, o.s) : 0);
      B.put(w.x + c * r, y, w.z + s * r, 0.015 + 0.012 * (o.l > 0.7), w.x + c * r2, y, w.z + s * r2, MODE.STREAK, ASH[0] * t, ASH[1] * t, ASH[2] * t, a, CELL.square, 1.6, 0, 0.5);
    }
    return true;
  }

  // ---- struck out: one line after the other, from side to side, down him, the way one does it to a word. What is left of him then is in his own colours (materials.js)
  rubbed(B, v) {
    const { w } = v, b = w.who.body; if (!b?.ready || w.over) return false; const T = 0.05, HOLD = 0.16; if (w.t > LINES * T + HOLD + 0.2) return true;
    const top = b.pos[J.Head * 3 + 1] + 0.14, low = 0.35, x0 = b.pos[0], z0 = b.pos[2]; const at = (i, o) => { const s = i % 2 ? 1 : -1, k = i / LINES; o.x = x0 + s * (0.34 + 0.10 * h1(i + v.seed)); o.y = lerp(top, low, k) + 0.05 * (h1(i * 2 + v.seed) - 0.5); o.z = z0 + 0.36; return o; };
    for (let i = 0; i < LINES; i++) {
      const k = clamp((w.t - i * T) / T); if (k <= 0) break; const out = clamp((w.t - i * T - HOLD) / 0.14); if (out >= 1) continue; at(i, P); at(i + 1, Q); const x = Q.x, y = Q.y, z = Q.z; Q.x = lerp(P.x, x, k); Q.y = lerp(P.y, y, k); Q.z = lerp(P.z, z, k); if (out > 0) { P.x = lerp(P.x, x, out); P.y = lerp(P.y, y, out); P.z = lerp(P.z, z, out); }
      this.ink(B, P, Q, 0.045, i + v.seed);
    }
    this.flush(B); return true;
  }

  // ---- the night he wears is painted with his clothes (materials.js). When something has gone into it, what was in there comes out, a little, on the side it came from
  cloth(B, v, dt) {
    const { w } = v; if (!v.f && w.takes <= 0) {
      const h = w.hand, dx = h.x - w.who.x, dz = h.z - w.who.z, l = Math.hypot(dx, dz) || 1; v.gone = 0;
      v.f = Array.from({ length: 34 }, () => { const s = 1 + 5 * R() * R(); return { x: h.x + (R() - 0.5) * 0.2, y: h.y + (R() - 0.5) * 0.3, z: h.z + (R() - 0.5) * 0.2, vx: (dx / l) * s + (R() - 0.5) * 2.4, vy: (R() - 0.35) * 2.2, vz: (dz / l) * s + (R() - 0.5) * 2.4, life: 0.35 + 0.75 * R(), big: R() < 0.2 ? 2 : 1, k: 0.4 + 0.55 * R() }; });
    }
    if (!v.f) return !w.over; v.gone += dt; const slow = Math.exp(-dt * 4.5); let left = false;
    for (const o of v.f) { if (v.gone > o.life) continue; left = true; o.vx *= slow; o.vy *= slow; o.vz *= slow; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; B.put(o.x, Math.max(0.03, o.y), o.z, o.big, 0, 0, 0.4, MODE.PIXEL, o.k * 0.92, o.k * 0.97, o.k, 1, CELL.square, 0, 0, 0.5); }
    return left || !w.over;
  }
  // ---- the ground opens along a line (game/wrath.js): first a hair, that finds its way; then all of it.   k: how far it has run, wide: how open it is, as far as `front`
  seam(B, v) {
    const { w } = v; if (w.over) return false; const L = w.to - w.from, n = Math.max(3, Math.ceil(L / 0.3)), pt = (i, o, q = 0) => { const u = w.from + (L * i) / n, off = (h1(i * 1.9 + v.seed + q * 17) - 0.5) * (0.24 + 0.3 * q); o.x = w.x + w.s * u + w.c * off; o.y = 0.025; o.z = w.z + w.c * u - w.s * off; };
    for (let i = 0; i < n * w.k; i++) {
      const end = Math.sqrt(1.02 - (i / n) ** 4); pt(i, P); pt(i + 1, Q); const wide = w.wide * clamp((w.front - w.from - (L * i) / n) / 0.8); this.ink(B, P, Q, (0.03 + 0.24 * wide * (0.6 + 0.7 * h1(i + v.seed))) * end, i + v.seed);
      if (h1(i * 5.3 + v.seed) < 0.45) { pt(i, P); const s = h1(i * 7.7 + v.seed) < 0.5 ? -1 : 1, l = (0.12 + 0.4 * wide) * (0.5 + h1(i * 3.3)); Q.x = P.x + (w.s * 0.7 + w.c * s) * l; Q.y = 0.025; Q.z = P.z + (w.c * 0.7 - w.s * s) * l; this.ink(B, P, Q, 0.02 + 0.05 * wide, i * 3 + v.seed); }
    }
    this.flush(B); return true;
  }
  // ---- a ring on the ground (game/wrath.js), and what burns on it, leaning the way it goes.   r: metres, tall: metres, wide: metres, k: how much of it there is
  hoop(B, v, dt, time) {
    const { w } = v; if (w.over) return false; const n = Math.max(24, Math.min(96, Math.round(w.r * 20))), T = Math.floor(time * 12);
    const pt = (i, o) => { const a = (i / n) * Math.PI * 2 + v.seed, r = w.r + (h1((i % n) * 2.7 + v.seed) - 0.5) * (0.05 + w.wide * 0.8); o.x = w.x + Math.sin(a) * r; o.y = 0.025; o.z = w.z + Math.cos(a) * r; };
    for (let i = 0; i < n; i++) {
      if (h1(i * 4.3 + v.seed) > w.k) continue; pt(i, P); pt(i + 1, Q); this.ink(B, P, Q, w.wide * (0.6 + 0.8 * h1(i * 1.3 + v.seed)), i + v.seed); if (w.tall <= 0.02) continue;
      const id = i * 3.1 + v.seed, up = h1(id + Math.floor(time * 7 + id) * 0.61), h = w.tall * (0.28 + 0.95 * h1(id * 1.7) ** 1.6 * (0.5 + 0.7 * up)), a = ((i + h1(id)) / n) * Math.PI * 2 + v.seed, c = Math.cos(a), q = Math.sin(a);      // one tongue for each stretch, few of them high: it is wide at its foot, bends, and ends in nothing
      for (let m = 0; m < 5; m++) {
        const at = (u, o) => { const out = 0.45 * h * u * u, side = 0.16 * h * u * Math.sin(time * 11 + id + u * 3.4); o.x = w.x + q * (w.r + out) + c * side; o.y = h * u; o.z = w.z + c * (w.r + out) - q * side; }; at(m / 5, P); at((m + 1) / 5, Q); this.ink(B, P, Q, (0.05 + 0.24 * h) * (1 - (m + 0.3) / 5.4) ** 0.8, id + m);
      }
    }
    this.flush(B); return true;
  }
  // ---- a silence is laid over the whole picture (post.js)
  hush(B, v) { return !v.w.over; }
}
Object.assign(Black.prototype, MORE, DOOM);
