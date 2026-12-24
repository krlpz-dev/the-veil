import { J, NJ, PARENT, POSE } from './skeleton.js';
import { qexp, qimul, qmul, qmuli, qnlerp, qnorm, qrot } from './flat.js';
import { aim, frame, hang, reach } from './limb.js';
import { clamp, damp, lerp, smooth, wrapPi } from '../core/mathx.js';

// On all fours, and far too large for it. The back is an arch, the head hangs in front of it near the ground, the hands and the feet are planted far from the body.
// The right hand has a sword as long as she is, its point on the ground: she leans on it as on a fourth leg. Everything is found in the world, as for those who crawl (crawl.js): what is planted does not slide.
// All lengths are shares of her arm, from the shoulder to the wrist.

const V = new Float32Array(12), Q = new Float32Array(16), P = new Float32Array(NJ * 3), R = new Float32Array(NJ * 4), IDENT = new Float32Array([0, 0, 0, 1]);
const ARMS = [[J.LeftArm, J.LeftForeArm, J.LeftHand], [J.RightArm, J.RightForeArm, J.RightHand]], LEGS = [[J.LeftUpLeg, J.LeftLeg, J.LeftFoot, J.LeftToeBase], [J.RightUpLeg, J.RightLeg, J.RightFoot, J.RightToeBase]];
// How far each joint of the back is bent forward (0 stands, 1.57 lies flat), how much of the rearing, of the turn and of the roll it takes.
const BACK = [[J.Hips, 1.22, 0.55, 0.12, 0.3], [J.Spine02, 1.34, 0.75, 0.35, 0.55], [J.Spine01, 1.58, 0.9, 0.7, 0.8], [J.Spine, 1.86, 1, 1, 1], [J.neck, 1.98, 1.1, 1.05, 0.7], [J.Head, 0.98, 0.6, 1.1, 0.4]];
// Where each of them stands when she does not move: in front, to its side.
const HOME = [[1.02, 0.62], [1.12, 0.66], [-0.98, 0.52], [-0.86, 0.56]], GRIP = [0.86, 0.66, 1.3];                                     // left hand, point of the sword, left foot, right foot; the fist that holds the sword: in front, to its side, up
const FAR = 0.34, STEP = 0.40, OPPOSITE = [1, 0, 3, 2];
const long = (p, j) => Math.hypot(p[j * 3], p[j * 3 + 1], p[j * 3 + 2]), ease = (k) => k * k * (3 - 2 * k), mix3 = (a, b, k) => a.map((v, i) => lerp(v, b[i], k));

