// Who is there, where they stand, what they look at. Every placement tells the player something before the first blow.
import { TAU, clamp, yawOf } from '../core/mathx.js';
import { ENEMIES } from '../data/enemies.js';

export const COST = { frais: 1, frais_f: 1.2, ancien: 3, abomination: 8, precedent: 4, noble: 0 };
const WEAK = 0.55; // a member of a pack counts for about half
export const SEEN = 0.34; // how much of a body may be hidden where it is born, see Draft.veiled
const r2 = (v) => Math.round(v * 1000) / 1000;

export function garrison(d) {
  const { node, r } = d, kind = node.kind;
  d.flood(0.52); settleLoot(d); const G = new Garrison(d); // 0.52 on a grid of half a metre: a body of 0.45 really passes
  if (kind === 'boss') return G.boss();
  if (kind === 'feu' || kind === 'page') return; if (kind === 'depart') return G.first(node.budget ?? defaultBudget(node));
  if (kind === 'silence') { if (node.lady !== false) G.lady(); if (node.watcher) G.watcher(); return; }
  let budget = node.budget ?? defaultBudget(node);
  if (node.precedent) { G.precedent(node.precedent); budget = Math.max(1, budget - COST.precedent); }
  if (kind === 'solitude') G.solitude(budget); else if (kind === 'meute') G.pack(budget); else if (kind === 'embuscade') G.ambush(budget);
}

// How hard a place is: what it should be, and those who do not belong there.
export const hard = (node) => clamp((node.step ?? 1) + 3 * (node.odd || 0), 1, 9);
export function defaultBudget(node) {
  const { depth = 0, kind, biome } = node, step = hard(node);
  const base = kind === 'solitude' ? (step <= 1 ? 2 : step <= 3 ? 2.2 : step <= 5 ? (node.seed % 3 ? 4.2 : 3) : step <= 6 ? 6.4 : node.seed % 3 ? 8 : 6.4) : kind === 'meute' ? (step <= 2 ? 3.8 : step <= 5 ? 6 : 7) : kind === 'embuscade' ? (step <= 2 ? 3.8 : step <= 5 ? 6.8 : 7.6) : kind === 'depart' ? 0.9 : 0;
  return base * (1 + 0.22 * depth) * (biome === 'cour' && kind !== 'solitude' ? 1.1 : 1) * (node.mild ? 0.8 : 1);
}

// The one who still holds something must be within reach; otherwise he lies beside the way.
function settleLoot(d) {
  const { loot: l, stash } = d.marks, near = (x, z) => { for (const q of [0.55, 0.9]) for (let a = 0; a < 6.2; a += 0.52) if (d.reached(x + Math.cos(a) * q, z + Math.sin(a) * q)) return true; return false; };
  if (stash) d.marks.stash = stash.filter((p) => near(p.x, p.z)).map((p) => ({ x: r2(p.x), z: r2(p.z) }));
  if (!l || near(l.x, l.z)) return;
  delete d.marks.loot;
  for (let k = 0; k < 24; k++) { const q = d.at(d.r.range(0.2, 0.85)), s = d.r.sign(), x = q.x + q.nx * s * q.w * 0.8, z = q.z + q.nz * s * q.w * 0.8; if (near(x, z) && d.put('corpse_lying', x, z, { s: 1, gap: 0.6 })) { d.marks.loot = { x: r2(x), z: r2(z) }; return; } }
}

const PALE = { foret: 2, ruines: 2, cour: 3 }; // the layer of the brush that lets black bones show
// A flame that never closes a passage: a lantern or a brazier where there is room round it, candles on the ground elsewhere.
function lamp(d, x, z) {
  if (d.depth(x, z) < 0.5 || (d.landmark && Math.hypot(d.landmark.x - x, d.landmark.z - z) < 0.8) || d.spawns.some((s) => Math.hypot(s.x - x, s.z - z) < 1.2)) return null; // nobody lies in the fire
  if (d.gap(x, z) > 1.45) { if (d.node.biome === 'foret') return d.post(x, z, {}, { radius: 5.2, intensity: 1.15 }); const p = d.put('brazier', x, z, { gap: 0.4, hide: 12, s: 1 }); if (p) { d.light('brazier', p.x, p.z); return p; } }
  const c = d.set('candles', x, z, { gap: 0.2, hide: 40, s: 1.1 }); if (c) d.light('candles', c.x, c.z, { radius: 4.8, intensity: 1.05 }); return c;
}

