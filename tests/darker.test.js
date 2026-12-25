// The rest of what the pages teach (src/game/darker.js): what each of them does to whoever is there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { bus } from '../src/core/bus.js';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { BONES, SPELLS } from '../src/data/spells.js';
import { SEG } from '../src/anim/skeleton.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s, each) => { for (let t = 0; t < s - 1e-6; t += DT) { if (each?.(t) === false) return t; g.frame(DT); } return s; };
// A bare field, him in the middle of it, looking up the picture, and what he knows.
function empty(...ids) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); for (const id of ids) g.ctx.magic.learn(id); run(g, 0.5); return g;
}
// Somebody who stands there, far metres in front of him. mind: false, and he does nothing at all.
function dead(g, far, { type = 'gueux', side = 0, hp = 50, mind = false, weapon = null } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type, x: h.x + side, z: h.z - far, yaw: 0, group: 1, trigger: 'near', weapon }); if (!mind) { e.brain.step = e.brain.hurt = () => {}; e.suspect = () => false; } e.hp = e.maxHp = hp; run(g, 0.35); return e;
}
const cast = (g, i = 0, s = 0) => { g.ctx.input.sim.cast(i); run(g, s); }, spell = (g, id) => g.ctx.magic.known.find((t) => t.id === id), far = (g, e) => Math.hypot(e.x - g.ctx.hero.x, e.z - g.ctx.hero.z);
const heard = (name) => { const l = [], off = bus.on(name, (e) => l.push(e)); return { l, off }; };
const blow = (g, e, dmg = 0.4) => g.ctx.hero.land({ target: e, seg: SEG.torso, t: 0.5, along: 0.5, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z }, vel: { x: 0, y: 0, z: -8 }, speed: 8, u: 1, weapon: false }, { id: 1, move: { name: 'slash', dmg } }, false);
const burning = (g) => g.ctx.magic.running.filter((r) => r.id === 'burning').map((r) => r.target);

test('every spell has its words, its sign and its bone', async () => {
  const T = await import('../src/data/texts.js'), fs = await import('node:fs'), signs = JSON.parse(fs.readFileSync(new URL('../src/data/glyphs.json', import.meta.url))), things = JSON.parse(fs.readFileSync(new URL('../public/assets/ui/things.json', import.meta.url))).things;
  for (const id in SPELLS) { assert.ok(T.SPELLS[id]?.name && T.SPELLS[id].effect, id); assert.ok(T.BONES['bone_' + id]?.name, id); assert.ok(signs[id]?.length > 2, 'sign of ' + id); assert.ok(things.includes(id) && things.includes('bone_' + id), 'print of ' + id); assert.ok(fs.existsSync(new URL(`../public/assets/ui/large/bone_${id}.webp`, import.meta.url)), 'large print of ' + id); }
});

test('every bone has its words, its two pictures and its shape on the ground', async () => {
  const T = await import('../src/data/texts.js'), fs = await import('node:fs'), at = (p) => new URL('../' + p, import.meta.url), { things } = JSON.parse(fs.readFileSync(at('public/assets/ui/things.json'))), small = fs.readFileSync(at('src/gfx/small.js'), 'utf8');
  for (const id in BONES) { assert.ok(T.BONES[id]?.name && T.BONES[id].effect, id); assert.ok(things.includes(id) && fs.existsSync(at(`public/assets/ui/large/${id}.webp`)), 'pictures of ' + id); assert.ok(small.includes(`  ${id}: () =>`), 'shape of ' + id); }
});

test('Black Flame: whoever his weapon opens goes on burning, for as long as the weapon does', () => {
  const g = empty('flame'), h = g.ctx.hero, e = dead(g, 1.4); cast(g, 0, 0.8); assert.ok(h.brand); blow(g, e); const hp = e.hp; assert.ok(hp < 50); assert.deepEqual(burning(g), [e]); run(g, 1); assert.ok(hp - e.hp > 0.35 && hp - e.hp < 0.55, 'every second: ' + (hp - e.hp));
  run(g, SPELLS.flame.lasts); assert.equal(h.brand, null); assert.equal(burning(g).length, 0); blow(g, e); assert.equal(burning(g).length, 0, 'it is only steel again'); g.dispose();
});

