// Those who are not like the others: where they are, and what they do that nobody else does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { ENEMIES } from '../src/data/enemies.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { pocket } from '../src/game/pockets.js';
import { generateZone } from '../src/world/generate.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; }, settle = async (g, s = 2, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; }, far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
// A bare field, him in the middle of it looking up the picture, and whoever `more` puts there.
function alone({ kind = 'solitude', step = 4, weapon = 'epee', more = null, z = 0, seed = 5 } = {}) {
  const zone = (node) => { const b = field(26)(node); more?.(b, node); b.spawns.forEach((s, i) => { s.nid ??= i + 1; s.group ??= 's' + i; }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed, step, kind, weapon }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, z, Math.PI); run(g, 0.3); return g;
}
const zoneOf = (biome, kind, step, seed, more) => { const node = { biome, kind, step, seed: (seed * 2654435761 + 17) >>> 0, exits: [{ side: 'only', next: 'meute', to: 'a' }], depth: 0, ...more }; return generateZone(node); };

// ---- she waits
const DEAD = (x, z, solid = 0) => ({ type: 'frais_f', x, z, yaw: Math.PI, trigger: 'wake', pose: 'waits_kept', dead: true, still: true, has: 'laid', solid }), ALIVE = (x, z) => ({ type: 'frais_f', x, z, yaw: Math.PI, trigger: 'wake', pose: 'waits_out', up: ['waits_up', 1.1], feigns: true });
const sits = (x, z, more) => (b) => { b.solids = [{ type: 'circle', x, z, r: 0.3, h: 0.8, cast: 0 }]; b.spawns.push(DEAD(x, z)); more?.(b); };

test('she sits beside the way, never in the first places alive, never among a pack, and one alive at most', () => {
  let dead = 0, alive = 0, n = 0; for (const biome of LANDS) for (const kind of ['solitude', 'embuscade', 'silence', 'meute']) for (const step of [1, 2, 3, 6]) for (let s = 1; s <= 12; s++) {
    const z = zoneOf(biome, kind, step, s * 31 + step), l = z.spawns.filter((e) => /^waits_/.test(e.pose || '')), w = l.length && makeWorld(z); n++; const up = l.filter((e) => e.feigns), down = l.filter((e) => e.dead); dead += down.length; alive += up.length; assert.equal(up.length + down.length, l.length); assert.ok(up.length <= 1 && down.length <= 1);
    if (kind === 'meute') assert.equal(l.length, 0); if (step < 3 || kind === 'silence') assert.equal(up.length, 0, `${kind} ${step}`);
    for (const e of l) { assert.ok(onFloor(e.x, e.z, w)); assert.ok(far(e, z.entry) > 6, 'not where he comes in'); assert.ok(Math.abs(Math.abs(e.yaw) - Math.PI) < 0.45, 'her back is what he sees'); for (const o of z.spawns) if (o !== e) assert.ok(far(o, e) > 1.4, 'somebody is on top of her'); if (e.dead) assert.ok(far(z.solids[e.solid], e) < 1e-6); }
  }
  assert.ok(dead > n * 0.08 && dead < n * 0.35, `${dead} dead in ${n} places`); assert.ok(alive > 6 && alive < dead, /* from the fourth place on, one of those the Void has taken is sometimes there instead of her */ `${alive} alive, ${dead} dead`);
  for (const biome of LANDS) { const z = zoneOf(biome, 'solitude', 4, 11, { foe: 'assise' }); if (z.marks.foe) assert.ok(z.spawns.some((e) => e.feigns)); }
});

