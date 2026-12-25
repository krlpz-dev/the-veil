import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BLADES } from '../src/anim/assets.js';
import { rankOf } from '../src/data/rank.js';
import { FINISHED, LATER_ARMS, LATER_WEAR, TEN } from '../src/data/forged.js';
import { WEAPONS } from '../src/data/weapons.js';
import { field, makeGame } from './harness.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url))), FR = json('src/data/texts.fr.json'), EN = json('src/data/texts.en.json'), ART = json('public/assets/ui/things.json'), TOMB = json('public/assets/ui/tomb.json');

test('ten that were in pieces, four of a sword nobody finished, two that were taken: a name, a picture and a shape for each', () => {
  assert.equal(Object.keys(TEN).length, 10); assert.equal(new Set([...Object.values(FINISHED.large), ...Object.values(FINISHED.thin)]).size, 4);
  for (const T of [FR, EN]) { for (const id in LATER_ARMS) assert.ok(T.WEAPONS[id]?.name && T.WEAPONS[id].line && T.WEAPONS[id].effect, id); for (const id in LATER_WEAR) assert.ok(T.GEAR[id]?.effect, id); }
  for (const id in LATER_ARMS) assert.ok(ART.arms[id] && TOMB.grips[id] && BLADES[id], id); for (const id in LATER_WEAR) assert.ok(ART.things.includes(id) && TOMB.dress[id], id);
  for (const id in TEN) { assert.equal(rankOf({ kind: 'weapon', id }), 4, id); assert.ok(!WEAPONS[id].lasts, id); } assert.equal(rankOf({ kind: 'wear', id: 'soudee' }), 4);
});
test('the thirteenth blow', () => {
  const g = makeGame({ real: { generateZone: field(20) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'heure' }); g.run.open(); g.run.co.clear(); g.run.state = 'place'; const { hero, relics } = g.ctx, e = { alive: true, hp: 50, maxHp: 50 }, falls = [];
  for (let i = 0; i < 14; i++) { const act = { id: i }; relics.onStrike(act); falls.push(relics.modsFor(hero, e, act, false).dmg); relics.after(e, {}, act, hero.weaponDef); relics.after(e, {}, act, hero.weaponDef); }
  assert.ok(falls.slice(0, 12).every((v) => v === falls[0])); assert.ok(falls[12] > falls[0] * 4, 'twelve have landed'); assert.equal(falls[13], falls[0]); g.dispose();
});
