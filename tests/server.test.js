// The small service behind the games of several phones (server/): what is said at a door, and when somebody is told that a limit is near.
import test from 'node:test';
import assert from 'node:assert/strict';
import { hears } from '../server/src/room.js';
import { GAUGES, YEAR, ages, html, letter, period, rings } from '../server/src/gauges.js';
import { roomOf } from '../src/net/link.js';

const peer = () => { const p = { subs: {}, got: [], send: (t) => p.got.push(JSON.parse(t)) }; return p; }, ev = (topic, content = 'x') => JSON.stringify(['EVENT', { id: 'e', tags: [['x', topic]], content }]);
test('at a door, whoever listens hears, and nobody else; what makes no sense is not said again', () => {
  const a = peer(), b = peer(), all = [a, b]; assert.equal(hears(a, '["REQ","s",{"kinds":[1],"#x":["one"]}]', all), true); assert.deepEqual(a.got, [['EOSE', 's']]); assert.equal(hears(b, ev('one'), all), false); assert.deepEqual(a.got[1], ['EVENT', 's', { id: 'e', tags: [['x', 'one']], content: 'x' }]); assert.deepEqual(b.got, [['OK', 'e', true, '']]);
  hears(b, ev('two'), all); assert.equal(a.got.length, 2); assert.equal(hears(a, '["CLOSE","s"]', all), true); hears(b, ev('one'), all); assert.equal(a.got.length, 2);
  for (const t of ['x', '{}', '[]', 'null', '["REQ"]', '["REQ","s",{}]', '["EVENT"]', '["EVENT",{"content":"x","tags":[null]}]', ev('one', 'x'.repeat(70000)), new ArrayBuffer(4)]) assert.equal(hears(a, t, all), null);
  for (let i = 0; i < 4; i++) assert.ok(hears(a, `["REQ","${i}",{"#x":["t"]}]`, all)); assert.equal(hears(a, '["REQ","5",{"#x":["t"]}]', all), null);
});
test('a code always leads to the same door, and the door does not tell the code', async () => { const a = await roomOf('abcdefghjk'); assert.match(a, /^[0-9a-f]{32}$/); assert.equal(a, await roomOf('abcdefghjk')); assert.notEqual(a, await roomOf('abcdefghjm')); });

const at = Date.UTC(2027, 1, 10, 6, 30);
test('a month and a day begin where they are counted', () => {
  const [relay, , , reads] = GAUGES; assert.deepEqual(period(relay, at), { key: '2027-02', from: Date.UTC(2027, 1, 1) }); assert.deepEqual(period(reads, at), { key: '2027-02-09', from: Date.UTC(2027, 1, 9, 8) }); assert.deepEqual(period(reads, Date.UTC(2027, 6, 10, 7)), { key: '2027-07-10', from: Date.UTC(2027, 6, 10, 7) });
});
test('75 %, then the end: each is said once in a month, or in a day, and again the next one', () => {
  const told = {}, tells = (used, t = at) => { const l = rings(used, told, t); for (const r of l) told[r.g.id] = r.mark; return l.map((r) => `${r.g.id} ${r.step}`); };
  assert.deepEqual(tells({ relay: 749, calls: null }), []); assert.deepEqual(tells({ relay: 750 }), ['relay 75']); assert.deepEqual(tells({ relay: 900 }), []); assert.deepEqual(tells({ relay: 951, calls: 80000 }), ['relay 95', 'calls 75']); assert.deepEqual(tells({ relay: 1200, calls: 90000 }), []);
  assert.deepEqual(tells({ relay: 800, calls: 100000 }, at + 30 * 86400000), ['relay 75', 'calls 100']);
  const m = letter(rings({ relay: 760 }, {}, at), { relay: 760, calls: null }); assert.equal(m.subject, 'The Veil : 75 % de la limite gratuite (Parties relayées)'); assert.match(m.text, /760 sur 1\s000 Go ce mois-ci, soit 76 %/); assert.match(m.text, /Appels du service : mesure indisponible/); assert.match(html({ used: { relay: 760 }, at, note: '<' }), /&#60;/);
});

test('the key of the mails is about to be a year old: a month is left to make another, which begins again', () => {
  const day = 86400000, a = ages(undefined, 'one', 0); assert.deepEqual(a, { known: { id: 'one', since: 0 }, soon: false }); assert.equal(ages(a.known, 'one', YEAR - 31 * day).soon, false); assert.equal(ages(a.known, 'one', YEAR - 29 * day).soon, true); assert.deepEqual(ages(a.known, 'two', YEAR), { known: { id: 'two', since: YEAR }, soon: false });
});

test('a report: what is taken of it, a hundred in a day, and the mail', async () => {
  const { DAILY, adds, reads, tells } = await import('../server/src/told.js'), say = (o) => reads(JSON.stringify(o)), one = say({ kind: 'chat', name: ' Bob\n', text: 'x'.repeat(300), uid: 'a/b', mail: 'no' });
  assert.deepEqual(one, { kind: 'chat', name: 'Bob', text: 'x'.repeat(120), uid: '' }); assert.deepEqual(say({ kind: 'name', name: 'Bob', uid: 'u1' }), { kind: 'name', name: 'Bob', text: '', uid: 'u1' });
  for (const o of [null, 5, {}, { kind: 'x', name: 'Bob' }, { kind: 'name' }, { kind: 'chat', name: 'Bob' }, { kind: 'name', name: 'x'.repeat(3000) }]) assert.equal(say(o), null); assert.equal(reads('{'), null);
  let s; for (let i = 0; i < DAILY; i++) s = adds(s, one, at); assert.equal(s.list.length, DAILY); assert.equal(adds(s, one, at), null); assert.equal(adds({ ...s, list: [] }, one, at), null, 'they have been mailed, it is still the same day'); assert.equal(adds({ ...s, list: [] }, one, at + 86400000).n, 1);
  const m = tells([{ ...one, text: 'sale type', at }, { kind: 'name', name: 'Vil', text: '', uid: 'u1', at }]); assert.equal(m.subject, 'The Veil : 2 signalements'); assert.match(m.text, /Joueur : Bob\nMessage : sale type/); assert.match(m.text, /Compte : u1/);
});
