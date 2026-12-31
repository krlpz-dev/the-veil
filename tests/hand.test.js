import test from 'node:test';
import assert from 'node:assert/strict';
import { makeGame, play, Bot } from './harness.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { LEAVES } from '../src/data/leaves.js';
import { ENDING, LEAVES as LEAF } from '../src/data/texts.js';
import { SEG } from '../src/anim/skeleton.js';

const known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) };
// The end again, by somebody who has seen it before. read: how many of the leaves he has read.
async function ends(read, before = 1) {
  const g = makeGame({ meta: { ...known, victories: before, leaves: { n: read, at: 0 } } }), { hero } = g.ctx; g.ctx.kit.clothes = async () => {}; await g.run.prepare({ seed: 8, step: 9, kind: 'fin', weapon: 'epee' }); g.run.open(); g.god = true;
  const bot = new Bot(g, 'expert', 4); await play(g, bot, { max: 25, until: () => g.ctx.director.engaged > 0 }); for (const e of g.ctx.enemies) e.hp = 0.05; await play(g, bot, { max: 60, until: () => g.run.state === 'over' }); g.ctx.input.sim.stick(0, 0); return { g, bot, hero, ui: g.ctx.ui };
}
const said = (ui, l) => ui.log.some((q) => q.startsWith(l));

test('whoever has not read them all, or has never been there, finds the end he knows', async () => {
  for (const [read, before] of [[LEAVES.length - 1, 1], [LEAVES.length, 0]]) { const { g, bot, ui } = await ends(read, before); await play(g, bot, { max: 60, until: () => g.run.state === 'place' && g.run.step === 1 }); assert.ok(said(ui, 'vision:malthaus') && said(ui, ENDING.gone) && !said(ui, ENDING.writes) && !said(ui, 'vision:tranche')); g.dispose(); }
});

test('nobody has to: after a while he gets up, and it ends as it always has', async () => {
  const { g, ui } = await ends(LEAVES.length); await play(g, null, { max: 20, until: () => g.run.scribe.open }); assert.ok(g.run.scribe.open && said(ui, ENDING.writes));
  await play(g, null, { max: 140, until: () => g.run.state === 'place' && g.run.step === 1 }); assert.ok(said(ui, 'vision:malthaus') && !said(ui, 'vision:tranche')); assert.equal(g.ctx.meta.depth, 1); assert.ok(said(ui, 'called:malthaus') && !said(ui, `names:${LEAF.sign}`), 'his name is over the painting, and only there'); g.dispose();
});

test('his hand is cut off: he lifts his head, and the night is no deeper than it was', async () => {
  const { g, hero, ui } = await ends(LEAVES.length); let deeds = 0; g.ctx.bus.on('deed', (e) => { if (e.of === 'hand') deeds++; }); await play(g, null, { max: 20, until: () => g.run.scribe.open });
  const { scribe } = g.run, b = scribe.him.body; hero.place(b.x, b.z + 1.35, Math.PI); await play(g, null, { max: 0.6 }); const s = g.ctx.input.sim; s.line(1, 0, 130, 70);
  await play(g, null, { max: 2, until: () => scribe.cut }); if (!scribe.cut) { s.line(-1, 0, 130, 70); await play(g, null, { max: 3, until: () => scribe.cut }); } assert.ok(scribe.cut, 'steel has found it'); assert.ok(b.missing & (1 << SEG.foreR)); let light = 0;
  await play(g, null, { max: 60, until: () => { light = Math.min(light, g.ctx.stage.lights.dark); return g.run.state === 'place' && g.run.step === 1; } });
  const at = (l) => ui.log.findIndex((q) => q.startsWith(l)); assert.ok(at('vision:ecrit') >= 0 && at('vision:tranche') > at('vision:ecrit') && at('vision:leve') > at('vision:tranche') && at('vision:aube') > at('vision:leve') && at('title') > at('vision:aube')); assert.ok(!said(ui, 'vision:malthaus') && !said(ui, ENDING.gone));
  assert.ok(light < -0.5, 'one sees more than one ever did'); assert.equal(deeds, 1); assert.equal(g.ctx.meta.victories, 2); assert.equal(g.ctx.meta.depth, 0); assert.equal(g.ctx.stage.lights.dark, 0); g.dispose();
});
