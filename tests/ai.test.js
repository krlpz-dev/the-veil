import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { makeRng } from '../src/core/rng.js';
import { generateZone } from '../src/world/generate.js';
import { Sim, duel, yard, trunks, descend } from '../sandbox/ai/sim.js';
import { ENEMIES } from '../src/data/enemies.js';
import { PACE } from '../src/actors/player.js';
import { Rules } from '../sandbox/ai/rules.js';

const DT = 1 / 120;
const TYPES = ['frais', 'frais_f', 'gueux', 'ancien', 'abomination', 'precedent', 'dueliste', 'vivant', 'fossoyeur', 'noble', 'bouclier', 'moignon', 'courtisan', 'garde', 'geant', 'longues', 'decharne', 'gueule', 'masse', 'jumeaux', 'multiple', 'maudit', 'chevalier', 'gardienne', 'loup', 'sanglier', 'creuseur', 'rampant', 'chien', 'planche', 'enchaine', 'seigneur', 'ramasseuse'];
const alone = (type, o = {}) => { const s = new Sim({ seed: o.seed ?? 3, level: null, weapon: o.weapon }); s.enter(yard(o.kind || 'solitude', [{ type, x: 0, z: 2, yaw: 0, group: 0, trigger: 'hunt', ...o.spawn }], o.yard)); s.hero.place(o.x ?? 0, o.z ?? 6, Math.PI); return s; };
const tame = (e) => { e.brain.step = () => {}; e.cancel(); e.setPhase('free'); e.noticedAt = -9; };
const run = (s, t, each) => { for (let i = 0; i < t / DT; i++) { s.step(DT); each?.(i * DT); } };
const strikeAt = (s, e, { seg = 1, t = 0.3, move = {}, from = 'front', weapon } = {}) => {
  // a contact made by hand: the same door as every other blow
  const h = s.hero, a = e.yaw + (from === 'back' ? Math.PI : 0); h.x = e.x + Math.sin(a) * 1.5; h.z = e.z + Math.cos(a) * 1.5; h.yaw = Math.atan2(e.x - h.x, e.z - h.z);
  const c = { target: e, seg, t, along: 0.3, speed: 16, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z }, vel: { x: Math.sin(h.yaw) * 16, y: 0, z: Math.cos(h.yaw) * 16 }, order: 0, weapon: false };
  return s.ctx.kit.applyHit(h, e, c, { name: 'light1', dmg: 1, sever: 1, stop: 0.055, ...move }, weapon || h.weaponDef, {});
};

test('the promises hold through hundreds of fights', () => {
  const bad = {}, first = {};
  let overlap = 0, steps = 0, jitter = 0, tell = 9;
  const watch = (s, max) => { const r = new Rules(s); while (s.t < max && s.hero.alive && !s.director.cleared) { s.step(DT); r.step(DT); } r.dispose(); for (const k in r.bad) { bad[k] = (bad[k] || 0) + r.bad[k]; first[k] ||= r.first[k]; } overlap += r.stats.overlap; steps += r.stats.steps; jitter += r.stats.jitter; tell = Math.min(tell, r.stats.minTell); s.dispose(); };
  for (let i = 0; i < 150; i++) {
    const type = TYPES[i % TYPES.length], s = new Sim({ seed: 40 + i, level: ['beginner', 'decent', 'expert'][i % 3], weapon: ['epee', 'dague', 'lance', 'hache', 'or'][i % 5] });
    s.enter(yard(type === 'noble' ? 'boss' : 'solitude', [{ type, x: 0, z: -1, yaw: Math.PI, group: 0, trigger: 'sight' }], { l: 24, step: 1 + (i % 8), solids: trunks(makeRng(i), 4, 14, 24).filter((t) => Math.hypot(t.x, t.z + 1) > t.r + 1) }));
    watch(s, 40);
  }
  for (let i = 0; i < 12; i++) {                                                 // the two of them on the way up to the castle
    const s = new Sim({ seed: 340 + i, level: ['decent', 'expert'][i % 2], weapon: ['epee', 'dague', 'lance', 'hache', 'or'][i % 5] }); s.enter(generateZone({ biome: 'falaises', kind: 'solitude', scene: 'montee', seed: 31 * i + 5, step: 6, budget: 0, lady: false })); watch(s, 50);
  }
  for (let i = 0; i < 45; i++) {
    const node = { biome: ['foret', 'ruines'][i % 2], kind: ['meute', 'embuscade', 'solitude'][i % 3], seed: 900 + i, step: [2, 5, 4][i % 3], budget: 6 }, s = new Sim({ seed: 70 + i, level: ['decent', 'expert'][i % 2] });
    s.enter(generateZone(node)); watch(s, 50);
  }
  assert.deepEqual(bad, {}, JSON.stringify(first));
  assert.ok(tell >= 0.14, 'shortest flare ' + tell);
  assert.ok(overlap / (steps * DT) < 0.02, 'bodies stacked ' + ((overlap / (steps * DT)) * 100).toFixed(1) + '% of the time');
  assert.ok(jitter < 12, 'trembling ' + jitter);
});