// What she does with her body. Each key: when (in the time of the blow: 0..1 it goes up, 1..2 it strikes, 2..3 she comes back) and what. hand: a fist, in front, to the left, up, from the ground under her; blade: where the point is seen from the fist;
// rear: how far she stands up. down: how low the chest goes. turn: to the left. go: how far the whole body leans forward. Between two keys everything goes from one to the other.
const arc = (a, r, up) => [Math.cos(a) * r + 0.35, Math.sin(a) * r, up], out = (a, up) => [Math.cos(a), Math.sin(a), up];
export const DEEDS = {
  // The long sword, all round in front of her, at the height of a man's belt. From her right to her left, then back.
  mow: { sword: [[0, null], [0.8, { hand: arc(-1.9, 0.86, 0.86), blade: out(-2.15, 0.1), turn: -0.5, roll: 0.12, down: 0.05 }], [1, { hand: arc(-1.95, 0.88, 0.84), blade: out(-2.3, 0.08), turn: -0.55, roll: 0.14, down: 0.08 }], [1.5, { hand: arc(-0.2, 0.95, 0.52), blade: out(-0.15, -0.1), turn: 0.05, down: 0.16 }], [2, { hand: arc(1.15, 0.72, 0.56), blade: out(1.5, -0.06), turn: 0.52, roll: -0.12, down: 0.12 }], [2.4, { hand: arc(1.2, 0.7, 0.6), blade: out(1.7, -0.08), turn: 0.45, roll: -0.08, down: 0.08 }], [3, null]] },
  back: { sword: [[0, null], [0.85, { hand: arc(1.35, 0.7, 0.66), blade: out(1.95, 0.02), turn: 0.58, roll: -0.12, down: 0.08 }], [1, { hand: arc(1.35, 0.7, 0.66), blade: out(2.05, 0.02), turn: 0.6, roll: -0.12, down: 0.1 }], [1.5, { hand: arc(0.1, 0.95, 0.5), blade: out(0.1, -0.1), turn: 0.05, down: 0.16 }], [2, { hand: arc(-1.4, 0.9, 0.58), blade: out(-1.6, -0.05), turn: -0.5, roll: 0.12, down: 0.1 }], [2.4, { hand: arc(-1.4, 0.88, 0.62), blade: out(-1.7, -0.08), turn: -0.4, down: 0.06 }], [3, null]] },
  // From above, all of it, on one line.
  fell: { sword: [[0, null], [0.78, { hand: [0.5, -0.42, 2.0], blade: [-0.55, -0.12, 0.85], rear: 0.52, turn: -0.2 }], [1, { hand: [0.42, -0.4, 2.08], blade: [-0.72, -0.1, 0.7], rear: 0.6, turn: -0.22 }], [1.55, { hand: [1.22, -0.26, 1.42], blade: [0.7, 0, 0.72], rear: 0.2, go: 0.2 }], [2, { hand: [1.3, -0.2, 0.2], blade: [1, 0.02, -0.05], rear: -0.05, down: 0.3, go: 0.34 }], [2.55, { hand: [1.28, -0.2, 0.18], blade: [1, 0.02, -0.04], down: 0.28, go: 0.3 }], [3, null]] },
  // The point, a long way in front of her, and she follows it.
  run: { sword: [[0, null], [0.8, { hand: [-0.1, -0.72, 0.62], blade: [1, 0.12, -0.04], turn: -0.45, down: 0.26, go: -0.3 }], [1, { hand: [-0.2, -0.74, 0.6], blade: [1, 0.13, -0.03], turn: -0.5, down: 0.3, go: -0.36 }], [1.7, { hand: [1.35, -0.2, 0.6], blade: [1, 0.02, -0.06], turn: 0.22, down: 0.18, go: 0.3 }], [2.3, { hand: [1.38, -0.18, 0.5], blade: [1, 0.02, -0.08], turn: 0.24, down: 0.2, go: 0.3 }], [3, null]] },
  // Her left hand comes down flat on whoever is close.
  palm: { free: [[0, null], [0.75, { hand: [0.62, 0.42, 1.86], fingers: [0.4, 0, 1], rear: 0.34, turn: 0.18, roll: 0.16 }], [1, { hand: [0.56, 0.42, 1.94], fingers: [0.1, 0, 1], rear: 0.4, turn: 0.2, roll: 0.18 }], [2, { hand: [1.02, 0.16, 0.05], fingers: [1, -0.15, 0], rear: 0, turn: -0.12, down: 0.22, go: 0.16 }], [2.5, { hand: [1.02, 0.16, 0.05], fingers: [1, -0.15, 0], turn: -0.1, down: 0.2, go: 0.14 }], [3, null]] },
  // The same hand, low, from the outside.
  rake: { free: [[0, null], [0.8, { hand: [0.5, 1.12, 0.5], fingers: [0.4, 1, 0.3], turn: 0.42, roll: -0.08 }], [1, { hand: [0.45, 1.15, 0.52], fingers: [0.3, 1, 0.3], turn: 0.46 }], [1.5, { hand: [1.15, 0.4, 0.26], fingers: [1, 0.2, -0.1], turn: -0.05, down: 0.14 }], [2, { hand: [0.9, -0.42, 0.3], fingers: [0.4, -1, 0], turn: -0.46, down: 0.1 }], [3, null]] },
  // She stands up, higher than the walls, and falls with all her weight.
  crush: { sword: [[0, null], [0.8, { hand: [0.42, -0.75, 1.72], blade: [0.15, -0.35, 1], rear: 1, go: -0.18 }], [1, { hand: [0.4, -0.75, 1.78], blade: [0.1, -0.35, 1], rear: 1.08, go: -0.2 }], [2, { hand: [1.02, -0.62, 0.32], blade: [0.8, -0.35, -0.1], rear: -0.04, down: 0.34, go: 0.3 }], [2.55, { hand: [1.02, -0.62, 0.32], blade: [0.8, -0.35, -0.1], down: 0.3, go: 0.26 }], [3, null]], free: [[0, null], [0.8, { hand: [0.62, 0.55, 1.85], fingers: [0.3, 0.1, 1] }], [1, { hand: [0.6, 0.55, 1.92], fingers: [0.1, 0.1, 1] }], [2, { hand: [1.08, 0.36, 0.05], fingers: [1, 0.1, 0] }], [2.55, { hand: [1.08, 0.36, 0.05], fingers: [1, 0.1, 0] }], [3, null]] },
};
const BODY = ['rear', 'down', 'turn', 'roll', 'go'];

