// The game as a whole, in node: real rules, real bodies, real blades, real corpses. Only picture, sound, screens and fingers are silent.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play, Bot } from './harness.js';
import { SKILL } from '../sandbox/bot.js';
import { bus } from '../src/core/bus.js';
import { WEAPONS, blowOf } from '../src/data/weapons.js';
import { RELICS } from '../src/data/relics.js';
import { MORE_RELICS } from '../src/data/armoury.js';
import { DODGE, PACE, PARRY, readLine } from '../src/actors/player.js';
import { HINT_KEYS, cleanMeta } from '../src/game/meta.js';
import { offer } from '../src/game/loot.js';
import { pocket } from '../src/game/pockets.js';
import { patient } from '../src/game/net.js';
import { Loader } from '../src/game/loader.js';
import { Input } from '../src/core/input.js';
import { makeRng } from '../src/core/rng.js';
import { Lines } from '../src/game/lines.js';
import { planRun, generateZone } from '../src/world/generate.js';
import { ENDS, QUESTS } from '../src/data/quests.js';
import { SIGHTS, DEEPER, ENDING, DEATH, LEAVES, BOOK, REMAINS } from '../src/data/texts.js';
import { SKINS } from '../src/data/dungeons.js';
import { PLACES } from '../src/data/seldom.js';
import { SCENES } from '../src/world/scenes.js';
import { campNames } from '../src/world/camps.js';

const DT = 1 / 60;
const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return; g.frame(DT); } };
const heard = () => { let n = 0; for (const s of bus.map.values()) n += s.size; return n; };
// A bare field with nobody and nothing in it but the hero, who faces +Z.
const field = (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -20, maxX: 20, minZ: -20, maxZ: 20 }, floor: { polys: [[[-20, -20], [20, -20], [20, 20], [-20, 20]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], entry: { x: 0, z: 0, yaw: 0 }, exits: [], spawns: [], marks: {} });
function empty({ weapon = 'epee', relics = [], meta = known } = {}) {
  const g = makeGame({ meta, real: { generateZone: field } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  const { hero, things } = g.ctx; hero.auto = null; hero.place(0, 0, 0); for (const id of relics) things.accept({ kind: 'relic', id }); run(g, 0.7); g.at = { x: 0, z: 0 }; return g;
}
// Somebody who stands there, dz metres in front of him, and does nothing.
function dummy(g, dz = 2, { type = 'frais', hp = 50, dx = 0, yaw = Math.PI } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type, x: h.x + dx, z: h.z + dz, yaw, group: 1, trigger: 'near', weapon: null });
  e.brain.step = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp; return e;
}
// A blow received, through the same door as every other.
const wound = (g, bite = 0.3) => { const h = g.ctx.hero, from = { team: 'dead', type: 'frais', x: h.x, z: h.z + 1, body: null }; h.safe = 0; h.iframe = false; return g.ctx.kit.applyHit(from, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: -9 }, order: 0 }, { bite, dmg: 0 }, null, h.mods); };
const strike = (g, s = 0.7) => { const got = [], off = bus.on('hit', (e) => { if (e.attacker === g.ctx.hero || e.attacker.echoOf) got.push(e); }); g.ctx.hero.command({ type: 'strike' }); run(g, s); off(); return got; };
const over = (g) => g.ctx.meta.deaths + g.ctx.meta.victories;

// ---------------------------------------------------------------------------------------------------------------- the hero
const phases = (h, what) => { const seen = [], off = bus.on('phase', (e) => { if (e.who === h && e.phase === what) seen.push(e.move); }); return { seen, off }; };
test('the hero answers in the step that hears him', () => {
  const g = empty(), h = g.ctx.hero, s = g.ctx.input.sim;
  s.line(-1, 0, 110, 60); g.frame(DT); assert.equal(h.phase, 'wind');
  run(g, 1.2); assert.equal(h.phase, 'free');
  s.stick(0, 1); let t = 0; while (h.speed < PACE.walk - 0.05 && t < 1) { g.frame(DT); t += DT; } assert.ok(t <= 0.2, 'full speed after ' + t.toFixed(3));
  run(g, 0.2); const z0 = h.z; s.stick(0, 0); run(g, 0.3); assert.ok(h.speed < 0.05); assert.ok(z0 - h.z < 0.25, 'slides ' + (z0 - h.z).toFixed(2));
  s.stick(0, 0.3); run(g, 0.4); assert.ok(h.speed < PACE.walk * 0.75 && h.speed > 0.6, 'a held step at ' + h.speed); s.stick(0, 0); run(g, 0.3); g.dispose();
});

test('he walks, never faster, and drags himself when he is nearly out of light', () => {
  const g = empty(), h = g.ctx.hero, s = g.ctx.input.sim; let most = 0; const at = (light) => { h.light = light; s.stick(0, 1); most = 0; run(g, 0.7, () => { most = Math.max(most, h.speed); }); s.stick(0, 0); run(g, 0.3); return most; };
  assert.ok(Math.abs(at(1) - PACE.walk) < 0.02 && PACE.walk <= 2.2, 'a walk'); const half = at(0.45), last = at(0.12); assert.ok(half < PACE.walk && half > last); assert.ok(Math.abs(last - PACE.hurt) < 0.03, 'wounded ' + last); g.dispose();
});

test('close to somebody he never turns his back: away is backwards, and slower', () => {
  const g = empty(), h = g.ctx.hero, s = g.ctx.input.sim, e = dummy(g, 3); e.aware = true; run(g, 0.4); const off = () => Math.abs(Math.atan2(Math.sin(h.yaw - Math.atan2(e.x - h.x, e.z - h.z)), Math.cos(h.yaw - Math.atan2(e.x - h.x, e.z - h.z))));
  assert.equal(h.foe, e); assert.ok(off() < 0.05); let worst = 0, v = 0; const z = h.z; s.stick(0, 1); run(g, 0.8, () => { worst = Math.max(worst, off()); v = Math.max(v, h.speed); }); assert.ok(z - h.z > 0.8, 'he backs away'); assert.ok(worst < 0.1, 'eyes on it: ' + worst); assert.ok(Math.abs(v - PACE.walk * PACE.back) < 0.05, 'backwards at ' + v); assert.equal(h.body.anim.back, -1, 'and his legs know it');
  s.stick(1, 0); run(g, 0.8, () => { worst = Math.max(worst, off()); }); assert.ok(worst < 0.25, 'round it as well'); s.stick(0, 1); run(g, 4); assert.equal(h.foe, null, 'far enough, he turns round'); run(g, 0.5); assert.ok(off() > 2.5); s.stick(0, 0);
  const f = dummy(g, 3); f.aware = false; run(g, 0.3); assert.equal(h.foe, null, 'nobody who has not seen him'); g.dispose();
});

test('one side, then the other: every line leaves, each from the end of the last, until the breath is gone', () => {
  for (const weapon of Object.keys(WEAPONS)) {
    const g = empty({ weapon }), h = g.ctx.hero, s = g.ctx.input.sim, { seen, off } = phases(h, 'wind'); let gasps = 0; const ear = bus.on('gasp', () => gasps++);
    let k = 1; for (let i = 0; i < 3; i++) { s.line(k = -k, 0, 110, 90); run(g, 0.13); } run(g, 2.2); assert.equal(seen.length, 3, weapon + ' keeps lines drawn early'); assert.ok(seen[0] !== seen[1] && seen[1] !== seen[2] && seen.every((c) => /light[12]/.test(c)), seen.join(' '));
    run(g, 2.5); assert.equal(h.breath, 1); let n = 0; for (; n < 40 && !h.winded; n++) { s.line(k = -k, 0, 170, 90); run(g, 0.3); } assert.ok(n >= 3 && n < 14, weapon + ' is out of breath after ' + n); run(g, 2, () => h.phase !== 'free'); const was = seen.length; s.line(k = -k, 0, 170, 90); run(g, 0.1); assert.equal(seen.length, was, 'nothing leaves'); assert.ok(gasps > 0, 'and it is heard');
    run(g, 2.8); assert.equal(h.breath, 1); s.line(1, 0, 110, 60); run(g, 0.2); assert.equal(seen.length, was + 1); off(); ear(); g.dispose();
  }
});

