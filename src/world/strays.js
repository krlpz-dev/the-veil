import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { WAITS } from '../anim/beside.js';
import { ENEMIES } from '../data/enemies.js';
import { taken, villager } from '../data/wear.js';

// Those who are not like the others. One of them at a time, not in every place, and never in the first one: what there is of them is taken from what the place could hold.
// G: the garrison of the place (garrison.js). Each of these returns what is left of the budget, or null when there was no room for it.
const STEPS = (d) => d.node.step ?? 1;
const ENTRY = 6.2, FACING = 8.4, OTHERS = 2.2, THINGS = 1.7, SEAT = 0.3, ROOM = 1.25;                // metres: from where he comes in, the same for somebody who looks that way, from somebody else, from what he could want to look at; how thick somebody is who sits on her heels; what the way keeps for itself

export function strays(G, kind, budget) {
  const { node } = G.d, left = apart(G, kind, budget), c = makeRng(hash(node.seed, 971)); if (node.foe || node.first || node.precedent) return left;
  const low = LOW.find((o) => (node.place ?? STEPS(G.d)) >= o.from && o.where.test(node.biome) && o.kind.test(kind) && c.chance(o.often)); return low && left > 0.3 ? low.make(G, c, left) ?? left : left;
}
function apart(G, kind, budget) {
  const { d } = G, { node } = d, w = (G.w = makeRng(hash(node.seed, 947))), step = STEPS(d);
  if (node.foe) { const left = ONE[node.foe]?.(G, w, budget); if (left !== undefined && left !== null) d.marks.foe = true; return left ?? budget; }          // somebody wants to see this one, and nobody else (testers)
  if (node.first) return budget;
  const calm = node.precedent || kind === 'silence', one = (list, dice) => (calm ? null : list.find((o) => (node.place ?? step) >= o.from && o.where.test(node.biome) && o.kind.test(kind) && dice.chance(o.sure && o.sure === d.scene ? 1 : o.often)));
  const last = one(RARE, w), t = makeRng(hash(node.seed, 953)), held = last ? null : one(TAKEN, t), rest = held ? held.make(G, t, budget) : null; if (rest !== null) return rest;
  const a = makeRng(hash(node.seed, 967)), beast = last || held || node.meet || node.trader ? null : one(BEASTS, a), kept = beast ? beast.make(G, a, budget) : null; if (kept !== null) return kept;
  const left = last ? last.make(G, w, budget) : null;
  return left == null ? waits(G, w, kind, step, budget) : left;
}
// from: the first place where one can meet them; often: how many times out of one, where they live. sure: the scene in which he always is.
// The one who digs is at home under the ground: about one place in three, and always where there is an open grave.
const RARE = [
  { make: digs, from: 2, often: 0.32, sure: 'pelle', where: /crypte/, kind: /solitude|meute|embuscade/ },
  { make: bearer, from: 3, often: 0.22, where: /village|falaises|crypte|ruines|cour/, kind: /solitude|meute/ },
  { make: stumped, from: 2, often: 0.18, where: /./, kind: /solitude|meute|embuscade/ },
];
// Those the Void has taken hold of, further on. Their dice are their own: what the others do does not depend on them.
const TAKEN = [
  { make: cursed, from: 6, often: 0.16, where: /ruines|cour/, kind: /solitude|embuscade/ },
  { make: fingers, from: 4, often: 0.12, where: /./, kind: /solitude|embuscade/ },
  { make: mouth, from: 4, often: 0.12, where: /./, kind: /solitude|meute|embuscade/ },
];
// Animals: where they live. They were there before anybody, and they are not on the path. Their dice are their own too.
const BEASTS = [
  { make: wolf, from: 3, often: 0.24, where: /foret/, kind: /solitude|meute/ },
  { make: boar, from: 3, often: 0.24, where: /foret/, kind: /solitude|meute|embuscade/ },
];
// On the ground, where it is dark, and whoever else is there: he holds, they strike. He takes nobody's place.
const LOW = [{ make: crawls, from: 2, often: 0.42, where: /crypte/, kind: /solitude|meute|embuscade/ }];
const ONE = {
  loup: (G, w, budget) => (wolf(G, w, 9) == null ? null : G.d.node.kind === 'meute' ? budget : 0),                  // among a pack, to see what he does with them
  sanglier: (G, w, budget) => (boar(G, w, 9) == null ? null : G.d.node.kind === 'meute' ? budget : 0),
  moignon: (G, w) => (stumped(G, w, 9) == null ? null : 0),
  creuseur: (G, w) => (digs(G, w, 9) == null ? null : 0),
  rampant: (G, w, budget) => (crawls(G, w, 9) == null ? null : Math.min(budget, 1.8)),                          // and somebody he holds one for
  garde: (G) => (G.ancien(G.d.at(0.5).x, G.d.at(0.5).z, 2, null, { as: 'garde', group: 'post' }) ? 0 : null),
  courtisan: (G) => { const q = G.d.at(0.5), p = G.spot(q.x, q.z, 1.8); return p && G.courtier(p.x, p.z, Math.PI + 0.4, { group: 'court' }) ? 0 : null; },
  geant: (G) => { const c = G.d.clearings[0], p = G.near(c.x, c.z, 3, 1.6) || G.spot(c.x, c.z, 2, 1); return p && G.giant(p.x, p.z, Math.PI + 0.5) ? 0 : null; },
  longues: (G, w) => (fingers(G, w, 9) == null ? null : 0),
  gueule: (G, w) => (mouth(G, w, 9) == null ? null : 0),
  maudit: (G, w) => (cursed(G, w, 9) == null ? null : 0),
  bouclier: (G, w) => (bearer(G, w, 9) == null ? null : 0),
  assise: (G, w) => { const a = seated(G, w, [0.42, 0.62], false); return a && (seated(G, w, [0.25, 0.8], true), 0); },
};

