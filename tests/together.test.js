// The lake of the White Lady and the castle of the scholars, for two and three of them: who is asked, who is given what, and what the others see of it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { phones } from './net.hub.js';
import { MEETS } from '../src/data/meets.js';

const all = (h, code) => Promise.all(h.all.map((p) => p.do(code)));
// They stand where they are put. pages: what each of them has come across; shown: what he has seen because another one had; ans: what he answers.
const there = async (n, set, f, start) => {
  const h = await phones(n, { idle: true, start: { step: 4, weapon: 'epee', ...start } }); try {
    await all(h, `const { ui } = T.ctx; T.pages = []; T.shown = []; T.ans = []; T.slow = 0; ui.vision = async (o) => { (o.turn ? T.shown : T.pages).push([o.art].flat()[0]); return true; }; ui.unveils = async (o) => { (o.turn ? T.shown : T.pages).push(o.art); return o.turn ? null : 'take'; }; ui.meet = async (o) => { if (o.turn) { T.shown.push(o.art); return null; } T.pages.push(o.art); return T.ans.shift() ?? 'no'; }; ${set}`);
    await h.gather(); await all(h, 'T.game.run.open()'); await h.run(3, { until: async () => (await all(h, 'return T.game.run.playing && !T.ctx.hero.auto')).every(Boolean) }); await all(h, 'T.game.god = true; T.game.run.hunt.left = Infinity'); await f(h, h.all); for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), []);
  } finally { await h.close(); }
};
const at = (mark, dx, dz) => `const m = T.ctx.build.marks.${mark}, o = T.ctx.hero; o.auto = null; o.place(m.x + ${dx}, m.z + ${dz}, Math.PI);`, LAKE = 'const l = T.game.run.lake; return [l.state, +l.her.k.toFixed(1), +l.her.x.toFixed(1), +l.her.z.toFixed(1)]';

test('the lake: each of them sees her, she comes to one of them, and there is one dagger', () => there(2, 'T.game.run.lake.sure = true;', async (h, [a, b]) => {
  assert.deepEqual(await all(h, 'return T.ctx.build.scene'), ['lac', 'lac']); await a.do(at('lake', 0, 3)); await h.run(1); await b.do(at('lake', 1, 3.1)); await h.run(9, { until: async () => (await all(h, 'return T.pages.length + T.shown.length && T.game.run.playing')).every(Boolean) }); const first = await all(h, 'return [T.pages.length, T.shown.length, ...T.pages, ...T.shown]'); for (const p of first) { assert.equal(p.length, 3, `once: ${first.join(' | ')}`); assert.match(p[2], /^dame_/); } assert.equal(first[0][2], first[1][2], 'the same painting'); assert.equal(first[0][0] + first[1][0], 1, 'one of them has come across it'); await all(h, 'T.pages.length = T.shown.length = 0');
  await b.do("T.ans = ['stays'];" + at('lake', 0.3, 0.9)); await h.run(0.4); await a.do(at('lake', -0.5, 0.9)); await h.run(3.6); let [p, q] = await all(h, LAKE); assert.ok(Math.abs(p[2] - q[2]) < 1 && Math.abs(p[3] - q[3]) < 1.4, `the same for both: ${p} ${q}`); assert.notEqual(p[0], 'gone');
  await h.run(8); [p, q] = await all(h, LAKE); assert.deepEqual([p[0], q[0], p[1], q[1]], ['gone', 'gone', 0, 0]); const [x, y] = await all(h, 'return [T.pages, T.ctx.things.has("dame") || T.ctx.ui.log.some((l) => /dame/.test(l) && !/lac|vision/.test(l)), T.game.run.playing]'); assert.deepEqual(x, [[], false, true], 'he has not been asked'); assert.deepEqual(y[0], ['lac', 'dame_dague']); assert.ok(y[2]);
  await a.do(at('lake', 0, 4)); await h.run(0.5); await a.do(at('lake', 0, 0.8)); await h.run(2); assert.equal((await a.do('return T.pages.length')), 0, 'nobody is there any more');
}));

