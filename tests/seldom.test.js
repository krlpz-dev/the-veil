// Thirty hours of lives, without the fights: how often something rare comes, and whether there is still something new at the end. The figures: src/data/seldom.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as M from '../src/game/meta.js';
import { makeRng } from '../src/core/rng.js';
import { MEETS } from '../src/data/meets.js';
import { SIGNS } from '../src/data/signs.js';
import { VIEWS } from '../src/data/views.js';
import { LIVES, PLACES as EVENTS, longAgo, roadOf } from '../src/data/seldom.js';
import { Views } from '../src/game/views.js';
import { planRun } from '../src/world/plan.js';
import { sceneNames } from '../src/world/scenes.js';

const SECONDS = 72, HOURS = 30, PLACES = Math.round((HOURS * 3600) / SECONDS);      // what somebody takes for a place, all in all. Simulated hands take 42 and look at nothing
const FALLS = 0.09;                                                              // how often he dies in a place: about eleven of them in a life
const WHO = { foret: ['frais', 'frais_f', 'loup', 'sanglier'], village: ['gueux', 'frais', 'geant', 'chien', 'planche'], falaises: ['gueux', 'loup'], ruines: ['enchaine', 'ancien', 'garde', 'longues', 'maudit'], cour: ['garde', 'ancien', 'noble'], crypte: ['frais', 'ancien', 'gueux', 'garde', 'creuseur', 'rampant'], cavernes: ['frais', 'frais_f', 'gueux', 'rampant', 'ancien', 'moignon'], camp: ['gueux', 'bouclier', 'garde', 'archer', 'etendard'], domaine: ['courtisan', 'chien', 'noble'], ville: ['gueux', 'frais', 'chien', 'veilleur'], forges: ['enchaine', 'planche', 'fondeur', 'gueux'], abbaye: ['gueux', 'rampant', 'erudit'], greve: ['ramasseuse', 'frais', 'frais_f', 'gueux', 'ancien'], camp: ['ancien', 'frais', 'archer', 'garde'], domaine: ['frais_f', 'ancien', 'courtisan', 'rabatteur'] };

// The plan, the memory and the paintings are those of the game. What happens in a place is drawn, as often as it does there.
function walks(seed, places = PLACES, meta = M.freshMeta()) {
  const r = makeRng(seed), heard = {}, log = { place: [], meet: [], view: [], sign: [], trader: [] }, ctx = {
    bus: { on: (n, f) => { (heard[n] ||= []).push(f); return () => {}; } }, meta, enemies: [], net: null, hero: { alive: true, phase: 'free', light: 1, x: 0, z: 0 }, mind: {}, kit: {},
    ui: { busy: false }, director: { engaged: 0, crowd: 0, holders: [], kills: 0, visible: () => true, masked: () => false },
  }, run = { ctx, state: 'place', playing: true, g: {}, co: {}, script() {} }, v = new Views(run); let n = 0, life = 0;
  v.brings = (id) => ({ id, ready: true }); v.shows = (id) => { v.here = true; v.wish = null; v.since = 0; v.shown.add(id); log.view.push([n, id, ctx.meta.views.includes(id), ctx.meta.runs]); ctx.meta = M.rests(M.sees(ctx.meta, id)); };
  const says = (k, e = {}) => heard[k].forEach((f) => f(e)), waits = (s) => { for (let t = 0; t < s; t += 0.5) v.update(0.5); };
  while (n < places) {
    const { steps } = planRun(r.int(1, 1e9), ctx.meta, { start: true }), was = log.meet.length; ctx.meta = M.startRun(ctx.meta); v.reset(++life);
    for (let i = 0; i < steps.length && n < places; i++) {
      const node = r.pick(steps[i]), { biome, kind } = node, fights = !/feu|silence|depart/.test(kind), many = /meute|embuscade/.test(kind) ? r.int(3, 6) : fights ? 1 : 0; n++; ctx.node = node; ctx.enemies = Array.from({ length: many }, () => ({ type: r.pick(WHO[biome]), alive: true, d: 5 }));
      ctx.build = { biome, kind, scene: node.scene || r.pick(sceneNames(biome, kind)), landmark: { x: 0, z: 0 }, spawns: ctx.enemies, marks: { ...(node.meet && !node.quest && { meet: {} }), ...(node.trader && { trader: {} }) } }; ctx.meta = M.walks(ctx.meta, !!node.meet && !node.quest); if (node.rare) log.place.push([n, node.rare, ctx.meta.road?.lives?.['place.' + node.rare] !== undefined, ctx.meta.runs]); if (node.rare) ctx.meta = M.keeps(M.keeps(ctx.meta, 'place.' + node.rare), 'first'); v.enter(ctx.build);
      if (node.meet && node.quest) (log.asks ||= new Set()).add(node.meet); else if (node.meet) { log.meet.push([n, node.meet, ctx.meta.road.met.includes(node.meet), ctx.meta.runs]); ctx.meta = M.speaks(ctx.meta, node.meet); } if (node.sign) log.sign.push([n, node.sign]); if (node.trader) log.trader.push([n]);
      waits(15); Object.assign(ctx.director, { engaged: many, crowd: many }); waits(8); if (r.chance(0.2)) { says('hunt', { state: 'sign', pack: [] }); waits(4); } Object.assign(ctx.director, { engaged: 0, crowd: 0, kills: many }); ctx.enemies = [];
      if (many) says('clear'); waits(8); if (r.chance(0.07)) says('rift', { what: 'open' }); if (kind === 'page') says('learnt', { hero: ctx.hero }); waits(8);
      if (r.chance(FALLS)) break;
    }
    assert.ok(log.meet.length - was < 2, 'one stranger in a life'); ctx.meta = { ...ctx.meta, deaths: ctx.meta.deaths + 1 };
  }
  return { log, life, meta: ctx.meta };
}
const news = (l) => l.filter((e) => !e[2]), hours = (n) => (n * SECONDS) / 3600;

