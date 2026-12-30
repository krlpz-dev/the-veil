// What the others were holding, in his hands: what each of them is good for, how it gives way, and how he picks it up. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play, field } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { WEAPONS, POOR, soundOf } from '../src/data/weapons.js';
import { outfit, better } from '../src/game/start.js';
import { offer } from '../src/game/loot.js';
import { bequeath } from '../src/game/keep.js';
import { WEAPONS as WORDS } from '../src/data/texts.js';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const wait = (g, max, until) => play(g, null, { max, until });
// A bare field, with this in his hands and nobody on his way. left: how long it will last.
function armed(weapon, left, rest = null) {
  const g = makeGame({ meta: known, real: { generateZone: field(30) } }), { hero, things } = g.ctx; g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.hunt.left = Infinity;
  hero.auto = null; hero.place(0, 0, 0); things.at.held = weapon ? { kind: 'weapon', id: weapon, ...(left ? { left } : {}) } : null; things.at.rest = rest ? { kind: 'weapon', id: rest } : null; things.act(); run(g, 0.7); return g;
}
// Somebody who stands there and does nothing.
function stands(g, x, z, { type = 'frais', hp = 50, weapon = null } = {}) {
  const e = g.ctx.director.add({ type, x, z, yaw: Math.atan2(-x, -z), group: 1, trigger: 'near', weapon }); e.brain.step = () => { e.stop(); }; e.suspect = () => false; e.attack = () => false; e.hp = e.maxHp = hp; run(g, 0.3); e.x = x; e.z = z; return e;
}
const hits = (g) => { const l = []; const off = bus.on('hit', (q) => { if (q.attacker === g.ctx.hero && !q.result.corpse) l.push(q); }); l.off = off; return l; };
const line = (g, x, y, len = 150, s = 1.3) => { g.ctx.hero.command({ type: 'line', x, y, len }); run(g, s); };
const kill = async (e, g) => { g.scorch(e, 99); await wait(g, 2.6); };
const iron = (g, id) => [...g.run.marks.arms()].filter((a) => !id || a.l.weapon === id), touch = (g, a) => { const q = g.ctx.stage.toScreen(a.at[1]); g.ctx.input.sim.tap(q.x, q.y); };
const has = (g) => ({ held: g.ctx.things.get('held')?.id || null, rest: g.ctx.things.get('rest')?.id || null });

test('eight of them, each with its words, and none is offered or found instead of a made one', () => {
  assert.equal(POOR.length, 8); for (const id of POOR) { const t = WORDS[id]; assert.ok(t.name && t.line, id); assert.equal(!!t.worn, !!WEAPONS[id].lasts, `${id}: what one sees when it gives way`); }
  const g = armed('epee'); for (let i = 0; i < 60; i++) for (const t of offer(g.run, 3)) assert.ok(!WEAPONS[t.id]?.poor, t.id); g.dispose();
  const got = {}, r = makeRng(3); let poor = 0; for (let i = 0; i < 900; i++) { const w = outfit(r, false).find((t) => t.kind === 'weapon'), b = better(r, []); got[w.id] = 1; if (WEAPONS[w.id].poor) { poor++; if (WEAPONS[w.id].lasts) assert.ok(soundOf(w) >= 0.5 && soundOf(w) < 1, `${w.id} has served: ${soundOf(w)}`); } if (b?.kind === 'weapon') assert.ok(!WEAPONS[b.id].poor, 'what is hidden is better'); }
  assert.ok(Object.keys(got).length >= 12 && poor > 400 && poor < 640, `${poor} of 900`); assert.equal(outfit(makeRng(1), true).find((t) => t.kind === 'weapon').id, 'epee', 'the first evening');
});

test('the spade: a sweep takes him off his feet, what comes down on him there is a true blow, and he gets up', () => {
  const g = armed('beche'), e = stands(g, 0, 1.6), l = hits(g); line(g, 1, 0, 170, 0.6); assert.ok(e.felled && e.low, 'on the ground'); assert.ok(!l.some((q) => q.result.crit)); assert.equal(e.body.missing || 0, 0, 'the flat of it takes nothing off'); run(g, 0.4); line(g, 0, -1, 150, 0.9);
  assert.ok(l.some((q) => q.result.truth === 'low'), l.map((q) => q.result.truth).join()); l.off(); g.dispose();
  const b = armed('beche'), f = stands(b, 0, 1.6); line(b, 1, 0, 170, 0.6); assert.ok(f.felled); run(b, 4); assert.ok(f.alive && !f.low && !f.body.tumble && f.phase === 'free', 'left alone he is up again'); line(b, -1, 0, 170, 0.6); b.dispose();
});