test('the lake: whoever she was going to is not there any more: she goes back, and the other one may ask', () => there(2, 'T.game.run.lake.sure = true;', async (h, [a, b]) => {
  await a.do(at('lake', 1, 3.1)); await b.do(at('lake', 0, 3)); await h.run(4); await b.do("T.ans = ['stays'];" + at('lake', 0, 0.8)); await h.run(6, { until: async () => (await a.do('return T.game.run.lake.by')) === 1 }); assert.equal(await a.do('return T.game.run.lake.by'), 1);
  await b.do('T.party.close()'); await h.rest(3500); await h.run(5); assert.deepEqual(await a.do('const { her, at: { lady } } = T.game.run.lake; return [her.k, Math.hypot(her.x - lady.x, her.z - lady.z) < 0.1]'), [1, true]);
  await a.do("T.ans = ['pulls'];" + at('lake', 0, 0.8)); await h.run(7); assert.deepEqual(await a.do('return [T.pages.at(-1), T.game.run.lake.state, T.game.run.lake.her.k]'), ['lac', 'gone', 0]);
}));

test('the ledge: one flame is enough for three, whoever has it, and they all see the castle', () => there(3, '', async (h, [a, b, c]) => {
  const next = 'return T.game.run.onward(T.ctx.build.exits[0]).next.scene', quiet = "for (const n of T.game.run.plan.steps.flat()) delete n.rare; const { ledge } = T.game.run; ledge.done = false; T.ctx.meta.road = { lives: {} }; T.ctx.meta.runs = 20;"; await all(h, quiet + 'T.ctx.director.leave(); T.game.run.hunt.pack = [];');
  assert.notEqual(await a.do(next), 'neige'); await c.do('T.game.run.boons.warm = 2'); await h.run(0.5); assert.deepEqual(await all(h, 'return T.game.run.ledge.flame()'), [2, 2, 2]); await c.do('T.ctx.mind.top = 0.9'); await h.run(0.5); assert.deepEqual(await all(h, 'return [T.game.run.ledge.flame(), T.game.run.ledge.flame(false)]'), [[0, 2], [0, 2], [0, 2]]);
  await c.do('T.ctx.mind.top = 1'); await h.run(0.5); await a.do("const { run } = T.game, x = T.ctx.build.exits[0], m = { i: 0, t: T.ctx.net.epoch + 1, ...run.onward(x) }; T.ctx.net.say('pass', m); T.ctx.net.on_pass(m)"); await h.run(9, { until: async () => (await all(h, "return T.game.run.state === 'place' && T.game.run.playing && !T.ctx.hero.auto && T.ctx.build.scene === 'neige'")).every(Boolean) });
  assert.deepEqual(await all(h, 'return T.ctx.build.scene'), ['neige', 'neige', 'neige']); assert.deepEqual(await all(h, 'return [T.game.run.ledge.done, T.game.run.lake.due]'), [[true, false], [true, false], [true, false]]); await all(h, 'T.pages.length = T.shown.length = 0'); await b.do(at('ledge', 0, 0)); await h.run(4); assert.deepEqual(await all(h, 'return T.pages'), [[], ['scholars'], []]); assert.deepEqual(await all(h, 'return T.shown'), [['scholars'], [], ['scholars']]); assert.deepEqual(await all(h, 'return T.game.run.ledge.seen'), [true, true, true]);
  await a.do(at('ledge', 0, 0)); await c.do(at('ledge', 0.5, 0.3)); await h.run(4); assert.deepEqual(await all(h, 'return T.pages'), [[], ['scholars'], []], 'they have seen it'); assert.equal(await a.do(next), 'montee');
}));

