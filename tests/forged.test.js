import { comers } from '../src/game/crowded.js';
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
  for (const id in TEN) { assert.equal(rankOf({ kind: 'weapon', id }), 5, id); assert.ok(!WEAPONS[id].lasts, id); } assert.equal(rankOf({ kind: 'wear', id: 'soudee' }), 4);
});
test('the thirteenth blow', () => {
  const g = makeGame({ real: { generateZone: field(20) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'heure' }); g.run.open(); g.run.co.clear(); g.run.state = 'place'; const { hero, relics } = g.ctx, e = { x: 0, z: 0, alive: true, hp: 50, maxHp: 50 }, falls = [];
  for (let i = 0; i < 14; i++) { const act = { id: i }; relics.onStrike(act); falls.push(relics.modsFor(hero, e, act, false).dmg); relics.after(e, {}, act, hero.weaponDef); relics.after(e, {}, act, hero.weaponDef); }
  assert.ok(falls.slice(0, 12).every((v) => v === falls[0])); assert.ok(falls[12] > falls[0] * 4, 'twelve have landed'); assert.equal(falls[13], falls[0]); g.dispose();
});
test('the first fire: each of the ten does something else with it, and it never touches who is with him', () => {
  const kinds = Object.values(TEN).map((w) => w.first); assert.equal(new Set(kinds).size, 10); assert.ok(kinds.every(Boolean)); const { random } = Math; Math.random = () => 0.2;
  try {
    for (const id in TEN) {
      const g = makeGame({ real: { generateZone: field(24) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: id }); g.run.open(); g.run.co.clear(); g.run.state = 'place'; g.run.playing = true; g.god = true; const { hero, relics, director } = g.ctx; hero.auto = null; hero.place(0, 4, Math.PI); assert.equal(hero.weapon, id);
      const put = (x, z, type = 'garde') => { const e = director.add({ type, x, z, yaw: 0, weapon: null, trigger: 'hunt', group: 't' }); e.stun?.(30, 'stagger'); return e; }, first = put(0, 2.9), near = put(0.5, 1.9), hp = near.hp, all = first.hp, w = hero.weaponDef, act = { id: 1, heavy: true, last: true };
      if (w.first === 'sentence') first.hp = first.maxHp * 0.2; if (w.first === 'pool' || w.first === 'needle') near.x = first.x; if (w.first === 'pool') near.z = first.z - 0.5; if (w.first === 'heats') for (let i = 0; i < 9; i++) relics.first.struck(first, {}, { id: i }, w); else relics.first.struck(first, { truth: 'back' }, act, w); if (w.first === 'leaps') { first.perish(0, 1, 1, 'test'); relics.first.killed(first, w); }
      if (w.first === 'heats') { assert.ok(relics.hot > 5); assert.ok(relics.modsFor(hero, near, {}, false).dmg > 1.3); } for (let t = 0; t < 2.5; t += 1 / 60) g.frame(1 / 60); if (w.first === 'inward') assert.ok(first.hp < all, id); else if (w.first !== 'heats') assert.ok(near.hp < hp, `${id}: ${near.hp}`); if (w.first === 'sentence') assert.ok(!first.alive);
      for (let t = 0; t < 5; t += 1 / 60) g.frame(1 / 60); assert.equal(relics.first.fronts.length + relics.first.pools.length + relics.first.leaping.length, 0, id); g.dispose();
    }
  } finally { Math.random = random; }
});

test('whoever comes in later is made ready with the place: his body, and the clothes he may have on', () => {
  for (const [mark, biome, types] of [['council', 'ville', ['gueux']], ['cell', 'abbaye', ['sauve', 'gueule', 'longues']], ['giant', 'forges', ['garde', 'geant', 'gueule', 'fondeur']], ['boards', 'abbaye', ['erudit', 'bouclier']]]) {
    const l = comers({ marks: { [mark]: {} }, biome }); for (const t of types) { assert.ok(l.some((s) => s.type === t), `${mark}: ${t}`); if (t !== 'garde') assert.ok(l.every((s) => s.type !== t || s.look), `${mark}: ${t} has nothing on`); }
  }
  assert.equal(comers({ marks: {}, biome: 'foret' }).length, 0);
});
