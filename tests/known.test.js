// Some of those one meets know one of the small things he carries, and give something for it. The real game, without a picture: see harness.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { field, makeGame } from './harness.js';
import { MEETS } from '../src/data/meets.js';
import { TRINKETS } from '../src/data/items.js';
import { KNOWN } from '../src/data/texts.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { pocket } from '../src/game/pockets.js';
import { thing } from '../src/game/things.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, KNOW = Object.keys(MEETS).filter((k) => MEETS[k].knows);
const settle = async (g, s) => { for (let t = 0; t < s; t += DT) { g.frame(DT); await null; } }, who = (g) => g.run.meets.who, has = (g, id) => g.ctx.things.has(id);
// A bare field, and somebody beside the way.
function there(key, give = true) {
  const M = MEETS[key], z = -4, made = (node) => { const b = field(26)(node); b.lanes = [Array.from({ length: 49 }, (_, i) => [0, 24 - i])]; b.marks = { meet: { key, x: 1.8, z, yaw: 0, side: -1, solid: 0, at: { x: 1.8, z: z + M.near }, ...(M.lit && { light: 0 }), ...(M.stool && { stool: { x: 1.8 + M.stool[0], z: z + M.stool[1] } }), ...(M.him && { him: { x: 1.8, z } }) } }; b.solids = [{ type: 'circle', x: 1.8, z, r: M.body, h: 1.4, vision: false }]; return b; };
  const g = makeGame({ meta: known, real: { generateZone: made } }); g.run.prepare({ seed: 5, step: 4, kind: 'solitude', weapon: 'epee' }); g.run.rift.clear(); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity; g.ctx.hero.auto = null; g.ctx.hero.place(0, 6, Math.PI);
  if (give) g.ctx.things.accept(thing(M.knows)); return g;
}
const nears = (g) => { const { at } = g.ctx.build.marks.meet; g.ctx.hero.place(at.x, at.z + 0.1, Math.PI); };
// Shows it to whoever is there, at the first thing he says, and gives back the page.
async function shows(key, s = 9, how = 'shows') {
  const g = there(key), { ui } = g.ctx; let page = null; ui.answers = async (o) => { page = o; if (!o.talk) return how; await null; o.hears(o.talk[0].id); if (how !== 'shows') return 'heard'; o.hears('shows'); return 'heard'; }; nears(g); await settle(g, s); assert.ok(page, key); return { g, page };
}

test('each of them has his words, and knows something that can be found', () => {
  assert.deepEqual(Object.keys(KNOWN).filter((k) => k !== 'leave').sort(), [...KNOW].sort()); for (const key of KNOW) { assert.ok(TRINKETS[MEETS[key].knows], key); assert.ok(KNOWN[key].show && KNOWN[key].says, key); }
});

test('nothing is asked of whoever has not got it; whoever has it can also keep it', async () => {
  for (const key of KNOW) {
    const g = there(key, false); let page = null; g.ctx.ui.answers = async (o) => { page = o; return null; }; nears(g); await settle(g, 2); assert.ok(page, key); assert.ok(!JSON.stringify(page.ways || page.talk).includes('"shows"'), key); g.dispose();
    const h = there(key); page = null; h.ctx.ui.answers = async (o) => { page = o; return null; }; nears(h); await settle(h, 2); assert.ok(has(h, MEETS[key].knows), key);
    if (page.talk) for (const q of page.talk) assert.ok(q.id === 'shows' || (q.answers.some((a) => a.to === 'shows') && q.answers.some((a) => a.to !== 'shows')), `${key} ${q.id}`); else assert.deepEqual(page.ways.map((w) => [w.how, !!w.text]), [['yes', true], ['shows', true], ['no', true]], key); h.dispose();
  }
});