test('noticing: the head, then the shoulders, then the run; nothing before 0.6 s', () => {
  const s = alone('frais', { spawn: { trigger: 'sight', yaw: 0.3 } }); let noticed = -1, moved = -1; const e = s.ctx.enemies[0];
  const off = bus.on('notice', () => { noticed = s.t; });
  run(s, 6, () => { if (noticed >= 0 && moved < 0 && Math.hypot(e.vx, e.vz) > 0.5) moved = s.t; });
  off(); s.dispose();
  assert.ok(noticed >= 0 && noticed < 2, 'noticed at ' + noticed); assert.ok(moved - noticed > 0.6, 'moved after ' + (moved - noticed));
});

test('a corpse turned away does not see, a run is heard close by only', () => {
  const s = alone('frais', { spawn: { trigger: 'sight', yaw: Math.PI } }); const e = s.ctx.enemies[0];
  run(s, 3); assert.equal(e.aware, false);
  s.hero.place(e.x, e.z + 3.2, Math.PI); run(s, 1.5); assert.equal(e.aware, false, 'standing still three metres behind');
  s.dispose();
});

test('the guard of the old ones: front and light only', () => {
  const s = alone('ancien', { spawn: { weapon: 'epee_rouillee' } }), e = s.ctx.enemies[0]; run(s, 0.3); let clash = 0; const off = bus.on('clash', () => clash++);
  const ready = () => { e.cancel(); e.hold = 0; e.fright = 0; e.phase = 'free'; e.guard = true; e.hp = 1.9; e.steady = 0; };
  ready(); assert.equal(strikeAt(s, e).kind, 'clash'); assert.equal(clash, 1);
  ready(); assert.ok(strikeAt(s, e, { from: 'back' }).dmg > 0, 'back');
  ready(); assert.ok(strikeAt(s, e, { seg: 8 }).dmg > 0, 'legs');
  ready(); assert.ok(strikeAt(s, e, { move: { hold: true, sever: 2, stop: 0.11 } }).dmg > 0, 'heavy');
  ready(); e.phase = 'recover'; assert.ok(strikeAt(s, e).dmg > 0, 'after its own blow');
  ready(); s.hero.reply = 0.5; assert.ok(strikeAt(s, e).dmg > 0, 'reply'); s.hero.reply = 0;
  off(); s.dispose();
});

test('what is cut off changes everything', () => {
  for (const type of ['frais', 'frais_f', 'ancien']) {
    const s = alone(type), e = s.ctx.enemies[0]; run(s, 0.5);
    e.hp = e.maxHp = 50; e.body.sever(9); e.maim(); assert.equal(e.legs, 1); let top = 0;
    run(s, 1.4); run(s, 4, () => { if (!e.blow) top = Math.max(top, Math.hypot(e.mx, e.mz)); }); assert.ok(top < 1.8 && top > 0.3, type + ' crawls at ' + top.toFixed(2)); s.dispose();
  }
  const s = alone('ancien', { spawn: { weapon: 'epee_rouillee' } }), e = s.ctx.enemies[0]; run(s, 0.5); e.body.sever(5); e.maim(); assert.equal(e.weapon, null); assert.equal(e.armed, false); e.hp = 50;
  let blows = 0; const off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who === e) { blows++; assert.notEqual(e.blow.move.hands, 'R'); } }); run(s, 12); off(); assert.ok(blows > 0, 'still strikes with the other hand'); s.dispose();
});

