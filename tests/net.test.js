// Two and three phones that play together: each one is a thread with the whole game in it (net.worker.js), and what they say to each other takes the time it takes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { phones } from './net.hub.js';
import { F, Packet, Strings, headOf, idAt, turnAt, SIZE, HEAD } from '../src/net/strings.js';
import { codeOf, newCode } from '../src/net/party.js';
import { NJ } from '../src/anim/skeleton.js';

const errors = async (h) => { for (const p of h.all) assert.deepEqual(await p.do('return T.errors'), [], `phone ${p.seat + 1}`); };
const begin = async (h) => { await h.gather(); await Promise.all(h.all.map((p) => p.do('T.game.run.open()'))); await h.run(1.5, { until: async () => (await Promise.all(h.all.map((p) => p.do("return T.game.run.state === 'place' && T.ctx.net?.allies.every((a) => a.here)")))).every(Boolean) }); };
const all = (h, code) => Promise.all(h.all.map((p) => p.do(code)));

test('a body goes through the wire and comes out the same', () => {
  const quat = new Float32Array(NJ * 4), pos = new Float32Array(NJ * 3); for (let i = 0; i < NJ; i++) { const q = [Math.sin(i), Math.cos(i * 2), Math.sin(i * 3 + 1), Math.cos(i + 2)], l = Math.hypot(...q); q.forEach((v, k) => { quat[i * 4 + k] = v / l; }); } pos.set([-12.34, 0.97, 41.2]);
  const p = new Packet(); p.begin(2, 1203, 123456); p.add({ id: 3007, turn: 9, x: -12.3, z: 41.25, yaw: -3.1, flags: 2 | F.aware | F.safe, hp: 7.25, eyes: 1.7 }, { pos, quat, missing: 0x311 }); const b = p.done(), h = headOf(b), s = new Strings();
  assert.equal(b.length, HEAD + SIZE); assert.deepEqual([h.seat, h.epoch, h.ms, h.n, idAt(h, 0), turnAt(h, 0)], [2, 1203, 123456, 1, 3007, 9]); s.push(h, 0, 1); const o = s.at(1);
  for (const [a, w] of [[o.x, -12.3], [o.z, 41.25], [o.yaw, -3.1], [o.hp, 7.25], [o.eyes, 1.7], [o.hips[0], -12.34], [o.hips[1], 0.97], [o.hips[2], 41.2]]) assert.ok(Math.abs(a - w) < 2e-3, `${a} ${w}`); assert.equal(o.missing, 0x311); assert.equal(o.flags, 2 | F.aware | F.safe);
  for (const i of [0, 4, 11, 15, 23]) { let d = 0; for (let k = 0; k < 4; k++) d += o.quat[i * 4 + k] * quat[i * 4 + k]; assert.ok(Math.abs(d) > 0.99999, `bone ${i}`); }
});

test('the code of a party survives being sent', () => {
  const c = newCode(); assert.match(c, /^[a-z2-9]{10}$/); assert.deepEqual(codeOf('#j=' + c), { host: false, code: c }); assert.deepEqual(codeOf('#h=' + c), { host: true, code: c }); assert.equal(codeOf(''), null); assert.equal(codeOf('#j=<b>'), null);
});

test('three seats, one game: the fourth stays outside, and so does another version', async () => {
  const h = await phones(5, { each: [{}, {}, {}, {}, { version: 'older' }] }); try {
    const c = h.code; await h.all[0].do(`await T.party.open('${c}')`); await h.all[4].do(`await T.party.join('${c}')`); for (const i of [1, 2]) { await h.all[i].do(`await T.party.join('${c}')`); await h.rest(400); } await h.all[3].do(`await T.party.join('${c}')`); await h.rest(400);
    assert.deepEqual(await all(h, 'return [T.party.state, T.party.me]'), [['open', 0], ['seated', 1], ['seated', 2], ['full', -1], ['old', -1]]);
    await h.all[1].do('T.party.close()'); await h.rest(3200); assert.deepEqual(await h.all[3].do('return [T.party.state, T.party.me]'), ['seated', 1], 'the place of whoever leaves is free');
  } finally { await h.close(); }
});

test('two games that are not the same: whichever is older is loaded again, and nobody is told unless that has not helped', async () => {
  const h = await phones(4, { each: [{ version: 'b', made: 2 }, { version: 'a', made: 1 }, { version: 'c', made: 3 }, { version: 'a', made: 1, stuck: true }] }), [a, b, c, d] = h.all; try {
    await a.do(`await T.party.open('${h.code}')`); await b.do(`await T.party.join('${h.code}')`); await h.rest(400); assert.deepEqual(await b.do('return [T.renewed, T.party.state]'), [['b', h.code, false], 'seeking']); assert.equal(await a.do('return T.renewed || null'), null);
    await d.do(`await T.party.join('${h.code}')`); await h.rest(400); assert.equal(await d.do('return T.party.state'), 'old'); await c.do(`await T.party.join('${h.code}')`); await h.rest(400); assert.deepEqual(await a.do('return T.renewed'), ['c', h.code, true]); assert.equal(await c.do('return T.party.state'), 'seeking');
  } finally { await h.close(); }
});

test('nobody answers, or the phone has slept: the same door again, from nothing', async () => {
  const h = await phones(2, { patience: 1 }), [a, b] = h.all; try {
    await b.do(`await T.party.join('${h.code}'); T.was = T.party.link.id`); await h.rest(3400); assert.deepEqual(await b.do('return [T.party.trouble, T.party.link.id !== T.was]'), ['nobody', true]);
    await a.do(`await T.party.open('${h.code}'); T.was = T.party.link.id; await T.party.again()`); await h.rest(3200); assert.deepEqual(await all(h, 'return [T.party.state, T.party.me, T.party.size, T.party.trouble]'), [['open', 0, 2, null], ['seated', 1, 2, null]]); assert.ok(await a.do('return T.party.link.id !== T.was && T.party.seats[0] === T.party.link.id'));
    const id = await a.do('return T.party.link.id'); await a.do('await T.party.again()'); assert.equal(await a.do('return T.party.link.id'), id, 'not while somebody is there');
  } finally { await h.close(); }
});

test('it begins on a phone that has not shown its title yet: what hangs over the picture is there all the same', async () => {
  const h = await phones(2, { idle: true, start: { step: 3, weapon: 'epee', kind: 'feu' } }); try {
    await h.all[1].do('T.ctx.ui.started = false; T.ctx.ui.stone = new Promise((ok) => { T.gone = ok; })'); await h.gather(); await h.all[0].do('T.game.run.open()'); await h.run(1.5);
    assert.deepEqual(await h.all[1].do('return [T.ctx.ui.started, T.game.run.state]'), [true, 'ready'], 'the stone is still there'); await h.all[1].do('T.gone()'); await h.run(1); assert.equal(await h.all[1].do('return T.game.run.state'), 'place');
  } finally { await h.close(); }
});

test('two of them go through the first places, and see the same dead', async () => {
  const h = await phones(2, { start: { step: 1, weapon: 'hache' }, skill: 'expert' }); try {
    await begin(h); await h.run(75, { pace: 4, until: async () => (await h.all[0].do('return T.ctx.net.epoch')) >= 103 }); await h.run(1, { pace: 2 }); await errors(h);
    const [a, b] = await all(h, 'return { epoch: T.ctx.net.epoch, node: T.ctx.node.id, zones: T.log.filter((l) => l.k === "zone").map((l) => l.node), kills: T.log.filter((l) => l.k === "kill").map((l) => l.p + ":" + l.n).sort(), mine: T.game.run.kills }');
    assert.ok(a.epoch >= 102, 'they go on'); assert.equal(a.epoch, b.epoch); assert.deepEqual(a.zones, b.zones); // Two last blows can land within the time a word takes: then each of them believes it was his. But it is the same dead, once.
    assert.deepEqual(a.kills, b.kills, 'whoever did it, everybody knows it'); assert.equal(new Set(a.kills).size, a.kills.length, 'nobody dies twice'); assert.ok(a.kills.length >= 3);
  } finally { await h.close(); }
});

// They stand still, and everything is said to them.
const still = async (n, o, f) => { const h = await phones(n, { idle: true, start: { step: 3, weapon: 'epee', kind: 'feu', biome: 'ruines' }, ...o }); try { await begin(h); await f(h, h.all); await errors(h); } finally { await h.close(); } };
// Along the way, because there is always room on it.  inside: once they have both walked in.  his: the first of the dead is moved by that phone now
const inside = (h) => h.run(4, { until: async () => (await all(h, 'return T.game.run.playing && !T.ctx.hero.auto')).every(Boolean) }), his = (p) => async () => p.do(`return T.ctx.enemies[0]?.owner === ${p.seat} && !T.ctx.enemies[0].strings`);
const put = (x, z) => `const h = T.ctx.hero, e = T.ctx.build.entry; h.x = h.body.x = e.x + ${x}; h.z = h.body.z = e.z - 3 + ${z}; h.safe = 0;`;

test('one falls, the other stays beside him and shares his light; when both are down it is over, and the next life begins for both', () => still(2, {}, async (h, [a, b]) => {
  await a.do(put(0, 0)); await b.do(put(0.9, 0)); await h.run(0.5); await b.do('T.ctx.hero.light = 0'); await h.run(0.6);
  assert.deepEqual(await b.do('return [T.game.run.state, T.game.run.fallen, T.ctx.hero.alive]'), ['place', true, false]); assert.equal(await a.do('return T.ctx.net.allies[0].alive'), false); await h.run(4.2);
  assert.deepEqual(await b.do('return [T.game.run.playing, T.game.run.fallen, T.ctx.hero.alive]'), [true, false, true]); assert.ok(Math.abs(await b.do('return T.ctx.hero.light') - 0.35) < 0.02); assert.ok(Math.abs(await a.do('return T.ctx.hero.light') - 0.8) < 0.02);
  await a.do(put(6, -3) + 'h.light = 0;'); await h.run(1); await b.do('T.ctx.hero.light = 0'); await h.run(9, { pace: 3, until: async () => (await a.do('return T.party.life')) > 1 }); await h.run(4);
  for (const r of await all(h, 'return [T.party.life, T.ctx.net.epoch, T.game.run.state, T.ctx.hero.alive, T.ctx.meta.deaths > 0, T.game.run.seed]')) assert.deepEqual(r.slice(0, 5), [2, 201, 'place', true, true]);
}));

