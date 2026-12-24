// What an animal does, on top of how it walks (src/anim/paws.js): a leap, a blow of its snout, a start. Its feet stay where they are planted, its body bends over them.
// It answers to the same names as the movements of a man (src/anim/animator.js): play, pose, stop, loco, recoil, bite, drive.
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (k) => k * k * (3 - 2 * k), DONE = 1e-3;

// The keys of a gesture as curves, one for each thing that changes: worked out once.
const KNOWN = new WeakMap();
function curves(m) {
  const known = KNOWN.get(m); if (known) return known; const all = {}, is = {};
  for (const [, v] of m.keys) if (v) for (const k in v) { all[k] ||= []; is[k] = 0; }
  for (const [t, v] of m.keys) for (const k in all) { if (v === 0) is[k] = 0; else if (k in v) is[k] = v[k]; all[k].push([t, is[k]]); }
  KNOWN.set(m, all); return all;
}
function at(l, u, soft = true) { let i = 1; while (i < l.length - 1 && u > l[i][0]) i++; const [a, x] = l[i - 1], [b, y] = l[i], k = clamp((u - a) / Math.max(b - a, 1e-6)); return x + (y - x) * (soft ? ease(k) : k); }

export class Moves {
  constructor(paws, table) {
    this.paws = paws; this.table = table; this.act = null; this.time = 0; this.drive = 0; this.weight = 1; this.still = null; this.low = null; this.slow = 0; this.depth = 0; this.more = {};
    this.clips = { has: (name) => name in table || name in paws.k.HOLDS };
  }

  // One gesture. With wind, hit, end (seconds of the game) it is a blow; otherwise `dur`. onPhase says 'hit', 'recover', 'end'.
  play(name, o = {}) {
    const m = this.table[name]; if (!m) { this.pose(name, o); return null; } const blow = o.hit > 0, W = blow ? Math.max(o.wind || 0.05, 0.03) : 0, H = blow ? o.hit : 0, E = blow ? Math.max(o.end || 0.3, 0.05) : 0; if (this.paws.flies) this.paws.lands();
    this.act = { name, m, all: curves(m), blow, W, H, E, dur: blow ? W + H + E : Math.max(o.dur || 0.5, 0.05), t: 0, phase: blow ? 'wind' : 'act', onPhase: o.onPhase || null, from: { ...this.more }, over: Math.max(o.blend ?? 0.08, 0.02), done: 0, gone: 0 }; this.drive = 0; return this.act;
  }
  // How it holds itself from now on, and nothing else.
  pose(name, o = {}) { this.still = name || null; this.paws.holds(name && name in this.paws.k.HOLDS ? name : 'stand', o.slow || 1); }
  stop() { this.act = null; this.drive = 0; if (this.paws.flies) this.paws.lands(); }
  loco() {}
  style() {}
  // What it holds between its teeth, or what its head has met, holds it: time nearly stops for it.
  bite(seconds, depth) { this.slow = Math.max(this.slow, seconds); this.depth = depth; }
  // Its blow has met iron: nothing more comes of it.
  recoil() { const a = this.act; if (!a?.blow || a.phase === 'recover') return; a.t = Math.max(a.t, a.W + a.H); }

