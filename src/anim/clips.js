import { J, JOINTS, MIRROR, NJ, PARENT, POSE, fk } from './skeleton.js';
import { qmul, qmuli, qimul, qnorm, qrot } from './flat.js';

const KT = 1 / 4096, KQ = 1 / 32767;

// One movement: hips position and 24 local rotations per frame, as 16-bit integers.
export class Clip {
  constructor(name, def, data, base, fps) {
    this.name = name; this.n = def.frames; this.fps = fps; this.loop = !!def.loop; this.data = data; this.base = base;
    this.speed = def.speed || 0; this.root = def.root || 'inplace';
    this.marks = def.marks && Number.isFinite(def.marks.hit0) ? def.marks : null;
    this.travel = Array.isArray(def.travel) && def.travel.length > 1 ? def.travel : null;
    // A loop whose last picture is the first one again must not show it twice.
    this.span = this.loop && this.n > 1 && this.closed() ? this.n - 1 : this.loop ? this.n : this.n - 1;
    this.dur = Math.max(1, this.span) / fps;
    this.feet = null; this.mirrored = null; this.hands = def.hands || null; this.def = def;
  }

  closed() {
    const a = this.base, b = this.base + (this.n - 1) * POSE, d = this.data;
    let worst = 0;
    for (let i = 0; i < NJ; i++) { let s = 0; for (let k = 3; k < 7; k++) s += d[a + i * 4 + k] * KQ * d[b + i * 4 + k] * KQ; worst = Math.max(worst, 1 - Math.abs(s)); }
    return worst < 2e-4;
  }

  // Pose at time t (seconds of the clip) into a flat POSE array.
  sample(t, o) {
    const d = this.data;
    let f = t * this.fps, i, j;
    if (this.loop) { f %= this.span; if (f < 0) f += this.span; i = f | 0; j = i + 1; if (j >= this.n) j = 0; }
    else { f = f < 0 ? 0 : f > this.n - 1 ? this.n - 1 : f; i = f | 0; j = i + 1 < this.n ? i + 1 : i; }
    const u = f - i, v = 1 - u, a = this.base + i * POSE, b = this.base + j * POSE;
    const tv = v * KT, tu = u * KT;
    o[0] = d[a] * tv + d[b] * tu; o[1] = d[a + 1] * tv + d[b + 1] * tu; o[2] = d[a + 2] * tv + d[b + 2] * tu;
    for (let k = 3; k < POSE; k += 4) {
      const ax = d[a + k], ay = d[a + k + 1], az = d[a + k + 2], aw = d[a + k + 3], bx = d[b + k], by = d[b + k + 1], bz = d[b + k + 2], bw = d[b + k + 3];
      const s = ax * bx + ay * by + az * bz + aw * bw < 0 ? -u : u;
      const x = ax * v + bx * s, y = ay * v + by * s, z = az * v + bz * s, w = aw * v + bw * s, l = 1 / Math.sqrt(x * x + y * y + z * z + w * w || 1);
      o[k] = x * l; o[k + 1] = y * l; o[k + 2] = z * l; o[k + 3] = w * l;
    }
    return o;
  }

  // Is this foot (0 left, 1 right) on the ground at time t?
  down(side, t) { let f = Math.round(t * this.fps); if (this.loop) f = ((f % this.span) + this.span) % this.span; return this.feet[side][f < 0 ? 0 : f >= this.n ? this.n - 1 : f]; }

  // Seconds after its landing at which this foot, on the ground, is that far in front of the body.
  carrying(side, front) {
    const z = this.ahead[side], from = Math.round(this.strike[side] * this.fps), n = this.span; let best = 0, far = 1e9;
    for (let i = 0; i < n && this.feet[side][(from + i) % n]; i++) { const a = z[(from + i) % n] - front, b = z[(from + i + 1) % n] - front, u = a > 0 && b < 0 ? a / (a - b) : 0, d = u > 0 ? 0 : Math.abs(a); if (d < far) { far = d; best = i + u; } }
    return best / this.fps;
  }

  // Metres already travelled forward at time t, as a fraction of the whole blow.
  travelled(t) {
    const T = this.travel; if (!T) return -1;
    const f = Math.min(Math.max(t * this.fps, 0), T.length - 1), i = f | 0, j = Math.min(i + 1, T.length - 1), all = T[T.length - 1] - T[0];
    return Math.abs(all) < 0.02 ? -1 : (T[i] + (T[j] - T[i]) * (f - i) - T[0]) / all;
  }
}

