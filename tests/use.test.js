// What he drinks, eats and binds round a wound: it takes both his hands and a moment, and somebody may be waiting for that. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, Bot, play, field } from './harness.js';
import { ITEMS } from '../src/data/items.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { ITEMS as WORDS, HINTS } from '../src/data/texts.js';
import { bus } from '../src/core/bus.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
function hurt(id, { light = 0.4, weapon = 'epee' } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: field() } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true;
  const { hero, things } = g.ctx; hero.auto = null; hero.place(0, 0, 0); run(g, 0.7); if (id) { things.accept({ kind: 'item', id }); assert.equal(things.get('quick0').id, id, 'at hand at once'); } hero.light = light; return g;
}
const blow = (g, bite = 0.12) => { const h = g.ctx.hero, from = { team: 'dead', type: 'frais', x: h.x, z: h.z + 1, body: null }; h.safe = 0; h.iframe = false; return g.ctx.kit.applyHit(from, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: -9 }, order: 0 }, { bite }, null, h.mods); };
const heard = (what, fn) => { const got = [], off = bus.on('use', (e) => { if (e.what === what) got.push(e); }); fn(); off?.(); return got; };

test('every remedy has a gesture on his body, a name, and does him good', () => {
  const g = hurt(null), clips = g.ctx.hero.body.anim.clips;
  for (const [id, it] of Object.entries(ITEMS)) { const c = clips.get('use_' + it.how), m = c?.def?.marks; assert.ok(m, id); assert.ok(m.take > 0 && m.take < m.done && m.take < m.gone && Math.max(m.done, m.gone) <= m.end, id); assert.ok(it.light > 0.1 && it.time >= 0.9, id); assert.ok(WORDS[id]?.name && WORDS[id]?.effect, id); }
  assert.ok(HINTS.use && HINTS.search); g.dispose();
});

test('he stands still while he drinks, it is gone when it is down, and not before', () => {
  for (const [id, it] of Object.entries(ITEMS)) {
    const g = hurt(id), { hero, things, input } = g.ctx, x = hero.x, z = hero.z, l0 = hero.light; input.sim.use(0); input.sim.stick(1, 0); run(g, 0.05); assert.equal(hero.phase, 'use', id);
    run(g, it.time - 0.12); assert.equal(hero.phase, 'use'); assert.ok(things.has(id), id + ': still in his hand'); assert.ok(hero.light <= l0 + 1e-9, id); assert.ok(Math.hypot(hero.x - x, hero.z - z) < 0.25, `${id}: ${Math.hypot(hero.x - x, hero.z - z).toFixed(2)} m`);
    run(g, 0.2); assert.ok(!things.has(id), id + ': used up'); run(g, 0.4); assert.equal(hero.phase, 'free'); run(g, 0.7); assert.ok(Math.hypot(hero.x - x, hero.z - z) > 0.3, id + ': he walks again');
    run(g, it.last + 0.3); assert.ok(Math.abs(hero.light - Math.min(1, l0 + it.light)) < 0.02, `${id}: ${hero.light.toFixed(2)}`); assert.equal(hero.cures.length, 0); assert.equal(hero.using, null); g.dispose();
  }
});

test('a blow in the middle of it: the time is lost, not the remedy', () => {
  const g = hurt('flask', { light: 0.9 }), { hero, things, input } = g.ctx, was = hero.light; input.sim.use(0); run(g, 0.8); assert.equal(hero.phase, 'use');
  const broken = heard('broken', () => { blow(g); }); assert.equal(broken.length, 1); assert.ok(hero.alive); assert.equal(hero.phase, 'stagger'); assert.equal(hero.using, null); assert.ok(things.has('flask')); const l = hero.light; assert.ok(l < was);
  run(g, 2.5); assert.ok(hero.light <= l + 1e-6 && things.has('flask'), 'nothing went down'); input.sim.use(0); run(g, 2.2); assert.ok(!things.has('flask') && hero.light > l, 'and he may try again'); g.dispose();
});