test('whoever is met beside the way is answered once: he is gone for both of them, and what was spared is remembered by both', async () => {
  const h = await phones(2, { idle: true, start: { step: 4, weapon: 'epee', kind: 'solitude', biome: 'foret' } }), [a, b] = h.all, met = 'const r = T.game.run.meets; '; try {
    await all(h, "T.game.run.meets.sure = 'anneau'"); await begin(h); await inside(h); const seen = await all(h, met + 'return [!!r.who?.here, r.at]'); assert.equal(seen[0][0], true, 'it is there'); assert.deepEqual(seen[0], seen[1], 'the same for both, at the same place');
    await a.do(met + "r.answers('no'); r.who.sinks()"); await h.run(2.6); for (const r of await all(h, met + 'return [r.how, r.who.here, r.who.gone, r.mercy, r.mark.done]')) assert.deepEqual(r, ['no', false, true, true, true]); await errors(h);
  } finally { await h.close(); }
});

test('the dead knight gets up for both of them, and loses his helmet and his life for both', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee', kind: 'solitude', biome: 'ruines' } }), [a] = h.all, his = "const k = T.ctx.enemies.find((e) => e.type === 'chevalier'), o = T.ctx.hero; o.light = 3; "; try {
    await all(h, "T.game.run.foe = 'chevalier'"); await begin(h); await inside(h); await all(h, his + 'for (const e of T.ctx.enemies) if (e !== k && !e.strings) e.hp = 0; return k.brain.state'); assert.deepEqual(await all(h, his + 'return k.body.has("knight_helm")'), [true, true]);
    for (let i = 0; i < 4; i++) { await all(h, his + 'o.auto = null; o.place(k.x + (T.party.me ? 1.5 : -1.5), k.z + 6, Math.PI)'); await h.run(0.5); }
    for (let i = 0; i < 16; i++) { await all(h, his + 'o.auto = null; o.place(k.x + (T.party.me ? 1.5 : -1.5), k.z + 3, Math.PI)'); await h.run(0.5); } assert.deepEqual(await all(h, his + 'return k.aware && !k.ward'), [true, true]); assert.deepEqual(await all(h, 'return [T.ctx.ui.log.includes("called:chevalier"), T.ctx.ui.log.some((l) => l.startsWith("names:"))]'), [[true, false], [true, false]], 'his name is over his painting for both, and not said again when he gets up');
    // what he does with the ground is there on both phones, and each of them looks after its own hero (src/game/wrath.js)
    for (const [what, kind] of [['falls', 'blast'], ['rends', 'rend'], ['rushes', 'rush']]) {
      await all(h, his + `o.place(k.x + (T.party.me ? 2.5 : -2.5), k.z + 4, Math.PI); T.seen = 0; T.hurts = 0; T.off?.(); T.off = T.ctx.bus.on('hurt', (e) => { if (e.hero === o) T.hurts++; }); if (!k.strings) { k.wrest(); k.brain.greats.tick = k.brain.greats.goesOn = () => false; k.attack = () => false; k.brain.greats.${what}(); }`);
      for (let i = 0; i < 24; i++) { await h.run(0.125); await all(h, `if (T.ctx.run.wrath.list.some((q) => q.kind === '${kind}')) T.seen++`); } assert.deepEqual(await all(h, 'return T.seen > 0'), [true, true], what); assert.ok((await all(h, 'return T.hurts')).some((n) => n > 0), `${what} touches one of them`);
    }
    const hurts = async (hp) => { await all(h, his + `if (!k.strings) { k.hp = Math.max(k.least, ${hp}); k.brain.hurt(); }`); await h.run(2.6); }; await hurts(0.1); assert.deepEqual(await all(h, his + 'return [k.body.has("knight_cheek"), k.body.has("knight_helm")]'), [[false, true], [false, true]]);
    await hurts(0.1); assert.deepEqual(await all(h, his + 'return [k.body.has("knight_helm"), k.body.has("knight_skull")]'), [[false, true], [false, true]]); await errors(h);
  } finally { await h.close(); }
});

test('what keeps the scholar stays on all fours on both phones, and the shadow takes them both when she falls', async () => {
  const h = await phones(2, { idle: true, start: { step: 9, weapon: 'epee', kind: 'fin' } }), her = "const k = T.ctx.enemies.find((e) => e.type === 'gardienne'), o = T.ctx.hero; o.light = 3; "; try {
    await begin(h); await inside(h); assert.deepEqual(await all(h, her + 'return [!!k, !!T.game.run.scribe.him, k.aware]'), [[true, true, false], [true, true, false]]);
    for (let i = 0; i < 12; i++) { await all(h, her + 'o.auto = null; o.place(k.x + (T.party.me ? 1.5 : -1.5), k.z + 4, Math.PI)'); await h.run(0.5); } const seen = await all(h, her + 'return [k.aware, k.body.pos.every(Number.isFinite), k.body.pos[1] < 2.6]'); assert.deepEqual(seen, [[true, true, true], [true, true, true]]);
    await all(h, her + 'if (!k.strings) { k.brain.mood = 3; k.hp = 0.01; }'); await all(h, her + 'if (!k.strings) { T.ctx.kit.applyHit(o, k, { target: k, seg: 1, t: 0.3, along: 0.3, speed: 16, edge: "blade", point: { x: k.x, y: 1.2, z: k.z }, vel: { x: 0, y: 0, z: -16 }, order: 0 }, { name: "light1", dmg: 60, sever: 1, stop: 0.05 }, o.weaponDef, {}); }'); await h.run(2);
    assert.deepEqual(await all(h, her.replace('o.light = 3; ', '') + 'return [k.alive, T.game.run.state]'), [[false, 'over'], [false, 'over']]);
    const M = 'const m = T.game.run; '; await h.run(9); assert.deepEqual(await all(h, M + 'return [m.state, T.ctx.meta.victories, T.ctx.net.there.length]'), [['over', 1, 1], ['over', 1, 1]], 'and they see each other until then'); await h.run(26, { until: async () => (await all(h, M + 'return m.step')).every((n) => n === 1) });
    await h.run(12); assert.deepEqual(await all(h, M + 'return [m.step, m.state, T.ctx.meta.victories, T.ctx.hero.alive, T.ctx.net.there.length, T.ctx.net.there.every((a) => a.body.mesh?.visible !== false)]'), Array(2).fill([1, 'place', 1, true, 1, true])); await errors(h);
  } finally { await h.close(); }
});

test('the two who fight over the chest do the same on both phones, and whoever is helped shares it with both', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, B = 'const B = T.game.run.brawl, o = T.ctx.hero, [p, q] = B.men; o.auto = null; '; try {
    await all(h, "T.game.run.rare = 'vivants'"); await begin(h); await all(h, B + 'T.game.god = true; o.place(B.at.to.x + (T.party.me ? 1 : -1), B.at.to.z + 6, Math.PI)'); await h.run(2.5);
    let l = await all(h, B + 'return [B.state, B.men.length, p.x, p.z, !!p.strings, !!q.strings]'); assert.deepEqual(l.map((k) => [k[0], k[1]]), [['fight', 2], ['fight', 2]]); assert.ok(Math.hypot(l[0][2] - l[1][2], l[0][3] - l[1][3]) < 0.8); assert.ok(l[0][4] !== l[1][4] && l[0][4] === l[0][5], 'one phone moves both of them');
    await all(h, B + 'B.struck.add(p)'); await all(h, B + 'if (!p.strings) { p.lastBy = o; p.perish(0, 1, 0.5, "flesh"); }'); await h.run(1); l = await all(h, B + 'return [B.state, p.alive, q.alive, q.aware]'); assert.deepEqual(l, [['shares', false, true, false], ['shares', false, true, false]]); await errors(h);
  } finally { await h.close?.(); }
});

test('one of them comes near the man who digs: both see the same grave, the same dead come, and the ring is there once', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), P = 'const P = T.game.run.digger, o = T.ctx.hero; o.auto = null; ', S = '[P.state, P.him.hp > 0, P.n]'; try {
    await all(h, "T.game.run.rare = 'creuser'"); await begin(h); await all(h, P + 'T.game.god = true; o.place(P.him.x + (T.party.me ? 0.7 : -0.7), P.him.z + 1.5, Math.PI)'); await h.run(5); assert.deepEqual(await all(h, P + `return ${S}`), [['on', true, 1], ['on', true, 1]]);
    const dug = await all(h, P + 'return P.dug'); assert.ok(Math.abs(dug[0] - dug[1]) < 1, `${dug}`); assert.deepEqual(await all(h, 'return T.ctx.enemies.filter((e) => e.spawn.called).length > 0'), [true, true]);
    await all(h, P + 'P.dug = 103.9; P.n = 6; P.queue.length = 0; for (const e of T.ctx.enemies) if (e.alive && e.spawn.called && !e.strings) e.hp = 0;'); await h.run(12, { until: async () => (await all(h, P + 'return !!P.mark')).every(Boolean) });
    assert.deepEqual(await all(h, P + 'return [P.state, P.mark.items.map((t) => t.id)]'), [['over', ['noces']], ['over', ['noces']]]); await errors(h);
  } finally { await h.close?.(); }
});
test('the pack and the tall one are at the same place on both phones, and what the wolves remember is true for both', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), P = 'const P = T.game.run.pack, o = T.ctx.hero; o.auto = null; '; try {
    await all(h, "T.game.run.rare = 'loups'"); await begin(h); await all(h, P + 'T.game.god = true; o.place(P.at.x + (T.party.me ? 1 : -1), P.at.z + 7, Math.PI)'); await h.run(4);
    let l = await all(h, P + 'return [P.state, P.left.length, P.it.x, P.it.z, !!P.it.strings, P.it.hp < P.it.maxHp]'); assert.deepEqual(l.map((k) => k.slice(0, 2)), [['fight', 5], ['fight', 5]]); assert.ok(Math.hypot(l[0][2] - l[1][2], l[0][3] - l[1][3]) < 0.9); assert.ok(l[0][4] !== l[1][4]);
    await all(h, P + 'if (!P.it.strings) { P.it.lastBy = P.left[0]; P.it.perish(0, 1, 0.5, "flesh"); }'); await h.run(1); l = await all(h, P + 'return [P.state, P.tame, P.it.alive, P.left.some((e) => e.aware)]'); assert.deepEqual(l, [['won', true, false, false], ['won', true, false, false]]); await errors(h);
  } finally { await h.close?.(); }
});

