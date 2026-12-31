// The five it takes many lives to wake (src/data/survivors.js, `late`), and the fire one of them knows (src/data/spells.js, FIRES).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { field, makeGame } from './harness.js';
import { memory } from './silent.js';
import { HINT_KEYS } from '../src/game/meta.js';
import { Chronicle } from '../src/game/chronicle.js';
import { Profile } from '../src/game/profile.js';
import { whoOf } from '../src/data/daily.js';
import { FIRES, SPELLS, pale } from '../src/data/spells.js';
import { ALL, DAILY, SURVIVORS, wakes } from '../src/data/survivors.js';
import { lastsOf } from '../src/data/weapons.js';
import { METAL, cleanLook, former } from '../src/data/wear.js';
import * as texts from '../src/data/texts.js';

const DT = 1 / 60, known = { v: 1, runs: 3, deaths: 2, hints: Object.fromEntries(HINT_KEYS.map((k) => [k, true])) }, LATE = ALL.filter((id) => SURVIVORS[id].late);
const run = (g, s) => { for (let t = 0; t < s - 1e-6; t += DT) g.frame(DT); };
function empty(who) {
  const g = makeGame({ meta: known, real: { generateZone: field(26) } }); g.run.prepare({ seed: 5, step: 3, kind: 'silence', weapon: 'epee' }); g.run.open(); g.run.co.clear(); g.run.setLid(0); g.run.eyeDone = true; g.run.state = 'place'; g.run.playing = true; g.run.hunt.left = Infinity;
  const h = g.ctx.hero; h.auto = null; h.place(0, 0, Math.PI); if (who) g.run.becomes(who); run(g, 0.5); return g;
}
function dead(g, far, { side = 0, hp = 50 } = {}) {
  const h = g.ctx.hero, e = g.ctx.director.add({ type: 'gueux', x: h.x + side, z: h.z - far, yaw: 0, group: 1, trigger: 'near', weapon: null }); e.brain.step = e.brain.hurt = () => {}; e.suspect = () => false; e.hp = e.maxHp = hp; run(g, 0.35); return e;
}
const cast = (g, id, s) => { g.ctx.input.sim.cast(FIRES.indexOf(id) + 1); run(g, s); };

test('they sleep until a great deed is done, and the road of the day never belongs to them', () => {
  assert.deepEqual(LATE, ['chevalier', 'revenant', 'masque', 'assassine', 'maitre']); const p = new Profile(memory(null)), open = () => LATE.filter((id) => wakes(p, id)); p.add('kill.chevalier'); p.add('kill.noble'); assert.deepEqual(open(), []);
  p.add('kill.chevalier', 9); p.add('kill.noble', 2); p.add('ends'); assert.deepEqual(open(), ['chevalier', 'revenant', 'masque']); p.add('unseen', 99); p.most('shadow', 9); assert.ok(!open().includes('assassine') || Date.now() < SURVIVORS.assassine.was.until); p.most('shadow', 10); assert.ok(open().includes('assassine')); for (const id of LATE) assert.ok(!DAILY.includes(id));
  for (let d = 1; d < 28; d++) assert.ok(!SURVIVORS[whoOf(`2027-01-${String(d).padStart(2, '0')}`)].late);
});

test('the noble assassin: whoever had her by the old deed keeps her, nobody gets her by it any more', () => {
  const { until } = SURVIVORS.assassine.was, had = (at) => { const p = new Profile(memory(null), () => at); p.add('unseen', 25); return p; }; assert.ok(wakes(had(until - 1), 'assassine')); assert.ok(!wakes(had(until + 1), 'assassine')); const p = had(until - 1); p.forgets(); assert.ok(!wakes(p, 'assassine'));
  const g = makeGame({ meta: known }), q = new Profile(memory(null), () => until + 1), c = new Chronicle(g.ctx, q), { hero } = g.ctx, falls = (n, sly) => { hero.act = { ...hero.act, sly }; for (let i = 0; i < n; i++) c.kill({ target: { type: 'frais', x: hero.x, z: hero.z }, attacker: hero }); };
  falls(9, 'seen'); falls(5, false); c.ending(); assert.ok(!wakes(q, 'assassine')); falls(1, 'seen'); assert.ok(!wakes(q, 'assassine')); c.ending(); assert.ok(wakes(q, 'assassine')); c.dispose(); g.dispose();
});

