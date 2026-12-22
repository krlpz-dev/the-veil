import { J, NJ, PARENT, POSE, SEG } from './skeleton.js';
import { qexp, qmul, qrot } from './flat.js';
import { clamp, damp, lerp, smooth } from '../core/mathx.js';

// Where a blow goes. A clip always passes at the same height and at the same distance; the body adapts it to whoever it is meant for:
// the back bends to the height of the target, the arms are solved on the real chain down to the edge, the step stops where the steel (not the guard) will land,
// and the hands slide along a haft when the enemy is too close for its iron.
const P = new Float32Array(POSE), X = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4), Q = new Float32Array(8), G = new Float32Array(6), N = 12;
const CHAIN = [J.Spine02, J.Spine01, J.Spine, J.RightShoulder, J.RightArm, J.RightForeArm, J.RightHand];
const BACK = new Float32Array(NJ); BACK[J.Hips] = 0.3; BACK[J.Spine02] = 0.25; BACK[J.Spine01] = 0.25; BACK[J.Spine] = 0.2;
// What each blow looks for on somebody who stands, one after the other: m the chest, n the neck, l the legs. Nobody strikes twice at exactly the same place.
const PLAN = { light1: 'mnmm', light2: 'lmnl', slash1: 'mn', slash2: 'ml' };
const FLOOR = 0.05, MARK = { x: 0, y: 0, z: 0, neck: 0, knee: 0, low: false };

export class Aim {
  constructor() {
    this.back = this.arms = this.dip = this.side = this.slide = 0;            // shown now
    this.b0 = this.a0 = this.d0 = this.s0 = this.l0 = 0;                      // when the blow began
    this.B = this.A = this.D = this.S = this.L = 0;                           // wanted at the end of the wind-up
    this.gB = this.gA = this.gD = this.gS = 0; this.first = true;             // the same as solved for the target of this instant: it may kneel, rise or fall in one step, we do not
    this.act = null; this.mark = null; this.where = 'm'; this.count = {}; this.kind = 'sweep'; this.lo = this.hi = 1; this.tc = 0; this.left = 0; this.best = 0; this.guard = 0; this.full = 1;
  }

  // mark: the body this blow is for. Nothing: the clip as it is.
  begin(b, a, mark) {
    this.b0 = this.back; this.a0 = this.arms; this.d0 = this.dip; this.s0 = this.side; this.l0 = this.slide; this.B = this.A = this.D = this.S = this.L = this.gB = this.gA = this.gD = this.gS = 0; this.first = true; this.mark = null; this.kind = '';
    if (!a || !a.blow || !b.weapon || b.crawl) return;
    const T = a.clip.travel, on = mark && mark !== b && !mark.erased && find(mark); this.left = T ? T[T.length - 1] - T[0] : 0.6; b.choke(0); this.path(b, a.clip, 1.3); if (!on) return;
    this.mark = mark; const plan = PLAN[a.name], n = this.count[a.name] || 0; this.where = plan ? plan[n % plan.length] : 'm'; this.count[a.name] = n + 1;
    const far = Math.hypot(MARK.x - b.x, MARK.z - b.z), haft = b.haft.on ? Math.max(0, b.def.blade[0] - 0.24) : 0, best = Math.max(this.best, MARK.low ? 1.28 * b.scale : 0); if (this.left > 0.05) b.anim.stride = clamp((far - best) / this.left);
    this.left *= b.anim.stride; this.L = clamp(best - Math.max(far - this.left, 0.5), 0, haft); if (this.L) b.choke(this.L); this.path(b, a.clip, Math.max(far - this.left, 0.75)); b.choke(this.slide);
  }