test('the door: whoever has the flame opens it for both, and without him it opens all the same', async () => {
  await there(2, "T.game.run.ledge.sure = 'gate';", async (h, [a, b]) => {
    await a.do('T.game.run.boons.warm = 0'); await h.run(0.3); await a.do(at('gate', 0, 2)); await h.run(2); assert.deepEqual(await all(h, 'return T.game.run.gate.open'), [false, false], 'he has no flame'); await b.do(at('gate', 0.8, 2.2)); await h.run(7);
    assert.deepEqual(await all(h, 'const g = T.game.run.gate; return [g.open, g.k, !!T.ctx.world.solids[g.at.solid].off, T.game.run.playing]'), [[true, 1, true, true], [true, 1, true, true]]); assert.equal(await a.do('return T.game.run.onward(T.ctx.build.exits[0]).next.scene'), 'salle');
  });
  await there(2, "T.game.run.ledge.sure = 'gate';", async (h, [a, b]) => { await a.do('T.game.run.boons.warm = 0'); await h.run(0.5); await b.do('T.party.close()'); await h.rest(3500); await a.do(at('gate', 0, 2)); await h.run(7); assert.equal(await a.do('return T.game.run.gate.k'), 1); });
});

test('the hall: the gesture is for whoever comes first, the other one sees it given', () => there(2, "T.game.run.ledge.sure = 'hall';", async (h, [a, b]) => {
  const to = 'const m = T.ctx.build.marks.hall, o = T.ctx.hero; o.auto = null; o.place(m.to.x * 1.4, m.to.z + 0.8, 0);'; await b.do(to); await h.run(0.5); await a.do(to); const seen = new Set(); await h.run(20, { until: async () => { seen.add(await a.do('return T.game.run.hall.old?.id')); return (await b.do('return T.game.run.playing')) && (await a.do('return T.game.run.hall.given')); } });
  assert.deepEqual(await all(h, 'return T.ctx.magic.known.map((t) => t.id)'), [[], ['lueur']]); assert.deepEqual(await all(h, 'return T.pages'), [[], ['scholars_hands']]); assert.deepEqual(await all(h, 'return T.shown'), [['scholars_hands'], []]); for (const id of ['master_looks', 'master_gives']) assert.ok(seen.has(id), `${id}: ${[...seen]}`); await h.run(3); assert.deepEqual(await all(h, 'return [T.game.run.playing, T.game.run.hall.fire]'), [[true, null], [true, null]]);
}));

test('the hall: whoever was in front of the old man is not there any more, and he waits for the other one', () => there(2, "T.game.run.ledge.sure = 'hall';", async (h, [a, b]) => {
  const to = 'const m = T.ctx.build.marks.hall, o = T.ctx.hero; o.auto = null; o.place(m.to.x * 1.4, m.to.z + 0.8, 0);'; await b.do(to); await h.run(3); assert.equal(await a.do('return T.game.run.hall.by'), 1); await b.do('T.party.close()'); await h.rest(3500); await h.run(0.5); assert.equal(await a.do('return T.game.run.hall.old?.id ?? "master"'), 'master'); await a.do(to); await h.run(18); assert.deepEqual(await a.do('return T.ctx.magic.known.map((t) => t.id)'), ['lueur']);
}));

// The places he kept (tests/woods.test.js), for two of them.
const burn = 'for (const e of [...T.ctx.enemies]) if (!e.strings && !/teeth|duty/.test(e.group)) T.game.scorch(e, 99);', by = (p, x, z) => p.do(`const o = T.ctx.hero; o.auto = null; o.place(${x}, ${z}, Math.PI);`), both = (h, code) => async () => (await all(h, `return ${code}`)).every(Boolean);
const till = async (h, s, code) => { const is = both(h, code); await h.run(s, { pace: 5, until: is }); assert.ok(await is(), code); };

