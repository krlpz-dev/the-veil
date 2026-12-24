import { J, NJ, PARENT, POSE, SEG } from './skeleton.js';
import { glide, qexp, qmul, qrot } from './flat.js';
import { clamp, damp, lerp, smooth } from '../core/mathx.js';

// Where a blow goes. A clip always passes at the same height and at the same distance; the body adapts it to whoever it is meant for:
// the back bends to the height of the target, the arms are solved on the real chain down to the edge, the step stops where the steel (not the guard) will land,
// and the hands slide along a haft when the enemy is too close for its iron.
// The plane of the cut turns too, round the line from him to his target: the hips and the back lean into it, the shoulder follows, the arm does the rest.
const P = new Float32Array(POSE), X = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4), Q = new Float32Array(8), G = new Float32Array(6), N = 12, M = 9;
const CHAIN = [J.Spine02, J.Spine01, J.Spine, J.RightShoulder, J.RightArm, J.RightForeArm, J.RightHand];
const BACK = new Float32Array(NJ); BACK[J.Hips] = 0.3; BACK[J.Spine02] = 0.25; BACK[J.Spine01] = 0.25; BACK[J.Spine] = 0.2;
// Who carries the roll. From the ground to the right hand the shares make exactly one; the neck gives some back, the eyes stay level.
export const LEAN = new Float32Array(NJ); for (const [n, v] of [['Hips', 0.09], ['Spine02', 0.1], ['Spine01', 0.11], ['Spine', 0.11], ['RightShoulder', 0.15], ['RightArm', 0.44], ['LeftShoulder', 0.1], ['LeftArm', 0.3], ['neck', -0.17], ['Head', -0.13]]) LEAN[J[n]] = v;
const TRUNK = [J.Hips, J.Spine02, J.Spine01, J.Spine, J.neck, J.Head], ARMS = [J.RightShoulder, J.RightArm, J.LeftShoulder, J.LeftArm];
export const ROLL = { sweep: 1.2, fall: 0.75, rise: 0.2, thrust: 0 };                    // the furthest a body turns the plane of each kind of blow (rad)
const SOFT = 64, EARLY = 2 / SOFT;                                           // 1/s, s: nothing here has corners, and it is on time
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
    this.rot = new Float32Array(2); this.lean = new Float32Array(2); this.want = new Float32Array(2); this.r0 = 0;        // the plane: of the arms, of the back, asked for. [now, speed]
    this.sink = new Float32Array(2); this.fold = new Float32Array(2);         // knees and back that go with it
    this.way = 1; this.wide = 0.5; this.go = 0; this.rolled = this.short = this.tick = false;           // 1: this blow goes from his right to his left
    this.haul = new Float32Array(2);                                          // the back, pulled round by the weight at the end of the arc
    this.ease = new Float32Array(2); this.low0 = this.low1 = 0; this.tx = 0;  // near the ground the plane flattens: the arm gives before the steel digs. At the beginning of the arc, at its end
  }

  // mark: the body this blow is for. Nothing: the clip as it is.
  begin(b, a, mark) {
    this.b0 = this.back; this.a0 = this.arms; this.d0 = this.dip; this.s0 = this.side; this.l0 = this.slide; this.B = this.A = this.D = this.S = this.L = this.gB = this.gA = this.gD = this.gS = 0; this.first = true; this.mark = null; this.kind = '';
    this.r0 = this.rot[0]; this.rolled = false; this.wide = 0.5; this.low0 = this.low1 = 0;
    if (!a || !a.blow || !b.weapon || b.crawl) return;
    const T = a.clip.travel, on = mark && mark !== b && !mark.erased && find(mark); this.go = this.left = a.step ?? (T ? T[T.length - 1] - T[0] : 0.6); this.wide = a.amp; this.short = b.def.blade[1] < 0.6; b.choke(0); if (!on) ahead(b); this.path(b, a.clip, 1.3); this.want[0] = this.asked(a); this.want[1] = 0; if (!on) return;
    this.mark = mark; const plan = PLAN[a.name], n = this.count[a.name] || 0; this.where = plan ? plan[n % plan.length] : 'm'; if (this.where === 'l' && mark.has?.('shield')) this.where = 'm'; this.count[a.name] = n + 1;                 // nobody goes under a shield without having meant to
    const far = Math.hypot(MARK.x - b.x, MARK.z - b.z), haft = b.haft.on ? Math.max(0, b.def.blade[0] - 0.24) : 0, best = this.near(b); if (this.left > 0.05) b.anim.stride = clamp((far - best) / this.left);
    this.left *= b.anim.stride; this.L = clamp(best - Math.max(far - this.left, 0.5), 0, haft); if (this.L) b.choke(this.L); this.path(b, a.clip, Math.max(far - this.left, 0.75)); b.choke(this.slide);
  }
  // Where to stop for this blow. On somebody who crawls a short blade has to come closer (the steps of a blow without a line stay what they were).
  near(b) { return MARK.low ? Math.max(b.anim.act?.drawn ? Math.min(this.best, this.full - 0.32) : this.best, b.anim.act?.drawn ? Math.min(1.28 * b.scale, this.full - 0.32) : 1.28 * b.scale) : this.best; }
  // The finger is still drawing: a longer line, a longer step.
  again(b, a) {
    if (this.mark ? !find(this.mark) : !ahead(b)) return; const L = this.L, to = 1 - b.anim.advance; this.wide = a.amp; this.go = a.step ?? this.go; b.choke(0); this.path(b, a.clip, 1.3);
    if (this.mark && this.go * to > 0.05) b.anim.stride = clamp((Math.hypot(MARK.x - b.x, MARK.z - b.z) - this.near(b)) / (this.go * to)); this.left = this.go * b.anim.stride;
    if (this.mark && this.kind === 'thrust') this.path(b, a.clip, Math.max(Math.hypot(MARK.x - b.x, MARK.z - b.z) - this.left * to, 0.75));                                                       // a point crosses from one side to the other on its way: what counts is where it is when it touches him
    b.choke(L);
  }
  // roll as asked, turned into an angle round the axis that goes from him to his target (> 0: his left side rises). Rising, a short blade can go straight up without digging.
  asked(a) { if (a.name === 'rise') return clamp(a.roll + (this.short ? 0.12 : 0), -0.45, this.short ? 0.32 : ROLL.rise); const m = ROLL[this.kind] || 0; return m ? clamp(a.roll, -m, m) * this.way : 0; }

  // When the edge of this weapon is on its target in this clip, whatever the target.
  crossing(b, clip) {
    const known = (clip.cross ||= {}), id = b.weapon || ''; if (known[id] !== undefined) return known[id]; const m = clip.marks || { hit0: clip.dur * 0.46, hit1: clip.dur * 0.64 }; if (!b.weapon) return (known[id] = (m.hit0 + m.hit1) / 2);
    const { kind, lo, hi, tc, best, guard, full, way, wide } = this, held = b.held; this.wide = 0.5; b.choke(0); ahead(b); this.path(b, clip, 1.3); known[id] = this.tc; b.choke(held); Object.assign(this, { kind, lo, hi, tc, best, guard, full, way, wide }); return known[id];
  }

  // What the clip does alone in front of the body: from side to side, forward, or down; when it crosses the line of the target, at which heights, and the distance it is made for.
  path(b, clip, D) {
    const m = clip.marks || { hit0: clip.dur * 0.46, hit1: clip.dur * 0.64 }, top = MARK.y + 0.25 * b.scale; let lo = 9, hi = -9, y0 = 9, y1 = -9, side = 9, far = 0, first = -1, deep = 9, near = 9, tFar = m.hit1, tLow = m.hit1, tSide = m.hit1, cut = 1, fall = 1, a0 = 0, a1 = 0;
    for (let i = 0; i <= N; i++) {
      const t = m.hit0 + ((m.hit1 - m.hit0) * i) / N, y = height(b, clip, t, 0, 0, 0, D, 0, this.wide), a = Math.atan2(HIT.x, HIT.z), r = HIT.r, mid = HIT.g + (r - HIT.g) * 0.45, my = Math.abs((HIT.gy + HIT.ty) / 2 - top); if (!i) a0 = a; a1 = a;
      y0 = Math.min(y0, a); y1 = Math.max(y1, a); if (Math.abs(a) < side) { side = Math.abs(a); tSide = t; cut = mid; } if (r > far) { far = r; tFar = t; this.guard = HIT.g; } if (first < 0 && r > D - 0.1) first = t;
      if (Math.abs(a) < 0.45) { if (y < lo) lo = y; if (y > hi) hi = y; if (HIT.ty < deep && i < N - 1) { deep = HIT.ty; tLow = t; } if (my < near) { near = my; fall = mid; } }
    }
    this.full = far; this.kind = hi - lo > 0.5 ? 'fall' : y1 - y0 > 0.8 ? 'sweep' : 'thrust'; this.tc = this.kind === 'sweep' ? tSide : this.kind === 'fall' ? tLow : first >= 0 ? first : tFar; this.way = this.kind === 'sweep' && a1 < a0 ? -1 : 1;
    this.best = this.kind === 'sweep' ? cut : this.kind === 'fall' ? fall : far + 0.13 - clamp((b.def.blade[1] - b.def.blade[0]) * 0.4, 0.14, 0.32);
    if (this.kind !== 'fall') lo = hi = height(b, clip, this.tc, 0, 0, 0, D, 0, this.wide); this.lo = lo; this.hi = hi;
  }

  // A thrust always touches with its point. What counts is the part of the blade that would be at the skin (r metres from us) at full stretch.
  depth(b, r) { return clamp((r - this.left * Math.max(0, 1 - b.anim.advance) - this.guard) / Math.max(this.full - this.guard, 0.05)); }

  step(b, dt) {
    const a = b.anim.act;
    if (a !== this.act) { this.act = a; this.begin(b, a, b.aimAt || b.owner?.target?.body); }
    this.plane(b, a && a.blow && b.weapon && !b.crawl ? a : null, dt);
    if (!a || !a.blow) { this.back = damp(this.back, 0, 8, dt); this.arms = damp(this.arms, 0, 9, dt); this.dip = damp(this.dip, 0, 8, dt); this.side = damp(this.side, 0, 8, dt); if (this.slide > 1e-3) b.choke(this.slide = damp(this.slide, 0, 5, dt)); return; }
    if (a.phase === 'wind' && (this.mark || this.rolled)) { b.choke(this.L); if (this.first || !this.rolled || (this.tick = !this.tick)) this.solve(b, a); const k = this.first ? 1 : 1 - Math.exp(-24 * dt); this.first = false; this.B += (this.gB - this.B) * k; this.A += (this.gA - this.A) * k; this.D += (this.gD - this.D) * k; this.S += (this.gS - this.S) * k; }
    const up = a.phase !== 'recover', w = up ? smooth(a.t / a.wind) : 1 - smooth((a.t - a.wind - a.hit) / ((a.dur - a.wind - a.hit) * 0.9));
    this.back = lerp(up ? this.b0 : 0, this.B, w); this.arms = lerp(up ? this.a0 : 0, this.A, w); this.dip = lerp(up ? this.d0 : 0, this.D, w); this.side = lerp(up ? this.s0 : 0, this.S, w); this.slide = lerp(up ? this.l0 : 0, this.L, up ? w : Math.max(w, 0.35)); b.choke(this.slide);
  }

  // The plane of the cut: the hips and the back go first, the arm follows; it leaves with the recovery. Never a corner, whatever the finger does.
  plane(b, a, dt) {
    const { rot, lean, want, sink, fold, ease } = this;
    if (!a) { if (this.act === null || !this.rolled) this.rolled = false; if (rot[0] || rot[1] || sink[0] || fold[0] || lean[0] || ease[0] || this.haul[0]) { glide(rot, 0, 13, dt); glide(this.haul, 0, 12, dt); glide(ease, 0, 13, dt); glide(lean, 0, 11, dt); glide(sink, 0, 12, dt); glide(fold, 0, 12, dt); if (Math.abs(rot[0]) + Math.abs(lean[0]) + Math.abs(sink[0]) + Math.abs(fold[0]) < 1e-4) for (const s of [rot, lean, sink, fold, ease, this.haul]) s[0] = s[1] = 0; } return; }
    if (a.phase === 'wind') { if (a.step !== undefined && a.step !== this.go || Math.abs(a.amp - this.wide) > 0.02) this.again(b, a); this.ask = this.asked(a); } const g = this.ask || 0;
    if (a.drawn || g || want[0] || rot[0] || sink[0]) this.rolled = true; if (!this.rolled) return;
    if (want[0] !== g) glide(want, g, 40, dt); if (Math.abs(want[0] - g) + Math.abs(want[1]) < 1e-5) { want[0] = g; want[1] = 0; }
    const t = a.t + (a.held && a.t >= a.top - 1e-6 ? 0 : EARLY), W = a.wind, E = Math.max((a.dur - W - a.hit) * 0.92, 0.05), out = 1 - smooth((t - W - a.hit) / E);
    glide(rot, lerp(this.r0 * (t < W ? 1 : 0), want[0], smooth(t / W)) * out, SOFT, dt); glide(lean, lerp(this.r0 * (t < W ? 1 : 0), want[0], smooth(t / (W * 0.8))) * (1 - smooth((t - W - a.hit * 1.4) / E)), SOFT, dt);
    const x = this.when(a); glide(ease, (this.low0 * smooth(t / (W * 0.8)) * (1 - smooth((t - W) / Math.max(x - W, 0.02))) + this.low1 * smooth((t - x) / Math.max(W + a.hit - x, 0.02))) * out, SOFT, dt);
    const w = a.drawn ? this.cost(a, t) * Math.min(b.heft, 1.6) * (0.35 + 1.1 * b.anim.amp[0]) : 0;
    glide(sink, this.knees(a, t, b.scale) + 0.05 * w * b.scale, SOFT, dt); glide(fold, this.trunk(a, t) + 0.09 * w, SOFT, dt); glide(this.haul, w * (this.kind === 'sweep' ? this.way : 0), 30, dt);
  }
  // The instant of the blow (game time) when the edge crosses its target.
  when(a) { const m = a.clip.marks; return m ? a.wind + clamp(((this.tx || this.tc) - m.hit0) / Math.max(m.hit1 - m.hit0, 0.01), 0.1, 0.9) * a.hit : a.wind + a.hit * 0.5; }
  // > 0: the edge rises from its first to its last instant
  get rise() { return this.kind === 'sweep' ? clamp(this.want[0] * this.way, -1.1, 1.1) / 1.1 : 0; }
  // What the blow costs: the steel goes on, the body has to follow it and to stop it with its knees, then it comes back.
  cost(a, t) { const s = a.wind + a.hit; return smooth((t - s + a.hit * 0.35) / 0.1) * (1 - smooth((t - s - 0.07) / Math.max((a.dur - s) * 0.8, 0.1))); }
  // A rising cut comes from the legs, a falling one ends in them. A blow from above first stretches him, then his whole weight comes down with it. While it is loaded he sits on his knees.
  knees(a, t, s) {
    const r = this.rise, W = a.wind, H = a.hit, E = a.dur - W - H, k = 0.35 + 0.9 * this.wide, load = a.hold ? 0.08 * k * smooth(t / (W * 0.9)) * (1 - smooth((t - W * 0.96) / (W * 0.04 + H))) : 0;
    if (this.kind === 'fall') return a.drawn ? s * (load + k * (0.14 * smooth((t - W - H * 0.1) / H) * (1 - smooth((t - W - H * 1.4) / Math.max(E * 0.8, 0.05))) - (a.hold ? 0 : 0.03 * smooth(t / (W * 0.9)) * (1 - smooth((t - W) / (H * 0.6)))))) : 0;
    return s * (load + (r > 0 ? r * (0.13 * smooth(t / (W * 0.85)) * (1 - smooth((t - W * 0.92) / (W * 0.08 + H * 1.2)))) : -r * 0.12 * smooth((t - W * 0.8) / (W * 0.2 + H * 1.1)) * (1 - smooth((t - W - H * 1.3) / Math.max(E * 0.75, 0.05)))));
  }
  trunk(a, t) {
    const r = this.rise, W = a.wind, H = a.hit, E = Math.max((a.dur - W - H) * 0.85, 0.05), go = smooth((t - W * 0.85) / (W * 0.15 + H * 1.1)), up = smooth(t / (W * 0.85)), end = 1 - smooth((t - W - H * 1.3) / E);
    if (this.kind === 'fall') return a.drawn ? (0.35 + 0.9 * this.wide) * (0.15 * go - 0.09 * up * (1 - go)) * end : 0;
    return r > 0 ? r * (0.17 * up * (1 - go) - 0.16 * go) * end : -r * (-0.12 * up * (1 - go) + 0.22 * go) * end;
  }

  solve(b, a) {
    const clip = a.clip, rot = this.want[0]; if (this.mark ? !find(this.mark) : !ahead(b)) return; const D = Math.max(Math.hypot(MARK.x - b.x, MARK.z - b.z) - this.left * Math.max(0, 1 - b.anim.advance), 0.75), y = MARK.y, fall = this.kind === 'fall';
    let lo = y - 0.12, hi = y + (this.kind === 'thrust' ? 0.02 : 0.16); if (MARK.low) { lo = 0; hi = Math.max(y + 0.02, 0.16); } else if (this.kind === 'sweep' && this.where === 'l' && MARK.knee) lo = hi = MARK.knee; else if (this.kind === 'sweep' && this.where === 'n' && MARK.neck) lo = hi = MARK.neck;
    if (this.rolled && this.kind !== 'thrust' && !(fall && MARK.low) && (Math.abs(rot) + Math.abs(this.fold[0]) > 1e-3 || (a.drawn && fall) || (this.short && MARK.low))) { this.solveRolled(b, a, D, rot, lo, hi, y); return; }
    const d = this.lo > hi ? hi - this.lo : this.hi < lo ? lo - this.hi : 0; if (!d && !(fall && MARK.low)) { this.gB = this.gA = this.gD = this.gS = 0; return; }
    const s = b.scale, wide = this.wide; const dip = (this.gD = MARK.low ? 0.27 * s : clamp((-d - 0.15) * 0.45, 0, 0.27 * s)), back = (this.gB = clamp(-(d + dip) * 0.62, MARK.low ? 0.14 : -0.1, 0.46)); // on somebody who lies there, the knees bend
    // three steps are enough: the lever of the arms is almost constant
    const goal = d <= 0 ? hi : lo; let A = this.gA; for (let i = 0; i < 3; i++) A = clamp(A + (height(b, clip, this.tc, back, A, dip, D, rot, wide) - goal) / Math.max(D - 0.1, 0.5), -0.5, 1.1);
    height(b, clip, this.tc, back, A, dip, D, rot, wide); if (HIT.ty < FLOOR) A -= (FLOOR - HIT.ty) / Math.max(HIT.r - 0.1, 0.6);           // steel does not dig the ground
    this.gA = fall && !MARK.low ? Math.max(A, 0) : A; this.gS = this.kind === 'sweep' ? 0 : clamp(-Math.atan2(HIT.x, HIT.z), -0.4, 0.4);
  }

  // The same for a plane that leans: where the edge crosses the line of the target changes with it, so it is looked for each time.
  solveRolled(b, a, D, rot, lo, hi, y) {
    const clip = a.clip, s = b.scale, m = clip.marks;
    if (!m) return; const k = smooth((Math.abs(rot) - 0.1) / 0.5); if (!MARK.low) { lo = lerp(lo, y - 0.08, k); hi = lerp(hi, y + 0.1, k); }
    const tg = a.wind + clamp((this.tc - m.hit0) / Math.max(m.hit1 - m.hit0, 0.01)) * a.hit; let back = this.trunk(a, tg), dip = this.knees(a, tg, s), h = this.meet(b, clip, back, 0, dip, D, rot, y); const d = h > hi ? hi - h : h < lo ? lo - h : 0;
    const gD = (this.gD = MARK.low ? Math.max(0.27 * s - dip, 0) : clamp((-d - 0.15) * 0.45, 0, 0.2 * s)), gB = (this.gB = clamp(-(d + gD) * 0.4, MARK.low ? 0.14 : -0.1, 0.4)); back += gB; dip += gD;
    let A = d || MARK.low ? this.gA : 0; if (this.kind === 'sweep' && (d || MARK.low)) { const goal = d <= 0 ? hi : lo; for (let i = this.first ? 0 : 2; i < 4; i++) A = clamp(A + (this.meet(b, clip, back, A, dip, D, rot, y) - goal) / Math.max(D - 0.1, 0.5), -0.75, 1.1); }
    // somebody on the ground, a blade too short: the knees and the back go and fetch him
    if (MARK.low && this.kind === 'sweep') { height(b, clip, this.tx, back, A, dip, D, rot, this.wide); const more = clamp((D + 0.02 - HIT.r) * 1.6, 0, 1); if (more > 0) { dip += 0.2 * more * s; this.gD += 0.2 * more * s; back += 0.2 * more; this.gB += 0.2 * more; for (let i = 0; i < 4; i++) A = clamp(A + (this.meet(b, clip, back, A, dip, D, rot, y) - lerp(lo, hi, 0.6)) / Math.max(D - 0.1, 0.5), -0.75, 0.95); } }
    this.gA = A; this.low0 = this.lower(b, clip, back, A, dip, D, rot, m.hit0); this.low1 = this.lower(b, clip, back, A, dip, D, rot, m.hit1); if (this.kind === 'sweep') this.gS = 0; else { this.meet(b, clip, back, A, dip, D, rot, y); this.gS = clamp(-HIT.a, -0.4, 0.4); }
  }
  // How much the plane must flatten at one end of the arc for the point to stay above the ground (rad, for the arm).
  lower(b, clip, back, arms, dip, D, rot, end) {
    let most = 0; const s = rot > 0 ? -0.3 : 0.3; for (let i = 0; i < 3; i++) {
      const u = 1 - i * 0.22, t = lerp(this.tx, end, u); height(b, clip, t, back, arms, dip, D, rot, this.wide); const y = HIT.ty, k = smooth(u); if (y > FLOOR + 0.03) continue;
      height(b, clip, t, back, arms, dip, D, rot, this.wide, s); most = Math.max(most, (FLOOR + 0.03 - y) / Math.max((HIT.ty - y) / 0.3, 0.35) / k);
    } return Math.min(most, 0.6) * Math.sign(s);
  }
  // Height of the edge when it crosses the line of the target (a sweep), or its bearing when it comes down on the chest (a fall: HIT.a).
  meet(b, clip, back, arms, dip, D, rot, chest) {
    const m = clip.marks, sweep = this.kind === 'sweep', wide = this.wide; let u0 = 0, y0 = 0, best = 9, out = 0, ang = 0, when = this.tc;
    for (let i = 0; i <= M; i++) {
      const t = m.hit0 + ((m.hit1 - m.hit0) * i) / M, y = height(b, clip, t, back, arms, dip, D, rot, wide), a = Math.atan2(HIT.x, HIT.z), mid = (HIT.gy + HIT.ty) / 2, u = sweep ? a : mid - chest, v = sweep ? y : a;
      if (i && u0 * u <= 0 && Math.abs(u - u0) < 2.2 && Math.abs(u - u0) > 1e-6) { const f = u0 / (u0 - u); out = y0 + (v - y0) * f; when = t - ((m.hit1 - m.hit0) / M) * (1 - f); best = 0; break; }
      if (Math.abs(u) < best) { best = Math.abs(u); out = v; when = t; } u0 = u; y0 = v;
    }
    this.tx = when; HIT.a = sweep ? ang : out; return out;
  }

  // Adds the bend to the layers. add(joint, angle): forward pitch. turn: the same around the vertical. tip: around the axis to the target.
  bend(add, turn, tip) {
    const { back, arms, side, rot, lean, fold, ease } = this; if (Math.abs(back) + Math.abs(arms) + Math.abs(side) >= 1e-4) {
      for (let i = 0; i < 4; i++) { add(i, back * BACK[i]); if (side) turn(i, side * BACK[i]); } add(J.RightArm, arms); add(J.LeftArm, arms * 0.6);
    }
    if (rot[0] || lean[0]) { for (const j of TRUNK) tip(j, lean[0] * LEAN[j]); for (const j of ARMS) tip(j, rot[0] * LEAN[j]); if (ease[0]) { tip(J.RightArm, ease[0]); tip(J.LeftArm, ease[0] * 0.7); } }
    if (fold[0]) { for (let i = 0; i < 4; i++) add(i, fold[0] * BACK[i]); add(J.neck, -fold[0] * 0.5); }
    const h = this.haul[0]; if (h) { turn(J.Hips, h * 0.03); turn(J.Spine02, h * 0.05); turn(J.Spine01, h * 0.05); turn(J.Spine, h * 0.05); turn(J.neck, -h * 0.08); }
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
// Nobody there: the chest of a man at arm's length and a blade.
function ahead(b) { const d = 1.45 * b.scale; MARK.x = b.x + Math.sin(b.yaw) * d; MARK.z = b.z + Math.cos(b.yaw) * d; MARK.y = 1.2 * b.scale; MARK.neck = MARK.knee = 0; MARK.low = false; return true; }

// Height of the edge at distance D in front of the body, for a moment of the clip, a bend and a plane. HIT: that point, then distance and height of the guard and of the tip.
const HIT = { x: 0, z: 0, g: 0, gy: 0, r: 0, ty: 0, a: 0 };
function height(b, clip, t, back, arms, dip, D, rot, wide, ease = 0) {
  const off = b.skel.pos, d = b.def, h = b.gj; clip.sample(t, P); if (wide !== 0.5) b.anim.shape.apply(P, wide);
  X[0] = P[0]; X[1] = P[1] - dip; X[2] = P[2]; for (let k = 0; k < 4; k++) R[k] = P[3 + k]; turn(0, back * BACK[0], rot * LEAN[0]);
  for (const i of CHAIN) { const p = PARENT[i]; qrot(X, i * 3, R, p * 4, off[i * 3], off[i * 3 + 1], off[i * 3 + 2]); for (let k = 0; k < 3; k++) X[i * 3 + k] += X[p * 3 + k]; qmul(R, i * 4, R, p * 4, P, 3 + i * 4); turn(i, i === J.RightArm ? arms : back * BACK[i], rot * LEAN[i] + (i === J.RightArm ? ease : 0)); }
  qrot(G, 0, R, h * 4, b.gp[0], b.gp[1], b.gp[2]); const x = X[h * 3] + G[0], y = X[h * 3 + 1] + G[1], z = X[h * 3 + 2] + G[2]; qmul(Q, 4, R, h * 4, b.gq, 0); qrot(G, 0, Q, 4, 0, d.blade[0], 0); qrot(G, 3, Q, 4, 0, d.blade[1], 0);
  const rg = Math.hypot(x + G[0], z + G[2]), rt = Math.hypot(x + G[3], z + G[5]), s = Math.abs(rt - rg) > 0.05 ? clamp((D - rg) / (rt - rg)) : 0.5;
  HIT.x = x + G[0] + (G[3] - G[0]) * s; HIT.z = z + G[2] + (G[5] - G[2]) * s; HIT.g = rg; HIT.gy = y + G[1]; HIT.r = rt; HIT.ty = y + G[4]; return y + G[1] + (G[4] - G[1]) * s;
}
function turn(i, v, r) { if (v || r) { qexp(Q, 0, v, 0, r); qmul(R, i * 4, Q, 0, R, i * 4); } }
