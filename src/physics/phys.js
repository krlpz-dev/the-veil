// The weight of the dead. Everything loose lives here: corpses, limbs, heads, dropped steel.
// phys.step(dt) takes any dt: the solver cuts it into sub-steps of about 1/480 s.
import { bus } from '../core/bus.js';
import { HZ, integrate, solveJoints, solveNail, solveSelf, velocities, solveVelocities, capsules, gap, hitBody } from './rig.js';
import { Ground } from './ground.js';
import { Ragdoll } from './ragdoll.js';
import { Piece } from './piece.js';

export { Ragdoll } from './ragdoll.js';
export { Piece, weaponShape, limbShape } from './piece.js';

const DEPTH = -14, MAX_PIECES = 60, MAX_CROSS = 512;

export class Phys {
  constructor(emitter = bus) {
    this.bus = emitter; this.rigs = []; this.pieces = []; this.time = 0; this.seq = 1;
    this.ground = new Ground();
    this.xa = new Int32Array(MAX_CROSS); this.xb = new Int32Array(MAX_CROSS); this.xi = new Int32Array(MAX_CROSS); this.xk = new Int32Array(MAX_CROSS); this.nx = 0;
    this.used = new Uint8Array(512);
    this.pair = { d: 0, nx: 0, ny: 0, nz: 0, x: 0, y: 0, z: 0 };
  }

  setWorld(world = {}) { this.clear(); this.ground = new Ground(world); }
  clear() { for (const r of this.rigs) { r.owner.gone = true; r.asleep = true; } this.rigs.length = 0; this.pieces.length = 0; }

  // Kind: what falls that is not a man (carcass.js).
  addRagdoll(o, Kind = Ragdoll) { const d = new Kind(this, o); this.enter(d.rig); return d; }
  addPiece(o) {
    const p = new Piece(this, o); this.enter(p.rig); this.pieces.push(p);
    if (this.pieces.length > MAX_PIECES) this.drop(this.pieces[0]); // the oldest one makes room
    return p;
  }
  enter(r) { this.bounds(r); capsules(r); this.rigs.push(r); }
  drop(o) {
    const r = o.rig, i = this.rigs.indexOf(r); if (i < 0) return;
    this.rigs.splice(i, 1); o.gone = true; r.asleep = true;
    const k = this.pieces.indexOf(o); if (k >= 0) this.pieces.splice(k, 1);
    this.stir(r);
  }
  wake(r) { if (r.asleep && !r.owner.gone) { r.asleep = false; r.age = Math.max(r.age, 1.5); } r.calm = 0; }
  // What leaned on this one loses its support.
  stir(r) { for (const o of this.rigs) if (o.asleep && o !== r) { const R = o.br + r.br, x = o.cx - r.cx, y = o.cy - r.cy, z = o.cz - r.cz; if (x * x + y * y + z * z < R * R * 0.8) this.wake(o); } }

  bounds(r, dt = 0) {
    let x0 = 1e9, y0 = 1e9, z0 = 1e9, x1 = -1e9, y1 = -1e9, z1 = -1e9;
    const { nc, cB, on, wa, wb, cr } = r;
    capsules(r);
    for (let c = 0; c < nc; c++) {
      if (!on[cB[c]]) continue; const i = c * 3, R = cr[c];
      for (let e = 0; e < 2; e++) { const A = e ? wb : wa, x = A[i], y = A[i + 1], z = A[i + 2]; if (x - R < x0) x0 = x - R; if (x + R > x1) x1 = x + R; if (y - R < y0) y0 = y - R; if (y + R > y1) y1 = y + R; if (z - R < z0) z0 = z - R; if (z + R > z1) z1 = z + R; }
    }
    r.cx = (x0 + x1) / 2; r.cy = (y0 + y1) / 2; r.cz = (z0 + z1) / 2; if (r.nb === 1) y0 = Math.min(y0, r.p[1] - r.owner.size);
    let fall = 0; for (let b = 0; b < r.nb; b++) { const i = b * 3, v = Math.abs(r.w[i]) + Math.abs(r.w[i + 2]) - 5 * r.v[i + 1]; if (v > fall) fall = v; }
    r.low = y0 - 0.02 - fall * 0.24 * dt; // what may touch the ground before the next look
    x1 -= x0; y1 -= y0; z1 -= z0; r.br = Math.sqrt(x1 * x1 + y1 * y1 + z1 * z1) / 2 + 0.04;
  }