test('the hide: the bucket comes down for both of them, what is in it is there once, and both see it go up again', () => there(2, "T.game.run.at = 'foret_affut'; T.ctx.hero.unseen = 1e9;", async (h, [a, b]) => {
  const { x, z } = await a.do('const { x, z } = T.ctx.build.marks.hide; return { x, z }'); await by(a, x - 2, z + 4); await by(b, x + 1.6, z + 4); await h.run(0.5); for (let n = 0; n < 6; n++) { await all(h, burn); await h.run(0.3); }          // one of them may just have been passed on to the other phone, and is nobody's for a moment
  await till(h, 20, "T.game.run.above.state === 'down'"); await by(b, x + 0.3, z + 1.5); await till(h, 10, '!!T.game.run.above.box?.done'); await till(h, 12, "T.game.run.above.state === 'over'");
}));

test('the traps: an iron that has closed under one of them is closed for the other, and one of the dead leaves its foot in it on both phones', () => there(2, "T.game.run.at = 'foret_piege'; T.ctx.hero.unseen = 1e9;", async (h, [a, b]) => {
  const [p, q] = await a.do('return T.game.run.traps.list.map((t) => [t.x, t.z])'), foot = (who, [x, z]) => `T.ctx.bus.emit('foot', { who: ${who}, x: ${x}, z: ${z}, side: 'R', speed: 1, yaw: 0 });`, set = 'T.game.run.traps.list.map((t) => t.set)';
  await by(b, p[0], p[1] + 1); await b.do(foot('T.ctx.hero', p)); await h.run(0.5); assert.deepEqual((await all(h, `return ${set}`)).map((l) => l.slice(0, 3)), [[false, true, true], [false, true, true]]);
  for (let n = 0, shut = false; n < 20 && !shut; n++) { for (const f of [a, b]) await f.do(`const e = T.ctx.enemies.find((o) => o.alive && !o.strings && o.legs === 2 && o.mass <= 1.5); if (e && ${set}[1]) { ${foot('e', q)} }`); await h.run(0.1); shut = (await all(h, `return !${set}[1]`)).some(Boolean); }          // one of them may just have been passed on to the other phone, and is nobody's for a moment
  await till(h, 4, 'T.ctx.enemies.some((e) => e.legs < 2)'); assert.deepEqual((await all(h, `return ${set}[1]`)), [false, false]);
}));

test('the guards’ tower and the small white cairn: what is done to a stone is done on both phones', async () => {
  await there(2, "T.game.run.at = 'ruines_ronde'; T.ctx.hero.unseen = 1e9;", async (h) => { await all(h, burn); await till(h, 60, '(T.ctx.enemies.find((e) => e.spawn.duty)?.spawn.duty.cut || 0) >= 1'); });
  await there(2, "T.game.run.at = 'falaises_dents';", async (h, [a, b]) => {
    await all(h, burn); const { x, z } = await a.do('const { x, z } = T.game.run.proud.at; return { x, z }'); await by(a, x - 1.4, z + 1.6); await by(b, x + 1.3, z + 1.6); await h.run(1.5); await by(b, x + 0.35, z + 0.8);
    await till(h, 6, 'T.game.run.proud.bare'); await till(h, 4, 'T.game.run.proud.down && T.game.run.proud.her.aware');
  });
});