test('the scythe goes through a row, and the second one is for it', () => {
  const g = armed('faux'), row = [stands(g, 0.95, 1.15, { hp: 1.15 }), stands(g, 0, 1.5, { hp: 1.15 }), stands(g, -0.95, 1.15, { hp: 1.15 })], l = hits(g); g.ctx.hero.target = row[1]; line(g, 1, 0, 170, 1); if (!l.length) line(g, -1, 0, 170, 1);
  const who = new Set(l.map((q) => q.target)); assert.ok(who.size >= 2, `it touches ${who.size}`); const first = l[0].target; assert.ok(!l[0].result.crit, 'the first one is opened'); assert.ok(l.some((q) => q.target !== first && q.result.truth === 'row'), 'the next one is not'); l.off(); g.dispose();
});

test('it can be heard giving way, then it breaks: the last blow is a true one, the iron stays, his hands are empty', () => {
  for (const id of POOR.filter((k) => WEAPONS[k].lasts && !WEAPONS[k].leaves)) {
    const g = armed(id, 5), h = g.ctx.hero, l = hits(g); let e = stands(g, 0, 1.5); let worn = 0, broke = 0; const off = [bus.on('worn', () => worn++), bus.on('break', () => broke++)];
    for (let i = 0; i < 14 && !broke; i++) { if (!e.alive) e = stands(g, h.x, h.z + 1.5); if (!e.low) { e.x = h.x; e.z = h.z + (WEAPONS[id].class === 'dagger' ? 1.1 : 1.5); } h.breath = 1; line(g, i % 2 ? 1 : -1, 0, 150, e.low ? 2.6 : 1.1); } assert.equal(broke, 1, id + ' breaks once'); assert.ok(worn >= 2, `${id} is heard ${worn} times`);
    assert.ok(l.at(-1).result.crit || l.some((q) => q.result.truth === 'force'), id + ': it goes in to the end'); run(g, 1.2); assert.equal(g.ctx.things.get('held'), null, id); assert.equal(h.weapon, null, id + ': bare hands'); assert.equal(iron(g, id).length, 0, 'nobody picks up what is broken');
    const n = l.length; e = stands(g, h.x, h.z + 0.9); line(g, 1, 0, 60, 1); assert.ok(l.length > n, id + ': he goes on with his fists'); for (const o of off) o(); l.off(); g.dispose();
  }
});

test('a real weapon breaks too, once it has given all it could', () => {
  for (const id of Object.keys(WEAPONS).filter((k) => WEAPONS[k].lasts && !WEAPONS[k].poor)) {
    const g = armed(id, 1), h = g.ctx.hero, e = stands(g, 0, 1.5); let broke = 0; const off = bus.on('break', () => broke++); for (let i = 0; i < 8 && !broke; i++) { e.x = h.x; e.z = h.z + (WEAPONS[id].class === 'dagger' ? 1.1 : 1.5); h.breath = 1; line(g, i % 2 ? 1 : -1, 0, 150, 1.1); }
    run(g, 1.2); assert.equal(broke, 1, id); assert.equal(h.weapon, WEAPONS[id].leaves || null, id); off(); g.dispose();
  }
});

test('when it breaks, the one that slept on him is in his hand, and never nowhere', () => {
  for (const id of ['hachette', 'fourche']) for (const rest of ['lance', 'or', 'dague', 'faux']) {
    const g = armed(id, 1, rest), h = g.ctx.hero, e = stands(g, 0, 1.5); let off = 0, seen = 0; const each = () => { const b = g.ctx.kit.blade(h.body); if (!h.body.weapon) return; seen++; if (!Number.isFinite(b.ax + b.ay + b.az + b.bx + b.by + b.bz)) off++; else assert.ok(Math.hypot(b.ax - h.x, b.az - h.z) < 2.4, `${rest}: ${Math.hypot(b.ax - h.x, b.az - h.z).toFixed(1)} m from him`); };
    for (let i = 0; i < 6 && h.weapon === id; i++) { h.breath = 1; h.command({ type: 'line', x: i % 2 ? 1 : -1, y: 0, len: 150 }); run(g, 1.4, each); e.x = 0; e.z = h.z + 1.5; } run(g, 1, each); assert.equal(h.weapon, rest, `${id}, then ${rest}`); assert.equal(off, 0, `${id}, then ${rest}: it is nowhere in ${off} pictures of ${seen}`); g.dispose();
  }
});