  step(dt) {
    if (!(dt > 0)) return;
    const n = Math.ceil(Math.min(dt, 1 / 30) / 0.0101); // a long step is several short ones
    for (let i = 0; i < n; i++) this.tick(Math.min(dt, 1 / 30) / n);
  }
  tick(dt) {
    const rigs = this.rigs, n = Math.max(1, Math.ceil(dt * HZ - 1e-6)), h = dt / n;
    let awake = 0;
    for (let i = 0; i < rigs.length; i++) {
      const r = rigs[i]; if (r.asleep) continue;
      awake++; r.owner.prepare(dt); this.bounds(r, dt); this.ground.look(r); r.hitV.fill(0);
      r.nxl = 0; for (let x = 0; x < r.nx; x++) if (r.on[r.xA[x]] && r.on[r.xB[x]] && gap(r, r.xA[x], r, r.xB[x], this.pair) < 0.05) r.xLive[r.nxl++] = x;
    }
    this.time += dt;
    if (!awake) return;
    this.crossPairs();
    for (let s = 0; s < n; s++) {
      for (let i = 0; i < rigs.length; i++) { const r = rigs[i]; if (r.asleep) continue; integrate(r, h); if (r.nj) { solveJoints(r, h); solveNail(r, h); solveSelf(r, h); } }
      if (this.nx) this.solveCross(h);
      for (let i = 0; i < rigs.length; i++) { const r = rigs[i]; if (r.asleep) continue; this.ground.solve(r, h); velocities(r, h); solveVelocities(r, h); }
    }
    for (let i = rigs.length - 1; i >= 0; i--) if (!rigs[i].asleep) this.after(rigs[i], dt);
  }

  // Which capsules of different things are close enough to meet during this step.
  crossPairs() {
    const rigs = this.rigs, p = this.pair; let n = 0; this.used.fill(0);
    for (let i = 0; i < rigs.length; i++) for (let j = i + 1; j < rigs.length; j++) {
      let A = rigs[i], B = rigs[j], a = i, b = j; if (A.asleep && B.asleep) continue;
      const x = A.cx - B.cx, y = A.cy - B.cy, z = A.cz - B.cz, R = A.br + B.br; if (x * x + y * y + z * z > R * R) continue;
      if (A.asleep) { const t = A; A = B; B = t; a = j; b = i; }
      for (let c = 0; c < A.nc; c++) {
        if (!A.on[A.cB[c]]) continue;
        const k = c * 3, ax = (A.wa[k] + A.wb[k]) / 2 - B.cx, ay = (A.wa[k + 1] + A.wb[k + 1]) / 2 - B.cy, az = (A.wa[k + 2] + A.wb[k + 2]) / 2 - B.cz, R1 = B.br + A.cr[c] + 0.3;
        if (ax * ax + ay * ay + az * az > R1 * R1) continue;
        for (let d = 0; d < B.nc; d++) {
          if (!B.on[B.cB[d]] || n >= MAX_CROSS) continue;
          if (gap(A, c, B, d, p) < 0.07) { this.xa[n] = a; this.xb[n] = b; this.xi[n] = c; this.xk[n] = d; n++; this.used[a] = 1; this.used[b] = 1; }
        }
      }
    }
    this.nx = n;
  }
  solveCross(h) {
    const rigs = this.rigs, p = this.pair;
    for (let i = 0; i < rigs.length; i++) if (this.used[i] && !rigs[i].asleep) capsules(rigs[i]);
    for (let n = 0; n < this.nx; n++) {
      const A = rigs[this.xa[n]], B = rigs[this.xb[n]], c = this.xi[n], d = this.xk[n], g = gap(A, c, B, d, p);
      if (g >= 0) continue;
      const a = A.cB[c], b = B.cB[d], v = -((A.v[a * 3] - B.v[b * 3]) * p.nx + (A.v[a * 3 + 1] - B.v[b * 3 + 1]) * p.ny + (A.v[a * 3 + 2] - B.v[b * 3 + 2]) * p.nz);
      if (B.asleep && v * A.m[a] > 5) this.wake(B); // a hard knock wakes the dead
      hitBody(A, a, B, b, p, -g, 0.6, h, B.asleep, A.age < 0.3 || B.age < 0.3 ? 0.3 : undefined); // what has just been cut off still overlaps the body: it is not spat out
      const i = A.nb > 1 ? a : A.ns; A.touch[i] = 0; if (v > A.hitV[i]) A.hitV[i] = v;
      if (!B.asleep) B.touch[B.nb > 1 ? b : B.ns] = 0;
    }
  }