test('the second sword: it is between her and the one who has taken it, and the others watch', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, D = 'const D = T.game.run.duel, o = T.ctx.hero, e = D.her; o.auto = null; '; try {
    await all(h, "T.game.run.rare = 'epee'"); await begin(h); await all(h, D + 'T.game.god = true; o.place(D.at.to.x + (T.party.me ? 3 : 0.6), D.at.to.z + 1.2, Math.PI)'); await h.run(0.5);
    await b.do(D + 'D.begins(D.me); D.lends(); D.rouses(); o.place(D.at.to.x, D.at.to.z + 0.8, Math.PI)'); await h.run(2.5); let l = await all(h, D + 'return [D.state, D.mine, !!e.strings, e.sworn, e.aware, e.still, o.weapon]');
    assert.deepEqual(l.map((q) => q[0]), ['on', 'on']); assert.deepEqual(l.map((q) => q[1]), [false, true]); assert.deepEqual(l.map((q) => q[2]), [true, false], 'moved by the one she fights'); assert.equal(l[0][3], l[1][3]); assert.ok(l[0][4] && l[1][4]); assert.deepEqual(l.map((q) => q[6]), ['epee', 'serment']);
    const kept = await a.do(D + 'const hp = e.hp; e.claim(); return [e.parries(o, { seg: 0 }, {}, null), !!e.strings, e.hp === hp]'); assert.deepEqual(kept, [true, true, true], 'steel stops the others');
    await b.do(D + 'T.game.god = false; o.light = 0'); await h.run(1.5); l = await all(h, D + 'return [D.state, o.alive, o.weapon]'); assert.deepEqual(l.map((q) => q[0]), ['lost', 'lost']); assert.ok(l[1][1]); await errors(h);
  } finally { await h.close?.(); }
});

test('the great chest is drawn at the same pace for both, let go of at the same place, and what is in it is there once', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, his = "const H = T.game.run.haul, o = T.ctx.hero; o.light = 3; o.auto = null; ", stays = his + 'const q = T.ctx.build.marks.haul.hides[2]; o.place(q.x + T.party.me * 0.1, q.z, Math.PI); '; try {
    await all(h, "T.game.run.rare = 'procession'"); await begin(h); await inside(h); for (let i = 0; i < 8; i++) { await all(h, stays); await h.run(0.5); }
    let [p, q] = await all(h, his + 'return [H.state, H.t, H.crew.length, H.crew.map((e) => [e.x, e.z])]'); assert.equal(p[0], 'hauls'); assert.equal(q[0], 'hauls'); assert.ok(Math.abs(p[1] - q[1]) < 0.35, `${p[1]} ${q[1]}`); assert.equal(p[2], q[2]); assert.ok(p[2] > 5, 'more of them'); p[3].forEach(([x, z], i) => assert.ok(Math.hypot(x - q[3][i][0], z - q[3][i][1]) < 0.6));
    for (let i = 0; i < 14 && (await a.do('return T.game.run.haul.on')); i++) { await a.do(stays); await b.do(his + 'const q = H.at(H.done + 7.5); o.place(q.x, q.z, 0)'); await h.run(0.5); } await h.run(1);
    [p, q] = await all(h, his + 'const m = T.game.run.marks.list.filter((k) => k.uid === "haul"); return [H.state, m.length, m[0]?.x, m[0]?.z, H.crew.every((e) => e.aware)]'); assert.deepEqual([p[0], q[0], p[1], q[1]], ['left', 'left', 1, 1]); assert.ok(Math.hypot(p[2] - q[2], p[3] - q[3]) < 0.05, 'in one place'); assert.ok(p[4] && q[4]);
    await all(h, his + 'for (const e of T.ctx.enemies) if (!e.strings) e.hp = 0'); await h.run(2); await b.do(his + 'const m = H.mark; m.away = true; o.place(m.x, m.z + 1, Math.PI)'); await h.run(6, { until: async () => a.do('return !!T.game.run.haul.mark.open') });
    await h.run(5); assert.deepEqual(await all(h, 'const m = T.game.run.haul.mark; return [!!m.open, m.sprite.id]'), [[true, 'chest_open'], [true, 'chest_open']]); await errors(h);
  } finally { await h.close(); }
});

test('the one who goes the other way sets off for both of them at once, and falls for both', async () => {
  const h = await phones(2, { idle: true, start: { step: 4, weapon: 'epee', kind: 'solitude', biome: 'foret' } }), [a] = h.all, his = 'const w = T.game.run.meets.who; '; try {
    await all(h, "T.game.run.sign = 'passant'"); await begin(h); await inside(h); assert.deepEqual(await all(h, his + 'return [w.on, w.me.at]').then((l) => l[0]), (await all(h, his + 'return [w.on, w.me.at]'))[1]); assert.equal(await a.do(his + 'return w.on'), false);
    await a.do(his + "w.starts(); w.me.say('passes')"); await h.run(1.2); const [p, q] = await all(h, his + 'return [w.on, w.body.x, w.body.z]'); assert.ok(p[0] && q[0]); assert.ok(Math.hypot(p[1] - q[1], p[2] - q[2]) < 0.8, `${p} ${q}`);
    await a.do(his + 'w.me.finds({ x: w.body.x, y: 1, z: w.body.z, dir: { x: 0, y: 0.1, z: 1 } })'); await h.run(0.6); assert.deepEqual(await all(h, his + 'return w.dead'), [true, true]); await errors(h);
  } finally { await h.close(); }
});

test('the dog goes with whoever has knelt, on both phones, and into the next place', async () => {
  const h = await phones(2, { idle: true, start: { step: 4, weapon: 'epee', kind: 'solitude', biome: 'foret' } }), [a, b] = h.all, met = 'const r = T.game.run.meets, H = T.game.run.hound; '; try {
    await all(h, "T.game.run.meets.sure = 'chien_garde'"); await begin(h); await inside(h); assert.deepEqual(await all(h, met + 'return [r.who.dog.x, r.who.dog.z]'), Array(2).fill(await a.do(met + 'return [r.who.dog.x, r.who.dog.z]')), 'he lies at the same place');
    await b.do(met + "T.ctx.hero.place(r.at.at.x, r.at.at.z, Math.PI); r.mark.asked = true; r.answers('yes')"); await h.run(5); assert.deepEqual(await all(h, met + 'return [r.how, H.with, H.seat, H.mine]'), [['yes', true, 1, false], ['yes', true, null, true]]);
    for (const [x, z, X, Z] of await all(h, met + 'const m = H.master; return [H.dog.x, H.dog.z, m.x, m.z]')) assert.ok(Math.hypot(x - X, z - Z) < 2.4, `${Math.hypot(x - X, z - Z)} metres from the one he follows`); await errors(h);
  } finally { await h.close(); }
});

test('somebody sells to both of them: what one buys the other cannot, and who strikes him drives him away from both', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee', kind: 'feu' } }), [a, b] = h.all, sells = 'const r = T.game.run.trader; '; try {
    await all(h, 'T.game.run.trader.sure = true'); await begin(h); await inside(h); const shelf = await all(h, sells + 'return [r.here, r.shelf.map((t) => t.id), T.ctx.build.marks.trader]'); assert.equal(shelf[0][0], true, 'he is there'); assert.deepEqual(shelf[0], shelf[1], 'the same for both, at the same place');
    await all(h, 'T.ctx.things.earn(60)'); const i = await a.do(sells + 'const w = r.wares[0]; if (r.buys(w.i) !== "yes") throw new Error("he does not sell"); return w.i'); await h.run(0.6); assert.equal(await b.do(sells + `return r.buys(${i})`), 'gone'); assert.equal(await b.do('return T.ctx.things.coins'), 60); assert.ok(!(await b.do(sells + 'return r.wares.map((w) => w.i)')).includes(i));
    await b.do(sells + 'r.flees()'); await h.run(1.6); for (const r of await all(h, sells + 'return [r.here, r.gone, T.ctx.stage.lights.dark, T.game.run.plan.steps.flat().some((n) => n.trader === true)]')) assert.deepEqual(r, [false, true, 0, false]); await errors(h);
  } finally { await h.close(); }
});

test('the burnt knight sits there for both of them, and when one has struck him, or looked, he is gone for the other one too', async () => {
  const h = await phones(2, { idle: true, start: { step: 6, weapon: 'epee', kind: 'solitude' } }), [a, b] = h.all, sells = 'const r = T.game.run.dealer; '; try {
    await all(h, 'T.game.run.dealer.sure = true'); await begin(h); await inside(h); const shelf = await all(h, sells + 'return [r.here, r.shelf.map((t) => t.id)]'); assert.equal(shelf[0][0], true, 'he is there'); assert.deepEqual(shelf[0], shelf[1]);
    await all(h, 'T.ctx.things.earn(90)'); const i = await a.do(sells + 'const w = r.wares[0]; if (r.buys(w.i) !== "yes") throw new Error("he does not sell"); return w.i'); await h.run(0.6); assert.equal(await b.do(sells + `return r.buys(${i})`), 'gone');
    await b.do(sells + 'r.flees()'); await h.run(2.2); for (const r of await all(h, sells + 'return [r.here, r.gone, T.game.run.trader.gone]')) assert.deepEqual(r, [false, true, false]); await errors(h);
  } finally { await h.close(); }
});

