import { Vector3 } from 'three';
import { clamp, lerp, TAU } from '../../core/mathx.js';
import { Batch, MODE } from './batch.js';
import { Particles, DRAW, LAND } from './particles.js';
import { CELL } from './atlas.js';
import { Trails } from './trails.js';
import { Cleaves } from './cleave.js';
import { Flames, FIRE, burns } from './flames.js';
import { Mist } from './mist.js';
import { Smoke } from './smoke.js';
import { Drift } from './drift.js';
import { Beams } from './beams.js';
import { Specks } from './specks.js';
import { Souls } from './souls.js';
import { Crows } from './crows.js';
import { Rats } from './rats.js';
import { Shades } from './shade.js';
import { Moths } from './moths.js';
import { Ribbons } from './ribbons.js';
import { Flock } from './flock.js';
import { Voids } from './void.js';
import { Field } from './field.js';
import { Black } from './black.js';
import { Rift } from './rift.js';
import { kindOf } from './blood.js';
import { lightUniforms, gale } from './lighting.js';
import { BIOMES } from '../../data/biomes.js';

const R = Math.random, rr = (a, b) => a + (b - a) * Math.random(), pick = (a) => a[(Math.random() * a.length) | 0];
// Blood in the air, linear: thick, thin, shine (3 + strength of the glints; 0: takes no light at all), speed.
const BLOOD = [
  { a: [0.074, 0.0022, 0.0030], b: [0.185, 0.0060, 0.0062], wet: 3.34, slow: 1 },
  { a: [0.0042, 0.0052, 0.0046], b: [0.015, 0.019, 0.017], wet: 3.80, slow: 0.74 },
  { a: [0, 0, 0], b: [0, 0, 0], wet: 0, slow: 0.9 },
];
const LEAD = 0.07;                           // seconds already gone when a wound appears: the frozen picture of the blow shows a gesture, not a dot
const LURE = [[1.7, 0.065], [1.1, 0.085], [0.6, 0.10]];                                    // the pale patch round what lies there: metres across, how strong
const GLINTS = 16, EYES = 16, SPURTS = 16;
const wrap = (v, s) => v - Math.floor(v / s + 0.5) * s;
const within = (p, x, z) => { let on = false; for (let a = 0, c = p.length - 1; a < p.length; c = a++) if (p[a][1] > z !== p[c][1] > z && x < ((p[c][0] - p[a][0]) * (z - p[a][1])) / (p[c][1] - p[a][1]) + p[a][0]) on = !on; return on; };