  after(r, dt) {
    const o = r.owner; r.age += dt;
    let fast = 0, best = 0, who = -1, bad = false;
    for (let b = 0; b < r.nb; b++) {
      if (!r.on[b]) continue; const i = b * 3, v = r.v, w = r.w;
      const e = v[i] * v[i] + v[i + 1] * v[i + 1] + v[i + 2] * v[i + 2] + 0.012 * (w[i] * w[i] + w[i + 1] * w[i + 1] + w[i + 2] * w[i + 2]);
      if (!(e >= 0)) bad = true; if (e > fast) fast = e;
    }
    r.aloft += dt;
    for (let t = 0; t < r.touch.length; t++) {
      if (r.touch[t] === 0) { const loud = r.hitV[t] * Math.sqrt(r.m[r.nb > 1 ? t : 0]); if (r.hitV[t] > 0.9 && r.air[t] > 0.07 && loud > best) { best = loud; who = t; } r.air[t] = r.aloft = 0; } else r.air[t] += dt;
      r.touch[t] = 1;
    }
    if (bad) { this.drop(o); return; } // never let a broken body reach the screen
    if (o.settle) o.settle();
    if (r.cy < -0.9 && !o.fell) { o.fell = true; this.say('fall', r, 0, Math.sqrt(fast)); }
    if (r.cy < DEPTH) { this.drop(o); return; }
    if (r.nb > 1) { // a trunk often lands on its own arm: what counts is that it stops short
      const B = o.build, low = B.flat + 0.2 * B.s;
      for (let k = 0; k < 2; k++) {
        const b = k * 2, i = b * 3 + 1, y = r.v[i], stop = y - r.vy[k]; r.vy[k] = y; r.top[k] = Math.max(-y, r.top[k] * 0.93);
        if (r.on[b] && stop > 0.8 && r.top[k] > 1.2 && r.p[i] < low) { const loud = r.top[k] * Math.sqrt(r.m[b]); r.hitV[b] = Math.max(r.hitV[b], r.top[k]); if (loud > best) { best = loud; who = b; } }
      }
      const c = r.on[2] ? 2 : 0; r.down = !r.on[c] || r.p[c * 3 + 1] < low || r.age > 1.5;
    }
    if (who >= 0) this.knock(r, who, best);
    if (r.due >= 0 && this.time >= r.due) { r.due = -1; r.last = r.loud; r.loud = 0; r.said = this.time; this.say('land', r, r.nb > 1 ? r.who : 0, r.hard); }
    this.drag(r, dt);
    // once the trunk lies still, what still trembles is calmed
    if (r.nb > 1) {
      const m = r.on[2] ? 6 : r.on[0] ? 0 : -1, e = m < 0 ? Math.sqrt(fast) : Math.hypot(r.v[m], r.v[m + 1], r.v[m + 2]) + 0.12 * Math.hypot(r.w[m], r.w[m + 1], r.w[m + 2]); // a lone limb: its fastest part
      if (e < 0.22 && r.age > 0.5) r.quiet += dt; else r.quiet = 0;
      const k = r.quiet > 0.25 ? 1 - Math.min(0.5, dt * Math.min(20, (r.quiet - 0.25) * 26)) : 1;
      if (k < 1) for (let i = 0; i < r.nb * 3; i++) { r.v[i] *= k; r.w[i] *= k; }
    }
    // rest
    const tired = Math.max(0, r.quiet - 1.5), lim = 0.05 + 0.16 * Math.max(0, r.quiet - 0.4) + 0.05 * Math.max(0, r.age - 1.8) + 0.6 * tired * tired; // in the end everything stops
    if (fast < lim * lim) r.calm += dt; else r.calm = Math.max(0, r.calm - 2 * dt);
    if (r.calm > 0.2) { r.asleep = true; r.v.fill(0); r.w.fill(0); this.bounds(r); this.say('sleep', r, 0, 0); }
  }
  // A landing is announced once, by its hardest knock. What must be heard of a corpse is its trunk: knees and hands wait until it is down.
  knock(r, who, loud) {
    const t = this.time; let wait = 0.025;
    if (r.nb > 1) {
      const trunk = who < 3 || !(r.on[0] || r.on[2]); if (trunk ? t - r.said < 0.25 && loud < r.last * 1.2 : !r.down || r.due >= 0 || Math.max(r.top[0], r.top[1]) > 0.8) return;
      wait = 0.02; if (trunk && who !== 2 && r.on[2] && !r.down) { const v = -r.v[7], h = r.p[7] - r.owner.build.flat, T = (Math.sqrt(v * v + 2 * r.gravity * Math.max(0, h)) - v) / r.gravity; if (v > 1 && T < 0.34) wait = T + 0.02; } // the hips are down, the back comes next and harder
    } else if (t - r.said < 0.06) wait = 0.06;
    if (loud > r.loud) { r.loud = loud; r.who = who; r.hard = r.hitV[who]; }
    r.due = r.due < 0 ? t + wait : Math.min(r.due, t + wait);
  }
  // The trunk leaves a trace while it slides.
  drag(r) {
    const b = r.nb > 1 ? (r.on[2] ? 2 : 0) : 0, i = b * 3; if (!r.on[b] || (r.nb > 1 ? r.air[b] : r.aloft) > 0.03) { r.track = false; return; }
    const x = r.p[i], z = r.p[i + 2]; if (!r.track) { r.track = true; r.sx = x; r.sz = z; return; }
    const d = Math.hypot(x - r.sx, z - r.sz); if (d < 0.12) return;
    this.bus.emit('slide', { x, y: r.p[i + 1], z, x0: r.sx, z0: r.sz, speed: Math.hypot(r.v[i], r.v[i + 2]), mat: r.owner.mat, what: r.owner.what, ref: r.owner.ref, body: r.owner });
    r.sx = x; r.sz = z;
  }
  say(name, r, b, speed) {
    const i = b * 3, o = r.owner;
    this.bus.emit(name, { x: r.p[i], y: r.p[i + 1], z: r.p[i + 2], speed, mat: o.mat, what: o.what === 'body' && b === 3 ? 'head' : o.what === 'body' && b > 3 ? 'limb' : o.what, mass: r.m[b], ref: o.ref, body: o });
  }