export class Prowl {
  // thick: half the thickness of her pelvis.
  constructor(skel, thick) {
    this.skel = skel; this.out = new Float32Array(POSE); this.was = new Float32Array(POSE); this.t = 0; this.four = true; this.steel = false; this.gq = null; this.onHold = null; this.K = new Float32Array(NJ * 4); this.arm = []; this.leg = [];
    const b = skel.bindPos, q = skel.bindQuat, d = (i, j) => [b[j * 3] - b[i * 3], b[j * 3 + 1] - b[i * 3 + 1], b[j * 3 + 2] - b[i * 3 + 2]];
    for (let i = 0; i < 2; i++) {
      const [a, f, h] = ARMS[i], u = d(a, f), v = d(f, h), l = Math.hypot(...u), g = (v[0] * u[0] + v[1] * u[1] + v[2] * u[2]) / (l * l), e = [-(v[0] - u[0] * g), -(v[1] - u[1] * g), -(v[2] - u[2] * g) - 0.12];
      hang(this.K, a * 4, q, a * 4, ...u, ...e); hang(this.K, f * 4, q, f * 4, ...v, ...e); hang(this.K, h * 4, IDENT, 0, 0, 1, 0, i ? 1 : -1, 0, 0); this.arm.push({ l1: long(skel.pos, f), l2: long(skel.pos, h), x: 0, y: 0, z: 0, f: [0, 0, 1], b: [0, 1, 0] });
      const [t, k, n, o] = LEGS[i], toe = d(n, o); hang(this.K, t * 4, q, t * 4, ...d(t, k), 0, 0, 1); hang(this.K, k * 4, q, k * 4, ...d(k, n), 0, 0, 1); hang(this.K, n * 4, q, n * 4, toe[0], 0, toe[2], 0, 1, 0); this.leg.push({ l1: long(skel.pos, k), l2: long(skel.pos, n), x: 0, y: 0, z: 0 });
    }
    this.L = this.arm[0].l1 + this.arm[0].l2; this.thick = thick; this.blade = 1.42 * this.L;                                              // blade: from the fist to the point
    let l = 0; for (const j of [J.Spine02, J.Spine01, J.Spine, J.neck]) l += long(skel.pos, j); this.ahead = l * 0.66;                    // her place is under her chest
    this.stood = HOME.map(() => ({ x: 0, z: 0, x0: 0, z0: 0, t: 1, T: STEP, y: 0, known: false }));
    this.now = { rear: 0, down: 0, turn: 0, roll: 0, go: 0 }; this.fist = [0, 0, 0]; this.way = [0, 0, -1]; this.free = [0, 0, 0]; this.fingers = [1, 0, 0]; this.w = [0, 0]; this.pain = 0; this.rest = 0; this.asleep = 0; this.bob = 0; this.known = false; this.px = this.pz = this.pyaw = 0; this.vx = this.vz = this.spin = 0;
  }
  begin() { this.known = false; this.t = 0; }

