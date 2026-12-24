import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import SCENES from '../src/data/scenes.json' with { type: 'json' };
import { PLACES as RARE } from '../src/data/seldom.js';
import { BEHIND, HERALDS, RESTS, VIEWS, painted } from '../src/data/views.js';
import { PAINTED } from '../src/game/lake.js';
import { ENEMIES } from '../src/data/enemies.js';
import { LANDS } from '../src/data/biomes.js';
import { SCENES as PLACES } from '../src/world/scenes.js';
import { Views } from '../src/game/views.js';

const file = (n) => existsSync(new URL(`../public/assets/ui/${n}.webp`, import.meta.url));

// Only what it reads of the game.
function world({ biome = 'foret', kind = 'solitude', spawns = [], place = 4, net = null, seen = [], due = true } = {}) {
  const heard = {}, shown = [], ctx = {
    bus: { on: (n, f) => { (heard[n] ||= []).push(f); return () => { heard[n] = heard[n].filter((g) => g !== f); }; } }, build: { biome, kind, spawns }, node: { place }, meta: { views: seen, road: { n: 9, view: due ? 0 : 10, meet: 0, met: [], lives: { first: 1 } } }, enemies: [], net, hero: { alive: true, phase: 'free', light: 1 },
    ui: { busy: false, brings: async () => ({}) }, director: { engaged: 0, crowd: 0, holders: [], kills: 0, visible: () => true, masked: () => false }, mind: {}, kit: {},
  };
  const run = { ctx, state: 'place', playing: true, g: {}, co: {}, script() {} }, v = new Views(run); v.rng.chance = () => true; v.shows = (id) => { v.here = true; v.since = 0; v.shown.add(id); shown.push(id); };
  return { ctx, v, shown, says: (n, e = {}) => (heard[n] || []).forEach((f) => f(e)), async waits(s) { await new Promise((ok) => { setTimeout(ok, 0); }); for (let t = 0; t < s; t += 0.1) v.update(0.1); } };
}

test('every view is painted, and stands somewhere it can happen', () => {
  const whens = new Set(['land', 'scene', 'meets', 'hunt', 'learnt', 'rift', 'after']);
  for (const [id, v] of Object.entries(VIEWS)) {
    assert.ok(whens.has(v.when), id); assert.ok(painted(id), `${id} is not painted`); for (const a of v.art) assert.ok(file(`scene_${a}`) && file(`scene_${a}_map`), a);
    for (const l of [...(v.lands || []), ...(v.from || [])]) assert.ok(LANDS.includes(l), `${id}: ${l}`); for (const w of v.who || []) assert.ok(ENEMIES[w], `${id}: ${w}`); assert.equal(v.when === 'meets', !!v.who, id);
    assert.equal(v.when === 'scene', !!v.scenes, id); for (const k of v.scenes || []) { const [l, n] = k.split('_'); assert.ok(PLACES[l]?.[n], `${id}: ${k}`); }
  }
  const used = new Set([...Object.values(VIEWS).flatMap((v) => v.art), ...PAINTED, 'dame_dague', ...Object.values(HERALDS)]); for (const n of RESTS) { assert.ok(!used.has(n), n); assert.ok(file(`scene_${n}`) && SCENES[n], n); used.add(n); } for (const [n, d] of Object.entries(SCENES)) if (d.travel && n !== 'nave' && n !== 'crypte' && !n.startsWith('scholars')) assert.ok(used.has(n), `${n} is never shown`);
});

test('he comes into another country and sees it once, one view in one place', async () => {
  const w = world({ biome: 'village' }); w.v.since = 99; w.v.enter(w.ctx.build); await w.waits(40); assert.equal(w.shown.length, 1); assert.equal(VIEWS[w.shown[0]].when, 'land');
  w.says('rift', { what: 'open' }); await w.waits(60); assert.equal(w.shown.length, 1);
});

test('nothing before it is time, and nothing where somebody waits beside the way', async () => {
  for (const o of [{ due: false }, { marks: { meet: {} } }, { marks: { trader: {} } }]) { const w = world(o); w.ctx.build.marks = o.marks; w.v.since = 99; w.v.enter(w.ctx.build); await w.waits(40); w.v.since = 99; w.says('rift', { what: 'open' }); await w.waits(9); assert.equal(w.shown.length, 0, JSON.stringify(o)); }
});