export class Fx {
  constructor(stage) {
    this.stage = stage; this.time = 0; this.wind = 0.4; this.biome = 'foret'; this.land = BIOMES.foret;
    this.parts = new Particles(600); this.shades = new Shades(); this.batch = new Batch(2000); this.trails = new Trails(); this.cleaves = new Cleaves(); this.flames = new Flames(); this.mist = new Mist(); this.smoke = new Smoke(); this.drift = new Drift(); this.specks = new Specks(); this.beams = new Beams(); this.souls = new Souls(this); this.voids = new Voids(); this.field = new Field(); this.black = new Black(); this.black.flames = this.flames; this.flock = new Flock(stage); this.crows = new Crows(); this.rats = new Rats(); this.moths = new Moths(); this.ribbons = new Ribbons(); this.rift = new Rift(stage);
    this.parts.onLand = (i, vx, vy, vz) => this._land(i, vx, vy, vz);
    this.struck = { x: 0, y: 0, z: 0, t: 9 };                                   // where the last true blow went in, and how long ago
    this.glintsN = 0; this.gl = Array.from({ length: GLINTS }, () => ({ on: false, x: 0, y: 0, z: 0, size: 1, t: 0, dur: 0.12, kind: 0, rot: 0 }));
    this.eyeN = 0; this.ey = Array.from({ length: EYES }, () => ({ ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, k: 0, seed: 0 }));
    this.sp = Array.from({ length: SPURTS }, () => ({ on: false, getP: null, getDir: null, t: 0, dur: 1, kind: 0, phase: 0, last: -1, acc: 0 }));
    this.lures = new Map();                                                       // what lies there and can be taken: key -> { x, y, z, k, to, left, seed }
    this.late = Array.from({ length: 12 }, () => ({ t: 0, x: 0, z: 0, size: 0, stretch: 1, angle: 0, kind: 0 }));
    this.cut = { x: 1, y: 0, z: 0, n: -1, side: 1 }; this.frame = 0;
    this.motes = new Float32Array(64 * 5); for (let i = 0; i < this.motes.length; i++) this.motes[i] = R();
    const s = stage?.scene; if (s) s.add(this.shades.mesh, this.mist.mesh, this.smoke.mesh, this.drift.mesh, this.beams.mesh, this.specks.mesh, this.flames.mesh, this.trails.mesh, this.cleaves.mesh, this.batch.mesh, this.crows.mesh, this.rats.mesh, this.moths.mesh, this.ribbons.mesh, this.flock.mesh);
  }
  resize(w, h) { this.batch.uniforms.uRes.value.set(w, h); }
  build(zone) {
    this.clear(); this.ambient(zone?.biome ?? 'foret', zone?.snow); this.flames.clear();
    this._light(zone); this.moths.settle(zone, this.flames.list); this.ribbons.settle(zone);
    this._floor(zone); this.mist.build(zone, this.stage?.map); this.smoke.build(zone?.smokes || []); this.drift.build(this.land.smoke); this.flock.settle(zone?.hanging, this.stage?.kit?.flock);
  }
  // Flames sit where the painter put them; each flickers with the light that is closest to it. A light without anything painted under it burns by itself.
  _light(zone) {
    const kit = this.stage?.kit?.props ?? {}, lights = zone?.lights ?? [], own = new Uint8Array(lights.length);
    for (const p of zone?.props ?? []) {
      const at = kit[p.id]?.fire; if (!at || p.out) continue; const s = p.s || 1, k = p.flip ? -s : s, kind = burns(p.id); let n = 0, best = 3;
      lights.forEach((l, i) => { const d = Math.hypot(l.x - p.x, l.z - p.z); if (d < best) { best = d; n = i; } if (d < (l.kind === kind ? 1.4 : 0.5)) own[i] = 1; });      // candles do not take the flame of the torch beside them
      const w = p.wall, c = w === undefined ? 1 : Math.cos(w), d = w === undefined ? 0 : Math.sin(w);                    // w: hung on a wall
      for (const [x, h] of at) this.flames.add(p.x + x * k * c + d * 0.14, (p.y || 0) + h * s, p.z - x * k * d + (w === undefined ? 0 : c * 0.14), s, kind, n);
    }
    lights.forEach((l, i) => { if (!own[i] && !l.far && l.kind !== 'candles' && l.kind !== 'embers') for (const [x, y, z, s] of [[0, l.y ?? 0, 0, l.size ?? 1], ...(l.also ?? [])]) this.flames.add(l.x + x, y, l.z + z, s, FIRE[l.kind] ? l.kind : 'torch', i); });      // also: what else burns there, [metres to the side, height, metres towards us, how large]
  }
  clear() { this.shades.clear(); this.lures.clear(); this.parts.clear(); this.trails.clear(); this.cleaves.clear(); this.souls.clear(); this.voids.clear(); this.field.clear(); this.black.clear(); this.crows.clear(); this.rats.clear(); this.moths.clear(); this.ribbons.clear(); this.rift.close(); for (const g of this.gl) g.on = false; for (const s of this.sp) s.on = false; for (const q of this.late) q.t = 0; }
  // Coarse map of where there is ground, so that blood and stones fall into the abyss instead of landing on it. An open grave takes them too.
  _floor(zone) {
    const f = zone?.floor, b = zone?.bounds, holes = zone?.holes; if (!f?.abyss || !b) { this.parts.floorAt = holes ? (x, z) => (holes.some((p) => within(p, x, z)) ? -Infinity : 0) : null; return; }
    const S = 0.4, w = Math.ceil((b.maxX - b.minX) / S), h = Math.ceil((b.maxZ - b.minZ) / S), g = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const x = b.minX + (i + 0.5) * S, z = b.minZ + (j + 0.5) * S; let on = false;
      for (const p of f.polys) if (within(p, x, z)) on = !on;
      g[j * w + i] = on ? 1 : 0;
    }
    this.parts.floorAt = (x, z) => { const i = Math.floor((x - b.minX) / S), j = Math.floor((z - b.minZ) / S); return i >= 0 && j >= 0 && i < w && j < h && g[j * w + i] ? 0 : -Infinity; };
  }

  // ---- blood ----------------------------------------------------------------------------------------------------
  // p: where the blade is in the flesh. dir: velocity of the blade (m/s). amount: 0.2 a scratch .. 1 opens the page.
  // opts.from {x,z}: who strikes. The blade turns around him, and the blood leaves it all along the end of its path: a crescent with fingers.
  blood(p, dir, amount = 0.5, kind = 'red', opts) {
    const k = kindOf(kind), B = BLOOD[k], P = this.parts, am = Math.pow(clamp(amount, 0.05, 1.2), 0.75);
    let ux = dir?.x ?? 0, uy = dir?.y ?? 0, uz = dir?.z ?? 1; const L = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= L; uy /= L; uz /= L;
    const cut = this.cut; cut.x = ux; cut.y = uy; cut.z = uz; cut.n = this.frame; cut.side = opts?.from && (p.x - opts.from.x) * (uy * 0.743 - uz * 0.669) - ((p.y - 1.25) * 0.743 - (p.z - opts.from.z) * 0.669) * ux < 0 ? -1 : 1;
    let ox = 0, oy = 0, oz = 0; const f = opts?.from;
    if (f) { ox = p.x - f.x; oy = p.y - 1.25; oz = p.z - f.z; } else { const q = R() < 0.5 ? -1 : 1; ox = uz * q; oz = -ux * q; oy = 0.2; }
    const d = ox * ux + oy * uy + oz * uz; ox -= ux * d; oy -= uy * d; oz -= uz * d; const l = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1; ox /= l; oy /= l; oz /= l;
    const rad = clamp(l, 0.7, 1.5), path = 0.2 + 0.95 * am, sweep = rad / clamp(L, 7, 16), speed = (3.6 + 8.2 * am) * B.slow, up = 0.7 + 2.1 * am;
    // at: angle along the path, v: speed, out: how much it leaves the circle, h: upwards, g and dr: weight and drag
    const leave = (i, at, v, out, h, g, dr, life, size) => {
      const c = Math.cos(at), s = Math.sin(at), ex = ox * c + ux * s, ey = oy * c + uy * s, ez = oz * c + uz * s;
      const vx = ((ux * c - ox * s) * (1 - out) + ex * out) * v, vy = ((uy * c - oy * s) * (1 - out) + ey * out) * v + h, vz = ((uz * c - oz * s) * (1 - out) + ez * out) * v;
      const wait = at * sweep, q = Math.max(0, LEAD - wait), z = 1 / (1 + dr * q), w = q * (1 + z) * 0.5;
      P.at(i, p.x + (ex - ox) * rad + vx * w, p.y + (ey - oy) * rad + vy * w - 0.5 * g * q * q, p.z + (ez - oz) * rad + vz * w, vx * z, (vy - g * q) * z, vz * z, life, size);
      P.delay[i] = Math.max(0, wait - LEAD); P.kind[i] = k; P.land[i] = LAND.SPLAT; P.lit[i] = B.wet; P.grav[i] = g; P.drag[i] = dr;
    };
    const ropes = 2 + Math.round(am * 11);
    for (let r = 0; r < ropes; r++) {                                           // fingers: a bead that flies ahead, a belly, a root as thin as a hair, all bent the way the blade went
      const at = path * Math.pow((r + R() * 0.9) / ropes, 1.15), h = R(), fast = h * h, v = speed * (0.5 + 1.05 * fast), out = rr(0.10, 0.50), rise = up * rr(0.05, 1), fat = r % 4 === 0, n = 4 + Math.round(am * 3 * h + (fat ? 2 : 0.6)), bent = rr(0.10, 0.34);
      const w = fat ? lerp(0.026, 0.056, am) * rr(0.8, 1.15) : lerp(0.014, 0.026, am) * rr(0.6, 1.3), t = fat ? 0.25 * R() : 0.3 + 0.7 * R(), k0 = lerp(B.a[0], B.b[0], t), k1 = lerp(B.a[1], B.b[1], t), k2 = lerp(B.a[2], B.b[2], t), shine = R() < 0.4 ? B.wet : B.wet && 3; let prev = -1;
      for (let j = 0; j < n; j++) {
        const i = P.spawn(3); if (i < 0) break; const q = j / (n - 1);
        leave(i, at + bent * q, v * (1 - 0.74 * q), out, rise * (1 - 0.45 * q), 11.5, 4.6, 1.5, w * (0.25 + 1.0 * Math.sin(Math.PI * Math.min(1, 0.32 + 0.68 * q))) * rr(0.7, 1.25));
        const wild = v * 0.05; P.vx[i] += rr(-wild, wild); P.vy[i] += rr(-wild, wild); P.vz[i] += rr(-wild, wild);
        P.draw[i] = DRAW.ROPE; P.cell[i] = CELL.tear; P.len[i] = rr(0.13, 0.22); P.lit[i] = j === 1 ? shine : B.wet && 3; P.tint(i, k0, k1, k2); P.link[i] = prev; prev = i;
      }
    }
    for (let r = 0; r < 4 + am * 40; r++) {
      const i = P.spawn(2); if (i < 0) break; const at = path * 1.2 * Math.pow(R(), 1.4), h = R();
      leave(i, at, speed * (0.3 + 1.6 * h * h), rr(0, 0.6), up * rr(-0.2, 1.3), 11.5, 3.6, 1.6, rr(0.012, 0.030) * (0.8 + 0.6 * am));
      P.draw[i] = DRAW.STREAK; P.cell[i] = CELL.tear; P.len[i] = 0.4; if (r % 5) P.lit[i] = B.wet && 3; const c = R() < 0.5 ? B.b : B.a; P.tint(i, c[0], c[1], c[2]);
    }
    for (let r = 0; r < 4 + am * 30; r++) {                                     // the finest stops at once in the air and hangs
      const i = P.spawn(1); if (i < 0) break; leave(i, path * 1.3 * R(), speed * rr(0.5, 1.6), rr(-0.1, 0.7), up * rr(-0.3, 1.2), 4, 8, rr(0.2, 0.5), 1);
      P.draw[i] = DRAW.PIXEL; P.cell[i] = CELL.dot; P.land[i] = LAND.DIE; P.lit[i] = k === 2 ? 0 : 1.9; P.tint(i, B.a[0], B.a[1], B.a[2]);
    }
    if (am > 0.25) {                                                            // the sheet itself reaches the ground a quarter of a second later
      const c = Math.cos(path * 0.55), s = Math.sin(path * 0.55), hx = ux * c - ox * s * 0.6 + ox * 0.35, hz = uz * c - oz * s * 0.6 + oz * 0.35, hl = Math.sqrt(hx * hx + hz * hz), vx = hl > 0.12 ? hx / hl : ox, vz = hl > 0.12 ? hz / hl : oz, flat = Math.min(1, hl * 1.4), q = 0.35 + 0.65 * am * flat, w = 0.20 + 0.30 * am;
      this._later(0.2 + 0.06 * am, p.x + vx * q + ux * 0.25 * am, p.z + vz * q + uz * 0.25 * am, w, 1 + ((0.5 + 1.4 * am) / w) * flat, Math.atan2(vx, vz), k);
    }
    if (k === 1) for (let r = 0; r < 4 + am * 12; r++) {                       // old bodies: dry black flakes that take their time
      const i = P.spawn(1); if (i < 0) break; leave(i, path * R(), speed * rr(0.3, 0.9), rr(0, 0.8), up * rr(0, 1.2), 3.2, 3, rr(0.7, 1.5), rr(0.02, 0.05));
      P.cell[i] = R() < 0.5 ? CELL.flakeA : CELL.flakeB; P.sway[i] = 5; P.spin[i] = rr(-9, 9); P.rot[i] = R() * TAU; P.lit[i] = 1.9; P.land[i] = LAND.DIE; P.tint(i, 0.021, 0.025, 0.022);
    }
  }
  _later(t, x, z, size, stretch, angle, kind) { const q = this.late.find((o) => o.t <= 0) || this.late[0]; q.t = t; q.x = x; q.z = z; q.size = size; q.stretch = stretch; q.angle = angle; q.kind = kind; }
  _lates(dt) { for (const q of this.late) if (q.t > 0 && (q.t -= dt) <= 0) { if (!this.parts.floorAt || this.parts.floorAt(q.x, q.z) === 0) this.stage?.decals?.splat(q.x, q.z, q.size, q.angle, q.stretch, q.kind); } }
  // From a stump that moves. getP(out), getDir(out) fill a vector (or return one). A heart that gives up.
  spurt(getP, getDir, dur = 3, kind = 'red') {
    let s = this.sp.find((q) => !q.on) || this.sp[0]; s.on = true; s.getP = getP; s.getDir = getDir; s.t = 0; s.dur = dur; s.kind = kindOf(kind); s.phase = 0.3; s.last = -1; s.acc = 0; return s;
  }
  _spurts(dt) {
    const P = this.parts;
    for (const s of this.sp) {
      if (!s.on) continue; s.t += dt; const left = 1 - s.t / s.dur; if (left <= 0) { s.on = false; s.getP = s.getDir = null; continue; }
      s.phase += dt * lerp(1.1, 2.3, left) * TAU; const beat = 0.5 + 0.5 * Math.sin(s.phase), press = (0.22 + 0.78 * beat * beat) * Math.pow(left, 0.7) * clamp((left - 0.12 * (1 - beat)) * 6);
      s.acc += dt * 95; if (press < 0.04) { s.last = -1; s.acc = 0; if (R() < dt * 9 * left) this._drip(s); continue; }
      const p = s.getP(_a) || _a, d = s.getDir(_b) || _b, l = Math.sqrt(d.x * d.x + d.y * d.y + d.z * d.z) || 1, B = BLOOD[s.kind];
      while (s.acc > 1) {
        s.acc -= 1; const i = P.spawn(3); if (i < 0) break; const v = (1.2 + 4.6 * press) * B.slow * rr(0.88, 1.08), j = 0.10 + 0.05 * v;
        P.at(i, p.x, p.y, p.z, (d.x / l) * v + rr(-j, j), (d.y / l) * v + 0.5 + rr(-j, j), (d.z / l) * v + rr(-j, j), 1.8, (0.024 + 0.040 * press) * rr(0.7, 1.3));
        P.age[i] = 0; P.px[i] += P.vx[i] * s.acc / 95; P.py[i] += P.vy[i] * s.acc / 95; P.pz[i] += P.vz[i] * s.acc / 95;
        P.draw[i] = DRAW.ROPE; P.cell[i] = CELL.tear; P.len[i] = rr(0.14, 0.26); P.grav[i] = 12.5; P.drag[i] = 0.5; P.kind[i] = s.kind; P.land[i] = LAND.SPLAT; P.lit[i] = B.wet; P.tint(i, B.a[0], B.a[1], B.a[2]); P.link[i] = s.last >= 0 && P.on[s.last] ? s.last : -1; s.last = i;
        if (R() < 0.35) { const q = P.spawn(2); if (q >= 0) { P.at(q, p.x, p.y, p.z, (d.x / l) * v * 0.8 + rr(-0.7, 0.7), (d.y / l) * v * 0.8 + rr(0, 1.1), (d.z / l) * v * 0.8 + rr(-0.7, 0.7), 1.5, rr(0.015, 0.03)); P.draw[q] = DRAW.STREAK; P.cell[q] = CELL.tear; P.grav[q] = 12.5; P.drag[q] = 0.8; P.kind[q] = s.kind; P.land[q] = LAND.SPLAT; P.lit[q] = B.wet; P.tint(q, B.b[0], B.b[1], B.b[2]); } }
      }
    }
  }
  _drip(s) { const P = this.parts, p = s.getP(_a) || _a, B = BLOOD[s.kind], i = P.spawn(1); if (i < 0) return; P.at(i, p.x + rr(-0.03, 0.03), p.y, p.z + rr(-0.03, 0.03), rr(-0.2, 0.2), 0, rr(-0.2, 0.2), 1.5, 0.03); P.draw[i] = DRAW.STREAK; P.cell[i] = CELL.tear; P.grav[i] = 12.5; P.kind[i] = s.kind; P.land[i] = LAND.SPLAT; P.lit[i] = B.wet; P.tint(i, B.a[0], B.a[1], B.a[2]); }
  // ---- matter ---------------------------------------------------------------------------------------------------
  gibs(p, dir, n = 4, kind = 'red') {
    const P = this.parts, k = kindOf(kind);
    for (let r = 0; r < n; r++) {
      const i = P.spawn(5); if (i < 0) return; const bone = R() < (k === 1 ? 0.7 : 0.35), v = rr(1.5, 4.5);
      P.at(i, p.x + rr(-0.08, 0.08), p.y + rr(-0.08, 0.08), p.z + rr(-0.08, 0.08), (dir?.x ?? 0) * v * 0.6 + rr(-1.4, 1.4), rr(1.6, 4.2), (dir?.z ?? 0) * v * 0.6 + rr(-1.4, 1.4), 40, bone ? rr(0.08, 0.14) : rr(0.10, 0.19));
      P.cell[i] = bone ? pick([CELL.boneA, CELL.boneB, CELL.shard]) : pick([CELL.meatA, CELL.meatB, CELL.meatC]); P.len[i] = bone ? 1 : rr(0.7, 1); P.rot[i] = R() * TAU; P.spin[i] = rr(-14, 14); P.grav[i] = 13; P.drag[i] = 0.25; P.bounce[i] = bone ? 0.42 : 0.22; P.land[i] = LAND.REST; P.kind[i] = k; P.lit[i] = bone ? 1.6 : k === 2 ? 0 : 3.3;
      if (k === 2) P.tint(i, 0, 0, 0); else if (bone) P.tint(i, k ? 0.08 : 0.42, k ? 0.07 : 0.33, k ? 0.06 : 0.24); else P.tint(i, k ? 0.028 : 0.17, k ? 0.025 : 0.010, k ? 0.026 : 0.011);
    }
  }
  chips(p, dir, n = 6, mat = 'bone') {
    const P = this.parts, wood = mat === 'wood', earth = mat === 'earth', stone = mat === 'stone' || earth, black = mat === 'black';
    for (let r = 0; r < n; r++) {
      const i = P.spawn(2); if (i < 0) return; const v = rr(1.5, 5);
      P.at(i, p.x, p.y, p.z, (dir?.x ?? 0) * v + rr(-1.2, 1.2), (dir?.y ?? 0) * v * 0.4 + rr(0.8, 3.4), (dir?.z ?? 0) * v + rr(-1.2, 1.2), rr(2.5, 6), rr(0.04, 0.085));
      P.cell[i] = wood ? pick([CELL.splinter, CELL.woodB]) : stone ? pick([CELL.stoneA, CELL.stoneB]) : pick([CELL.boneB, CELL.boneC, CELL.shard]); P.rot[i] = R() * TAU; P.spin[i] = rr(-22, 22); P.grav[i] = 13; P.drag[i] = 0.5; P.bounce[i] = 0.42; P.land[i] = LAND.REST; P.lit[i] = 1.75; P.kind[i] = 9;
      if (wood) P.tint(i, 0.2, 0.13, 0.08); else if (earth) P.tint(i, 0.1, 0.075, 0.05); else if (stone) P.tint(i, 0.2, 0.2, 0.21); else if (black) P.tint(i, 0.07, 0.062, 0.06); else P.tint(i, 0.5, 0.42, 0.32);
    }
  }
  // Water that runs out of his clothes, or is thrown off by a fall. spread: how far it jumps, metres a second; 0, it only falls.
  water(p, n = 1, spread = 0) {
    const P = this.parts;
    for (let r = 0; r < n; r++) {
      const i = P.spawn(1); if (i < 0) return; const a = R() * TAU, v = spread * rr(0.3, 1);
      P.at(i, p.x + rr(-0.05, 0.05), p.y + rr(-0.04, 0.04), p.z + rr(-0.05, 0.05), Math.cos(a) * v, spread * rr(0.4, 1.3), Math.sin(a) * v, 1.4, rr(0.014, 0.026));
      P.draw[i] = DRAW.STREAK; P.cell[i] = CELL.tear; P.len[i] = 0.5; P.grav[i] = 12.5; P.land[i] = LAND.DIE; P.lit[i] = 1.9; P.kind[i] = 9; const c = rr(0.75, 1.2); P.tint(i, 0.27 * c, 0.33 * c, 0.33 * c);
    }
  }
  // A drop falls into water that lies there: it opens, and once more inside that.
  drip(p, r = 0.34) {
    const P = this.parts, up = r * 0.84; this.water({ x: p.x, y: 0.05, z: p.z }, 3, 0.9);                // it is drawn upright: nearer to us and higher, so that the ground does not hide half of it
    for (const [late, k] of [[0, 1], [0.16, 0.6]]) {
      const i = P.spawn(1); if (i < 0) return; P.at(i, p.x, 0.02 + up, p.z + up * 1.11, 0, 0, 0, 0.5 + 0.55 * k, r * k * 0.3); P.delay[i] = late; P.cell[i] = CELL.ring; P.len[i] = 0.66; P.grow[i] = 5.2; P.cut0[i] = 0.2; P.cut1[i] = 0.9; P.land[i] = LAND.NONE; P.lit[i] = 2; P.kind[i] = 9; P.tint(i, 0.3, 0.36, 0.35, 0.8);
    }
  }
  sparks(p, dir, n = 10) {
    const P = this.parts;
    for (let r = 0; r < n; r++) {
      const i = P.spawn(3); if (i < 0) return; const v = rr(3, 9.5), j = 0.55;
      P.at(i, p.x, p.y, p.z, ((dir?.x ?? 0) + rr(-j, j)) * v, ((dir?.y ?? 0.2) + rr(-0.1, 0.8)) * v * 0.7, ((dir?.z ?? 0) + rr(-j, j)) * v, rr(0.12, 0.38), rr(0.012, 0.024));
      P.draw[i] = DRAW.STREAK; P.cell[i] = CELL.spark; P.len[i] = 0.8; P.grav[i] = 9; P.drag[i] = 2.2; P.bounce[i] = 0.4; P.land[i] = LAND.REST; P.lit[i] = 0; P.add[i] = 1; P.kind[i] = 10; P.tint(i, 1, 0.8, 0.5);
    }
    this._glint(p.x, p.y, p.z, 0.45, 0.06, 2);
  }
  dust(p, r = 0.3, n = 4) {
    const P = this.parts, b = this.land.dust, thin = clamp(2.7 / n, 0.15, 0.46);      // many sheets: each one thinner
    for (let q = 0; q < n; q++) {
      const i = P.spawn(1); if (i < 0) return; const a = R() * TAU, v = rr(0.3, 1) * (0.5 + r);
      this._haze(i, p.x + Math.cos(a) * r * R(), Math.max(0.05, (p.y ?? 0) + 0.06), p.z + Math.sin(a) * r * R(), Math.cos(a) * v, Math.sin(a) * v, rr(0.45, 0.95), rr(0.28, 0.56) * (0.7 + r), b, thin * rr(0.7, 1.3));
    }
  }
  // A torn sheet of dust: wider than high, it creeps, then only its grain is left.
  _haze(i, x, y, z, vx, vz, life, size, b, a) {
    const P = this.parts; P.at(i, x, y, z, vx, rr(0.10, 0.45), vz, life, size);
    P.cell[i] = CELL.dustA + ((R() * 4) | 0); P.len[i] = rr(0.34, 0.56); P.lit[i] = 2; P.drag[i] = 2.6; P.grow[i] = 1.2; P.cut0[i] = -0.10; P.cut1[i] = -0.72; P.rot[i] = rr(-0.25, 0.25) + (R() < 0.5 ? Math.PI : 0); P.land[i] = LAND.NONE; P.tint(i, b[0], b[1], b[2], a);
  }
  // The ground takes a blow: dust swept outwards, small stones that jump, cracks that stay.
  wave(p, r = 1.8, dur = 0.5) {
    const P = this.parts, n = Math.round(26 + r * 13), b = this.land.dust, off = R() * TAU;
    for (let q = 0; q < n; q++) {                                               // a curtain of dirt that leans outwards and falls back: strokes of a dry brush, some go far, never a closed ring
      const i = P.spawn(2); if (i < 0) break; const a = off + ((q + R() * 0.9) / n) * TAU, c = Math.cos(a), s = Math.sin(a), far = clamp(0.74 + 0.42 * Math.sin(a * 3 + off) * Math.sin(a * 2 - off * 3) + rr(-0.24, 0.24), 0.3, 1.25), v = (r / dur) * 1.7 * far, k = q & 1 ? rr(0.8, 1.3) : 0.16, d = rr(0.25, 0.75);
      P.at(i, p.x + c * d, 0.04, p.z + s * d, c * v, rr(0.6, 2.8) * (0.4 + 0.6 * far), s * v, dur * rr(0.85, 1.4), R() < 0.3 ? rr(0.24, 0.38) : rr(0.09, 0.22)); P.age[i] = 0.03;
      P.draw[i] = DRAW.STREAK; P.len[i] = rr(2.2, 7); P.cell[i] = CELL.brushA + ((R() * 3) | 0); P.lit[i] = 2; P.drag[i] = 3.2; P.grav[i] = 7; P.grow[i] = 0.6; P.cut0[i] = 0.24; P.cut1[i] = 0.76; P.land[i] = LAND.NONE; P.tint(i, b[0] * k, b[1] * k, b[2] * k, k < 0.5 ? 0.55 : 0.68);        // pale for a dark ground, dark for a pale one
    }
    for (let q = 0; q < 4 + r * 4; q++) { const i = P.spawn(1); if (i < 0) break; const a = R() * TAU, v = (r / dur) * rr(0.35, 1.1); this._haze(i, p.x + Math.cos(a) * 0.4, 0.10, p.z + Math.sin(a) * 0.4, Math.cos(a) * v, Math.sin(a) * v, dur * rr(1.5, 2.6), rr(0.5, 1.0), b, 0.28); }
    for (let q = 0; q < 14 + r * 9; q++) {                                      // stones and clods: the closer, the higher
      const i = P.spawn(2); if (i < 0) break; const a = R() * TAU, d = r * Math.sqrt(R()) * 1.1, big = q % 4 === 0;
      P.at(i, p.x + Math.cos(a) * d, 0.04, p.z + Math.sin(a) * d, Math.cos(a) * rr(0.2, 1.3), rr(1.8, 4.6) * (1.25 - 0.6 * d / r), Math.sin(a) * rr(0.2, 1.3), rr(3, 6), big ? rr(0.17, 0.30) : rr(0.06, 0.13)); P.delay[i] = (d / r) * dur * 0.35;
      P.cell[i] = R() < 0.5 ? CELL.stoneA : CELL.stoneB; P.rot[i] = R() * TAU; P.spin[i] = rr(-12, 12); P.grav[i] = 13; P.bounce[i] = 0.35; P.land[i] = LAND.REST; P.lit[i] = 1.85; P.kind[i] = 9; const k = R() < 0.6 ? rr(0.12, 0.3) : rr(1.3, 1.9); if (this.land.soft) P.tint(i, 0.17 * k, 0.135 * k, 0.095 * k); else P.tint(i, 0.2 * k, 0.195 * k, 0.19 * k);          // against the light, or full in it
    }
    this.stage?.decals?.cracks(p.x, p.z, r * 0.75);
  }
  embers(p, n = 6) {
    const P = this.parts;
    for (let q = 0; q < n; q++) { const i = P.spawn(1); if (i < 0) return; const s = p.size ?? 1; P.at(i, p.x + rr(-0.16, 0.16) * s, (p.y ?? 0) + rr(0.1, 0.4) * s, p.z + rr(-0.08, 0.08) * s, rr(-0.2, 0.3), rr(0.9, 2.1), rr(-0.2, 0.2), rr(0.8, 2.2), p.big ? (R() < 0.35 ? p.big + 1 : p.big) : 1); P.draw[i] = DRAW.PIXEL; P.cell[i] = CELL.dot; P.drag[i] = 0.7; P.grav[i] = -0.35; P.sway[i] = 4; P.lit[i] = 0; P.add[i] = 1; P.kind[i] = 11; P.land[i] = LAND.NONE; P.tint(i, 1, 0.5, 0.12); }
  }

  // Now and then, never when one waits for it, the wind brings a few embers across the picture, out of the fire they come from.
  _sparks(dt, c) {
    if ((this.nextSpark = (this.nextSpark ?? 2 + R() * 5) - dt) > 0) return; this.nextSpark = 3.5 + 9 * R() * R() + 2 * R();
    const P = this.parts, x = c.x + rr(-5.5, 1.5), z = c.z + rr(-9, 6), y = rr(0.5, 1.8), n = 2 + Math.floor(R() * R() * 6), v = 1 + 1.9 * this.wind;
    for (let q = 0; q < n; q++) { const i = P.spawn(1); if (i < 0) return; P.at(i, x + rr(-0.9, 0.9), y + rr(-0.4, 0.6), z + rr(-0.8, 0.8), v * rr(0.75, 1.35), rr(0.2, 0.9), rr(-0.15, 0.45), rr(1.6, 3.6), R() < 0.6 ? 2 : 1); P.delay[i] = R() * 0.9; P.draw[i] = DRAW.PIXEL; P.cell[i] = CELL.dot; P.drag[i] = 0.12; P.grav[i] = -0.1; P.sway[i] = 3.4; P.lit[i] = 0; P.add[i] = 1; P.kind[i] = 11; P.land[i] = LAND.NONE; P.tint(i, 1, 0.5, 0.12); }
  }

  // ---- signs ----------------------------------------------------------------------------------------------------
  // 'true': the lethal blow. 'warn': the top of a wind-up, what the player learns to read. 'load': the hero's own blade is ready.
  glint(p, size = 1, kind = 'true') { if (kind === 'true') { const k = this.struck; k.x = p.x; k.y = p.y; k.z = p.z; k.t = 0; this._glint(p.x, p.y, p.z, 1.9 * size, 0.13, 0); } else if (kind === 'load') this._glint(p.x, p.y, p.z, 0.6 * size, 0.16, 2); else this._glint(p.x, p.y, p.z, 0.8 * size, 0.24, 1); }
  _glint(x, y, z, size, dur, kind) { let g = this.gl.find((q) => !q.on) || this.gl[0]; g.on = true; g.x = x; g.y = y; g.z = z; g.size = size; g.dur = dur; g.t = 0; g.kind = kind; g.rot = kind === 1 ? Math.PI / 2 + rr(-0.22, 0.22) : -rr(0.6, 1); }
  // Something lies there. Said again as long as it does, k: how much of it he can see from where he is. It comes and goes slowly, and never flickers: a pale patch on the ground, and dust that rises in it.
  // under: what stands there has a front, painted down to the ground: the patch lies beneath it, or it would be cut in two.
  lure(key, p, k = 1, under = false) { let l = this.lures.get(key); if (!l) { if (k <= 0) return; this.lures.set(key, (l = { k: 0, seed: (this.lures.size * 0.618 + 0.31) % 1 })); } l.x = p.x; l.y = p.y ?? 0; l.z = p.z; l.to = k; l.left = 0.3; l.under = under; }
  _lures(dt, time) {
    const B = this.batch;
    for (const [key, l] of this.lures) {
      if ((l.left -= dt) <= 0) l.to = 0; l.k += (l.to - l.k) * Math.min(1, dt * 2.2); if (l.k < 0.01 && l.to <= 0) { this.lures.delete(key); continue; }
      for (const [w, a] of LURE) B.put(l.x, l.under ? 0.006 : 0.035, l.z, w, -w * 0.8, 0, 0, MODE.FLAT, 0.80, 0.95, 0.90, a * l.k, CELL.halo, 0, 1, -0.02);
      for (let i = 0; i < 5; i++) { const q = (time / (5.5 + i * 0.7) + l.seed + i * 0.382) % 1, a = i * 2.4 + l.seed * 6.283, d = 0.10 + 0.05 * i; B.put(l.x + Math.cos(a) * d + Math.sin(time * 0.5 + a) * 0.05, l.y + 0.04 + q * 0.75, l.z + Math.sin(a) * d * 0.7, 2, 0, 0, 0, MODE.PIXEL, 0.80, 0.92, 0.84, 0.95 * l.k * Math.sin(Math.PI * q), CELL.dot, 0, 0.6, 0.1); }
    }
  }
  // Two points of light, called every frame for every head. intensity: 0 off, 1 normal, 2 and more: about to strike.
  // facing: 1 towards the camera, 0.65 in profile, 0.15 away (number), or the forward vector of the head.
  eyes(key, pl, pr, intensity = 1, facing = 1, hooded = false) {
    if (this.eyeN >= EYES) return; let f = facing; if (typeof f === 'object' && f) f = (f.y * 0.669 + f.z * 0.743) * 0.5 + 0.65;
    const seen = clamp((f - 0.44) / 0.2); let k = intensity * seen; if (k < 0.05) return;
    const s = hash(key), t = this.time + s * 17, c = t % (3.7 + s * 3.1); if (intensity < 1.5 && c < 0.11) return;                        // a rare blink
    const e = this.ey[this.eyeN++]; e.ax = pl.x; e.ay = pl.y; e.az = pl.z; e.bx = pr.x; e.by = pr.y; e.bz = pr.z; e.k = k; e.seed = s; e.push = hooded && k < 1.4 ? 0.04 : 0.16;               // cloth hides them, but never what is about to strike
  }
  trail(key, base, tip, strength = 1, style) { this.trails.add(key, base, tip, strength, style === 'claw' || style === 1 ? 1 : 0); }
  // The air is cut open along the blow (cleave.js).
  cleave(p, dir, from, k, through) { this.cleaves.add(p, dir, from, k, through); }
  flame(p, size = 1, kind = 'camp', index) { return this.flames.add(p.x, p.y ?? 0, p.z, size, kind, index); }      // index: that of its light, they tremble together
  soul(p, getTo, n = 5, onArrive) { this.souls.add(p, getTo, n, onArrive); }
  void(target, opts) { return this.voids.take(target, opts); }
  ambient(biome, snow = 0) { this.biome = biome; this.land = BIOMES[biome] || BIOMES.foret; if (snow) this.land = { ...this.land, falls: 'snow', leaves: 0 }; this.mist.uniforms.uAmount.value = this.land.mist * 2.2; }

  _land(i, vx, vy, vz) {
    const P = this.parts, D = this.stage?.decals, l = P.land[i], k = P.kind[i], x = P.px[i], z = P.pz[i];
    if (l === LAND.SPLAT && D) { const h = Math.sqrt(vx * vx + vz * vz), st = clamp((h / Math.max(0.6, -vy)) * 1.5, 1, 5), big = P.draw[i] === DRAW.ROPE ? 2.4 : 2.1; D.splat(x, z, Math.min(0.19, P.size[i] * big * (0.8 + 0.5 * P.seed[i])), Math.atan2(vx, vz), st, k); }
    else if (l === LAND.REST && D && k < 3 && P.hits[i] < 2) D.splat(x, z, Math.min(0.19, P.size[i] * (1.5 - 0.4 * P.hits[i])), Math.atan2(vx, vz), 1.5, k);
  }

  // slow, left: the time of what goes by itself, which a silence stops, and what is left of dt for it.
  update(dt, time = this.time + dt, real = Math.max(dt, 1 / 60), slow = time, left = dt) {
    this.time = time; const P = this.parts, B = this.batch, t = lightUniforms.uFocus.value;
    const g = this.stage?.gale; this.wind = 0.4 + 0.3 * Math.sin(slow * 0.31) + 0.2 * Math.sin(slow * 0.83) + (this.land.gusts ? 0.4 : 0) + (g ? 1.3 * gale(g, t.x, t.z) : 0);
    this._spurts(dt); this._lates(dt); P.step(dt, time, this.wind); this.trails.update(dt); this.cleaves.update(real); this.mist.update(left, slow, t); this.smoke.update(left, this); this.drift.update(left, this.wind, slow, this.stage?.hero, this.stage?.kit?.soot, t); if (this.land.smoke) this._sparks(left, t); this.beams.update(); this.specks.update(); this.voids.update(dt); this.crows.draw(); this.rats.draw(); if (this.moths.mesh.visible || this.moths.list.length) { this.moths.step(Math.min(left, 0.05), this.stage?.hero); this.moths.draw(); } this.ribbons.step(this.wind, this.stage?.hero);
    B.begin(); this._ambient(slow, t); if (this.land.gusts) this._spray(left, t); this._colours(); P.draw_(B); this.field.draw(B, dt, time); this.black.draw(B, dt, time); this.flames.update(left, slow, this); this.rift.draw(B, dt); this.souls.update(dt, time, B); this._lures(real, slow); this._glints(real); this._eyes(); B.end(); this.frame++;
  }
  // Light cools down: sparks go white, orange, dull red.
  _colours() {
    const P = this.parts;
    for (let i = 0; i < P.max; i++) {
      if (!P.on[i] || P.kind[i] < 10) continue; const t = P.age[i] / P.life[i], k = P.kind[i];
      if (k === 10) { P.r[i] = 1; P.g[i] = t < 0.2 ? 0.95 : lerp(0.72, 0.25, t); P.b[i] = t < 0.2 ? 0.85 : lerp(0.3, 0.04, t); }
      else if (k === 11) { P.r[i] = lerp(1, 0.55, t); P.g[i] = lerp(0.55, 0.1, t); P.b[i] = 0.08; P.a[i] = (P.seed[i] * 7 + this.time * 9) % 1 < 0.75 ? 1 : 0.35; }
      else P.a[i] = t < 0.35 ? 1 : t < 0.7 ? 0.6 : 0.3;
    }
  }
  // Never two strokes at a right angle: a star, not a cross.
  _glints(dt) {
    this.struck.t += dt;
    const B = this.batch, cut = this.cut;
    for (const g of this.gl) {
      if (!g.on) continue; const t = g.t / g.dur, c = g.kind; g.t += dt; if (t >= 1) { g.on = false; continue; }
      if (c === 0 && t === 0 && cut.n === this.frame) g.rot = Math.atan2(-cut.x, cut.y * 0.743 - cut.z * 0.669) - 0.55 * cut.side;          // between the blade and its path, so that it hides neither
      const k = t < 0.22 ? 0.7 + 1.36 * t : Math.pow(1 - (t - 0.22) / 0.78, 1.15), s = g.size * k;
      if (c === 1) {                                                           // warn: a dull slit, wide and low, like a lid that opens
        B.put(g.x, g.y, g.z, 0.048, s, g.rot, 0.5, MODE.SPRITE, 0.66, 0.30, 0.22, 1, CELL.needle, 0, 0.3, 0.5); B.put(g.x, g.y, g.z, 0.085, s * 0.36, g.rot, 0.5, MODE.SPRITE, 0.72, 0.46, 0.38, 1, CELL.needle, 0, 0.2, 0.5);
        B.put(g.x, g.y, g.z, k > 0.4 ? 5 : 3, 0, 0, 0.55, MODE.PIXEL, 1, 0.93, 0.86, 1, CELL.ember, 0, 0, 0.5); continue;
      }
      const w = c === 0 ? 0.040 : 0.032;                                       // the lethal blow: one long line of cold white, and the short one that makes it a star
      B.put(g.x, g.y, g.z, w, s, g.rot, 0.5, MODE.SPRITE, 0.93, 0.98, 1, 1, CELL.needle, 0, 0, 0.5); B.put(g.x, g.y, g.z, w, s * 0.30, g.rot + 1.12, 0.5, MODE.SPRITE, 0.93, 0.98, 1, 1, CELL.needle, 0, 0, 0.5);
      if (c === 0) B.put(g.x, g.y, g.z, w * 2.2, s * 0.40, g.rot, 0.5, MODE.SPRITE, 0.96, 0.99, 1, 1, CELL.needle, 0, 0, 0.5);
      B.put(g.x, g.y, g.z, s * 0.030 + 0.03, s * 0.055 + 0.03, g.rot, 0.55, MODE.SPRITE, 1, 1, 1, 1, CELL.ember, 0, 0, 0.5);
    }
  }
  _eyes() {
    const B = this.batch;
    for (let i = 0; i < this.eyeN; i++) {
      const e = this.ey[i], hot = e.k > 1.4, s = hot ? 3 : e.k > 0.75 ? 2 : 1, c = hot ? 1 : 0.55 + 0.4 * Math.min(1, e.k), w = hot ? CELL.ember : CELL.dot;
      B.put(e.ax, e.ay, e.az, s, 0, 0, e.push, MODE.PIXEL, c, c, c * 0.97, 1, w, 0, 0, 0.45); B.put(e.bx, e.by, e.bz, s, 0, 0, e.push, MODE.PIXEL, c, c, c * 0.97, 1, w, 0, 0, 0.45);
      if (!hot) continue; const l = 0.045 + 0.13 * Math.min(1, e.k - 1);                       // about to strike: the two points become one line of light
      B.put(e.ax - l, e.ay, e.az, 0, e.ax + l, e.ay, e.az, MODE.STREAK, 0.95, 0.90, 0.86, 1, CELL.needle, 0, 0, 0.35); B.put(e.bx - l, e.by, e.bz, 0, e.bx + l, e.by, e.bz, MODE.STREAK, 0.95, 0.90, 0.86, 1, CELL.needle, 0, 0, 0.35);
    }
    this.eyeN = 0;
  }
  // What the wind tears off the sea and brings up to the path. It always goes the same way, one hardly sees it; under a gust it becomes lines.
  _spray(dt, c) {
    const B = this.batch, M = this.motes, g = this.stage?.gale, W = 12, D = 24, x = g ? g.x : 0.3, z = g ? g.z : 0.95; this.blows ||= { x: 0, z: 0 }; const o = this.blows; o.x += x * dt * 5.2; o.z += z * dt * 5.2;
    for (let i = 0; i < 90; i++) {
      const a = M[(i * 5) % M.length], b = M[(i * 5 + 1) % M.length], d = M[(i * 5 + 2) % M.length], e = 0.7 + 0.6 * M[(i * 5 + 3) % M.length], px = wrap(a * W + i * 1.37 + o.x * e - c.x, W) + c.x, pz = wrap(b * D + i * 0.73 + o.z * e - c.z, D) + c.z, k = g ? gale(g, px, pz) : 0, y = 0.15 + 2.6 * d * d + 0.18 * Math.sin(px * 1.1 + i);
      if (k < 0.04) { if (i % 5 === 0) B.put(px, y, pz, 1, 0, 0, 0, MODE.PIXEL, 0.42, 0.47, 0.5, 0.5, CELL.dot, 1.98, 0, 0.1); continue; }
      const l = (0.12 + 0.5 * e * k) * (0.5 + d); B.put(px, y, pz, 0, px - x * l, y - 0.02, pz - z * l, MODE.STREAK, 0.50 * k, 0.56 * k, 0.58 * k, 0.8, CELL.needle, 1.98, 0, 0.12);
    }
  }
  // Almost nothing: what floats in the air of each place, wrapped round the camera, without any simulation.
  _ambient(time, c) {
    const B = this.batch, M = this.motes, { leaves = 0, falls } = this.land, snow = falls === 'snow', ash = falls === 'ash' || snow, W = 11, D = 20;
    for (let i = 0; i < (snow ? 110 : ash ? 64 : 44); i++) {
      const o = i * 5, a = M[o], b = M[o + 1], d = M[o + 2], e = M[o + 3], f = M[o + 4];
      if (ash) {                                                                 // it snows, almost: pale flakes that turn over and drift with the wind, a few of them still red
        const q = (time * (0.075 + 0.05 * e) + d) % 1, y = 5.2 * (1 - q) - 0.2; if (y < 0.02) continue; const t = time * (0.9 + f) + a * 30, x = wrap(a * W + this.drift.gone * (0.4 + 0.35 * e) - c.x, W) + c.x + Math.sin(t) * 0.22, z = wrap(b * D + time * 0.16 - c.z, D) + c.z + Math.cos(t * 0.7) * 0.16;
        if (snow) { const s = 0.04 + 0.05 * f * f; B.put(x, y, z, s, s, t * 0.4, 0, MODE.SPRITE, 1.5, 1.55, 1.65, 1, i & 1 ? CELL.flakeA : CELL.flakeB, 1.9, 0, 0.5); } else if (i % 9 === 0) { if (this.land.smoke) continue; const h = 0.4 + 0.6 * Math.max(0, Math.sin(t * 2.3)); B.put(x, y, z, 2, 0, 0, 0, MODE.PIXEL, 1 * h, 0.36 * h, 0.08 * h, 0.9, CELL.dot, 0, 1, 0.1); } else { const s = 0.045 + 0.04 * f; B.put(x, y, z, s * (0.35 + 0.65 * Math.abs(Math.sin(t * 1.1))), s, t * 0.7, 0, MODE.SPRITE, 0.62, 0.59, 0.55, 1, i & 1 ? CELL.flakeA : CELL.flakeB, 1.9, 0, 0.5); }
      } else if (i < leaves) {
        const T = 6 + e * 5, q = (time / T + a) % 1, y = 4.6 * (1 - q * 1.35), g = Math.max(0.03, y), sw = y > 0 ? time * (1.2 + f) + a * 30 : a * 30 + f, x = wrap(b * W + time * 0.25 - c.x, W) + c.x + Math.sin(sw) * 0.35 * (y > 0 ? 1 : 0), z = wrap(d * D - c.z, D) + c.z + Math.cos(sw * 0.7) * 0.2;
        if (this.parts.floorAt && this.parts.floorAt(x, z) < 0) continue;
        B.put(x, g, z, 0.075 * (0.35 + 0.65 * Math.abs(Math.sin(sw * 1.3))), 0.11, sw * 0.8, 0, MODE.SPRITE, 0.2, 0.05 + 0.05 * f, 0.02, 1, CELL.leafA + (i % 3), 1.85, 0, 0.5);
      } else {
        const x = wrap(a * W + time * (0.05 + 0.1 * e) - c.x, W) + c.x + Math.sin(time * 0.6 + f * 40) * 0.2, z = wrap(b * D + Math.sin(time * 0.23 + a * 9) * 0.5 - c.z, D) + c.z, y = falls === 'dust' ? 3 * (1 - ((time * (0.05 + 0.04 * e) + d) % 1)) : 0.25 + 2.2 * d + 0.25 * Math.sin(time * 0.5 + e * 20);
        const k = 0.35 + 0.65 * Math.max(0, Math.sin(time * (0.7 + e) + f * 50)); B.put(x, y, z, 1, 0, 0, 0, MODE.PIXEL, 0.5 * k, 0.5 * k, 0.42 * k, 0.8, CELL.dot, 1.98, 0, 0.1);
      }
    }
  }
  dispose() { this.batch.dispose(); }
}
const _a = new Vector3(), _b = new Vector3();
const seeds = new Map();
function hash(key) { let h = seeds.get(key); if (h === undefined) { h = (seeds.size * 0.6180339 + 0.137) % 1; if (seeds.size > 400) seeds.clear(); seeds.set(key, h); } return h; }
