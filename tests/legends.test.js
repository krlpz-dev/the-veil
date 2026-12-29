// The things with a name: what each of them does. And how rare a thing is, whatever it is.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { bus } from '../src/core/bus.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { MORE_ARMS, MORE_RELICS, MORE_WEAR } from '../src/data/armoury.js';
import { CHAPTERS, thingOf } from '../src/data/book.js';
import { ITEMS, LAID, PIECES, TRINKETS, VESSELS } from '../src/data/items.js';
import { often, rankOf } from '../src/data/rank.js';
import { BONES } from '../src/data/spells.js';
import { voidOf } from '../src/data/taint.js';
import * as texts from '../src/data/texts.js';
import EN from '../src/data/texts.en.json' with { type: 'json' };
import FR from '../src/data/texts.fr.json' with { type: 'json' };
import { offer } from '../src/game/loot.js';
import { WEAPONS } from '../src/data/weapons.js';
import { thing } from '../src/game/things.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
const run = (g, s) => { for (let t = 0; t < s - 1e-6; t += DT) g.frame(DT); };
function empty(on = {}, weapon = 'epee') {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const { hero, things } = g.ctx; hero.auto = null; hero.place(0, 0, 0); for (const p in on) things.at[p] = thing(on[p]); things.act(); run(g, 0.3); return g;
}
function dummy(g, dz, { dx = 0, hp = 50 } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type: 'frais', x: h.x + dx, z: h.z + dz, yaw: Math.PI, group: 1, trigger: 'near', weapon: null }); e.brain.step = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp; e.told = []; const was = e.stun.bind(e); e.stun = (s, k) => { e.told.push(k); was(s, k); }; return e;
}
const strike = (g, s = 1) => { g.ctx.hero.command({ type: 'strike' }); run(g, s); };

// whoever is in front of him may claw at him meanwhile: that is not what is looked at here
const load = (g) => { g.ctx.hero.safe = 9; g.ctx.hero.command({ type: 'load' }); run(g, 0.9); g.ctx.hero.command({ type: 'release' }); run(g, 0.9); };
const wound = (g, { bite = 0.3, z = 1 } = {}) => { const h = g.ctx.hero, from = { team: 'dead', type: 'frais', x: h.x, z: h.z + z, body: null }; h.safe = 0; h.iframe = false; h.yaw = 0; return g.ctx.kit.applyHit(from, h, { target: h, seg: 1, t: 1, along: 0.5, speed: 9, edge: 'fist', point: { x: h.x, y: 1.2, z: h.z }, vel: { x: 0, y: 0, z: -9 * z } }, { bite }, null, h.mods); };

test('a hundred things, twenty with a name, and all of them have their words in both languages', () => {
  const all = [...Object.keys(MORE_ARMS).map((id) => ['WEAPONS', id]), ...Object.keys(MORE_WEAR).map((id) => ['GEAR', id]), ...Object.keys(MORE_RELICS).map((id) => ['RELICS', id])].filter(([g, id]) => !{ WEAPONS: MORE_ARMS, GEAR: MORE_WEAR, RELICS: MORE_RELICS }[g][id].own); assert.equal(all.length, 100); assert.equal(new Set(all.map(([, id]) => id)).size, 100); assert.equal(all.filter(([, id]) => voidOf(id)).length, 20);
  for (const T of [EN, FR]) for (const [g, id] of all) { const w = T[g][id]; assert.ok(w?.name && w.line, id); if (g !== 'WEAPONS' || voidOf(id)) assert.ok(w.effect, id); }
  for (const T of [EN, FR]) { const names = [...Object.values(T.WEAPONS), ...Object.values(T.GEAR), ...Object.values(T.RELICS)].map((w) => w.name), twice = names.filter((n, i) => names.indexOf(n) !== i); assert.deepEqual(twice, []); }
});

test('the weapons with a name', () => {
  let g = empty({}, 'fournaises'), e = dummy(g, 1.7); run(g, 0.1); strike(g); assert.ok(!g.ctx.relics.burning(e), 'an ordinary blow is only steel'); load(g); assert.ok(g.ctx.relics.burning(e)); g.dispose();
  g = empty({}, 'guivre'); e = dummy(g, 1.2, { hp: 50 }); run(g, 0.1); strike(g, 1.2); const hp = e.hp; assert.ok(hp < 50); run(g, 1.5); assert.ok(e.hp < hp - 0.15, 'it goes on in him'); run(g, 4); const end = e.hp; run(g, 1); assert.equal(e.hp, end, 'and it ends'); g.dispose();
  g = empty({}, 'noyes'); e = dummy(g, 2); g.ctx.relics.grace = 1; run(g, 0.1); strike(g, 0.6); assert.ok(e.told.includes('stagger')); g.dispose();
  g = empty({}, 'hiver'); e = dummy(g, 1.5); e.aware = true; run(g, 0.1); const cold = []; for (let i = 0; i < 6; i++) { e.told.length = 0; g.ctx.relics.after(e, {}, {}, WEAPONS.hiver); cold.push(e.told.includes('freeze')); } assert.deepEqual(cold, [false, false, true, false, false, true]); g.dispose();
  g = empty({}, 'fondeur'); e = dummy(g, 1.5); const near = dummy(g, 2.5, { dx: 2 }), far = dummy(g, 9); run(g, 0.1); strike(g, 1.5); assert.ok(!near.told.length); load(g); assert.ok(near.told.includes('stagger') && !far.told.length); g.dispose();
  g = empty({}, 'veuve'); e = dummy(g, 3); const { relics, hero } = g.ctx, k = () => relics.modsFor(hero, e, {}, false).dmg, alone = k(), other = dummy(g, 4, { dx: 2 }); assert.ok(Math.abs(alone / k() - 1.5) < 1e-9); other.alive = false; assert.equal(k(), alone); g.dispose();
  g = empty({}, 'tombes'); g.ctx.hero.breath = 0.2; g.ctx.hero.light = 0.5; e = dummy(g, 3); g.ctx.relics.onKill(e, {}); assert.ok(Math.abs(g.ctx.hero.breath - 0.7) < 1e-9 && Math.abs(g.ctx.hero.light - 0.55) < 1e-9); g.dispose();
});