test('the dead one is nobody: she is not counted, nobody hears of her, and she falls when she is struck', () => {
  const g = alone({ more: sits(0, -1.35) }), { hero, enemies, director, world } = g.ctx, e = enemies[0], kills = heard('kill'), hits = heard('hit'); assert.ok(e.husk > 0 && !e.alive); assert.equal(director.alive, 0); assert.ok(e.low, 'the blade goes down to her'); const was = e.body.group.position.y; run(g, 0.5); assert.equal(e.husk, 1, 'she costs nothing any more');
  hero.yaw = Math.PI; g.ctx.input.sim.line(-0.9, -0.25, 1, 150); run(g, 1.4); assert.ok(hits.l.length > 0, 'the blade has met her'); assert.equal(e.husk, 0); assert.equal(world.solids[0].off, true); assert.equal(kills.l.length, 0); assert.equal(g.run.kills || 0, 0); run(g, 1.5); assert.ok(e.body.y < 0.5 || e.body.dead, 'she lies there'); assert.ok(Number.isFinite(was)); kills.off(); hits.off(); g.dispose();
});

test('whoever looks into her pockets lets her fall first, and finds what the dead of the place have', async () => {
  const g = alone({ more: sits(0, -1.3) }), e = g.ctx.enemies[0], L = [...g.run.marks.dead()]; assert.deepEqual(L, [e]); const p = g.run.marks.touch; assert.equal(typeof p, 'function'); g.run.script(g.run.marks.search(e)); await settle(g, 3.2); assert.equal(e.husk, 0); assert.ok(g.run.marks.searched.has(e)); g.dispose();
});

test('the one who is not dead sews, and gets up when he has gone past, when he comes too close, or when he touches her', () => {
  const g = alone({ z: 4, more: (b) => b.spawns.push(ALIVE(1.6, 0)) }), { hero, enemies } = g.ctx, e = enemies[0], sews = heard('sews'); g.god = true; run(g, 7); assert.ok(e.asleep && e.alive && !e.aware, 'he is still before her'); assert.ok(sews.l.some((s) => s.what === 'pulls'), 'her hand comes and goes'); hero.place(-0.6, 0.4, Math.PI); run(g, 0.4); assert.ok(e.asleep, 'beside her'); hero.place(-0.6, -1.9, Math.PI); run(g, 0.2); assert.ok(!e.asleep, 'he does not see her any more'); run(g, 1.6); assert.ok(e.aware); sews.off(); g.dispose();
  const near = alone({ z: 1.0, more: (b) => b.spawns.push(ALIVE(0, 0)) }); near.god = true; run(near, 0.3); assert.ok(!near.ctx.enemies[0].asleep, 'he bends over her'); near.dispose();
  const hand = alone({ z: 1.5, more: (b) => b.spawns.push(ALIVE(0, 0)) }), h = hand.ctx.enemies[0]; hand.god = true; run(hand, 0.2); assert.ok(h.asleep); assert.ok([...hand.run.marks.quiet()].includes(h), 'she looks like the others'); assert.ok(![...hand.run.marks.dead()].includes(h)); h.getUp(); run(hand, 1.4); assert.ok(h.aware && !h.asleep); hand.dispose();
});

test('the ground that gives way takes the dead one like any other, and she comes back', () => {
  const g = alone({ z: 6, more: sits(0, -3) }), e = g.ctx.enemies[0], r = g.run.rift; g.god = true; g.run.regard.value = 1; r.sure = true; r.enter(g.ctx.build); r.begins(0, -3); run(g, 16); assert.ok(e.voided, 'she is under it'); assert.equal(e.husk, 0); assert.equal(g.ctx.world.solids[0].off, true); const back = g.ctx.enemies.find((o) => o.spawn.risen); assert.ok(back && back.type === 'frais_f'); g.dispose();
});