test('the rusted sword breaks into the broken one, which is still a sword', () => {
  const g = armed('epee_rouillee', 1), h = g.ctx.hero, l = hits(g); stands(g, 0, 1.7); line(g, 1, 0, 150, 1.4); assert.ok(l[0]?.result.crit); assert.equal(has(g).held, 'troncon'); assert.equal(h.weapon, 'troncon'); assert.equal(g.ctx.things.get('held').left, undefined, 'that one does not break again'); const n = l.length; g.ctx.enemies[0].z = h.z + 1.1; g.ctx.enemies[0].x = h.x; line(g, -1, 0, 130, 1); assert.ok(l.length > n, 'and it cuts'); l.off(); g.dispose();
});

test('he picks up what a dead man was holding: the new one is in his hands, the other on his back', async () => {
  const g = armed('epee'), e = stands(g, 0.3, 2.2, { type: 'gueux', weapon: 'fourche' }); await kill(e, g); const [a] = iron(g, 'fourche'); assert.ok(a, 'it lies there'); let picked = 0; const off = bus.on('pick', () => picked++);
  touch(g, a); await wait(g, 5, () => has(g).held === 'fourche'); assert.deepEqual(has(g), { held: 'fourche', rest: 'epee' }); assert.equal(picked, 1); assert.equal(iron(g).length, 0, 'it is not on the ground any more'); const s = soundOf(g.ctx.things.get('held')); assert.ok(s >= 0.3 && s < 0.85, `it has served: ${s}`);
  await wait(g, 1); const b = stands(g, 0.2, g.ctx.hero.z + 2, { type: 'gueux', weapon: 'beche' }); b.x = g.ctx.hero.x + 0.2; await kill(b, g); touch(g, iron(g, 'beche')[0]); await wait(g, 5, () => has(g).held === 'beche'); assert.deepEqual(has(g), { held: 'beche', rest: 'epee' }, 'of the two poor ones the new one stays, and the sword is not left behind'); assert.equal(iron(g, 'fourche').length, 1, 'the fork is at his feet');
  for (let i = 0; i < 3 && has(g).held !== 'fourche'; i++) { touch(g, iron(g, 'fourche')[0]); await wait(g, 3, () => has(g).held === 'fourche'); }                      // the pockets may come first assert.equal(has(g).held, 'fourche', 'and he can change his mind'); off(); g.dispose();
});

test('of two that are the same he keeps the one that will last longer', async () => {
  const g = armed('serpe', 3), e = stands(g, 0.2, 2, { type: 'gueux', weapon: 'serpe' }); await kill(e, g); iron(g, 'serpe')[0].l.left = 12; touch(g, iron(g, 'serpe')[0]); await wait(g, 4, () => g.ctx.things.get('held').left === 12); assert.equal(g.ctx.things.get('held').left, 12); assert.equal(iron(g, 'serpe')[0].l.left, 3, 'the other one stays there');
  g.dispose();
});

test('with one of them near he only bends for a weapon, and only when he has none', async () => {
  for (const id of ['epee', null]) {
    const g = armed(id), e = stands(g, 0.2, 1.6, { type: 'gueux', weapon: 'gourdin' }); await kill(e, g); const b = stands(g, 0, 7); Object.defineProperty(g.ctx.director, 'pressing', { get: () => 1, configurable: true }); touch(g, iron(g, 'gourdin')[0]); await wait(g, 3); delete g.ctx.director.pressing; assert.equal(has(g).held, id || 'gourdin', id ? 'he keeps his eyes on them' : 'anything is better than his fists'); assert.ok(b.alive); g.dispose();
  }
});

test('what is left of it goes with him, and comes back with him', () => {
  const g = armed('fourche', 6, 'epee'); const k = bequeath(g.ctx); assert.deepEqual(k.left, { fourche: 6 }); assert.deepEqual(k.on.slice(0, 2).sort(), ['epee', 'fourche']); g.dispose();
});

test('a blow that was held and goes in where it must opens the air once, whoever it goes through; one that was not held never does', () => {
  const g = armed('longue'), { hero, relics, stage } = g.ctx, mods = relics.modsFor.bind(relics); let cuts = 0; stage.fx.cleave = () => { cuts++; }; relics.modsFor = (...a) => ({ ...mods(...a), forceTrue: true });
  for (const x of [-0.8, 0, 0.8]) stands(g, x, 1.4); const l = hits(g); hero.command({ type: 'load' }); run(g, 1); line(g, 1, 0, 150, 1.4);
  assert.ok(l.length > 1 && l.every((q) => q.result.great), 'all of them are great ones'); assert.equal(cuts, 1);
  run(g, 1); l.length = 0; line(g, -1, 0, 150, 1.4); assert.ok(l.length && l.every((q) => !q.result.great)); assert.equal(cuts, 1); l.off(); g.dispose();
});
