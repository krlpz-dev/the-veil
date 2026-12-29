// The table on which a place is composed: ways, land, things put down one by one, never in the way of the fight.
import { exact as Math } from '../core/exact.js';
import { makeRng } from '../core/rng.js';
import { clamp, TAU } from '../core/mathx.js';
import { shape, VARIANTS } from './shapes.js';
import { Field, makeNoise, spline, simplify, nearestOnPath, inPoly, resample, squared } from './geom.js';

export const LANE = 1.2;       // nothing solid closer than this to the axis of a way
export const COT = 1.1106;     // 1 / tan(42 degrees): a thing of height h hides h * COT metres of ground behind it
export const HIGH = 2.35;      // how high a wall is drawn under the ground, where nothing stands behind it
export const FRAME = 3.5;      // the subject of a scene ends at most this far from the way: a phone shows 4.2 m on each side of the hero
const r2 = (v) => Math.round(v * 1000) / 1000;

export class Draft {
  // W, L: size of the place in metres; L may be a function of the generator.
  constructor(node, meta, W, L) {
    this.node = node; this.meta = meta; this.r = makeRng(node.seed); this.noise = makeNoise(this.r.fork()); if (typeof L === 'function') L = L(this.r);
    this.b = { minX: -W / 2, maxX: W / 2, minZ: -L / 2, maxZ: L / 2 }; this.W = W; this.L = L;
    this.abyss = false; this.under = false; this.holes = []; this.lanes = []; this.clearings = []; this.keep = []; this.samples = []; this.lone = [];
    this.props = []; this.decals = []; this.blood = []; this.walls = []; this.arches = []; this.lights = []; this.solids = []; this.smokes = []; this.spawns = []; this.exits = []; this.marks = {};
    this.entry = { x: 0, z: this.b.maxZ - 5, yaw: Math.PI }; this.polys = []; this.trees = []; this.hard = []; this.limit = 148;
    this.bare = node.kind === 'solitude' && (node.budget ?? 0) >= 8; // the largest of them walks here: no crown, no wall hides a step of it
  }