test('the clothes with a name', () => {
  let g = empty({ top: 'noye' }); assert.ok(g.ctx.growth.firm); g.dispose(); g = empty(); assert.ok(!g.ctx.growth.firm); g.dispose();
  g = empty({ top: 'mille' }); const h = g.ctx.hero; bus.emit('parry', { hero: h, attacker: dummy(g, 4), point: { x: 0, y: 1, z: 0 }, x: 0, z: 1 }); wound(g); assert.equal(h.light, 1, 'one is owed to him'); run(g, 1); wound(g); assert.ok(h.light < 1, 'only one'); g.dispose();
  g = empty({ legs: 'passeur' }); assert.equal(g.ctx.growth.aside, 0); g.dispose();
  g = empty({ legs: 'braises' }); let e = dummy(g, 2); g.ctx.relics.onPerfect(e); assert.ok(g.ctx.relics.burning(e)); g.dispose();
  g = empty({ cape: 'linceul' }); run(g, 0.5); assert.equal(g.ctx.director.stealth, 0); g.ctx.input.sim.stick(0, 1); run(g, 0.6); assert.ok(g.ctx.director.stealth > 0); g.dispose();
  g = empty({ cape: 'corbeau' }); wound(g, { z: -1 }); assert.equal(g.ctx.hero.light, 1, 'in his back'); run(g, 1); wound(g, { z: -1 }); assert.ok(g.ctx.hero.light < 1, 'too soon'); run(g, 5); const was = g.ctx.hero.light; wound(g, { z: -1 }); assert.equal(g.ctx.hero.light, was); run(g, 6); wound(g, { z: 1 }); assert.ok(g.ctx.hero.light < was, 'not from the front'); g.dispose();
});

test('everything has its rarity, one of five, and each has a name, but remedies and black bones have none', () => {
  assert.equal(texts.RARITY.length, 5); assert.equal(new Set(FR.RARITY).size, 5); assert.equal(EN.RARITY.length, 5);
  for (const id in ITEMS) assert.equal(rankOf({ kind: 'item', id }), 0, id); for (const id in BONES) assert.equal(rankOf({ kind: 'bone', id }), 0, id);
  const kinds = { vessel: VESSELS, piece: PIECES, fire: LAID, trinket: TRINKETS }, seen = [0, 0, 0, 0, 0], had = (t) => { const n = rankOf(t); assert.ok(Number.isInteger(n) && n >= 1 && n <= 5, `${t.kind} ${t.id}: ${n}`); seen[n - 1]++; if (voidOf(t.id)) assert.equal(n, 4, t.id); return n; };
  for (const kind in kinds) for (const id in kinds[kind]) had({ kind, id }); let n = 0; for (const c of CHAPTERS) for (const e of c.list) { const t = thingOf(c.id, e); if (t && !/^(item|bone)$/.test(t.kind)) { had(t); n++; } } assert.ok(n > 230, `${n}`);
  const mine = [0, 0, 0, 0]; for (const id of [...Object.keys(MORE_ARMS), ...Object.keys(MORE_WEAR), ...Object.keys(MORE_RELICS)]) if (!MORE_RELICS[id]?.own) mine[had(thing(id)) - 1]++; assert.equal(mine[3], 20); assert.ok(mine.slice(0, 3).every((v) => v >= 18), mine.join()); assert.equal(rankOf({ kind: 'wear', id: 'cloak', black: true }), 4);
  if (process.env.SAYS) console.log('all', seen.join(), 'the hundred', mine.join());
});

test('at first one finds what people made for themselves, later what a master made', () => {
  assert.ok(often(1, 1) > often(3, 1) * 2 && often(3, 9) > often(1, 9)); const g = empty(), count = (step) => { const n = [0, 0, 0, 0]; g.run.step = step; for (let i = 0; i < 600; i++) { g.run.offered.clear(); for (const t of offer(g.run, 1)) n[rankOf(t) - 1]++; } return n; }, early = count(1), late = count(8); g.dispose();
  if (process.env.SAYS) console.log(early.join(), late.join()); assert.ok(early[0] > late[0] * 1.5 && late[2] > early[2] && late[3] > early[3] * 2, `${early} then ${late}`); assert.ok(late[3] < 600 * 0.25, `${late}`);
});
