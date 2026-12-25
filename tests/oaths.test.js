// What he swears before he leaves holds as long as he does, and only the end puts a seal in the grimoire.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { ALL, OATHS, OPENS, offered } from '../src/data/oaths.js';
import { climbs, longer } from '../src/data/climb.js';
import { SURVIVORS as T, OATHS as WORDS } from '../src/data/texts.js';
import { GEAR } from '../src/data/wear.js';
import { WEAPONS } from '../src/data/weapons.js';
import { armour } from '../src/game/oaths.js';
import { Profile } from '../src/game/profile.js';
import { Chronicle } from '../src/game/chronicle.js';
import { his, setHis } from '../src/game/kept.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { thing } from '../src/game/things.js';
import { makeGame } from './harness.js';

const memory = () => ({ v: {}, getItem(k) { return this.v[k] ?? null; }, setItem(k, s) { this.v[k] = s; } });
const game = (...ids) => { const g = makeGame({ meta: { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) } }); g.run.prepare({ seed: 21 }); g.run.becomes('soldat', ids); return g; };

test('nothing can be sworn before the dead knight has fallen, and the night belongs to whoever is alone', () => {
  const p = new Profile(memory()); assert.deepEqual(offered(p), []); assert.deepEqual(offered(undefined), []); p.earns(OPENS); assert.deepEqual(offered(p), ALL); assert.deepEqual(offered(p, true), ALL.filter((id) => id !== 'nuit'));
  for (const id of ALL) { assert.ok(WORDS[id].name && WORDS[id].line); assert.ok(fs.existsSync(`public/assets/ui/book/${OATHS[id].art}.webp`)); } assert.ok(T.ask);
});

test('no armour: iron stays out of the first chest and off his back, and can still be sold', () => {
  const g = game('armure'), { things } = g.ctx; assert.ok(!g.run.marks.first.items.some((t) => t.kind === 'wear' && armour(t.id))); for (const id in GEAR) if (GEAR[id].weight > 1) assert.ok(armour(id), id); assert.ok(!armour('gambeson') && !armour('cloak') && armour('mail'));
  const p = things.accept(thing('mail')); assert.match(p, /^(bag|quick)/); assert.equal(things.goes(things.at[p], 'equip'), null); assert.equal(things.move(p, 'top'), false); things.accept(thing('gambeson')); assert.equal(things.at.top.id, 'gambeson'); assert.equal(g.ctx.ui.who?.sworn?.(thing('mail')) ?? WORDS.refuses, WORDS.refuses);
  const n = game(); n.ctx.things.accept(thing('mail')); assert.equal(n.ctx.things.at.top.id, 'mail', 'whoever has sworn nothing wears what he wants');
});

test('one weapon: the first one he takes, which does not wear, and he leaves the others', () => {
  const g = game('arme'), { things } = g.ctx; assert.ok(things.finds(thing('batarde'))); things.accept(thing('batarde')); for (const id of Object.keys(WEAPONS)) assert.equal(things.finds(thing(id)), null, id); assert.equal(things.accept(thing('hache')), null); assert.equal(things.at.held.id, 'batarde'); assert.equal(things.at.rest, null); assert.ok(g.run.oaths.spares);
});

test('no remedy: herbs, bandages and flasks do nothing for him', () => {
  const g = game('remede'), { things } = g.ctx; for (const id of ['herbs', 'bandage', 'flask', 'salve']) { const t = thing(id); assert.ok(g.run.oaths.bars(t), id); assert.ok(g.run.boons.refuses(t), id); } assert.ok(!g.run.oaths.bars(thing('epee'))); const p = things.accept(thing('herbs')); g.ctx.hero.light = 0.3; assert.equal(g.ctx.hero.use(p), false);
  const n = game(); assert.ok(!n.run.boons.refuses(thing('herbs')));
});

test('the long night begins at once, never goes down, and is the same for whoever comes back to it', () => {
  let was = 0; for (let p = 1; p < 30; p++) { const a = climbs(p, 1), b = longer(p, a); assert.ok(b > a || b === 1.5, String(p)); assert.ok(b >= was - 1e-9); was = b; }
  const g = game('nuit'), plan = g.run.plan.steps.flat().map((n) => n.climb), calm = game().run.plan.steps.flat().map((n) => n.climb); assert.ok(plan.every((c, i) => c > calm[i] || c === 1.5)); g.run.oaths.darkens(g.run.plan); assert.deepEqual(g.run.plan.steps.flat().map((n) => n.climb), plan, 'only once');
  const page = JSON.parse(JSON.stringify(his(g.run))), h = game(); setHis(h.run, page); h.run.oaths.darkens(h.run.plan); assert.deepEqual(h.run.oaths.sworn, ['nuit']); assert.deepEqual(h.run.plan.steps.flat().map((n) => n.climb), plan); h.run.prepare({ seed: 4 }); assert.deepEqual(h.run.oaths.sworn, []);
});

test('only the end puts a seal in the grimoire', () => {
  const p = new Profile(memory()), g = game('page', 'arme', 'remede'), c = new Chronicle(g.ctx, p); g.ctx.bus.emit('death', {}); assert.equal(p.knows('oaths.page'), false); assert.deepEqual(p.p.past[0].vows, ['page', 'arme', 'remede']); g.ctx.bus.emit('ending', {}); for (const id of ['page', 'arme', 'remede']) { assert.ok(p.knows('oaths.' + id)); assert.ok(p.has('oath_' + id)); } assert.ok(p.has('oath_3') && !p.has('oath_5') && !p.knows('oaths.nuit')); c.dispose();
});