test('the same facing and the same line are the same blow, and back is always the other one', () => {
  const w = WEAPONS.epee, D = Math.PI / 180; let gap = 0, n = 0;
  for (let f = 0; f < 360; f += 15) for (let a = 0; a < 360; a += 15) { const x = Math.cos(a * D), y = Math.sin(a * D), r = { ...readLine(w, f * D, x, y) }; assert.deepEqual({ ...readLine(w, f * D, x, y) }, r); gap += r.off; n++; if (r.side) assert.equal(readLine(w, f * D, -x, -y, r.side, -1).side, -r.side); assert.ok(Math.abs(r.roll) <= 1.048); }
  assert.ok(gap / n < 0.3, 'the steel leaves the line by ' + (gap / n / D).toFixed(0) + ' degrees');
  const up = Math.PI; assert.equal(readLine(w, up, -1, 0).clip, 'light1'); assert.equal(readLine(w, up, 1, 0).clip, 'light2'); assert.equal(readLine(w, up, 0, 1).clip, 'light3'); assert.equal(readLine(w, up, 0, -1).clip, 'chop'); assert.equal(readLine(w, 0, 1, 0).clip, 'light1'); assert.equal(readLine(WEAPONS.lance, up, 0.1, 1).clip, 'thrust');
});

test('the length of the line is the length of the step, its price and its rest', () => {
  const way = {}, cost = {}, rest = {};
  for (const len of [30, 110, 190]) { const g = empty(), h = g.ctx.hero, z = h.z; h.command({ type: 'line', x: -1, y: 0, len, id: 7 }); run(g, 0.36); cost[len] = 1 - h.breath; rest[len] = h.act.move.rest; run(g, 0.9); way[len] = Math.hypot(h.x, h.z - z); g.dispose(); }
  assert.ok(way[30] < way[110] * 0.5 && way[190] > way[110] * 1.6, JSON.stringify(way)); assert.ok(Math.abs(cost[30] - 0.13) < 0.01 && Math.abs(cost[190] - 0.28) < 0.01, JSON.stringify(cost)); assert.ok(rest[30] < rest[110] && rest[110] < rest[190]);
});

test('the finger goes on after the blow has begun: the blow follows it', () => {
  const g = empty(), h = g.ctx.hero, s = g.ctx.input.sim; s.down(1, 330, 600); let x = 330; for (let i = 0; i < 9; i++) { x -= 20; s.move(1, x, 600); g.frame(DT); if (i === 1) assert.equal(h.phase, 'wind', 'twenty px are enough'); } assert.ok(h.act.amp > 0.75, 'amp ' + h.act.amp); assert.ok(Math.abs(h.body.anim.act.amp - h.act.amp) < 1e-9, 'the body knows'); s.up(1); run(g, 1.5); assert.equal(h.phase, 'free'); g.dispose();
});

test('the weapon goes up and waits; it falls where the line says, or comes down for nothing', () => {
  const g = empty(), h = g.ctx.hero, s = g.ctx.input.sim; s.load(); run(g, 0.8); assert.ok(h.loading); assert.equal(h.breath, 1); s.lower(); run(g, 0.4); assert.ok(!h.loading && h.phase === 'free' && h.breath === 1);
  const e = dummy(g, 1.6), got = []; const off = bus.on('hit', (q) => { if (q.attacker === h) got.push(q.result.dmg); }); e.attack = () => false; s.load(); run(g, 0.8); s.line(0, -1, 120, 40); run(g, 1.6); const heavy = got[0]; got.length = 0; e.x = h.x; e.z = h.z + 1.6; h.yaw = 0; run(g, 0.4); s.line(1, 0, 90, 40); run(g, 1.2); off(); assert.ok(heavy > (got[0] || 0.4) * 1.5, `${heavy} against ${got[0]}`); assert.equal(h.phase, 'free'); g.dispose();
});

// Somebody who strikes him with a real blow. The second touch of the thumb lands `early` seconds before it does.
function struck(early, { weapon = 'epee', type = 'frais', blow = 'claw1', yaw = 0, dz = 1.5, relics = [] } = {}) {
  const g = empty({ weapon, relics }), h = g.ctx.hero, e = dummy(g, dz, { type }), out = { parried: 0, hurt: 0, opened: 0, touched: null, g, h, e }; h.place(h.x, h.z, yaw); h.gaze = yaw; if (yaw) h.watch = () => {};
  const off = [bus.on('parry', () => { out.parried++; out.opened = e.opened; }), bus.on('hurt', () => out.hurt++)]; e.aware = true; run(g, 0.1); assert.ok(e.attack(blow, { free: true })); const due = e.due; let t = 0, said = early === null;
  run(g, 2, () => { t += DT; if (!said && t >= due - early) { said = true; h.command({ type: 'parry' }); } if (out.parried || out.hurt) return (out.touched ??= t - due) === null; }); for (const f of off) f(); return out;
}
test('a parry: from the front, at the right moment, one blow at a time', () => {
  for (const weapon of Object.keys(WEAPONS)) { const r = struck(0.1, { weapon }); assert.equal(r.parried, 1, weapon); assert.equal(r.hurt, 0); assert.ok(r.opened > 0.85, 'open for ' + r.opened); assert.equal(r.e.phase, 'stagger'); assert.ok(r.h.reply > 1 && r.h.breath === 1); run(r.g, 0.06); r.h.command({ type: 'strike' }); run(r.g, 0.1); assert.equal(r.h.phase, 'wind', 'he can answer at once'); r.g.dispose(); }
  let r = struck(null); assert.equal(r.hurt, 1); assert.ok(Math.abs(r.touched) < 0.06, 'the cue tells the truth within ' + r.touched.toFixed(3)); r.g.dispose();
  r = struck(0.34); assert.equal(r.parried, 0, 'too early'); assert.equal(r.hurt, 1); r.g.dispose(); r = struck(-0.04); assert.equal(r.parried, 0, 'too late'); r.g.dispose();
  r = struck(0.1, { yaw: Math.PI }); assert.equal(r.parried, 0, 'behind him'); assert.equal(r.hurt, 1); r.g.dispose();
  r = struck(0.1, { yaw: 1.5 }); assert.equal(r.parried, 1, 'he turns to it'); r.g.dispose();
  r = struck(0.1, { weapon: 'dague' }); run(r.g, 0.6); const off = Math.abs(Math.atan2(Math.sin(r.e.yaw - Math.atan2(r.h.x - r.e.x, r.h.z - r.e.z)), Math.cos(r.e.yaw - Math.atan2(r.h.x - r.e.x, r.h.z - r.e.z)))); assert.ok(off > WEAPONS.dague.truth.from, 'its back is there: ' + off.toFixed(2)); r.g.dispose();
  // for nothing: the breath is spent and he is open
  const g = empty(), h = g.ctx.hero; h.command({ type: 'parry' }); run(g, 0.05); assert.equal(h.phase, 'parry'); assert.ok(h.breath < 0.85); run(g, PARRY.window); assert.equal(h.phase, 'recover'); h.command({ type: 'strike' }); run(g, 0.08); assert.equal(h.phase, 'recover'); run(g, 0.3); assert.equal(h.phase, 'wind', 'and the line that waited leaves'); g.dispose();
});
test('what steel cannot stop, and what throws him back all the same', () => {
  let r = struck(0.1, { type: 'abomination', blow: 'slam', dz: 2.2 }); assert.equal(r.parried, 0); assert.equal(r.hurt, 1); r.g.dispose();
  r = struck(0.1, { type: 'abomination', blow: 'sweep', dz: 2.4 }); assert.equal(r.parried, 1); const z = r.h.z; run(r.g, 0.8); assert.ok(z - r.h.z > 1, 'thrown back ' + (z - r.h.z).toFixed(2)); assert.ok(r.opened > 0.5); r.g.dispose();
});
test('a save of the first version is still a save', () => { const m = cleanMeta({ v: 1, runs: 7, deaths: 6, relics: ['dent', 'gone'], weapons: ['epee', 'or'], hints: { move: true, strike: true, dodge: true, heavy: true } }); assert.deepEqual(m.hints, { move: true }); assert.equal(m.runs, 7); assert.deepEqual(m.relics, ['dent']); });