// ---- half a shield, a blade for a forearm, one of the guard, one of the court
const foe = (type, x, z, o = {}) => (b) => { b.spawns.push({ type, x, z, yaw: 0, trigger: 'sight', pose: 'stand', weapon: ENEMIES[type].weapons?.[0] ?? null, ...o }); };
// A blow made by hand, on this part of him: the same door as every other one.
const strike = (g, e, { seg = 1, board = null, move = {}, from = 'front', weapon = null } = {}) => {
  const { hero: h, kit } = g.ctx, a = e.yaw + (from === 'back' ? Math.PI : 0); h.x = e.x + Math.sin(a) * 1.4; h.z = e.z + Math.cos(a) * 1.4; h.yaw = Math.atan2(e.x - h.x, e.z - h.z); e.guard = false;
  const c = { target: e, seg, t: 0.3, along: 0.3, u: 0.5, speed: 16, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z }, vel: { x: Math.sin(h.yaw) * 16, y: 0, z: Math.cos(h.yaw) * 16 }, order: 0, weapon: false, ...(board && { board }) };
  return kit.applyHit(h, e, c, { name: 'light1', clip: 'light1', dmg: 1, sever: 1, stop: 0.055, ...move }, weapon || h.weaponDef, {});
}, HEAVY = { heavy: true, hold: true, sever: 2 };

test('half a shield where there is stone, an arm that ends in iron everywhere, and one of these at most in a place', () => {
  const n = {}, of = {}; for (const biome of LANDS) for (const kind of ['solitude', 'embuscade', 'silence', 'meute']) for (const step of [1, 2, 3, 5, 8]) for (let s = 1; s <= 14; s++) {
    const z = zoneOf(biome, kind, step, s * 53 + step), w = makeWorld(z), rare = z.spawns.filter((e) => /^(bouclier|moignon)$/.test(e.type)); assert.ok(rare.length <= 1); if (kind === 'silence') assert.equal(rare.length, 0);
    for (const e of z.spawns) { n[e.type] = (n[e.type] || 0) + 1; (of[e.type] ||= new Set()).add(biome); if (e.type === 'bouclier') assert.ok(step >= 3 && kind !== 'embuscade'); if (e.type === 'moignon') assert.ok(step >= 2); if (e.type === 'garde') { assert.ok(step >= 4); assert.equal(e.weapon, 'epee_rouillee'); } if (e.type === 'courtisan') { assert.equal(e.look.top, 'coat'); assert.equal(e.weapon, 'doree'); assert.ok(['stand', 'butcher', 'lie', 'scratch'].includes(e.pose), e.pose); } }
    for (const e of rare) { assert.ok(onFloor(e.x, e.z, w), `${e.type} ${biome}`); assert.ok(far(e, z.entry) > 4.9); for (const o of z.spawns) if (o !== e) assert.ok(far(o, e) > 0.9, `${e.type} and ${o.type} ${far(o, e).toFixed(2)}`); if (e.type === 'bouclier') assert.ok(Math.abs(Math.atan2(Math.sin(e.yaw - Math.atan2(z.entry.x - e.x, z.entry.z - e.z)), Math.cos(e.yaw - Math.atan2(z.entry.x - e.x, z.entry.z - e.z)))) < 0.01, 'he looks at who comes in'); }
  }
  assert.deepEqual([...of.bouclier].sort(), ['camp', 'cavernes', 'cour', 'crypte', 'falaises', 'ruines', 'village', 'ville']); assert.deepEqual([...of.garde].sort(), ['cavernes', 'cour', 'crypte', 'ruines']); assert.deepEqual([...of.courtisan].sort(), ['cour', 'domaine']); assert.equal(of.moignon.size, LANDS.length); for (const t of ['bouclier', 'moignon', 'garde', 'courtisan']) assert.ok(n[t] > 15, `${t} ${n[t]}`);
});