test('whatever there is, is there once: whoever takes it has it, and the others find the place empty', () => still(3, { start: { step: 3, weapon: 'epee', kind: 'solitude' } }, async (h, [a, b, c]) => {
  await inside(h); await all(h, 'T.game.god = true; T.game.run.hunt.left = Infinity; T.ctx.director.leave(); T.ctx.ui.choose = () => true; T.m = T.game.run.marks; T.got = (f) => { const n = T.ctx.things.coins, l = T.ctx.things.list().length; T.game.run.script(f); T.was = [n, l]; }'); await a.do(put(0, 0)); await b.do(put(0.9, 0)); await c.do(put(-0.9, 0)); await h.run(0.3);
  // The same places for all of them, by the same name.
  const names = await all(h, 'return T.m.list.filter((m) => m.key).map((m) => m.key + (m.waits ? " waits" : ""))'); assert.deepEqual(names[0], names[1]); assert.deepEqual(names[0], names[2]);
  // Coins, a bag, somebody's pockets, what he was holding, a page, the breach.
  await all(h, "const o = T.ctx.build.entry, p = { x: o.x, z: o.z - 3.4 }; Object.assign(T.m.add('stash', p), { coins: 5 }); const g = T.m.add('chest', { x: p.x, z: p.z - 0.2 }); g.uid = 'his bag'; g.id = 'bag'; g.coins = 3; g.items = [{ kind: 'item', id: 'herbs' }, { kind: 'item', id: 'bandage' }]; g.waits = true; T.m.written(T.m.add('page', { x: p.x + 9, z: p.z }), 4).waits = true; T.s = T.m.list.find((m) => m.coins === 5); T.s.waits = true; T.g = g; T.p = T.m.list.at(-1)");
  await b.do('T.got(T.m.stash(T.s))'); await h.run(0.2); assert.ok(await a.do('return T.m.held.has(T.s.key)'), 'a hand is in it'); await a.do('T.got(T.m.stash(T.s))'); await h.run(3);
  assert.deepEqual(await all(h, 'return [T.ctx.things.coins, T.s.done]'), [[0, true], [5, true], [0, true]], 'one of them has it');
  // Two of them in the same instant: it is for the one who sits first, and nobody has it twice.
  await all(h, "Object.assign(T.s2 = T.m.add('stash', { x: T.s.x + 0.3, z: T.s.z }), { coins: 7, waits: true })"); await Promise.all([c.do('T.got(T.m.stash(T.s2))'), a.do('T.got(T.m.stash(T.s2))')]); await h.run(3); assert.deepEqual(await all(h, 'return T.ctx.things.coins'), [7, 5, 0]);
  // What he does not want stays for the others.
  await a.do("T.ctx.ui.choose = (t) => t.id === 'herbs'; T.got(T.m.chest(T.g))"); await h.run(6); assert.deepEqual(await all(h, 'return [T.ctx.things.coins, T.g.coins || 0, T.g.items.map((t) => t.id), T.g.done]'), [[10, 0, ['bandage'], false], [5, 0, ['bandage'], false], [0, 0, ['bandage'], false]]);
  await c.do('T.got(T.m.chest(T.g))'); await h.run(6); assert.deepEqual(await all(h, 'return T.g.done'), [true, true, true]); assert.equal(await c.do('return T.ctx.things.coins'), 0);
  // The dead.
  await a.do("const o = T.ctx.hero, e = T.ctx.director.add({ type: 'frais', x: o.x, z: o.z - 1, yaw: 0, group: 7, trigger: 'near' }); e.brain.step = () => {}"); await h.run(0.6); await a.do('T.ctx.scorch(T.ctx.enemies.at(-1), 99)'); await h.run(2);
  const dead = 'return [...T.m.dead()].some((e) => e === T.ctx.enemies.at(-1))'; assert.deepEqual(await all(h, dead), [true, true, true]); await b.do('T.got(T.m.search(T.ctx.enemies.at(-1)))'); await h.run(3); assert.deepEqual(await all(h, dead), [false, false, false], 'nothing is left in his pockets');
  // The page, the breach: said by whoever has had it.
  await c.do('T.m.reaches(T.p.key); T.m.empties(T.p.key)'); await a.do("T.m.reaches('rift'); T.m.empties('rift')"); await h.run(0.5); assert.deepEqual(await Promise.all([a, b].map((p) => p.do('return T.p.page.spent'))), [true, true]); assert.deepEqual(await Promise.all([b, c].map((p) => p.do('return T.game.run.rift.given'))), [true, true]);
  // Whoever goes away with his hand in it leaves it to the others.
  await c.do("T.m.reaches('stash 0 0')"); await h.run(0.3); assert.equal(await a.do("return T.m.reaches('stash 0 0')"), false); await c.do('T.party.close()'); await h.run(1); assert.equal(await a.do("return T.m.reaches('stash 0 0')"), true);
}));

test('only the first chest is there for each of them, and nobody finds the same as another', async () => {
  const h = await phones(3, { idle: true, start: { step: 1, depart: true } }); try {
    await begin(h); const L = await all(h, "const m = T.game.run.marks.list; return [m.find((q) => q.kind === 'chest').items.map((t) => t.id), m.filter((q) => q.kind === 'stash').map((q) => q.key), T.game.run.marks.reaches(m.find((q) => q.kind === 'chest').key)]");
    for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) { assert.notEqual(L[i][0][0], L[j][0][0], 'another weapon'); assert.notDeepEqual(L[i][0], L[j][0]); assert.deepEqual(L[i][1], L[j][1], 'what is hidden round it is hidden once'); } assert.ok(L.every((l) => l[2])); await errors(h);
  } finally { await h.close(); }
});

test('what each of them takes from the first chest is in his hands for the others too, and goes back to its place with him', async () => {
  const h = await phones(3, { idle: true, start: { step: 1, depart: true } }); try {
    await begin(h); await all(h, 'T.game.run.marks.update = () => {}');                    // where he wakes there is something beside him now and then, and he puts his sword away to open it
    await h.run(25, { pace: 4, until: async () => (await all(h, 'return T.game.run.playing')).every(Boolean) }); await all(h, "T.ctx.hero.equip('epee'); T.ctx.hero.weapon = 'epee'; T.ctx.hero.body.sheath.snap()"); await h.run(1.6);
    const seen = 'return T.ctx.net.allies.map((a) => [a.body.weapon, a.body.sheath.away])', his = 'return [T.ctx.hero.body.weapon, T.ctx.hero.body.sheath.away]'; for (const p of h.all) assert.deepEqual(await p.do(his), ['epee', false]); for (const p of h.all) assert.deepEqual(await p.do(seen), [['epee', false], ['epee', false]], 'in his hand');
    await h.all[2].do('T.ctx.hero.asleep()'); await h.run(0.6); assert.deepEqual((await h.all[0].do(seen))[1], ['epee', true], 'asleep'); await h.all[2].do('T.ctx.hero.armed = true; T.ctx.hero.calm = 0; T.ctx.hero.body.sheath.snap()'); await h.run(0.8); for (const p of h.all.slice(0, 2)) assert.deepEqual((await p.do(seen))[1], ['epee', false], 'and out again');
    // He takes a sword while his new coat is still on its way.
    await h.all[0].do("const a = T.ctx.net.allies[1], kit = T.ctx.kit, was = kit.clothes; let go; kit.clothes = () => new Promise((ok) => { go = ok; }); const look = { ...a.look, top: 'coat' }; a.wear({ look, weapon: null }); a.wear({ look, weapon: 'hache' }); go(); await null; await null; kit.clothes = was; T.a = [a.body.weapon, a.worn === JSON.stringify(look)]"); assert.deepEqual(await h.all[0].do('return T.a'), ['hache', true]); await errors(h);
  } finally { await h.close(); }
});

test('taken away in the middle of his sleep, he is on his feet in the next place, and the others see him', async () => {
  const h = await phones(2, { idle: true, start: { step: 1, depart: 'grotte' } }), [a, b] = h.all; try {
    await begin(h); assert.deepEqual(await all(h, 'return [T.game.run.waking, T.ctx.stage.hide, T.ctx.hero.body.feet.on]'), [[true, false, false], [true, false, false]]);
    await a.do('const r = T.game.run, m = { i: 0, t: T.ctx.net.epoch + 1, ...r.onward(T.ctx.build.exits[0]) }; T.ctx.net.say("pass", m); T.ctx.net.on_pass(m)'); await h.run(5);
    assert.deepEqual(await all(h, 'return [T.ctx.net.epoch, T.game.run.playing, T.game.run.waking, T.game.run.asleep, T.game.run.focus, T.ctx.stage.hide, T.ctx.hero.body.feet.on]'), Array(2).fill([102, true, false, false, null, true, true]));
    assert.deepEqual(await all(h, 'return [T.ctx.net.there.length, T.ctx.net.allies[0].body.group.visible]'), [[1, true], [1, true]]); await errors(h);
  } finally { await h.close(); }
});

test('no blade of theirs can touch the other; what one lays down the other can take', () => still(2, {}, async (h, [a, b]) => {
  await a.do(put(0, 0) + 'h.yaw = Math.PI / 2;'); await b.do(put(1.3, 0)); await h.run(0.4); for (let i = 0; i < 4; i++) { await a.do('T.ctx.input.sim.line(1, 0, 120, 90)'); await h.run(0.8); } assert.equal(await b.do('return T.ctx.hero.light'), 1);
  await a.do("T.game.run.marks.left([{ kind: 'item', id: 'herbs' }, { kind: 'item', id: 'bandage' }])"); await h.run(0.5); const rest = "T.game.run.marks.list.find((m) => m.kind === 'rest')"; assert.deepEqual(await b.do(`return ${rest}.items.map((t) => t.id)`), ['herbs', 'bandage']);
  await b.do(`T.game.run.script(T.game.run.marks.rest(${rest}))`); await h.run(1.5); assert.equal(await a.do(`return ${rest}.done`), true, 'it is not there any more for whoever laid it down');
}));

test('whoever wears black cloth is in black for the other one too, and whoever is sent looks for each of them in his own way', () => still(2, {}, async (h, [a, b]) => {
  const seen = 'const l = T.ctx.net.allies[0].look; return [l.cape, !!l.black]'; await a.do("T.ctx.things.accept({ kind: 'wear', id: 'cloak' })"); await h.run(0.6); assert.deepEqual(await b.do(seen), ['cloak', false]);
  await a.do('T.ctx.things.at.cape.black = true; T.ctx.things.act()'); await h.run(0.6); assert.deepEqual(await b.do(seen), ['cloak', true]); assert.deepEqual(await all(h, 'return !!T.ctx.things.black'), [true, false], 'the price is his alone');
  await a.do(put(0, 0) + "T.game.run.marks.left([T.ctx.things.drops('cape')])"); await b.do(put(1.3, 0)); await h.run(0.6); assert.deepEqual(await b.do(seen), [null, false], 'he has given it away'); const rest = "T.game.run.marks.list.find((m) => m.kind === 'rest')"; await b.do(`T.game.run.script(T.game.run.marks.rest(${rest}))`); await h.run(1.5);
  assert.deepEqual(await b.do("return Object.entries(T.ctx.things.at).filter(([, t]) => t?.id === 'cloak').map(([p, t]) => [p, t.black])"), [['bag0', true]], 'black in the bag of whoever takes it');
}));