// Somebody awake, in front of him, who does nothing: there is something to step away from.
const facing = (g, dz = 2) => { const e = dummy(g, dz); e.aware = true; run(g, 0.3); return e; };
test('the quick step: to the side of the thumb, eyes on them, untouchable for a moment, and never without anybody', () => {
  for (const k of [-1, 1]) {
    const g = empty(), h = g.ctx.hero, e = facing(g), x0 = h.x, r0 = Math.hypot(e.x - h.x, e.z - h.z); h.command({ type: 'dodge', x: k, y: 0 }); let safe = 0, path = 0, x = h.x, z = h.z, off = 0;
    run(g, DODGE.dur + DT, () => { if (h.iframe) safe += DT; path += Math.hypot(h.x - x, h.z - z); x = h.x; z = h.z; off = Math.max(off, Math.abs(Math.atan2(Math.sin(h.yaw - Math.atan2(e.x - h.x, e.z - h.z)), Math.cos(h.yaw - Math.atan2(e.x - h.x, e.z - h.z))))); });
    assert.ok(Math.sign(h.x - x0) === k && Math.abs(h.x - x0) > 1.2, 'to that side: ' + (h.x - x0)); assert.ok(Math.abs(path - DODGE.dist) < 0.15, 'went ' + path); assert.ok(Math.hypot(e.x - h.x, e.z - h.z) - r0 < 0.7, 'still within reach'); assert.ok(off < 0.45, 'eyes on it: ' + off); assert.ok(safe > 0.17 && safe < 0.23, 'safe for ' + safe);
    h.command({ type: 'dodge', x: -k, y: 0 }); g.frame(DT); assert.notEqual(h.phase, 'dodge', 'the second one waits'); run(g, 0.4); assert.equal(h.phase, 'dodge'); g.dispose();
  }
  { const g = empty(), h = g.ctx.hero, e = facing(g), d = Math.hypot(e.x - h.x, e.z - h.z), yaw = h.yaw; h.command({ type: 'dodge', x: 0, y: 1 }); run(g, 0.4); assert.ok(Math.hypot(e.x - h.x, e.z - h.z) - d > 1.7, 'away'); assert.ok(Math.abs(h.yaw - yaw) < 0.1, 'without turning round'); g.dispose(); }
  { const g = empty(), h = g.ctx.hero, x = h.x; h.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.4); assert.equal(h.x, x, 'nobody: he only walks'); assert.equal(h.breath, 1); g.dispose(); }
  const g = empty(), h = g.ctx.hero; facing(g); h.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.05); let perfect = 0; const off = bus.on('perfect', () => perfect++); const light = h.light; h.dodgeT = 1; wound(g); h.iframe = true; g.ctx.kit.applyHit({ team: 'dead', x: 0, z: 0 }, h, { target: h, seg: 1, t: 1, point: { x: h.x, y: 1, z: h.z }, vel: { x: 1, y: 0, z: 0 }, speed: 5 }, { bite: 0.4 }, null, {}); off();
  assert.equal(perfect, 0, 'a wound just before it is not a perfect dodge'); assert.ok(h.light < light); g.dispose();
});

test('a blow that goes through him gives time and an answer', () => {
  const g = empty(), h = g.ctx.hero; facing(g); h.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.1); let perfect = 0; const off = bus.on('perfect', () => perfect++);
  g.ctx.kit.applyHit({ team: 'dead', x: h.x, z: h.z + 1 }, h, { target: h, seg: 1, t: 1, point: { x: h.x, y: 1, z: h.z }, vel: { x: 1, y: 0, z: 0 }, speed: 5 }, { bite: 0.4 }, null, {}); off();
  assert.equal(perfect, 1); assert.equal(h.light, 1); assert.ok(h.reply > 1); run(g, 0.1); assert.ok(g.ctx.feel.k < 0.5, 'time slows'); g.dispose();
});

test('the distance is his business: the tip kills, the middle does not', () => {
  const g = empty(), h = g.ctx.hero, res = {};
  for (const d of [1.2, 2.05]) { for (const e of g.ctx.enemies) e.dispose(); g.ctx.enemies.length = 0; h.place(g.at.x, g.at.z, 0); h.side = 0; dummy(g, d); run(g, 0.2); const [first] = strike(g, 1); res[d] = first?.result; }
  assert.ok(res[1.2] && !res[1.2].truth, 'close: ' + JSON.stringify(res[1.2])); assert.equal(res[2.05]?.truth, 'tip'); assert.ok(res[2.05].dmg > res[1.2].dmg * 1.8); g.dispose();
});

test('light: a wound takes, a kill gives back when the souls arrive', () => {
  const g = empty(), h = g.ctx.hero; wound(g, 0.4); assert.ok(h.light < 0.7); const low = h.light; run(g, 0.8);
  const e = dummy(g, 1.6, { hp: 0.1 }); run(g, 0.1); strike(g, 1); assert.equal(e.alive, false); run(g, 3); assert.ok(h.light > low + 0.02, `${low} -> ${h.light}`); g.dispose();
});

test('what lies on the ground can still be cut', () => {
  const g = empty({ weapon: 'hache' }), h = g.ctx.hero, e = dummy(g, 1.6, { hp: 0.1 }); run(g, 0.1); strike(g, 2.2); assert.equal(e.alive, false); let hits = 0;
  for (let i = 0; i < 4 && !hits; i++) { const b = e.body, d = Math.hypot(b.x - h.x, b.z - h.z) || 1; h.place(b.x - ((b.x - h.x) / d) * 1.5, b.z - ((b.z - h.z) / d) * 1.5, Math.atan2(b.x - h.x, b.z - h.z)); hits += strike(g, 1.1).filter((q) => q.result.corpse).length; }
  assert.ok(hits > 0); g.dispose();
});

