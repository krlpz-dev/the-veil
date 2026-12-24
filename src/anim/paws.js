import DOG from '../data/dog.json' with { type: 'json' };

// How a dog moves: nothing here is recorded. His feet are set on the ground and stay there, his body is carried over them, and the rest follows from where his joints are.
// Everything is first said in his own frame: x to his left, y up, z in front of him. Angles in radians: pitch lifts what is in front, yaw turns it to his left, roll leans it.
const { sin, cos, hypot, sqrt, PI, max, min, abs, atan2 } = Math, TAU = PI * 2;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k), lerp = (a, b, k) => a + (b - a) * k, near = (v, to, rate, dt) => to + (v - to) * Math.exp(-rate * dt), short = (a) => a - TAU * Math.round(a / TAU);

const { trunk: T, front: F, hind: H, tail, jaw, ear } = DOG, flip = ([x, y, z]) => [-x, y, z];
export const BONES = ['pelvis', 'loin', 'back', 'chest', 'neck', 'nape', 'head', 'jaw', 'ear_l', 'ear_r', 'tail0', 'tail1', 'tail2', 'tail3', ...['l', 'r'].flatMap((s) => ['blade', 'arm', 'fore', 'wrist', 'paw'].map((n) => `${n}_${s}`)), ...['l', 'r'].flatMap((s) => ['thigh', 'shank', 'hock', 'foot'].map((n) => `${n}_${s}`))];
export const B = Object.fromEntries(BONES.map((n, i) => [n, i])), NB = BONES.length;
// Where each bone begins, at rest.
const AT = [T.pelvis, T.loin, T.back, T.chest, T.neck, T.nape, T.head, jaw[0], ear[0], flip(ear[0]), ...tail.slice(0, 4), ...F.slice(0, 5), ...F.slice(0, 5).map(flip), ...H.slice(0, 4), ...H.slice(0, 4).map(flip)];
const less = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], long = (a) => hypot(a[0], a[1], a[2]);
const ARM = long(less(F[2], F[1])), FORE = long(less(F[3], F[2])), WRIST = long(less(F[4], F[3])), THIGH = long(less(H[1], H[0])), SHANK = long(less(H[2], H[1])), HOCK = long(less(H[3], H[2]));
const LEAN = { front: atan2(F[4][2] - F[3][2], F[3][1] - F[4][1]), hind: atan2(H[3][2] - H[2][2], H[2][1] - H[3][1]) };       // how far what stands on the foot leans back, at rest
const TRUNK = T.chest[2] - T.pelvis[2], RISE = T.chest[1] - T.pelvis[1];

