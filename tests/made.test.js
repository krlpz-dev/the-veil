// The same weapon, well made or not: what changes with it, where it comes from, and that it stays what it is wherever it goes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { makeRng } from '../src/core/rng.js';
import { price } from '../src/data/prices.js';
import { made, rankOf } from '../src/data/rank.js';
import { statsOf } from '../src/data/stats.js';
import EN from '../src/data/texts.en.json' with { type: 'json' };
import FR from '../src/data/texts.fr.json' with { type: 'json' };
import * as texts from '../src/data/texts.js';
import { POOR, WEAPONS, defOf, lastsOf, ownOf, varies } from '../src/data/weapons.js';
import { bequeath } from '../src/game/keep.js';
import { plain } from '../src/game/kept.js';
import { offer, take } from '../src/game/loot.js';
import { HINT_KEYS, cleanMeta } from '../src/game/meta.js';
import { better, outfit } from '../src/game/start.js';
import { mail, pocket } from '../src/game/pockets.js';
import { FOUND, GEAR } from '../src/data/wear.js';
import { SEG } from '../src/anim/skeleton.js';
import { again, named, thing } from '../src/game/things.js';
import { stock } from '../src/game/trader.js';
import { wordsOf } from '../src/ui/stuff.js';

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, arm = (id, make) => thing(id, 0, make), STANDARD = Object.keys(WEAPONS).filter(varies);
function armed(id, make) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.state = 'place'; g.run.playing = true;
  const { things } = g.ctx; things.at.held = arm(id, make); things.act(); return g;
}

test('a standard weapon has three ranks: it hits harder, lasts longer and costs more, and nothing else of it changes', () => {
  assert.ok(STANDARD.length > 40); for (const id of STANDARD) {
    const l = [1, 2, 3].map((m) => arm(id, m)), d = l.map(defOf); assert.deepEqual(l.map(rankOf), [1, 2, 3], id); assert.equal(defOf(arm(id, ownOf(id))), WEAPONS[id], id + ': as it always was'); assert.equal(rankOf(arm(id)), ownOf(id));
    for (const i of [1, 2]) { assert.ok(d[i].dmg > d[i - 1].dmg && lastsOf(l[i]) > lastsOf(l[i - 1]) && price(l[i]) > price(l[i - 1]), id); assert.ok(statsOf(l[i])[0].n >= statsOf(l[i - 1])[0].n); }
    for (const k in WEAPONS[id]) if (k !== 'dmg' && k !== 'lasts') assert.equal(d[0][k], d[2][k], `${id} ${k}`); assert.ok(d[2].dmg / d[0].dmg < 1.26);
  }
});

test('what has a story, a tool, and what the forge makes are always the same', () => {
  for (const id of Object.keys(WEAPONS).filter((k) => !varies(k))) { assert.equal(arm(id, 3).make, undefined, id); assert.equal(defOf({ kind: 'weapon', id, make: 1 }), WEAPONS[id]); assert.equal(made(makeRng(1), id), undefined); if (WEAPONS[id].own) assert.ok(rankOf(arm(id)) > 1, id); else assert.equal(rankOf(arm(id)), WEAPONS[id].forged ? 5 : POOR.includes(id) ? 1 : 4, id); }
  WEAPONS.zz = { ...WEAPONS.epee, forged: true, alone: true }; try { assert.equal(rankOf({ kind: 'weapon', id: 'zz' }), 5); assert.ok(!varies('zz')); } finally { delete WEAPONS.zz; }
  for (const T of [EN, FR]) assert.equal(new Set(T.RARITY).size, 5);
});