test('the split bone: his weapon burns until he leaves the place, and nothing shorter takes it from him', () => {
  const g = empty('flame'), { things, magic } = g.ctx, h = g.ctx.hero, e = dead(g, 1.4), t = spell(g, 'flame'), got = heard('cast'), brk = () => { const b = things.at.quick0; assert.equal(b?.id, 'bone_split'); assert.ok(g.who().use('quick0')); run(g, 1); return b; };
  things.accept({ kind: 'bone', id: 'bone_split' }); brk(); assert.equal(things.get('quick0'), null, 'it is broken'); assert.ok(h.brand?.stays); run(g, 60, () => { h.safe = 9; }); assert.ok(h.brand?.stays, 'a minute later'); blow(g, e); assert.deepEqual(burning(g), [e]);
  cast(g, 0, 1); assert.equal(t.wait, 0, 'his own spell is not spent on it'); assert.ok(h.brand.stays); things.accept({ kind: 'bone', id: 'bone_split' }); brk(); assert.ok(things.get('quick0'), 'and neither is a second bone'); assert.equal(got.l.at(-1).what, 'deaf');
  h.alive = false; magic.step(DT); assert.equal(h.brand.k, 0); h.alive = true; run(g, 1); assert.ok(h.brand.k > 0.9, 'raised, and it burns again');
  g.run.build({ biome: 'foret', kind: 'silence', seed: 3, step: 4, id: 'x', exits: [{ side: 'only', next: 'solitude', to: null }] }); assert.equal(h.brand, null, 'the next place'); assert.equal(magic.running.length, 0); got.off(); g.dispose();
});

test('Black Pyre: it eats him, goes over to who is close, not to who is far, and he falls by it', () => {
  const g = empty('pyre'), got = heard('kill'), a = dead(g, 4, { hp: 1 }), b = dead(g, 4, { side: 1.2 }), c = dead(g, 9); cast(g, 0, 1.4); assert.ok(burning(g).includes(a) && burning(g).includes(b)); assert.equal(c.hp, 50); run(g, 2); assert.equal(a.alive, false); assert.equal(got.l[0]?.result.spell, 'pyre'); run(g, 9); assert.equal(burning(g).length, 0, 'it goes out'); assert.ok(b.alive && b.hp < 48); got.off(); g.dispose();
});

test('Black Wave: everybody round him is further away, and the heavy ones less', () => {
  const g = empty('wave'), a = dead(g, 1.5), b = dead(g, -2), c = dead(g, 6.5), big = dead(g, 2.4, { type: 'abomination', side: 1.5 }), was = far(g, big); cast(g, 0, 1.2); assert.ok(far(g, a) > 3.6, 'a ' + far(g, a)); assert.ok(far(g, b) > 3.6, 'b ' + far(g, b)); assert.ok(Math.abs(far(g, c) - 6.5) < 0.1); assert.ok(far(g, big) - was > 0.3 && far(g, big) - was < 1.6, 'big ' + (far(g, big) - was)); g.dispose();
});