  // Between two keys. null: as she is when she does nothing.
  between(keys, t, rest) {
    let i = 0; while (i < keys.length - 2 && t > keys[i + 1][0]) i++; const [a, A] = keys[i], [b, B] = keys[i + 1], k = clamp((t - a) / (b - a)), e = b <= 1 || a >= 2 ? ease(k) : k, o = this.deed ||= {}, from = A || rest, to = B || rest;
    for (const n of BODY) o[n] = lerp(from[n] || 0, to[n] || 0, e); o.hand = mix3(from.hand || rest.hand, to.hand || rest.hand, e); if (rest.blade) o.blade = swing(from.blade || rest.blade, to.blade || rest.blade, e); if (rest.fingers) o.fingers = mix3(from.fingers || rest.fingers, to.fingers || rest.fingers, e); return o;
  }

  // act: what the animator is playing, name: which blow it is.
  step(dt, x, y, z, yaw, missing, act, steel, gq, name = null) {
    const { L, now, stood, skel } = this, sy = Math.sin(yaw), cy = Math.cos(yaw); this.was.set(this.out); this.steel = steel; this.gq = gq; this.t += dt; this.sy = sy; this.cy = cy; this.y = y;
    if (!this.known) { this.px = x; this.pz = z; this.pyaw = yaw; this.vx = this.vz = this.spin = 0; }
    this.vx = damp(this.vx, clamp((x - this.px) / dt, -9, 9), 14, dt); this.vz = damp(this.vz, clamp((z - this.pz) / dt, -9, 9), 14, dt); this.spin = damp(this.spin, clamp(wrapPi(yaw - this.pyaw) / dt, -4, 4), 10, dt); this.px = x; this.pz = z; this.pyaw = yaw;
    const v = Math.hypot(this.vx, this.vz), deed = act?.blow ? DEEDS[name] : null, sore = act && !act.blow && (act.name === 'hurt' || act.name === 'parried' || act.name === 'knees' || act.name === 'hauled' || act.name === 'listen');
    const cries = act && !act.blow && act.name === 'roar' ? Math.sin(Math.PI * clamp(act.t / act.dur) ** 0.7) : 0; this.cries = damp(this.cries || 0, cries, 9, dt); this.asleep = damp(this.asleep, this.rest, this.rest ? 3 : 1.7, dt); this.pain = damp(this.pain, sore ? 1 : 0, sore ? 18 : 5, dt);
    const at = (f, o) => [x + (sy * f + cy * o) * L, z + (cy * f - sy * o) * L];

    // what is planted
    const lifts = [!!deed?.free, !!deed?.sword, false, false];
    for (let i = 0; i < 4; i++) {
      const s = stood[i], side = i % 2 ? -1 : 1, crouch = i < 2 ? 1 - 0.25 * this.asleep : 1; let [f, o] = HOME[i]; const [gx, gz] = at(f * crouch, o * side);
      if (!this.known) { s.x = s.x0 = gx; s.z = s.z0 = gz; s.t = 1; s.y = 0; continue; }
      if (s.t < 1) {
        s.t = Math.min(1, s.t + dt / s.T); const e = ease(s.t), a = s.T * (1 - s.t) + 0.12; let tx = gx + this.vx * a, tz = gz + this.vz * a; { const w = this.spin * a, dx = tx - x, dz = tz - z; tx = x + dx * Math.cos(w) + dz * Math.sin(w); tz = z - dx * Math.sin(w) + dz * Math.cos(w); }
        s.x = lerp(s.x0, tx, e); s.z = lerp(s.z0, tz, e); s.y = Math.sin(Math.PI * s.t) * 0.22 * L * (i === 1 ? 0.6 : 1); if (s.t >= 1) { s.y = 0; if (!lifts[i]) this.onHold?.(i, s.x, s.z, v); }
      } else {
        const far = Math.hypot(s.x - gx, s.z - gz) / L, mate = stood[OPPOSITE[i]], cross = stood[3 - i], most = lifts[i] ? 0.02 : v > 0.3 || Math.abs(this.spin) > 0.3 ? FAR : FAR * 0.55, urgent = far > 0.8;
        if (lifts[i]) { s.x = gx; s.z = gz; } else if (far > most && (urgent || (mate.t >= 1 && (cross.t >= 1 || cross.t < 0.4)))) { s.t = 0; s.T = clamp(STEP - 0.05 * v, 0.17, STEP); s.x0 = s.x; s.z0 = s.z; }
      }
    }

    // the blow
    const grip = this.gripOf(stood[1], x, z), rest = { hand: grip.hand, blade: grip.way }, idle = { hand: this.local(stood[0].x, 0.05 * L + stood[0].y, stood[0].z, x, z), fingers: [1, 0.25, -0.05 + stood[0].y * 0.8] };
    let t = 0; if (act?.blow) { const { wind: W, hit: H, dur: D } = act; t = act.t < W ? act.t / W : act.t < W + H ? 1 + (act.t - W) / H : 2 + clamp((act.t - W - H) / Math.max(D - W - H, 0.05)); }
    const S = deed?.sword ? { ...this.between(deed.sword, t, rest) } : null, F = deed?.free ? { ...this.between(deed.free, t, idle) } : null, B = S || F, quick = deed ? (t > 0.95 && t < 2.1 ? 60 : 16) : 7;
    for (const n of BODY) now[n] = damp(now[n], B ? B[n] : 0, quick, dt);
    const go = (g, to, k) => { for (let i = 0; i < 3; i++) g[i] = this.known ? damp(g[i], to[i], k, dt) : to[i]; };
    go(this.fist, (S || rest).hand, S ? (quick > 20 ? 90 : 22) : 13); go(this.way, (S || rest).blade, S ? (quick > 20 ? 90 : 22) : 13); go(this.free, (F || idle).hand, F ? (quick > 20 ? 90 : 22) : stood[0].t < 1 ? 60 : 24); go(this.fingers, (F || idle).fingers, F ? 40 : 14); this.known = true;

    // the trunk: it goes up and down with what is in the air, and it breathes
    const air = stood.reduce((a, s) => a + (s.t < 1 ? Math.sin(Math.PI * s.t) : 0), 0), left = (stood[0].t < 1 ? 1 : 0) - (stood[1].t < 1 ? 1 : 0); this.bob = damp(this.bob, 0.035 * air, 9, dt); this.sway = damp(this.sway || 0, left * 0.07, 8, dt);
    const sleep = this.asleep, hips = L * (lerp(0.86, 0.36, sleep) - 0.5 * now.down * 0.6 + 0.1 * Math.max(0, now.rear) - this.bob - 0.12 * this.pain), forth = (now.go - 0.12 * this.pain - 0.1 * this.cries) * L;
    P[0] = x - sy * (this.ahead - forth); P[1] = y + hips; P[2] = z - cy * (this.ahead - forth); let n = 0;
    const breath = Math.sin(this.t * 1.5) * 0.018, rear = now.rear * 1.05 - now.down * 0.42 + this.cries * 0.34 - this.pain * 0.1 - sleep * 0.12;
    for (let i = 0; i < NJ; i++) {
      const i4 = i * 4, p = PARENT[i]; if (p >= 0) this.join(i, p);
      if (n < 6 && BACK[n][0] === i) { const [, pitch, r, tw, ro] = BACK[n++], head = i === J.Head, neck = i === J.neck; this.bent(i, pitch - rear * r + (neck ? 0.18 * sleep - 0.3 * this.cries : 0) + (head ? 0.75 * sleep - 0.45 * this.cries + 0.45 * this.pain : breath), yaw + now.turn * tw * (head ? 0.4 : 1) + (n > 2 ? this.spin * 0.06 : 0) + (head || neck ? this.pain * 0.4 : 0), (now.roll + this.sway) * ro); }
      else if (i === J.LeftShoulder || i === J.RightShoulder) this.bent(i, 1.72 - rear * 0.95, yaw + now.turn, (now.roll + this.sway));
      else if (i === J.head_end || i === J.headfront) qmul(R, i4, R, p * 4, skel.quat, i4);
    }

    // where the hands and the feet are in the world
    const [l, r] = this.arm, put = (a, h) => { a.x = x + (sy * h[0] + cy * h[1]) * L; a.y = y + h[2] * L; a.z = z + (cy * h[0] - sy * h[1]) * L; }, turned = (f, o, u) => { const m = Math.hypot(f, o, u) || 1; return [(sy * f + cy * o) / m, u / m, (cy * f - sy * o) / m]; };
    put(l, this.free); put(r, this.fist); l.f = turned(...this.fingers); { const u = l.f[1]; l.b = [-l.f[0] * u, 1 - u * u, -l.f[2] * u]; if (u > 0.8) l.b = turned(1, 0, 0); } r.f = turned(...this.way); const flat = deed?.sword && name !== 'fell' && name !== 'crush'; r.b = flat ? [0, 1, 0] : turned(0, 1, 0);
    for (let i = 0; i < 2; i++) { const s = stood[i + 2], a = this.leg[i]; a.x = s.x; a.y = y + 0.075 * L + s.y; a.z = s.z; a.up = s.y / L; }
    for (let i = 0; i < 2; i++) { this.limb(i, P, R); this.stands(i, P, R); }

    const o = this.out; o[0] = 0; o[1] = P[1] - y; o[2] = -(this.ahead - forth); qexp(Q, 0, 0, -yaw, 0); qmul(o, 3, Q, 0, R, 0); qnorm(o, 3);
    for (let i = 1; i < NJ; i++) { qimul(o, 3 + i * 4, R, PARENT[i] * 4, R, i * 4); qnorm(o, 3 + i * 4); } if (this.t <= dt * 1.5) this.was.set(o);
  }
  // From the world to what she sees: in front, to her left, up; shares of her arm.
  local(px, up, pz, x, z) { const dx = px - x, dz = pz - z, { sy, cy, L } = this; return [(dx * sy + dz * cy) / L, (dx * cy - dz * sy) / L, up / L]; }
  // The point is on the ground: the fist is above it, as far as the blade is long, and as near as it can be to where she likes to have it.
  gripOf(s, x, z) {
    const p = this.local(s.x, s.y, s.z, x, z), k = 1 - 0.3 * this.asleep, dx = GRIP[0] * k - p[0], dy = -GRIP[1] - p[1], b = this.blade / this.L, q = Math.hypot(dx, dy) || 1, m = Math.min(q, 0.8 * b), low = Math.min(Math.sqrt(b * b - m * m), GRIP[2] * k), a = Math.sqrt(Math.max(b * b - low * low, 0));
    return { hand: [p[0] + (dx / q) * a, p[1] + (dy / q) * a, p[2] + low], way: [(-dx / q) * a / b, (-dy / q) * a / b, -low / b] };
  }

