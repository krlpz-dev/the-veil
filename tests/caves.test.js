// The caverns: rock on all sides, water nobody can walk on, a flame before what each place is about, the steps the rock gives back, and the dark where the dead see him late.
import test from 'node:test';
import assert from 'node:assert/strict';
import { BIOMES } from '../src/data/biomes.js';
import { Echoes } from '../src/game/echoes.js';
import { Gloom } from '../src/game/gloom.js';
import { makeWorld, onFloor } from '../src/world/collide.js';
import { generateZone } from '../src/world/generate.js';
import { SCENES, sceneNames } from '../src/world/scenes.js';
import { shore } from '../src/world/shore.js';

const far = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), kindOf = (scene) => SCENES.cavernes[scene].kinds[0];
const place = (scene, s, kind = kindOf(scene)) => generateZone({ biome: 'cavernes', scene, kind, step: 4, budget: 5, seed: (s * 2654435761 + 29) >>> 0, exits: [{ side: 'only', next: 'solitude', to: 'a' }], depth: 0 }, {});
const SEEDS = Array.from({ length: 12 }, (_, i) => i + 1), scenes = Object.keys(SCENES.cavernes).filter((s) => SCENES.cavernes[s].kinds.length);

test('every kind of place has its scenes, and the picture stops at the rock', () => {
  for (const kind of ['solitude', 'meute', 'silence', 'embuscade', 'feu', 'page']) assert.ok(sceneNames('cavernes', kind).length, kind);
  for (const scene of scenes) { const z = place(scene, 3), I = z.inside; assert.equal(z.scene, scene); assert.ok(I && Object.values(I).every(Number.isFinite) && I.x1 - I.x0 > 9, scene); for (const p of [z.entry, ...z.exits]) assert.ok(p.x > I.x0 && p.x < I.x1, scene); }
});

test('there is a flame beside what the place is about, on the side one sees it from', () => {
  for (const scene of scenes) for (const s of SEEDS) {
    const z = place(scene, s), at = z.landmark || z.fire; if (!at) continue;
    const lit = z.lights.filter((l) => far(l, at) < 3.1 && (l.kind === 'moon' || l.kind === 'camp' || l.kind === 'torch' || l.z > at.z - 0.75));
    assert.ok(lit.length || scene === 'fond', `${scene} ${s}: ${JSON.stringify(z.lights.map((l) => [l.kind, +(l.x - at.x).toFixed(1), +(l.z - at.z).toFixed(1)]))}`);
  }
});

test('nobody walks on the water, and nothing that stands is in it', () => {
  for (const scene of ['lac', 'noye', 'fond']) for (const s of SEEDS) {
    const z = place(scene, s), w = makeWorld(z), l = z.lake; assert.ok(l, scene); assert.ok(!onFloor(l.x, l.z, w), `${scene} ${s}`);
    for (const p of z.props) if (!p.y && p.wall === undefined && !/^(steps_dry|planks|corpse_lying_2)$/.test(p.id)) assert.ok(shore(l, p.x, p.z) > -0.15, `${scene} ${s}: ${p.id} ${shore(l, p.x, p.z).toFixed(2)}`);
  }
});

test('he who was thirsty lies with his head to the water, and the steps come down to it', () => {
  for (const s of SEEDS) {
    const z = place('noye', s), l = z.lake, p = z.props.find((q) => q.id === 'corpse_lying_2' && far(q, z.landmark) < 0.05); assert.ok(p, `${s}`); assert.equal(!!p.flip, p.x < l.x, 'his head is on the left of the picture, or on the right when it is turned round'); assert.ok(shore(l, p.x, p.z) < 1.1, `${s}`);
    const f = place('fond', s), q = f.lake.stairs, d = f.props.find((o) => o.id === 'steps_dry'); assert.ok(q && d, `${s}`); assert.ok(far(d, q) < 0.02); assert.ok(f.lake.milk && shore(f.lake, q.x, q.z) < 0 && q.z < f.lake.z, 'their foot is in it, on the far side'); assert.ok(f.lights.some((o) => o.y > 2.5 && Math.abs(o.x - q.x) < 1), 'somebody has put candles up there');
  }
});

// What is needed of a run, and nothing else.
function near(biome, fires = [], world = null) {
  const said = [], on = {}, ctx = { hero: { x: 0, z: 0, yaw: 0, alive: true }, meta: {}, stage: { lights: { fires } }, world, director: { shade: 0, engaged: 0, kit: { lineOfSight: () => world !== 'wall' } }, audio: { play: (name, o) => said.push({ name, ...o }) }, bus: { on: (n, f) => { on[n] = f; return () => {}; } } };
  const run = { ctx, state: 'place', playing: true, g: {}, tried: null, keeps() {} }; return { ctx, run, said, step: (who = ctx.hero, speed = 1.4) => on.foot({ who, speed }), build: { biome, marks: {} } };
}

test('the rock says his steps after him, a little late, and now and then there is one step more', () => {
  const t = near('cavernes'), e = new Echoes(t.run); e.enter(t.build); t.step(); assert.equal(t.said.length, 1); assert.ok(t.said[0].delay > 0.15 && t.said[0].delay < 0.4); assert.ok(Math.hypot(t.said[0].x, t.said[0].z) > 5, 'from further on'); assert.equal(t.said[0].name, BIOMES.cavernes.step);
  t.step({}); assert.equal(t.said.length, 1, 'only his own');
  let more = 0; for (let n = 0; n < 60; n++) { e.rock.left = 0; for (let i = 0; i < 8; i++) { t.step(); e.update(0.45); } const was = t.said.length; for (let i = 0; i < 40; i++) e.update(0.05); more += t.said.length - was; assert.ok(t.said.length - was <= 1); } assert.ok(more > 8 && more < 45, `${more}`);
  for (let i = 0; i < 3; i++) t.step(); const was = t.said.length; e.rock.left = 0; for (let i = 0; i < 40; i++) e.update(0.05); assert.equal(t.said.length, was, 'not after three steps');
  const f = near('foret'), g = new Echoes(f.run); g.enter(f.build); f.step(); assert.equal(f.said.length, 0, 'there is no rock in the forest');
});

test('the dead see him late in the dark, and from further than anywhere beside a flame', () => {
  const fire = { kind: 'torch', pos: { x: 0, y: 1, z: 1 }, radius: 6, on: 1, lit: 1 }, after = (t) => { const g = new Gloom(t.run); g.enter(t.build); for (let i = 0; i < 200; i++) g.update(1 / 30); return t.ctx.director.shade; };
  const dark = after(near('cavernes')), lit = after(near('cavernes', [fire])); assert.ok(dark < 0.6 && lit > 1.15, `${dark} ${lit}`);
  assert.ok(after(near('cavernes', [{ ...fire, pos: { x: 0, y: 1, z: 2.5 } }], 'wall')) < 0.6, 'not through the rock'); assert.ok(after(near('cavernes', [{ ...fire, lit: 0 }])) < 0.6, 'nor when it is out'); assert.equal(after(near('foret', [fire])), 1, 'nowhere else');
});