// All the movements of one character.
export class ClipSet {
  constructor(skel, json, bin, capsules = null, first = null) {      // first: what is done to the clips before anything is measured on them
    this.skel = skel; this.map = new Map();
    const fps = json.fps || 30, src = new Int16Array(bin instanceof ArrayBuffer ? bin : bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
    const order = (json.joints || JOINTS).map((n) => JOINTS.indexOf(n)), same = order.every((v, i) => v === i);
    let data = src;
    if (!same) { // columns in another order: put them in ours once
      data = new Int16Array(src.length);
      for (let f = 0; f + POSE <= src.length; f += POSE) { for (let k = 0; k < 3; k++) data[f + k] = src[f + k]; order.forEach((to, from) => { if (to >= 0) for (let k = 0; k < 4; k++) data[f + 3 + to * 4 + k] = src[f + 3 + from * 4 + k]; }); }
    }
    // `offset` may count bytes or 16-bit words: the first quaternion tells which.
    const unit = (o) => { let s = 0; for (let k = 3; k < 7; k++) s += (data[o + k] * KQ) ** 2; return Math.abs(s - 1) < 0.02 && o % POSE === 0; };
    for (const [name, def] of Object.entries(json.clips)) {
      const base = json.unit !== 'int16' && Number.isInteger(def.offset / 2) && unit(def.offset / 2) ? def.offset / 2 : def.offset;
      this.map.set(name, new Clip(name, def, data, base, fps));
    }
    first?.(this);
    for (const c of this.map.values()) { if (capsules && !c.loop && !c.def.deep) surface(c, skel, capsules); contacts(c, skel); }
  }

  has(name) { return this.map.has(name) || (name === 'parry' && this.map.has('parry_sword')); }
  // A movement made here: { frames, data, marks, travel }
  add(name, def, fps) { const c = new Clip(name, { loop: false, root: def.travel ? 'motion' : 'inplace', ...def }, def.data, 0, fps); contacts(c, this.skel); this.map.set(name, c); return c; }

  get(name, mirror = false) {
    const c = this.map.get(name) || this.map.get(stand(name, this.map)) || this.map.values().next().value;
    if (!mirror) return c;
    return c.mirrored || (c.mirrored = flip(c, this.skel));
  }
}

// What to play when a character does not know a movement.
const STAND = {
  light3: ['thrust', 'heavy', 'light1'], thrust: ['light3', 'light1', 'slash'], chop: ['heavy', 'light1', 'slash'], stab1: ['thrust', 'light1'], stab2: ['stab1', 'thrust', 'light2'], light2: ['light1'], heavy: ['chop', 'light1'],
  slash: ['light1'], slash1: ['slash', 'light1'], slash2: ['slash1', 'light2'], judgment: ['heavy', 'chop', 'slash1'], lunge: ['thrust', 'claw1', 'slash1', 'light1'], claw1: ['claw2'], claw2: ['claw1'], sweep: ['slam', 'claw1'], slam: ['sweep', 'claw1'], charge: ['run'],
  parry: ['parry_sword', 'guard'], parried: ['hurt'],
  walk: ['advance', 'run'], run: ['walk'], advance: ['walk'], guard: ['idle'], scratch: ['idle'], kneel: ['idle'], roar: ['scream', 'idle'], scream: ['roar', 'idle'], roll: ['dodge'], dodge: ['roll', 'run'], rise: ['idle'], crawl: ['idle'], death: ['hurt'], hurt: ['idle'],
};
const stand = (name, map) => { for (const n of STAND[name] || []) if (map.has(n)) return n; return 'idle'; };

// Nobody rolls under the ground (unless he comes out of a hole: `deep`): where the trunk, the head or the arms of a clip go through it, the hips come up by as much.
function surface(c, skel, capsules) {
  const n = c.n, d = c.data, p = new Float32Array(NJ * 3), q = new Float32Array(NJ * 4), pose = new Float32Array(POSE), v = new Float32Array(3); let up = new Float32Array(n), most = 0;
  for (let f = 0; f < n; f++) {
    c.sample(f / c.fps, pose); fk(skel, pose, p, q); let low = 9;
    for (const k of capsules) if (k.seg < 7) for (const e of [k.a, k.b]) { qrot(v, 0, q, k.joint * 4, e[0], e[1], e[2]); low = Math.min(low, p[k.joint * 3 + 1] + v[1] - k.r); }
    up[f] = Math.max(0, -low - 0.01); most = Math.max(most, up[f]);
  }
  if (most < 0.08) return;                                            // a finger in the grass is no reason to float
  for (let t = 0; t < 2; t++) up = up.map((x, i) => Math.max(x, (up[Math.max(i - 1, 0)] + 2 * x + up[Math.min(i + 1, n - 1)]) / 4));
  for (let f = 0; f < n; f++) d[c.base + f * POSE + 1] += Math.round(up[f] / KT);
}

// When each foot is on the ground, frame by frame, and when it lands (for the phase of walks and runs).
function contacts(c, skel) {
  const n = c.n, p = new Float32Array(NJ * 3), q = new Float32Array(NJ * 4), pose = new Float32Array(POSE);
  const feet = [J.LeftFoot, J.RightFoot], toes = [J.LeftToeBase, J.RightToeBase], y = [new Float32Array(n), new Float32Array(n)], z = [new Float32Array(n), new Float32Array(n)], x = [new Float32Array(n), new Float32Array(n)];
  for (let f = 0; f < n; f++) {
    c.sample(f / c.fps, pose); if (c.loop && f === c.span) c.sample(0, pose);
    fk(skel, pose, p, q);
    for (let s = 0; s < 2; s++) { y[s][f] = Math.min(p[feet[s] * 3 + 1] - skel.bindPos[feet[s] * 3 + 1], p[toes[s] * 3 + 1] - skel.bindPos[toes[s] * 3 + 1]); z[s][f] = p[feet[s] * 3 + 2]; x[s][f] = p[feet[s] * 3]; }
  }
  if (c.loop && c.speed > 0) c.ahead = z;                                                      // how far in front of the body each foot is
  c.feet = [new Uint8Array(n), new Uint8Array(n)]; c.strike = [0, 0.5 * c.dur];
  for (let s = 0; s < 2; s++) {
    let low = 1e9; for (let f = 0; f < n; f++) low = Math.min(low, y[s][f]);
    low = Math.max(low, -0.06);
    for (let f = 0; f < n; f++) {
      const a = Math.max(0, f - 1), b = Math.min(n - 1, f + 1), dt = (b - a) / c.fps || 1, trav = c.travel ? (c.travel[Math.min(b, c.travel.length - 1)] - c.travel[Math.min(a, c.travel.length - 1)]) / dt : c.speed;
      const v = Math.hypot((x[s][b] - x[s][a]) / dt, (z[s][b] - z[s][a]) / dt + trav);
      c.feet[s][f] = y[s][f] < low + 0.045 && (v < 0.9 || (c.speed > 0 && v < c.speed * 0.6)) ? 1 : 0;
    }
    // the maker of the clip knows best
    const told = c.def.feet?.[s ? 'Right' : 'Left'];
    if (told) { c.feet[s].fill(0); for (let f = told[0]; f <= told[1]; f++) { const i = c.loop ? ((f % c.span) + c.span) % c.span : f; if (i < n) c.feet[s][i] = 1; } if (c.loop && c.span < n) c.feet[s][n - 1] = c.feet[s][0]; }
    if (c.loop && c.speed > 0) { // landing: first picture on the ground after some in the air
      let best = 0; for (let f = 0; f < c.span; f++) { let k = 0; while (k < c.span && c.feet[s][(f + k) % c.span]) k++; if (k > best && !c.feet[s][(f + c.span - 1) % c.span]) { best = k; c.strike[s] = f / c.fps; } }
      if (!best) { let far = -1e9; for (let f = 0; f < c.span; f++) if (z[s][f] > far) { far = z[s][f]; c.strike[s] = f / c.fps; } }
    }
  }
}

// The same movement seen in a mirror (left becomes right), kept as a new clip.
function flip(c, skel) {
  const out = new Int16Array(c.n * POSE), pose = new Float32Array(POSE), wq = new Float32Array(NJ * 4), mq = new Float32Array(NJ * 4), t = new Float32Array(4), l = new Float32Array(4);
  for (let f = 0; f < c.n; f++) {
    c.sample(c.loop && f === c.span ? 0 : f / c.fps, pose);
    for (let i = 0; i < NJ; i++) if (PARENT[i] < 0) wq.set(pose.subarray(3, 7), 0); else qmul(wq, i * 4, wq, PARENT[i] * 4, pose, 3 + i * 4);
    for (let i = 0; i < NJ; i++) {
      const m = MIRROR[i];
      qmuli(t, 0, wq, m * 4, skel.bindQuat, m * 4); t[1] = -t[1]; t[2] = -t[2]; // reflection across x = 0
      qmul(mq, i * 4, t, 0, skel.bindQuat, i * 4);
    }
    const o = f * POSE;
    out[o] = Math.round(-pose[0] / KT); out[o + 1] = Math.round(pose[1] / KT); out[o + 2] = Math.round(pose[2] / KT);
    for (let i = 0; i < NJ; i++) {
      if (PARENT[i] < 0) l.set(mq.subarray(0, 4)); else qimul(l, 0, mq, PARENT[i] * 4, mq, i * 4);
      qnorm(l, 0);
      for (let k = 0; k < 4; k++) out[o + 3 + i * 4 + k] = Math.round(l[k] / KQ);
    }
  }
  const m = Object.create(Clip.prototype);
  Object.assign(m, c, { data: out, base: 0, feet: [c.feet[1], c.feet[0]], strike: [c.strike[1], c.strike[0]], ahead: c.ahead && [c.ahead[1], c.ahead[0]], mirrored: c });
  return m;
}