class Garrison {
  constructor(d) { this.d = d; this.n = 0; this.spots = scratchSpots(d); }
  add(type, x, z, yaw, o = {}) {
    const { d } = this; if (this.n >= 12 && o.trigger !== 'later') return null;
    const s = { type, x: r2(x), z: r2(z), yaw: r2(yaw), group: o.group ?? 0, trigger: o.trigger ?? 'sight', weapon: o.weapon ?? null, pose: o.pose ?? 'stand' };
    if (o.weak) s.weak = true; if (o.at) s.at = o.at; if (o.look) s.look = o.look;
    d.spawns.push(s); this.n++; return s;
  }
  // A free standing place near (x, z): with 1.2 m of room all round if there is one, with at least r otherwise.
  near(x, z, spread, r = 0.75, tries = 24) {
    const { d } = this, rng = d.r;
    for (const room of r < 1.2 ? [1.2, r] : [r]) for (let k = 0; k < tries; k++) {
      const a = rng.range(0, TAU), q = spread * Math.sqrt(rng.next()) * (0.4 + (0.6 * k) / tries), px = x + Math.cos(a) * q, pz = z + Math.sin(a) * q;
      if (this.free(px, pz, room)) return { x: px, z: pz };
    }
    return null;
  }
  // Always gives a place: near (x, z) if it can, else the free point of a way that is closest to it.
  spot(x, z, spread, r = 0.75) {
    const p = this.near(x, z, spread, r) || this.near(x, z, spread * 1.8, Math.min(r, 0.6)); if (p) return p;
    let best = null, bd = 1e9; for (const l of this.d.lanes) for (const q of l) { const e = Math.hypot(q[0] - x, q[1] - z); if (e < bd && this.free(q[0], q[1], 0.4)) { bd = e; best = q; } }
    return best ? { x: best[0], z: best[1] } : null;
  }
  free(x, z, r) {
    const { d } = this; if (!d.reached(x, z) || d.depth(x, z) < 0.55) return false;
    for (const s of d.spawns) if (Math.hypot(s.x - x, s.z - z) < 0.95) return false;
    return Math.hypot(x - d.entry.x, z - d.entry.z) > 5 && d.gap(x, z) >= r && d.veiled(x, z) < SEEN; // nobody is born behind a crown or a wall
  }
  // Somebody can stand against this trunk or this wall: feet on the ground, and one can walk up to him.
  against(s) {
    const { d } = this; if (d.depth(s.x, s.z) < 0.34 || d.gap(s.x, s.z) < 0.32 || ![0, 1, 1.6].some((k) => d.reached(s.x + (s.x - s.ax) * k, s.z + (s.z - s.az) * k))) return false;
    for (const q of d.spawns) if (Math.hypot(q.x - s.x, q.z - s.z) < 0.95) return false;
    return Math.hypot(s.x - d.entry.x, s.z - d.entry.z) > 5 && d.veiled(s.x, s.z) < SEEN;
  }
  // The way the crowd looks: towards the landmark, or up the path.
  gaze(x, z) { const l = this.d.landmark || this.d.exits[0]; return yawOf(l.x - x, l.z - z); }
  scratcher(type, u, o = {}) {
    const { d } = this, q = d.at(u); let best = null, bs = 1e9; const own = this.spots.filter((s) => s.first && !s.used && this.against(s)).sort((a, b) => a.facing - b.facing)[0];
    if (own) { best = own; bs = 0; for (const s of this.spots) if (s.first) s.used = true; } else for (const s of this.spots) {
      if (s.used || Math.hypot(s.x - d.entry.x, s.z - d.entry.z) < 6) continue;
      const v = Math.hypot(s.x - q.x, (s.z - q.z) * 1.2) + (s.facing > -0.1 ? 4 : 0) + Math.max(0, s.off - 1.6) * 1.5 + (s.tree ? 0 : 0.8);
      if (v < bs && this.against(s)) { bs = v; best = s; }
    }
    if (best && bs < 8.5) { best.used = true; return this.add(type, best.x, best.z, best.yaw, { pose: 'scratch', at: { x: r2(best.ax), z: r2(best.az) }, ...o }); }
    const p = this.spot(q.x, q.z, 1.8); return p && this.add(type, p.x, p.z, Math.PI + d.r.range(-0.5, 0.5), { pose: 'stand', ...o });
  }
  arm() { return this.d.r.pick(ENEMIES.ancien.weapons); }
  // Black bones on black stones cannot be read: room to turn round him, a flame behind him and pale earth under his feet.
  ancien(x, z, spread, yaw, o = {}) {
    const { d } = this, p = this.near(x, z, spread, 1.55) || this.near(x, z, spread * 1.5, 1.25) || this.spot(x, z, spread, 0.9); if (!p) return null;
    const s = this.add('ancien', p.x, p.z, typeof yaw === 'number' ? yaw : this.gaze(p.x, p.z), { weapon: this.arm(), ...o }); if (!s) return null;
    if (!d.lights.some((l) => !l.far && Math.hypot(l.x - p.x, l.z - p.z + 0.6) < 2.8)) for (const [u, v] of [[-0.9, -1.7], [0.9, -1.7], [0, -2.1], [-1.6, -1.2], [1.6, -1.2], [-1.4, -2.4], [1.4, -2.4], [2, -0.6], [-2, -0.6]]) {
      if (lamp(d, p.x + u, p.z + v)) break;
    }
    d.splat.dab(p.x, p.z - 0.4, 2.1, PALE[d.node.biome], 0.55, d.noise, 1.3); return s;
  }