// How he holds himself. h, c: how high his hips and his shoulders are; back: how far his hips have gone back; fz, hz: where his front and his hind feet are; flat: how far what stands on them lies down (front, hind);
// wide: how far his knees go out; neck: pitch of his neck; head: of his head, by itself; tail: how high he holds it; ears: -1 laid back, 1 pricked up; jaw: open.
const STAND = { h: T.pelvis[1], c: T.chest[1], back: 0, fz: F[4][2], hz: H[3][2], fx: F[4][0], hx: H[3][0], ff: 0, hf: 0, wide: 0, neck: 0, head: 0, tail: 0, ears: 0, jaw: 0 };
export const HOLDS = {
  stand: STAND,
  sit: { ...STAND, h: 0.190, c: 0.475, back: -0.03, fz: 0.165, hz: -0.105, hx: 0.085, hf: 1, wide: 0.28, neck: 0.42, head: 0.05, tail: -0.35 },
  lie: { ...STAND, h: 0.128, c: 0.212, back: 0, fz: 0.545, hz: -0.140, fx: 0.075, hx: 0.120, ff: 1, hf: 1, wide: 0.6, neck: 0.05, head: 0.05, tail: 0.55 },
  // his head on his paws
  rest: { ...STAND, h: 0.122, c: 0.200, back: 0, fz: 0.560, hz: -0.140, fx: 0.085, hx: 0.125, ff: 1, hf: 1, wide: 0.65, neck: -1.02, head: 0.02, tail: 0.6, ears: -0.4 },
  // on somebody who lies there: his shoulders higher than his hips, one of his paws on the ground in front of him
  over: { ...STAND, h: 0.330, c: 0.390, back: 0, fz: 0.470, hz: -0.200, fx: 0.080, hx: 0.120, ff: 0.75, hf: 1, wide: 0.6, neck: -1.85, head: -0.82, tail: 0.35, ears: -0.2 },
  // his head on his arm
  mourn: { ...STAND, h: 0.330, c: 0.385, back: 0, fz: 0.470, hz: -0.200, fx: 0.080, hx: 0.120, ff: 0.75, hf: 1, wide: 0.6, neck: -1.72, head: -0.45, tail: 0.30, ears: -0.5 },
  growl: { ...STAND, h: 0.590, c: 0.560, back: 0.015, fz: 0.245, hz: -0.360, fx: 0.078, hx: 0.078, neck: -0.72, head: -0.02, tail: 0.18, ears: -0.9, jaw: 0.12 },
  // he knows that something is there
  wary: { ...STAND, h: 0.600, c: 0.580, back: 0.010, fz: 0.225, neck: -0.62, head: -0.06, tail: 0.02, ears: -0.4 },
  sniff: { ...STAND, h: 0.600, c: 0.560, fz: 0.250, neck: -1.42, head: -0.55, tail: -0.1, ears: 0.3 },
};
const KEYS = Object.keys(STAND);
// When each part of him begins to move from one hold to another, and how long it takes: a dog that gets up lifts his shoulders first, one that lies down lowers his hips first.
const FIRST = { c: 'c', ff: 'c', fz: 'c', fx: 'c', h: 'h', hf: 'h', hz: 'h', hx: 'h', wide: 'h', back: 'h' };

const mul3 = (o, a, b) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j]; return o; };
// Rows of a turn: yaw, then pitch, then roll.
const turn = (o, yaw, pitch, roll) => {
  const a = sin(yaw), b = cos(yaw), s = sin(pitch), c = cos(pitch), r = sin(roll), q = cos(roll);
  o[0] = b * q - a * s * r; o[1] = -b * r - a * s * q; o[2] = a * c; o[3] = c * r; o[4] = c * q; o[5] = s; o[6] = -a * q - b * s * r; o[7] = a * r - b * s * q; o[8] = b * c; return o;
};
const put = (o, m, x, y, z, p) => { o[0] = p[0] + m[0] * x + m[1] * y + m[2] * z; o[1] = p[1] + m[3] * x + m[4] * y + m[5] * z; o[2] = p[2] + m[6] * x + m[7] * y + m[8] * z; return o; };
const unit = (o) => { const l = hypot(o[0], o[1], o[2]) || 1; o[0] /= l; o[1] /= l; o[2] /= l; return o; };
// The frame of a bone that goes along d, whose left side looks towards s: three columns.
const frame = (d, s) => { const k = s[0] * d[0] + s[1] * d[1] + s[2] * d[2], x = unit([s[0] - d[0] * k, s[1] - d[1] * k, s[2] - d[2] * k]); return [x[0], d[1] * x[2] - d[2] * x[1], d[0], x[1], d[2] * x[0] - d[0] * x[2], d[1], x[2], d[0] * x[1] - d[1] * x[0], d[2]]; };
const back3 = (m) => [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]];
// A leg at rest: what brings each of its bones back to where it was drawn.
const legs = (P) => P.slice(1).map((p, i) => back3(frame(unit(less(p, P[i])), [1, 0, 0])));
const REST = { front: [legs(F), legs(F.map(flip))], hind: [legs(H), legs(H.map(flip))] };

