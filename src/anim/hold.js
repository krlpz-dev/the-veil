import { J, NJ, POSE, SEG, fk } from './skeleton.js';
import { qarc, qirot, qmul, qnlerp, qnorm, qrot } from './flat.js';
import { aim, hang, reach } from './limb.js';
import { clamp, damp, lerp, smooth } from '../core/mathx.js';

// The left hand on the handle. The clip says when: as soon as it brings the hand close to the wood, the hand closes on it exactly.
const Q = new Float32Array(12), V = new Float32Array(9), G = new Float32Array(8), E = new Float32Array(3), TURN = 22, ROUND = 26, A = J.LeftArm, F = J.LeftForeArm, H = J.LeftHand;
const GONE = (1 << SEG.armL) | (1 << SEG.foreL), P = new Float32Array(POSE), X3 = new Float32Array(NJ * 3), R4 = new Float32Array(NJ * 4), low = (d) => (d.y ? d.y[0] : d.second[1] - 0.2) + 0.07;
let LO = 0, HI = 0;

export class SecondHand {
  constructor(skel) {
    this.skel = skel; this.w = 0; this.at = 0; this.act = null; this.both = false; this.K = new Float32Array(8); this.el = new Float32Array(3); this.bent = false; this.way = new Float32Array(3); this.mild = this.led = false; this.up = 1;
    const b = skel.bindPos, d = (i, j) => [b[j * 3] - b[i * 3], b[j * 3 + 1] - b[i * 3 + 1], b[j * 3 + 2] - b[i * 3 + 2]], u = d(A, F), v = d(F, H);
    this.l1 = Math.hypot(...u); this.l2 = Math.hypot(...v);
    const g = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / this.l1 ** 2, e = [u[0] * g - v[0], u[1] * g - v[1], u[2] * g - v[2] - 0.12]; // where the elbow points at rest
    hang(this.K, 0, skel.bindQuat, A * 4, ...u, ...e); hang(this.K, 4, skel.bindQuat, F * 4, ...v, ...e);
  }

  // The part of the haft within reach of a shoulder at (sx, sy, sz), haft at p along (X, Y, Z): fills LO and HI. m: where the right hand is.
  span(sx, sy, sz, px, py, pz, X, Y, Z, y0, y1, m) {
    const L = (this.l1 + this.l2) * 0.97, c = (sx - px) * X + (sy - py) * Y + (sz - pz) * Z, r = L * L - Math.max((sx - px) ** 2 + (sy - py) ** 2 + (sz - pz) ** 2 - c * c, 0); if (r < 0.004) return false;
    const k = Math.sqrt(r); LO = Math.max(c - k, y0); HI = Math.min(c + k, y1); return HI - LO > 0.02 && (LO < m - 0.12 || HI > m + 0.12);
  }
  // When the wood passes close to his own shoulder the hand slides along it: an elbow does not fold to nothing. c: the place nearest to the shoulder, d2: how far we are from there.
  clear(c, d2, at) { const r = 0.44 * (this.l1 + this.l2), k = r * r - Math.max(d2 - c * c, 0); if (k <= 0) return at; const w = Math.sqrt(k); if (at <= c - w || at >= c + w) return at; const a = c - w, b = c + w; return a >= LO && (b > HI || Math.abs(a - this.at) <= Math.abs(b - this.at)) ? a : b <= HI ? b : a >= LO ? a : clamp(at, LO, HI); }
  // Can both hands stay on the haft for the whole arc of this clip? Decided once, before it begins: a hand does not let go halfway.
  able(b, a) {
    const m = a.clip.marks, d = b.def; if (!m) return false; let n = 0; qrot(V, 0, b.gq, 0, 0, 1, 0);
    for (let i = 0; i < 8; i++) {
      a.clip.sample(lerp(m.wind * 0.6, m.hit1, i / 7), P); fk(this.skel, P, X3, R4); const r = J.RightHand, l = A * 3; qrot(V, 3, R4, r * 4, b.gp[0], b.gp[1], b.gp[2]); qrot(V, 6, R4, r * 4, V[0], V[1], V[2]);
      if (this.span(X3[l], X3[l + 1], X3[l + 2], X3[r * 3] + V[3], X3[r * 3 + 1] + V[4], X3[r * 3 + 2] + V[5], V[6], V[7], V[8], low(d), d.blade[0] - 0.1, b.held)) n++;
    }
    return n >= 7;
  }