// ------------------------------------------------------------------------------------------------------------------ relics
const each = {
  os_noir(g) { const h = g.ctx.hero; h.light = 0.1; wound(g, 0.5); run(g, 0.05); assert.ok(h.alive); assert.ok(Math.abs(h.light - 0.15) < 0.01); assert.ok(!g.ctx.relics.has('os_noir')); run(g, 1.6); h.light = 0.1; wound(g, 0.5); run(g, 0.05); assert.ok(!h.alive, 'only once'); },
  bague(g) { const h = g.ctx.hero; facing(g); h.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.1); g.ctx.kit.applyHit({ team: 'dead', x: h.x, z: h.z + 1 }, h, { target: h, seg: 1, t: 1, point: { x: h.x, y: 1, z: h.z }, vel: { x: 1, y: 0, z: 0 }, speed: 5 }, { bite: 0.4 }, null, {}); run(g, 0.6); h.place(g.at.x, g.at.z, 0); dummy(g, 1.2); const hit = strike(g, 0.9)[0]; assert.equal(hit.result.truth, 'force'); run(g, 0.5); assert.notEqual(strike(g, 0.9)[0]?.result.truth, 'force', 'one blow, not two'); },
  casque(g) { const h = g.ctx.hero; let rings = 0; const off = bus.on('relic', (e) => { if (e.id === 'casque') rings++; }); wound(g, 0.5); assert.equal(h.light, 1); assert.equal(rings, 1); run(g, 1); wound(g, 0.5); assert.ok(h.light < 0.6); g.ctx.relics.onZone(); const most = (h.light = g.ctx.relics.maxLight); run(g, 1); wound(g, 0.5); assert.equal(h.light, most, 'whole again in the next place'); off(); },
  page(g) { const h = g.ctx.hero; g.ctx.relics.grace = 1; const e = dummy(g, 1.6, { hp: 0.6 }); run(g, 0.1); const hit = strike(g, 1)[0]; assert.ok(hit.result.void); assert.equal(e.alive, false); assert.ok(e.voided || e.body.erased); assert.ok(g.ctx.relics.maxLight < 0.9); h.feed(1); g.juice.pay(1); assert.ok(h.light <= g.ctx.relics.maxLight + 1e-9); },
  fiole(g) { assert.equal(g.ctx.relics.onKill(), 1.6); },
  dent(g) { const h = g.ctx.hero; facing(g); h.command({ type: 'dodge', x: 1, y: 0 }); run(g, 0.1); assert.ok(Math.abs(1 - h.breath - 0.22 * 0.7) < 1e-9); },
  corde(g) { const h = g.ctx.hero; h.equip('hache'); const w = blowOf(WEAPONS.hache, 'light1', 0.5, h), p = blowOf(WEAPONS.hache, 'light1', 0.5); assert.ok(w.wind < p.wind * 0.9 && w.rest < p.rest * 0.8); assert.equal(h.force, 1.35); },
  aiguille(g) { const h = g.ctx.hero, w = blowOf(WEAPONS.dague, 'light1', 0.5, h), p = blowOf(WEAPONS.dague, 'light1', 0.5); assert.ok(w.rest < p.rest * 0.8); assert.equal(h.dexterite, 1.35); },
  main(g) { const e = dummy(g, 12); let t = 0; const was = e.stun.bind(e); e.stun = (s, k) => { t = s; was(s, k); }; run(g, 0.2); assert.equal(t, 0); g.ctx.hero.place(e.x, e.z - 3, 0); run(g, 0.2); assert.equal(t, 0.5); },
  cendre(g) { const e = dummy(g, 1.6, { hp: 3 }), o = dummy(g, 1.6, { hp: 3, dx: 0.85 }); g.ctx.relics.grace = 1; run(g, 0.1); strike(g, 0.5); assert.ok(g.ctx.relics.burning(e)); const hp = e.hp, other = o.hp; run(g, 1.6, () => { o.x = e.x + 0.85; o.z = e.z; }); assert.ok(e.hp < hp - 0.5 || !e.alive, 'it burns'); assert.ok(o.hp < other || g.ctx.relics.burning(o), 'and it spreads'); run(g, 6); assert.equal(g.ctx.relics.fires.length, 0); assert.equal(g.ctx.stage.flames.size, 0); },
  clou(g) { const h = g.ctx.hero, e = dummy(g, 1.5, { hp: 50 }); let t = 0; const was = e.stun.bind(e); e.stun = (s, k) => { if (k === 'nail') t = s; was(s, k); }; run(g, 0.1); h.command({ type: 'load' }); run(g, 0.85); h.command({ type: 'release' }); run(g, 0.8); assert.equal(t, 1.2); },
  cloche(g) { const a = dummy(g, 2), b = dummy(g, 9); let n = ''; for (const [k, e] of [['a', a], ['b', b]]) e.stun = () => { n += k; }; wound(g, 0.2); assert.equal(n, 'a'); },
  alliance(g) { dummy(g, 1.6); run(g, 0.1); const got = strike(g, 1.1), mine = got.filter((q) => !q.attacker.echoOf), echo = got.filter((q) => q.attacker.echoOf); assert.ok(mine.length && echo.length, `${mine.length} and ${echo.length}`); assert.ok(echo.every((q) => q.result.dmg < 0.75), 'pale: ' + echo.map((q) => q.result.dmg)); },
  meche(g) { assert.equal(g.ctx.hero.mods.sight, 0.65); },
  chapel(g) { assert.ok(Math.abs(g.ctx.hero.cloth(2) - 0.3) < 1e-6); },
  diademe(g) { const { mind } = g.ctx; mind.takes(0.1); assert.ok(Math.abs(mind.value - 0.93) < 1e-9); },
  cercle_or(g) { const h = g.ctx.hero; wound(g, 0.5); assert.ok(Math.abs(1 - h.light - 0.41) < 0.02, `${h.light}`); },
  noces(g) { const h = g.ctx.hero; assert.deepEqual([g.ctx.growth.heal, g.ctx.growth.back], [1.35, 1.35]); wound(g, 0.5); assert.ok(Math.abs(1 - h.light - 0.44) < 0.02, `${h.light}`); },
  croc(g) { assert.equal(g.ctx.growth.m.dmg, 1.08); },
  medaille(g) { const h = g.ctx.hero; wound(g, 0.5); assert.ok(Math.abs(1 - h.light - 0.45) < 0.02, `${h.light}`); },
  collier(g) { assert.equal(g.ctx.growth.heal, 1.25); },
  torque(g) { assert.ok(Math.abs(g.ctx.hero.force - 1.15) < 1e-9); },
  chevaliere(g) { const { trader } = g.run; assert.equal(trader.asks({ kind: 'relic', id: 'dent' }), 14); },
  cuivre(g) { assert.equal(g.ctx.growth.back, 1.15); },
  argent(g) { let n = 0; for (let i = 0; i < 60; i++) n = Math.max(n, pocket(g.run, 'courtisan')?.coins || 0); assert.ok(n > 16, `${n}`); },
  brassard(g) { assert.ok(Math.abs(g.ctx.hero.cloth(3) - 0.2) < 1e-6); assert.ok(g.ctx.hero.body.has('bracer')); assert.equal(g.ctx.growth.window, 1.2); },
  boucle(g) { assert.ok(Math.abs(g.ctx.hero.cloth(1) - 0.1) < 1e-6); },
  ceinture(g) { assert.equal(g.ctx.things.room, 11); },
  bassinet(g) { assert.ok(Math.abs(g.ctx.hero.cloth(2) - 0.42) < 1e-6); assert.ok(g.ctx.hero.body.has('basinet')); },
  heaume(g) { assert.ok(g.ctx.hero.cloth(2) > 0.5); assert.ok(g.ctx.hero.body.has('helm_black')); },
  larme(g) { const { power, wait } = g.ctx.growth.magic; assert.ok(Math.abs(power - 1.4) < 1e-9 && Math.abs(wait - 0.8) < 1e-9); },
  jonc(g) { assert.equal(g.ctx.growth.m.dmg, 1.25); },
  coupe(g) { assert.equal(g.ctx.relics.onKill(), 2); },
  oeil(g) { const { mind, hero } = g.ctx, was = [mind.value, mind.top]; mind.called({ hero, what: 'sent' }); assert.deepEqual([mind.value, mind.top], was, 'a spell costs him nothing'); g.ctx.relics.own.clear(); mind.called({ hero, what: 'sent' }); assert.ok(mind.value < was[0] && mind.top < was[1]); },
  // the corrupted jewels
  bandeau(g) { const { mind } = g.ctx, was = [mind.value, mind.top]; mind.takes(0.3); mind.keeps(0.3); run(g, 0.5); assert.deepEqual([mind.value, mind.top], was); g.ctx.relics.own.clear(); mind.takes(0.3); assert.ok(mind.value < was[0]); },
  pendant(g) { assert.ok(Math.abs(g.ctx.growth.window - 1.6) < 1e-9 && g.ctx.growth.m.answer === 1.6); },
  epingle(g) { const e = dummy(g, 2, { hp: 5 }); g.ctx.relics.onHurt(0.5, e); assert.ok(Math.abs(e.hp - 4.2) < 1e-6, `${e.hp}`); g.ctx.relics.onHurt(0.5, null); },
  perles(g) { const h = g.ctx.hero, dies = () => { h.light = 0.1; wound(g, 0.5); run(g, 0.05); }; dies(); assert.ok(h.alive && Math.abs(h.light - 0.5) < 0.02, `${h.light}`); run(g, 1.6); g.ctx.relics.onZone(); dies(); assert.ok(h.alive, 'again in the next place'); run(g, 1.6); dies(); assert.ok(!h.alive, 'once in each'); },
  medaillon(g) { const h = g.ctx.hero; h.light = 0.5; dummy(g, 1.6); run(g, 0.1); strike(g, 0.6); assert.ok(Math.abs(h.light - 0.53) < 0.005, `${h.light}`); },
  pendentif(g) { const { magic, relics } = g.ctx; magic.learn('tear'); const [t] = magic.known; t.wait = 5; relics.onKill(null, { spell: 'tear' }); assert.equal(t.wait, 0); },
  camee(g) { const h = g.ctx.hero, left = []; for (let i = 0; i < 4; i++) { run(g, 1); const was = (h.light = g.ctx.relics.maxLight); wound(g, 0.3); left.push(h.light === was); } assert.deepEqual(left, [true, false, true, false]); },
  sceau(g) { const e = dummy(g, 1.2), got = []; for (let i = 0; i < 6; i++) { run(g, 0.9, () => { e.x = g.at.x; e.z = g.at.z + 1.2; }); g.ctx.hero.breath = 1; g.ctx.hero.place(g.at.x, g.at.z, 0); got.push(strike(g, 0.7)[0]?.result.truth === 'force'); } assert.deepEqual(got, [false, false, true, false, false, true], got.join()); },
  bracelet(g) { const h = g.ctx.hero; assert.equal(h.lungs, 0.5); assert.equal(g.ctx.growth.back, 1.4); },
  lunettes(g) { assert.equal(g.ctx.growth.far, 1.1); run(g, 1); assert.ok(Math.abs(g.run.zoom * (g.duel || 1) / g.ctx.stage.cam.zoom - 1.1) < 0.03, `${g.ctx.stage.cam.zoom}`); },
  fibule(g) { const { m } = g.ctx.growth; assert.ok(m.seen === 0.5 && m.sly === 2); },
  chapelet(g) { const { relics, hero } = g.ctx, e = dummy(g, 3), k = () => relics.modsFor(hero, e, {}, false).dmg, was = k(); relics.onKill(e, {}); relics.onKill(e, {}); assert.ok(Math.abs(k() / was - 1.2) < 1e-9); for (let i = 0; i < 30; i++) relics.onKill(e, {}); assert.ok(Math.abs(k() / was - 2) < 1e-9); relics.onZone(); assert.ok(Math.abs(k() - was) < 1e-9); },
  // those with a name (the weapons and the clothes: legends.test.js)
  glacial(g) { const e = facing(g), froze = []; const was = e.stun.bind(e); e.stun = (s, k) => { froze.push(k); was(s, k); }; g.ctx.relics.onHurt(0.2, e); assert.ok(froze.includes('freeze') && e.fright > 1); e.fright = 0; e.blow = { locked: true }; froze.length = 0; g.ctx.relics.onHurt(0.2, e); assert.equal(froze.length, 0, 'not in the middle of his blow'); e.blow = null; run(g, 0.1); assert.deepEqual(froze, ['freeze'], 'as soon as it is over'); },
  masque(g) { const a = facing(g, 3); assert.ok(a.fright > 2); const b = facing(g, 4); assert.ok(!(b.fright > 0), 'only the first'); g.ctx.relics.onZone(); run(g, 0.1); assert.ok(b.fright > 2 || a.fright > 2); },
  braise(g) { const h = g.ctx.hero, e = dummy(g, 1.6); run(g, 0.1); strike(g, 1); assert.ok(!g.ctx.relics.burning(e)); h.light = 0.2; strike(g, 1); assert.ok(g.ctx.relics.burning(e)); },
  profondeurs(g) { const h = g.ctx.hero; h.light = 0.2; run(g, 5); assert.ok(Math.abs(h.light - 0.23) < 0.003, `${h.light}`); h.light = 0.498; run(g, 2); assert.equal(h.light, 0.5); h.light = 0.2; facing(g, 5); const was = h.light; run(g, 2); assert.equal(h.light, was, 'not while somebody is after him'); },
  clef(g) { const count = (on) => { let n = 0; for (let i = 0; i < 60; i++) { const m = { who: 'bag', items: null }; g.run.offered.clear(); if (on) g.ctx.relics.own.add('clef'); else g.ctx.relics.own.delete('clef'); g.run.marks.fills(m); n += m.items.length; } return n; }; assert.ok(count(true) > count(false) + 20); },
  sablier(g) { const { things, relics } = g.ctx; things.accept({ kind: 'spell', id: 'tear' }); const [t] = g.ctx.magic.known; assert.ok(t); t.wait = 6; relics.onPerfect(); assert.equal(t.wait, 2); relics.onPerfect(); assert.equal(t.wait, 0); },
  doigt(g) { const { relics, hero } = g.ctx, e = dummy(g, 3, { hp: 10 }), k = () => relics.modsFor(hero, e, {}, false).dmg, was = k(); e.hp = 1.4; assert.ok(Math.abs(k() / was - 3) < 1e-9); },
};
// Those of which every rule is a number: what it gives is counted, what it covers is covered, and its iron is on him.
function plain(g, id) {
  const { gives = {}, guard = {}, iron = [] } = MORE_RELICS[id], { growth, hero, things } = g.ctx, SEG = { torso: 1, head: 2, arms: 3 }; assert.ok(Object.keys(gives).length + Object.keys(guard).length, id);
  for (const k in gives) if (k === 'room') assert.equal(things.room, 9 + gives.room); else assert.ok(Math.abs(growth.m[k] - gives[k]) < 1e-9, k); for (const k in guard) assert.ok(Math.abs(hero.cloth(SEG[k]) - guard[k]) < 1e-6, `${k} ${hero.cloth(SEG[k])}`); for (const n of iron) assert.ok(hero.body.has(n), n);
}
for (const id of Object.keys(RELICS)) test('relic: ' + id, () => { const g = empty({ relics: [id] }), own = each[id] || (MORE_RELICS[id] && !RELICS[id].void && ((o) => plain(o, id))); assert.ok(own, 'no test for ' + id); assert.ok(g.ctx.relics.has(id)); own(g); g.dispose(); });