// Two bones from a to c, bent towards p: where the joint between them is. c comes nearer when they cannot reach it.
function bent(a, c, la, lb, p) {
  let x = c[0] - a[0], y = c[1] - a[1], z = c[2] - a[2], d = hypot(x, y, z) || 1e-6; x /= d; y /= d; z /= d; const e = clamp(d, abs(la - lb) + 0.004, la + lb - 0.0015); if (e !== d) { c[0] = a[0] + x * e; c[1] = a[1] + y * e; c[2] = a[2] + z * e; d = e; }
  const k = (la * la - lb * lb + d * d) / (2 * d), h = sqrt(max(0, la * la - k * k)), s = p[0] * x + p[1] * y + p[2] * z, q = unit([p[0] - x * s, p[1] - y * s, p[2] - z * s]); return [a[0] + x * k + q[0] * h, a[1] + y * k + q[1] * h, a[2] + z * k + q[2] * h];
}

// Where his feet fall: hind left, front left, hind right, front right when he walks; two by two, crosswise, when he trots.
const FEET = [{ n: 'front', side: 0, walk: 0.25, trot: 0.5 }, { n: 'front', side: 1, walk: 0.75, trot: 1 }, { n: 'hind', side: 0, walk: 0, trot: 0 }, { n: 'hind', side: 1, walk: 0.5, trot: 0.5 }];
const STEP = 0.24;                                                               // seconds: one foot put somewhere else while he stands

export class Paws {
  constructor(matrices) {
    this.m = matrices; this.x = this.z = this.yaw = 0; this.vx = this.vz = this.spin = 0; this.speed = 0; this.t = 0; this.phase = 0; this.trot = 0;
    this.hold = 'stand'; this.now = { ...STAND }; this.goes = null; this.of = new Float32Array(NB * 3); this.r = Array.from({ length: NB }, () => new Float32Array(9)); this.world = new Float32Array(9);
    this.feet = FEET.map((f) => ({ ...f, x: 0, z: 0, y: 0, fx: 0, fz: 0, k: -1 })); this.bend = 0; this.look = null; this.gaze = { yaw: 0, pitch: 0, on: 0 }; this.wag = 0; this.wags = 0; this.shake = 0; this.push = 0; this.lift = 0; this.tremble = 0; this.steps = 0;
    this.ground = null; this.raised = 0;                                      // ground(x, z): how high it is where one of his feet stands, when it is not flat
    this.spots = [0.15, 0.15, 0.1, 0.1, 0.1, 0.1, 0.4].map((r) => [0, 0, 0, r]);            // where the ground under him is dark (gfx/shadows.js); the last one is wide, he is seen against it
  }

  // Somewhere else at once, his feet under him. as: how he holds himself.
  place(x, z, yaw, as = 'stand') { Object.assign(this, { x, z, yaw, vx: 0, vz: 0, spin: 0, speed: 0, bend: 0, shake: 0, hold: as, goes: null }); Object.assign(this.now, HOLDS[as]); for (const f of this.feet) { const [a, b] = this.under(f, x, z, yaw); f.x = a; f.z = b; f.y = 0; f.k = -1; } return this; }
  // From now on he holds himself like that. slow: how many times longer it takes.
  holds(as, slow = 1) {
    if (as === this.hold) return; const to = HOLDS[as], from = { ...this.now }, up = to.h + to.c > from.h + from.c, far = clamp((abs(to.h - from.h) + abs(to.c - from.c)) / 0.5, 0.25, 1), T1 = (0.35 + 0.35 * far) * slow, late = 0.38 * far * slow;
    this.hold = as; this.goes = { from, to, t: 0, c: [up ? 0 : late, T1], h: [up ? late : 0, T1], o: [0, 0.45 * slow], end: late + T1 };
  }
  get settled() { return !this.goes; }
  // Where a foot belongs when he stands there.
  under(f, x, z, yaw) { const { now: n } = this, a = (f.n === 'front' ? n.fx : n.hx) * (f.side ? -1 : 1), b = f.n === 'front' ? n.fz : n.hz, s = sin(yaw), c = cos(yaw); return [x + a * c + b * s, z - a * s + b * c]; }

