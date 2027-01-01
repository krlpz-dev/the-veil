// What the Void has done to them: those who have one thing too much (data/twisted.js), and the three it has gone furthest with. Slow, strong, and each of them has a way of being beaten.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { J } from '../src/anim/skeleton.js';
import { shaped } from '../src/anim/grow.js';
import { allChars, field, makeGame } from './harness.js';
import { ENEMIES } from '../src/data/enemies.js';
import { TWISTS, howMany, twisted, twists } from '../src/data/twisted.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { generateZone } from '../src/world/generate.js';
import { LANDS } from '../src/data/biomes.js';

const DT = 1 / 60, THREE = ['masse', 'jumeaux', 'multiple'], known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function alone(o, z = -2) {
  const zone = (node) => { const b = field(26)(node); b.spawns.push({ x: 0, z, yaw: 0, trigger: 'hunt', nid: 1, group: 's', ...o }); return b; };
  const g = makeGame({ meta: known, real: { generateZone: zone } }); g.run.prepare({ seed: 5, step: 7, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.left = true;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); g.god = true; run(g, 0.3); return { g, h, e: g.ctx.enemies[0] };
}

test('few of them at first, nearly all of them in the end, and the same ones on every phone', () => {
  const share = (c) => { let n = 0; for (let i = 0; i < 2000; i++) if (twisted('frais', i * 0.37, i * 0.11, c, 7)) n++; return n / 2000; };
  let last = 0; for (const c of [0, 0.1, 0.4, 0.8, 1.2]) { const s = share(c); assert.ok(Math.abs(s - howMany(c)) < 0.04, `${c}: ${s}`); assert.ok(s > last); last = s; } assert.ok(share(0) < 0.08 && last > 0.8 && last < 0.95);
  assert.equal(twisted('ancien', 1, 2, 1, 7), null); assert.equal(twisted('frais', 1, 2, 1, 7), twisted('frais', 1, 2, 1, 7)); for (let i = 0; i < 400; i++) assert.ok(!/tiers|crane|jambe/.test(twisted('frais', i, 0, 0, 3) || ''));
  const crowd = twists(Array.from({ length: 40 }, (_, i) => ({ type: ['frais', 'frais_f', 'gueux'][i % 3], x: i, z: 0 })), 1, 5); assert.ok(new Set(crowd.filter((s) => s.twist).map((s) => s.type + s.twist)).size <= 3);
});

test('whoever has something too much still stands, walks and strikes', () => {
  const chars = allChars(); for (const how of TWISTS) for (const c of ['frais', 'frais_f', 'gueux']) { const a = shaped(chars[c], how, chars); assert.ok(a.skel.bindPos.every(Number.isFinite), how + c); }
  for (const twist of TWISTS) { const { g, e } = alone({ type: 'frais', twist }), hits = []; const off = bus.on('phase', (p) => p.who === e && hits.push(p.phase)); run(g, 7); off(); const low = Math.min(...['LeftToeBase', 'RightToeBase'].map((n) => e.body.pos[J[n] * 3 + 1])); assert.ok(low > -0.08 && low < 0.2, `${twist}: ${low}`); assert.ok(hits.includes('hit'), twist); g.dispose?.(); }
});

test('the three of them are slow and taller than others, and what they miss costs them', () => {
  for (const type of THREE) { const d = ENEMIES[type]; assert.ok(d.slow && d.run <= 1.65 && d.height >= 2 && d.hp >= 2.5, type); assert.ok(Math.max(...Object.values(d.blows).map((b) => b.bite)) >= 0.6, type); assert.ok(d.topples || d.yields || type === 'multiple', type); }
  const { g, h, e } = alone({ type: 'masse' }, -1.6); let fell = 0; run(g, 40, () => { if (e.blow?.stage === 'hit') { h.place(e.x + 6, e.z, Math.PI); h.safe = 0.3; } if (e.felled || e.body.tumble) fell++; return fell < 5; }); assert.ok(fell, 'he goes down with his arm'); g.dispose?.();
  for (const type of ['jumeaux']) { const q = alone({ type }, -1.6); let open = 0; run(q.g, 30, () => { if (q.e.blow?.stage === 'hit') q.h.place(q.e.x + 5, q.e.z, Math.PI); if (q.e.opened > 0) open++; return open < 5; }); assert.ok(open, type); q.g.dispose?.(); }
});

test('the further on, the more of them, and nobody meets them too early', () => {
  const count = (place, climb) => { const n = { odd: 0, twisted: 0, plain: 0 }; for (let i = 0; i < 90; i++) for (const s of generateZone({ biome: LANDS[i % LANDS.length], kind: ['solitude', 'meute', 'embuscade'][i % 3], seed: 300 + i * 17, step: Math.min(9, place), place, climb }).spawns) { if (THREE.includes(s.type)) n.odd++; if (/^(frais|frais_f|gueux)$/.test(s.type)) n[s.twist ? 'twisted' : 'plain']++; } return n; };
  const a = count(2, 0), b = count(9, 0.35), c = count(18, 1.1); assert.equal(a.odd, 0); assert.ok(b.odd > 3 && c.odd > b.odd, `${b.odd} ${c.odd}`); const s = (n) => n.twisted / (n.twisted + n.plain); assert.ok(s(a) < 0.12 && s(b) > 0.2 && s(c) > 0.6, [a, b, c].map(s).join());
});

test('the one who begs is cut off at the waist, and the other goes down on his knees', () => {
  const { g, h, e } = alone({ type: 'jumeaux' }, -1.5), cuts = () => g.ctx.kit.applyHit(h, e, { target: e, seg: 4, point: { x: e.x, y: 1.3, z: e.z }, vel: { x: 6, y: 0, z: -3 }, speed: 7, order: 0, t: 0.5, edge: 'blade', strike: null }, { name: 'light1', dmg: 0.01, sever: 2, stop: 0.05 }, h.weaponDef, {});
  cuts(); assert.ok(e.hasL, 'he holds on as long as they have their strength'); run(g, 1); e.hp = e.maxHp * 0.6; cuts(); run(g, 0.3);
  assert.ok(!e.hasL && e.alive, 'the second is gone'); assert.ok(e.hold > 0.5, 'on his knees'); g.dispose?.();
});

test('the one who has five arms: he throws himself, comes round a little between two blows, and falls with the last one', () => {
  const { g, h, e } = alone({ type: 'multiple' }, -4), rows = [], seen = { renverse: 0, croule: 0 }; let row = [], spent = 0, was = '', yaw = null, most = 0, hurt = 0, side = true; const diff = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const off = bus.on('phase', (p) => { if (p.who === e && p.phase === 'wind') { row.push(e.blow.name); if (/pleut|rafle/.test(e.blow.name)) { if (yaw !== null) most = Math.max(most, diff(e.yaw, yaw)); yaw = e.yaw; } else yaw = null; } });
  run(g, 160, () => {
    const s = e.brain.state, b = e.blow; h.safe = b?.name === 'renverse' ? 0 : 1; if (s === 'spentout') { spent += DT; assert.ok(e.opened > 0 && !b); }
    // half of the time he is kept beside him, and a little behind; the other half in front of him
    if (b && b.stage === 'wind' && !b.locked && b.name !== 'elan') { const k = side ? Math.PI * 0.8 : 0; if (b.name !== 'renverse') h.place(e.x + Math.sin(e.yaw + k) * 2, e.z + Math.cos(e.yaw + k) * 2, 0); } if (b?.name === 'renverse' && h.phase === 'stagger') hurt++;
    if (s !== was && was === 'spentout') { rows.push([row, spent]); row = []; spent = 0; side = !side; } was = s; return rows.length < 7;
  }); off();
  assert.equal(rows.length, 7); rows.shift();                      // the first one had already begun
  for (const [l, t] of rows) { assert.ok(l.length >= 5 && l.length <= 7, l.join()); assert.equal(l[0], 'elan'); seen[l.at(-1)]++; for (let i = 1; i < l.length; i++) assert.notEqual(l[i], l[i - 1]); assert.ok(t > 3.3 && t < 4.3, `${t}`); }
  assert.ok(seen.renverse >= 2 && seen.croule >= 2, JSON.stringify(seen)); assert.ok(most > 0.2 && most < 0.9, `he comes round by ${most}`); assert.ok(hurt, 'what falls behind him hurts'); g.dispose?.();
});