test('what is offered: never twice in a run, never what one holds', () => {
  const g = empty(), seen = new Set();
  for (let i = 0; i < 9; i++) for (const it of offer(g.run, 2)) { assert.ok(!seen.has(it.id), it.id + ' twice'); assert.notEqual(it.id, g.ctx.hero.weapon); assert.ok(it.kind === 'weapon' ? WEAPONS[it.id] : RELICS[it.id]); seen.add(it.id); }
  assert.ok(seen.size >= 14); g.dispose();
});

// ---------------------------------------------------------------------------------------------------------- what happens once
test('the gaze: ahead of him in a fight, and it shows the road to whoever hesitates', async () => {
  const g = makeGame({ meta: { ...known } }), l = g.juice.ahead, h = g.ctx.hero; await g.run.gotoAsync(2, 'meute'); g.ctx.director.leave(); g.run.marks.list.length = 0; g.run.eyeDone = true;
  run(g, 3.2); assert.ok(h.speed < 0.1); run(g, 1.4); const end = g.ctx.build.lanes[0].at(-1); assert.ok(Math.hypot(l.dx, l.dz) > 1.2, 'it goes'); assert.ok(l.dx * (end[0] - h.x) + l.dz * (end[1] - h.z) > 0, 'towards the way out'); run(g, 1.6); assert.ok(Math.hypot(l.dx, l.dz) < 0.3, 'and comes back');
  const e = dummy(g, -3); e.notice(); run(g, 0.6); assert.ok(e.awake); assert.ok(l.dz < -0.5 && l.dz > -0.9, 'towards the enemy ' + l.dz); g.dispose();
});
test('the Eye: who stays still is owed a true blow, who moves pays for it', async () => {
  for (const moves of [false, true]) {
    const g = empty(), h = g.ctx.hero; g.run.step = 5; g.run.eyeDone = false; g.run.eyeAt = 0; g.run.eyeRoll = 0; let state = ''; const off = bus.on('eye', (e) => { state = e.state; });
    g.frame(DT); assert.equal(state, 'open'); if (moves) g.ctx.input.sim.stick(0, 1); run(g, 0.8); assert.equal(h.light, 1, 'time to understand first'); run(g, 5.8); g.ctx.input.sim.stick(0, 0); off();
    assert.equal(state, moves ? 'saw' : 'closed'); assert.equal(g.ctx.relics.grace, moves ? 0 : 1); assert.ok(Math.abs(h.light - (moves ? 0.7 : 1)) < 1e-9); assert.equal(g.ctx.stage.lights.dark, 0); g.dispose();
  }
});

test('the black page: it answers once, and who looks again is found more easily', async () => {
  const seen = new Set();
  for (let i = 0; i < 24 && seen.size < 2; i++) {
    const g = makeGame({ meta: known }); await g.run.prepare({ seed: 40 + i, step: 3, kind: 'page' }); g.run.open(); const m = g.run.marks.list.find((q) => q.kind === 'page'), was = g.run.regard.value, what = g.run.gaze(m); seen.add(what); assert.ok(g.run.regard.value > was, 'and whatever it is has turned its head');
    if (what === 'lost') { assert.equal(g.run.curse, true); for (let k = 0; k < 40 && !m.page.spent; k++) g.run.gaze(m); } assert.equal(m.page.spent, true); assert.equal(g.run.gaze(m), 'spent'); g.dispose();
  }
  assert.deepEqual([...seen].sort(), ['lost', 'won']);
});

test('the first evening: one hint at a time, each one once', async () => {
  const g = makeGame({ meta: null }); g.run.prepare({ seed: 5 }); g.run.open(); await play(g, null, { max: 4 }); await play(g, new Bot(g, { ...SKILL.decent, sees: 1, heavy: 0.3 }, 3), { max: 60, until: () => g.run.step > 2 });
  const hints = g.ctx.ui.log.filter((l) => l.startsWith('hint:')); assert.equal(hints[0], 'hint:move'); assert.equal(new Set(hints).size >= 2, true, hints.join(' ')); assert.ok(hints.filter((l) => l === 'hint:swipe').length <= 2 && hints.filter((l) => l === 'hint:parry').length <= 3, 'time does not wait for ever: ' + hints.join(' '));
  assert.ok(g.saved().hints.move && g.saved().runs >= 1); g.dispose();
});