test('Hollow Step: past whoever stands there, never into him, never through a wall', () => {
  const g = empty('step'), h = g.ctx.hero, e = dead(g, 2.5, { mind: true }); e.notice(); cast(g, 0, 0.32); assert.ok(h.z < -4 && Math.abs(h.x) < 0.3, `${h.x} ${h.z}`); assert.ok(e.astray > 0); g.dispose();
  const k = empty('step'); dead(k, 5); cast(k, 0, 0.32); assert.ok(k.ctx.hero.z < -2 && k.ctx.hero.z > -4.6, 'in front of him: ' + k.ctx.hero.z); k.dispose();
  const w = makeGame({ meta: known, real: { generateZone: (n) => ({ ...field(26)(n), solids: [{ type: 'seg', x1: -9, z1: -2, x2: 9, z2: -2, r: 0.3, h: 3 }] }) } }); w.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); w.run.open(); w.run.setLid(0); w.run.state = 'place'; w.run.playing = true; w.run.hunt.left = Infinity; const q = w.ctx.hero; q.auto = null; q.place(0, 0, Math.PI); w.ctx.magic.learn('step'); run(w, 0.5); cast(w, 0, 0.6); assert.ok(q.z > -1.7, 'the wall is still in front of him: ' + q.z); w.dispose();
});

test('Cold Hand: he is warmer, the other one is slow, and only for a while', () => {
  const g = empty('leech'), h = g.ctx.hero, e = dead(g, 3); h.light = 0.5; h.safe = 99; cast(g, 0, 0.7); assert.ok(e.hp < 50); run(g, 2); assert.ok(e.hp < 49); assert.ok(h.light > 0.6, 'light ' + h.light); run(g, 3); assert.equal(g.ctx.magic.running.length, 0); assert.equal(e.mud, 1); g.dispose();
});

test('Empty Shadow: they go to it, and it tears when one of them is there', () => {
  const g = empty('double'), h = g.ctx.hero, e = dead(g, 4, { mind: true, hp: 9 }); e.notice(); run(g, 0.2); h.safe = 99; cast(g, 0, 0.6); assert.ok(e.astray > 0); h.place(5, 4, Math.PI); const w = g.ctx.magic.running[0]; run(g, 6, () => { h.safe = 9; return !w.torn; }); assert.ok(w.torn > 0, `he has come to it: ${e.x} ${e.z}`); run(g, 0.2); assert.ok(e.hp < 8); assert.equal(e.phase, 'stagger'); run(g, 1); assert.equal(g.ctx.magic.running.length, 0); g.dispose();
});

test('Shared Wound: not for one alone; what opens one of them opens the others, once', () => {
  const g = empty('knot'), a = dead(g, 3), t = spell(g, 'knot'); cast(g, 0, 0.8); assert.equal(t.wait, 0, 'there is nobody to tie him to'); const b = dead(g, 4, { side: 1.5 }), c = dead(g, 9); cast(g, 0, 0.9); assert.ok(t.wait > 0); assert.equal(b.hp, 50); blow(g, a); const lost = 50 - a.hp; assert.ok(lost > 0); assert.ok(Math.abs(50 - b.hp - lost * SPELLS.knot.share) < 0.02, `${lost} ${50 - b.hp}`); assert.equal(c.hp, 50);
  run(g, SPELLS.knot.lasts + 0.5); const hp = b.hp; blow(g, a); assert.equal(b.hp, hp, 'nothing ties them any more'); g.dispose();
});

test('Black Hands: whoever stands there does not come any nearer', () => {
  const g = empty('hands'), h = g.ctx.hero, e = dead(g, 5, { mind: true }); e.notice(); run(g, 0.2); h.safe = 99; cast(g, 0, 1); assert.ok(e.nailed > 0); const x = e.x, z = e.z; run(g, 2); assert.ok(Math.hypot(e.x - x, e.z - z) < 0.25, 'moved ' + Math.hypot(e.x - x, e.z - z)); run(g, 4); assert.ok(far(g, e) < 3.5, 'and then he does'); g.dispose();
});

test('a place he leaves keeps nothing of them', () => {
  const g = empty('flame', 'knot', 'pyre'), h = g.ctx.hero; dead(g, 3); dead(g, 4); for (let i = 0; i < 3; i++) cast(g, i, 1); assert.ok(g.ctx.magic.running.length >= 3); g.ctx.magic.clear(); assert.equal(g.ctx.magic.running.length, 0); assert.equal(h.brand, null); run(g, 0.5); g.dispose();
});