test('without its head the old one goes on for three seconds, then falls', () => {
  const s = alone('ancien'), e = s.ctx.enemies[0]; run(s, 0.5); let dead = -1; const off = bus.on('kill', () => { dead = s.t; });
  e.phase = 'recover'; const t0 = s.t, r = strikeAt(s, e, { seg: 2, t: 0.95 });
  assert.equal(r.sever, 2); assert.equal(e.alive, true); run(s, 4); off();
  assert.ok(dead - t0 > 2.8 && dead - t0 < 3.3, 'fell after ' + (dead - t0)); s.dispose();
});

test('who has lost a leg never stands up again, who has lost its head never sees again', () => {
  for (const type of ['frais', 'frais_f', 'ancien']) for (const lost of ['leg', 'head']) {
    if (type !== 'ancien' && lost === 'head') continue;
    const s = alone(type, { seed: 7 }), e = s.ctx.enemies[0], seen = new Set(); s.hero.light = 1e6; run(s, 0.5); e.hp = e.maxHp = 50;
    if (lost === 'leg') { e.body.sever(9); e.maim(); } else { e.body.sever(2); e.blind = true; e.maim(); }
    let blows = 0; const off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who === e) blows++; });
    run(s, 1.5); run(s, 14, () => { s.hero.x = e.x; s.hero.z = e.z + 1; if (e.phase === 'free' && !e.act) seen.add(e.brain.state); }); off(); s.dispose();
    assert.deepEqual([...seen], [lost === 'leg' ? 'crawl' : 'lost'], type + ' without its ' + lost); assert.ok(blows > 1, type + ' still strikes, ' + blows);
  }
});

test('a villager fights the way his tool was made for', () => {
  const OF = { serpe: ['hack', 'hack2'], troncon: ['hack', 'hack2'], gourdin: ['smash', 'hack'], fourche: ['stab', 'push'], faux: ['mow', 'push'], beche: ['fell', 'mow', 'push'] };
  for (const weapon in OF) {
    const s = alone('gueux', { spawn: { weapon }, z: 9 }), e = s.ctx.enemies[0], used = new Set(); s.hero.light = 1e6; let near = 0, held = 0, quick = 0;
    const off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who === e) used.add(e.blow.name); });
    run(s, 26, () => { if (e.blow) return; if (e.brain.state === 'poise') { held++; if (e.d < 1.7) near++; } if (e.brain.state === 'hunt' && e.d < 6) quick = Math.max(quick, Math.hypot(e.vx, e.vz)); }); off();
    assert.ok(used.size && [...used].every((n) => OF[weapon].includes(n)), `${weapon}: ${[...used]}`); assert.ok(used.has(OF[weapon][0]), `${weapon} never ${OF[weapon][0]}`); assert.ok(s.log.hurts > 2, `${weapon} touches ${s.log.hurts} times`);
    if (weapon === 'faux') assert.ok(quick < 2, 'the reaper hurries, ' + quick.toFixed(1)); if (weapon === 'fourche') assert.ok(held > 60 && near < held * 0.15, `the fork lets you in, ${near} of ${held}`); s.dispose();
  }
});

test('nothing stops the club, wood stops the fork, and what takes two hands falls with one of them', () => {
  const c = alone('gueux', { spawn: { weapon: 'gourdin' }, z: 4.2 }), g = c.ctx.enemies[0]; run(c, 0.1); tame(g); g.hp = g.maxHp = 50; assert.ok(g.attack('smash', { free: true })); assert.ok(g.blow.move.wild); run(c, 0.3); strikeAt(c, g, { move: { dmg: 0.1 } }); assert.equal(g.blow?.name, 'smash'); c.dispose();
  const f = alone('gueux', { spawn: { weapon: 'fourche' }, z: 12, yard: { solids: [{ type: 'circle', x: 0, z: 5, r: 0.5, h: 6 }] } }), e = f.ctx.enemies[0]; run(f, 0.1); e.brain.go('rush'); let stuck = false; run(f, 1.6, () => { stuck ||= e.phase === 'stagger' && e.opened > 0.5; }); assert.ok(stuck, 'the points go into the trunk'); f.dispose();
  for (const [weapon, left] of [['faux', null], ['serpe', 'serpe']]) { const s = alone('gueux', { spawn: { weapon } }), v = s.ctx.enemies[0]; run(s, 0.3); v.hp = v.maxHp = 50; v.body.sever(3); v.maim(); assert.equal(v.weapon, left, weapon + ' with one arm less'); let n = 0; const off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who === v) n++; }); s.hero.light = 1e6; run(s, 10); off(); assert.ok(n > 1, 'it still strikes'); s.dispose(); }
});