  update(dt) {
    this.time += dt; this.drive = 0; const a = this.act, { more } = this; let on = false;
    if (!a) { const e = Math.exp(-10 * dt); for (const k in more) { more[k] *= e; if (Math.abs(more[k]) < DONE) delete more[k]; else on = true; } return on; }
    let step = dt; if (this.slow > 0) { this.slow -= dt; step *= 1 - this.depth; } a.t += step;
    if (a.phase === 'wind' && a.t >= a.W) { a.phase = 'hit'; a.onPhase?.('hit'); if (this.act !== a) return true; }
    if (a.phase === 'hit' && a.t >= a.W + a.H) { a.phase = 'recover'; a.onPhase?.('recover'); if (this.act !== a) return true; }
    const u = !a.blow ? clamp(a.t / a.dur) : a.t < a.W ? a.t / a.W : a.t < a.W + a.H ? 1 + (a.t - a.W) / a.H : Math.min(3, 2 + (a.t - a.W - a.H) / a.E), k = ease(clamp(a.t / a.over));
    for (const q in a.from) if (!(q in a.all)) { more[q] = a.from[q] * (1 - k); if (k >= 1) { delete more[q]; delete a.from[q]; } }
    for (const q in a.all) { const v = at(a.all[q], u); more[q] = k < 1 ? (a.from[q] || 0) * (1 - k) + v * k : v; }
    if (a.m.go) { const f = at(a.m.go, u, false); this.drive = Math.max(0, f - a.gone); a.gone = Math.max(a.gone, f); }
    if (a.m.does) while (a.done < a.m.does.length && u >= a.m.does[a.done][0]) this.paws[a.m.does[a.done++][1]]();
    if (a.t >= a.dur) { this.act = null; if (this.paws.flies) this.paws.lands(); a.onPhase?.('end'); }
    return true;
  }
}

// How it gives way when something strikes it, on springs. Everything ends in how it holds itself, so its feet stay where they are. The same outside as for a man (src/anim/react.js).
const STIFF = 150, DAMP = 17, MOST = { roll: 0.42, turn: 0.7, h: 0.16, c: 0.16, back: 0.16, neck: 0.6 };
export class Flinch {
  constructor() { this.give = 1; this.h = new Float32Array(3); this.hv = new Float32Array(3); this.x = {}; this.v = {}; for (const k in MOST) this.x[k] = this.v[k] = 0; this.live = false; this.yaw = 0; }
  calm() { for (const k in MOST) this.x[k] = this.v[k] = 0; this.h.fill(0); this.hv.fill(0); this.live = false; }
  // The push of a blow, in the world, and where on it.
  shove(pos, dx, dy, dz, power, seg) {
    const s = Math.sin(this.yaw), c = Math.cos(this.yaw), side = dx * c - dz * s, ahead = dx * s + dz * c, p = Math.min(power, 3.2) * this.give, v = this.v; this.live = true;
    v.roll -= side * p * (seg === 2 ? 0.9 : 2.0); v.back -= ahead * p * 0.8; if (seg === 2) { v.turn += side * p * 4.2; v.neck -= (0.6 + ahead * 0.6) * p * 2.2; } else v.turn += side * p * (seg >= 3 && seg <= 6 ? 1.4 : -0.9);
    const front = seg === 2 || (seg >= 3 && seg <= 6) || seg === 1; v[front ? 'c' : 'h'] -= p * 0.75; v[front ? 'h' : 'c'] -= p * 0.25; this.hv[0] += dx * p * 0.35; this.hv[2] += dz * p * 0.35;
  }
  // A start of one part of it. j: which joint, in the numbers of a man; x, y, z as he would turn there.
  kick(j, x, y, z) { this.live = true; const v = this.v; if (j >= 4 && j <= 7) { v.neck -= x * 0.10; v.turn += y * 0.10; } else if (j < 4) { v.c -= Math.abs(x) * 0.03; v.roll += z * 0.06; v.turn += y * 0.04; } else v[j < 16 ? 'c' : 'h'] -= 0.05 * Math.hypot(x, y, z); }
  step(dt) {
    if (!this.live) return false; let e = 0; const { x, v, h, hv } = this, f = Math.exp(-DAMP * dt); for (const k in MOST) { v[k] = (v[k] - x[k] * STIFF * dt) * f; x[k] = clamp(x[k] + v[k] * dt, -MOST[k], MOST[k]); e += Math.abs(x[k]) + Math.abs(v[k]) * 0.05; }
    for (let i = 0; i < 3; i++) { hv[i] = (hv[i] - h[i] * STIFF * dt) * f; h[i] = clamp(h[i] + hv[i] * dt, -0.12, 0.12); e += Math.abs(h[i]); } if (e < 2e-3) this.calm(); return this.live;
  }
}