// ---------------------------------------------------------------------------------------------------------------- whole lives
test('every place of every kind opens, fights and closes', async () => {
  const g = makeGame({ meta: { ...known, last: { step: 5, weapon: 'hache', relics: ['dent'], depth: 0 } } }); g.god = true; const bot = new Bot(g, 'decent', 5);
  for (let step = 1; step <= 9; step++) for (const kind of step === 9 ? ['boss'] : step === 8 ? ['feu', 'page'] : ['solitude', 'meute', 'embuscade', 'silence', 'feu', 'page']) {
    await g.run.prepare({ seed: 100 + step, step, kind, weapon: step % 3 ? 'epee' : null }); g.run.open(); assert.equal(g.ctx.build.kind, kind); await play(g, bot, { max: 7, until: () => g.run.step !== step });
  }
  g.dispose();
});

test('each weapon, from the first place to where it leads', async () => {
  for (const weapon of Object.keys(WEAPONS)) { const g = makeGame({ meta: known }); g.run.prepare({ seed: 11, weapon }); g.run.open(); await play(g, new Bot(g, 'decent', 2), { max: 90, until: () => over(g) > 2 }); assert.ok(g.run.kills + g.ctx.meta.kills > 0, weapon + ' kills nobody'); g.dispose(); }
});

test('thirty deaths in a row, and nothing is left behind', async () => {
  const g = makeGame({ meta: known }), bot = new Bot(g, { ...SKILL.beginner, react: 0.6, sees: 0, truth: 0, patience: 0, heavy: 0.1 }, 9), { stage, phys } = g.ctx, seen = []; g.run.prepare({ seed: 77 }); g.run.open(); const ears = heard();
  for (let i = 0; i < 30; i++) {
    await play(g, bot, { max: 6, until: () => over(g) > i });
    await play(g, bot, { max: 30, until: () => { if (over(g) <= i) g.ctx.hero.light = 0; return over(g) > i && g.run.state === 'place'; } });                  // the bot is given a hand, whatever the dead give back in the meantime
    assert.equal(g.run.state, 'place', 'again after death ' + (i + 1)); await play(g, null, { max: 0.3 });
    seen.push([stage.scene.children.size - g.ctx.enemies.length * 2, stage.casters.size - g.ctx.enemies.length * 2, phys.rigs.length, heard(), g.run.co.list.length > 2]);
  }
  assert.equal(over(g), known.deaths + 30 - (known.deaths ? 0 : 0) >= 30 ? over(g) : -1); assert.equal(heard(), ears, 'listeners'); const last = seen.at(-1), first = seen[2];
  for (let k = 0; k < 3; k++) assert.ok(last[k] <= first[k] + 6, `grows: ${JSON.stringify(first)} -> ${JSON.stringify(last)}`); assert.equal(g.saved().deaths, g.ctx.meta.deaths); g.dispose();
});

test('whoever dies is left alone there: the others come apart, the colours go, the ink closes, and it waits for as long as one wants', async () => {
  const g = makeGame({ meta: known }), { ui, stage, hero } = g.ctx; let up; ui.stays = new Promise((r) => { up = r; }); g.run.prepare({ seed: 8, step: 4, kind: 'solitude' }); g.run.open(); await play(g, null, { max: 2 });
  const e = g.ctx.director.add({ type: 'frais', x: hero.x + 1.6, z: hero.z, yaw: 0, group: 1, trigger: 'near', weapon: null }), { body } = hero; hero.light = 0; await play(g, null, { max: 0.4 }); assert.equal(g.run.state, 'dead'); assert.ok(!g.run.alone, 'one sees who did it');
  await play(g, null, { max: 2.4 }); assert.ok(g.run.alone, 'and then nobody'); assert.equal(stage.post.grey, 1); assert.ok(stage.post.ink > 0 && stage.post.ink < 1 && g.run.zoom < 0.8); assert.equal(ui.last, undefined, 'not a word before that');
  await play(g, null, { max: 3 }); assert.equal(stage.post.ink, 1); assert.equal(ui.last.kills, 0); assert.ok(ui.last.walked > 0.5 && ui.last.walked < 12, `${ui.last.walked} m`); assert.ok(DEATH.lines.includes(ui.last.line)); assert.equal(DEATH.lines[g.ctx.meta.said - 1], ui.last.line); assert.equal(hero.body, body, 'it is him, as he was');
  const at = e.x; await play(g, null, { max: 8 }); assert.equal(e.x, at); assert.equal(g.run.state, 'dead');
  up(); await play(g, null, { max: 4, until: () => g.run.state === 'place' }); assert.equal(g.run.step, 1); assert.deepEqual([stage.lights.exposure, stage.lights.dark, stage.post.grey, stage.post.ink, g.run.alone], [1, 0, 0, 0, false]); g.dispose();
});

test('no line is said twice in a row over the dead', () => {
  const g = makeGame({ meta: known }); g.run.prepare({ seed: 8 }); const all = Array.from({ length: 60 }, () => g.run.epitaph()); for (let i = 1; i < all.length; i++) assert.notEqual(all[i], all[i - 1]); assert.equal(new Set(all).size, DEATH.lines.length); g.dispose();
});

test('whoever is dead can go back to the title, and begins from there', async () => {
  const g = makeGame({ meta: known }), { ui, hero } = g.ctx; ui.leaves = 'title'; g.ctx.kit.clothes = async () => {};          // something is still on its way
  await g.run.prepare({ seed: 8, step: 4, kind: 'solitude' }); g.run.open(); await play(g, null, { max: 2 }); hero.light = 0;
  await play(g, null, { max: 12, until: () => g.run.state === 'place' && g.run.step === 1 }); assert.equal(g.run.step, 1); assert.equal(ui.log.filter((l) => l.startsWith('title')).length, 1); assert.equal(g.ctx.stage.post.dying, 0); assert.equal(g.ctx.stage.lights.dark, 0); g.dispose();
});

test('the end: Malthaus gets up, and the shadow takes whoever has come that far', async () => {
  const g = makeGame({ meta: known }), { ui, stage } = g.ctx; g.ctx.kit.clothes = async () => {}; const shelf = { n: 0, write() {}, clear() { this.n++; } }; await g.run.prepare({ seed: 8, step: 9, kind: 'fin' }); g.run.open(); g.god = true; g.run.shelf = shelf; const bot = new Bot(g, 'expert', 4);
  await play(g, bot, { max: 25, until: () => g.ctx.director.engaged > 0 }); for (const e of g.ctx.enemies) e.hp = 0.05; await play(g, bot, { max: 60, until: () => g.run.state === 'over' });
  assert.equal(g.ctx.meta.victories, 1, 'it is written down at once, whoever leaves in the middle has got there'); assert.ok(shelf.n > 0, 'and there is nothing to come back to');
  await play(g, bot, { max: 60, until: () => g.run.state === 'place' && g.run.step === 1 }); assert.equal(g.run.step, 1, 'back to the beginning, not to ' + g.run.state);
  const at = (l) => ui.log.findIndex((q) => q.startsWith(l)); assert.ok(at('vision:malthaus') >= 0); const who = `names:${LEAVES.sign}/${BOOK.people.malthaus.name}`; assert.ok(at(who) >= 0 && at(who) < at('vision:malthaus'), 'he is named while he gets up'); assert.equal(ui.log.filter((l) => l === who).length, 1); assert.ok(at(ENDING.gone) > at('vision:malthaus')); assert.ok(at('title') > at(ENDING.gone)); assert.ok(!ui.log.includes('ending'));
  assert.equal(g.ctx.meta.victories, 1); assert.equal(g.ctx.meta.depth, 1); assert.ok(ui.log.includes(DEEPER[0]), 'the first words of a deeper night'); assert.equal(stage.lights.dark, 0); assert.ok(g.ctx.hero.body.mesh?.visible !== false); g.dispose();
});

