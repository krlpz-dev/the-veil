import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame } from './harness.js';
import { bus } from '../src/core/bus.js';
import { SEG } from '../src/anim/skeleton.js';
import { changes, cureOf, statsOf, useOf } from '../src/data/stats.js';
import { ITEMS, TRINKETS } from '../src/data/items.js';
import { RELICS } from '../src/data/relics.js';
import { STATS } from '../src/data/texts.js';
import { WEAPONS, lastsOf, soundOf } from '../src/data/weapons.js';
import { GEAR, WEARY } from '../src/data/wear.js';
import { cleanMeta } from '../src/game/meta.js';
import { bequeath } from '../src/game/keep.js';
import { again, kindOf, thing } from '../src/game/things.js';

const n = (id, key, left) => statsOf(thing(id, left)).find((s) => s.key === key)?.n;
const dressed = (...ids) => { const g = makeGame(); g.run.prepare({ seed: 3 }); g.run.open(); for (const id of ids) g.ctx.things.accept(thing(id)); return g; };
const hurt = (g, seg, times = 1) => { for (let i = 0; i < times; i++) { g.ctx.hero.light = 1; bus.emit('hurt', { hero: g.ctx.hero, bite: 0.1, contact: { seg } }); } };

test('everything has its notches, between none and ten, and a word for each', () => {
  for (const id of [...Object.keys(WEAPONS), ...Object.keys(GEAR), ...Object.keys(RELICS)]) for (const s of statsOf(thing(id))) { assert.ok(STATS[s.key], s.key); if (s.by) assert.ok(Number.isFinite(s.by)); else assert.ok(s.n === Infinity || (Number.isInteger(s.n) && s.n >= 0 && s.n <= 10), `${id} ${s.key} ${s.n}`); }
  assert.ok(n('hache', 'dmg') > n('epee', 'dmg') && n('hache', 'speed') < n('epee', 'speed')); assert.ok(n('dague', 'speed') > n('epee', 'speed') && n('dague', 'reach') < n('epee', 'reach')); assert.ok(n('lance', 'reach') > n('epee', 'reach'));
  assert.ok(n('mail', 'guard') > n('jerkin', 'guard') && n('mail', 'weight') > n('jerkin', 'weight')); assert.ok(n('epee', 'lasts', 20) < n('epee', 'lasts')); assert.equal(n('or', 'lasts'), Infinity);
});

test('what the Void has made does not wear out, all the rest that cuts or covers does', () => {
  for (const id in WEAPONS) assert.equal(!!WEAPONS[id].lasts, !WEAPONS[id].void && !WEAPONS[id].forged && id !== 'troncon', id);
  for (const id in GEAR) assert.equal(!!GEAR[id].lasts, !!GEAR[id].worth && !GEAR[id].void, id); for (const id in RELICS) assert.equal(!!RELICS[id].lasts, !!RELICS[id].guard && !RELICS[id].void, id);
});

test('a blow wears what covers that part of him, and nothing else, until it is gone', () => {
  const g = dressed('jerkin', 'boots'), { things } = g.ctx, torn = [], off = bus.on('torn', (e) => torn.push(e.thing.id)); hurt(g, SEG.torso); assert.equal(things.get('top').left, GEAR.jerkin.lasts - 1); assert.equal(things.get('legs').left, undefined);
  hurt(g, SEG.torso, GEAR.jerkin.lasts - 2); assert.ok(things.get('top')); hurt(g, SEG.torso); assert.equal(things.get('top'), null); assert.deepEqual(torn, ['jerkin']); assert.equal(g.ctx.hero.look.top, 'shirt'); off(); g.dispose();
});

test('a fire makes all of it whole again', () => {
  const g = dressed('epee', 'jerkin'), { things } = g.ctx; things.get('held').left = 3; things.get('top').left = 2; assert.equal(things.mends(), 2); assert.equal(soundOf(things.get('held')), 1); assert.equal(soundOf(things.get('top')), 1); assert.equal(things.mends(), 0); g.dispose();
});

test('what he wears costs him breath each time, what is in his bag does not', () => {
  const g = dressed('cuirass', 'greaves'), h = g.ctx.hero, w = GEAR.cuirass.weight + GEAR.greaves.weight; assert.equal(g.ctx.things.dressed, w); assert.ok(Math.abs(h.burden - (1 + WEARY * w)) < 1e-9);
  const spent = () => { h.breath = 1; const was = h.lungs; h.dodge(1, 0); const v = 1 - h.breath; h.lungs = was; h.phase = 'free'; return v; }, heavy = spent(); g.ctx.things.move('top', 'bag0'); g.ctx.things.move('legs', 'bag1'); assert.equal(g.ctx.things.dressed, 0); assert.ok(Math.abs(heavy / spent() - (1 + WEARY * w)) < 1e-6); g.dispose();
});

test('how worn it is goes with it: to the next life, and to the merchant', () => {
  const g = dressed('epee', 'mail'); g.ctx.things.get('held').left = 40; g.ctx.things.get('top').left = 9; const b = bequeath(g.ctx), l = cleanMeta({ last: { step: 2, ...b } }).last; assert.deepEqual(l.left, { epee: 40, mail: 9 }); assert.equal(again('mail', l).left, 9); assert.equal(kindOf('mail'), 'wear'); assert.equal(lastsOf(thing('mail')), GEAR.mail.lasts); g.dispose();
});

test('a remedy says how much it gives and whether it closes a wound', () => {
  for (const id in ITEMS) { const c = cureOf(thing(id)); assert.ok(c.life > 0 && c.life <= 10 && c.breath >= 0 && c.breath <= 10, id); assert.equal(c.closes, !!ITEMS[id].closes); }
  assert.deepEqual(cureOf(thing('herbs')), { life: 2, breath: 4, closes: true }); assert.ok(cureOf(thing('herbs'), 1.6).life > 2); assert.equal(cureOf(thing('epee')), null);
});

test('beside others, a thing says what would change the most', () => {
  const l = changes(thing('epee'), thing('hache')); assert.equal(l.length, 2); assert.ok(l.some((o) => o.key === 'dmg' && !o.good) && l.some((o) => o.key === 'speed' && o.good)); assert.deepEqual(changes(thing('coat'), thing('coat')), []);
  const [o] = changes(thing('mail'), thing('jerkin')); assert.ok(o.key === 'guard' && o.by > 0 && o.good); assert.equal(changes(thing('bague')), null, 'its words have to say it');
  for (const id of [...Object.keys(WEAPONS), ...Object.keys(GEAR), ...Object.keys(RELICS)]) for (const c of changes(thing(id)) || []) assert.ok(STATS[c.key] && Number.isFinite(c.by) && c.by, id);
});

test('what is of no use says what one gets for it, except what was asked for', () => {
  for (const id in TRINKETS) { const u = useOf(thing(id)); assert.equal(!u, !!TRINKETS[id].quest, id); if (u) assert.ok(u.coins > 1, id); } assert.equal(useOf(thing('letter')).known, true); assert.equal(useOf(thing('carte')).known, false);
});