test('a blade stops on the shield, half of it goes, then the rest, and what falls with all its weight takes it at once', () => {
  const clash = heard('clash'), shed = heard('shed'); for (const side of [-1, 1]) {
    const g = alone({ more: foe('bouclier', 0, -1.7) }), { hero, enemies, input } = g.ctx, e = enemies[0]; g.god = true; run(g, 0.3); clash.l.length = 0; hero.place(e.x + Math.sin(e.yaw) * 1.5, e.z + Math.cos(e.yaw) * 1.5, e.yaw + Math.PI); input.sim.line(side * 0.9, 0.05, 1, 120); run(g, 1); assert.equal(clash.l.length, 1, `side ${side}`); assert.ok(clash.l[0].contact.board, 'the iron itself is met'); assert.equal(e.hp, e.maxHp); assert.equal(e.board, 1); assert.deepEqual(e.body.worn, ['shield']); g.dispose();
  }
  const f = alone({ more: foe('bouclier', 0, -4) }), b = f.ctx.enemies[0]; run(f, 0.3); shed.l.length = 0; assert.equal(b.board, 2); assert.equal(strike(f, b, { board: 'shield_half', seg: 3 }).kind, 'clash'); assert.deepEqual(b.body.worn, ['shield'], 'half of it'); assert.ok(!(b.opened > 0)); assert.equal(strike(f, b, { board: 'shield', seg: 3 }).kind, 'clash'); assert.equal(b.body.worn, null); assert.ok(b.opened > 0, 'the arm is thrown aside'); assert.equal(b.hp, b.maxHp); assert.deepEqual(shed.l.map((s) => s.name), ['shield_half', 'shield']); assert.ok(strike(f, b).dmg > 0); run(f, 2); assert.ok(b.brain.home === 'hunt' || !b.alive, 'he has his nails'); f.dispose();
  const one = (weapon, move) => { const g = alone({ weapon, more: foe('bouclier', 0, -4) }), e = g.ctx.enemies[0]; run(g, 0.3); strike(g, e, { board: 'shield', seg: 3, move }); assert.equal(e.body.worn, null, weapon); assert.equal(e.board, 0); g.dispose(); }; one('epee', HEAVY); one('hache', {});
  const a = alone({ more: foe('bouclier', 0, -4) }), x = a.ctx.enemies[0]; run(a, 0.3); assert.ok(strike(a, x, { from: 'back' }).dmg > 0, 'there is nothing behind'); assert.equal(x.board, 2); x.body.sever(8, { x: x.x, y: 0.4, z: x.z }, { x: 0, y: 0, z: -1 }, 1, { sever: 8 }); x.maim(8); run(a, 0.5); assert.equal(x.body.worn, null, 'nobody holds that up and crawls'); a.dispose(); shed.off(); clash.off();
});

test('he comes from the side from which one is pushed into nothing, and a parapet is enough to hold one back', () => {
  const edge = (wall) => (b) => { b.floor = { polys: [[[-20, -20], [5, -20], [5, 20], [-20, 20]]], abyss: true }; if (wall) b.solids = [{ type: 'seg', x1: 4.9, z1: -20, x2: 4.9, z2: 20, r: 0.15, h: 1 }]; foe('bouclier', 3, -3, { pose: 'guards' })(b); };
  const g = alone({ more: edge(false) }), h = g.ctx.hero, falls = heard('plunge'); h.place(3, 0, Math.PI); assert.ok(!h.brink(-1, 0) && !h.brink(1, 0)); run(g, 16, () => h.alive); assert.equal(falls.l.length, 1); assert.ok(falls.l[0].x > 0.55, 'the way of the void'); assert.ok(!h.alive); falls.off(); g.dispose();
  const w = alone({ more: edge(true) }), k = w.ctx.hero, none = heard('plunge'); w.god = true; k.place(4.3, 0, Math.PI); assert.ok(!k.brink(1, 0), 'something is in the way'); run(w, 12); assert.equal(none.l.length, 0); none.off(); w.dispose();
});

