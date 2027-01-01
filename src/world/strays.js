import { exact as Math } from '../core/exact.js';
import { yawOf } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { WAITS } from '../anim/beside.js';
import { RISE } from '../data/climb.js';
import { ENEMIES } from '../data/enemies.js';
import { highborn, picker, taken, villager } from '../data/wear.js';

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
  const calm = node.precedent || kind === 'silence', more = 1 + RISE.odd * (node.climb || 0), one = (list, dice) => (calm ? null : list.find((o) => (node.place ?? step) >= o.from && o.where.test(node.biome) && o.kind.test(kind) && dice.chance(o.sure && o.sure === d.scene ? 1 : list === BEASTS ? o.often : o.often * more)));
  const last = one(RARE, w), t = makeRng(hash(node.seed, 953)), held = last ? null : one(TAKEN, t), rest = held ? held.make(G, t, budget) : null; if (rest !== null) return rest;
  const a = makeRng(hash(node.seed, 967)), beast = last || held || node.meet || node.trader ? null : one(BEASTS, a), kept = beast ? beast.make(G, a, budget) : null; if (kept !== null) return kept;
  const b = makeRng(hash(node.seed, 983)), bent = last || held || beast || node.meet || node.trader ? null : one(BENT, b), bore = bent ? bent.make(G, b, budget) : null; if (bore !== null) return bore;
  const left = last ? last.make(G, w, budget) : null;
  return left == null ? waits(G, w, kind, step, budget) : left;
}
// from: the first place where one can meet them; often: how many times out of one, where they live. sure: the scene in which he always is.
// The one who digs is at home under the ground: about one place in three, and always where there is an open grave.
const RARE = [
  { make: digs, from: 2, often: 0.32, sure: 'pelle', where: /crypte/, kind: /solitude|meute|embuscade/ },
  { make: picks, from: 1, often: 0.42, where: /greve/, kind: /solitude|meute|embuscade/ },
  { make: bearer, from: 3, often: 0.22, where: /village|falaises|crypte|cavernes|camp|ville|ruines|cour/, kind: /solitude|meute/ },
  { make: stumped, from: 2, often: 0.18, where: /./, kind: /solitude|meute|embuscade/ },
  { make: lord, from: 5, often: 0.09, where: /ruines|cour|falaises/, kind: /solitude/ },
  { make: lord, from: 3, often: 0.16, where: /domaine/, kind: /solitude/ },
  { make: chained, from: 3, often: 0.22, where: /crypte|cavernes|forges|ruines|cour/, kind: /solitude|embuscade/ },
  { make: planked, from: 2, often: 0.34, where: /village|forges|ruines/, kind: /solitude|meute|embuscade/ },
];
// Those the Void has taken hold of, further on. Their dice are their own: what the others do does not depend on them.
const TAKEN = [
  { make: cursed, from: 6, often: 0.16, where: /ruines|cour|domaine/, kind: /solitude|embuscade/ },
  { make: fingers, from: 4, often: 0.12, where: /./, kind: /solitude|embuscade/ },
  { make: mouth, from: 4, often: 0.12, where: /./, kind: /solitude|meute|embuscade/ },
];
// Those it has gone furthest with (data/twisted.js for all the others). Their dice come last: they take the place of nobody who was already there.
const BENT = [
  { make: (G, t, budget) => burdened(G, t, budget), from: 4, often: 0.16, where: /./, kind: /solitude|meute|embuscade/ },
  { make: (G, t, budget) => burdened(G, t, budget, 'jumeaux'), from: 6, often: 0.14, where: /./, kind: /solitude|embuscade/ },
  { make: (G, t, budget) => burdened(G, t, budget, 'multiple'), from: 7, often: 0.14, where: /./, kind: /solitude|meute|embuscade/ },
];
// Animals: where they live. They were there before anybody, and they are not on the path. Their dice are their own too.
const BEASTS = [
  { make: wolf, from: 3, often: 0.24, where: /foret/, kind: /solitude|meute/ },
  { make: boar, from: 3, often: 0.24, where: /foret/, kind: /solitude|meute|embuscade/ },
  { make: dogs, from: 2, often: 0.3, where: /vill(ag)?e|domaine/, kind: /solitude|embuscade/ },
];
// On the ground, where it is dark, and whoever else is there: he holds, they strike. He takes nobody's place.
const LOW = [{ make: crawls, from: 2, often: 0.42, where: /crypte|cavernes|abbaye/, kind: /solitude|meute|embuscade/ }];
const ONE = {
  loup: (G, w, budget) => (wolf(G, w, 9) == null ? null : G.d.node.kind === 'meute' ? budget : 0),                  // among a pack, to see what he does with them
  sanglier: (G, w, budget) => (boar(G, w, 9) == null ? null : G.d.node.kind === 'meute' ? budget : 0),
  chien: (G, w, budget) => (dogs(G, w, 9) == null ? null : Math.min(budget, 1.6)),                              // and somebody who may make him bleed
  moignon: (G, w) => (stumped(G, w, 9) == null ? null : 0),
  creuseur: (G, w) => (digs(G, w, 9) == null ? null : 0),
  ramasseuse: (G, w) => (picks(G, w, 9) == null ? null : 0),
  rampant: (G, w, budget) => (crawls(G, w, 9) == null ? null : Math.min(budget, 1.8)),                          // and somebody he holds one for
  garde: (G) => (G.ancien(G.d.at(0.5).x, G.d.at(0.5).z, 2, null, { as: 'garde', group: 'post' }) ? 0 : null),
  courtisan: (G) => { const q = G.d.at(0.5), p = G.spot(q.x, q.z, 1.8); return p && G.courtier(p.x, p.z, Math.PI + 0.4, { group: 'court' }) ? 0 : null; },
  geant: (G) => { const c = G.d.clearings[0], p = G.near(c.x, c.z, 3, 1.6) || G.spot(c.x, c.z, 2, 1); return p && G.giant(p.x, p.z, Math.PI + 0.5) ? 0 : null; },
  longues: (G, w) => (fingers(G, w, 9) == null ? null : 0),
  gueule: (G, w) => (mouth(G, w, 9) == null ? null : 0),
  masse: (G, w) => (burdened(G, w, 9) == null ? null : 0), jumeaux: (G, w) => (burdened(G, w, 9, 'jumeaux') == null ? null : 0), multiple: (G, w) => (burdened(G, w, 9, 'multiple') == null ? null : 0),
  maudit: (G, w) => (cursed(G, w, 9) == null ? null : 0),
  enchaine: (G, w) => (chained(G, w, 9) == null ? null : 0),
  seigneur: (G, w) => (lord(G, w, 9) == null ? null : 0),
  planche: (G, w) => (planked(G, w, 9) == null ? null : 0),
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
// ---- somebody who is still somebody --------------------------------------------------------------------------------------
// In the middle of the way, and he has seen him come. There is nobody else: nobody else would have dared.
const SWORDS = ['longue', 'longue', 'longue', 'estoc', 'estoc', 'estoc', 'flamberge', 'flamberge', 'espadon', 'espadon', 'or'];
function lord(G, w, budget) {
  const { d } = G; if (budget < 2.5) return null; const q = d.at(w.range(0.44, 0.62)), p = G.near(q.x, q.z, 1.2, 1.1) || G.near(q.x, q.z, 2.4, 0.8); if (!p || Math.hypot(d.entry.x - p.x, d.entry.z - p.z) < FACING) return null; const { look, metal, her } = highborn(w);
  const s = G.add('seigneur', p.x, p.z, yawOf(d.entry.x - p.x, d.entry.z - p.z), { trigger: 'sight', pose: 'stand', group: 'lord', weapon: w.pick(SWORDS), look }); if (!s) return null; G.shown(p, true); if (metal) s.metal = metal; if (her) s.her = true; d.marks.foe = true; return 0;
}
// ---- two, and one chain --------------------------------------------------------------------------------------------------
// They had been taken together, by the same people, for the same thing. Nobody has come to let them go.
function chained(G, w, budget) {
  const COST = 3, { d } = G; if (budget < COST * 0.9 || G.n > 10) return null;
  for (let k = 0; k < 50; k++) {
    const q = d.at(w.range(0.38, 0.72)), x = q.x + q.nx * w.range(-0.8, 0.8), z = q.z + q.nz * w.range(-0.8, 0.8), a = w.range(0, 6.283), s = Math.sin(a) * 0.75, c = Math.cos(a) * 0.75; if (Math.hypot(d.entry.x - x, d.entry.z - z) < FACING || !G.free(x + s, z + c, 0.55) || !G.free(x - s, z - c, 0.55) || d.bumps(x, z, 0.4, 0.8)) continue;
    const name = 'irons' + d.spawns.length, one = G.add('enchaine', x + s, z + c, w.range(-3.1, 3.1), { trigger: 'sight', pose: 'tugs', group: name, look: villager(G.v, 'plain') }), two = one && G.add('enchaine', x - s, z - c, w.range(-3.1, 3.1), { trigger: 'sight', pose: 'tugs', group: name, look: villager(G.v, 'worker') }); if (!two) continue;
    one.irons = two.irons = name; one.wrist = 'R'; two.wrist = 'L'; return Math.max(0, budget - COST);
  }
  return null;
}
// ---- a door is wood too --------------------------------------------------------------------------------------------------
// He stands on the way with it, as if somebody had asked him to bring it.
function planked(G, w, budget) {
  const COST = 1.8, { d } = G, q = d.at(w.range(0.36, 0.74)), p = budget >= COST && G.spot(q.x, q.z, 1.8); if (!p || Math.hypot(d.entry.x - p.x, d.entry.z - p.z) < ENTRY) return null;
  return G.add('planche', p.x, p.z, yawOf(d.entry.x - p.x, d.entry.z - p.z) + w.sign() * w.range(0.5, 2.4), { pose: 'stand', trigger: 'sight', group: 'plank' + d.spawns.length, weapon: w.pick(ENEMIES.planche.weapons), look: villager(G.v) }) ? budget - COST : null;
}
// ---- he buries the others ------------------------------------------------------------------------------------------------
function digs(G, w, budget) { const COST = 2.6; return budget >= COST && G.spades({ group: 'digs' + G.d.spawns.length }) ? budget - COST : null; }
// ---- they pick up what the sea has left ----------------------------------------------------------------------------------
// In a row from one side of the way to the other, along one of the lines where the water has stopped (`lines`, src/world/greve.js), and all of them go the same way: towards him, or the way he goes. After a while they turn round and they come back. Three of them, and more the further on one is.
const ABREAST = 1.5, STOP = 1.25, EACH = 0.55, AWAY = 7.4;                                    // metres between two of them, and from one place where they bend down to the next; seconds by which each of them is later than the one beside her; metres from where he comes in
function picks(G, w, budget) {
  const { d } = G, { node, entry: e } = d, crowd = node.kind === 'meute', all = Math.min(6, 11 - G.n, 3 + (crowd ? 1 : 0) + Math.floor((node.climb || 0) * 2 + w.next() * 0.9)); if (budget < 2.4 || all < 3) return null;
  const free = (x, z) => Math.hypot(e.x - x, e.z - z) > AWAY && G.free(x, z, 0.5), r3 = (v) => Math.round(v * 1000) / 1000; let best = null, top = 0;
  for (const l of w.shuffle(d.lines || [])) for (const n of all > 3 ? [all, all - 1, 3] : [3]) for (let k = 0; k < 5; k++) {
    const mid = d.at(d.uAt(l.z)).x + w.range(-0.8, 0.8), rows = []; for (let a = -4; a <= 4; a++) rows.push(Array.from({ length: n }, (_, i) => { const x = mid + (i - (n - 1) / 2) * ABREAST; return [r3(x), r3(l.at(x) + a * STOP)]; }));
    const good = rows.map((r) => r.every(([x, z]) => free(x, z))); for (let a = 0; a < good.length; a++) { let b = a; while (b < good.length && good[b] && b - a < 6) b++; const v = b - a + n * 1.2 + w.next(); if (b - a > 2 && v > top) { top = v; best = { run: rows.slice(a, b), n }; } }
  }
  if (!best) return null; const { run, n } = best, line = {}, group = 'picks' + d.spawns.length, stops = w.chance(0.5) ? run.reverse() : run, from = w.int(0, stops.length - 1), first = w.sign();
  for (let i = 0; i < n; i++) { const own = stops.map((r) => r[i]), [x, z] = own[from], [a, c] = from ? own[from - 1] : own[1], s = G.add('ramasseuse', x, z, yawOf(x - a, z - c), { trigger: 'sight', group, weapon: 'pince', look: picker(w) }); if (s) s.gleans = { line, stops: own, from, lag: r3((first > 0 ? i : n - 1 - i) * EACH), rank: r3((i / (n - 1)) * 2 - 1) }; }
  if (node.kind === 'solitude') { d.marks.foe = true; return 0; } return Math.max(0, budget - n * 0.95);
}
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
// Three or four of them, lying or sitting where people used to go by. Two at least have a collar. heeds: somebody still whistles for them.
function dogs(G, w, budget) {
  const COST = 2, { d } = G; if (budget < COST) return null; const n = w.chance(0.5) ? 3 : 4, heeds = w.chance(0.3), group = 'dogs' + d.spawns.length, holds = ['lie', 'sniff', 'sit', 'rest']; let at = null;
  for (let k = 0; k < 60 && !at; k++) { const q = d.at(w.range(0.36, 0.74)), s = w.sign() * w.range(0.8, 3.4), x = q.x + q.nx * s, z = q.z + q.nz * s; if (Math.hypot(d.entry.x - x, d.entry.z - z) > FACING && G.free(x, z, 0.8) && !d.spawns.some((p) => Math.hypot(p.x - x, p.z - z) < OTHERS)) at = { x, z }; }
  if (!at) return null; let put = 0;
  for (let k = 0; k < 40 && put < n; k++) { const a = w.range(0, 6.283), l = w.range(put ? 0.9 : 0, put ? 2.1 : 0.3), x = at.x + Math.sin(a) * l, z = at.z + Math.cos(a) * l; if (!G.free(x, z, 0.4) || Math.hypot(d.entry.x - x, d.entry.z - z) < FACING - 1) continue; const s = G.add('chien', x, z, w.range(-3.1, 3.1), { trigger: 'wild', group }); if (!s) break; s.rests = holds[put]; s.wears = put < 2 || w.chance(0.5) ? ['collar'] : []; if (heeds) s.heeds = true; put++; }
  return put ? budget - COST : null;
}
// ---- those who had touched something --------------------------------------------------------------------------------------
// They take nearly all of what the place could hold. Each of them is alone, or nearly. Close enough to see him come in, they are looking somewhere else.
const ENOUGH = 0.62;                                                          // of what he costs: with less than that he does not come
function alone(G, w, budget, type, [a, b], r, o) {
  const cost = { longues: 4.5, gueule: 4, masse: 3.6, jumeaux: 4, multiple: 4.2, maudit: 8 }[type], { sight, fov } = ENEMIES[type], { d } = G; if (budget < cost * ENOUGH) return null;
  const q = d.at(w.range(a, b)), p = G.near(q.x, q.z, 2.6, r) || G.near(q.x, q.z, 3.6, r * 0.8); if (!p || Math.hypot(d.entry.x - p.x, d.entry.z - p.z) < FACING) return null;
  return G.add(type, p.x, p.z, yawOf(d.entry.x - p.x, d.entry.z - p.z) + (Math.hypot(d.entry.x - p.x, d.entry.z - p.z) > sight + 0.2 ? w.range(-0.7, 0.7) : w.sign() * w.range(fov + 0.25, 2.6)), { pose: 'stand', trigger: 'sight', group: 'void' + d.spawns.length, ...o }) ? Math.max(0, budget - cost) : null;
}
function fingers(G, w, budget) { return alone(G, w, budget, 'longues', [0.45, 0.75], 0.7, { look: taken(G.v, 'longues') }); }
function mouth(G, w, budget) { return alone(G, w, budget, 'gueule', [0.4, 0.72], 0.8, { look: taken(G.v, 'gueule') }); }
function cursed(G, w, budget) { return alone(G, w, budget, 'maudit', [0.45, 0.7], 1.2, { weapon: 'or' }); }
function burdened(G, w, budget, type = 'masse') { return alone(G, w, budget, type, [0.4, 0.72], 0.8); }
