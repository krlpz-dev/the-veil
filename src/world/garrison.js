// Who is there, where they stand, what they look at. Every placement tells the player something before the first blow.
import { exact as Math } from '../core/exact.js';
import { called, one, joins, robes } from './folk.later.js';
import { TAU, clamp, lerp, wrapPi, yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { BIOMES } from '../data/biomes.js';
import { MORE, RISE, lives } from '../data/climb.js';
import { ENEMIES } from '../data/enemies.js';
import { WEAPONS } from '../data/weapons.js';
import { CUTTER, DUELLIST, HOODED, KNIGHT, KEEPER, GAUNT, SWORDSMEN, DIGGER, courtier, former, spademan, taken, villager } from '../data/wear.js';
import { strays } from './strays.js';
import { dressed, drives, five, husband } from './hunters.js';
import { aide, dresses, fallen, looms, musters, ranks, siege } from './army.js';
import { guards } from './donjon.js';
import { keeps as beside } from './detour.js';

export const COST = { frais: 1, frais_f: 1.2, gueux: 1.6, bouclier: 2, moignon: 1.4, planche: 1.8, enchaine: 1.5, creuseur: 2.6, rampant: 0.9, ramasseuse: 1.1, courtisan: 1.8, rabatteur: 2.6, ancien: 3, garde: 3.4, abomination: 8, geant: 7, longues: 4.5, gueule: 4, masse: 3.6, jumeaux: 4, multiple: 4.2, maudit: 8, chevalier: 0, gardienne: 0, loup: 1.5, sanglier: 2.4, chien: 0.6, precedent: 4, dueliste: 0, vivant: 1.6, seigneur: 5, fossoyeur: 0, decharne: 0, noble: 0, voile: 6, archer: 1.3, veilleur: 2.4, fondeur: 1.9, erudit: 2.3, bourreau: 0, sauve: 0, apprenti: 0, soude: 0, doyen: 0, etendard: 2.2, compagnon: 0, colosse: 0 };
const WEAK = 0.55; // a member of a pack counts for about half
const COURT = 0.5, GUARDS = 0.32;          // how often somebody who still has his clothes on had very good ones, where such people lived; and how often one of the old ones stood guard there
export const SEEN = 0.34; // how much of a body may be hidden where it is born, see Draft.veiled
const r2 = (v) => Math.round(v * 1000) / 1000;
const WALKERS = /^(frais|frais_f|gueux|ancien|garde)$/, WORKS = /^(scratch|dig|reap|mow|hew|stab)/;                 // those who can go to and fro (Garrison.beats), and what they leave for it
// What the villagers have in their hands: how often each tool comes, and what they go on doing with it. ROOM: metres between him and what he hits.
const TOOLS = { serpe: 3, gourdin: 3, fourche: 2.4, beche: 2, troncon: 1.7, faux: 1.3 }, WORK = { faux: 'reap', beche: 'dig', fourche: 'dig' }, ROOM = { gourdin: 1.1, serpe: 0.84, troncon: 0.88 };


export function garrison(d) { const G = settles(d); if (d.node.biome === 'camp' && G) dresses(G); if (d.node.biome === 'abbaye' && G) robes(G); }
function settles(d) {
  const { node, r } = d, kind = node.kind;
  d.flood(0.52); settleLoot(d); const G = new Garrison(d); // 0.52 on a grid of half a metre: a body of 0.45 really passes
  if (d.marks.donjon) { guards(G); return G; }
  if (kind === 'boss') return G.boss();
  if (kind === 'feu' || kind === 'page') return; if (kind === 'depart') { G.first(node.budget ?? defaultBudget(node)); return G; }
  if (d.snow && !d.marks.pack) { for (const m of d.marks.seekers || []) G.add('voile', m.x, m.z, m.yaw, { weapon: 'or', group: 'seekers' }); return; }      // nobody else has come up here
  if (d.marks.husband) { husband(G); return G; } if (d.marks.hunt) { five(G); return G; }
  if (d.marks.folks) { called(G); return G; }
  if (d.marks.captain) { ranks(G); return G; } if (d.marks.aide) { aide(G); return G; } if (d.marks.standard) { fallen(G); return G; } if (d.marks.siege) { siege(G); return G; }
  if (d.marks.circle) return G.circle(); if (d.marks.haul) return G.haul(); if (d.marks.heap) return G.heap(); if (d.marks.behind) return G.behind(); if (d.marks.bridge) return G.bridge(); if (d.marks.winch) return;                 // nobody: he calls them himself (game/winch.js)
  if (d.marks.crown) return G.crown(); if (d.marks.cage) return G.cage(); if (d.marks.duel) return G.duel(); if (d.marks.brawl) return G.brawl(); if (d.marks.pack) return G.wolves(); if (d.marks.digger) return G.digger();
  if (node.rare) return;                                                         // an event by itself (PLACES, src/data/seldom.js): whoever is there is put there by its scene
  if (node.knight) return G.knight(); if (d.marks.cutter) G.cutter();
  if (kind === 'silence') { if (d.marks.star) G.star(0); if (node.watcher) G.watcher(); if (!d.marks.star && !d.marks.cutter) strays(G, kind, 0); return; }
  let budget = node.budget ?? defaultBudget(node);
  if (node.precedent && !node.precedent.buried) { G.precedent(node.precedent); budget = Math.max(1, budget - COST[node.precedent.void ? 'abomination' : 'precedent']); }
  if (d.marks.nef) { const n = budget >= 5 ? 3 : budget >= 3 ? 2 : 1; G.faithful(n); budget -= n * COST.frais; if (budget < 0.9) { beside(G); G.more(); return G; } }      // whoever does not use the door has them all on him
  if (d.marks.star) budget -= G.star(kind === 'embuscade' ? budget : 0);
  if (d.marks.duty) { budget -= G.duty(); if (budget < 0.9) { G.more(); return G; } }
  beside(G); if (node.biome === 'camp') budget = musters(G, kind, budget); else if (node.biome === 'domaine') budget = drives(G, kind, budget); else budget = joins(G, kind, budget); budget = strays(G, kind, budget); if (budget < 0.9 && d.marks.foe) return G;
  if (kind === 'solitude') G.solitude(budget); else if (kind === 'meute') G.pack(budget); else if (kind === 'embuscade') { if (d.marks.hide) G.below(budget); else G.ambush(budget); }
  if (node.tide) looms(G);
  if (BIOMES[node.biome].open) G.beats();
  G.more(); return G;
}

// How hard a place is: what it should be, and those who do not belong there.
export const hard = (node) => clamp((node.step ?? 1) + 3 * (node.odd || 0), 1, 9);
export function defaultBudget(node) {
  const { depth = 0, kind, biome } = node, step = hard(node);
  const base = kind === 'solitude' ? (step <= 1 ? 2 : step <= 3 ? 2.7 : step <= 5 ? (node.seed % 3 ? 4.2 : 3) : step <= 6 ? 6.4 : node.seed % 3 ? 8 : 6.4) : kind === 'meute' ? (step <= 2 ? 3.8 : step <= 5 ? 6 : 7) : kind === 'embuscade' ? (step <= 2 ? 3.8 : step <= 5 ? 6.8 : 7.6) : kind === 'depart' ? 0.9 : 0;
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

const DIRT = { foret: 1, village: 0, falaises: 1, crypte: 1, cavernes: 1, greve: 0, camp: 0, domaine: 1, ville: 1, forges: 1, abbaye: 1, ruines: 2, cour: 2 }; // the layer of the brush that is bare earth
const PALE = { foret: 2, village: 2, falaises: 1, crypte: 3, cavernes: 1, greve: 0, camp: 3, domaine: 2, ville: 1, forges: 2, abbaye: 1, ruines: 2, cour: 3 }; // the layer of the brush that lets black bones show
// A flame that never closes a passage: a lantern or a brazier where there is room round it, candles on the ground elsewhere.
function lamp(d, x, z) {
  if (d.depth(x, z) < 0.5 || (d.landmark && Math.hypot(d.landmark.x - x, d.landmark.z - z) < 0.8) || d.spawns.some((s) => Math.hypot(s.x - x, s.z - z) < 1.2)) return null; // nobody lies in the fire
  if (d.gap(x, z) > 1.45) { const soft = BIOMES[d.node.biome].soft, p = soft ? d.post(x, z, {}, { radius: 5.2, intensity: 1.15 }) : d.put('brazier', x, z, { gap: 0.4, hide: 12, s: 1 }); if (p && !soft) d.light('brazier', p.x, p.z); if (p) return p; }
  const c = d.set('candles', x, z, { gap: 0.2, hide: 40, s: 1.1 }); if (c) d.light('candles', c.x, c.z, { radius: 4.8, intensity: 1.05 }); return c;
}

const SEAT = { from: 0.62, r: 0.34 };                                                 // what stops one in front of a body on its back: metres from his feet
const GRAVE = 0.98;                                                            // metres from where he stands to the middle of what he digs
const TURNS = 0.85;                                                            // how often one of a crowd looks at where he comes from
const keeps = (s) => (s.dead || s.feigns ? 1.5 : 0.95);                                  // metres: nobody is any closer to anybody, and even less to one who sits there by herself
class Garrison {
  constructor(d) { this.d = d; this.n = 0; this.spots = scratchSpots(d); this.v = makeRng(hash(d.node.seed, 733)); this.w2 = makeRng(hash(d.node.seed, 1409)); this.folk = this.v.shuffle(['plain', 'worker', 'shawl', 'booted']).slice(0, 2); this.home = d.node.biome === 'village' ? 1.4 : 1; this.seen = {}; d.limit = Math.max(d.limit, Math.min(158, d.props.length + 8)); }      // however full the place is, there is room for the lamps of those who stand there
  add(type, x, z, yaw, o = {}) {
    const { d } = this, c = d.node.rare && !d.marks.donjon ? 0 : d.node.climb || 0; if (o.weak && c && this.w2.chance(RISE.whole * c)) o = { ...o, weak: false }; if (this.n >= 12 && o.trigger !== 'later') return null;
    const s = { type, x: r2(x), z: r2(z), yaw: r2(yaw), group: o.group ?? 0, trigger: o.trigger ?? 'sight', weapon: o.weapon ?? null, pose: o.pose ?? 'stand' };
    if (o.weak) s.weak = true; if (o.at) s.at = o.at; if (o.on) s.on = o.on; if (o.look) s.look = o.look;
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
    const { d } = this, n = d.marks.nef?.box; if (!d.reached(x, z) || d.depth(x, z) < 0.55 || this.ringed(x, z)) return false;
    if (n && x > n.x0 - 0.8 && x < n.x1 + 0.8 && z > n.z0 - 0.8 && z < n.z1 + 0.8) return false;      // nobody else has gone in there
    for (const s of d.spawns) if (Math.hypot(s.x - x, s.z - z) < keeps(s)) return false; if (d.marks.below && d.exits.some((e) => e.trail && Math.hypot(e.x - x, e.z - z) < 1.5)) return false;
    return Math.hypot(x - d.entry.x, z - d.entry.z) > 5 && d.gap(x, z) >= r && d.veiled(x, z) < SEEN; // nobody is born behind a crown or a wall
  }
  ringed(x, z) { const { ring: m } = this.d.marks; return !!m && Math.hypot(x - m.x, z - m.z) < m.r + 1.4; }      // the crows would not have stayed
  // Somebody can stand against this trunk or this wall: feet on the ground, and one can walk up to him.
  against(s) {
    const { d } = this; if (this.ringed(s.x, s.z) || d.depth(s.x, s.z) < 0.34 || d.gap(s.x, s.z) < 0.32 || ![0, 1, 1.6].some((k) => d.reached(s.x + (s.x - s.ax) * k, s.z + (s.z - s.az) * k))) return false;
    for (const q of d.spawns) if (Math.hypot(q.x - s.x, q.z - s.z) < keeps(q)) return false;
    return Math.hypot(s.x - d.entry.x, s.z - d.entry.z) > 5 && d.veiled(s.x, s.z) < SEEN;
  }
  // The way they look when nothing keeps them busy: up the road, where all of them are going, whatever stands in the place. One point for all of them: nobody of a crowd looks another way than the others.
  gaze() { const { entry } = this.d, l = this.d.exits.filter((e) => !e.trail); if (!l.length) return Math.PI; let x = 0, z = 0; for (const e of l) { x += e.x / l.length; z += e.z / l.length; } return yawOf(x - entry.x, z - entry.z); }
  scratcher(type, u, o = {}) {
    const { d } = this, q = d.at(u); let best = null, bs = 1e9; const own = this.spots.filter((s) => s.first && !s.used && this.against(s)).sort((a, b) => a.facing - b.facing)[0];
    if (own) { best = own; bs = 0; for (const s of this.spots) if (s.first) s.used = true; } else for (const s of this.spots) {
      if (s.used || Math.hypot(s.x - d.entry.x, s.z - d.entry.z) < 6) continue;
      const v = Math.hypot(s.x - q.x, (s.z - q.z) * 1.2) + (s.facing > -0.1 ? 4 : 0) + Math.max(0, s.off - 1.6) * 1.5 + (s.tree ? 0 : 0.8);
      if (v < bs && this.against(s)) { bs = v; best = s; }
    }
    if (best && bs < 8.5) { best.used = true; return this.add(type, best.x, best.z, best.yaw, { pose: 'scratch', at: { x: r2(best.ax), z: r2(best.az) }, ...o }); }
    const p = this.spot(q.x, q.z, 1.8); return p && this.add(type, p.x, p.z, this.gaze() + d.r.range(-0.2, 0.2), { pose: 'stand', ...o });
  }
  arm() { return this.d.r.pick(ENEMIES.ancien.weapons); }

  // Those who still have their clothes on, two ways of being dressed in one place. One scythe and one fork are enough.
  tool(short = false) {
    const { v, seen } = this, w = { ...TOOLS }; for (const k in w) if ((short && WORK[k]) || (seen[k] && WORK[k])) w[k] = 0;
    let s = 0, q; for (const k in w) s += w[k]; q = v.next() * s; for (const k in w) if (w[k] && (q -= w[k]) <= 0) { seen[k] = true; return k; }
    return 'serpe';
  }
  villager(x, z, yaw, { weapon = this.tool(), ...o } = {}) {
    if (this.d.node.biome === 'domaine' && this.d.node.kind !== 'depart') { const s = dressed(this, this.v, x, z, yaw, o); if (s) return s; }
    if (this.d.node.biome === 'cour' && this.v.chance(COURT)) return this.courtier(x, z, yaw, o); return this.add('gueux', x, z, yaw, { weapon, look: villager(this.v, weapon === 'faux' ? 'reaper' : this.v.pick(this.folk)), ...o });
  }
  // One does not dig in those clothes: he has found somebody on the ground, or he stands there.
  courtier(x, z, yaw, o = {}) { return this.add('courtisan', x, z, yaw, { weapon: 'doree', look: courtier(this.v), ...o, pose: o.pose === 'butcher' ? 'butcher' : 'stand' }); }
  // One who goes on with what he was doing when it took him: lost in it, his back to those who come, and heard from far away.
  worker(u, { weapon = this.tool(), ...o } = {}) {
    const { d, v } = this, q = d.at(u), job = WORK[weapon], how = { weapon, trigger: 'near', ...o };
    if (!job) return (v.chance(0.5) && this.over(q, how)) || this.hewer(q, how) || this.over(q, how) || this.standing(q, how);
    const p = this.near(q.x + q.nx * v.sign() * q.w * 0.4, q.z, 1.9, 1.1); if (!p) return this.standing(q, how);
    const yaw = job === 'dig' ? v.sign() * v.range(1.45, 2.2) : Math.PI + v.range(-0.9, 0.9), [a, b] = [Math.sin(yaw), Math.cos(yaw)];        // a spade is only seen from the side
    if (job === 'dig') { d.splat.dab(p.x + a * 0.95, p.z + b * 0.95, 0.75, DIRT[d.node.biome], 1, d.noise, 1.5, v.range(0, 3)); d.splat.dab(p.x + b * 1.1, p.z - a * 1.1, 0.8, DIRT[d.node.biome], 0.85, d.noise, 1.3); }      // the hole, and what came out of it
    return this.villager(p.x, p.z, yaw, { pose: job, ...how });
  }
  // He buries whoever lies there. His side to those who come in, near enough to a flame for one to see what he does, and where somebody has already pushed a slab if there is such a thing: he is heard long before.
  spades(o = {}) {
    const { d, v } = this, { entry: e } = d, { sight, fov } = ENEMIES.creuseur, lit = d.lights.filter((l) => !l.far), his = d.scene === 'pelle' && d.landmark; let best = null, top = -1e9;
    for (let k = 0; k < 90; k++) {
      const q = d.at(v.range(0.3, 0.8)), x = q.x + q.nx * v.range(-0.9, 0.9) * q.w, z = q.z + v.range(-0.8, 0.8), yaw = v.sign() * v.range(1.4, 2.1), a = Math.sin(yaw), b = Math.cos(yaw), px = x + a * GRAVE, pz = z + b * GRAVE, l = Math.hypot(e.x - x, e.z - z);
      if (l < 7 || !this.free(x, z, 0.8) || d.depth(px, pz) < 0.7 || d.gap(px, pz) < 0.45 || d.bumps(px, pz, 0.5, 0.8) || d.exits.some((p) => Math.hypot(p.x - px, p.z - pz) < 2) || (l < sight + 0.3 && Math.abs(wrapPi(yawOf(e.x - x, e.z - z) - yaw)) < fov + 0.12)) continue;
      const near = Math.min(6, ...lit.map((m) => Math.hypot(m.x - x, m.z - z) / (m.radius / 5))), w = -Math.max(0, near - 2.4) * 1.4 - (near < 1.2 ? 1.5 : 0) - (his ? Math.max(0, Math.hypot(his.x - px, his.z - pz) - 1.7) * 1.2 : 0) - d.veiled(px, pz, 0.3) * 4 + v.next(); if (w > top) { top = w; best = { x, z, yaw, px, pz, a, b }; }
    }
    if (!best) return null; const { x, z, yaw, px, pz, a, b } = best, bare = DIRT[d.node.biome];
    d.splat.dab(px, pz, 0.8, bare, 1, d.noise, 1.5, v.range(0, 3)); d.splat.dab(x + b * 1.1, z - a * 1.1, 0.75, bare, 0.85, d.noise, 1.3); d.set('dug', px, pz, { s: v.range(0.78, 0.92), force: true, exact: true, soft: true });
    return this.add('creuseur', x, z, yaw, { weapon: 'beche', pose: 'dig', look: spademan(v), ...o });
  }
  // No flame reaches him. He lies at the foot of a wall, his face to the way, and what there is of his legs behind him. Whoever comes in cannot be seen from there yet.
  crawler(o = {}) {
    const { d, v } = this, { entry: e } = d, { sight, fov } = ENEMIES.rampant; let best = null, top = -1e9;
    for (let k = 0; k < 80; k++) {
      const q = d.at(v.range(0.26, 0.82)), off = v.sign() * v.range(0.5, 4.6), x = q.x + q.nx * off, z = q.z + q.nz * off, yaw = yawOf(q.x - x, q.z - z) + v.range(-0.6, 0.6), a = Math.sin(yaw), b = Math.cos(yaw), bx = x - a * 0.85, bz = z - b * 0.85, l = Math.hypot(e.x - x, e.z - z);
      if (l < 6.2 || !this.free(x, z, 0.5) || d.depth(bx, bz) < 0.16 || d.bumps(bx, bz, 0.3, 0.9) || d.exits.some((p) => Math.hypot(p.x - x, p.z - z) < 1.8) || (l < sight + 0.3 && Math.abs(wrapPi(yawOf(e.x - x, e.z - z) - yaw)) < fov + 0.12)) continue;
      const dark = Math.min(1.5, ...d.lights.map((m) => Math.hypot(m.x - x, m.z - z) / m.radius)), w = dark * 3 + Math.min(Math.abs(off), 3) * 0.4 - Math.min(2, d.depth(bx, bz)) * 0.8 - d.veiled(x, z, 0.4) * 4 + v.next(); if (w > top) { top = w; best = { x, z, yaw }; }
    }
    return best && this.add('rampant', best.x, best.z, best.yaw, { pose: 'lie', ...o });
  }
  standing(q, how) { const p = this.spot(q.x, q.z, 1.8); return p && this.villager(p.x, p.z, this.gaze() + this.v.range(-0.2, 0.2), how); }
  // Against a trunk, or a wall, or a column: it is cut to the heart and he has not finished.
  hewer(q, how) {
    const { d } = this, D = ROOM[how.weapon]; let best = null, bs = 1e9;
    for (const s of this.spots) {
      if (s.used || Math.hypot(s.x - d.entry.x, s.z - d.entry.z) < 6) continue; const l = Math.hypot(s.x - s.ax, s.z - s.az), t = { ...s, of: s, x: s.ax + ((s.x - s.ax) / l) * D, z: s.az + ((s.z - s.az) / l) * D };
      const v = Math.hypot(t.x - q.x, (t.z - q.z) * 1.2) + (s.facing > -0.1 ? 4 : 0) + Math.max(0, s.off - 1.6) * 1.5 + (s.tree ? 0 : 1); if (v < bs && this.against(t) && d.gap(t.x, t.z) >= 0.4) { bs = v; best = t; }
    }
    if (!best || bs > 7.5) return null; best.of.used = true;
    return this.villager(best.x, best.z, best.yaw, { pose: 'hew', at: { x: r2(best.ax), z: r2(best.az) }, on: best.tree ? 'wood' : 'stone', ...how });
  }
  // On somebody who lies there, and who has not moved for a long time.
  over(q, how) {
    const { d, v } = this, D = ROOM[how.weapon];
    for (let k = 0; k < 14; k++) {
      const s = v.sign(), x = q.x + q.nx * s * q.w * v.range(0.05, 0.6) + v.range(-0.4, 0.4), z = q.z + v.range(-1.6, 1.6); if (!this.free(x, z, 0.5) || d.bumps(x, z, 0.5, 0.8)) continue;
      for (const g of [s, -s]) {
        const a = g * v.range(1.15, 1.75), px = x + Math.sin(a) * D, pz = z + Math.cos(a) * D; if (!this.free(px, pz, 0.5)) continue;
        d.set('corpse_lying', x, z, { s: 1, force: true, flip: g > 0 });                                              // one more, even where the wood is full
        d.decal('stain', x, z + 0.05, 2, { alpha: 0.9 }); d.bleed({ x: x + v.range(-0.2, 0.2), z: z + v.range(0, 0.2), r: v.range(0.42, 0.6) });
        return this.villager(px, pz, a + Math.PI, { pose: 'butcher', at: { x: r2(x), z: r2(z) }, ...how });
      }
    }
    return null;
  }

  // Black bones on black stones cannot be read: room to turn round him, a flame behind him and pale earth under his feet. Under the ground the one that is there will do from farther: everything else is dark.
  ancien(x, z, spread, yaw, o = {}) {
    const { d } = this, p = this.near(x, z, spread, 1.55) || this.near(x, z, spread * 1.5, 1.25) || this.spot(x, z, spread, 0.9); if (!p) return null;
    const guard = o.as === 'garde' || (!BIOMES[d.node.biome].soft && hard(d.node) >= 4 && this.v.chance(GUARDS) && Math.hypot(d.entry.x - p.x, d.entry.z - p.z) > 10.4), at = typeof yaw === 'number' ? yaw : this.gaze();
    const s = this.add(guard ? 'garde' : 'ancien', p.x, p.z, guard ? yawOf(d.entry.x - p.x, d.entry.z - p.z) : at, { ...o, weapon: guard ? 'epee_rouillee' : this.arm() }); if (!s) return null;
    this.shown(p); return s;
  }
  // before: somebody in black iron, whose face is worth seeing, has one in front of him too.
  shown(p, before = false) {
    const { d } = this; if (before) for (const [u, v] of [[-1.5, 1.1], [1.5, 1.1], [-1.9, 0.5], [1.9, 0.5], [-1.2, 1.8], [1.2, 1.8]]) if (lamp(d, p.x + u, p.z + v)) break;
    if (!d.lights.some((l) => !l.far && Math.hypot(l.x - p.x, l.z - p.z + 0.6) < (d.under ? 4 : 2.8))) for (const [u, v] of [[-0.9, -1.7], [0.9, -1.7], [0, -2.1], [-1.6, -1.2], [1.6, -1.2], [-1.4, -2.4], [1.4, -2.4], [2, -0.6], [-2, -0.6]]) {
      if (lamp(d, p.x + u, p.z + v)) break;
    }
    d.splat.dab(p.x, p.z - 0.4, 2.1, PALE[d.node.biome], 0.55, d.noise, 1.3);
  }

  // Whoever is not like the others, where somebody else has already chosen his place (donjon.js).
  get costs() { return COST; }
  special(type, x, z, yaw, o = {}) {
    const { v, d } = this; if (type === 'geant') { const s = this.giant(x, z, yaw); if (s) Object.assign(s, { group: o.group }); return s; }
    if (type === 'enchaine') {
      for (const k of [0, 0.8, 1.6, 2.4]) { const s = Math.sin(k) * 0.75, c = Math.cos(k) * 0.75; if (!this.free(x + s, z + c, 0.5) || !this.free(x - s, z - c, 0.5)) continue; const irons = 'irons' + d.spawns.length, l = [[1, 'plain', 'R'], [-1, 'worker', 'L']].map(([m, w, wrist]) => { const q = this.add(type, x + s * m, z + c * m, yaw + m, { ...o, pose: 'tugs', group: irons, look: villager(v, w) }); if (q) Object.assign(q, { irons, wrist }); return q; }); if (l[0] && !l[1]) d.spawns.splice(d.spawns.indexOf(l[0]), 1); return l[1]; }
      return this.villager(x, z, yaw, o);
    }
    return this.add(type, x, z, yaw, { ...o, ...(type === 'moignon' && { weapon: 'troncon' }), ...(type === 'bouclier' && { pose: 'guards', look: villager(v, 'booted') }), ...(type === 'planche' && { weapon: v.pick(ENEMIES.planche.weapons), look: villager(v) }), ...(/longues|gueule/.test(type) && { look: taken(v, type) }), ...(/archer|etendard|fondeur|erudit/.test(type) && { look: villager(v) }) });
  }

  // One man, and far too much of him, in the shirt he had on.
  giant(x, z, yaw) { return this.add('geant', x, z, yaw, { pose: 'stand', group: 0, look: taken(this.v, 'geant') }); }

  // One or two people one sees first. They have their back to us and something to scratch.
  solitude(budget) {
    const { d } = this, { r, node } = d;
    if (budget >= COST.abomination) {
      const c = d.clearings[0], p = this.near(c.x, c.z - c.r * 0.3, 2.2, 2) || this.near(c.x, c.z, 3, 1.7) || this.spot(c.x, c.z - c.r * 0.35, 1.6, 1.1); if (p) { const yaw = this.gaze() + r.range(-0.25, 0.25); if (this.v.chance(0.5)) this.giant(p.x, p.z, yaw); else this.add('abomination', p.x, p.z, yaw, { pose: 'stand', group: 0 }); } budget -= COST.abomination;
      for (let k = 0; budget >= 1 && k < 3; k++, budget -= 1) { const who = r.chance(0.5) ? 'frais' : 'frais_f'; if (!this.v.chance(0.4) || !this.worker(0.84, { group: 1, weak: true })) this.scratcher(who, 0.84, { group: 1, trigger: 'near' }); }
      return;
    }
    if (budget >= COST.ancien && budget < 2 * COST.ancien && this.v.chance(0.38)) {                                   // two of a village rather than one of the old ones
      const us = [r.range(0.4, 0.5), r.range(0.66, 0.78)]; for (const [k, u] of us.entries()) if (budget >= COST.gueux && this.worker(u, { group: k })) budget -= COST.gueux;
      if (budget >= 0.9) this.scratcher(r.chance(0.5) ? 'frais' : 'frais_f', 0.86, { group: 1, trigger: 'near' }); return;
    }
    if (budget >= COST.ancien) {
      const c = d.clearings[0]; this.ancien(c.x, c.z - c.r * 0.3, 1.5, null, { group: 0 }); budget -= COST.ancien;
      if (budget >= COST.ancien) { const q = d.at(0.8); this.ancien(q.x, q.z, 1.6, Math.PI, { group: 1 }); budget -= COST.ancien; }
      if (budget >= 0.9 && !(this.v.chance(0.5) && this.worker(0.76, { group: 1, weak: true }))) this.scratcher('frais', 0.76, { group: 1 }); return;
    }
    const works = (u, p, o) => budget >= COST.gueux && !node.first && this.v.chance(p * this.home) && this.worker(u, o) && (budget -= COST.gueux), one = node.first ? 0.36 : r.range(0.36, 0.5), two = r.range(0.66, 0.78);
    if (!works(one, hard(node) <= 1 ? 0.45 : 0.6, { group: 0 })) { this.scratcher('frais', one, { group: 0 }); budget -= 1; }
    if (budget >= 1 && !works(two, 0.7, { group: 1 })) this.scratcher(node.first || r.chance(0.6) ? 'frais' : 'frais_f', two, { group: 1, trigger: 'near' });
  }

  // Where a life begins: far enough to have found something to hold, one who has not much left. Sometimes another behind it.
  first(budget) {
    const { r, node } = this.d, u = r.range(0.64, 0.72), who = r.chance(0.6) ? 'frais' : 'frais_f';
    if (node.first || !this.v.chance(node.scene === 'maison' || this.home > 1 ? 0.75 : 0.5) || !this.worker(u, { weapon: this.tool(true), group: 0, weak: true })) this.scratcher(who, u, { group: 0, weak: true });      // around the houses, one of those who lived in them
    if (budget >= 1) this.scratcher('frais', r.range(0.84, 0.9), { group: 1, trigger: 'near', weak: true });
  }

  // Those who are there because he has come far (data/climb.js): what is left of the way has somebody on it, one after the other, and some of them belong to those he meets first. Where there is no room for one more he comes later.
  more() {
    const { d, w2: r } = this, { node } = d, c = node.climb || 0; if (!c || node.foe || d.marks.foe || node.precedent) return;
    let left = RISE.dead * c * (node.kind === 'solitude' ? 1 : 0.8); left = Math.floor(left) + (r.chance(left % 1) ? 1 : 0);
    for (let k = 0; left >= 0.95 && k < 9; k++) {
      const l = MORE.filter((m) => m.cost <= left + 0.05 && c >= (m.from || 0) && (!m.where || m.where.test(node.biome))); let q = r.next() * l.reduce((s, m) => s + m.often, 0); const m = l.find((e) => (q -= e.often) <= 0) || l[0]; left -= m.cost;
      const at = d.at(r.range(0.34, 0.9), d.lanes[k % d.lanes.length]), s = r.sign(), p = this.near(at.x + at.nx * s * at.w * 0.45, at.z, 1.6, 0.55) || this.near(at.x, at.z, 2.6, 0.5); if (!p) continue;
      const late = this.n >= 11, o = { group: late ? 3 : r.chance(0.35 + RISE.as_one * c) ? 0 : 'more' + k, trigger: late ? 'later' : 'sight' }, yaw = this.gaze() + r.range(-0.5, 0.5);
      if (m.type === 'gueux') this.villager(p.x, p.z, yaw, o); else if (m.type === 'ancien') this.add('ancien', p.x, p.z, yaw, { ...o, weapon: this.arm() }); else if (m.type === 'garde') this.add('garde', p.x, p.z, yaw, { ...o, weapon: 'epee_rouillee' }); else if (m.type === 'courtisan') this.courtier(p.x, p.z, yaw, o); else if (/^(veilleur|fondeur|erudit)$/.test(m.type)) one(this, m.type, p.x, p.z, yaw, o); else if (m.type === 'archer') this.add('archer', p.x, p.z, yaw, { ...o, look: villager(this.v) });
      else this.add(m.type, p.x, p.z, yaw, { ...o, ...(m.type === 'moignon' && { weapon: 'troncon' }), ...(m.type === 'bouclier' && { pose: 'guards', look: villager(this.v, 'booted') }) });
    }
  }

  // A crowd that stands still, all turned towards the end of the road. Some lie on the ground among them.
  pack(budget) {
    const { d } = this, { r, node } = d, c = d.clearings[0]; let n = clamp(Math.round(budget / WEAK), node.precedent && !node.precedent.buried ? 2 : 5, 12); // he is worth seven of them: few stay round him
    const down = Math.min(3, Math.floor(n * 0.28)), deep = hard(node) >= 5 && budget > 5.8;
    for (let k = 0; k < down; k++) { const q = d.choke ? { x: d.choke.x, z: d.choke.z - 1.6 } : c, p = this.near(q.x, q.z - k * 0.9, 2.6, 0.55); if (p) this.add(r.chance(0.5) ? 'frais' : 'frais_f', p.x, p.z, r.range(0, TAU), { pose: 'lie', trigger: 'near', group: 1, weak: true }); }
    n -= down; const late = n > 7 ? n - 7 : 0; n -= late;
    if (deep) { if (this.ancien(c.x, c.z - c.r * 0.4, 1.4, null, { group: 0 })) n -= 3; }
    let folk = node.first ? 0 : this.home > 1 ? 6 : 4; const some = (p) => folk > 0 && this.v.chance(p * this.home) && folk--, held = () => (this.v.chance(0.25) ? '' : this.tool());      // four of them still have their clothes on, at most
    for (let k = 0; k < n; k++) {
      const p = this.near(c.x, c.z - c.r * 0.25, c.r * 0.8, 0.5), who = r.chance(0.62) ? 'frais' : 'frais_f'; if (!p) continue; const yaw = this.gaze() + r.range(-0.12, 0.12), o = { group: 0, weak: true };
      if (some(0.42)) this.villager(p.x, p.z, yaw, { ...o, weapon: held() }); else this.add(who, p.x, p.z, yaw, o);
    }
    this.turned();
    for (let k = 0; k < late; k++) { const e = d.at(0.92), p = this.spot(e.x, e.z, 1.6, 0.5), o = { group: 2, weak: true, trigger: 'later' }; if (p) { if (some(0.3)) this.villager(p.x, p.z, 0, { ...o, weapon: held() }); else this.add('frais', p.x, p.z, 0, o); } }
  }

  // One of them has turned round, most of the time: the last one, nearest to where he comes in. Without him one could walk up to the whole crowd and touch it.
  turned() {
    const { d } = this, { entry: e } = d, r = makeRng(hash(d.node.seed, 977)), far = (s) => Math.hypot(s.x - e.x, s.z - e.z), l = d.spawns.filter((s) => s.group === 0 && s.pose === 'stand' && s.type !== 'ancien' && s.type !== 'garde' && far(s) > (ENEMIES[s.type]?.sight || 8) + 0.2).sort((a, b) => far(a) - far(b));      // not one who would see him come in
    if (l.length > 1 && r.chance(TURNS)) { const s = l[0]; s.yaw = r2(yawOf(e.x - s.x, e.z - s.z) + r.range(-0.3, 0.3)); s.turned = true; }
  }

  // The one who comes the other way, down the middle of the road (Brain.passes). He belongs to nobody.
  passer(budget) {
    const [[x, z], ...goes] = this.d.marks.passer, big = budget >= COST.ancien + 1, yaw = yawOf(goes[0][0] - x, goes[0][1] - z), o = { group: 'passer', trigger: 'near' };
    const s = big ? this.add('ancien', x, z, yaw, { ...o, weapon: 'lance' }) : this.villager(x, z, yaw, { ...o, weapon: 'beche' }); if (!s) return 0; s.goes = goes; return COST[s.type];
  }
  // On open ground (open, src/data/biomes.js) nobody stands and waits: some of them go to and fro from one side of the way to the other, and come upon the steps of whoever went by (game/trail.js).
  beats() {
    const { d } = this, { node } = d, r = makeRng(hash(node.seed, 977)), most = node.kind === 'meute' ? 3 : node.kind === 'solitude' ? 2 : 1; let n = 0;
    for (const s of d.spawns) {
      if (n >= most || !WALKERS.test(s.type) || s.trigger === 'later' || s.goes || s.at || (s.pose !== 'stand' && !WORKS.test(s.pose))) continue; const l = this.across(s, r); if (!l) continue;
      const [a, b] = l; Object.assign(s, { x: a[0], z: a[1], yaw: r2(yawOf(b[0] - a[0], b[1] - a[1])), walks: [b, a], pose: 'stand', trigger: 'sight', group: 'walks' + n++ }); delete s.on;
    }
  }
  // The last of the watch (ronde, the ruins): from the wall out to the way, then along it as far as one sees it, and back.
  // They have come for the service, and they are not going to look round. They are not counted, unless somebody makes a noise (game/absent.js).
  faithful(n) { const { d } = this, { nef: m } = d.marks; for (const p of m.seats.slice(0, n)) { const s = this.add(this.v.chance(0.4) ? 'frais_f' : 'frais', p.x, p.z, yawOf(m.x - p.x, m.z - p.z), { group: 'nef', trigger: 'wake', pose: 'bows_out' }); if (s) { s.still = true; s.up = ['bows_up', 1.1]; } } }
  // Round a dead fire, their feet to the ashes. Asleep since the same evening; for a fight, as many of them get up as it can afford.
  star(budget) {
    const { d } = this, { x, z, rays } = d.marks.star; let spent = 0;
    for (const p of rays) {
      const up = budget - spent >= COST.gueux, s = this.villager(p.x, p.z, p.yaw, { group: 'star', trigger: 'wake', pose: 'lie', ...(!up && { weapon: '' }) }); if (!s) continue; if (up) { spent += COST.gueux; continue; }
      const k = SEAT.from / Math.hypot(p.x - x, p.z - z); Object.assign(s, { dead: true, still: true, has: 'laid', solid: d.solids.push({ type: 'circle', x: r2(p.x + (p.x - x) * k), z: r2(p.z + (p.z - z) * k), r: SEAT.r, h: 0.4, cast: 0 }) - 1 });
    } return spent;
  }
  // He died on his feet, his forehead against the stone he was cutting (tailleur, the ruins). He is not counted: whoever lays a hand on him brings him down, and that is all.
  cutter() { const { d } = this, m = d.marks.cutter, s = this.add('gueux', m.x, m.z, m.yaw, { weapon: 'burin', look: CUTTER, group: 'cutter', trigger: 'wake', pose: 'carves_kept' }); if (s) Object.assign(s, { dead: true, still: true, has: 'laid', solid: d.solids.push({ type: 'circle', x: s.x, z: s.z, r: 0.28, h: 0.8, cast: 0 }) - 1 }); }
  duty() {
    const { d } = this, m = d.marks.duty, [x, z] = m.wall, r = makeRng(hash(d.node.seed, 1313)), s = this.add('garde', x, z, m.yaw, { weapon: 'epee_rouillee', group: 'duty' }); if (!s) return 0;
    const spots = Array.from({ length: 30 }, (_, k) => { const q = d.at(r.range(0.24, 0.9), d.lanes[k % d.lanes.length]), v = r.range(-0.7, 0.7); return [r2(q.x + q.nx * v), r2(q.z + q.nz * v)]; }), far = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]); let best = null;
    const out = [[0.6, 1.7], [-0.7, 1.9], [0, 2.7], [1.4, 2.6], [-1.6, 2.6]].map(([a, b]) => [r2(x + a), r2(z + b)]);                  // straight out first, when a wall stands between him and the way
    for (const a of [...spots, ...out]) { const u = far(m.wall, a); if (u < 1.6 || u > 7.5 || !this.open(x, z + 0.3, ...a, 5.4)) continue; for (const b of [a, ...spots]) { const v = far(a, b), l = Math.min(u + v, 9.5) + (b === a ? 0 : 0.4) - Math.max(0, 3.5 - far(m.wall, b)); if ((b !== a && (v < 2 || v > 6)) || (best && l <= best.l) || (b !== a && !this.open(...a, ...b, 5.4))) continue; best = { l, way: b === a ? [a] : [a, b] }; } }
    const { wall, yaw, next, step, face, y } = m; s.duty = { wall, yaw, way: best?.way ?? [], next, step, face, y }; return COST.garde;
  }
  // Nothing between here and there, and not where he comes in.
  open(ax, az, bx, bz, away = 7.5) { const { d } = this, { x: ex, z: ez } = d.entry, l = Math.hypot(bx - ax, bz - az), n = Math.ceil(l / 0.4); for (let i = 0; i <= n; i++) { const x = ax + ((bx - ax) * i) / n, z = az + ((bz - az) * i) / n; if (d.depth(x, z) < 0.65 || d.gap(x, z) < 0.55 || Math.hypot(x - ex, z - ez) < away) return false; } return d.reached(bx, bz); }
  // The longest straight way across, near him, with nothing on it.
  across(s, r) {
    const { d } = this, free = (...l) => this.open(...l);
    let best = null; for (let k = 0; k < 12; k++) {
      const lane = d.lanes[k % d.lanes.length], q = d.at(clamp(d.uAt(s.z, lane) + r.range(-0.12, 0.12), 0.32, 0.86), lane), slant = r.range(-0.55, 0.55), u = q.nx + q.tx * slant, v = q.nz + q.tz * slant;
      const [a, b] = [-1, 1].map((e) => { for (let l = 4.6; l > 1.3; l -= 0.3) if (free(q.x, q.z, q.x + u * e * l, q.z + v * e * l)) return [r2(q.x + u * e * l), r2(q.z + v * e * l)]; return null; });
      if (!a || !b) continue; const far = Math.hypot(a[0] - b[0], a[1] - b[1]); if (far > 3.4 && far > (best?.far || 0) && !d.spawns.some((o) => o.walks && Math.min(...o.walks.map((w) => Math.abs(w[1] - q.z))) < 2.6)) best = { far, l: r.chance(0.5) ? [a, b] : [b, a] };
    }
    return best?.l;
  }
  // Bodies on the ground. The ones already behind you are the ones that get up.
  // They know that somebody is up there, and they do not know how to climb. One or two scratch at its posts, the others stand round it with their faces raised. They have their backs to him.
  below(budget) {
    const { d, v } = this, { r } = d, h = d.marks.hide; let n = 0; if (d.marks.passer) budget -= this.passer(budget);
    const heavy = budget >= 5.8; if (heavy) budget -= COST.ancien;
    for (const q of v.shuffle(h.posts.slice(0, 2))) for (const a of v.shuffle([0, 0.7, -0.7, 1.3, -1.3])) {
      const nx = Math.sin(a), nz = Math.cos(a), s = { x: q.x + nx * 0.56, z: q.z + nz * 0.56, ax: q.x + nx * 0.1, az: q.z + nz * 0.1 }; if (n >= 2 || budget < 0.95 || (n && budget < 2.9) || !this.against(s)) continue;
      this.add('frais', s.x, s.z, yawOf(-nx, -nz), { pose: 'scratch', at: { x: r2(s.ax), z: r2(s.az) }, group: 'below', trigger: 'near' }); budget -= COST.frais; n++; break;
    }
    for (let k = 0, i = 0; budget >= 0.95 && k < 16; k++) {
      const a = r.range(-1.5, 1.5) + (k % 2 ? 0 : Math.PI * 0.5 * r.sign()), l = r.range(1.7, 2.7), p = this.near(h.x + Math.sin(a) * l, h.z + 0.1 + Math.cos(a) * l * 0.8, 0.6, 0.55, 8); if (!p) continue;
      const yaw = yawOf(h.x - p.x, h.z - 0.7 - p.z) + r.range(-0.15, 0.15), o = { group: i % 3 === 2 ? 'below2' : 'below', trigger: 'sight' }, type = i % 3 === 1 ? 'frais_f' : 'frais'; i++;
      if (budget >= COST.gueux && v.chance(0.3)) { this.villager(p.x, p.z, yaw, o); budget -= COST.gueux; } else { this.add(type, p.x, p.z, yaw, o); budget -= COST[type]; }
    }
    if (heavy) this.ancien(h.x - h.m * 0.4, h.z + 2.6, 1.6, yawOf(h.m * 0.4, -3), { group: 'below2', trigger: 'sight' });
  }
  ambush(budget) {
    const { d } = this, { r, node } = d, c = d.clearings[0], uc = d.uAt(c.z); let k = 0; if (d.marks.passer) budget -= this.passer(budget);
    const heavy = budget >= 5.8; if (heavy) budget -= COST.ancien;
    while (budget >= 0.95 && k < 9) {
      const type = k % 3 === 2 ? 'frais_f' : 'frais', back = k % 3 !== 1, u = back ? uc - r.range(0.05, 0.24) : uc + r.range(0.04, 0.2), q = d.at(u), s = r.sign();
      const p = this.near(q.x + q.nx * s * q.w * 0.7, q.z, 1.7, 0.6) || this.near(c.x, c.z, c.r * 0.8, 0.6); k++;
      if (!p) continue;
      const yaw = r.range(0, TAU), o = { pose: 'lie', trigger: 'wake', group: back ? 0 : 1 };
      if (budget >= COST.gueux && this.v.chance(0.34 * this.home)) { this.villager(p.x, p.z, yaw, o); budget -= COST.gueux; } else { this.add(type, p.x, p.z, yaw, o); budget -= COST[type]; }
    }
    if (heavy) { const q = d.at(Math.min(0.9, uc + 0.26)); this.ancien(q.x, q.z, 1.5, 0, { group: 1, trigger: 'wake', pose: 'kneel' }); }
  }

  boss() {
    const { d } = this, m = d.marks.medallion || d.clearings[0];
    if (d.node.end) { this.add('gardienne', m.x, m.z - 0.6, 0, { weapon: 'veille', group: 'last', trigger: 'near', look: KEEPER }); return; }      // she lies across the Eye, turned towards whoever comes
    this.add('noble', m.x, m.z, Math.PI, { weapon: 'or', pose: 'kneel', trigger: 'near' });
  }
  // Those who draw the great chest, two by two in front of it, with nothing else in their hands. One of them is as strong as they ever are, two further on: it is a fight one can choose not to have.
  // On her knees behind the second sword, turned towards whoever comes. She does not count as long as nobody takes it.
  duel() { const { d } = this, { her: h } = d.marks.duel, s = this.add('dueliste', h.x, h.z, h.yaw, { weapon: 'serment', pose: 'kneel', group: 'duel', look: DUELLIST }); if (s) { s.still = true; s.hp = r2((9 + 0.25 * hard(d.node)) * lives(d.node.climb, true)); } }
  // One on each side, already at it.
  // Five of them stand, two do not any more. One more when he has come far.
  wolves() {
    const { d, v } = this, { x, z, r } = d.marks.pack, step = hard(d.node), n = step < 7 ? 5 : 6, a0 = v.range(0, TAU), it = this.add('decharne', x, z, v.range(-0.6, 0.6), { group: 'tall', look: GAUNT }); if (it) it.hp = r2((5.2 + 0.3 * step) * lives(d.node.climb, true));
    for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, s = this.add('loup', x + Math.sin(a) * r, z + Math.cos(a) * r, a + Math.PI, { group: 'pack' }); if (s) s.pack = true; }
    for (const [a, l] of [[a0 + 0.9, r * 0.62], [a0 + 3.4, r * 0.9]]) { const s = this.add('loup', x + Math.sin(a) * l, z + Math.cos(a) * l, a + 1, { group: 'dead' }); if (s) s.slain = s.still = true; }
  }
  digger() { const { d } = this, { him } = d.marks.digger, s = this.add('fossoyeur', him.x, him.z, him.yaw, { weapon: 'beche', pose: 'dig', group: 'digger', look: DIGGER }); if (s) s.still = true; }
  brawl() {
    const { d } = this, { men } = d.marks.brawl, step = hard(d.node); men.forEach((p, i) => { const o = men[1 - i], s = this.add('vivant', p.x, p.z, yawOf(o.x - p.x, o.z - p.z), { weapon: i ? 'epee' : 'courte', group: 'brawl', look: SWORDSMEN[i] }); if (s) s.hp = r2((1.7 + 0.07 * step) * lives(d.node.climb)); });
  }
  haul() {
    const { d } = this, { path } = d.marks.haul, step = hard(d.node), n = step < 4 ? 4 : step < 7 ? 5 : 6, strong = step < 6 ? 1 : 2; let i = path.length > 9 ? 9 : 0;
    for (let k = 0; k < n; k++) { const [x, z] = path[Math.min(path.length - 2, i + (k >> 1) * 2)], q = path[Math.min(path.length - 1, i + 1)], s = this.add(k % 3 === 1 ? 'frais_f' : 'frais', x + (k % 2 ? 0.5 : -0.5), z, yawOf(q[0] - path[i][0], q[1] - path[i][1]), { group: 'haul', weak: k >= strong }); if (s) s.hauls = k; }
  }
  // Those who come over the bridge (game/bridge.js): they wait on the other side of it, one behind the other. more: those who only come when they are called.
  bridge() {
    const { d, v } = this, { far } = d.marks.bridge, step = hard(d.node), strong = 0.14 + step * 0.05, n = step < 5 ? 5 : 6, u0 = d.uAt(far.z), dead = () => { const q = v.next(); return q < 0.4 ? 'frais' : q < 0.65 ? 'frais_f' : 'gueux'; };
    for (let k = 0; k < n; k++) { const q = d.at(Math.min(0.93, u0 + 0.02 + k * 0.045)), p = this.near(k ? q.x : far.x, k ? q.z : far.z, 0.9, 0.4), t = dead(), o = { group: 'pont', trigger: 'pont', weak: !v.chance(strong) }; if (!p) continue; if (t === 'gueux') this.villager(p.x, p.z, v.range(-0.4, 0.4), o); else this.add(t, p.x, p.z, v.range(-0.4, 0.4), o); }
    d.marks.bridge.more = Array.from({ length: step < 5 ? 6 : 8 }, () => ({ type: v.chance(0.6) ? 'frais' : 'frais_f', weak: !v.chance(strong) }));
  }
  // The one who sits there (game/behind.js), and a few others further on, between him and the way out: whoever fights them lets him come nearer.
  behind() {
    const { d, v } = this, { x, z, yaw } = d.marks.behind, step = hard(d.node), u0 = d.uAt(z); this.add('suiveur', x, z, yaw, { pose: 'plays_out', trigger: 'behind', group: 'behind', look: HOODED }).up = ['plays_up', 1.62];
    const n = step < 5 ? 3 : 4; for (let k = 0; k < n; k++) { const q = d.at(lerp(Math.min(0.72, u0 + 0.22), 0.92, k / (n - 1)), d.lanes[k % d.lanes.length]), s = k % 2 ? 1 : -1, p = this.near(q.x + q.nx * s * q.w * 0.5, q.z, 1.2, 0.5); if (!p) continue; const o = { group: k, trigger: 'sight', weak: !v.chance(0.2 + step * 0.06) }; if (v.chance(0.5)) this.villager(p.x, p.z, v.range(0, TAU), o); else this.add(v.chance(0.5) ? 'frais' : 'frais_f', p.x, p.z, v.range(0, TAU), o); }
  }
  // Those who fell there (game/heap.js). One of them on top of the others, his sword up; four at his feet; the others lie all over the place, and most of them between him and the way out. more: those one only comes across later.
  heap() {
    const { d, v } = this, { x, z } = d.marks.heap, step = hard(d.node), strong = 0.12 + step * 0.05, dead = () => { const q = v.next(); return q < 0.4 ? 'frais' : q < 0.62 ? 'frais_f' : 'gueux'; }, o = (group) => ({ pose: 'lie', trigger: 'heap', group, weak: !v.chance(strong) });
    const h = this.add('garde', x, z, -0.35 * d.marks.heap.side, { pose: 'raised', trigger: 'heap', group: 'heap', weapon: 'levee' }); h.holds = true;
    const lies = (q, group) => { const t = dead(), yaw = v.range(0, TAU); return t === 'gueux' ? this.villager(q.x, q.z, yaw, o(group)) : this.add(t, q.x, q.z, yaw, o(group)); };
    for (const a of [0.9, -0.9, 2.3, -2.2]) { const p = this.near(x + Math.sin(a) * 1.9, z + Math.cos(a) * 1.7, 0.7, 0.4); if (p) lies(p, 'heap'); }
    const u0 = d.uAt(z), spots = [], n = step < 5 ? 5 : 7; for (const [k, u] of [-0.16, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.22, 0.32].entries()) { const w = u0 + u; if (w < 0.12 || w > 0.93) continue; const q = d.at(w, d.lanes[k % d.lanes.length]), s = k % 2 ? 1 : -1, p = this.near(q.x + q.nx * s * q.w * 0.7, q.z, 1.7, 0.5); if (p && !spots.some((m) => Math.hypot(m.x - p.x, m.z - p.z) < 1)) { spots.push(p); if (spots.length <= n) lies(p, 'field'); } }
    const far = [...d.spawns].filter((s) => s.group === 'field').sort((a, b) => Math.hypot(b.x - x, b.z - z) - Math.hypot(a.x - x, a.z - z)).slice(0, 4), all = d.marks.heap.more = []; for (let k = 0; k < (step < 5 ? 4 : 6); k++) { const f = far[k % far.length]; if (f) all.push({ type: v.chance(0.6) ? 'frais' : 'frais_f', x: f.x, z: f.z, yaw: r2(v.range(0, TAU)), weak: !v.chance(strong), weapon: null }); }
  }
  // The dead knight, on his knees in the middle of the nave, turned towards whoever comes in. Two of them have stopped beside him: he lets them go past, and he will not let him.
  // All round the breach, at the same distance from one another, and all of them look at it. Half of them do not have much strength left, and there are fewer of them for whoever has only just begun.
  circle() {
    const { d, v } = this, { x, z, r } = d.marks.circle, n = (d.node.step ?? 5) < 4 ? 5 : 7, a0 = v.range(0, TAU);
    for (let k = 0; k < n; k++) {
      const b = a0 + (k / n) * TAU + v.range(-0.07, 0.07), q = r + v.range(-0.1, 0.12), a = [0, 0.2, -0.2, 0.4, -0.4].map((o) => b + o).find((o) => d.reached(x + Math.sin(o) * q, z + Math.cos(o) * q)); if (a === undefined) continue; const X = x + Math.sin(a) * q, Z = z + Math.cos(a) * q;      // a step aside, where a trunk stands
      const o = { pose: 'sways_out', group: 'circle', weak: k % 2 > 0, weapon: '' }, yaw = yawOf(x - X, z - Z), s = k % 3 === 2 ? this.villager(X, Z, yaw, o) : this.add(k % 3 ? 'frais_f' : 'frais', X, Z, yaw, o); if (s) s.trance = true;
    }
  }
  // Those of the court, on their feet in front of the throne, and all of them look at it. There is a way through them.
  crown() { const { d } = this, { x, z, spots } = d.marks.crown; for (const [X, Z] of spots) { if (this.n >= 8 || !this.free(X, Z, 0.5)) continue; const s = this.add('courtisan', X, Z, yawOf(x - X, z - Z), { group: 'court', weapon: 'doree', look: courtier(this.v) }); if (s) s.court = true; } delete d.marks.crown.spots; }
  // Three of those who stood guard, one behind the other round the cage. The key is at the belt of one of them.
  cage() { const { d, v } = this, { x, z } = d.marks.cage, n = 3, a0 = v.range(0, TAU), key = v.int?.(0, n - 1) ?? 0; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * TAU, s = this.add('garde', x + Math.sin(a) * 3, z + Math.cos(a) * 3, a + TAU / 4, { group: 'cage' }); if (!s) continue; s.rounds = true; if (k === key) s.keys = true; } }
  knight() {
    const { d } = this, k = d.marks.knight || d.at(0.5), yaw = yawOf(d.entry.x - k.x, d.entry.z - k.z); if (d.node.foe) d.marks.foe = true;
    this.add('chevalier', k.x, k.z, yaw, { weapon: 'bourreau', pose: 'kneel', trigger: 'near', group: 'nave', look: KNIGHT });
    for (const [a, l] of [[-1.7, -1.5], [1.9, 1.1]]) { const p = this.near(k.x + a, k.z + l, 0.5, 0.6); if (p) this.add(a < 0 ? 'frais' : 'frais_f', p.x, p.z, this.gaze(), { group: 0, weak: true }); }
  }
  // The former body, sitting on what it had: where he fell if this is the place and one does not walk straight into him, else in the middle of the way, where the light will find him.
  precedent(p) {
    const { d } = this, here = d.node.same && p.at, near = here && Math.hypot(here.x - d.entry.x, here.z - d.entry.z) > 6.5; let s = near ? this.spot(here.x, here.z, 0.35, 0.6) : null;
    if (!s) { const c = d.clearings[0], q = d.at(clamp(d.uAt(c.z) - 0.1)); s = this.spot(q.x, q.z, 1.2, 0.8); } if (!s) return;
    const yaw = yawOf(d.entry.x - s.x, d.entry.z - s.z), e = this.add('precedent', s.x, s.z, yaw, { weapon: p.weapon, look: former(p.look, p.void), group: 'former', pose: 'seat' }); e.manner = p.manner || null; if (p.void) e.void = true; const other = (p.on || []).find((id) => WEAPONS[id] && id !== p.weapon); if (other) e.second = other;
    d.marks.grave = { x: e.x, z: e.z, yaw: e.yaw }; d.decal('stain', s.x, s.z + 0.1, 2.2, { alpha: 0.9 }); d.bleed({ x: s.x + 0.25, z: s.z + 0.2, r: 0.62 });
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
    const house = s.type === 'seg' && s.prop !== undefined && d.props[s.prop].id === 'cottage';
    if (s.type === 'circle') {
      const p = s.prop !== undefined ? d.props[s.prop] : null; if (p && !/^(tree_(oak|yew|dead)|stele|column$|statue|cage)/.test(p.id)) continue;
      for (const a of [0, 0.5, -0.5, 1, -1, 1.5, -1.5]) { const nx = Math.sin(a), nz = Math.cos(a), x = s.x + nx * (s.r + ARM), z = s.z + nz * (s.r + ARM); out.push({ x, z, ax: s.x + nx * s.r, az: s.z + nz * s.r, yaw: yawOf(-nx, -nz), facing: -nz, off: Math.max(0, d.toLane(x, z)), tree: !!p?.id.startsWith('tree'), first: !!p && p === d.scratch }); }
    } else if (house || d.walls[s.wall]?.h > 1.9) {
      const l = Math.hypot(s.x2 - s.x1, s.z2 - s.z1); if (l < 0.8) continue;
      const tx = (s.x2 - s.x1) / l, tz = (s.z2 - s.z1) / l;
      for (const k of [-1, 1]) for (const u of house ? [0.3, 0.7] : [0.5]) { const nx = -tz * k, nz = tx * k, x = s.x1 + (s.x2 - s.x1) * u + nx * (s.r + ARM), z = s.z1 + (s.z2 - s.z1) * u + nz * (s.r + ARM); if (house && nz < 0.2) continue; out.push({ x, z, ax: x - nx * ARM, az: z - nz * ARM, yaw: yawOf(-nx, -nz), facing: -nz, off: d.toLane(x, z), tree: false }); }
    }
  }
  return out;
}