  // ---- ways. pts: [x, z, half width], from the entry to the exit.
  lane(pts, step = 0.5) {
    const p = spline(pts, step); let s = 0;
    p.forEach((q, i) => { if (i) s += Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]); q.s = s; });
    p.total = s; this.lanes.push(p);
    return p;
  }
  // Point at the fraction u of a way, with the direction of the walk (tx, tz) and its right hand side (nx, nz).
  at(u, lane = this.lanes[0]) {
    const s = clamp(u) * lane.total; let i = 1; while (i < lane.length - 1 && lane[i].s < s) i++;
    const a = lane[i - 1], b = lane[i], l = Math.max(1e-6, b.s - a.s), t = clamp((s - a.s) / l), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
    return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t, w: a[2] + (b[2] - a[2]) * t, tx, tz, nx: -tz, nz: tx, s };
  }
  // Fraction of the way at a given depth.
  uAt(z, lane = this.lanes[0]) { let best = 0, bd = 1e9; for (const q of lane) { const d = Math.abs(q[1] - z); if (d < bd) { bd = d; best = q.s; } } return best / lane.total; }
  // Metres to the axis of the nearest way: exact when it is close, read from a grid when it is far (5 at most).
  toLane(x, z) { if (this.A) { const v = this.A.at(x, z); if (v > 2.6) return v; } return this.exact(x, z); }
  exact(x, z) { let m = 1e9; for (const l of this.lanes) for (let i = 0; i < l.length; i++) { const q = l[i], d = (q[0] - x) * (q[0] - x) + (q[1] - z) * (q[1] - z); if (d < m) m = d; } return Math.sqrt(m); }

  // ---- land
  field(cell = 0.25) { return new Field(this.b.minX - 1, this.b.minZ - 1, this.b.maxX + 1, this.b.maxZ + 1, cell); }
  // Reads the outline back. islands: also keeps detached pieces. square: it was cut by men, its corners are sharp.
  land(field, tol = 0.07, islands = false, square = false) {
    this.F = field; this.A = new Field(this.b.minX - 1, this.b.minZ - 1, this.b.maxX + 1, this.b.maxZ + 1, 0.4); this.A.d.fill(5); for (const l of this.lanes) this.A.axis(l, 5);
    const all = field.outlines(0.02).filter((l) => l.area > 0), loops = all.filter((l) => l.area >= 1.2), e = this.entry, main = loops.find((l) => inPoly(e.x, e.z, l.ring)) || loops[0];
    this.polys = [simplify(square ? squared(simplify(main.ring, 0.004, true)) : main.ring, tol, true)];
    if (islands) for (const l of loops) if (l !== main) this.polys.push(simplify(l.ring, tol, true));
    this.lost = all.filter((l) => l !== main && !(islands && l.area >= 1.2)).map((l) => l.ring);            // scraps of land that nobody gets to: they are not part of the place
    // outline walked every half metre with the direction of the outside
    const ring = resample(this.polys[0], 0.5, true), n = ring.length;
    this.rim = ring.map((p, i) => { const a = ring[(i + n - 2) % n], b = ring[(i + 2) % n], dx = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dx, dz) || 1; return { x: p[0], z: p[1], nx: dz / l, nz: -dx / l, i }; });
    const q = this.rim[0]; if (field.at(q.x + q.nx * 0.3, q.z + q.nz * 0.3) < field.at(q.x - q.nx * 0.3, q.z - q.nz * 0.3)) for (const p of this.rim) { p.nx = -p.nx; p.nz = -p.nz; }
    // where the eye must stay free: along the ways and in the clearings
    this.samples = [];
    for (const l of this.lanes) for (let i = 0; i < l.length; i += 2) { const a = l[i], b = l[Math.min(l.length - 1, i + 1)], dx = b[0] - a[0], dz = b[1] - a[1], m = Math.hypot(dx, dz) || 1; for (const k of [-0.55, 0, 0.55]) this.samples.push([a[0] - (dz / m) * a[2] * k, a[1] + (dx / m) * a[2] * k, 1]); }
    for (const c of this.clearings) for (let k = 0; k < 24; k++) { const a = k * 2.399, q2 = Math.sqrt((k + 0.5) / 24) * c.r * 0.82; this.samples.push([c.x + Math.cos(a) * q2, c.z + Math.sin(a) * q2, 1]); }
  }
  onLand(x, z) { for (const p of this.polys) if (inPoly(x, z, p)) return true; return false; }
  // Metres inside the land (negative outside), from the exact outline.
  depth(x, z) { if (this.F) { const f = -this.F.at(x, z); if (f > 1.9 || f < -1) return f; } const d = nearestOnPath(x, z, this.polys[0], _n, true).d; return inPoly(x, z, this.polys[0]) ? d : -d; }

  // ---- things
  reserve(x, z, r) { this.keep.push([x, z, r]); }
  // Not even grass there: something will stand on it that the game brings itself.
  alone(x, z, r) { this.lone.push([x, z, r]); }
  clear(x, z, r) {
    const m = LANE + r + 0.04, v = this.A ? this.A.at(x, z) : -1; if (this.A && v < m - 0.12) return false; if ((!this.A || v < m + 0.12) && this.exact(x, z) < m) return false;
    for (const k of this.keep) if (Math.hypot(k[0] - x, k[1] - z) < k[2] + r) return false;
    return true;
  }
  bumps(x, z, foot, tight, over = false) {
    for (const p of this.props) { const m = (foot + shape(p.id).foot * p.s) * tight; if (Math.abs(p.x - x) < m && Math.abs(p.z - z) < m && Math.hypot(p.x - x, p.z - z) < m) return true; }
    for (const k of this.lone) if (Math.hypot(k[0] - x, k[1] - z) < k[2] + foot * tight) return true;
    if (!over) for (const h of this.hard) if (Math.abs(h.x - x) < h.r + foot && Math.abs(h.z - z) < h.r + foot && segDist(x, z, h.s) < h.s.r + foot * 0.55) return true;
    return false;
  }
  // Metres between a point and the nearest solid.
  gap(x, z) { let m = 9; for (const s of this.solids) if (!s.off) m = Math.min(m, (s.type === 'circle' ? Math.hypot(s.x - x, s.z - z) : segDist(x, z, s)) - s.r); return m; }
  // How much of the ways and clearings the mass of a tall thing hides.
  hides(x, z, id, s, flip) {
    const q = shape(id), c = q.crown; if (!c || !this.samples.length) return 0;
    const hw = c[0] * s, z1 = z - c[1] * s * COT, z0 = z - c[2] * s * COT, zc = (z0 + z1) / 2, hz = (z1 - z0) / 2, cx = x + (c[3] || 0) * s * (flip ? -1 : 1); let n = 0;
    for (const p of this.samples) { const u = (p[0] - cx) / hw, v = (p[1] - zc) / hz; if (u * u + v * v < 1) n += p[2]; }
    return n * q.thin;
  }
  // A way out is seen from the fork, whole: the choice is made there.
  open() { for (const e of this.exits) { this.reserve(e.x, e.z, e.r + 0.2); for (const k of [-1.4, -0.3, 0.8]) for (const u of [-0.8, 0, 0.8]) this.samples.push([e.x + u, e.z + k, 4]); } }
  // Nothing planted later may stand in front of this.
  guard(q, w = 6) { if (q) for (const k of [0, 1.1, 2.2]) for (const u of [0, -0.8, 0.8]) this.samples.push([q.x + u, q.z - k, u ? w * 0.6 : w]); }
  // Would somebody who stands there be behind a crown of leaves or a high wall? 0 in plain sight .. 1 entirely hidden.
  veiled(x, z, tall = 1.7, at = [0.15, 0.5, 0.85]) {
    let most = 0;
    for (const p of this.props) {
      const q = shape(p.id), c = q.crown; if (p.z < z + 0.1 || p.y || (!c && q.h < 1.15)) continue; const s = p.s; let n = 0;
      if (c) { const hw = c[0] * s, z1 = p.z - c[1] * s * COT, z0 = p.z - c[2] * s * COT, cx = p.x + (c[3] || 0) * s * (p.flip ? -1 : 1), zc = (z0 + z1) / 2, hz = (z1 - z0) / 2; for (const k of at) { const u = (x - cx) / hw, v = (z - tall * k * COT - zc) / hz; if (u * u + v * v < 1) n++; } n *= 0.45 + 0.55 * q.thin; }
      if (Math.abs(p.x - x) < Math.min(0.45, q.w * 0.35) * s && (!c || q.base.startsWith('tree'))) for (const k of at) { const v = p.z - (z - tall * k * COT); if (v > 0 && v < q.h * s * COT) n = Math.max(n, k > 0.6 ? 3 : 2); } // the trunk or the stone itself
      most = Math.max(most, n / 3);
    }
    for (const q of this.solids) {
      if (q.wall === undefined || (q.seen ?? q.h) < 1.15 || Math.abs(q.x2 - q.x1) < 0.05) continue; const k = (x - q.x1) / (q.x2 - q.x1), e = 0.6 / Math.abs(q.x2 - q.x1); if (k < -e || k > 1 + e) continue; // the stones go a little farther than what stops a body
      const f = q.z1 + (q.z2 - q.z1) * k; if (f > z) most = Math.max(most, clamp(((q.seen ?? q.h) - (f - z) / COT) / tall));
    }
    return most;
  }
  // Marks every half metre that a body can walk to from the entry. Done once, when all the solids are down.
  flood(r = 0.4) {
    const { b, F } = this, C = 0.5, w = Math.ceil((b.maxX - b.minX) / C), h = Math.ceil((b.maxZ - b.minZ) / C), g = new Uint8Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if (F.at(b.minX + (i + 0.5) * C, b.minZ + (j + 0.5) * C) > -r) g[j * w + i] = 1;
    for (const s of this.solids) {
      if (s.off) continue; const c = s.type === 'circle', x0 = (c ? s.x : Math.min(s.x1, s.x2)) - s.r - r, x1 = (c ? s.x : Math.max(s.x1, s.x2)) + s.r + r, z0 = (c ? s.z : Math.min(s.z1, s.z2)) - s.r - r, z1 = (c ? s.z : Math.max(s.z1, s.z2)) + s.r + r;
      for (let j = Math.max(0, Math.floor((z0 - b.minZ) / C)); j <= Math.min(h - 1, Math.floor((z1 - b.minZ) / C)); j++) for (let i = Math.max(0, Math.floor((x0 - b.minX) / C)); i <= Math.min(w - 1, Math.floor((x1 - b.minX) / C)); i++) {
        const x = b.minX + (i + 0.5) * C, z = b.minZ + (j + 0.5) * C; if ((c ? Math.hypot(x - s.x, z - s.z) : segDist(x, z, s)) < s.r + r) g[j * w + i] = 1;
      }
    }
    const st = [], put = (i, j) => { if (i >= 0 && j >= 0 && i < w && j < h && g[j * w + i] === 0) { g[j * w + i] = 2; st.push(i, j); } }, e = this.entry, ei = Math.floor((e.x - b.minX) / C), ej = Math.floor((e.z - b.minZ) / C);
    for (const [a, q] of [[0, 0], [1, 0], [-1, 0], [0, -1], [0, 1]]) put(ei + a, ej + q);
    while (st.length) { const j = st.pop(), i = st.pop(); put(i + 1, j); put(i - 1, j); put(i, j + 1); put(i, j - 1); }
    this.near = { g, w, h, C };
  }
  reached(x, z) { const { g, w, h, C } = this.near, i = Math.floor((x - this.b.minX) / C), j = Math.floor((z - this.b.minZ) / C); return i >= 0 && j >= 0 && i < w && j < h && g[j * w + i] === 2; }
  // Slides a point away from the ways until something of radius r can stand there.
  aside(x, z, r) {
    for (let k = 0; k < 40 && !this.clear(x, z, r); k++) {
      const n = nearestOnPath(x, z, this.lanes.reduce((a, l) => (nearestOnPath(x, z, l, _n).d < nearestOnPath(x, z, a, _m).d ? l : a)), _n), l = Math.hypot(x - n.x, z - n.z);
      if (l > 1e-3) { x += ((x - n.x) / l) * 0.12; z += ((z - n.z) / l) * 0.12; } else x += 0.12;
    }
    return { x, z };
  }
  // Puts a thing down. Null when it would block the way, hide the fight or bump into another one.
  // o: s, flip, rot, y, wall, exact (no other painting of it), force (no question asked), gap (0..1 how tight, default 0.8), hide (samples it may cover), any (may stand outside the land), soft (stops nobody),
  // back (how much further away its top is than its foot, in metres, for what lies on it or comes out of it),
  // out (its flame is dead), live (it will change: the game draws it, not the place)
  put(id, x, z, o = {}) {
    const p = this.set(id, x, z, o), L = this.landmark; if (p || !this.playing || !L || o.wall !== undefined || id === 'column' || id === 'column_broken') return p;
    // While a scene is laid out, what finds no room on the side of the way goes to the other side of the subject, or a step behind. Columns keep their row.
    const flip = o.flip === undefined ? undefined : !o.flip;
    return (Math.abs(x - L.x) > 0.3 && this.set(id, 2 * L.x - x, z, { ...o, flip })) || this.set(id, x, z - 0.9, o);
  }
  set(id, x, z, o) {
    const rng = this.r, s = o.s ?? rng.range(0.9, 1.12), flip = o.flip ?? rng.chance(0.5), b = this.b, V = VARIANTS[id]; if (V && !o.exact) id = rng.pick(V);
    const S = shape(id), solid = S.solid * s, m = flip ? -s : s, box = S.box ? S.box.map(([a, c]) => [x + a * m, z + c * s]) : null, room = box && inside(box), seg = S.seg && solid > 0 ? [S.seg[0] * s * (flip ? -1 : 1), S.seg[1] * s, S.seg[2] * s] : null, X = x + (S.mid ? S.mid[0] * m : 0), Z = z + (S.mid ? S.mid[1] * s : 0);
    if (!o.force) {
      if (this.props.length >= this.limit || this.refuses?.(id, x, z, S.h * s)) return null;   // refuses: what a country does not want there
      if (x < b.minX - 1.5 || x > b.maxX + 1.5 || z < b.minZ - 1.5 || z > b.maxZ + 2.5) return null;
      if (box) { for (const [px, pz] of round(box)) if (!this.clear(px, pz, solid)) return null; for (const [px, pz, q] of room) if (this.bumps(px, pz, q, o.gap ?? 0.8, o.over)) return null; }
      else if (seg) { for (const k of [-1, 0, 1]) if (!this.clear(X + seg[0] * k, Z + seg[1] * k, seg[2])) return null; } else if (solid > 0 && !this.clear(X, Z, solid)) return null;
      if (this.abyss && !o.any && this.polys.length && this.depth(x, z) < Math.min(0.25, solid * 0.6 + 0.08)) return null;
      if (this.bumps(x, z, S.foot * s, o.gap ?? 0.8, o.over)) return null;
      if (S.crown && this.hides(x, z, id, s, flip) > (this.bare ? Math.min(1, o.hide ?? 5) : o.hide ?? 5)) return null; // bare: the largest of them must be seen wherever it stands
    }
    const p = { id, x: r2(x), z: r2(z), s: r2(s), flip, rot: o.rot ?? 0 };
    if (o.y) p.y = r2(o.y); if (o.wall !== undefined) p.wall = r2(o.wall); if (o.out) p.out = true; if (o.live) p.live = true; if (o.back) p.back = o.back;
    this.props.push(p);
    if (solid > 0 && !o.y && !o.soft) {
      const q = { h: r2(S.h * s), cast: r2(S.cast * s), prop: this.props.length - 1, ...(S.dark && { dark: r2(S.dark * s) }) };   // dark: what stands and yet lets the light through, down to that height
      if (box) { box.forEach(([ax, az], i) => { const [bx, bz] = box[(i + 1) % 4]; this.solids.push({ type: 'seg', x1: r2(ax), z1: r2(az), x2: r2(bx), z2: r2(bz), r: r2(solid), ...q }); }); this.lone.push(...room); } else
      this.solids.push(seg ? { type: 'seg', x1: r2(X - seg[0]), z1: r2(Z - seg[1]), x2: r2(X + seg[0]), z2: r2(Z + seg[1]), r: r2(seg[2]), ...q } : { type: 'circle', x: r2(X), z: r2(Z), r: r2(solid), ...q });
    }
    if (S.base.startsWith('tree')) this.trees.push(p);
    return p;
  }
  // Hangs a thing flat on the face of a wall that looks towards yaw. (x, z) is on the face, o.y the height of its foot.
  hang(id, x, z, yaw, o = {}) { return this.put(id, x + Math.sin(yaw) * 0.01, z + Math.cos(yaw) * 0.01, { wall: yaw, over: true, any: true, gap: 0.3, ...o }); }
  // A lantern on its post. The flame hangs beside the post, on the side of the arm.
  post(x, z, o = {}, l = {}) {
    const p = this.put('lantern_post', x, z, { gap: 0.4, hide: 30, ...o }); if (!p) return null;
    this.light('candles', p.x + 0.45 * p.s * (p.flip ? -1 : 1), p.z + 0.12, { y: r2(1.56 * p.s), radius: 4.6, intensity: 0.9, ...l }); this.lit = true; return p;
  }
  // Slides a place sideways until it is at most m metres from the nearest way at the same depth.
  beside(x, z, m) {
    let w = null; for (const l of this.lanes) { let q = null, bd = 0.5; for (const p of l) { const v = Math.abs(p[1] - z); if (v < bd) { bd = v; q = p; } } if (q && (w === null || Math.abs(q[0] - x) < Math.abs(w - x))) w = q[0]; }
    return w === null || Math.abs(x - w) <= m ? x : w + Math.sign(x - w) * m;
  }
  // The subject of a picture: the first of these places where it can stand, as near the way as it may, so that one who passes beside it sees it whole.
  // wide: how far its company spreads on each side.
  first(id, spots, o = {}) {
    const m = FRAME - (o.wide ?? shape(id).w * (o.s ?? 1) * 0.5);
    for (const [x, z] of spots) { const a = this.beside(x, z, m); for (let k = a === x ? 4 : 0; k <= 4; k++) { const p = this.set(id, a + ((x - a) * k) / 4, z, o); if (p) return p; } }
    return null;
  }
  // A small group composed by hand: items [id, along, out, scale]. (ax, az) = direction of "along", (ox, oz) = away from the way.
  group(items, x, z, ax, az, ox, oz, o = {}) {
    const m = o.mirror ? -1 : 1, k = o.k ?? 1; let n = 0;
    for (const [id, a, out, s = 1, q] of items) {
      const j = this.r.range(-0.12, 0.12), i = this.r.range(-0.1, 0.1), A = (a * m + j) * k, O = (out + i) * k;
      if (this.put(id, x + ax * A + ox * O, z + az * A + oz * O, { s: s * k * this.r.range(0.93, 1.08), gap: 0.62, ...o.each, ...q })) n++;
    }
    return n;
  }
  // Blood that was there before him, the same as his: r a pool, x1 z1 w what was dragged. See gfx/fx/blood.js.
  bleed(o) { for (const k in o) o[k] = r2(o[k]); this.blood.push(o); }
  decal(id, x, z, size, o = {}) { this.decals.push({ id, x: r2(x), z: r2(z), size: r2(size), rot: r2(o.rot ?? this.r.range(0, TAU)), alpha: r2(o.alpha ?? 1) }); }
  light(kind, x, z, o = {}) { const k = LIGHTS[kind]; this.lights.push({ kind, x: r2(x), y: o.y ?? k.y, z: r2(z), radius: o.radius ?? k.radius, intensity: o.intensity ?? k.intensity, color: o.color ?? k.color, ...(o.far ? { far: true } : {}), ...(o.size ? { size: o.size } : {}), ...(o.also ? { also: o.also } : {}), ...(o.up ? { up: o.up } : {}) }); }   // up: from what height it shines, when the flames themselves are lower
  // Something there has burnt, and has not finished: src/gfx/fx/smoke.js.
  smoke(x, z, o = {}) { if (o.blown || !this.chokes?.(x, z, o.w ?? 0.6)) this.smokes.push({ x: r2(x), z: r2(z), y: o.y ?? 0.1, w: o.w ?? 0.6, h: o.h ?? 4, k: o.k ?? 0.5, hot: o.hot ?? 0, ...(o.blown ? { blown: true, often: o.often ?? 1, size: 2.2, big: 2 } : {}) }); }   // blown: the wind has it in every land, often: so many times more embers
  // Masonry. Adds its collision segments, simplified.
  // o.built: it is made of stone, where the others are hedges.
  // o.soft: a hedge. One goes through it, and nobody sees well who is in it (src/game/park.js): it is only kept as marks.hedges.
  // o.cut: for each side of the path, how high it is drawn where it begins and where it ends, when the wall is cut open so as to hide nothing (src/world/crypte.js); whoever is there still finds it as high as h. o.faces: what is painted on each of them (src/gfx/masonry.js).
  wall(path, o = {}) {
    if (path.length < 2) return null;
    const w = { path: path.map((p) => [r2(p[0]), r2(p[1])]), h: o.h ?? 1, t: o.t ?? 0.45, ruin: o.ruin ?? 0, crenel: !!o.crenel, closed: !!o.closed, ...(o.built && { built: true }), seed: this.r.int(1, 1e6), ...(o.cut && { cut: o.cut.map((c) => c.map(r2)), faces: o.faces || [] }) };
    this.walls.push(w); const round = w.closed ? [...w.path, w.path[0]] : w.path;
    const s = (w.cut ? round : simplify(round, 0.06)).map((p) => p.slice());
    if (o.trim) { const a = s[0], b2 = s[1], l = Math.hypot(b2[0] - a[0], b2[1] - a[1]) || 1, k = Math.min(0.9, o.trim / l); a[0] += (b2[0] - a[0]) * k; a[1] += (b2[1] - a[1]) * k; if (l < o.trim) s.shift(); } // the stones start at the jamb, the collision a little farther
    for (let i = 1; i < s.length; i++) {
      const q = { type: 'seg', x1: r2(s[i - 1][0]), z1: r2(s[i - 1][1]), x2: r2(s[i][0]), z2: r2(s[i][1]), r: r2(w.t / 2), h: r2(w.h * (1 - w.ruin * 0.35)), wall: this.walls.length - 1, ...(w.cut && { seen: r2((w.cut[i - 1][0] + w.cut[i - 1][1]) / 2) }) };
      if (o.soft) { delete q.wall; (this.marks.hedges ||= []).push([q.x1, q.z1, q.x2, q.z2, q.r]); } else this.solids.push(q); this.hard.push({ s: q, x: (q.x1 + q.x2) / 2, z: (q.z1 + q.z2) / 2, r: Math.hypot(q.x2 - q.x1, q.z2 - q.z1) / 2 + q.r }); // hard: the same with a box, to look at few of them
    }
    return w;
  }
  // Something one cannot cross that is neither a wall nor a thing: the iron of a shut gate.
  bar(x1, z1, x2, z2, r, h) { const q = { type: 'seg', x1: r2(x1), z1: r2(z1), x2: r2(x2), z2: r2(z2), r, h: r2(h) }; this.solids.push(q); this.hard.push({ s: q, x: (x1 + x2) / 2, z: (z1 + z2) / 2, r: Math.hypot(x2 - x1, z2 - z1) / 2 + r }); }
  arch(x, z, rot, o = {}) {
    const a = { x: r2(x), z: r2(z), rot: r2(rot), w: o.w ?? 2.6, h: o.h ?? 3.4, t: o.t ?? 0.8, ...(o.crown && { crown: o.crown }), ...(o.crenel === false && { crenel: false }) }; this.arches.push(a);
    const c = Math.cos(rot), s = -Math.sin(rot); // along the wall
    for (const k of [-1, 1]) this.solids.push({ type: 'circle', x: r2(x + c * k * (a.w / 2 + 0.3)), z: r2(z + s * k * (a.w / 2 + 0.3)), r: 0.32, h: a.h, arch: this.arches.length - 1 });
    return a;
  }

  finish() {
    const n = this.node;
    return {
      seed: n.seed, biome: n.biome, kind: n.kind, step: n.step, scene: this.scene, camp: this.camp || null, bounds: this.b,
      floor: { polys: this.polys.map((p) => p.map((q) => [r2(q[0]), r2(q[1])])), abyss: this.abyss && !this.under, ...(this.under && { under: true }), ...(this.last && { last: this.last }), ...(this.spans && { spans: this.spans }), ...(this.whole && { whole: this.whole.map((p) => p.map((q) => [r2(q[0]), r2(q[1])])) }) }, splat: this.splat.bake(),
      props: this.props, decals: this.decals, blood: this.blood, walls: this.walls, arches: this.arches, lights: this.lights, smokes: this.smokes, solids: this.solids,
      entry: this.entry, exits: this.exits, spawns: this.spawns, marks: this.marks, landmark: this.landmark ? { x: r2(this.landmark.x), z: r2(this.landmark.z) } : null,
      lanes: this.lanes.filter((l) => l !== this.detour?.way).map((l) => l.map((q) => [r2(q[0]), r2(q[1])])), detour: this.detour ? [r2(this.detour.x), r2(this.detour.z)] : null, clearings: this.clearings, choke: this.choke || null, form: this.form || null, place: n.place ?? null, climb: n.climb || 0, relief: this.relief || null, sea: this.sea || 0, ...(this.lake && { lake: this.lake }), ...(this.snow && { snow: this.snow }), ...(this.pictures && { pictures: this.pictures }), ...(this.pale && { pale: this.pale }), ...(this.mood && { mood: this.mood }), ...(this.turn !== undefined && { turn: this.turn }), hanging: this.hanging || null, ...(this.absent && { absent: this.absent }), ...(this.sky && { sky: this.sky }), ...(this.inside && { inside: room(this.walls.length ? this.walls : [{ path: this.rim.map((p) => [p.x + p.nx * 0.9, p.z + p.nz * 0.9]), h: HIGH }], this.entry) }), ...(this.holes.length && { holes: this.holes }),
    };
  }
}
const _n = {}, _m = {};
// d.inside: a house of stone, or a hole in the rock (src/gfx/stage.js). What there is to see of it: from wall to wall, and as high as the ones at the back. Where one comes in by a way without walls, that way too, as far as the ground goes.
function room(walls, entry) {
  const all = walls.flatMap((w) => w.path), x = all.map((p) => p[0]), z = all.map((p) => p[1]), z0 = Math.min(...z), z1 = Math.max(...z) + 0.6; return { x0: r2(Math.min(...x)), x1: r2(Math.max(...x)), z0: r2(z0), z1: r2(z1 < entry.z ? entry.z + 5.1 : z1), top: Math.max(...walls.filter((w) => w.path.some((p) => p[1] < z0 + 1)).map((w) => w.h)) };
}
// The floor of a house, as five rounds: nothing else is put down there.
// Points all along its four walls, corners included.
const round = (box) => box.flatMap(([ax, az], i) => { const [bx, bz] = box[(i + 1) % 4], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.45); return Array.from({ length: n }, (_, k) => [ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]); });
function inside(box) {
  const [a, b, c, e] = box, mid = [(b[0] + e[0]) / 2, (a[1] + c[1]) / 2], q = Math.abs(b[0] - e[0]) / 2, at = (p, k) => [mid[0] + (p[0] - mid[0]) * k, mid[1] + (p[1] - mid[1]) * k];
  return [[...mid, q * 0.56], [...at(a, 0.55), q * 0.27], [...at(c, 0.55), q * 0.27], [...at(b, 0.6), q * 0.3], [...at(e, 0.6), q * 0.3]];
}
function segDist(px, pz, s) { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : clamp(((px - s.x1) * dx + (pz - s.z1) * dz) / l); return Math.hypot(px - s.x1 - dx * t, pz - s.z1 - dz * t); }

export const LIGHTS = {
  camp: { y: 0.55, radius: 6.5, intensity: 1.5, color: [1, 0.46, 0.16] },
  brazier: { y: 1.3, radius: 5.2, intensity: 1.15, color: [1, 0.5, 0.2] },
  torch: { y: 2.1, radius: 5.5, intensity: 1.1, color: [1, 0.48, 0.18] },
  embers: { y: 0.35, radius: 3.4, intensity: 0.75, color: [1, 0.3, 0.08] },    // no flame any more
  candles: { y: 0.45, radius: 2.8, intensity: 0.7, color: [1, 0.6, 0.28] },
  moon: { y: 1.6, radius: 4, intensity: 0.7, color: [0.42, 0.66, 0.74] },   // no flame: a pale place beyond a way out
};