test('one of them looks into his bag: the night goes on, he stands there for all to see, and the first bite shuts it. Alone, the night waits for him', () => still(2, { start: { step: 3, weapon: 'epee', kind: 'solitude' } }, async (h, [a, b]) => {
  await inside(h); await a.do(put(0, 0)); await b.do(put(0, -6)); await h.run(0.4); const at = 'const h = T.ctx.hero; return [h.x, h.z, T.ctx.time]', far = ([x, z], [X, Z]) => Math.hypot(x - X, z - Z);
  // His bag holds the interface (src/ui/pack.js), and his thumb is still on the glass.
  const opens = "const { ui } = T.ctx; T.shut = 0; T.stick = [0, 1]; ui.held = ui.pause = true; ui.close = () => { T.shut++; ui.held = ui.pause = false; T.stick = [0, 0]; }; "; await b.do(opens + "T.bites = 0; T.ctx.bus.on('hurt', (e) => { if (e.hero === T.ctx.hero) T.bites++; })"); await h.run(0.6); const was = await b.do(at);
  // One of them comes for him, from some way off. Nothing tells him.
  await a.do("const o = T.ctx.net.allies[0]; T.ctx.director.add({ type: 'ancien', x: o.x, z: o.z - 4, yaw: 0, group: 7, trigger: 'hunt', weapon: 'epee_rouillee' })"); await h.run(4, { until: async () => b.do('return T.ctx.director.engaged > 0') }); await h.run(0.3);
  assert.deepEqual(await b.do('return [T.ctx.director.engaged > 0, T.shut, T.ctx.ui.held]'), [true, 0, true], 'it is after him, and he goes on looking'); const now = await b.do(at); assert.ok(now[2] - was[2] > 0.25, 'the night goes on'); assert.ok(far(was, now) < 0.05, `he stands still: ${far(was, now)}`);
  assert.ok(far(now, await a.do('const o = T.ctx.net.allies[0]; return [o.x, o.z]')) < 0.1, 'so does he for the other one'); await h.run(20, { until: async () => (await b.do('return T.bites')) > 0 });
  assert.deepEqual(await b.do('return [T.bites, T.shut, T.ctx.ui.held, T.ctx.hero.light < 1]'), [1, 1, false, true], 'it has bitten him, and he looks up');
  // The other one goes away: nobody is left whom he would keep waiting.
  await a.do('T.party.close()'); await h.run(5, { until: async () => !(await b.do('return !!T.ctx.net?.busy')) }); await b.do(opens); const then = await b.do(at); await h.run(1); assert.deepEqual(await b.do(at), then, 'the night waits');
}));

test('the colours go for all of them when something comes, and come back while the first of them is busy with something else', () => still(3, { start: { step: 3, weapon: 'epee', kind: 'solitude' } }, async (h, [a]) => {
  await inside(h); const near = 'return [T.game.run.hunt.state, T.game.run.omens.near]'; await a.do('T.game.run.hunt.begin()'); await h.run(3, { pace: 4 }); for (const [s, n] of await all(h, near)) { assert.equal(s, 'sign'); assert.ok(n > 0.2, `${n}`); }
  await a.do('T.game.run.script((function* () { T.game.run.hold(); yield 9; T.game.run.release(); })())'); await h.run(7, { pace: 4 }); for (const [, n] of (await all(h, near)).slice(1)) assert.ok(n < 0.1, `${n}`);
  await h.run(4, { pace: 4 }); for (const [, n] of await all(h, near)) assert.ok(n > 0.3, `it goes on: ${n}`);
}));

test('the dead go to whoever is nearest, are taken by whoever strikes them, and strike both', () => still(2, {}, async (h, [a, b]) => {
  await inside(h); await a.do(put(0, 0)); await b.do(put(0, -6)); await h.run(0.4); await a.do("T.spawnedAt = 1; const o = T.ctx.net.allies[0], e = T.ctx.director.add({ type: 'ancien', x: o.x, z: o.z - 0.4, yaw: 0, group: 7, trigger: 'hunt', weapon: 'epee_rouillee' }); e.nid"); await h.run(4, { until: his(b) });
  const who = 'const e = T.ctx.enemies[0]; return [e.owner, !!e.strings, e.alive, +(e.hp / e.more).toFixed(2)]'; assert.deepEqual((await b.do(who)).slice(0, 2), [1, false], 'it is nearer to the second one'); assert.deepEqual((await a.do(who)).slice(0, 2), [1, true]);
  await h.run(9, { until: async () => (await b.do('return T.ctx.hero.light')) < 1 }); assert.ok(await b.do('return T.ctx.hero.light') < 1, 'and it hurts him');
  await a.do("const e = T.ctx.enemies[0], h = T.ctx.hero; T.ctx.kit.applyHit(h, e, { target: e, seg: 1, t: 0.5, along: 0.5, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z, set() {} }, vel: { x: 8, y: 0, z: 0 }, speed: 8, u: 1, weapon: false }, { name: 'slash', dmg: 0.6, bite: 0.3 }, h.weaponDef, {})");
  assert.equal((await a.do(who))[1], false, 'struck: ours in the same instant'); await h.run(0.5); const [x, y] = await all(h, who); assert.ok(Math.abs(x[3] - y[3]) < 0.02 && x[3] < 2.4, 'the wound is the same on both sides');
  await a.do('T.ctx.scorch(T.ctx.enemies[0], 99)'); await h.run(0.5); assert.deepEqual((await all(h, 'return T.ctx.enemies[0].alive')), [false, false]);
}));

test('what one of them strikes off somebody is off him for both: a helmet, half a shield, an arm and its iron', () => still(2, {}, async (h, [a, b]) => {
  const cut = (type, seg, more = '', move = '') => `const e = T.ctx.enemies.find((o) => o.type === '${type}'), h = T.ctx.hero; return T.ctx.kit.applyHit(h, e, { target: e, seg: ${seg}, t: 0.5, along: 0.5, edge: 'blade', point: { x: e.x, y: 1.2, z: e.z, set() {} }, vel: { x: 8, y: 0, z: 0 }, speed: 8, u: 1, weapon: false${more} }, { name: 'slash', dmg: 0.6, bite: 0.3${move} }, h.weaponDef, {}).kind`;
  const on = (type) => all(h, `const e = T.ctx.enemies.find((o) => o.type === '${type}'); return [e.body.worn, e.board, e.weapon || null, !!e.body.grown]`), same = async (type, v) => { await h.run(0.4); assert.deepEqual(await on(type), [v, v], type); };
  await inside(h); await a.do(put(0, 0) + 'h.safe = 1e9;'); await b.do(put(0, -1.2) + 'h.safe = 1e9;'); await h.run(0.4); await a.do("const h = T.ctx.hero; for (const [type, weapon, x] of [['garde', 'epee_rouillee', -1], ['bouclier', null, 1], ['moignon', 'troncon', 0]]) T.ctx.director.add({ type, x: h.x + x, z: h.z + 1.4, yaw: 0, group: 7, trigger: 'hunt', weapon })"); await h.run(0.5); await all(h, 'for (const e of T.ctx.enemies) e.brain.step = e.brain.hurt = () => {};');          // they do not strike each other meanwhile
  await same('garde', [['helm', 'plate', 'greave', 'bracer'], 0, 'epee_rouillee', false]); assert.equal(await b.do(cut('garde', 2)), 'clash'); await same('garde', [['plate', 'greave', 'bracer'], 0, 'epee_rouillee', false]);
  await same('bouclier', [['shield', 'shield_half'], 2, null, false]); await b.do(cut('bouclier', 3, ", board: 'shield_half'")); await same('bouclier', [['shield'], 1, null, false]); await a.do(cut('bouclier', 3, ", board: 'shield'")); await same('bouclier', [null, 0, null, false]);
  await same('moignon', [['wrap'], 0, 'troncon', true]); await b.do(cut('moignon', 6, '', ', heavy: true, hold: true, sever: 2')); await same('moignon', [null, 0, null, false]);
  const far = (await all(h, "return !!T.ctx.enemies.find((o) => o.type === 'garde').strings")).indexOf(true); await [a, b][far].do("T.ctx.enemies.find((o) => o.type === 'garde').body.fasten('helm')"); await [b, a][far].do('T.ctx.net.on_here({}, T.ctx.net.allies[0])'); await same('garde', [['plate', 'greave', 'bracer'], 0, 'epee_rouillee', false]);
}));

test('what one of them calls is there for both: at the same place, for whoever it was meant, and never against the other one', () => still(2, {}, async (h, [a, b]) => {
  await inside(h); await a.do(put(0, 0) + 'h.yaw = Math.PI; h.safe = 1e9;'); await b.do(put(0, -6) + 'h.safe = 1e9;'); await h.run(0.4); await a.do("const o = T.ctx.net.allies[0]; T.ctx.director.add({ type: 'ancien', x: o.x, z: o.z - 0.4, yaw: 0, group: 7, trigger: 'hunt', weapon: 'epee_rouillee' })"); await h.run(4, { until: his(b) });
  const who = 'const e = T.ctx.enemies[0]; return [!!e.strings, +(e.hp / e.more).toFixed(2), +Math.hypot(e.x - T.ctx.hero.x, e.z - T.ctx.hero.z).toFixed(2)]', open = "return T.ctx.magic.running.filter((w) => w.id === 'noon').map((w) => [w.x, w.z])";
  assert.equal((await b.do(who))[0], false, 'the second one moves it'); await a.do("T.ctx.magic.learn('noon'); T.ctx.magic.learn('thread'); T.ctx.input.sim.cast(1)"); await h.run(1.6);
  const [p, q] = await all(h, open); assert.deepEqual([p.length, q.length], [1, 1]); assert.ok(Math.hypot(p[0][0] - q[0][0], p[0][1] - q[0][1]) < 0.05, `${p} ${q}`); const e = await b.do(who); assert.ok(e[1] < 2.3, 'whoever moves it empties it ' + e[1]); assert.deepEqual(await b.do('return [T.ctx.hero.light, T.ctx.hero.mire]'), [1, 1], 'the other one is not touched by it');
  await a.do('T.ctx.input.sim.cast(2)'); await h.run(1.2); const [x, y] = await all(h, who); assert.equal(x[0], false, 'whoever pulls it has it'); assert.equal(y[0], true); assert.ok(x[2] < 4.4, 'and it has come, as far as its weight lets it ' + x[2]); await h.run(6); assert.deepEqual(await all(h, 'return T.ctx.magic.running.length'), [0, 0], 'nothing of it is left');
  const arms = await all(h, 'return [T.ctx.net.allies[0].arm, T.ctx.net.allies[0].body.black]'); assert.ok(arms[1][0] > 0.49 && arms[1][0] < 0.54 && arms[1][1] === arms[1][0], 'his left arm has gone black, and the other one sees it ' + arms); assert.equal(arms[0][0], 0);
}));