test('a body walks or runs, nothing in between', () => {
  for (const type of ['frais', 'frais_f', 'gueux', 'abomination', 'noble']) {
    const s = alone(type), e = s.ctx.enemies[0], [a, b] = e.def.gaits; run(s, 0.05); tame(e);
    for (let v = 0.3; v < 5; v += 0.1) { e.run(0, v); const w = Math.hypot(e.wx, e.wz); assert.ok(w <= a + 1e-6 || w >= b - 1e-6, `${type} at ${w}`); }
    s.dispose();
  }
});

test('the dead are slower than he walks, those of the Void and the nobles are not', () => {
  const fastest = (type, spawn) => { let top = 0; for (const seed of [3, 4]) { const s = alone(type, { seed, spawn, z: 9 }), e = s.ctx.enemies[0]; s.hero.light = 1e6; run(s, 9, () => { if (!e.blow) top = Math.max(top, Math.hypot(e.mx, e.mz)); }); s.dispose(); } return top; };
  for (const type of ['frais', 'frais_f', 'gueux', 'bouclier', 'moignon', 'ancien', 'garde', 'creuseur', 'rampant', 'planche', 'enchaine', 'ramasseuse']) { const v = fastest(type); assert.ok(v > 1 && v < PACE.walk - 0.1, `${type} at ${v.toFixed(2)}`); assert.ok(ENEMIES[type].run > PACE.walk * PACE.back, type + ' never reaches who steps back'); }
  for (const type of ['longues', 'gueule', 'courtisan', 'precedent', 'seigneur']) { const v = fastest(type); assert.ok(v > PACE.walk, `${type} at ${v.toFixed(2)}`); }
  const sent = fastest('frais', { hunter: true }); assert.ok(sent > PACE.walk && sent < 2.8, 'sent by the Void at ' + sent.toFixed(2));
});

test('the last mood of the noble: the court goes dark, comes back while he strikes, stays when he is dead', () => {
  const s = alone('noble', { kind: 'boss', x: 0, z: 4.2, spawn: { trigger: 'sight', weapon: 'or' } }), e = s.ctx.enemies[0], lights = { dark: 0 }, stage = s.ctx.stage; s.hero.light = 1e6;
  s.ctx.stage = { lights }; const go = (t) => { for (let i = 0; i < t * 60; i++) { s.step(DT); s.step(DT); s.director.frame(1 / 60, 1 / 60); } };
  e.notice(); go(4); assert.equal(lights.dark, 0); e.hp = e.maxHp * 0.3; go(3); let low = 1, high = 0;
  for (let i = 0; i < 600; i++) { go(1 / 60); if (e.flareT > 0.05) low = Math.min(low, lights.dark); high = Math.max(high, lights.dark); }
  assert.ok(high > 0.93, 'dark ' + high); assert.ok(low < 0.55, 'lit by the blade ' + low);
  e.perish(0, 1, 1, 'spent'); go(5); assert.equal(lights.dark, 0); s.ctx.stage = stage; s.dispose();
});