test('all three are found: in the first chest, on the dead, on the cloth of who sells; better ones later on, and never under what was asked', () => {
  const rng = makeRng(4), tally = (step, least) => { const n = [0, 0, 0, 0]; for (let i = 0; i < 3000; i++) n[made(rng, 'hache', step, least)]++; return n; }, early = tally(1), late = tally(8), chest = tally(8, 3); assert.ok(early[1] > early[3] * 3 && early[3] > 50); assert.ok(late[3] > early[3] * 2 && late[1] > 100); assert.equal(chest[3], 3000);
  const seen = (l) => new Set(l.filter((t) => t?.kind === 'weapon' && varies(t.id)).map(rankOf)), many = (n, f) => seen(Array.from({ length: n }, (_, i) => f(i)).flat());
  assert.equal(many(400, () => outfit(rng)).size, 3); assert.deepEqual([...many(300, () => better(rng, []))].sort(), [2, 3]); assert.equal(many(200, (i) => stock(i + 1, 7)).size, 3); assert.deepEqual(stock(9, 7), stock(9, 7), 'the same for all of them');
  const g = armed('epee', 3); assert.equal(many(300, () => { g.run.offered.clear(); return offer(g.run, 2, { weapon: 1 }); }).size, 3); g.dispose();
});

test('what he holds may come again, once, and only better made; it takes the place of the lesser one', () => {
  const g = armed('hache', 1), { things } = g.ctx; things.at.rest = arm('lance', 2); things.act(); let n = 0; for (let i = 0; i < 400; i++) for (const t of offer(g.run, 1, { weapon: 1 })) if (t.id === 'hache') { n++; assert.ok(rankOf(t) > 1); } assert.equal(n, 1);
  const was = things.at.held, better_ = arm('hache', 3); assert.equal(things.finds(better_).out, was); assert.equal(take(g.run, better_), 'held'); assert.equal(things.at.held.make, 3); assert.equal(things.at.rest.id, 'lance'); assert.equal(g.ctx.hero.weaponDef, defOf(better_), 'he fights with it'); g.dispose();
});

test('it stays what it is: on the ground, in what is kept, on who he was, in a word sent to the others', () => {
  const g = armed('hache', 3), { things, hero } = g.ctx, t = things.at.held; assert.equal(hero.weaponDef.dmg, defOf(t).dmg); assert.equal(plain(t).make, 3); assert.deepEqual(again(named(t)), t); assert.deepEqual(again('hache'), { kind: 'weapon', id: 'hache' });
  t.left = lastsOf(t) - 1; const last = cleanMeta({ v: 1, last: { step: 3, ...JSON.parse(JSON.stringify(bequeath(g.ctx))) } }).last; assert.deepEqual(last.made, { hache: 3 }); assert.deepEqual(again('hache', last), t);
  assert.deepEqual(cleanMeta({ v: 1, last: { step: 3, weapon: 'hache', made: { hache: 9, faux: 3, nothing: 2 } } }).last.made, {}); hero.lays(t); const l = hero.body.loose.at(-1); if (l) { assert.equal(l.make, 3); assert.equal(l.left, t.left); } things.mends(); assert.equal(things.at.held.make, 3); g.dispose();
});

test('a name that says how bad it is changes when it is not', () => { for (const id of ['epee', 'dague']) { const [a, , c] = [1, 2, 3].map((m) => wordsOf(texts, arm(id, m)).name); assert.notEqual(a, c); } });

// ---- what covers him ------------------------------------------------------------------------------------------------
const SEWN = FOUND.filter(varies), all = (g) => Object.values(g.guard).reduce((a, b) => a + b, 0);
test('a standard garment has three ranks too: it keeps more away, lasts longer and costs more, and weighs what it did', () => {
  assert.deepEqual(SEWN, FOUND, 'whatever is found is one of them'); assert.ok(SEWN.length > 40);
  for (const id of SEWN) {
    const l = [1, 2, 3].map((m) => arm(id, m)), d = l.map(defOf); assert.deepEqual(l.map(rankOf), [1, 2, 3], id); assert.equal(defOf(arm(id, ownOf(id))), GEAR[id]); assert.equal(rankOf(arm(id)), ownOf(id));
    for (const i of [1, 2]) { assert.ok(all(d[i]) > all(d[i - 1]) && lastsOf(l[i]) > lastsOf(l[i - 1]) && price(l[i]) > price(l[i - 1]), id); const [a, b] = [l[i - 1], l[i]].map(statsOf); assert.ok(b[0].n >= a[0].n && b[2].n >= a[2].n, id); assert.equal(a[1].n, b[1].n); }
    const [a, , c] = l.map(statsOf); assert.ok(c[0].n + c[2].n > a[0].n + a[2].n, `${id}: one sees it`);
    for (const k in GEAR[id]) if (k !== 'guard' && k !== 'lasts') assert.equal(d[0][k], d[2][k], `${id} ${k}`);
  }
  for (const id in GEAR) if (!SEWN.includes(id)) { assert.equal(arm(id, 3).make, undefined, id); assert.equal(defOf({ kind: 'wear', id, make: 1 }), GEAR[id], id); if (GEAR[id].void) assert.equal(rankOf(arm(id)), 4, id); }
});