// ---- she waits ------------------------------------------------------------------------------------------------------------
// A woman on her heels, her back to whoever comes, her work on her knees. Most of them have been dead for a long time, and one learns that first. The one who is not lets him go past.
function waits(G, w, kind, step, budget) {
  const dead = (p) => w.chance(p) && seated(G, w, [0.22, 0.85], true);
  if (kind === 'meute') return budget;                                                  // nobody sits still in there
  if (step <= 2 || kind === 'silence') { if (kind !== 'embuscade') dead(0.3); return budget; }
  if (!w.chance(kind === 'solitude' ? 0.36 : 0.45)) return budget;
  const COST = 1.2, lives = budget >= COST && w.chance(kind === 'solitude' ? 0.5 : 0.7) && seated(G, w, [0.34, 0.74], false); if (lives) budget -= COST; dead(lives ? 0.45 : 1); return budget;
}
// Beside the way, where there is something to lean one's eyes on: she could have been there before the path.
function seated(G, w, [a, b], dead) {
  const { d } = G, { marks: m } = d, things = [m.loot, m.page, m.fire, m.chest, m.meet, m.trader, m.lock, ...(m.stash || [])].filter(Boolean); let best = null, top = -1e9;
  for (let k = 0; k < 60; k++) {
    const q = d.at(w.range(a, b)), s = w.sign(), u = w.range(0.4, 0.95), x = q.x + q.nx * s * q.w * u + w.range(-0.3, 0.3), z = q.z + q.nz * s * q.w * u + w.range(-0.3, 0.3), far = (p) => Math.hypot(p.x - x, p.z - z);
    if (far(d.entry) < ENTRY || !G.free(x, z, 0.55) || d.toLane(x, z) < (dead ? ROOM + SEAT : 0.9) || d.bumps(x, z, 0.4, 0.8) || d.spawns.some((p) => far(p) < OTHERS) || things.some((p) => far(p) < THINGS) || d.exits.some((p) => far(p) < 2)) continue;
    const lit = Math.min(6, ...d.lights.filter((l) => !l.far).map((l) => far(l) / (l.radius / 5))), v = -Math.abs(d.gap(x, z) - 1) * 0.8 - Math.max(0, Math.abs(x) - 3.2) * 0.5 - d.veiled(x, z, 0.7) * 5 - Math.max(0, lit - 2.6) * 0.5 - (lit < 1.3 ? 2 : 0) + w.next(); if (v > top) { top = v; best = { x, z }; }          // where some light falls on her back
  }
  if (!best) return null; const s = G.add('frais_f', best.x, best.z, Math.PI + w.range(-0.42, 0.42), { trigger: 'wake', pose: dead ? 'waits_kept' : 'waits_out', group: 'seated' + d.spawns.length }); if (!s) return null;
  if (dead) { Object.assign(s, { dead: true, still: true, has: 'laid', solid: d.solids.push({ type: 'circle', x: s.x, z: s.z, r: SEAT, h: 0.8, cast: 0 }) - 1 }); d.decal('stain', s.x, s.z + 0.05, 1.5, { alpha: 0.55 }); }
  else Object.assign(s, { up: ['waits_up', WAITS.up], feigns: true });
  return s;
}
// ---- a blade for a forearm -----------------------------------------------------------------------------------------------
// He does to the bark what the others do to it with their nails, and it can be heard from further away.
function stumped(G, w, budget) { const COST = 1.4; return budget >= COST && G.scratcher('moignon', w.range(0.36, 0.74), { weapon: 'troncon', group: 'cut' + G.d.spawns.length, trigger: 'sight' }) ? budget - COST : null; }
// ---- he buries the others ------------------------------------------------------------------------------------------------
function digs(G, w, budget) { const COST = 2.6; return budget >= COST && G.spades({ group: 'digs' + G.d.spawns.length }) ? budget - COST : null; }
// ---- he has no legs left -------------------------------------------------------------------------------------------------
function crawls(G, w, budget) { return G.crawler({ group: 'low' + G.d.spawns.length }) ? Math.max(0, budget - 0.9) : null; }
// ---- he was told to stand there --------------------------------------------------------------------------------------------
// Half a shield across the way, and somebody behind it when there is enough left for him.
function bearer(G, w, budget) {
  const COST = 2, { d } = G; if (budget < COST) return null; let at = null;
  for (let k = 0; k < 40 && !at; k++) { const q = d.at(w.range(0.36, 0.72)), x = q.x + q.nx * w.range(-0.6, 0.6), z = q.z + q.nz * w.range(-0.6, 0.6); if (Math.hypot(d.entry.x - x, d.entry.z - z) > FACING && G.free(x, z, 0.6) && !d.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < OTHERS)) at = { x, z }; }
  if (!at) return null; const n = 'iron' + d.spawns.length, look = villager(G.v, 'booted'); if (!G.add('bouclier', at.x, at.z, yawOf(d.entry.x - at.x, d.entry.z - at.z), { group: n, trigger: 'sight', pose: 'guards', look })) return null;
  budget -= COST; if (budget < 1 || !w.chance(0.75)) return budget; const s = w.sign(), b = { x: at.x + s * w.range(0.9, 1.5), z: at.z - w.range(1.6, 2.4) }; if (G.free(b.x, b.z, 0.5) && G.add('frais', b.x, b.z, w.range(-3, 3), { group: n, trigger: 'sight' })) budget -= 1; return budget;
}
// ---- animals -------------------------------------------------------------------------------------------------------------
// off: metres from the middle of the way. Neither of them looks towards the entry.
function beast(G, w, type, [a, b], [near, far], r) {
  const { d } = G; for (let k = 0; k < 60; k++) {
    const q = d.at(w.range(a, b)), s = w.sign() * w.range(near, far), x = q.x + q.nx * s, z = q.z + q.nz * s, l = Math.hypot(d.entry.x - x, d.entry.z - z); if (l < FACING || !G.free(x, z, r) || d.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < OTHERS)) continue;
    return G.add(type, x, z, yawOf(d.entry.x - x, d.entry.z - z) + w.sign() * w.range(ENEMIES[type].fov + 0.25, 2.8), { trigger: 'wild', group: 'wild' + d.spawns.length });
  }
  return null;
}
function wolf(G, w, budget) { const COST = 1.5; return budget >= COST && beast(G, w, 'loup', [0.4, 0.8], [1.6, 4], 0.6) ? budget - COST : null; }
function boar(G, w, budget) { const COST = 2.4; return budget >= COST && beast(G, w, 'sanglier', [0.38, 0.78], [0.3, 2.6], 0.8) ? budget - COST : null; }
// ---- those who had touched something --------------------------------------------------------------------------------------
// They take nearly all of what the place could hold. Each of them is alone, or nearly. Close enough to see him come in, they are looking somewhere else.
const ENOUGH = 0.62;                                                          // of what he costs: with less than that he does not come
function alone(G, w, budget, type, [a, b], r, o) {
  const cost = { longues: 4.5, gueule: 4, maudit: 8 }[type], { sight, fov } = ENEMIES[type], { d } = G; if (budget < cost * ENOUGH) return null;
  const q = d.at(w.range(a, b)), p = G.near(q.x, q.z, 2.6, r) || G.near(q.x, q.z, 3.6, r * 0.8); if (!p || Math.hypot(d.entry.x - p.x, d.entry.z - p.z) < FACING) return null;
  return G.add(type, p.x, p.z, yawOf(d.entry.x - p.x, d.entry.z - p.z) + (Math.hypot(d.entry.x - p.x, d.entry.z - p.z) > sight + 0.2 ? w.range(-0.7, 0.7) : w.sign() * w.range(fov + 0.25, 2.6)), { pose: 'stand', trigger: 'sight', group: 'void' + d.spawns.length, ...o }) ? Math.max(0, budget - cost) : null;
}
function fingers(G, w, budget) { return alone(G, w, budget, 'longues', [0.45, 0.75], 0.7, { look: taken(G.v, 'longues') }); }
function mouth(G, w, budget) { return alone(G, w, budget, 'gueule', [0.4, 0.72], 0.8, { look: taken(G.v, 'gueule') }); }
function cursed(G, w, budget) { return alone(G, w, budget, 'maudit', [0.45, 0.7], 1.2, { weapon: 'or' }); }
