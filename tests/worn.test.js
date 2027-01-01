// What he has on his head is seen on him and on the lid of the tomb, and every dagger is held by its handle there.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { BLADES } from '../src/anim/assets.js';
import { RELICS } from '../src/data/relics.js';
import { WEAPONS } from '../src/data/weapons.js';
import { thing } from '../src/game/things.js';
import { small } from '../src/gfx/small.js';
import { field, makeGame } from './harness.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../${f}`, import.meta.url))), TOMB = json('public/assets/ui/tomb.json'), ART = json('public/assets/ui/things.json'), PIECES = { ...json('src/data/gear.json').pieces, ...json('src/data/harness.json') };

test('whatever guards his head, or is made of iron, is on his head: in the game and on the lid', () => {
  assert.ok(existsSync(new URL('../public/assets/ui/helms.webp', import.meta.url)));
  const on = Object.keys(RELICS).filter((id) => RELICS[id].on === 'brow' && (RELICS[id].iron || RELICS[id].guard?.head)); assert.ok(on.length >= 13);
  for (const id of on) { assert.ok(RELICS[id].iron?.length, `${id} is not seen on him`); for (const n of RELICS[id].iron) assert.ok(PIECES[n], n); const q = TOMB.dress[id]; assert.ok(q && q[6] === 2 && q[4] < 281 && q[4] + q[2] > 281, `${id} is not on the lid`); }
  assert.ok(small(PIECES.kettle.small) !== small('flask'));
});

test('the iron hat goes on his head, and nobody sees it under a hood', async () => {
  const g = makeGame(); g.debugStage = field(); await g.run.prepare({ seed: 1, step: 4, weapon: 'dame' }); const { hero, things } = g.ctx;
  things.at.cape = null; things.at.brow = thing('chapel'); things.act(); assert.ok(hero.body.has('kettle')); things.at.cape = thing('coif'); things.act(); assert.ok(!hero.body.has('kettle')); things.at.cape = null; things.at.brow = null; things.act(); assert.ok(!hero.body.has('kettle')); g.dispose?.();
});

test('on the lid the fists close on the handle of a dagger, not on its blade', () => {
  for (const id in WEAPONS) if (WEAPONS[id].class === 'dagger') {
    const y = BLADES[WEAPONS[id].mesh]?.y || BLADES[id]?.y; if (!y || !TOMB.grips[id]) continue;                           // the first ones were placed by hand
    const top = TOMB.grips[id][1], h = ART.arms[id].h - 4, fist = top + (h * -y[0]) / (y[1] - y[0]); assert.ok(Math.abs(fist - 238) < 8, `${id}: his fist is at ${fist.toFixed(0)}`);
  }
});

test('under the lid everybody has a body like his own, and the head he has on the lid', async () => {
  const { BODIES, HEADS } = await import('../src/ui/slab.js'), { SURVIVORS } = await import('../src/data/survivors.js'), { who } = json('public/assets/ui/faces.json');
  for (const [id, s] of Object.entries(SURVIVORS)) { const face = s.under || id, sex = s.her ? 'her' : 'him'; if (who.includes(face)) assert.ok(HEADS[sex].includes(face) || BODIES[sex].includes(face), `${id}: tools/ui_flesh.py`); }
});