  // dt seconds later he is there. on(foot): one of them has touched the ground.
  step(dt, x, z, yaw, on) {
    if (dt <= 0) return; const { now, feet } = this, vx = (x - this.x) / dt, vz = (z - this.z) / dt, spin = short(yaw - this.yaw) / dt; this.t += dt; this.x = x; this.z = z; this.yaw = yaw;
    this.vx = near(this.vx, vx, 14, dt); this.vz = near(this.vz, vz, 14, dt); this.spin = near(this.spin, spin, 9, dt); const v = (this.speed = hypot(this.vx, this.vz)); this.trot = near(this.trot, ease(clamp((v - 1.45) / 0.55)), 6, dt);
    if (this.goes) { const g = this.goes; g.t += dt; for (const k of KEYS) { const [a, b] = g[FIRST[k] || 'o']; now[k] = lerp(g.from[k], g.to[k], ease(clamp((g.t - a) / b))); } if (g.t >= g.end) this.goes = null; }
    // his feet
    const walks = v > 0.09 || abs(this.spin) > 1.1, L = 0.42 + 0.36 * v, f = walks ? max(v / L, abs(this.spin) * 0.28) : 0, duty = lerp(0.66, 0.48, this.trot); this.phase = (this.phase + f * dt) % 1; let up = 0; for (const q of feet) if (q.k >= 0) up++;
    if (!walks && up < 1) {                                                      // he stands: the one that is worst placed is put back under him
      let worst = null, far = 0.038; for (const q of feet) { const [a, b] = this.under(q, x, z, yaw), d = hypot(a - q.x, b - q.z); if (d > far) { far = d; worst = q; } } if (worst) { worst.k = 0; worst.fx = worst.x; worst.fz = worst.z; worst.alone = true; }
    }
    for (const q of feet) {
      if (walks) {
        const s = (this.phase + lerp(q.walk, q.trot, this.trot)) % 1, k = (s - duty) / (1 - duty); if (q.k < 0) { if (k >= 0 && k < 0.6) { q.k = 0; q.fx = q.x; q.fz = q.z; q.alone = false; } } if (q.k >= 0) { if (q.alone) q.k += dt / STEP; else q.k = k < 0 ? 1 : max(q.k, k); }
        const rest = f > 0 ? ((1 - clamp(q.k)) * (1 - duty)) / f : 0, half = f > 0 ? min(duty / f / 2, 0.4) : 0, [a, b] = this.under(q, x + this.vx * rest, z + this.vz * rest, yaw + this.spin * (rest + half * 0.5)); q.tx = a + this.vx * half; q.tz = b + this.vz * half;
      } else if (q.k >= 0) { q.k += dt / STEP; [q.tx, q.tz] = this.under(q, x, z, yaw); }
      if (q.k >= 0) { const k = clamp(q.k), e = ease(k), d = hypot(q.tx - q.fx, q.tz - q.fz); q.x = lerp(q.fx, q.tx, e); q.z = lerp(q.fz, q.tz, e); q.y = sin(PI * k ** 0.85) * min(0.03 + d * 0.11, 0.085) * (q.n === 'front' ? 1.15 : 1) * (1 - 0.7 * (q.n === 'front' ? now.ff : now.hf)); q.air = sin(PI * k); if (q.k >= 1) { q.k = -1; q.y = q.air = 0; this.steps++; on?.(q); } } else q.air = 0;
    }
    if (this.ground || this.raised > 0.001) this.raised = near(this.raised, this.ground ? feet.reduce((l, q) => l + (q.n === 'hind' ? this.ground(q.x, q.z) / 2 : 0), 0) : 0, 7, dt);
    this.bend = near(this.bend, clamp(this.spin * 0.22, -0.55, 0.55), 6, dt); this.wags = near(this.wags, this.wag, 4, dt); if (this.shake > 0) this.shake = max(0, this.shake - dt);
    // his eyes
    const g = this.gaze; let gy = 0, gp = 0, on_ = 0; if (this.look) { const dx = this.look.x - x, dz = this.look.z - z, s = sin(yaw), c = cos(yaw), lx = dx * c - dz * s, lz = dx * s + dz * c - 0.4; gy = clamp(atan2(lx, lz), -1.75, 1.75); gp = clamp(atan2((this.look.y ?? 0.5) - this.of[B.head * 3 + 1], max(0.3, hypot(lx, lz))), -0.7, 0.75); on_ = 1; }
    g.on = near(g.on, on_, 5, dt); g.yaw = near(g.yaw, gy, 6.5, dt); g.pitch = near(g.pitch, gp, 6.5, dt);
    this.poses();
  }