test('the split bone: the other one sees his weapon burn, however far he stands, for as long as they are there', () => still(2, {}, async (h, [a, b]) => {
  await inside(h); await all(h, 'T.game.god = true; T.game.run.hunt.left = Infinity'); await a.do(put(0, 0)); await b.do(put(0, -18)); await h.run(0.4); await a.do("T.ctx.things.accept({ kind: 'bone', id: 'bone_split' }); T.ctx.input.sim.cast()"); const lit = "return T.ctx.magic.running.filter((w) => w.id === 'flame' && w.k > 0.9).length";
  await h.run(16, { pace: 2 }); assert.deepEqual(await all(h, lit), [1, 1]); await a.do('T.party.close()'); await h.run(1); assert.equal(await b.do(lit), 0, 'he is gone, and so is the fire');
}));

test('the first of them leaves in the middle of it: the others go on, and the second one is the first', () => still(3, { start: { step: 3, weapon: 'epee', kind: 'solitude' } }, async (h, [a, b, c]) => {
  await a.do('T.party.close()'); await h.run(1); assert.deepEqual(await Promise.all([b, c].map((p) => p.do('return [T.ctx.net.leads, T.ctx.net.allies.length, T.ctx.enemies.every((e) => !e.alive || e.owner > 0), T.ctx.enemies.length > 0]'))), [[true, 1, true, true], [false, 1, true, true]]); assert.equal(await a.do('return T.ctx.net'), null);
  for (const p of [b, c]) await p.do('T.game.god = true; T.ctx.director.leave(); const x = T.ctx.build.exits[0], h = T.ctx.hero; h.x = h.body.x = x.x; h.z = h.body.z = x.z'); await h.run(4); assert.deepEqual(await Promise.all([b, c].map((p) => p.do('return T.ctx.net.epoch'))), [102, 102]);
}));

test('one of them lights a fire, and all three sit round it, each at a side of his own; whoever comes in later sees it burn', () => still(3, { start: { step: 4, weapon: 'epee', kind: 'solitude', biome: 'foret' } }, async (h, [a, b, c]) => {
  await inside(h); await all(h, 'T.game.god = true; T.game.run.hunt.left = Infinity; T.ctx.director.leave(); T.ctx.hero.light = 0.3'); await a.do(put(0, -1)); await b.do(put(1.8, -1.4)); await c.do(put(-1.6, 0.6)); await h.run(0.4); const fires = 'const r = T.game.run.fires; ', seen = fires + 'return r.list.map((f) => [f.i, +f.x.toFixed(2), +f.z.toFixed(2), f.how])';
  assert.deepEqual(await a.do("T.ctx.things.accept({ kind: 'fire', id: 'campfire' }); return T.game.run.fires.lays(T.ctx.things.get('quick0'))"), true); await h.run(3, { until: async () => (await b.do(seen)).length > 0 }); await h.run(0.2); const [x, y, z] = await all(h, seen); assert.equal(x[0]?.[3], 'laid'); assert.deepEqual(y, x, 'the same wood, at the same place'); assert.deepEqual(z, x);
  await h.run(3.5, { until: async () => (await all(h, seen)).every((l) => l[0][3] === 'lit') }); assert.deepEqual((await all(h, seen)).map((l) => l[0][3]), ['lit', 'lit', 'lit']); assert.ok((await b.do('return T.ctx.hero.light')) < 0.5, 'he has to sit down by it');
  for (const p of [b, c]) { await p.do(fires + 'T.game.run.script(r.rests(r.list[0].mark))'); await h.run(0.3); } await h.run(9, { pace: 2 }); for (const [n, life, sat, turns] of await all(h, fires + "const s = [...r.seats.values()].map((q) => q.a); return [s.length, T.ctx.hero.light, !!r.sat, s.flatMap((p, i) => s.slice(i + 1).map((q) => Math.abs(Math.atan2(Math.sin(p - q), Math.cos(p - q)))))]")) { assert.equal(n, 3); assert.ok(life > 0.97, `${life}`); assert.ok(sat); assert.ok(turns.every((t) => t > 1), turns.join()); }
  for (const near of await all(h, fires + 'return T.ctx.net.allies.map((o) => Math.hypot(o.x - r.list[0].x, o.z - r.list[0].z))')) assert.ok(near.every((d) => d > 0.8 && d < 1.25), near.join());
  await c.do('T.stick = [0, 1]'); await h.run(1.2); await c.do('T.stick = null'); await h.run(0.2); assert.deepEqual(await all(h, fires + 'return [r.seats.size, !!r.sat, T.game.run.playing]'), [[2, true, false], [2, true, false], [2, false, true]], 'one gets up, the others stay');
  await c.do(fires + 'T.game.run.marks.list = T.game.run.marks.list.filter((m) => !m.fire); r.enter()'); assert.equal((await c.do(seen)).length, 0); await a.do(fires + 'r.welcomes(2)'); await h.run(0.6); assert.deepEqual(await c.do(seen), await a.do(seen)); assert.equal(await c.do(fires + 'return r.seats.has(0)'), true);
  await a.do('T.party.close()'); await h.run(1); assert.deepEqual(await b.do(fires + "return [r.seats.has(0), r.seats.has('his'), r.list[0].how]"), [false, true, 'lit'], 'whoever leaves leaves his place');
}));

test('the ground gives way at the same place for both of them, whoever it takes gets up once, and whoever comes in later finds it open', () => still(2, {}, async (h, [a, b]) => {
  await inside(h); await all(h, 'T.game.god = true; T.game.run.hunt.left = Infinity'); await a.do(put(0, 0)); await b.do(put(0.9, 0.4)); await h.run(0.4); assert.deepEqual(await all(h, 'return T.ctx.net.leads'), [true, false]);
  await a.do("const o = T.ctx.hero, e = T.ctx.director.add({ type: 'frais', x: o.x, z: o.z - 3, yaw: 0, group: 7, trigger: 'near' }); e.brain.step = () => {}"); await h.run(0.6); await a.do('T.ctx.scorch(T.ctx.enemies[0], 99)'); await h.run(1.6); assert.deepEqual(await all(h, 'return T.ctx.enemies.map((e) => e.alive)'), [[false], [false]]);
  await a.do('const r = T.game.run.rift, o = T.ctx.hero; r.sure = true; r.enter(T.ctx.build); r.begins(o.x, o.z - 3)'); await h.run(1); const it = 'const r = T.game.run.rift; return [r.state, +r.x.toFixed(3), +r.z.toFixed(3), r.form.seed, r.form.r]', [x, y] = await all(h, it); assert.equal(x[0], 'sign'); assert.deepEqual(x, y);
  await h.run(11, { pace: 3 }); const who = "return [T.game.run.rift.state, T.ctx.enemies.filter((e) => e.spawn.risen).map((e) => [e.nid, e.type, e.hunter]), T.ctx.enemies.filter((e) => e.voided).length, T.game.run.rift.up.length]", [p, q] = await all(h, who); assert.equal(p[0], 'open'); assert.equal(p[1].length, 1); assert.equal(p[2], 1, 'nothing is left of the old one'); assert.deepEqual(p, q);
  await b.do('T.game.run.rift.clear()'); await a.do('T.game.run.rift.welcomes(1)'); await h.run(0.6); const [m, n] = await all(h, 'const r = T.game.run.rift; return [r.state, r.x, r.z, r.t, r.level, r.up.length]'); assert.deepEqual(n.slice(0, 3), m.slice(0, 3)); assert.ok(Math.abs(m[3] - n[3]) < 0.4 && Math.abs(m[4] - n[4]) < 0.02, `${m[3]} ${n[3]}`); assert.equal(n[5], 1);
}));

test('the ring is the same for all of them: who goes into it, when it is over, and what comes out', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all; try {
    await all(h, "T.game.run.rare = 'cercle'"); await begin(h); await all(h, "T.game.god = true; T.stand = (d) => { const c = T.game.run.circle.at, o = T.ctx.hero; o.auto = null; o.place(c.x + (T.party.me ? 1 : -1) * 0.5, c.z + d, Math.PI); }; T.stand(6)"); await h.run(0.5);
    const ring = 'return T.game.run.circle.ring.map((e) => e.nid).sort()', [r, s] = await all(h, ring); assert.ok(r.length > 7, `${r.length}: more of them when they are two`); assert.deepEqual(r, s);
    const near = await a.do('const c = T.game.run.circle.at; return Math.min(...T.game.run.circle.ring.flatMap((e, i, l) => l.slice(i + 1).map((o) => Math.hypot(o.x - e.x, o.z - e.z))))'); assert.ok(near > 0.62, `${near}`);
    const state = 'const { circle: c, rift } = T.game.run; return [c.state, c.ring.length, +rift.level.toFixed(1), T.ctx.enemies.filter((e) => e.spawn.many).map((e) => [e.nid, e.y, e.alive])]';
    await h.run(75, { pace: 3, until: async () => (await a.do('return T.game.run.circle.state')) === 'out' }); await h.run(4); const [p, q] = await all(h, state); assert.equal(p[0], 'out'); assert.equal(p[1], 0); assert.equal(p[3].length, 1); assert.equal(p[3][0][1], 0); assert.deepEqual(p, q);
    await a.do('T.ctx.enemies.find((e) => e.spawn.many).claim(); T.ctx.enemies.find((e) => e.spawn.many).hp = 0'); await h.run(1); const left = "return T.game.run.marks.list.filter((m) => m.uid === 'circle').map((m) => m.items.map((t) => t.id))", [x, y] = await all(h, left); assert.equal(x.length, 1); assert.equal(x[0].length, 2); assert.deepEqual(x, y); await errors(h);
  } finally { await h.close(); }
});
test('struck by one of them, the ring turns round for all of them', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [, b] = h.all; try {
    await all(h, "T.game.run.rare = 'cercle'"); await begin(h); await all(h, 'T.game.god = true; const c = T.game.run.circle.at, o = T.ctx.hero; o.auto = null; o.place(c.x + T.party.me, c.z + 6, Math.PI)'); await h.run(1); await b.do('const e = T.game.run.circle.ring[0]; e.claim(); e.hp = 0'); await h.run(3);
    for (const l of await all(h, 'return [T.game.run.circle.state, T.game.run.circle.ring.length, T.game.run.rift.offers]')) assert.deepEqual(l, ['broken', 0, true]); await errors(h);
  } finally { await h.close(); }
});