test('the king has three moods, and no blow goes through one of them', () => {
  const s = alone('noble', { kind: 'boss', x: 0, z: 4.2, spawn: { trigger: 'sight', weapon: 'or' } }), e = s.ctx.enemies[0], moods = [], off = bus.on('mood', (m) => moods.push(m.mood)); s.hero.light = 1e6;
  const huge = { move: { dmg: 60 } }, until = (f, max = 8) => { let t = 0; run(s, max, () => { if (!f()) t += DT; }); return t; };
  assert.ok(until(() => e.brain.state === 'duel') < 7); e.cancel(); e.phase = 'free'; e.guard = false;
  let r = strikeAt(s, e, huge); assert.equal(r.kill, false); assert.ok(e.alive); assert.ok(Math.abs(e.hp / e.maxHp - 0.68) < 0.01, 'what is left ' + e.hp); assert.deepEqual(moods, [2]);
  assert.equal(strikeAt(s, e, huge).kind, 'clash', 'while it changes, a blade finds nothing'); run(s, 1.8); assert.equal(e.ward, false);
  e.cancel(); e.phase = 'free'; e.guard = false; strikeAt(s, e, huge); assert.ok(e.alive); assert.ok(Math.abs(e.hp / e.maxHp - 0.34) < 0.01); assert.deepEqual(moods, [2, 3]); run(s, 1.8);
  e.cancel(); e.phase = 'free'; e.guard = false; r = strikeAt(s, e, huge); assert.equal(r.kill, true, 'the last one lets go'); assert.equal(e.alive, false); off(); s.dispose();
});

test('the strong ones let two blows in, then answer', () => {
  const s = alone('noble', { kind: 'boss', x: 0, z: 4.2, spawn: { trigger: 'sight', weapon: 'or' } }), k = s.ctx.enemies[0], small = { move: { dmg: 0.05 } }; s.hero.light = 1e6; let t = 0; while (k.brain.state !== 'duel' && t++ < 900) s.step(DT);
  k.brain.mood = 3; k.hp = k.maxHp * 0.2; k.thrown(s.hero, {}); run(s, 0.05); strikeAt(s, k, small); assert.equal(k.phase, 'stagger'); run(s, 0.2); strikeAt(s, k, small); assert.ok(k.act?.armour, 'the flat of its blade'); const h = s.hero, d = () => Math.hypot(h.x - k.x, h.z - k.z), was = d(); run(s, 0.4); assert.ok(d() > was + 0.6, `sent away: ${was.toFixed(2)} to ${d().toFixed(2)}`); s.dispose();
  const y = alone('abomination', { spawn: { trigger: 'sight', yaw: Math.PI }, z: 6 }), a = y.ctx.enemies[0]; y.hero.light = 1e6; a.notice(); assert.equal(a.brain.state, 'turn'); strikeAt(y, a, small); assert.equal(a.brain.state, 'roar', 'touched before it had understood'); y.step(DT); assert.ok(a.act?.armour);
  t = 0; while (a.brain.state !== 'hunt' && t++ < 400) y.step(DT); a.cancel(); a.phase = 'free'; a.brain.step = () => {}; a.noticedAt = -9; run(y, 1.6); strikeAt(y, a, small); run(y, 0.3); strikeAt(y, a, small); assert.equal(a.blow, null); run(y, 0.3); strikeAt(y, a, small); assert.equal(a.blow?.name, 'sweep', 'the arm comes round'); y.dispose();
});

test('the deeper the night, the less they wait; two blows never land together', () => {
  const press = (depth, step) => {
    let blows = 0, near = 9; const off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who.team === 'dead') blows++; });
    for (let i = 0; i < 24; i++) { const s = new Sim({ seed: 300 + i, level: null, depth }); s.enter(generateZone({ biome: 'ruines', kind: 'meute', seed: 40 + i, step, budget: 7 })); const m = s.ctx.enemies[0]; s.hero.place(m.x, m.z + 2, Math.PI); s.hero.light = 1e6; const D = s.director; run(s, 14, () => { for (const a of D.holders) for (const b of D.holders) if (a !== b) near = Math.min(near, Math.abs(a.hitAt - b.hitAt)); }); s.dispose(); }
    off(); assert.ok(near > 0.29, 'two blows ' + near + ' s apart'); return blows;
  };
  const calm = press(0, 2), deep = press(3, 2); assert.ok(calm > 80, 'blows ' + calm); assert.ok(deep > calm * 1.15, `${calm} blows, then ${deep}`);
});