test('under the great oak: both of them go down, find the same rooms and one chest between them, and come up at the same place', () => there(2, "T.game.run.at = 'foret_arrache'; T.ctx.hero.unseen = 1e9;", async (h, [a, b]) => {
  await h.run(0.3); const go = async (p, which) => { const n = await a.do('return T.ctx.net.epoch'); await all(h, `if (T.game.run.node.up) T.ctx.director.leave(); T.ctx.hero.auto = null; const x = T.ctx.build.exits.find((e) => ${which}), o = T.ctx.hero; o.x = o.body.x = x.x; o.z = o.body.z = x.z`); await h.run(14, { until: both(h, `T.ctx.net.epoch > ${n} && T.game.run.playing && !T.ctx.hero.auto`) }); assert.ok(await both(h, `T.ctx.net.epoch === ${n + 1}`)()); };
  await all(h, "Object.assign(T.ctx.build.marks.below, { skin: 'gouffre', size: 'moyen', floors: 2, vault: false })"); const top = await a.do('return T.game.run.node.id'), see = 'const { node, marks, zone } = T.ctx.build, n = T.game.run.node || node || zone?.node; return JSON.stringify([n?.id, n?.deep, marks.donjon])';
  const dead = 'T.ctx.enemies.filter((e) => !e.alive).map((e) => e.nid).join()'; for (let n = 0; n < 6; n++) { await all(h, burn); await h.run(0.3); } const [fallen] = await all(h, `return ${dead}`); assert.ok(fallen.length); await a.do("T.game.run.marks.empties('e 1')"); await h.run(0.3);
  await go(a, 'e.trail'); let l = await all(h, see); assert.equal(l[0], l[1]); assert.match(l[0], /"last":false/); await go(b, 'e.trail'); l = await all(h, see); assert.equal(l[0], l[1]); assert.match(l[0], /"last":true/);
  assert.equal(new Set(await all(h, "return T.game.run.marks.list.filter((m) => m.who === 'donjon').map((m) => m.uid).join()")).size, 1);
  await go(a, 'e.back'); assert.deepEqual(await all(h, 'return !!T.ctx.build.marks.donjon'), [false, false]); assert.deepEqual(await all(h, 'return T.game.run.node?.id ?? null'), [top, top]); assert.deepEqual(await all(h, 'return T.ctx.build.scene'), ['arrache', 'arrache']);
  const far = await all(h, 'const x = T.ctx.build.exits.find((e) => e.trail), o = T.ctx.hero; return Math.hypot(o.x - x.x, o.z - x.z) - x.r'); for (const d of far) assert.ok(d > 0 && d < 4, `${far}`); assert.deepEqual(await all(h, `return ${dead}`), [fallen, fallen]); assert.deepEqual(await all(h, "return T.game.run.marks.reaches('e 1')"), [false, false]);
}));

// Those who wait (tests/waiting.test.js), for two of them. ans: what each of them hears on the page, one word after the other.
const met = (key, f) => there(2, `T.game.run.meets.sure = '${key}'; T.ctx.hero.unseen = 1e9; T.ctx.ui.unveils = async (o) => { (o.turn ? T.shown : T.pages).push(o.art); return o.turn ? null : 'take'; }; ui.meet = async (o) => { if (o.turn) { T.shown.push(o.from ?? null); return null; } T.pages.push(o.from ?? null); const l = T.ans.shift(); if (!l) return null; for (const id of l) o.hears(id); return 'heard'; };`, f, { kind: 'solitude', biome: MEETS[key].lands[0] });
const faces = (p, ...ans) => p.do(`T.ans = ${JSON.stringify(ans)}; const { at } = T.game.run.meets.at, o = T.ctx.hero; o.auto = null; o.place(at.x, at.z + 0.1, Math.PI);`), away = (p) => p.do('const { at } = T.game.run.meets.at, o = T.ctx.hero; o.auto = null; o.place(at.x, at.z + 4, Math.PI);');
const holds = (p, id) => p.do(`const { thing } = await import(T.kept.replace('kept.js', 'things.js')); T.ctx.things.accept(thing('${id}')); return T.ctx.things.has('${id}');`), kills = "const m = T.game.run.meets; m.finds({ x: m.who.body.x, y: 1, z: m.who.body.z, dir: { x: 0, y: 0, z: -1 } });";

