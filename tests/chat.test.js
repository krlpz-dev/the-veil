// What they write to each other (src/net/talk.js, party.js): it reaches everybody, and nothing in it can do harm.
import test from 'node:test';
import assert from 'node:assert/strict';
import { near } from '../src/net/link.js';
import { Party } from '../src/net/party.js';
import { MOST, lasts, tidy, whose } from '../src/net/talk.js';

test('anything at all becomes one short line', () => {
  assert.equal(tidy('  on se\n retrouve\u202e ici  '), 'on se retrouve ici'); assert.equal(tidy(null), ''); assert.equal(tidy({}), ''); assert.equal(tidy(' \n '), ''); assert.equal(Array.from(tidy('🕯'.repeat(500))).length, MOST); assert.equal(whose('<b>'), 'b'); assert.equal(whose(7), null);
  assert.ok(lasts('oui') > 3 && lasts('x'.repeat(MOST)) <= 9);
});

test('what one of three says is heard by all of them, with his name, wherever they are; a stranger is not heard', async () => {
  const code = 'chat' + Math.random().toString(36).slice(2, 10), rest = (ms) => new Promise((r) => setTimeout(r, ms)), all = [0, 1, 2].map(() => new Party({ tie: (c) => near(c), game: null })), got = all.map(() => []); all.forEach((p, i) => p.on((what, seat, m) => { if (what === 'chat') got[i].push([seat, m.t, m.n]); }));
  try {
    await all[0].open(code); for (const p of all.slice(1)) { await p.join(code); for (let i = 0; i < 60 && p.me < 0; i++) await rest(50); } await rest(200); assert.deepEqual(all.map((p) => p.me), [0, 1, 2]);
    all[1].talks('par ici', 'Johann'); await rest(100); all[2].talks(' ', 'x'); all[2].talks('j’arrive'); await rest(200); for (const g of got) assert.deepEqual(g, [[1, 'par ici', 'Johann'], [2, 'j’arrive', null]]);
    all[0].hear({ k: 'chat', t: 'non' }, 'somebody'); all[0].hear({ k: 'chat', t: 5 }, all[1].link.id); assert.equal(got[0].length, 2);
  } finally { for (const p of all) p.close(); await rest(120); }
});

test('the words stand over the head of whoever has said them, and go', async () => {
  const { Chat } = await import('../src/ui/chat.js'), el = { style: {}, offsetWidth: 80, offsetHeight: 30, remove() { this.gone = true; } }, heads = new Map([[0, { el, T: 4, left: 3 }]]), chat = { ui: { vw: 400, vh: 800, safe: { t: 0, b: 0, l: 0, r: 0 } }, heads, open: null, button: { classList: { toggle() {} } }, drops: Chat.prototype.drops }, net = { seat: 0, ally: () => null, ctx: { hero: { body: {}, x: 0, z: 0, alive: true }, stage: { toScreen: () => ({ x: 200, y: 400 }) } } };
  Chat.prototype.places.call(chat, net, 0.1, false); assert.equal(el.style.visibility, ''); assert.match(el.style.transform, /^translate\(160\.0px,3\d\d\.0px\)$/); Chat.prototype.places.call(chat, net, 5, false); assert.ok(el.gone); assert.equal(heads.size, 0);
});
