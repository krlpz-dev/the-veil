// Those who wait: the woman behind her window.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { thing } from '../src/game/things.js';
import { MEETS } from '../src/data/meets.js';
import { generateZone } from '../src/world/generate.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const settle = async (g, s = 2, each) => { for (let t = 0; t < s; t += DT) { if (each?.(t) === false) return t; g.frame(DT); await null; } return s; };
// A bare field, and somebody beside the way who has all that goes with him.
const place = (key, side) => (node) => {
  const b = field(26)(node), { near, him = [0, 0], shuts: S } = MEETS[key], x = 1.8, z = -4; b.lanes = [[[0, 24], [0, 0], [0, -24]]];
  b.marks = { meet: { key, x, z, yaw: 0, side, at: { x, z: z + near }, light: 0, him: { x: x + him[0] * side, z: z + him[1] }, ...(S?.id && { door: { id: S.id, x, z: z - S.step, flip: side < 0 } }) } }; b.lights = [{ x, y: 1.2, z: z - 0.3, radius: 4.8, intensity: 1, color: [1, 0.6, 0.3] }]; return b;
};
async function there(key, { side = -1, seed = 5, has = [], net = null } = {}) {
  const g = makeGame({ meta: known, real: { generateZone: place(key, side) } }); for (const id of has) g.ctx.things.accept(thing(id)); g.run.prepare({ seed, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; if (net) g.ctx.net = net;
  for (const id of has) if (!g.ctx.things.has(id)) g.ctx.things.accept(thing(id)); g.ctx.hero.auto = null; g.ctx.hero.place(0, 6, Math.PI); await settle(g, 0.3); return g;
}
const who = (g) => g.run.meets.who, nears = (g) => { const { at } = g.ctx.build.marks.meet; g.ctx.hero.place(at.x, at.z + 0.3, Math.PI); };
// He answers by the names of the answers. What is said to him comes back.
const talks = (g, ...ids) => { const heard = []; g.ctx.ui.answers = async (o) => { let q = o.talk.find((t) => t.id === (o.from || o.talk[0].id)), last = null; for (const id of [...ids, null]) { await null; heard.push(q.id); o.hears(q.id); if (!q.answers.length) return 'heard'; const a = q.answers.find((t) => t.id === id); if (!a) return last; last = a.id; if (a.to === 'end') return last; q = o.talk.find((t) => t.id === a.to); } return last; }; return heard; };
const wire = () => { const said = []; return { said, busy: false, there: [], step() {}, frame() {}, update() {}, dispose() {}, say: (what, m, seat) => what === 'met' && said.push([m.how, m.id, seat]) }; };

test('the window: she looks along the street and raps on the glass, until somebody stands before it', async () => {
  for (const side of [-1, 1]) {
    const g = await there('femme_fenetre', { side }), { audio, stage } = g.ctx; assert.equal(who(g).body.anim.still.name, side > 0 ? 'awaits_out' : 'awaited_out', 'the broken pane is on the side where it is painted'); assert.ok(stage.stood.find((s) => s.id === 'window_front')); assert.ok(stage.stood.find((s) => s.id === 'window_room')); assert.equal(stage.flames.size, 1);
    g.ctx.hero.place(1.8, 1.2, Math.PI); const before = audio.n['stuff knock'] || 0; await settle(g, 9.2); assert.equal((audio.n['stuff knock'] || 0) - before, 2); g.run.meets.mark.asked = true; nears(g); const n = audio.n['stuff knock']; await settle(g, 9.2); assert.equal(audio.n['stuff knock'], n, 'he has come'); g.dispose();
  }
});

test('the window: he says that he is the one she waits for; she gives what she has kept, and puts the light out', async () => {
  const net = wire(), g = await there('femme_fenetre'), { hero, things, stage } = g.ctx, heard = talks(g, 'fenetre1_1', 'fenetre2_1', 'fenetre3_2', 'fenetre6_1'); g.ctx.net = net; const light = { lit: 1 }, given = []; stage.lights.fires = [light]; g.run.marks.offers = function* (l) { given.push(...l.map((t) => t.id)); };
  nears(g); await settle(g, 4); assert.deepEqual(heard, ['fenetre1', 'fenetre2', 'fenetre3', 'fenetre6', 'fenetre_oui']); assert.deepEqual(given, ['coat']); assert.ok(!who(g).here && !who(g).dead && g.run.meets.mark.done); assert.equal(stage.flames.size, 0); assert.equal(light.lit, 0); assert.ok(who(g).gone, 'nobody is there'); assert.deepEqual(net.said.map((q) => q[1]), ['fenetre6', 'fenetre_oui']); assert.equal(g.run.boons.wrong, false); g.run.meets.welcomes(2); assert.deepEqual(net.said.at(-1), ['killed', undefined, 2]); g.ctx.net = null; assert.ok(hero.alive && !things.has('portrait')); g.dispose();
  const h = await there('femme_fenetre'); h.run.meets.told('hears', 'fenetre6', 1); assert.equal(who(h).body.anim.still.name, 'awaited_kept', 'one of the others sees her hand'); h.run.meets.told('hears', 'fenetre_oui', 1); await settle(h, 1); assert.ok(who(h).gone && h.run.meets.mark.done); assert.equal(h.ctx.stage.flames.size, 0); h.dispose();
});

test('the window: he says that he is not; whoever follows him is sent the other way, once', async () => {
  const g = await there('femme_fenetre'), { audio, stage } = g.ctx, { hunt, boons, meets } = g.run, heard = talks(g, 'fenetre1_2', 'fenetre2_2', 'fenetre4_2', 'fenetre6_2'), given = []; g.run.marks.offers = function* (l) { given.push(...l); };
  nears(g); await settle(g, 4); assert.deepEqual(heard, ['fenetre1', 'fenetre2', 'fenetre4', 'fenetre6', 'fenetre_non']); assert.equal(who(g).body.anim.still.name, 'awaited_out'); assert.equal(stage.flames.size, 1, 'another candle'); assert.ok(who(g).here && !meets.mark.done && !given.length); assert.equal(boons.wrong, true);
  g.ctx.hero.place(0, 9, Math.PI); g.run.t = 20; hunt.left = 0.01; const n = audio.n['stuff knock'] || 0; await settle(g, 0.3); assert.equal(hunt.state, 'wait'); assert.ok(hunt.left > 10); assert.ok((audio.n['stuff knock'] || 0) > n, 'one hears them ask'); assert.equal(boons.wrong, false); hunt.left = 0.01; await settle(g, 0.3); assert.equal(hunt.state, 'sign', 'the next ones are not sent away'); g.dispose();
});

test('the window: she knows the small portrait, and it gives more than a lie does', async () => {
  const g = await there('femme_fenetre', { has: ['portrait'] }), given = []; g.run.marks.offers = function* (l) { given.push(...l.map((t) => t.id)); for (const t of l) g.ctx.things.accept(t); }; assert.ok(g.ctx.things.has('portrait')); talks(g, 'shows'); nears(g); await settle(g, 6); assert.ok(!g.ctx.things.has('portrait')); assert.equal(given.length, 2); assert.notEqual(given[0], given[1]); assert.ok(who(g).here, 'she stays at her window'); assert.equal(g.ctx.stage.flames.size, 1); g.dispose();
});

test('the window: steel does not find her', async () => {
  const net = wire(), g = await there('femme_fenetre'), { stage } = g.ctx, me = g.run.meets; g.ctx.net = net; const { x, z } = who(g).body; me.finds({ x, y: 1.3, z, dir: { x: 0, y: 0, z: -1 } }); await settle(g, 1); assert.ok(!who(g).dead && !who(g).here && who(g).gone); assert.equal(stage.flames.size, 0); assert.ok(me.mark.done); assert.equal(net.said.length, 1); me.finds({ x, y: 1.3, z, dir: { x: 0, y: 0, z: -1 } }); assert.equal(net.said.length, 1); g.ctx.net = null; g.dispose();
});

test('the window: its light comes out through the panes, and nobody walks behind the wall', () => {
  let n = 0; for (let i = 0; i < 14; i++) {
    const b = generateZone({ biome: 'village', kind: 'solitude', seed: (i * 2654435761 + 7) >>> 0, meet: 'femme_fenetre', exits: [{ side: 'only', next: 'feu', to: 'a' }], depth: 0 }), m = b.marks.meet; if (!m) continue; n++; const { x, z } = m.door, segs = b.solids.filter((s) => s.type === 'seg' && Math.abs((s.z1 + s.z2) / 2 - z) < 0.25 && Math.min(Math.abs(s.x1 - x), Math.abs(s.x2 - x)) < 0.45); assert.equal(segs.length, 2, 'a wall on both sides of the window'); assert.ok(!segs.some((s) => Math.min(s.x1, s.x2) < x && Math.max(s.x1, s.x2) > x)); assert.ok(b.solids.filter((s) => s.type === 'circle' && s.cast === 0 && s.z < z && s.z > z - 2.6 && Math.abs(s.x - x) < 1.3).length >= 3);
  } assert.ok(n >= 10, `${n}`);
});