test('the woman behind her window: she takes one of them for him, and it is dark for both', () => met('femme_fenetre', async (h, [a, b]) => {
  assert.deepEqual(await all(h, 'return [T.game.run.meets.who.here, T.ctx.stage.flames.size]'), [[true, 1], [true, 1]]); await faces(b, ['fenetre1', 'fenetre6']); await till(h, 6, "T.game.run.meets.who.body.anim.still.name.endsWith('_kept')"); await away(b); await h.run(0.5);
  await faces(a, ['fenetre1', 'fenetre6', 'fenetre_oui']); await till(h, 8, 'T.game.run.meets.who.gone && T.ctx.stage.flames.size === 0'); assert.deepEqual(await all(h, 'return T.pages'), [[null], [null]], 'each of them has it said to him from the beginning'); assert.deepEqual(await all(h, "return [T.ctx.things.has('coat'), T.game.run.meets.mark.done]"), [[true, true], [false, true]]);
}));

test('the soldier on his feet: his head is down for both, the one who is invited gets the key, and he falls once', () => met('garde_adosse', async (h, [a, b]) => {
  const [p, q] = await all(h, 'const { first, def } = T.game.run.meets; return [first, def.tells[first]]'), still = (id) => `T.game.run.meets.who.body.anim.still?.name === '${id}'`; assert.ok(p[1]); assert.deepEqual(p, q, 'he tells them the same'); await faces(a, p); await till(h, 6, still('gazes_kept')); await away(a); await h.run(0.5);
  assert.ok(await holds(b, 'invitation')); await faces(b, [p[1], 'shows']); await till(h, 8, still('gazes_duty') + ' && T.game.run.meets.who.k === 1'); await till(h, 4, 'T.game.run.playing'); assert.deepEqual(await all(h, 'return T.pages'), [[p[0]], [p[0]]]); assert.deepEqual(await all(h, "return [T.ctx.things.has('cle'), T.ctx.things.has('invitation'), T.game.run.meets.keys || false]"), [[false, false, true], [true, false, false]]);
  await a.do(kills); await till(h, 4, "T.game.run.meets.who.dead && T.game.run.meets.who.body.loose.some((l) => l.weapon === 'lance')"); await b.do(kills); assert.deepEqual(await all(h, "return T.game.run.meets.who.body.loose.filter((l) => l.weapon === 'lance').length"), [1, 1]);
}));

test('the soldier on the ground: one of them has brought the letter and is given his arms, and both see him go', () => met('garde_affale', async (h, [a, b]) => {
  const [p, q] = await all(h, 'return T.game.run.meets.first'); assert.ok(p); assert.equal(p, q); assert.ok(await holds(b, 'lettre_ouverte')); await faces(b, [p, 'shows']); await till(h, 6, 'T.game.run.meets.who.read !== undefined'); await till(h, 4, 'T.game.run.playing'); assert.deepEqual(await all(h, "return [T.ctx.things.has('estoc'), T.ctx.things.has('chapel'), T.ctx.things.has('lettre_ouverte')]"), [[false, false, false], [true, true, false]]);
  await till(h, 9, 'T.game.run.meets.who.rises >= 3'); await h.run(2, { pace: 5 }); const [x, y] = await all(h, 'const { body: o } = T.game.run.meets.who; return [o.x, o.z]'); assert.ok(Math.hypot(x[0] - y[0], x[1] - y[1]) < 0.6, `the same place on both: ${x} ${y}`); await faces(a, [p]); await h.run(2); assert.deepEqual(await a.do('return T.pages'), [], 'he does not speak any more');
}));

test('the soldiers: what one of them takes from the dead is not there for the other', () => met('garde_affale', async (h, [a, b]) => {
  await a.do(kills); const hat = "T.game.run.marks.list.find((m) => m.uid === 'met chapel')"; await till(h, 4, `T.game.run.meets.who.dead && ${hat}?.items.length === 1`); await b.do(`const m = ${hat}, o = T.ctx.hero; m.asked = false; m.away = true; o.auto = null; o.place(m.x, m.z + 0.3, Math.PI);`);
  await till(h, 6, `${hat}.done`); assert.deepEqual(await all(h, "return T.ctx.things.has('chapel')"), [false, true]);
}));