  // One or two people one sees first. They have their back to us and something to scratch.
  solitude(budget) {
    const { d } = this, { r, node } = d;
    if (budget >= COST.abomination) {
      const c = d.clearings[0], p = this.near(c.x, c.z - c.r * 0.3, 2.2, 2) || this.near(c.x, c.z, 3, 1.7) || this.spot(c.x, c.z - c.r * 0.35, 1.6, 1.1); if (p) this.add('abomination', p.x, p.z, Math.PI + r.range(-0.6, 0.6), { pose: 'stand', group: 0 }); budget -= COST.abomination;
      for (let k = 0; budget >= 1 && k < 3; k++, budget -= 1) this.scratcher(r.chance(0.5) ? 'frais' : 'frais_f', 0.84, { group: 1, trigger: 'near' });
      return;
    }
    if (budget >= COST.ancien) {
      const c = d.clearings[0]; this.ancien(c.x, c.z - c.r * 0.3, 1.5, null, { group: 0 }); budget -= COST.ancien;
      if (budget >= COST.ancien) { const q = d.at(0.8); this.ancien(q.x, q.z, 1.6, Math.PI, { group: 1 }); budget -= COST.ancien; }
      if (budget >= 0.9) this.scratcher('frais', 0.76, { group: 1 }); return;
    }
    this.scratcher('frais', node.first ? 0.36 : r.range(0.36, 0.5), { group: 0 }); budget -= 1;
    if (budget >= 1) this.scratcher(node.first || r.chance(0.6) ? 'frais' : 'frais_f', r.range(0.66, 0.78), { group: 1, trigger: 'near' });
  }

  // Where a life begins: far enough to have found something to hold, one who has not much left. Sometimes another behind it.
  first(budget) {
    const { r } = this.d; this.scratcher(r.chance(0.6) ? 'frais' : 'frais_f', r.range(0.64, 0.72), { group: 0, weak: true });
    if (budget >= 1) this.scratcher('frais', r.range(0.84, 0.9), { group: 1, trigger: 'near', weak: true });
  }

  // A crowd that stands still, all turned towards the same thing. Some lie on the ground among them.
  pack(budget) {
    const { d } = this, { r, node } = d, c = d.clearings[0]; let n = clamp(Math.round(budget / WEAK), node.precedent ? 2 : 5, 12); // he is worth seven of them: few stay round him
    const down = Math.min(3, Math.floor(n * 0.28)), deep = hard(node) >= 5 && budget > 5.8;
    for (let k = 0; k < down; k++) { const q = d.choke ? { x: d.choke.x, z: d.choke.z - 1.6 } : c, p = this.near(q.x, q.z - k * 0.9, 2.6, 0.55); if (p) this.add(r.chance(0.5) ? 'frais' : 'frais_f', p.x, p.z, r.range(0, TAU), { pose: 'lie', trigger: 'near', group: 1, weak: true }); }
    n -= down; const late = n > 7 ? n - 7 : 0; n -= late;
    if (deep) { if (this.ancien(c.x, c.z - c.r * 0.4, 1.4, null, { group: 0 })) n -= 3; }
    for (let k = 0; k < n; k++) { const p = this.near(c.x, c.z - c.r * 0.25, c.r * 0.8, 0.5); if (p) this.add(r.chance(0.62) ? 'frais' : 'frais_f', p.x, p.z, this.gaze(p.x, p.z) + r.range(-0.25, 0.25), { group: 0, weak: true }); }
    for (let k = 0; k < late; k++) { const e = d.at(0.92), p = this.spot(e.x, e.z, 1.6, 0.5); if (p) this.add('frais', p.x, p.z, 0, { group: 2, weak: true, trigger: 'later' }); }
  }