test('it is found in all three, the blow feels it, and it wears out later', () => {
  const rng = makeRng(8), seen = (n, f) => [...new Set(Array.from({ length: n }, (_, i) => f(i)).flat().filter((t) => t?.kind === 'wear' && varies(t.id)).map(rankOf))].sort().join('');
  assert.equal(seen(200, () => outfit(rng)), '123'); assert.equal(seen(200, () => better(rng, [])), '23'); assert.equal(seen(200, (i) => stock(i + 1, 7)), '123');
  const g = armed('epee', 1), { things, hero } = g.ctx, { run } = g; assert.equal(seen(300, () => { run.offered.clear(); return mail(run); }), '123'); assert.equal(seen(2500, () => { run.offered.clear(); return pocket(run, 'garde'); }), '123');
  const kept = [1, 2, 3].map((m) => { things.at.top = arm('cuirass', m); things.act(); return hero.cloth(SEG.torso); }); assert.ok(kept[0] < kept[1] && kept[1] < kept[2] && Math.abs(kept[2] - GEAR.cuirass.guard.torso) < 1e-6, `${kept}`); g.dispose();
});

test('the same garment better made may come once more, and goes over him; the other one goes into his bag', () => {
  const g = armed('epee', 1), { things } = g.ctx, { run } = g, was = (things.at.top = arm('mail', 2)); things.act(); let n = 0; for (let i = 0; i < 300; i++) { for (const id of FOUND) if (id !== 'mail') run.offered.add(id); const [t] = mail(run); if (t?.id === 'mail') { n++; assert.equal(rankOf(t), 3); } } assert.equal(n, 1);
  assert.equal(take(run, arm('mail', 1)) === 'top', false); things.lose(things.at.bag0); assert.equal(take(run, arm('mail', 3)), 'top'); assert.equal(things.at.top.make, 3); assert.ok(things.inBag.includes(was)); g.dispose();
});

test('a cape keeps its rank in the black of a breach, and everywhere it goes after that', () => {
  for (const make of [1, 2, 3]) {
    const g = armed('epee', 1), { things, hero } = g.ctx, t = (things.at.cape = arm('hood', make)); things.act(); const before = hero.cloth(SEG.head); t.black = true; things.act();
    assert.equal(rankOf(t), make); assert.equal(hero.cloth(SEG.head), before); assert.deepEqual(plain(t), { kind: 'wear', id: 'hood', make, black: true });
    const last = cleanMeta({ v: 1, last: { step: 3, ...JSON.parse(JSON.stringify(bequeath(g.ctx))) } }).last; assert.deepEqual(again('hood', last), t); assert.deepEqual(again(named(t), { black: ['hood'] }), t); g.dispose();
  }
  assert.equal(rankOf({ kind: 'wear', id: 'hood', black: true }), ownOf('hood'));
});

test('boots that are worn out in name are not when they are better made', () => { for (const id of ['boots', 'haubert']) assert.notEqual(wordsOf(texts, arm(id, 1)).name, wordsOf(texts, arm(id, 3)).name); assert.equal(wordsOf(texts, arm('peau', 3)).name, wordsOf(texts, arm('peau')).name); });
