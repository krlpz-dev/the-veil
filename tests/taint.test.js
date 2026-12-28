// What comes out of the Void: how much of it there is in the list, what it gives, and what it takes from whoever has it on him.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { field, makeGame } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { EQUIP, IMBUED, TAINT, rarity, voidOf } from '../src/data/taint.js';
import { WEAPONS } from '../src/data/weapons.js';
import { DARK, FOUND, GEAR, MOST, cutOf, ironOf, layersOf } from '../src/data/wear.js';
import { RELICS } from '../src/data/relics.js';
import { SOLD } from '../src/data/prices.js';
import * as texts from '../src/data/texts.js';
import { offer } from '../src/game/loot.js';
import { better, outfit } from '../src/game/start.js';
import { thing } from '../src/game/things.js';
import { stock } from '../src/game/trader.js';
import { makeRng } from '../src/core/rng.js';
import { wordsOf } from '../src/ui/stuff.js';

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

test('one thing in five has the Void in it, and every one of them has its words and its pictures', () => {
  const found = EQUIP.filter((id) => !(WEAPONS[id] || GEAR[id] || RELICS[id])?.own), share = IMBUED.length / found.length; assert.ok(EQUIP.length >= 80 && share >= 0.18 && share <= 0.22, `${IMBUED.length} of ${found.length}`);
  const sheet = JSON.parse(readFileSync('public/assets/ui/things.json')), tomb = JSON.parse(readFileSync('public/assets/ui/tomb.json')), at = (f) => existsSync('public/assets/ui/' + f);
  for (const id of EQUIP) {
    const kind = WEAPONS[id] ? 'weapon' : GEAR[id] ? 'wear' : 'relic', w = wordsOf(texts, thing(id)); assert.ok(w.name && w.name !== id && (w.line || w.effect), id); assert.equal((w.effect || '').includes('eats at your mind'), !!voidOf(id), id);
    if (kind === 'weapon') assert.ok(sheet.arms[id] && tomb.grips[id], id); else assert.ok(sheet.things.includes(id), id);
    assert.ok(kind === 'wear' ? at(`large/${id}.webp`) : WEAPONS[id]?.poor || at(`plate_${id}.webp`), `the picture of ${id}`);
    if (kind === 'wear') { assert.ok(tomb.dress[id] || tomb.dress[cutOf(id)] || GEAR[id].on === 'cape', id); for (const l of layersOf({ top: 'shirt', legs: 'rags', cape: null, [GEAR[id].on]: id }).list) assert.ok(existsSync(`public/assets/wear/${l.page}.glb`), `${id}: ${l.page}`); }
  }
});

test('worn or held it eats at his mind and calls what looks at him; in the bag it does nothing', () => {
  const spent = (on, weapon) => { const g = empty(on, weapon), { mind, regard } = { mind: g.ctx.mind, regard: g.run.regard }, v = regard.value; mind.value = mind.top = 1; run(g, 10); const o = { lost: 1 - mind.value, kept: 1 - mind.top, seen: regard.value - v }; g.dispose(); return o; };
  const none = spent({}), one = spent({ throat: 'larme' }), three = spent({ throat: 'larme', top: 'blackmail' }, 'obsidienne'), bag = spent({ bag0: 'larme', rest: 'couperet' });
  assert.equal(none.lost, 0); assert.ok(Math.abs(one.lost - 10 * TAINT.mind) < 1e-3 && one.kept > 0, JSON.stringify(one)); assert.ok(Math.abs(three.lost - 3 * one.lost) < 1e-3); assert.equal(bag.lost, 0);
  assert.ok(Math.abs(one.seen / none.seen - 1 - TAINT.seen) < 0.02 && three.seen > one.seen * 1.4 && Math.abs(bag.seen - none.seen) < 1e-6);
});

test('whoever dies with one of them on him gets up as one of them', () => {
  for (const [on, far] of [[{}, false], [{ hand: 'jonc' }, true], [{ bag0: 'jonc' }, false]]) { const g = empty(on); g.run.death(); assert.equal(g.ctx.meta.last.void, far, JSON.stringify(on)); g.dispose(); }
});