  // Bodies on the ground. The ones already behind you are the ones that get up.
  ambush(budget) {
    const { d } = this, { r, node } = d, c = d.clearings[0], uc = d.uAt(c.z); let k = 0;
    const heavy = budget >= 5.8; if (heavy) budget -= COST.ancien;
    while (budget >= 0.95 && k < 9) {
      const type = k % 3 === 2 ? 'frais_f' : 'frais', back = k % 3 !== 1, u = back ? uc - r.range(0.05, 0.24) : uc + r.range(0.04, 0.2), q = d.at(u), s = r.sign();
      const p = this.near(q.x + q.nx * s * q.w * 0.7, q.z, 1.7, 0.6) || this.near(c.x, c.z, c.r * 0.8, 0.6); k++;
      if (!p) continue;
      this.add(type, p.x, p.z, r.range(0, TAU), { pose: 'lie', trigger: 'wake', group: back ? 0 : 1 }); budget -= COST[type];
    }
    if (heavy) { const q = d.at(Math.min(0.9, uc + 0.26)); this.ancien(q.x, q.z, 1.5, 0, { group: 1, trigger: 'wake', pose: 'kneel' }); }
  }

  boss() {
    const { d } = this, m = d.marks.medallion || d.clearings[0];
    this.add('noble', m.x, m.z, Math.PI, { weapon: 'or', pose: 'kneel', trigger: 'near' });
  }
  // The former body, upright, in the middle of the way, where the light will find it.
  precedent(p) {
    const { d } = this, c = d.clearings[0], q = d.at(clamp(d.uAt(c.z) - 0.1)), s = this.spot(q.x, q.z, 1.2, 0.8); if (!s) return;
    this.add('precedent', s.x, s.z, yawOf(d.entry.x - s.x, d.entry.z - s.z), { weapon: p.weapon, look: p.look, group: 0 });
  }
  // Seen once, very far, between two trunks.
  lady() {
    const { d } = this, { r } = d; let best = null, bv = -1;
    for (let k = 0; k < 40; k++) {
      const q = d.rim[r.int(0, d.rim.length - 1)]; if (q.nz > -0.1 || q.z > 0) continue;
      const x = q.x - q.nx * 0.7, z = q.z - q.nz * 0.7; if (d.depth(x, z) < 0.4) continue; const v = -z * 0.1 - Math.min(...d.exits.map((e) => Math.hypot(e.x - x, e.z - z))) * 0.05 + (d.solids.some((s) => gap(s, x, z) < 0.35) ? -9 : 0) + r.next() * 0.5;
      if (v > bv && Math.min(...d.exits.map((e) => Math.hypot(e.x - x, e.z - z))) > 2.6) { bv = v; best = { x: r2(x), z: r2(z) }; }
    }
    if (best) d.marks.lady = best;
  }
  // One that never moves, turned away, at the edge of the light.
  watcher() { const { d } = this, q = d.at(0.7), p = this.near(q.x, q.z, 2.4); if (p) this.add('frais', p.x, p.z, this.gaze(p.x, p.z), { trigger: 'near', still: true }); }
}

const gap = (s, x, z) => {
  if (s.type === 'circle') return Math.hypot(s.x - x, s.z - z) - s.r;
  const dx = s.x2 - s.x1, dz = s.z2 - s.z1, l = dx * dx + dz * dz, t = l < 1e-9 ? 0 : clamp(((x - s.x1) * dx + (z - s.z1) * dz) / l);
  return Math.hypot(x - s.x1 - dx * t, z - s.z1 - dz * t) - s.r;
};

// Places at arm's length of a trunk, a stone or a wall, on the walkable side. facing < 0: the back is turned to those who come from the entry.
function scratchSpots(d) {
  const out = [], ARM = 0.46;
  for (const s of d.solids) {
    if (s.h < 1.5) continue;
    if (s.type === 'circle') {
      const p = s.prop !== undefined ? d.props[s.prop] : null; if (p && !/^(tree_(oak|yew|dead)|stele|column$|statue|cage)/.test(p.id)) continue;
      for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const nx = Math.sin(a), nz = Math.cos(a), x = s.x + nx * (s.r + ARM), z = s.z + nz * (s.r + ARM); out.push({ x, z, ax: s.x + nx * s.r, az: s.z + nz * s.r, yaw: yawOf(-nx, -nz), facing: -nz, off: Math.max(0, d.toLane(x, z)), tree: !!p?.id.startsWith('tree'), first: !!p && p === d.scratch }); }
    } else if (d.walls[s.wall]?.h > 1.9) {
      const l = Math.hypot(s.x2 - s.x1, s.z2 - s.z1); if (l < 0.8) continue;
      const tx = (s.x2 - s.x1) / l, tz = (s.z2 - s.z1) / l;
      for (const k of [-1, 1]) { const nx = -tz * k, nz = tx * k, x = (s.x1 + s.x2) / 2 + nx * (s.r + ARM), z = (s.z1 + s.z2) / 2 + nz * (s.r + ARM); out.push({ x, z, ax: x - nx * ARM, az: z - nz * ARM, yaw: yawOf(-nx, -nz), facing: -nz, off: d.toLane(x, z), tree: false }); }
    }
  }
  return out;
}