  bone(i, m, at) { const o = this.of, r = this.r[i]; for (let k = 0; k < 9; k++) r[k] = m[k]; o[i * 3] = at[0]; o[i * 3 + 1] = at[1]; o[i * 3 + 2] = at[2]; }
  from(i, j) { const a = AT[i], b = AT[j]; return put([0, 0, 0], this.r[i], b[0] - a[0], b[1] - a[1], b[2] - a[2], [this.of[i * 3], this.of[i * 3 + 1], this.of[i * 3 + 2]]); }

  poses() {
    const { now: n, gaze: g, t, trot } = this, v = min(this.speed, 2.6), go = clamp(v / 0.5), w = this.phase * TAU, m = new Float32Array(9), all = -this.bend, low = 1 - clamp((n.h - 0.2) / 0.35);
    // his trunk: carried by his hips, turned towards where his shoulders are. When he walks he sways a little; when he trots he bounces
    const sway = go * lerp(0.010, 0.004, trot) * sin(w), hop = go * lerp(-0.006 * cos(w * 2), 0.014 * cos(w * 2 + 0.6), trot), nod = go * (1 - trot) * 0.05 * sin(w * 2 + 1.1), pitch = Math.asin(clamp((n.c - n.h - RISE) / TRUNK, -0.9, 0.9)), hips = go * lerp(0.075, 0.03, trot) * sin(w + 0.5);
    const S = this.shake > 0 ? 0.30 * sin(PI * clamp(this.shake / 0.95)) ** 0.7 : 0, wave = (lag) => (S ? S * sin(this.t * 29 - lag) : 0), trem = this.tremble ? this.tremble * 0.012 * sin(t * 61) : 0;
    const p0 = [sway + trem, n.h + hop + this.lift + this.raised, T.pelvis[2] - n.back + 0.03 * this.push]; this.bone(B.pelvis, turn(m, all * -0.55 + hips, pitch * (1 + 0.25 * n.hf * (1 - low * 0.4)), wave(1.6) + go * 0.03 * sin(w + 0.4)), p0);
    this.bone(B.loin, turn(m, all * -0.30 + hips * 0.4, pitch, wave(1.0)), this.from(B.pelvis, B.loin)); this.bone(B.back, turn(m, all * 0.02, pitch * 0.96, wave(0.5)), this.from(B.loin, B.back)); this.bone(B.chest, turn(m, all * 0.30 - hips * 0.6, pitch * 0.92, wave(0) - go * 0.025 * sin(w)), this.from(B.back, B.chest));
    // his neck, his head. Where he looks is shared between them
    const y1 = all * 0.65 + g.yaw * g.on * 0.34, y2 = all * 0.9 + g.yaw * g.on * 0.66, y3 = all + g.yaw * g.on, up = g.pitch * g.on, P = this.push; this.bone(B.neck, turn(m, y1, pitch * 0.35 + n.neck + up * 0.25 + nod + P * 0.25, wave(-0.5) * 0.8), this.from(B.chest, B.neck));
    this.bone(B.nape, turn(m, y2, n.neck * 0.94 + up * 0.35 + nod + P * 0.35, wave(-0.8) * 1.1), this.from(B.neck, B.nape)); this.bone(B.head, turn(m, y3, n.head + up * 0.95 - nod * 0.5 - P * 0.05 + trem * 2, wave(-1.2) * 1.5), this.from(B.nape, B.head));
    this.bone(B.jaw, turn(m, y3, n.head + up * 0.95 - nod * 0.5 - P * 0.05 - n.jaw, wave(-1.2) * 1.5), this.from(B.head, B.jaw));
    for (const [i, s] of [[B.ear_l, 1], [B.ear_r, -1]]) { const flap = wave(-2.2 + s) * 2.2 + go * 0.10 * sin(w * 2 + s * 0.4); this.bone(i, turn(m, y3 + s * n.ears * -0.35, n.head + up * 0.95 + (n.ears < 0 ? -n.ears * 0.75 : -n.ears * 0.25), wave(-1.2) * 1.5 + s * (-0.35 * max(0, -n.ears) + 0.12 * max(0, n.ears)) + flap), this.from(B.head, i)); }
    // his tail hangs, and swings with his hips or by itself
    for (let i = 0; i < 4; i++) { const k = B.tail0 + i, wg = this.wags * 0.55 * sin(t * 15 - i * 0.7) * (0.55 + i * 0.25) - hips * (0.8 + i * 0.5) + wave(2.2 + i * 0.6) * 1.4; this.bone(k, turn(m, all * -0.55 + wg, pitch * (1 - 0.75 * n.hf) - n.tail * (0.75 + 0.16 * i) - go * 0.06 * i, 0), this.from(i ? k - 1 : B.pelvis, k)); }
    // his legs
    const s = sin(this.yaw), c = cos(this.yaw), own = (f) => { const dx = f.x - this.x, dz = f.z - this.z; return [dx * c - dz * s, f.y + (this.ground ? this.ground(f.x, f.z) : 0), dx * s + dz * c]; };
    for (const f of this.feet) if (f.n === 'front') this.front(f, own(f)); else this.hind(f, own(f));
    this.done(s, c);
  }