test('nobody strikes from behind a crown or a high wall: it comes out first', () => {
  for (const type of ['frais', 'frais_f', 'ancien']) for (const side of [-1, 1]) {
    const s = new Sim({ seed: 21 + side, level: null }), b = yard('solitude', [{ type, x: 0.4 * side, z: -0.6, yaw: 0, group: 0, trigger: 'hunt' }], { solids: side > 0 ? [] : [{ type: 'seg', x1: -4, z1: 0.6, x2: 0.4, z2: 0.6, r: 0.3, h: 2.6 }] });
    if (side > 0) b.props = [{ id: 'tree_oak_a', x: 2.6, z: 3.5, s: 1 }];
    s.enter(b); s.hero.place(-2.2 * side, 0.2, 0); s.hero.light = 1e6; let blows = 0, hidden = 0; const e = s.ctx.enemies[0];
    assert.ok(s.director.masked(e.x, e.z), type + ' hidden at the start');
    const off = bus.on('phase', (q) => { if (q.who === e && q.phase === 'wind') { blows++; if (s.director.masked(e.x, e.z)) hidden++; } });
    run(s, 0.2); assert.ok(s.director.shown.includes(e), type + ' not shown');
    run(s, 14); off(); s.dispose(); assert.equal(hidden, 0, type); assert.ok(blows > 0, type + ' never came out ' + side);
  }
});

test('the Eye: everything stops, nothing strikes', () => {
  const s = new Sim({ seed: 5, level: null }); s.enter(yard('meute', Array.from({ length: 6 }, (_, i) => ({ type: i % 2 ? 'frais' : 'frais_f', x: i - 2.5, z: 0, yaw: 0, group: 0, trigger: 'hunt' })))); s.hero.place(0, 6, Math.PI); s.hero.light = 50;
  run(s, 2); s.director.eye(true); run(s, 0.4); const at = s.ctx.enemies.map((e) => [e.x, e.z]);
  run(s, 3); s.ctx.enemies.forEach((e, i) => { assert.ok(Math.hypot(e.x - at[i][0], e.z - at[i][1]) < 1e-6); assert.equal(e.blow, null); });
  s.director.eye(false); let first = 9; const t0 = s.t, off = bus.on('phase', (p) => { if (p.phase === 'wind' && p.who.team === 'dead') first = Math.min(first, s.t - t0); }); run(s, 4); off(); assert.ok(first > 0.69, 'struck ' + first); s.dispose();
});

test('a charge ends in a wall, or in the void', () => {
  let crash = 0, fall = 0; const off = [bus.on('crash', () => crash++), bus.on('kill', (k) => { if (k.result.kind === 'fall') fall++; })];
  const wall = alone('abomination', { spawn: { x: 0, z: 0, yaw: 0 }, z: 4.6, yard: { solids: [{ type: 'seg', x1: -4, z1: 5.6, x2: 4, z2: 5.6, r: 0.3, h: 3 }] } }), a = wall.ctx.enemies[0]; run(wall, 0.05);
  tame(a); a.yaw = 0; assert.ok(a.attack('charge', { free: true })); wall.hero.iframe = true; for (let i = 0; i < 360; i++) { wall.director.step(DT); wall.t += DT; } wall.dispose();
  const edge = alone('abomination', { spawn: { x: 0, z: 9, yaw: 0 }, z: 13.4, yard: { abyss: true } }), b = edge.ctx.enemies[0]; run(edge, 0.05);
  tame(b); b.yaw = 0; assert.ok(b.attack('charge', { free: true })); for (let i = 0; i < 60; i++) { edge.director.step(DT); edge.t += DT; } edge.hero.x = 5; for (let i = 0; i < 300; i++) { edge.director.step(DT); edge.t += DT; } edge.dispose();
  for (const f of off) f(); assert.ok(crash >= 1, 'wall'); assert.ok(fall >= 1, 'void');
});