  // What the clip does alone in front of the body: from side to side, forward, or down; when it crosses the line of the target, at which heights, and the distance it is made for.
  path(b, clip, D) {
    const m = clip.marks || { hit0: clip.dur * 0.46, hit1: clip.dur * 0.64 }, top = MARK.y + 0.25 * b.scale; let lo = 9, hi = -9, y0 = 9, y1 = -9, side = 9, far = 0, first = -1, deep = 9, near = 9, tFar = m.hit1, tLow = m.hit1, tSide = m.hit1, cut = 1, fall = 1;
    for (let i = 0; i <= N; i++) {
      const t = m.hit0 + ((m.hit1 - m.hit0) * i) / N, y = height(b, clip, t, 0, 0, 0, D), a = Math.atan2(HIT.x, HIT.z), r = HIT.r, mid = HIT.g + (r - HIT.g) * 0.45, my = Math.abs((HIT.gy + HIT.ty) / 2 - top);
      y0 = Math.min(y0, a); y1 = Math.max(y1, a); if (Math.abs(a) < side) { side = Math.abs(a); tSide = t; cut = mid; } if (r > far) { far = r; tFar = t; this.guard = HIT.g; } if (first < 0 && r > D - 0.1) first = t;
      if (Math.abs(a) < 0.45) { if (y < lo) lo = y; if (y > hi) hi = y; if (HIT.ty < deep && i < N - 1) { deep = HIT.ty; tLow = t; } if (my < near) { near = my; fall = mid; } }
    }
    this.full = far; this.kind = hi - lo > 0.5 ? 'fall' : y1 - y0 > 0.8 ? 'sweep' : 'thrust'; this.tc = this.kind === 'sweep' ? tSide : this.kind === 'fall' ? tLow : first >= 0 ? first : tFar;
    this.best = this.kind === 'sweep' ? cut : this.kind === 'fall' ? fall : far + 0.13 - clamp((b.def.blade[1] - b.def.blade[0]) * 0.4, 0.14, 0.32);
    if (this.kind !== 'fall') lo = hi = height(b, clip, this.tc, 0, 0, 0, D); this.lo = lo; this.hi = hi;
  }

  // A thrust always touches with its point. What counts is the part of the blade that would be at the skin (r metres from us) at full stretch.
  depth(b, r) { return clamp((r - this.left * Math.max(0, 1 - b.anim.advance) - this.guard) / Math.max(this.full - this.guard, 0.05)); }

  step(b, dt) {
    const a = b.anim.act;
    if (a !== this.act) { this.act = a; this.begin(b, a, b.aimAt || b.owner?.target?.body); }
    if (!a || !a.blow) { this.back = damp(this.back, 0, 8, dt); this.arms = damp(this.arms, 0, 9, dt); this.dip = damp(this.dip, 0, 8, dt); this.side = damp(this.side, 0, 8, dt); if (this.slide > 1e-3) b.choke(this.slide = damp(this.slide, 0, 5, dt)); return; }
    if (a.phase === 'wind' && this.mark) { b.choke(this.L); this.solve(b, a.clip); const k = this.first ? 1 : 1 - Math.exp(-24 * dt); this.first = false; this.B += (this.gB - this.B) * k; this.A += (this.gA - this.A) * k; this.D += (this.gD - this.D) * k; this.S += (this.gS - this.S) * k; }
    const up = a.phase !== 'recover', w = up ? smooth(a.t / a.wind) : 1 - smooth((a.t - a.wind - a.hit) / ((a.dur - a.wind - a.hit) * 0.9));
    this.back = lerp(up ? this.b0 : 0, this.B, w); this.arms = lerp(up ? this.a0 : 0, this.A, w); this.dip = lerp(up ? this.d0 : 0, this.D, w); this.side = lerp(up ? this.s0 : 0, this.S, w); this.slide = lerp(up ? this.l0 : 0, this.L, up ? w : Math.max(w, 0.35)); b.choke(this.slide);
  }

  solve(b, clip) {
    if (!find(this.mark)) return; const D = Math.max(Math.hypot(MARK.x - b.x, MARK.z - b.z) - this.left * Math.max(0, 1 - b.anim.advance), 0.75), y = MARK.y, fall = this.kind === 'fall';
    let lo = y - 0.12, hi = y + (this.kind === 'thrust' ? 0.02 : 0.16); if (MARK.low) { lo = 0; hi = Math.max(y + 0.02, 0.16); } else if (this.kind === 'sweep' && this.where === 'l' && MARK.knee) lo = hi = MARK.knee; else if (this.kind === 'sweep' && this.where === 'n' && MARK.neck) lo = hi = MARK.neck;
    const d = this.lo > hi ? hi - this.lo : this.hi < lo ? lo - this.hi : 0; if (!d && !(fall && MARK.low)) { this.gB = this.gA = this.gD = this.gS = 0; return; }
    const s = b.scale; const dip = (this.gD = MARK.low ? 0.27 * s : clamp((-d - 0.15) * 0.45, 0, 0.27 * s)), back = (this.gB = clamp(-(d + dip) * 0.62, MARK.low ? 0.14 : -0.1, 0.46)); // on somebody who lies there, the knees bend
    // three steps are enough: the lever of the arms is almost constant
    const goal = d <= 0 ? hi : lo; let A = this.gA; for (let i = 0; i < 3; i++) A = clamp(A + (height(b, clip, this.tc, back, A, dip, D) - goal) / Math.max(D - 0.1, 0.5), -0.5, 1.1);
    height(b, clip, this.tc, back, A, dip, D); if (HIT.ty < FLOOR) A -= (FLOOR - HIT.ty) / Math.max(HIT.r - 0.1, 0.6);           // steel does not dig the ground
    this.gA = fall && !MARK.low ? Math.max(A, 0) : A; this.gS = this.kind === 'sweep' ? 0 : clamp(-Math.atan2(HIT.x, HIT.z), -0.4, 0.4);
  }