test('what they have is whole, and what they look like is theirs in any life', () => {
  const g = makeGame({ meta: known }); for (const seed of [3, 4]) for (const id of LATE) {
    g.run.prepare({ seed }); g.run.becomes(id); const s = SURVIVORS[id], arm = g.run.marks.first.items[0]; assert.ok(!arm.left || arm.left === lastsOf(arm), id); assert.equal(g.ctx.hero.look.as, id); assert.equal(g.ctx.hero.look.hair, s.look.hair); for (const k in s.look.dyes) assert.deepEqual(g.ctx.hero.look.dyes[k], s.look.dyes[k]); for (const a of s.also || []) assert.ok(g.run.marks.first.items.some((t) => t.id === a), a);
  }
  g.run.prepare({ seed: 5 }); assert.equal(g.ctx.hero.look.as, undefined, 'and nobody else has it'); assert.equal(g.ctx.magic.known.length, 0); g.dispose();
  assert.equal(lastsOf({ kind: 'weapon', id: SURVIVORS.masque.arm }), 0, 'the golden sword never breaks'); assert.ok(METAL[SURVIVORS.masque.look.metal]);
  const l = cleanLook(former({ ...SURVIVORS.masque.look, top: 'harnois', legs: 'jambieres', cape: 'cloak' })); assert.equal(l.metal, 'black'); assert.equal(cleanLook({ metal: 'toString' }).metal, undefined);
});

test('the flayed take him for one of them until he is very close; the others do not', () => {
  const sees = (who, type, d) => { const g = empty(who), h = g.ctx.hero, e = g.ctx.director.add({ type, x: h.x, z: h.z - d, yaw: 0, group: 1, trigger: 'sight', weapon: null }); e.brain.step = () => {}; run(g, 0.2); e.suspicion = 0; e.los = true; e.off = 0; e.d = d; g.ctx.director.noise = 0; for (let i = 0; i < 5; i++) e.suspect(0.05); const v = e.suspicion; g.dispose(); return v; };
  assert.ok(sees(null, 'gueux', 5) > 0); assert.equal(sees('revenant', 'gueux', 5), 0); assert.ok(sees('revenant', 'gueux', 1.2) > 0); assert.ok(sees('revenant', 'noble', 5) > 0);
});

test('the three fires: he knows them from the start, they are on no page, and they cost him nothing of his mind', () => {
  const things = JSON.parse(fs.readFileSync(new URL('../public/assets/ui/things.json', import.meta.url))).things; for (const id of FIRES) { assert.ok(!Object.keys(SPELLS).includes(id) && pale(id)); assert.ok(texts.SPELLS[id].effect && things.includes(id) && fs.existsSync(new URL(`../public/assets/ui/large/${id}.webp`, import.meta.url)), id); }
  const g = empty('maitre'), { magic, mind } = g.ctx; assert.deepEqual(magic.known.map((t) => t.id), FIRES); assert.equal(mind.top, 1); dead(g, 4); for (const id of FIRES) cast(g, id, 1.6); assert.ok(magic.known.every((t) => t.wait > 0)); assert.ok(mind.top === 1 && mind.value === 1, 'he is still himself');
  assert.equal(magic.learn('tear', 'spell1'), 'spell1'); assert.deepEqual(magic.known.map((t) => t.id), ['cautere', 'tear', 'brasier'], 'a black page takes the place of one, like any other'); g.dispose();
});

test('Cautery gives him strength and is over soon after', () => {
  const g = empty('maitre'), { hero } = g.ctx; hero.light = 0.3; cast(g, 'cautere', 1); assert.ok(hero.light > 0.6 && hero.light <= g.ctx.relics.maxLight, String(hero.light)); run(g, 1); assert.equal(magicLeft(g), 0); g.dispose();
});
const magicLeft = (g) => g.ctx.magic.running.length;

test('Firebrand burns whoever it was for, for longer than any other fire, and goes over to who is close', () => {
  const g = empty('maitre'), { relics } = g.ctx, a = dead(g, 5), b = dead(g, 5, { side: 1 }), c = dead(g, 9.5); cast(g, 'brandon', 1.4); assert.ok(relics.burning(a) && relics.burning(b) && !relics.burning(c)); b.place?.(9, 9); b.x = b.z = 9; run(g, 3); assert.ok(relics.burning(a)); run(g, 3); assert.ok(!relics.burning(a)); assert.ok(a.hp < 47.5 && c.hp === 50, String(a.hp)); g.dispose();
});

test('Blaze takes everybody in front of him, and nobody behind; somebody else’s is only seen here', () => {
  const g = empty('maitre'), { relics } = g.ctx, a = dead(g, 2.5), b = dead(g, 5, { side: 2 }), c = dead(g, -2.5), d = dead(g, 9); cast(g, 'brasier', 1.8); assert.ok(a.hp < 50 && b.hp < 50, `${a.hp} ${b.hp}`); assert.ok(relics.burning(a)); assert.equal(c.hp, 50); assert.equal(d.hp, 50); assert.equal(magicLeft(g), 0);
  run(g, 4); const hp = a.hp, n = relics.first.fronts.length; relics.first.runs({ x: 0, z: 0 }, Math.PI, { ...SPELLS.brasier, shown: true }, { dmg: 0.8 }); assert.equal(relics.first.fronts.length, n + 1); run(g, 1.5); assert.equal(a.hp, hp); g.dispose();
});