  join(i, p) { const o = this.skel.pos; qrot(P, i * 3, R, p * 4, o[i * 3], o[i * 3 + 1], o[i * 3 + 2]); P[i * 3] += P[p * 3]; P[i * 3 + 1] += P[p * 3 + 1]; P[i * 3 + 2] += P[p * 3 + 2]; }
  bent(i, pitch, yaw, roll) { qexp(Q, 0, pitch, 0, 0); qexp(Q, 4, 0, 0, roll); qmul(Q, 8, Q, 4, Q, 0); qexp(Q, 0, 0, yaw, 0); qmul(Q, 4, Q, 0, Q, 8); qmul(R, i * 4, Q, 4, this.skel.bindQuat, i * 4); qnorm(R, i * 4); }
  socket(j, pos, quat) { const o = this.skel.pos, p = PARENT[j]; qrot(V, 0, quat, p * 4, o[j * 3], o[j * 3 + 1], o[j * 3 + 2]); for (let i = 0; i < 3; i++) pos[j * 3 + i] = V[i] += pos[p * 3 + i]; }
  bones(u, f, h, pos, quat) { const o = this.skel.pos; for (const [a, b] of [[u, f], [f, h]]) { qrot(pos, b * 3, quat, a * 4, o[b * 3], o[b * 3 + 1], o[b * 3 + 2]); for (let i = 0; i < 3; i++) pos[b * 3 + i] += pos[a * 3 + i]; } }

