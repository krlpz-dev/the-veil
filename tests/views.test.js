import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import SCENES from '../src/data/scenes.json' with { type: 'json' };
import { VIEWS, painted } from '../src/data/views.js';
import { ENEMIES } from '../src/data/enemies.js';
import { LANDS } from '../src/data/biomes.js';
import { Views } from '../src/game/views.js';

const file = (n) => existsSync(new URL(`../public/assets/ui/${n}.webp`, import.meta.url));

// Only what it reads of the game.
function world({ biome = 'foret', kind = 'solitude', spawns = [], place = 4, net = null, seen = [], due = true } = {}) {
  const heard = {}, shown = [], ctx = {
    bus: { on: (n, f) => { (heard[n] ||= []).push(f); return () => { heard[n] = heard[n].filter((g) => g !== f); }; } }, build: { biome, kind, spawns }, node: { place }, meta: { views: seen, road: { n: 9, view: due ? 0 : 10, meet: 0, met: [] } }, enemies: [], net, hero: { alive: true, phase: 'free', light: 1 },
    ui: { busy: false, brings: async () => ({}) }, director: { engaged: 0, crowd: 0, holders: [], kills: 0, visible: () => true, masked: () => false }, mind: {}, kit: {},
  };
  const run = { ctx, state: 'place', playing: true, g: {}, co: {}, script() {} }, v = new Views(run); v.rng.chance = () => true; v.shows = (id) => { v.here = true; v.since = 0; v.shown.add(id); shown.push(id); };
  return { ctx, v, shown, says: (n, e = {}) => (heard[n] || []).forEach((f) => f(e)), async waits(s) { await new Promise((ok) => { setTimeout(ok, 0); }); for (let t = 0; t < s; t += 0.1) v.update(0.1); } };
}

test('every view is painted, and stands somewhere it can happen', () => {
  const whens = new Set(['land', 'walk', 'meets', 'crowd', 'hunt', 'learnt', 'rift', 'blade', 'spared', 'after', 'fire', 'lady']);
  for (const [id, v] of Object.entries(VIEWS)) {
    assert.ok(whens.has(v.when), id); assert.ok(painted(id), `${id} is not painted`); for (const a of v.art) assert.ok(file(`scene_${a}`) && file(`scene_${a}_map`), a);
    for (const l of [...(v.lands || []), ...(v.from || [])]) assert.ok(LANDS.includes(l), `${id}: ${l}`); for (const w of v.who || []) assert.ok(ENEMIES[w], `${id}: ${w}`); assert.equal(v.when === 'meets', !!v.who, id);
  }
  const used = new Set(Object.values(VIEWS).flatMap((v) => v.art)); for (const [n, d] of Object.entries(SCENES)) if (d.travel && n !== 'nave' && !n.startsWith('scholars')) assert.ok(used.has(n), `${n} is never shown`);
});

test('he comes into another country and sees it once, one view in one place', async () => {
  const w = world(); w.v.since = 99; w.v.enter(w.ctx.build); await w.waits(40); assert.equal(w.shown.length, 1); assert.equal(VIEWS[w.shown[0]].when, 'land');
  w.says('rift', { what: 'open' }); await w.waits(60); assert.equal(w.shown.length, 1);
});

test('nothing before it is time, and nothing where somebody waits beside the way', async () => {
  for (const o of [{ due: false }, { marks: { meet: {} } }, { marks: { trader: {} } }]) { const w = world(o); w.ctx.build.marks = o.marks; w.v.since = 99; w.v.enter(w.ctx.build); await w.waits(40); w.v.since = 99; w.says('rift', { what: 'open' }); await w.waits(9); assert.equal(w.shown.length, 0, JSON.stringify(o)); }
});

test('not the same one twice in a life, those he has never seen come first, and the others after a long time only', async () => {
  const lady = Object.keys(VIEWS).filter((id) => VIEWS[id].when === 'lady' && (!VIEWS[id].lands || VIEWS[id].lands.includes('foret'))), w = world({ kind: 'silence', seen: lady.slice(1) }); w.ctx.meta.runs = 5; w.ctx.meta.road.lives = Object.fromEntries(lady.slice(1).map((id) => ['view.' + id, 3]));
  for (let i = 0; i < lady.length + 2; i++) { w.v.enter(w.ctx.build); w.v.asks('lady'); await w.waits(3); } assert.deepEqual(w.shown, [lady[0]]);
  const others = Object.keys(VIEWS).filter((id) => !lady.includes(id)).slice(0, 31), h = world({ kind: 'silence', seen: [lady[0], ...others, ...lady.slice(1)] }); h.ctx.meta.runs = 30; h.ctx.meta.road.lives = Object.fromEntries(lady.map((id, i) => ['view.' + id, i ? 20 : 19])); for (let i = 0; i < 3; i++) { h.v.enter(h.ctx.build); h.v.asks('lady'); await h.waits(3); } assert.deepEqual(h.shown, [lady[0]]);
});

test('a landscape waits until nobody is after him, and never comes while somebody holds him', async () => {
  const w = world(); w.v.enter(w.ctx.build); w.v.since = 99; w.v.wish = null; w.v.asks('learnt'); w.ctx.director.engaged = 1; await w.waits(5); assert.equal(w.shown.length, 0); w.ctx.director.engaged = 0; w.ctx.director.holders = [1]; await w.waits(1); assert.equal(w.shown.length, 0); w.ctx.director.holders = []; await w.waits(1); assert.equal(w.shown.length, 1);
});

test('the first wolf of a life is seen as one, but not when there are several players', async () => {
  for (const net of [null, { busy: true }]) { const w = world({ spawns: [{ type: 'loup' }], net }); w.v.land = 'foret'; w.v.enter(w.ctx.build); w.v.wish = null; w.v.since = 99; w.ctx.enemies = [{ type: 'loup', alive: true, d: 5 }]; w.ctx.director.engaged = 1; await w.waits(1); assert.equal(w.shown.length, net ? 0 : 1); if (!net) assert.ok(VIEWS[w.shown[0]].who.includes('loup')); }
});