test('a leap broken during a hit stop does not throw the body away', () => {
  for (const type of ['noble', 'frais', 'abomination']) {
    const s = alone(type, { spawn: { x: 0, z: 0 }, z: type === 'frais' ? 2.4 : 4.4 }), e = s.ctx.enemies[0], name = type === 'abomination' ? 'charge' : 'lunge'; s.hero.iframe = true; run(s, 0.05); tame(e); e.yaw = 0;
    assert.ok(e.attack(name, { free: true })); for (let i = 0; i < 400 && !(e.blow?.stage === 'hit' && e.body.anim.drive > 0.004); i++) s.director.step(DT);
    assert.equal(e.blow?.stage, 'hit', type); for (let i = 0; i < 3; i++) s.director.step(0.0003); e.cancel(); e.setPhase('free'); e.stop(); const x = e.x, z = e.z;
    let most = 0; for (let i = 0; i < 60; i++) { const px = e.x, pz = e.z; s.director.step(DT); most = Math.max(most, Math.hypot(e.x - px, e.z - pz)); }
    assert.ok(most < 0.16, `${type} ${most.toFixed(2)} m in one step`); assert.ok(Math.hypot(e.x - x, e.z - z) < 0.8, `${type} slides ${Math.hypot(e.x - x, e.z - z).toFixed(2)} m`); s.dispose();
  }
});

test('those who hunted you come after you, three seconds later, three at most', () => {
  const s = new Sim({ seed: 8, level: null }); s.hero.light = 90; s.enter(yard('embuscade', Array.from({ length: 5 }, (_, i) => ({ type: 'frais', x: i - 2, z: 4, yaw: 0, group: 0, trigger: 'hunt' })))); s.hero.place(0, 9, Math.PI); run(s, 1.5);
  const f = s.director.followers; assert.equal(f.length, 3); s.enter(yard('solitude', []), f); let first = -1; run(s, 6, (t) => { if (first < 0 && s.ctx.enemies.length) first = t; });
  assert.ok(first > 2.9 && first < 3.2, 'arrived at ' + first); assert.equal(s.ctx.enemies.length, 3); s.dispose();
});

test('fear: a true blow freezes the others, a severed head longer', () => {
  const s = new Sim({ seed: 9, level: null }); s.enter(yard('solitude', [0, 1, 2].map((i) => ({ type: 'frais', x: i * 1.5 - 1.5, z: -3, yaw: 0, group: 0, trigger: 'hunt' })))); s.hero.place(0, 9, Math.PI); run(s, 0.2);
  const [a, b, c] = s.ctx.enemies; bus.emit('kill', { target: a, attacker: s.hero, result: { crit: true, truth: 'tip', sever: 2, kill: true } }); assert.ok(b.fright > 0.7 && c.fright > 0.7); s.dispose();
});

test('never more than twelve, the place is clear once', () => {
  const s = new Sim({ seed: 12, level: null }); s.hero.light = 1e6; let clear = 0; const off = bus.on('clear', () => clear++);
  s.enter(yard('meute', Array.from({ length: 16 }, (_, i) => ({ type: 'frais', x: (i % 7) - 3, z: -8 + (i >> 3) * 2, yaw: 0, group: i > 9 ? 2 : 0, trigger: i > 9 ? 'later' : 'sight', weak: true })))); let most = 0;
  for (let k = 0; k < 200 && !s.director.cleared; k++) { run(s, 0.5, () => { most = Math.max(most, s.director.alive); }); const e = s.ctx.enemies.find((q) => q.alive); if (e) { e.lastBy = s.hero; e.perish(0, 1, 1, 'test'); } }
  off(); assert.ok(most <= 12); assert.equal(clear, 1); assert.equal(s.ctx.enemies.length, 16); s.dispose();
});

test('the same seed tells the same story', () => { const a = descend({ seed: 77, level: 'decent' }), b = descend({ seed: 77, level: 'decent' }); assert.equal(a.t, b.t); assert.equal(a.step, b.step); assert.equal(a.kills, b.kills); });

test('a duel lasts long enough to be a duel', () => {
  for (const type of ['frais', 'frais_f', 'ancien', 'precedent']) { const R = Array.from({ length: 40 }, (_, i) => duel(type, { seed: 600 + i, level: 'decent', max: 90 })), t = R.map((r) => r.t).sort((x, y) => x - y)[20]; assert.ok(t > 2.5 && t < 20, type + ' ' + t); }
});
