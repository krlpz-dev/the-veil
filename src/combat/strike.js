import { Vector3 } from 'three';
import { clamp, segSeg } from '../core/mathx.js';
import { J, SEG, isArm } from '../anim/skeleton.js';

const HIT = { s: 0, t: 0, d2: 0 }, E = { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0 };
const STEP = 0.06; // the tip never travels further than this between two tests
const CLOSE = 0.95 ** 2; // square of the distance under which a target stands inside the arms
const STEEL = 0.1; // two blades meet a little before they touch: they are flat, and nobody wants to miss that sound
const NEXT = { [J.LeftArm]: J.LeftForeArm, [J.LeftForeArm]: J.LeftHand, [J.RightArm]: J.RightForeArm, [J.RightForeArm]: J.RightHand, [J.LeftUpLeg]: J.LeftLeg, [J.LeftLeg]: J.LeftFoot, [J.RightUpLeg]: J.RightLeg, [J.RightLeg]: J.RightFoot };

// How far along its bone a limb is touched: 0 at the shoulder, 1 at the elbow.
function along(body, joint, x, y, z) {
  const n = NEXT[joint]; if (n === undefined) return 1;
  const p = body.pos, a = joint * 3, b = n * 3, ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
  return clamp(((x - p[a]) * ux + (y - p[a + 1]) * uy + (z - p[a + 2]) * uz) / (ux * ux + uy * uy + uz * uz || 1));
}

// Edge (guard -> tip) at fraction u of the step: the guard moves straight, the blade turns, its length is kept.
function at(e, u) {
  const v = 1 - u; E.ax = e.px * v + e.ax * u; E.ay = e.py * v + e.ay * u; E.az = e.pz * v + e.az * u;
  const dx = (e.qx - e.px) * v + (e.bx - e.ax) * u, dy = (e.qy - e.py) * v + (e.by - e.ay) * u, dz = (e.qz - e.pz) * v + (e.bz - e.az) * u;
  const l = Math.hypot(e.bx - e.ax, e.by - e.ay, e.bz - e.az), k = l / Math.max(Math.hypot(dx, dy, dz), 1e-6);
  E.bx = E.ax + dx * k; E.by = E.ay + dy * k; E.bz = E.az + dz * k;
}
// Squared distance between the edge and a capsule axis (or another edge) at fraction u.
function gap(e, c, u) {
  at(e, u); const v = 1 - u;
  segSeg(E.ax, E.ay, E.az, E.bx, E.by, E.bz, c.px * v + c.ax * u, c.py * v + c.ay * u, c.pz * v + c.az * u, c.qx * v + c.bx * u, c.qy * v + c.by * u, c.qz * v + c.bz * u, HIT);
  return HIT.d2;
}

// First instant (0..1 of the step) at which an edge touches a volume, or -1. Leaves the parameters in HIT.
export function sweep(e, c, r) {
  const far = Math.max(Math.hypot(e.ax - e.px, e.ay - e.py, e.az - e.pz), Math.hypot(e.bx - e.qx, e.by - e.qy, e.bz - e.qz)) + Math.max(Math.hypot(c.ax - c.px, c.ay - c.py, c.az - c.pz), Math.hypot(c.bx - c.qx, c.by - c.qy, c.bz - c.qz));
  const n = Math.min(Math.max(1, Math.ceil(far / STEP)), 24), r2 = r * r;
  if (gap(e, c, 0) <= r2) return 0;
  for (let i = 1; i <= n; i++) {
    if (gap(e, c, i / n) > r2) continue;
    let a = (i - 1) / n, b = i / n;
    for (let k = 0; k < 8; k++) { const m = (a + b) / 2; if (gap(e, c, m) <= r2) b = m; else a = m; }
    gap(e, c, b); return b;
  }
  return -1;
}

// The same edge a moment later, if nothing stops it.
const S1 = {}, S2 = {};
function ahead(e, o, k) {
  o.px = e.ax; o.py = e.ay; o.pz = e.az; o.qx = e.bx; o.qy = e.by; o.qz = e.bz;
  o.ax = e.ax + (e.ax - e.px) * k; o.ay = e.ay + (e.ay - e.py) * k; o.az = e.az + (e.az - e.pz) * k; o.bx = e.bx + (e.bx - e.qx) * k; o.by = e.by + (e.by - e.qy) * k; o.bz = e.bz + (e.bz - e.qz) * k; return o;
}