  // Adds the bend to the layers. add(joint, angle): forward pitch. turn: the same around the vertical.
  bend(add, turn) {
    const { back, arms, side } = this; if (Math.abs(back) + Math.abs(arms) + Math.abs(side) < 1e-4) return;
    for (let i = 0; i < 4; i++) { add(i, back * BACK[i]); if (side) turn(i, side * BACK[i]); } add(J.RightArm, arms); add(J.LeftArm, arms * 0.6);
  }
}

// Where a body can be struck: middle of the chest, neck, knees. Low: it crawls, or lies.
function find(o) {
  let n = 0, k = 0; MARK.x = MARK.y = MARK.z = MARK.neck = MARK.knee = 0;
  for (const c of o.capsules) {
    if (!c.on) continue;
    if (c.seg === SEG.torso) { MARK.x += (c.ax + c.bx) / 2; MARK.y += (c.ay + c.by) / 2; MARK.z += (c.az + c.bz) / 2; n++; }
    else if (c.seg === SEG.head) MARK.neck = Math.min(c.ay, c.by);
    else if (c.seg === SEG.thighL || c.seg === SEG.thighR) { MARK.knee += Math.min(c.ay, c.by) * 0.62 + Math.max(c.ay, c.by) * 0.38; k++; }
  }
  if (!n) return false; MARK.x /= n; MARK.y /= n; MARK.z /= n; if (k) MARK.knee /= k; MARK.low = MARK.y < o.y + 0.62 * o.scale; return true;
}

// Height of the edge at distance D in front of the body, for a moment of the clip and a bend. HIT: that point, then distance and height of the guard and of the tip.
const HIT = { x: 0, z: 0, g: 0, gy: 0, r: 0, ty: 0 };
function height(b, clip, t, back, arms, dip, D) {
  const off = b.skel.pos, d = b.def, h = J.RightHand; clip.sample(t, P); X[0] = P[0]; X[1] = P[1] - dip; X[2] = P[2]; for (let k = 0; k < 4; k++) R[k] = P[3 + k]; turn(0, back * BACK[0]);
  for (const i of CHAIN) { const p = PARENT[i]; qrot(X, i * 3, R, p * 4, off[i * 3], off[i * 3 + 1], off[i * 3 + 2]); for (let k = 0; k < 3; k++) X[i * 3 + k] += X[p * 3 + k]; qmul(R, i * 4, R, p * 4, P, 3 + i * 4); turn(i, i === J.RightArm ? arms : back * BACK[i]); }
  qrot(G, 0, R, h * 4, b.gp[0], b.gp[1], b.gp[2]); const x = X[h * 3] + G[0], y = X[h * 3 + 1] + G[1], z = X[h * 3 + 2] + G[2]; qmul(Q, 4, R, h * 4, b.gq, 0); qrot(G, 0, Q, 4, 0, d.blade[0], 0); qrot(G, 3, Q, 4, 0, d.blade[1], 0);
  const rg = Math.hypot(x + G[0], z + G[2]), rt = Math.hypot(x + G[3], z + G[5]), s = Math.abs(rt - rg) > 0.05 ? clamp((D - rg) / (rt - rg)) : 0.5;
  HIT.x = x + G[0] + (G[3] - G[0]) * s; HIT.z = z + G[2] + (G[5] - G[2]) * s; HIT.g = rg; HIT.gy = y + G[1]; HIT.r = rt; HIT.ty = y + G[4]; return y + G[1] + (G[4] - G[1]) * s;
}
function turn(i, v) { if (v) { qexp(Q, 0, v, 0, 0); qmul(R, i * 4, Q, 0, R, i * 4); } }