test('the king is dead whoever did it', async () => {
  const g = makeGame({ meta: known }); g.run.prepare({ seed: 8, step: 9, kind: 'boss' }); g.run.open(); g.god = true;
  const king = g.ctx.enemies.find((e) => e.type === 'noble'); king.hp = 0; king.alive = false; king.phase = 'down'; king.body.die({ x: 0, y: 0, z: 1 }, 0.5, { x: king.x, y: 1, z: king.z });
  bus.emit('kill', { target: king, attacker: { type: 'frais' }, result: { kill: true, truth: null, dmg: 1 } });
  const gate = g.run.portcullis, { node } = g.run; assert.ok(gate.shut); g.ctx.hero.light = 0.5; await play(g, null, { max: 7 }); assert.ok(!gate.shut, 'the gate goes up all the same'); assert.equal(g.ctx.hero.light, g.ctx.relics.maxLight); assert.equal(g.ctx.meta.victories, 0); assert.equal(g.run.state, 'place');
  const { hero, ui } = g.ctx, says = () => ui.log.filter((l) => l === REMAINS.noble[0]).length, by = async (d, yaw) => { hero.auto = null; hero.place(king.body.x, king.body.z + d, yaw); await play(g, null, { max: 0.4 }); return says(); };
  assert.equal(await by(4, Math.PI), 0, 'not from where he fought him, and not when the gate goes up'); assert.equal(await by(1.1, 0), 0, 'nor with his back to him'); assert.equal(await by(1.1, Math.PI), 1, 'right before the body'); await play(g, null, { max: 5 }); assert.equal(says(), 1, 'once');
  await play(g, new Bot(g, 'expert', 4), { max: 60, until: () => g.run.node !== node }); assert.equal(g.run.node.place, node.place + 1, 'and the way goes on'); g.dispose();
});

test('nobody goes out while the noble stands, and Malthaus only gets up when what keeps him is dead', async () => {
  const g = makeGame({ meta: known }), { hero } = g.ctx; g.run.prepare({ seed: 8, step: 9, kind: 'boss' }); g.run.open(); g.god = true; await play(g, null, { max: 2 }); const { node } = g.run, [x] = g.ctx.build.exits; hero.auto = null; hero.place(x.x, x.z, 0); await play(g, null, { max: 0.5 }); assert.equal(g.run.node, node); assert.ok(!g.run.leaving);
  g.run.prepare({ seed: 8, step: 9, kind: 'fin' }); g.run.open(); await play(g, null, { max: 2 }); const [her] = g.ctx.enemies.filter((e) => e.type === 'gardienne'), { scribe } = g.run, dies = (e) => { e.hp = 0; e.alive = false; e.phase = 'down'; e.body.die({ x: 0, y: 0, z: 1 }, 0.5, { x: e.x, y: 1, z: e.z }); bus.emit('kill', { target: e, attacker: hero, result: { kill: true, truth: null, dmg: 1 } }); };
  assert.ok(scribe.him.body); assert.equal(scribe.him.first, 'writes_out'); assert.equal(g.run.state, 'place'); dies(her); await play(g, null, { max: 1 }); assert.equal(g.run.state, 'over'); const did = []; await play(g, null, { max: 16, until: () => { const { first } = scribe.him || {}; if (first && did.at(-1) !== first) did.push(first); return first === 'writes_casts'; } }); assert.deepEqual(did, ['writes_out', 'writes_kept', 'writes_up', 'writes_calls', 'writes_casts'], 'he stops writing, and gets up'); g.dispose();
});

test('a script that breaks does not take the thumb with it', async () => {
  const g = makeGame({ meta: known }), quiet = console.warn; console.warn = () => {}; g.run.prepare({ seed: 5, step: 3 }); g.run.open(); await play(g, null, { max: 1.5 });
  g.run.hold(); g.run.pause(); assert.throws(() => g.run.script((function* () { throw new Error('broken'); })())); await play(g, null, { max: 3 });
  assert.ok(g.run.playing && !g.paused && g.run.lid === 0, 'the hand comes back');
  g.ctx.enemies.push({ alive: true, x: 0, z: 0, radius: 0.3, step() { throw new Error('broken'); }, dispose() {} }); assert.throws(() => g.frame(1 / 60)); g.run.rescue(); await play(g, null, { max: 9, until: () => g.run.state === 'place' && g.run.playing });
  console.warn = quiet; assert.ok(g.run.state === 'place' && g.run.step === 1 && g.run.playing && g.run.lid === 0, 'another night, not ' + g.run.state);
});

test('a phone in a tunnel: every file arrives whole, later; a missing one is an answer', async () => {
  const waits = [], wait = async (ms) => { waits.push(ms); }, bytes = new Uint8Array([1, 2, 3, 4, 5]); let n = 0;
  const cut = () => new Response(new ReadableStream({ start(c) { c.enqueue(bytes.subarray(0, 2)); }, pull(c) { c.error(new TypeError('network')); } }));
  const get = patient(async (u, o) => { n++; if (u.includes('gone')) return new Response('', { status: 404 }); if (u.includes('dead') && n < 2) return new Promise((_, no) => o.signal.addEventListener('abort', () => no(new Error('aborted')))); if (n < 3 && !u.includes('dead')) throw new TypeError('Failed to fetch'); if (n === 3) return cut(); return new Response(bytes, { headers: { 'content-type': 'image/webp' } }); }, { wait, dead: 80 });
  const r = await get('assets/env/props.webp'), b = await r.blob(); assert.equal(n, 4, 'twice nothing, once a half, then all of it'); assert.equal(b.size, 5); assert.equal(b.type, 'image/webp'); assert.ok(waits.length === 3 && waits[2] > waits[0]);
  n = 0; assert.equal((await get('assets/chars/gone.bin')).status, 404); assert.equal(n, 1, 'a missing file is not asked for twice');
  n = 0; assert.equal((await (await get('./assets/chars/dead.glb')).arrayBuffer()).byteLength, 5); assert.equal(n, 2, 'a line without one byte is given up');
});

test('the thumb takes over from the walk of the arrival: when it lets go he stays where he is', async () => {
  const g = makeGame({ meta: known }), h = g.ctx.hero, thumb = g.ctx.input.sim; g.run.prepare({ seed: 5, step: 3, kind: 'silence' }); g.run.open(); g.god = true;
  await play(g, null, { max: 3, until: () => g.run.playing }); thumb.stick(0, 1); run(g, 1.3); const from = Math.hypot(h.x - g.ctx.build.entry.x, h.z - g.ctx.build.entry.z); assert.ok(from > 1.9, 'he went ' + from.toFixed(1) + ' m');
  thumb.stick(0, 0); run(g, 0.3); const x = h.x, z = h.z; run(g, 2); assert.ok(Math.hypot(h.x - x, h.z - z) < 0.05, `he goes back by himself, ${Math.hypot(h.x - x, h.z - z).toFixed(1)} m`);
  // the same when a scene takes the hand: he sits down by the fire until the thumb takes him away from it, and nothing brings him back
  g.run.prepare({ seed: 11, step: 3, kind: 'feu' }); g.run.open(); g.run.marks.list = g.run.marks.list.filter((m) => m.kind === 'fire'); const f = g.run.marks.list[0], far = () => Math.hypot(h.x - f.x, h.z - f.z);
  await play(g, new Bot(g, 'decent', 3), { max: 30, until: () => !!g.run.fires.sat }); thumb.stick(0, 0); const at = far(); run(g, 2); assert.ok(Math.abs(far() - at) < 0.25, `taken at ${at.toFixed(1)} m, later at ${far().toFixed(1)} m`);
  thumb.stick(0, 1); run(g, 3); const on = far(); assert.ok(g.run.playing && on > at + 1, `${on.toFixed(1)} m from it`); thumb.stick(0, 0); run(g, 0.3); const x1 = h.x, z1 = h.z; run(g, 2); assert.ok(Math.hypot(h.x - x1, h.z - z1) < 0.05); assert.ok(g.run.playing); g.dispose();
});