test('those who speak take it once, and give something for it', async () => {
  for (const [key, got] of [['manteau', ['coat']], ['porte', ['alliance']], ['compteur', ['salve', 'flask']], ['aveugle', []]]) {
    const { g } = await shows(key), { knows } = MEETS[key]; assert.ok(!has(g, knows), `${key}: he has given it`); for (const id of got) assert.ok(has(g, id), `${key}: ${id}`); if (key === 'aveugle') assert.ok(g.ctx.ui.log.some((l) => l.startsWith('page')), 'one reads it');
    if (key === 'manteau') assert.ok(!who(g).coat && who(g).bare); assert.ok(g.run.meets.mark.done && who(g).here && !who(g).dead, `${key}: he is still there`); assert.equal(g.ctx.hero.phase, 'free'); assert.ok(g.run.playing && !g.paused, key); g.dispose();
  }
});

test('the soldier on his feet has been waiting for whoever is invited; the one on the ground leaves his arms', async () => {
  const a = (await shows('garde_adosse')).g; assert.ok(has(a, 'cle') && !has(a, 'invitation')); assert.ok(!who(a).here && !who(a).dead); assert.ok(a.run.playing && !a.paused); a.dispose();
  const b = (await shows('garde_affale')).g; assert.ok(has(b, 'estoc') && has(b, 'chapel') && !has(b, 'lettre_ouverte')); assert.ok(!who(b).here && !who(b).dead); assert.equal(b.ctx.hero.phase, 'free'); assert.ok(b.run.playing && !b.paused); b.dispose();
});

test('the seamstress leaves his lips alone, and the woman at the cradle goes on singing', async () => {
  const a = (await shows('couturiere')).g; assert.equal(a.run.boons.sewn, 0); assert.ok(!has(a, 'de')); assert.ok(a.ctx.hero.light > 0.95); a.dispose(); const b = (await shows('couturiere', 9, 'yes')).g; assert.ok(b.run.boons.sewn > 0 && has(b, 'de')); b.dispose();
  const c = (await shows('nourrice')).g; assert.ok(!has(c, 'doll') && !who(c).up && who(c).k === 1); assert.ok(c.ctx.things.onHim.length + c.ctx.things.inBag.length > 1, 'something else'); c.dispose();
});

test('the players always lose against it, the gravedigger takes the tooth for his fifteen coins, and the scholar gives all he has', async () => {
  for (let i = 0; i < 4; i++) { const { g } = await shows('osselets', 6); assert.ok(g.ctx.things.coins >= 18 && g.ctx.things.coins <= 30, `${g.ctx.things.coins}`); assert.equal(who(g).up, undefined, 'nobody gets up'); g.dispose(); }
  const g = (await shows('dernier_fossoyeur')).g; assert.ok(g.run.boons.paid > 0 && g.ctx.things.coins === 0 && !has(g, 'dent_or')); assert.ok(!who(g).here); g.dispose();
  const h = (await shows('erudit_mourant')).g; assert.ok(has(h, 'lunettes') && h.ctx.ui.log.some((l) => l.startsWith('page'))); assert.ok(!who(h).dead); h.dispose();
});

test('the others know that it has been given: nobody is asked again, and nothing of theirs is taken', () => {
  for (const key of KNOW) { const g = there(key), talks = MEETS[key].talks; if (talks) g.run.meets.told('hears', 'shows', 1); else g.run.meets.told('shows', null, 1); assert.ok(g.run.meets.mark.done && has(g, MEETS[key].knows), key); for (let i = 0; i < 300; i++) g.run.meets.update(DT); assert.ok(!who(g).up && !who(g).came, `${key}: nobody attacks`); g.dispose(); }
});

test('the dead on the way to somebody often have what he knows, once', () => {
  const g = there('manteau', false), { run } = g, step = run.plan.steps.findIndex((l) => l.some((n) => n.id === String(run.node.id).replace('*', ''))); assert.ok(step >= 0); for (const l of run.plan.steps) for (const n of l) delete n.meet; assert.equal(run.meets.wants(), null);
  run.plan.steps[step + 1][0].meet = 'compteur'; assert.equal(run.meets.wants(), 'horse'); let n = 0, all = 0; for (let i = 0; i < 1500; i++) { run.offered.clear(); const t = pocket(run, 'frais'); if (t?.kind === 'trinket') { all++; if (t.id === 'horse') n++; } } assert.ok(n > all * 0.5 && n < all, `${n} of ${all}`);
  run.offered.add('horse'); assert.equal(run.meets.wants(), null); g.dispose();
});