// One blow, from the moment it becomes dangerous to its end. step() once per simulation step while it is.
export class Strike {
  constructor(body, move, weapon = null) {
    this.body = body; this.move = move; this.weapon = weapon; this.energy = 1; this.stopped = false; this.hits = 0; this.n = 0;
    this.who = []; this.mask = []; this.deep = []; this.out = []; this.power = move.power || 0; this.blasted = false; this.met = new Set();
  }

  seen(target) { let i = this.who.indexOf(target); if (i < 0) { i = this.who.length; this.who.push(target); this.mask.push(0); this.deep.push(9); } return i; }
  // This target is out of the game for the rest of the blow (a dodge, the player already hurt).
  forget(target) { this.mask[this.seen(target)] = -1; }
  over(target) { return this.mask[this.who.indexOf(target)] === -1; }
  // How many others it has been through.
  others(target) { let n = 0; for (let i = 0; i < this.who.length; i++) if (this.who[i] !== target && this.mask[i] > 0) n++; return n; }

  // What cuts: the blade and its handle, or the bare hands, or the whole body of a charge.
  edges() {
    const b = this.body, m = this.move, l = this.list || (this.list = []); l.length = 0;
    if (b.weapon && b.blade.on && !m.hands) { l.push([b.blade, 'blade']); if (b.haft.on) l.push([b.haft, 'haft']); if (b.fists?.R.on) l.push([b.fists.R, 'guard']); return l; }
    const h = m.hands || 'both';
    if ((h === 'R' || h === 'both') && b.fists.R.on) l.push([b.fists.R, 'fist']);
    if ((h === 'L' || h === 'both') && b.fists.L.on) l.push([b.fists.L, 'fist']);
    if (m.board) for (const c of b.capsules) if (c.board && c.on) l.push([c, 'body']);
    if (m.leap) for (const c of b.capsules) if (c.on && (c.seg === SEG.torso || c.seg === SEG.head)) l.push([c, 'body']);
    return l;
  }

  step(targets) {
    const out = this.out; out.length = 0;
    if (this.stopped) return out;
    const b = this.body, inv = 1 / Math.max(b.dt, 1e-5);
    for (const [e, kind] of this.edges()) {
      const mx = (e.ax + e.bx) / 2, my = (e.ay + e.by) / 2, mz = (e.az + e.bz) / 2, half = Math.hypot(e.bx - e.ax, e.by - e.ay, e.bz - e.az) / 2 + Math.hypot(e.bx - e.qx, e.by - e.qy, e.bz - e.qz);
      for (const t of targets) {
        const o = t.body; if (!o || o === b) continue;
        const s = o.sphere, d = s.center, reach = s.radius + half + 0.1; if ((d.x - mx) ** 2 + (d.y - my) ** 2 + (d.z - mz) ** 2 > reach * reach) continue;
        const i = this.seen(t); if (this.mask[i] === -1) continue;
        if (kind === 'guard' && ((o.x - b.x) ** 2 + (o.z - b.z) ** 2 > CLOSE * b.scale ** 2 || out.some((k) => k.target === t))) continue; // breast against breast the blade passes behind them: the hilt strikes
        // steel against steel: both must be striking. Two blades about to cross meet each other before they meet anybody. Teeth do not stop anything.
        if (kind !== 'body' && kind !== 'guard' && !this.move.teeth && o.weapon && o.blade.on && t.phase === 'hit' && t.alive && !t.strike?.stopped && !(this.mask[i] & (1 << 20))) {
          const r = e.r + o.blade.r + STEEL, u = sweep(e, o.blade, r); if (u >= 0) { this.add(out, t, -1, u, e, kind, o.blade, inv).weapon = true; continue; }
          if (sweep(ahead(e, S1, 0.022 * inv), ahead(o.blade, S2, 0.022 * inv), r) >= 0) continue;
        }
        for (const c of o.capsules) {
          if (!c.on || this.mask[i] & (1 << c.seg) || (this.move.teeth && t.strike && isArm(c.seg))) continue;                  // teeth go past arms that are striking
          const u = sweep(e, c, e.r + c.r); if (u < 0) continue;
          const old = out.find((k) => k.target === t && k.seg === c.seg);
          if (old) { if (old.u <= u) continue; out.splice(out.indexOf(old), 1); }
          this.add(out, t, c.seg, u, e, kind, c, inv);
        }
      }
    }
    if (out.length > 1) out.sort((p, q) => p.u - q.u);
    if (this.weapon?.mows) for (let i = 0; i < out.length; i++) { const c = out[i]; if (c.edge === 'haft' && c.seg >= 0 && (this.mask[this.seen(c.target)] > 0 || out.slice(0, i).some((k) => k.target === c.target))) out.splice(i--, 1); }      // the wood that follows the blade out of somebody does not strike them again
    for (const c of out) { const i = this.seen(c.target); if (c.seg >= 0) this.mask[i] |= 1 << c.seg; else this.mask[i] |= 1 << 20; c.order = this.n++; }
    return out;
  }