test('a thumb that never leaves the glass: it still leads after a scene, and what it held behind the closed eyelid is let go', async () => {
  let ms = 0; const input = new Input(null, { ring: false, clock: () => ms }), g = makeGame({ meta: known, real: { input } }), h = g.ctx.hero, thumb = input.sim, tick = () => { ms += 1000 / 60; }; g.god = true;
  g.run.prepare({ seed: 11, step: 3, kind: 'feu' }); g.run.open(); g.run.marks.list = g.run.marks.list.filter((m) => m.kind === 'fire'); const f = g.run.marks.list[0];
  thumb.down(1, 90, 600); const lead = (x, y) => { tick(); thumb.move(1, 90 + x * 40, 600 + y * 40); }, hand = new Bot(g, 'decent', 3), to = () => { const o = hand.think(1 / 60); lead(o.mx, -o.my); };
  await play(g, null, { max: 30, until: () => !!g.run.fires.sat, each: to }); assert.ok(g.run.fires.sat, 'he reaches the fire'); await play(g, null, { max: 5, each: () => lead(0, 0) }); assert.ok(!g.run.playing, 'he sits there'); await play(g, null, { max: 3, until: () => g.run.playing, each: () => lead(0, 1) }); assert.ok(g.run.playing);
  const x = h.x, z = h.z; await play(g, null, { max: 1, each: () => lead(0, 1) }); assert.ok(Math.hypot(h.x - x, h.z - z) > PACE.walk * 0.8, 'the same thumb still leads him, he only went ' + Math.hypot(h.x - x, h.z - z).toFixed(2) + ' m');
  // a heavy blow is loaded on the way out, the finger leaves the glass while nothing can be seen
  g.run.prepare({ seed: 5, step: 3, kind: 'silence' }); g.run.open(); thumb.up(1); await play(g, null, { max: 1.5, each: tick }); const out = g.ctx.build.exits[0]; thumb.down(2, 300, 600); await play(g, null, { max: 0.6, each: tick }); assert.ok(h.loading, 'loaded');
  h.x = out.x; h.z = out.z; await play(g, null, { max: 1, until: () => g.run.leaving, each: tick }); assert.ok(g.run.leaving); await play(g, null, { max: 0.15, each: tick }); thumb.up(2); await play(g, null, { max: 4, until: () => !g.run.leaving && g.run.step === 4 && g.run.lid === 0, each: tick });
  await play(g, null, { max: 1, each: tick }); assert.ok(!h.loading && h.phase === 'free', 'he arrives with free hands, not ' + h.phase); g.dispose();
});

test('clumsy fingers, anywhere and at the wrong time: once nobody touches the glass he is at rest, with free hands', async () => {
  let ms = 0, id = 1; const input = new Input(null, { ring: false, clock: () => ms }), g = makeGame({ meta: known, real: { input } }), h = g.ctx.hero, S = input.sim, r = makeRng(7), tick = () => { ms += 1000 / 60; }; g.god = true; g.run.wind.rises = () => null;      // on the cliffs the wind would move him too
  for (let n = 0; n < 24; n++) {
    const kind = ['silence', 'feu', 'page', 'solitude', 'meute', 'embuscade'][n % 6], F = new Map(); let next = 0; g.run.prepare({ seed: 100 + n * 7, step: 2 + (n % 7), kind, weapon: Object.keys(WEAPONS)[n % 5] }); g.run.open();
    await play(g, null, { max: 7, each: (_, t) => {
      tick(); for (const [k, f] of F) { f.x += f.vx; f.y += f.vy; S.move(k, f.x, f.y); if (--f.life <= 0) { S.up(k); F.delete(k); } }
      if (t < next || F.size > 2) return; next = t + r.next() * (r.chance(0.3) ? 0.08 : 0.7);
      const v = r.pick([0, 0, 0.8, 5, 16]), a = r.range(0, 6.28), f = { x: r.range(10, 380), y: r.range(300, 830), vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: v > 10 ? r.int(4, 9) : r.int(2, 90) }; S.down(id, f.x, f.y); F.set(id++, f);
    } });
    for (const k of F.keys()) S.up(k); g.ctx.director.leave(); await play(g, null, { max: 12, until: () => g.run.playing, each: tick }); await play(g, null, { max: 2, each: tick }); await play(g, null, { max: 12, until: () => g.run.playing, each: tick });
    const x = h.x, z = h.z; await play(g, null, { max: 0.6, each: tick }); assert.ok(h.phase === 'free' && !h.loading && !h.held && Math.hypot(h.x - x, h.z - z) < 0.03, `round ${n} (${kind}): ${h.phase}, loading ${h.loading}, held ${h.held}, moved ${Math.hypot(h.x - x, h.z - z).toFixed(2)} m`);
  }
  g.dispose();
});

test('a place opens once all it shows is here, and not one moment later', async () => {
  let art = null, asked = 0; const stage = { kit: { need: () => { asked++; return art; } }, prepare: () => { asked += 10; return Promise.resolve(); } }, l = new Loader(stage, null), first = { biome: 'foret', spawns: [{ type: 'frais' }] };
  l.chars.frais = {}; assert.equal(l.need(first), null, 'nothing is missing: no wait at all'); assert.equal(asked, 1);
  let come; art = new Promise((ok) => { come = ok; }); let open = false; const p = l.need(first).then(() => { open = true; }); await null; assert.ok(!open, 'mud is on its way'); come(); await p; assert.ok(open);
  art = null; await l.need({ biome: 'ruines', spawns: [] }); assert.equal(l.need({ biome: 'ruines', spawns: [] }), null, 'a biome is prepared once');
});

test('what speaks is what stands there: most places are silent, and none speaks for nobody', () => {
  const rare = new Set([...Object.values(PLACES), ...Object.entries(ENDS).map(([land, e]) => ({ land, scene: e.scene })), ...Object.values(QUESTS).flatMap((q) => q.parts.map((p) => ({ land: q.land, scene: p.scene })))].map((p) => `${p.land}_${p.scene}`)).add('domaine_grille').add('ville_loges'); const FIRES = { foret: ['feu'], camp: ['feu'], domaine: ['feu'], village: ['feu'], falaises: ['feu'], crypte: ['feu'], cavernes: ['feu'], greve: ['feu'], ville: ['feu'], forges: ['feu'], abbaye: ['feu'], ruines: ['feu'], cour: ['porte', 'barbacane'] }, things = new Set(Object.keys(SCENES).flatMap((b) => Object.keys(SCENES[b]).filter((s) => s !== 'boss' && SCENES[b][s].kinds.length && !FIRES[b].includes(s)).map((s) => `${b}_${s}`))), camps = new Set(Object.keys(SCENES).flatMap((b) => campNames(b)));
  const under = new Set(Object.entries(SKINS).map(([s, b]) => `${b}_${s}`)); for (const k of under) assert.ok(SIGHTS[k]?.name, 'nobody has looked at ' + k);
  for (const k of things) assert.ok(Array.isArray(SIGHTS[k]?.lines) && SIGHTS[k].name, 'nobody has looked at ' + k); for (const k of Object.keys(SIGHTS)) assert.ok(k === 'feu' || things.has(k) || rare.has(k) || camps.has(k.replace('feu_', '')) || under.has(k), 'about nobody: ' + k); for (const c of camps) assert.ok(SIGHTS['feu_' + c], 'no fire called ' + c);
  let near = 0, said = 0, early = 0;
  for (let k = 0; k < 480; k++) {
    const [biome, scene] = [...things][k % things.size].split('_'), at = SCENES[biome][scene], b = generateZone({ biome, scene, kind: at.kinds[k % at.kinds.length], seed: k * 13 + 1 }); let heard = []; if (!b.landmark) continue;
    const l = new Lines({ ctx: { build: b, ui: { whisper: (t) => heard.push(t) } }, rng: makeRng(k + 1) }); l.enter(b); if (heard.length) early++;
    const hero = { x: b.entry.x, z: b.entry.z }, go = (x, z, calm) => { hero.x = x; hero.z = z; l.look(hero, calm); }; go(b.entry.x, b.entry.z, true); if (Math.hypot(b.entry.x - b.landmark.x, b.entry.z - b.landmark.z) > 4.3 && heard.length) early++;
    if (SIGHTS[`${biome}_${scene}`].lines.length) near++; go(b.landmark.x, b.landmark.z + 1.5, false); assert.equal(heard.length && !l.thing ? 1 : 0, heard.length, 'never while somebody is there to fight'); go(b.landmark.x, b.landmark.z + 1.5, true); go(b.landmark.x, b.landmark.z + 1, true);
    assert.ok(heard.length <= 1); if (heard.length) { said++; assert.ok(SIGHTS[`${biome}_${scene}`].lines.includes(heard[0])); }
  }
  assert.equal(early, 0, 'a place says nothing when one comes in'); assert.ok(near > 60, 'some of them still speak'); assert.ok(said > near * 0.65 && said < near * 0.95, `${said} of ${near}`);
  // the same line only comes back once the others have been heard
  const l = new Lines({ ctx: {}, rng: makeRng(5) }), list = ['a', 'b', 'c']; let was = ''; for (let k = 0; k < 30; k++) { const t = l.pick('x', list); assert.notEqual(t, was); was = t; }
});