  // An arm, from its shoulder to what it holds. The elbow is up and out, like the leg of a spider.
  limb(i, pos, quat) {
    const a = this.arm[i], [u, f, h] = ARMS[i], { K, sy, cy } = this, S = i ? -1 : 1; this.socket(u, pos, quat);
    const k = reach(V[0], V[1], V[2], a.x, a.y, a.z, a.l1, a.l2, S * cy * 0.75 - sy * 0.35, 0.7, -S * sy * 0.75 - cy * 0.35); aim(quat, u * 4, K, u * 4, k.ux, k.uy, k.uz, k.px, k.py, k.pz); aim(quat, f * 4, K, f * 4, k.vx, k.vy, k.vz, k.px, k.py, k.pz);
    if (i && this.steel) { frame(Q, 12, ...a.f, ...a.b); qmuli(quat, h * 4, Q, 12, this.gq, 0); qnorm(quat, h * 4); } else aim(quat, h * 4, K, h * 4, ...a.f, ...a.b); this.bones(u, f, h, pos, quat);
  }
  // A leg: the knee is far out and higher than the hip.
  stands(i, pos, quat) {
    const l = this.leg[i], [u, k, n, t] = LEGS[i], { K, sy, cy } = this, S = i ? -1 : 1; this.socket(u, pos, quat);
    const r = reach(V[0], V[1], V[2], l.x, l.y, l.z, l.l1, l.l2, S * cy * 0.8 + sy * 0.55, 0.75, -S * sy * 0.8 + cy * 0.55); aim(quat, u * 4, K, u * 4, r.ux, r.uy, r.uz, r.px, r.py, r.pz); aim(quat, k * 4, K, k * 4, r.vx, r.vy, r.vz, r.px, r.py, r.pz);
    aim(quat, n * 4, K, n * 4, sy * 0.85 + S * cy * 0.5, -0.25 - (l.up || 0), cy * 0.85 - S * sy * 0.5, 0, 1, 0); this.bones(u, k, n, pos, quat); const o = this.skel.pos; qrot(pos, t * 3, quat, n * 4, o[t * 3], o[t * 3 + 1], o[t * 3 + 2]); for (let c = 0; c < 3; c++) pos[t * 3 + c] += pos[n * 3 + c]; qmul(quat, t * 4, quat, n * 4, this.skel.quat, t * 4);
  }
  // After the springs have moved her: what is planted stays where it is.
  lock(pos, quat) { for (let i = 0; i < 2; i++) { this.limb(i, pos, quat); this.stands(i, pos, quat); } }
}

// From one direction to another round her, not through her.
function swing(a, b, k) {
  const fa = Math.hypot(a[0], a[1]), fb = Math.hypot(b[0], b[1]), ha = Math.atan2(a[1], a[0]), hb = Math.atan2(b[1], b[0]), up = lerp(a[2], b[2], k); if (fa < 0.35 || fb < 0.35) { const m = mix3(a, b, k), l = Math.hypot(...m) || 1; return m.map((v) => v / l); }
  const h = ha + (hb - ha) * k, f = lerp(fa, fb, k), l = Math.hypot(f, up) || 1; return [(Math.cos(h) * f) / l, (Math.sin(h) * f) / l, up / l];
}
