// He runs when nobody is near: what the thumb does, how fast, how heavy, and when he may not.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { Input } from '../src/core/input.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { PACE, RUN } from '../src/actors/player.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
const field = (node) => ({ seed: 1, biome: 'foret', kind: node.kind, scene: 'field', bounds: { minX: -40, maxX: 40, minZ: -40, maxZ: 40 }, floor: { polys: [[[-40, -40], [40, -40], [40, 40], [-40, 40]]], abyss: false }, splat: { w: 1, h: 1, data: new Uint8Array(4) }, props: [], decals: [], walls: [], arches: [], lights: [], solids: [], entry: { x: 0, z: 0, yaw: 0 }, exits: [], spawns: [], marks: {} });
function alone(weapon = 'epee') {
  const g = makeGame({ meta: known, real: { generateZone: field } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, 0); run(g, 0.7); return g;
}
const come = (g, d) => { const h = g.ctx.hero; g.ctx.director.add({ type: 'frais', x: h.x, z: h.z + d, yaw: Math.PI, group: 7, trigger: 'sight', weapon: null }); const e = g.ctx.enemies.at(-1); e.notice(); return e; };
const goes = (g) => { const s = g.ctx.input.sim; s.stick(0, -1); run(g, 0.4); s.run(); run(g, 1.2); };

// A thumb, without a game: points [x, y, ms]
function thumb(points, hold = 0) { let t = 0; const i = new Input(null, { ring: false, clock: () => t }); points.forEach(([x, y, at], k) => { t = at; if (k) i.sim.move(1, x, y, t); else i.sim.down(1, x, y, t); i.poll(); }); for (let k = 0; k < hold; k += 16) { t += 16; i.poll(); } return { i, at: (x, y, ms) => { t += ms; i.sim.move(1, x, y, t); i.poll(); }, up: () => { i.sim.up(1, t); i.poll(); } }; }
const slide = (x0, y0, x1, y1, ms, from = 0) => Array.from({ length: Math.ceil(ms / 16) + 1 }, (_, k) => { const u = Math.min(1, (k * 16) / ms); return [x0 + (x1 - x0) * u, y0 + (y1 - y0) * u, from + k * 16]; });

test('the thumb: a push past the edge of the stick, and nothing less', () => {
  assert.equal(thumb(slide(100, 600, 100, 540, 160)).i.runs, false, 'as far as the stick goes: he walks');
  assert.equal(thumb(slide(100, 600, 100, 525, 160), 500).i.runs, false, 'a little further, and it rests there');
  assert.equal(thumb(slide(100, 600, 100, 380, 3000)).i.runs, false, 'a thumb that drifts away slowly');
  const w = thumb(slide(100, 600, 100, 480, 260)); assert.equal(w.i.runs, true, 'pushed on'); w.at(112, 478, 200); w.at(125, 485, 200); assert.equal(w.i.runs, true, 'it may lead him elsewhere');
  w.at(125, 512, 60); w.at(125, 520, 60); assert.equal(w.i.runs, false, 'back a little: he walks'); assert.ok(Math.hypot(w.i.move.x, w.i.move.y) > 0.1); w.up(); assert.equal(w.i.move.y, 0);
  const l = thumb([...slide(100, 600, 45, 600, 200), ...slide(45, 600, 5, 600, 100, 216)]); assert.equal(l.i.runs, true, 'to the left, as far as the glass goes'); l.up(); assert.equal(l.i.runs, false);
  for (const [x, y] of [[190, 600], [100, 700], [30, 530]]) assert.equal(thumb(slide(80, 600, x, y, 220)).i.runs, Math.hypot(x - 80, y - 600) > 95, `${x} ${y}`);
});

test('1.76 times his walk, and it takes him a moment', () => {
  const g = alone(), h = g.ctx.hero, s = g.ctx.input.sim; s.stick(0, -1); run(g, 0.5); assert.ok(Math.abs(h.speed - PACE.walk) < 0.02, 'he walks first'); s.run(); const t = run(g, 2, () => h.speed < PACE.walk * RUN.by - 0.02);
  assert.ok(t > 0.35 && t < 0.7, 'all of it after ' + t.toFixed(2)); run(g, 0.5); assert.ok(Math.abs(h.speed - PACE.walk * 1.76) < 0.02, h.speed); assert.ok(h.body.anim.wRun > 0.95); assert.match(h.body.anim.use.run, /^jog_free/); assert.equal(h.breath, 1, 'it costs nothing');
  const z = h.z; s.stick(0, 0); let left = 0; run(g, 1, () => { if (h.speed > 0.05) left += DT; }); assert.ok(left > 0.3 && left < 0.6, 'stops in ' + left.toFixed(2)); const far = Math.abs(h.z - z); assert.ok(far > 0.35 && far < 0.8, 'over ' + far.toFixed(2)); s.stick(0, -1); run(g, 0.6); assert.ok(h.speed < PACE.walk + 0.02, 'and then he walks'); g.dispose();
});

test('he turns wide, and slows down for it', () => {
  const g = alone(), h = g.ctx.hero, s = g.ctx.input.sim; goes(g); const x = h.x; let least = 9, back = 0; s.stick(0, 1); s.run(); run(g, 1.6, () => { least = Math.min(least, h.speed); back = Math.max(back, Math.abs(h.x - x)); });
  assert.ok(least > 1 && least < 2.3, 'down to ' + least.toFixed(2)); assert.ok(back > 0.3, 'round, not on the spot: ' + back.toFixed(2)); assert.ok(h.vz < -2.5, 'and he runs back'); g.dispose();
});

test('somebody comes: he walks, and does not set off again by himself', () => {
  const g = alone(), h = g.ctx.hero, s = g.ctx.input.sim; goes(g); assert.ok(h.rush > 0.95); g.god = true; const e = come(g, 7); run(g, 0.5); assert.ok(h.speed <= PACE.walk + 0.02, h.speed); assert.equal(g.ctx.input.runs, false); s.run(); run(g, 0.3); assert.ok(h.speed <= PACE.walk + 0.02);
  e.hp = 0; g.ctx.enemies.length = 0; run(g, 1); assert.ok(h.speed <= PACE.walk + 0.02, 'not by himself'); s.run(); run(g, 1); assert.ok(h.speed > 2.5); g.dispose();
});

test('a wounded man runs less, one who drags his leg does not', () => {
  const g = alone(), h = g.ctx.hero, s = g.ctx.input.sim; h.light = 0.52; goes(g); assert.ok(h.speed > PACE.walk && h.speed < 2.75, h.speed); assert.ok(Math.abs(h.speed - h.pace * RUN.by) < 0.03); h.light = 0.2; run(g, 1); assert.ok(h.lame && h.speed <= h.pace + 0.02); s.run(); run(g, 0.5); assert.ok(h.speed <= h.pace + 0.02); g.dispose();
});

test('with every weapon his feet stay where they come down and his legs do not break', () => {
  for (const w of ['epee', 'dague', 'hache', 'lance']) {
    const g = alone(w), h = g.ctx.hero; goes(g); let slide = 0, n = 0; const f = h.body.feet.f, was = [null, null];
    run(g, 1.6, () => { for (const k of [0, 1]) { const o = f[k], c = o.down && o.at === 1 ? [o.lx, o.lz] : null; if (c && was[k]) { slide = Math.max(slide, Math.hypot(c[0] - was[k][0], c[1] - was[k][1])); n++; } was[k] = c; } for (const v of h.body.pos) assert.ok(Number.isFinite(v)); });
    assert.ok(n > 20 && slide < 0.02, `${w}: ${slide.toFixed(3)}`); g.dispose();
  }
});

test('one hears him from further away', () => { const g = alone(), { director } = g.ctx; g.ctx.input.sim.stick(0, -1); run(g, 0.8); const walks = director.noise; g.ctx.input.sim.run(); run(g, 1.2); assert.ok(director.noise > walks + 1); g.dispose(); });