test('the iron is his arm: nothing takes it from him, but the arm goes with it', () => {
  const g = alone({ more: foe('moignon', 0, -2.4, { trigger: 'hunt' }) }), { enemies } = g.ctx, e = enemies[0], blows = new Set(), out = heard('phase'), cut = heard('sever'); g.god = true; assert.ok(e.body.grown); assert.equal(e.weapon, 'troncon'); assert.deepEqual(e.body.worn, ['wrap']); run(g, 9); for (const p of out.l) if (p.who === e && p.phase === 'wind') blows.add(p.who.blow?.name); out.off();
  assert.equal(e.body.drop(), null, 'there is no hand to open'); e.body.snap(0.2); assert.equal(e.weapon, 'troncon'); assert.ok(e.body.grown); strike(g, e, { seg: 6, move: HEAVY }); assert.ok(e.missing & (1 << 6), 'the forearm'); assert.equal(cut.l.at(-1).seg, 6); assert.equal(e.body.weapon, null); assert.ok(!e.body.grown && !e.armed); const l = e.body.loose.at(-1); assert.equal(l.with?.length, 2, 'the bandage and the iron leave with it'); assert.equal(e.body.worn, null); cut.off(); g.dispose();
  const f = alone({ more: foe('moignon', 0, -1.6, { trigger: 'hunt' }) }), m = f.ctx.enemies[0], seen = new Set(); f.god = true; run(f, 40, () => { if (m.blow) seen.add(m.blow.name); f.ctx.hero.safe = m.blow?.name === 'slit' ? 0.05 : 0; return !(seen.has('slit') && seen.has('slit2')); }); assert.ok(seen.has('slit') && seen.has('slit2'), [...seen].join()); assert.ok(!seen.has('claw1')); f.dispose();
});

test('the first blow to his head only takes the helmet, and the iron on his chest is for those in front of him', () => {
  const g = alone({ more: foe('garde', 0, -5) }), e = g.ctx.enemies[0], shed = heard('shed'); g.god = true; run(g, 0.5); assert.deepEqual([...e.body.worn].sort(), ['bracer', 'greave', 'helm', 'plate']); assert.equal(strike(g, e, { seg: 2 }).kind, 'clash'); assert.equal(e.hp, e.maxHp); assert.deepEqual(shed.l.map((s) => s.name), ['helm']); const front = strike(g, e).dmg, back = strike(g, e, { from: 'back' }).dmg; assert.ok(Math.abs(front / back - 0.5) < 0.02, `${front} ${back}`); assert.ok(strike(g, e, { seg: 2 }).dmg > front * 2, 'nothing on it any more'); shed.off(); g.dispose();
  const f = alone({ z: 3, more: foe('garde', 0, -1.5, { trigger: 'hunt' }) }), k = f.ctx.enemies[0], h = f.ctx.hero; let least = 9, struck = 0; f.god = true; const hurt = heard('hurt'); run(f, 1.6); assert.ok(k.body.anim.clips.has('idle_h')); h.place(k.x, k.z + 1.9, Math.PI); const was = k.z; run(f, 0.5, () => { least = Math.min(least, k.d); struck += k.blow ? 1 : 0; }); assert.ok(k.z < was - 0.15 || struck, 'he gives way, or he strikes'); run(f, 9); assert.ok(hurt.l.length > 0, 'he does not wait for ever'); hurt.off(); f.dispose();
});

test('a clean bandage on the one, gold or a ring on the other', () => {
  const g = alone({ more: foe('moignon', 0, -9) }), { run: r } = g; for (let i = 0; i < 5; i++) assert.deepEqual(pocket(r, 'moignon'), { kind: 'item', id: 'bandage' });
  const l = Array.from({ length: 80 }, () => pocket(r, 'courtisan')), rings = l.filter((t) => t.kind === 'relic'), gold = l.filter((t) => t.coins); assert.ok(l.every(Boolean)); assert.deepEqual(rings.map((t) => t.id).sort(), ['alliance', 'argent', 'bague', 'chevaliere', 'collier', 'cuivre', 'diademe', 'medaille', 'torque'], 'one of each, once'); assert.ok(gold.every((t) => t.coins >= 8 && t.coins <= 16), 'he has never been poor'); assert.ok(gold.length > 50); g.dispose();
});