test('the gold circle is in one hand at a time, and it is the same hand for both', async () => {
  const h = await phones(2, { idle: true, start: { step: 6, weapon: 'epee' } }), [a, b] = h.all, st = 'const c = T.game.run.crown; return [c.state, c.seat, c.nid, c.n]', far = "T.game.god = true; { const e = T.ctx.build.entry, o = T.ctx.hero; o.auto = null; o.place(e.x + T.party.me * 0.8, e.z, Math.PI); }"; try {
    await all(h, "T.game.run.rare = 'couronne'"); await begin(h); await all(h, far); await h.run(0.5); let [p, q] = await all(h, 'return T.ctx.enemies.filter((e) => e.spawn.court && !e.aware).map((e) => e.nid).sort()'); assert.ok(p.length >= 6); assert.deepEqual(p, q);
    await b.do("const c = T.game.run.crown; T.ctx.hero.place(c.at.to.x, c.at.to.z, Math.PI)"); await h.run(5, { until: async () => (await a.do('return T.game.run.crown.state')) === 'held' }); [p, q] = await all(h, st); assert.deepEqual(p.slice(0, 2), ['held', 1]); assert.deepEqual(p, q); assert.deepEqual(await all(h, 'return T.game.run.crown.hand.seat ?? T.party.me'), [1, 1], 'one sees it in his hand'); await h.run(2); assert.deepEqual(await all(h, 'return T.ctx.enemies.filter((e) => e.alive).every((e) => e.aware)'), [true, true]);
    assert.ok(!(await a.do('return T.game.run.crown.throws()')), 'it is not his'); assert.ok(await b.do('return T.game.run.crown.throws()')); await all(h, far); await h.run(25, { until: async () => (await a.do('return T.game.run.crown.state')) === 'borne' && (await b.do('return T.game.run.crown.state')) === 'borne' }); await h.run(0.4); [p, q] = await all(h, st); assert.ok(p[3] >= 3); assert.deepEqual(p, q);
    await all(h, "for (const e of T.ctx.enemies) if (!e.strings) e.hp = 0"); await h.run(2); await all(h, "for (const e of T.ctx.enemies) if (!e.strings) e.hp = 0"); await h.run(1); assert.deepEqual((await all(h, st)).map((l) => l[0]), ['down', 'down']); await a.do('const c = T.game.run.crown.spot; T.ctx.hero.auto = null; T.ctx.hero.place(c.x, c.z, 0)'); await h.run(2); assert.deepEqual((await all(h, st)).map((l) => l[0]), ['won', 'won']);
    await h.run(10, { until: async () => a.do("return T.game.run.offered.has('cercle_or')") }); assert.deepEqual(await all(h, "return T.game.run.offered.has('cercle_or')"), [true, false], 'it is his alone'); await errors(h);
  } finally { await h.close(); }
});

test('the great oak: a rope is cut once for all of them, the same ones get up, and there is one of what falls', async () => {
  const h = await phones(2, { idle: true, start: { step: 4, weapon: 'epee' } }), [a, b] = h.all, st = 'return T.game.run.tree.hung.map((q) => q.state)', far = 'T.game.god = true; { const e = T.ctx.build.entry, o = T.ctx.hero; o.auto = null; o.place(e.x + T.party.me * 0.8, e.z, Math.PI); }'; try {
    await all(h, "T.game.run.rare = 'arbre'"); await begin(h); await all(h, far); await h.run(1); let [p, q] = await all(h, 'return T.game.run.tree.hung.map((q) => [q.id, q.x, q.z, q.gift])'); assert.equal(p.length, 20); assert.deepEqual(p, q);
    await a.do('T.game.run.tree.cut(0)'); await b.do('T.game.run.tree.cut(1)'); await h.run(1); await b.do('T.game.run.tree.cut(2)'); await h.run(5); [p, q] = await all(h, st); assert.deepEqual(p, q); assert.ok(p.slice(0, 3).every((s) => s === 'lies' || s === 'up')); const up = p.filter((s) => s === 'up').length; assert.ok(up >= 1, p.join(' '));
    const n = await all(h, 'return T.ctx.enemies.filter((e) => !e.husk).map((e) => e.nid).sort()'); assert.equal(n[0].length, up); assert.deepEqual(n[0], n[1]); const left = "return T.game.run.marks.list.filter((m) => /^hung/.test(m.uid)).map((m) => [m.uid, m.coins || 0, (m.items || []).map((t) => t.id)]).sort()", [x, y] = await all(h, left); assert.equal(x.length, 3); assert.deepEqual(x, y); await errors(h);
  } finally { await h.close(); }
});

test('the cage: one of them has the key, it is open for both, and there is one of what was in it', async () => {
  const h = await phones(2, { idle: true, start: { step: 6, weapon: 'epee' } }), [a, b] = h.all, st = 'const c = T.game.run.cage; return [c.key, c.seat, c.n, c.open]', far = "T.game.god = true; { const e = T.ctx.build.entry, o = T.ctx.hero; o.auto = null; o.place(e.x + T.party.me * 0.8, e.z, Math.PI); }"; try {
    await all(h, "T.game.run.rare = 'cage'"); await begin(h); await all(h, far); await h.run(1); await b.do("T.game.run.cage.turns('held', { seat: 1 })"); await h.run(0.5); let [p, q] = await all(h, st); assert.deepEqual(p, ['held', 1, 1, false]); assert.deepEqual(p, q); assert.deepEqual(await all(h, 'return T.game.run.cage.held.seat ?? T.party.me'), [1, 1]);
    await b.do('const c = T.game.run.cage; T.ctx.hero.place(c.at.to.x, c.at.to.z, Math.PI)'); await h.run(5, { until: async () => a.do('return T.game.run.cage.open') }); await b.do(far); await h.run(1.5); [p, q] = await all(h, st); assert.deepEqual(p, ['used', 0, 2, true]); assert.deepEqual(p, q);
    [p, q] = await all(h, "return [T.ctx.enemies.filter((e) => e.type === 'abomination').map((e) => e.nid), !!T.game.run.cage.body, !!T.ctx.world.solids[T.game.run.cage.at.solid].off]"); assert.equal(p[0].length, 1); assert.deepEqual(p.slice(1), [false, true]); assert.deepEqual(p, q);
    await all(h, "for (const e of T.ctx.enemies) if (!e.strings && e.type !== 'abomination') e.hp = 0"); await h.run(1); await all(h, 'for (const e of T.ctx.enemies) if (!e.strings) e.hp = 0'); await h.run(2); const left = "return T.game.run.marks.list.filter((m) => m.uid === 'cage').map((m) => m.items.map((t) => t.id))", [x, y] = await all(h, left); assert.equal(x.length, 1); assert.deepEqual(x, y); await errors(h);
  } finally { await h.close(); }
});

test('one of them rings the bell: the waves are the same for both, and whoever comes back knows how far it is', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all; try {
    await all(h, "T.game.run.rare = 'cloche'"); await begin(h); await all(h, "T.game.god = true; { const c = T.game.run.bell.at.to, o = T.ctx.hero; o.auto = null; o.place(c.x + (T.party.me ? 0.6 : -2), c.z + 3, Math.PI); }"); await h.run(0.5);
    await b.do("T.game.run.bell.rings(['serpe', 'dague'])"); await h.run(0.5); const st = 'const { bell } = T.game.run; return [bell.state, bell.n, bell.gift, T.ctx.director.waits]'; assert.deepEqual(await all(h, st), [['on', 0, ['serpe', 'dague'], true], ['on', 0, ['serpe', 'dague'], true]]);
    const who = 'return T.ctx.enemies.filter((e) => e.alive).map((e) => e.nid + e.type).sort()'; await h.run(9, { pace: 2 }); let p, q; for (let i = 0; i < 12; i++) { [p, q] = await all(h, who); if (String(p) === String(q)) break; await h.run(0.2); }          // one that has just come out is still on its way to the other
    assert.ok(p.length >= 3); assert.deepEqual(p, q); const [n, m] = await all(h, 'return T.game.run.bell.n'); assert.ok(n >= 1 && n < 7); assert.equal(n, m);
    await b.do("{ const l = T.game.run.bell; l.state = 'still'; l.n = 0; }"); await a.do('T.game.run.bell.welcomes(1)'); await h.run(0.6); const [on, now] = await b.do(st); assert.equal(on, 'on'); assert.ok(now >= n); assert.equal(now, (await a.do(st))[1]);
    const end = "for (const e of T.ctx.enemies) if (e.alive && !e.strings) e.hp = 0; return T.game.run.bell.state"; for (let i = 0; i < 60 && (await all(h, end))[0] !== 'over'; i++) await h.run(2, { pace: 3 });
    await h.run(1); assert.deepEqual((await all(h, st)).map((l) => [l[0], l[1], l[3]]), [['over', 7, false], ['over', 7, false]]); const left = "return T.game.run.marks.list.some((m) => m.items?.some((t) => t.id === 'serpe'))"; assert.deepEqual(await all(h, left), [true, true], 'what he had is there for both'); await errors(h);
  } finally { await h.close(); }
});