test('nobody sells them, nobody buys them, and no life starts with one', () => {
  for (const l of Object.values(SOLD)) for (const id of l) assert.equal(voidOf(id), 0, id); assert.ok(!FOUND.some(voidOf) && DARK.length === 10 && !DARK.includes('sheet')); const r = makeRng(4);
  for (let i = 1; i < 300; i++) { for (const t of [...stock(i, 7), ...outfit(r), better(r, [])]) assert.equal(voidOf(t.id), 0, t.id); }
  const g = empty({ bag0: 'larme', bag1: 'croc' }); assert.deepEqual(g.run.trader.his.map((o) => o.t.id), ['croc']); assert.equal(g.run.trader.sells('bag0'), 0); g.dispose();
});

test('they are rare at first, and they never take the place of what he has on', () => {
  const g = empty({ top: 'jerkin', legs: 'hose' }), count = (step) => { let n = 0; g.run.step = step; for (let i = 0; i < 500; i++) { g.run.offered.clear(); n += offer(g.run, 1).filter((t) => voidOf(t.id) && t.id !== 'or').length; } return n; }, early = count(1), late = count(7);
  assert.ok(rarity(1) < rarity(3) && rarity(9) === 1 && early > 0 && late > early * 3, `${early} and ${late}`); g.ctx.things.accept(thing('blackmail')); assert.equal(g.ctx.things.get('top').id, 'jerkin'); g.ctx.things.accept(thing('greaves')); assert.equal(g.ctx.things.get('legs').id, 'greaves'); g.dispose();
});

test('what the black blades do', () => {
  let g = empty({}, 'aiguillon'), e = dummy(g, 1.9); run(g, 0.1); strike(g); strike(g); assert.equal(e.told.filter((k) => k === 'freeze').length, 1, 'once each'); g.dispose();
  g = empty({}, 'couperet'); e = dummy(g, 1.5, { hp: 0.1 }); const near = dummy(g, 2.5, { dx: 2 }), far = dummy(g, 8); run(g, 0.1); strike(g); assert.ok(!e.alive && near.told.includes('stagger') && !far.told.length); g.dispose();
  g = empty({}, 'echarde'); e = dummy(g, 1.1); g.ctx.hero.light = 0.5; g.ctx.relics.grace = 1; run(g, 0.1); strike(g, 0.5); assert.ok(Math.abs(g.ctx.hero.light - 0.56) < 0.005, `${g.ctx.hero.light}`); g.dispose();
});

test('iron and rings keep their share of a blow, and are seen on him', () => {
  const g = empty({ top: 'cuirass', legs: 'greaves', belt: 'boucle' }), { hero, things } = g.ctx, has = () => ['plate', 'greave_r', 'greave_l'].map((n) => hero.body.has(n)); assert.ok(Math.abs(hero.cloth(1) - 0.54) < 1e-6 && hero.cloth(8) > 0.3); assert.deepEqual(has(), [true, true, true]);
  things.at.brow = thing('heaume'); things.act(); assert.ok(hero.body.has('helm_black')); things.at.cape = thing('coif'); things.act(); assert.ok(!hero.body.has('helm_black'), 'nobody sees it under the hood'); assert.equal(hero.cloth(2), MOST);
  things.at.top = things.at.legs = null; things.act(); assert.deepEqual(has(), [false, false, false]); assert.deepEqual(ironOf(null), []); g.dispose();
});

test('what was made to be looked at is seen on him: every piece on its bone, nothing on his head under a hood or a wolf', () => {
  const fine = JSON.parse(readFileSync('src/data/harness.json')), g = empty({ top: 'harnois', legs: 'jambieres', brow: 'bassinet' }), { hero, things } = g.ctx, all = (id, on = GEAR[id].iron) => on.every((n) => fine[n] && hero.body.has(n));
  assert.ok(all('harnois') && all('jambieres') && hero.body.has('basinet')); things.at.cape = thing('loup'); things.act(); assert.ok(all('loup') && !hero.body.has('basinet')); things.at.cape = thing('voile'); things.act(); assert.ok(!hero.body.has('wolf') && !hero.body.has('basinet'));
  things.at.cape = null; things.at.top = thing('epaule'); things.act(); assert.ok(all('epaule') && !hero.body.has('breast') && hero.body.has('basinet')); g.dispose();
});