test('what a place is about shows itself when he comes near, once nobody is after him, and nowhere else', async () => {
  const comes = async (scene, x, engaged = 0) => { const w = world({ biome: 'ruines' }); Object.assign(w.ctx.build, { scene, landmark: { x: 0, z: -20 } }); Object.assign(w.ctx.hero, { x, z: -20 }); w.v.land = 'ruines'; w.v.enter(w.ctx.build); w.v.since = 99; w.ctx.director.engaged = engaged; await w.waits(3); return w; };
  assert.deepEqual((await comes('crypte', 3)).shown, ['gisants']); assert.deepEqual((await comes('crypte', 12)).shown, []); assert.deepEqual((await comes('escalier', 3)).shown, []);
  const w = await comes('crypte', 3, 1); assert.deepEqual(w.shown, []); w.ctx.director.engaged = 0; await w.waits(1); assert.deepEqual(w.shown, ['gisants']);
});

test('not the same one twice in a life, those he has never seen come first, and the others after a long time only', async () => {
  const all = Object.keys(VIEWS).filter((id) => VIEWS[id].when === 'hunt'), hunts = async (w, n) => { for (let i = 0; i < n; i++) { w.v.enter(w.ctx.build); w.v.since = 99; w.says('hunt', { state: 'sign' }); await w.waits(3); } return w.shown; };
  const was = (o) => ({ runs: 30, road: { n: 9, view: 0, meet: 0, met: [], lives: { first: 1, ...Object.fromEntries(Object.entries(o).map(([id, n]) => ['view.' + id, n])) } } }), rest = all.slice(1);
  const w = world({ kind: 'silence', seen: rest }); Object.assign(w.ctx.meta, was(Object.fromEntries(rest.map((id) => [id, 25])))); assert.deepEqual(await hunts(w, all.length + 2), [all[0]]);
  const h = world({ kind: 'silence', seen: all }); Object.assign(h.ctx.meta, was(Object.fromEntries(all.map((id, i) => [id, i ? 20 : 19])))); assert.deepEqual(await hunts(h, 3), [all[0]]);
});

test('a landscape waits until nobody is after him, and never comes while somebody holds him', async () => {
  const w = world(); w.v.enter(w.ctx.build); w.v.since = 99; w.v.wish = null; w.v.asks('learnt'); w.ctx.director.engaged = 1; await w.waits(5); assert.equal(w.shown.length, 0); w.ctx.director.engaged = 0; w.ctx.director.holders = [1]; await w.waits(1); assert.equal(w.shown.length, 0); w.ctx.director.holders = []; await w.waits(1); assert.equal(w.shown.length, 1);
});

test('the first wolf of a life is seen as one, but not when there are several players', async () => {
  for (const net of [null, { busy: true }]) { const w = world({ spawns: [{ type: 'loup' }], net }); w.v.land = 'foret'; w.v.enter(w.ctx.build); w.v.wish = null; w.v.since = 99; w.ctx.enemies = [{ type: 'loup', alive: true, d: 5 }]; w.ctx.director.engaged = 1; await w.waits(1); assert.equal(w.shown.length, net ? 0 : 1); if (!net) assert.ok(VIEWS[w.shown[0]].who.includes('loup')); }
});

test('a place that is an event by itself is announced as soon as he comes in, every time, and nothing else is shown there', async () => {
  for (const [place, art] of Object.entries(HERALDS)) {
    assert.ok(RARE[place], place); assert.ok(file(`scene_${art}`) && file(`scene_${art}_map`), art);
    for (const save of [{}, { road: { n: 0, view: 99, meet: 0, met: [], lives: {} } }]) {
      const w = world({ kind: 'meute' }), seen = []; w.ctx.node.rare = place; w.ctx.node.deep = BEHIND[place]; Object.assign(w.ctx.meta, save); w.v.run.script = () => {}; const opens = w.v.opens; w.v.opens = function (id, v) { seen.push([id, v.art[0]]); return opens.call(this, id, v); };
      w.v.enter(w.ctx.build); await w.waits(0.3); assert.equal(seen.length, 0); await w.waits(60); assert.deepEqual(seen, [[null, art]]); assert.equal(w.shown.length, 0);
    }
    const h = world({ kind: 'meute' }); let n = 0; h.ctx.node.rare = place; h.ctx.node.deep = BEHIND[place]; h.v.run.script = () => n++; h.ctx.director.engaged = 1; h.v.enter(h.ctx.build); await h.waits(20); h.ctx.director.engaged = 0; await h.waits(5); assert.equal(n, 0, 'too late: it has begun');
  }
});