  // The leg that carries his shoulder: the blade follows it, the elbow bends backwards.
  front(f, p) {
    const n = this.now, e = f.side ? -1 : 1, i0 = f.side ? B.blade_r : B.blade_l, rest = REST.front[f.side], m = new Float32Array(9), o = new Float32Array(9), top = this.from(B.chest, i0), foot = [p[0], p[1] + lerp(F[4][1], 0.022, n.ff), p[2]];
    const reach = clamp((foot[2] - top[2] - (F[4][2] - F[0][2])) / 0.55, -0.6, 0.6), lean = lerp(LEAN.front - reach * 0.75 - f.air * 1.05, 1.50, n.ff), wrist = [foot[0], foot[1] + cos(lean) * WRIST, foot[2] - sin(lean) * WRIST];
    mul3(o, this.r[B.chest], turn(m, 0, reach * 0.42 * (1 - n.ff) + n.ff * 0.30, 0)); this.bone(i0, o, top); const from = put([0, 0, 0], o, (F[1][0] - F[0][0]) * e, F[1][1] - F[0][1], F[1][2] - F[0][2], top);
    const elbow = bent(from, wrist, ARM, FORE, [e * (0.10 + 0.35 * n.ff), 0.12, -1]); this.leg(i0 + 1, rest, 1, [from, elbow, wrist], e); this.stands(i0 + 3, rest, 3, wrist, foot, lerp(0, 0.05, n.ff), f.air, e);
  }
  // The leg that pushes him: the knee bends forwards, and what stands on the foot goes with the thigh.
  hind(f, p) {
    const n = this.now, e = f.side ? -1 : 1, i0 = f.side ? B.thigh_r : B.thigh_l, rest = REST.hind[f.side], from = this.from(B.pelvis, i0), foot = [p[0], p[1] + lerp(H[3][1], 0.021, n.hf), p[2]];
    const reach = clamp((foot[2] - from[2] - (H[3][2] - H[0][2])) / 0.5, -0.7, 0.7), lean = lerp(LEAN.hind + reach * 1.05 - f.air * 0.55, 1.52, n.hf), hock = [foot[0] - e * 0.015 * n.hf, foot[1] + cos(lean) * HOCK, foot[2] - sin(lean) * HOCK];
    const knee = bent(from, hock, THIGH, SHANK, [e * (0.10 + 1.0 * n.wide), 0.25 * n.hf, 1]); this.leg(i0, rest, 0, [from, knee, hock], e); this.stands(i0 + 2, rest, 2, hock, foot, 0, f.air, e);
  }
  leg(i, rest, r, P, e) { const a = less(P[1], P[0]), b = less(P[2], P[1]); let s = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; if (hypot(...s) < 1e-5) s = [1, 0, 0]; if (s[0] < 0) s = s.map((q) => -q); for (let k = 0; k < 2; k++) this.along(i + k, rest[r + k], P[k], k ? b : a, s); }
  stands(i, rest, r, top, foot, tip, air, e) { this.along(i, rest[r], top, less(foot, top), [1, 0, 0]); this.along(i + 1, rest[r + 1], foot, [0, -0.44 - 1.5 * air + tip * 4, 0.9 - 0.5 * air], [1, 0, 0]); }
  along(i, rest, at, d, side) { this.bone(i, mul3(new Float32Array(9), frame(unit([d[0], d[1], d[2]]), side), rest), at); }