  // A shock on the ground round a point (slam). Call once, when it lands.
  blast(targets, x, z, radius) {
    const out = this.out; out.length = 0; this.blasted = true;
    for (const t of targets) {
      if (!t.alive || t.body === this.body || this.mask[this.seen(t)] !== 0) continue;
      const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz); if (d > radius + (t.radius || 0.3)) continue;
      this.mask[this.seen(t)] = 1; const k = 1 / (d || 1), f = d < radius * 0.45 ? 1 : 0.65;
      out.push({ target: t, seg: SEG.pelvis, t: 0.5, along: 0.5, point: new Vector3(t.x - dx * k * 0.2, 0.5, t.z - dz * k * 0.2), vel: new Vector3(dx * k * 7, 4, dz * k * 7), speed: 8, u: 1, order: this.n++, edge: 'ground', falloff: f, weapon: false, waist: false, level: 0, strike: this });
    }
    return out;
  }

  add(out, target, seg, u, e, kind, c, inv) {
    const s = HIT.s, q = HIT.t, v = 1 - u;
    // point of the edge now and one step ago, and the same for the skin
    const x = e.ax + (e.bx - e.ax) * s, y = e.ay + (e.by - e.ay) * s, z = e.az + (e.bz - e.az) * s, x0 = e.px + (e.qx - e.px) * s, y0 = e.py + (e.qy - e.py) * s, z0 = e.pz + (e.qz - e.pz) * s;
    const sx = (c.ax + (c.bx - c.ax) * q - c.px - (c.qx - c.px) * q) * inv, sy = (c.ay + (c.by - c.ay) * q - c.py - (c.qy - c.py) * q) * inv, sz = (c.az + (c.bz - c.az) * q - c.pz - (c.qz - c.pz) * q) * inv;
    const vel = new Vector3((x - x0) * inv - sx, (y - y0) * inv - sy, (z - z0) * inv - sz);
    at(e, u); const bx = E.ax + (E.bx - E.ax) * s, by = E.ay + (E.by - E.ay) * s, bz = E.az + (E.bz - E.az) * s;
    const cx = (c.px + (c.qx - c.px) * q) * v + (c.ax + (c.bx - c.ax) * q) * u, cy = (c.py + (c.qy - c.py) * q) * v + (c.ay + (c.by - c.ay) * q) * u, cz = (c.pz + (c.qz - c.pz) * q) * v + (c.az + (c.bz - c.az) * q) * u;
    const l = Math.hypot(bx - cx, by - cy, bz - cz) || 1, k = Math.min(1, c.r / l), speed = vel.length(), point = new Vector3(cx + (bx - cx) * k, cy + (by - cy) * k, cz + (bz - cz) * k), a = this.body.aim; let t = s;
    if (kind === 'blade' && a && a.kind === 'thrust') { const i = this.seen(target); t = Math.min(a.depth(this.body, Math.hypot(point.x - this.body.x, point.z - this.body.z)), this.deep[i] + 0.04); this.deep[i] = Math.min(this.deep[i], t); } // a body that gives way does not change how far the point was meant to go
    const n = { target, seg, t, along: c.joint === undefined || !target.body.pos ? q : along(target.body, c.joint, point.x, point.y, point.z), point, vel, speed, u, order: 0, edge: kind === 'guard' ? 'haft' : kind, weapon: false, waist: seg === 0 || (seg === 1 && q < 0.45), level: speed > 0 ? Math.hypot(vel.x, vel.z) / speed : 0, strike: this };
    if (c.board && kind !== 'body') n.board = c.board; out.push(n); return n;
  }

  // Called by applyHit: what the contact took from the blow.
  spend(result, target = null) { this.hits++; if (target) this.met.add(target); this.energy = Math.max(0, this.energy - result.cost); if (!result.through || this.energy < 0.12) this.stopped = true; }
}