test('blows and steps wait until his hands are free, a remedy waits until the blow is over', () => {
  const g = hurt('herbs'), { hero, input, things } = g.ctx; input.sim.use(0); run(g, 0.2); input.sim.line(1, 0, 110); input.sim.parry(); input.sim.load(); run(g, 0.2); assert.equal(hero.phase, 'use', 'nothing interrupts it but pain'); run(g, 2); assert.ok(!things.has('herbs')); run(g, 1);
  things.accept({ kind: 'item', id: 'flask' }); hero.light = 0.3; input.sim.line(-1, 0, 110); run(g, 0.1); assert.notEqual(hero.phase, 'free'); input.sim.use(0); let t = 0; while (hero.phase !== 'use' && t < 1.5) { run(g, DT); t += DT; } assert.ok(t < 0.8 && hero.phase === 'use', `asked early: ${t.toFixed(2)} s`); g.dispose();
});

test('whoever is near knows that both his hands are taken', () => {
  const g = hurt('flask'), { hero, input, director } = g.ctx, e = director.add({ type: 'frais', x: 0, z: 9, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; assert.ok(!e.brain.heroBusy);
  input.sim.use(0); run(g, 0.3); assert.equal(hero.phase, 'use'); assert.ok(e.brain.heroBusy); run(g, 2.4); assert.ok(!e.brain.heroBusy); g.dispose();
});

test('an empty place, a hand that asks twice, the whole of him already lit: nothing breaks', () => {
  const g = hurt('bandage', { light: 1 }), { hero, input, things } = g.ctx; input.sim.use(2); run(g, 0.3); assert.equal(hero.phase, 'free'); input.sim.use(0); input.sim.use(0); run(g, 0.5); input.sim.use(0); run(g, 6); assert.ok(!things.has('bandage')); assert.ok(hero.light <= (g.ctx.relics.maxLight ?? 1) + 1e-9); assert.equal(hero.phase, 'free'); g.dispose();
});

test('dying with it at his lips leaves nothing hanging', () => {
  const g = hurt('flask', { light: 0.05 }), { hero, input } = g.ctx; input.sim.use(0); run(g, 0.7); assert.equal(hero.phase, 'use'); blow(g, 5); run(g, 0.1); assert.ok(!hero.alive); assert.equal(hero.using, null); run(g, 1); assert.equal(hero.using, null); g.dispose();
});

test('a hand that plays drinks when it is hurt and nobody is near', async () => {
  const g = hurt('flask', { light: 0.35 }), bot = new Bot(g, 'decent', 3), { hero, things } = g.ctx; await play(g, bot, { max: 5, until: () => !things.has('flask') }); assert.ok(!things.has('flask')); assert.ok(hero.alive); g.dispose();
});

test('his bag in a fight: he changes what he holds, and cares for himself only outside of it; in the middle of a gesture nothing changes hands', () => {
  const g = hurt('herbs'), { hero, director } = g.ctx, who = g.who(), all = () => [who.near, who.bound, who.sealed]; assert.deepEqual(all(), [false, false, false]);
  const e = director.add({ type: 'frais', x: 0, z: 4, yaw: Math.PI, group: 1, trigger: 'hunt', weapon: null }); e.brain.step = () => {}; run(g, 1, () => !(director.engaged > 0)); assert.deepEqual(all(), [true, false, true]);
  assert.ok(who.use('quick0')); run(g, 0.2); assert.equal(hero.phase, 'use'); assert.deepEqual(all(), [true, true, true]); g.dispose();
});

test('a remedy gives the same each time, taken on the road or while he looks at himself', () => {
  const state = (g) => ({ light: g.ctx.hero.light, eased: g.ctx.hero.eased > 0, mind: g.ctx.mind.value });
  for (const [id, it] of Object.entries(ITEMS)) for (const cup of [false, true]) {
    const got = ['road', 'himself'].map((where) => {
      const g = hurt(id, { light: 0.1 }), { things, wounds, input, mind } = g.ctx; if (cup) things.accept({ kind: 'trinket', id: 'hanap' }); mind.value = 0.2;
      if (where === 'road') { input.sim.use(0); run(g, it.time + it.last + 1); } else { assert.ok(wounds.treats(things.get('quick0')), id); run(g, it.time + it.last + 1); } const s = state(g); g.dispose(); return s;
    });
    assert.ok(Math.abs(got[0].light - got[1].light) < 0.02, `${id}: ${got.map((s) => s.light.toFixed(2))}`); assert.equal(got[0].eased, got[1].eased, id); assert.ok(Math.abs(got[0].mind - got[1].mind) < 0.03, `${id}: ${got.map((s) => s.mind.toFixed(2))}`);
  }
});