  // From his own frame to the ground he walks on.
  done(s, c) {
    const { m, of, x, z } = this, W = this.world, q = new Float32Array(9); W[0] = c; W[1] = 0; W[2] = s; W[3] = 0; W[4] = 1; W[5] = 0; W[6] = -s; W[7] = 0; W[8] = c;
    for (let i = 0; i < NB; i++) {
      mul3(q, W, this.r[i]); const a = AT[i], px = x + of[i * 3] * c + of[i * 3 + 2] * s, py = of[i * 3 + 1], pz = z - of[i * 3] * s + of[i * 3 + 2] * c, k = i * 16;
      m[k] = q[0]; m[k + 1] = q[3]; m[k + 2] = q[6]; m[k + 3] = 0; m[k + 4] = q[1]; m[k + 5] = q[4]; m[k + 6] = q[7]; m[k + 7] = 0; m[k + 8] = q[2]; m[k + 9] = q[5]; m[k + 10] = q[8]; m[k + 11] = 0;
      m[k + 12] = px - (q[0] * a[0] + q[1] * a[1] + q[2] * a[2]); m[k + 13] = py - (q[3] * a[0] + q[4] * a[1] + q[5] * a[2]); m[k + 14] = pz - (q[6] * a[0] + q[7] * a[1] + q[8] * a[2]); m[k + 15] = 1;
    }
    const spot = (n, i, up = 0) => { const p = this.spots[n]; p[0] = x + of[i * 3] * c + of[i * 3 + 2] * s; p[1] = max(0, of[i * 3 + 1] - up); p[2] = z - of[i * 3] * s + of[i * 3 + 2] * c; }; spot(0, B.pelvis, 0.12); spot(1, B.chest, 0.2); spot(6, B.back, 0.4); spot(2, B.paw_l, 0.04); spot(3, B.paw_r, 0.04); spot(4, B.foot_l, 0.04); spot(5, B.foot_r, 0.04);
  }
  // A point of him, where it is now: given at rest, carried by a bone.
  at(i, p = AT[i], o = [0, 0, 0]) { const { m } = this, k = i * 16; o[0] = m[k] * p[0] + m[k + 4] * p[1] + m[k + 8] * p[2] + m[k + 12]; o[1] = m[k + 1] * p[0] + m[k + 5] * p[1] + m[k + 9] * p[2] + m[k + 13]; o[2] = m[k + 2] * p[0] + m[k + 6] * p[1] + m[k + 10] * p[2] + m[k + 14]; return o; }
  get nose() { return this.at(B.head, T.nose); }
}