  // The feet of the living push what lies there. Call it as often as you like: it sets a speed, it does not add one.
  kick(x, z, R, vx, vz) {
    const s = Math.hypot(vx, vz);
    for (const r of this.rigs) {
      const dx = r.cx - x, dz = r.cz - z, m = R + r.br; if (dx * dx + dz * dz > m * m || r.low > 0.4 || r.cy < -0.3) continue;
      for (let b = 0; b < r.nb; b++) {
        if (!r.on[b]) continue; const i = b * 3, ex = r.p[i] - x, ez = r.p[i + 2] - z, l = Math.hypot(ex, ez), reach = R + (r.nb > 1 ? 0.05 : Math.min(0.12, r.owner.size)); if (l > reach || r.p[i + 1] > 0.45) continue;
        const nx = l > 1e-4 ? ex / l : 1, nz = l > 1e-4 ? ez / l : 0, into = vx * nx + vz * nz; if (into < 0.15) continue;
        const heavy = r.nb > 1 ? 0.16 : Math.min(1, 6 / (r.m[b] + 3)), want = into * heavy; // corpses hardly move, heads roll away
        const have = r.v[i] * nx + r.v[i + 2] * nz; if (have >= want) continue;
        if (r.asleep) { if (s * heavy < 0.35) continue; this.wake(r); }
        r.v[i] += nx * (want - have); r.v[i + 2] += nz * (want - have);
        if (r.nb === 1 && r.p[i + 1] < 0.3) r.v[i + 1] = Math.max(r.v[i + 1], Math.min(0.9, want * 0.22));
      }
    }
  }
}

export const phys = new Phys();