  // p, q: where the weapon is. def.second: a place on the handle; a haft can be held anywhere between its end and the iron.
  update(b, p, q, dt) {
    const d = b.def, { pos, quat } = b, grip = b.asset.grip.L, h3 = H * 3, h4 = H * 4, a3 = A * 3, f3 = F * 3;
    if (!d || !d.second || b.missing & GONE) { this.w = 0; this.mild = this.led = false; return; }
    const haft = d.blade[0] > 0.3, y0 = haft ? low(d) : d.second[1], y1 = haft ? d.blade[0] - 0.1 : y0, act = b.anim.act, sx = pos[a3], sy = pos[a3 + 1], sz = pos[a3 + 2], m = b.held;
    if (act !== this.act) { this.act = act; this.both = !!(haft && act && act.blow && this.able(b, act)); }
    // where the palm is along the handle, and how far from it. Never on the other hand.
    qrot(V, 0, quat, h4, grip.pos[0], grip.pos[1], grip.pos[2]); const px = pos[h3] + V[0], py = pos[h3 + 1] + V[1], pz = pos[h3 + 2] + V[2];
    qrot(V, 3, q, 0, 0, 1, 0); const X = V[3], Y = V[4], Z = V[5]; let at = clamp((px - p[0]) * X + (py - p[1]) * Y + (pz - p[2]) * Z, y0, y1), two = this.both && !(act.phase === 'recover' && act.t > act.dur - (act.dur - act.wind - act.hit) * 0.35);
    if (haft) {
      if (two) { two = this.span(sx, sy, sz, p[0], p[1], p[2], X, Y, Z, y0, y1, m); if (two) at = act.drawn ? this.clear((sx - p[0]) * X + (sy - p[1]) * Y + (sz - p[2]) * Z, (sx - p[0]) ** 2 + (sy - p[1]) ** 2 + (sz - p[2]) ** 2, clamp(at, LO, HI)) : clamp(at, LO, HI); }
      if (Math.abs(at - m) < 0.14) at = m - 0.14 >= (two ? LO : y0) ? m - 0.14 : m + 0.14;
    }
    this.at = this.w < 0.02 ? at : damp(this.at, at, 14, dt); at = this.at;
    const tx = p[0] + X * at, ty = p[1] + Y * at, tz = p[2] + Z * at, near = 1 - smooth((Math.hypot(px - tx, py - ty, pz - tz) - (this.w > 0.5 && act && act.blow && act.phase !== 'recover' ? 0.36 : 0.13)) / 0.12); // once closed on it, the hand stays until the blow is over
    const w1 = two ? 1 : near; this.w = damp(this.w, w1, w1 < this.w ? 10 : two && near < 0.5 ? 13 : 22, dt); // it closes quickly and lets go slowly
    if (this.w < 0.01) { this.bent = this.mild = this.led = false; return; }
    // the shortest turn of the wrist that lays the palm along the wood
    G.set(grip.quat); qnorm(G, 0); qmul(Q, 0, quat, h4, G, 0); qrot(V, 6, Q, 0, 0, 1, 0);
    // (a haft can be held either way up; on a sword, a wrist the clip has turned over is left as it is)
    { const g = V[6] * X + V[7] * Y + V[8] * Z; if (!haft) this.up = 1; else if (!this.bent || g * this.up < -0.35) this.up = g < 0 ? -1 : 1; const k = this.up, u = haft ? 1 : smooth((g + 0.5) / 0.4); qarc(Q, 4, V[6], V[7], V[8], X * k, Y * k, Z * k); qmul(Q, 8, Q, 4, quat, h4); qnorm(Q, 8); if (u < 1) qnlerp(Q, 8, quat, h4, Q, 8, u); }
    qrot(V, 6, Q, 8, grip.pos[0], grip.pos[1], grip.pos[2]);
    const w = smooth(this.w); let wx = lerp(pos[h3], tx - V[6], w), wy = lerp(pos[h3 + 1], ty - V[7], w), wz = lerp(pos[h3 + 2], tz - V[8], w);
    if (act?.drawn) this.mild = true; if (this.mild) { this.round(quat, wx - sx, wy - sy, wz - sz, dt); wx = sx + E[0]; wy = sy + E[1]; wz = sz + E[2]; }
    this.elbow(quat, wx - sx, wy - sy, wz - sz, pos[f3] - (sx + pos[h3]) / 2, pos[f3 + 1] - (sy + pos[h3 + 1]) / 2, pos[f3 + 2] - (sz + pos[h3 + 2]) / 2, dt);
    const k = reach(sx, sy, sz, wx, wy, wz, this.l1, this.l2, E[0], E[1], E[2]);
    aim(G, 0, this.K, 0, k.ux, k.uy, k.uz, k.px, k.py, k.pz); aim(G, 4, this.K, 4, k.vx, k.vy, k.vz, k.px, k.py, k.pz);
    const v = this.mild ? smooth(this.w / 0.4) : w; qnlerp(quat, A * 4, quat, A * 4, G, 0, v); qnlerp(quat, F * 4, quat, F * 4, G, 4, v); qnlerp(quat, h4, quat, h4, Q, 8, w);
    this.follow(pos, quat, F, A); this.follow(pos, quat, H, F);
  }
  // Wood that passes through his own shoulder does not take the hand with it: the hand goes round, at the speed of an arm. (x, y, z) from the shoulder to where the wrist should be; the answer is in E.
  round(quat, x, y, z, dt) {
    const c = J.Spine * 4, d = Math.hypot(x, y, z), R = 0.4 * (this.l1 + this.l2), k = 0.05, r = d > R + 6 * k ? d : R + k * Math.log(1 + Math.exp((d - R) / k)); if (d > 1e-4) { x /= d; y /= d; z /= d; }
    if (this.led) {
      qrot(E, 0, quat, c, this.way[0], this.way[1], this.way[2]); const g = clamp(d > 1e-4 ? E[0] * x + E[1] * y + E[2] * z : 1, -1, 1), a = Math.acos(g), m = ROUND * dt;
      if (d <= 1e-4) { x = E[0]; y = E[1]; z = E[2]; } else if (a > m) { const s = Math.sin(a), u = s > 1e-3 ? Math.sin(a - m) / s : 1, v = s > 1e-3 ? Math.sin(m) / s : 0; x = E[0] * u + x * v; y = E[1] * u + y * v; z = E[2] * u + z * v; const l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; }
    }
    this.led = true; qirot(this.way, 0, quat, c, x, y, z); E[0] = x * r; E[1] = y * r; E[2] = z * r;
  }
  // Which way the elbow points (E), around the line from the shoulder to the hand. An arm stretched by the clip says nothing clear: the elbow never turns over in one picture.
  elbow(quat, ax, ay, az, x, y, z, dt) {
    const c = J.Spine * 4, d = Math.hypot(ax, ay, az) || 1; ax /= d; ay /= d; az /= d; let g = x * ax + y * ay + z * az; x -= ax * g; y -= ay * g; z -= az * g; let l = Math.hypot(x, y, z);
    if (this.bent) {
      qrot(E, 0, quat, c, this.el[0], this.el[1], this.el[2]); let ex = E[0], ey = E[1], ez = E[2]; g = ex * ax + ey * ay + ez * az; ex -= ax * g; ey -= ay * g; ez -= az * g; const m = Math.hypot(ex, ey, ez);
      if (m > 1e-3) {
        ex /= m; ey /= m; ez /= m; const cx = ay * ez - az * ey, cy = az * ex - ax * ez, cz = ax * ey - ay * ex, a = l > 1e-4 ? clamp(Math.atan2(x * cx + y * cy + z * cz, x * ex + y * ey + z * ez), -TURN * dt, TURN * dt) : 0, co = Math.cos(a), si = Math.sin(a);
        x = ex * co + cx * si; y = ey * co + cy * si; z = ez * co + cz * si; l = 1;
      }
    }
    if (l > 1e-4) { x /= l; y /= l; z /= l; this.bent = true; qirot(this.el, 0, quat, c, x, y, z); }
    E[0] = x; E[1] = y; E[2] = z;
  }
  follow(pos, quat, j, p) { const o = this.skel.pos; qrot(pos, j * 3, quat, p * 4, o[j * 3], o[j * 3 + 1], o[j * 3 + 2]); pos[j * 3] += pos[p * 3]; pos[j * 3 + 1] += pos[p * 3 + 1]; pos[j * 3 + 2] += pos[p * 3 + 2]; }
}