test('what is rare is rare, and after thirty hours there is still something he has never seen', () => {
  const N = 24, all = Array.from({ length: N }, (_, i) => walks(i + 1)), mean = (f) => all.reduce((a, w) => a + f(w), 0) / N, strangers = Object.keys(MEETS).length, scenes = Object.keys(EVENTS).length, paintings = Object.keys(VIEWS).length;
  const meet = mean((w) => w.log.meet.length), view = mean((w) => w.log.view.length), late = (k) => mean((w) => news(w.log[k]).filter(([n]) => hours(n) > 20).length), known = (k) => mean((w) => news(w.log[k]).length);
  if (process.env.SAYS) { const at = (k) => [1, 5, 10, 20, 30].map((h) => `${h} h: ${mean((w) => news(w.log[k]).filter(([n]) => hours(n) <= h).length).toFixed(1)}`).join('  '); console.log({ lives: mean((w) => w.life), meet, view, sign: mean((w) => w.log.sign.length), trader: mean((w) => w.log.trader.length), places: mean((w) => w.log.place.length), scenes: at('place'), strangers: at('meet'), paintings: at('view') }); }
  assert.ok(meet > 25 && meet < 55, `${meet} strangers`); assert.ok(view > 25 && view < 70, `${view} paintings`);
  assert.ok(known('meet') < strangers - 1 && known('view') < paintings - 3, 'there is something left'); assert.ok(late('meet') > 1.5 && late('view') > 3, 'and it still comes');
  const event = mean((w) => w.log.place.length); assert.ok(event > 18 && event < 34, `${event} places that are an event`); assert.ok(known('place') < scenes - 2 && late('place') > 1.5, 'and some of those he has not seen either');
  for (const w of all) for (const k of ['place', 'meet', 'view']) { const last = {}; for (const [, id, , run] of w.log[k]) { assert.ok(!(run - last[id] <= LIVES), `${id} in the lives ${last[id]} and ${run}`); last[id] = run; } }
  assert.ok(view / mean((w) => w.life) < 1, 'far less than one painting in a life');
  for (const w of all) { const l = w.log.view.map(([n]) => n); for (let i = 1; i < l.length; i++) assert.ok(l[i] - l[i - 1] >= 5, 'never one after the other'); assert.ok(news(w.log.meet)[0][0] < 40, 'the first of them does not keep him waiting for hours'); }
});

test('nobody and nothing is out of reach for whoever goes on', () => {
  const beside = Object.keys(MEETS).filter((key) => MEETS[key].lands.length), met = new Map(), seen = new Set(), signs = new Set();
  for (let s = 1; s <= 6; s++) { const { log } = walks(s * 31, PLACES * 7); for (const [, key] of log.meet) met.set(key, (met.get(key) || 0) + 1); for (const [, id] of log.view) seen.add(id); for (const [, k] of log.sign) signs.add(k); const had = new Set([...(log.asks || []), ...log.meet.map(([, key]) => key)]); assert.deepEqual(beside.filter((key) => !had.has(key)), [], 'all the strangers, whatever happens'); }
  assert.deepEqual(Object.keys(VIEWS).filter((id) => !seen.has(id)), []); assert.deepEqual([...signs].sort(), Object.keys(SIGNS).filter((k) => !SIGNS[k].needs).sort()); const mean = [...met.values()].reduce((a, b) => a + b) / met.size;
  for (const [key, { dear }] of Object.entries(MEETS)) if (dear) assert.ok(met.get(key) > mean * 1.3, `${key}: ${met.get(key)} times, ${mean} on the average`);
});

test('an older save keeps those he has met, and what is written by hand does no harm', () => {
  const old = M.cleanMeta({ v: 1, runs: 40, deaths: 39, views: ['corbeaux', 'oeil'] }); assert.equal(old.road, null); const road = roadOf(['dague', 'porte'], old.views, 0.1, old.runs); assert.deepEqual(road.met, ['dague', 'porte']); assert.ok(road.meet >= 3 && road.view >= 4); assert.ok(!longAgo({ road, runs: 50 }, 'view.oeil') && longAgo({ road, runs: 51 }, 'view.oeil') && longAgo({ road, runs: 50 }, 'view.oeil', 1) && longAgo({ road, runs: 40 }, 'view.rue'));
  assert.deepEqual(M.cleanMeta({ runs: 3, road: { n: 'x', meet: -4, view: 7.5, met: ['dague', 'nobody', 'dague'] } }).road, { n: 0, meet: 0, view: 7, met: ['dague'], lives: {} }); assert.equal(M.walks(old).road.n, 1); assert.deepEqual(M.recordDeath(M.speaks(M.walks(M.freshMeta(), true), 'porte'), {}).road.met, ['porte'], 'he does not lose it when he dies');
});