test('somebody they have been: he lets both of them pass, one of them takes what he holds, and he gets up for both', async () => {
  const p = "{ t: 5, n: 2, step: 4, place: 6, weapon: 'epee', on: ['hache'], bag: [], coins: 0, look: { hair: 'hair_mane', beard: null, top: 'coat', legs: 'boots', cape: null, dyes: {} }, manner: null, void: false }", his = "const F = T.game.run.former, E = F.him, o = T.ctx.hero; o.light = 3; o.auto = null; ", st = his + 'return [F.state, F.taken, E.weapon, E.aware, E.still]';
  const h = await phones(2, { idle: true, start: { step: 4, kind: 'solitude', weapon: 'epee' } }), [a, b] = h.all; try {
    await all(h, `const r = T.game.run, was = r.nodeAt.bind(r); r.nodeAt = (...q) => ({ ...was(...q), precedent: ${p} }); T.game.god = true`); await begin(h); await all(h, "for (const e of T.ctx.enemies) if (!e.strings && e.type !== 'precedent') e.hp = 0; T.game.run.nave.waits = false"); await h.run(1);
    const near = (d) => his + `o.place(E.x + ${d}, E.z + 1.2, Math.PI)`; await b.do(near(0.9) + '; T.game.run.former.mark.asked = true'); await h.run(3); for (const q of await all(h, st)) assert.deepEqual(q, ['sits', false, 'hache', false, true]);
    await b.do("T.game.run.marks.offers = function* (l, w, { kept }) { kept(l[0]); }; T.game.run.former.mark.asked = false; T.game.run.former.mark.away = true; " + near(0.2)); await h.run(4, { until: async () => (await all(h, st)).every((q) => q[3]) }); await h.run(0.5);
    for (const q of await all(h, st)) assert.deepEqual(q, ['up', true, 'epee', true, false]); assert.deepEqual(await all(h, 'return T.game.run.former.mark.done'), [true, true]);
    await all(h, his + 'if (!E.strings) E.hp = 0'); await h.run(1.5); assert.deepEqual(await all(h, his + "return [E.alive, T.game.run.marks.list.some((m) => m.uid === 'him')]"), [[false, false], [false, false]]); await errors(h);
  } finally { await h.close(); }
});

test('the sword over the heap: one of them takes it, they get up for both, and it ends for both', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, his = "const H = T.game.run.heap, o = T.ctx.hero, m = T.ctx.build.marks.heap; o.light = 3; o.auto = null; "; try {
    await all(h, "T.game.run.rare = 'bras'"); await begin(h); await inside(h); await all(h, his + 'o.place(m.to.x + (T.party.me ? 5 : 0), m.to.z + 3, Math.PI)'); await h.run(0.5); let [p, q] = await all(h, his + 'return [H.state, H.all.length, !!H.holder.weapon]'); assert.deepEqual([p, q], [['still', p[1], true], ['still', p[1], true]]); assert.ok(p[1] > 9, 'more of them');
    await a.do(his + "T.game.run.marks.offers = function* (l, w, { kept }) { kept(l[0]); }; o.place(m.to.x, m.to.z, Math.PI)"); await h.run(3, { until: async () => (await b.do('return T.game.run.heap.state')) === 'up' }); await h.run(1); assert.deepEqual(await all(h, his + 'return [H.state, H.holder.weapon]'), [['up', null], ['up', null]]);
    for (let i = 0; i < 60 && (await b.do('return T.game.run.heap.state')) !== 'over'; i++) { await all(h, his + 'for (const e of T.ctx.enemies) if (!e.strings && !e.asleep) e.hp = 0'); await h.run(1); } assert.deepEqual(await all(h, 'return [T.game.run.heap.state, T.ctx.enemies.filter((e) => e.alive).length]'), [['over', 0], ['over', 0]]); await errors(h);
  } finally { await h.close(); }
});

test('the purse of the dead man: one of them takes it, he gets up on both phones, and comes behind them both', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, B = "const B = T.game.run.behind, o = T.ctx.hero, k = B.him; o.light = 3; o.auto = null; "; try {
    await all(h, "T.game.run.rare = 'derriere'"); await begin(h); await inside(h); await all(h, B + 'o.place(B.at.to.x + (T.party.me ? 5 : 0), B.at.to.z + 3, Math.PI)'); await h.run(0.5); assert.deepEqual(await all(h, B + 'return [B.state, k.asleep]'), [['sits', true], ['sits', true]]);
    await a.do(B + 'T.ctx.ui.take = async ({ items, keep }) => { keep(items[0]); return null; }; o.place(B.at.to.x, B.at.to.z, Math.PI)'); await h.run(4, { until: async () => (await b.do('return T.game.run.behind.state')) === 'walks' }); await h.run(3);
    const l = await all(h, B + 'return [B.state, k.alive, k.asleep, k.x, k.z, !!k.strings, T.game.run.marks.has("purse")]'); assert.deepEqual(l.map((q) => [q[0], q[1], q[2], q[6]]), [['walks', true, false, false], ['walks', true, false, false]]); assert.ok(l[0][5] !== l[1][5], 'one phone moves him'); assert.ok(Math.hypot(l[0][3] - l[1][3], l[0][4] - l[1][4]) < 0.6); await errors(h);
  } finally { await h.close(); }
});

test('the four silent places: the wind drops for both, the candle is in one hand, whoever has been woken is up for both, and so is what has gone from the snow', async () => {
  const place = "T.game.god = true; { const e = T.ctx.build.entry, o = T.ctx.hero; o.auto = null; o.place(e.x + T.party.me * 0.8, e.z, Math.PI); }", open = async (rare) => { const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }); await all(h, `T.game.run.rare = '${rare}'`); await begin(h); await all(h, place); await h.run(0.5); return h; };
  let h = await open('regard'); try { await all(h, 'EYE.on = true'); await h.all[0].do("T.game.run.plateau.turns('hush')"); await h.run(0.3); assert.deepEqual(await all(h, 'return T.game.run.plateau.phase'), ['hush', 'hush']); await errors(h); } finally { await h.close(); }
  h = await open('cierge'); try {
    await h.all[1].do('T.game.run.vigil.held(); T.game.run.vigil.says()'); await h.run(0.4); const st = 'const v = T.game.run.vigil; return [v.where, !!v.mine]'; assert.deepEqual(await all(h, st), [['hand', false], ['hand', true]]); await h.all[1].do("T.ctx.hero.command({ type: 'strike' })"); await h.run(0.4); assert.deepEqual(await all(h, st), [['floor', false], ['floor', false]]);
    await h.all[0].do('T.game.run.vigil.held(); T.game.run.vigil.says(); const v = T.game.run.vigil.at.far; T.ctx.hero.place(v.x, v.z + 1.1, Math.PI)'); await h.run(3.5); assert.deepEqual(await all(h, 'const v = T.game.run.vigil; return [v.where, v.open]'), [['far', 1], ['far', 1]]); await errors(h);
  } finally { await h.close(); }
  h = await open('dormeurs.1'); try {
    const p = await all(h, 'return T.ctx.enemies.map((e) => e.nid).sort()'); assert.ok(p[0].length >= 11); assert.deepEqual(p[0], p[1]); await h.all[1].do('const s = T.game.run.sleepers; s.rouse(T.ctx.enemies[4])'); await h.run(6); const [a, b] = await all(h, 'return T.ctx.enemies.filter((e) => !e.asleep).length'); assert.ok(a >= 2 && Math.abs(a - b) <= 2, `${a}, ${b}`); await errors(h);
  } finally { await h.close(); }
  h = await open('neige.3'); try {
    assert.deepEqual(...(await all(h, 'return T.game.run.tracks.mark.items.map((t) => t.id)'))); await h.all[0].do("const m = T.game.run.tracks.mark; T.game.run.marks.hands.add(m.uid); m.items = []; T.game.run.marks.empties(m.uid, m)"); await h.run(7); assert.deepEqual(await all(h, 'return [T.game.run.tracks.mark.items.length, T.game.run.tracks.it.asleep]'), [[0, false], [0, false]]); await errors(h);
  } finally { await h.close(); }
});

test('the bridge: a chain undone is undone for both, those who are called are the same, and it falls once with all who are on it', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, B = "const B = T.game.run.bridge, o = T.ctx.hero; o.light = 3; o.auto = null; T.game.god = true; ", st = B + 'return [B.state, B.left, B.down]'; try {
    await all(h, "T.game.run.rare = 'pont'"); await begin(h); await inside(h); await all(h, B + 'o.place(B.at.moor.x + (T.party.me ? 1.5 : 3), B.at.a + 7, Math.PI)'); await h.run(0.5); assert.deepEqual(await all(h, st), [['still', 4, false], ['still', 4, false]]);
    await b.do(B + "B.opens(); B.say({ s: 'chain', n: B.left })"); await h.run(1); assert.deepEqual(await all(h, st), [['called', 3, false], ['called', 3, false]]); await h.run(3); const who = 'return T.ctx.enemies.filter((e) => e.alive).map((e) => e.nid).sort()', [p, q] = await all(h, who); assert.ok(p.length >= 5); assert.deepEqual(p, q);
    await a.do(B + "B.say({ s: 'cut' }); B.breaks(true)"); await h.run(2); assert.deepEqual((await all(h, st)).map((l) => l[2]), [true, true]); const on = B + 'return T.ctx.enemies.filter((e) => e.alive && B.over(e, -0.3)).length + (o.z < B.at.a ? 1 : 0)'; assert.deepEqual(await all(h, on), [0, 0]); await errors(h);
  } finally { await h.close(); }
});

test('the rope on the cliff: one of them turns, both see it come up, and there is one chest', async () => {
  const h = await phones(2, { idle: true, start: { step: 5, weapon: 'epee' } }), [a, b] = h.all, W = "const W = T.game.run.winch, o = T.ctx.hero; o.light = 3; o.auto = null; T.game.god = true; W.held = true; "; try {
    await all(h, "T.game.run.rare = 'corde'"); await begin(h); await inside(h); await all(h, W + 'if (T.party.me) o.place(W.at.to.x, W.at.to.z, Math.PI); else o.place(T.ctx.build.entry.x, T.ctx.build.entry.z, Math.PI)'); await h.run(4); let [p, q] = await all(h, W + 'return [W.state, W.left, W.wear, W.n]'); assert.deepEqual([p[0], q[0]], ['still', 'still']); assert.ok(p[1] < 0.95, `${p[1]}`); assert.ok(Math.abs(p[1] - q[1]) < 0.08); assert.equal(p[3], 1);
    await all(h, W + 'W.left = Math.min(W.left, 0.06)'); await h.run(8, { until: async () => { await all(h, "for (const e of T.ctx.enemies) if (!e.strings && e.type !== 'longues') e.hp = 0"); return (await all(h, 'return T.game.run.winch.state')).every((s) => s === 'over'); } }); await h.run(0.5);
    [p, q] = await all(h, W + "return [W.state, T.game.run.marks.list.filter((m) => m.uid === 'corde').length, T.ctx.enemies.filter((e) => e.type === 'longues').map((e) => e.nid)]"); assert.deepEqual(p.slice(0, 2), ['over', 1]); assert.equal(p[2].length, 1); assert.deepEqual(p, q); await errors(h);
  } finally { await h.close(); }
});
