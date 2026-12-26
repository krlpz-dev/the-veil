// What opens round those who strike or hide must not blink (src/game/director.js, reveal), and a painting that one of them sees is on its way to the others before he shows it (src/net/show.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Director } from '../src/game/director.js';
import { Show } from '../src/net/show.js';

test('the walls stay open round the same two while they take turns', () => {
  const foe = (d) => ({ d, alive: true, masked: true }), enemies = [foe(2), foe(2.1), foe(2.2), foe(2.3)], o = { shown: [], holders: [], time: 0, ctx: { enemies } }; let was = '', turns = 0;
  for (let i = 0; i < 80; i++) { o.time += 0.15; enemies.forEach((e, k) => { e.d = 2 + 0.2 * Math.sin(i * 1.3 + k * 2); e.masked = (i + k) % 3 > 0; }); o.holders = i % 4 < 2 ? [enemies[0]] : []; Director.prototype.reveal.call(o); const now = o.shown.map((e) => enemies.indexOf(e)).sort().join(); if (now !== was) turns++; was = now; assert.ok(o.shown.length <= 2); }
  assert.ok(turns <= 3, `${turns} changes in twelve seconds`);
  const late = enemies.find((e) => !o.shown.includes(e)); o.holders = [late]; Director.prototype.reveal.call(o); assert.ok(o.shown.includes(late), 'whoever strikes comes before those who hide');
  for (const e of enemies) { e.alive = false; e.masked = false; } o.holders = []; Director.prototype.reveal.call(o); assert.equal(o.shown.length, 0);
});

const glass = () => {
  let here; const come = new Promise((ok) => { here = ok; }), said = [], opened = [], ui = { screen: null, close() {}, brings: () => come, vision: (o) => { opened.push(o); return Promise.resolve(true); } };
  const net = { seat: 1, busy: true, allies: [{ seat: 0 }], ally: (s) => net.allies.find((a) => a.seat === s), say: (k, m) => said.push(m), ctx: { ui, director: { time: 0 } }, game: { run: { state: 'place', pause() {}, resume() {}, views: { shown: new Set() }, lines: { known: new Set() } } } }; return { net, ui, said, opened, here, show: new Show(net) };
};
const rests = () => new Promise((ok) => setTimeout(ok, 5));

test('he opens nothing before the painting is here, and nothing at all when it is over', async () => {
  const w = glass(), p = w.show.follows({ n: 1, what: 'vision', p: { art: ['lac'] } }, { seat: 0 }); await rests(); assert.equal(w.opened.length, 0); assert.ok(w.show.held, 'the night has stopped'); w.here(); await p; assert.equal(w.opened.length, 1); assert.equal(w.opened[0].by, 'J1');
  const q = glass(), r = q.show.follows({ n: 1, what: 'vision', p: { art: ['lac'] } }, { seat: 0 }); await rests(); q.show.told({ w: 'ends', n: 1, cut: 1 }, { seat: 0 }); q.here(); await r; assert.equal(q.opened.length, 0); assert.equal(q.said.at(-1).w, 'seen'); q.show.told({ w: 'goes', n: 1 }, { seat: 0 }); assert.equal(q.show.held, false);
});

test('what one of them fetches, the others fetch, and it does not go round for ever', () => {
  const w = glass(), asked = []; w.ui.brings = (id, told) => { asked.push([id, told]); }; w.ui.brought('lac'); assert.deepEqual(w.said.at(-1), { w: 'brings', n: 0, id: 'lac' }); w.show.told({ w: 'brings', id: 'mud' }, { seat: 0 }); assert.deepEqual(asked, [['mud', true]]); w.show.dispose(); assert.equal(w.ui.brought, null);
});
