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

// A page that only remembers what hangs in it.
const page = () => { const all = [], el = (tag) => { const e = { tag, style: {}, kids: [], className: '', offsetHeight: 20, classList: { toggle() {} }, setAttribute() {}, append(...k) { e.kids.push(...k); }, prepend(k) { e.kids.unshift(k); k.up = e; }, remove() { if (e.up) e.up.kids.splice(e.up.kids.indexOf(e), 1); } }; all.push(e); return e; }; return { createElement: el }; };

test('the last one is on top; each fades and goes, nothing grows older while it is hidden, and there is never too much of it', async () => {
  const was = globalThis.document; globalThis.document = page();
  try {
    const { Feed } = await import('../src/ui/feed.js'), ui = { vh: 800, root: { insertBefore() {} } }, feed = new Feed(ui, null), texts = () => feed.el.kids.map((k) => k.kids.at(-1)), run = (s, on = true) => { for (let t = 0; t < s - 1e-6; t += 0.05) feed.step(0.05, on); };
    feed.adds({ name: 'J1', text: 'un' }); run(1); feed.adds({ name: 'J2', text: 'deux', own: true }); run(1); assert.deepEqual(texts(), ['deux', 'un']); assert.equal(feed.el.kids[0].className, 'own'); assert.equal(+feed.el.kids[1].style.opacity, 1);
    run(60, false); assert.equal(feed.el.style.display, 'none'); assert.equal(texts().length, 2, 'he was not looking'); run(8.2); const v = +feed.el.kids[1].style.opacity; assert.ok(v > 0.1 && v < 0.9, 'it fades'); run(2); assert.deepEqual(texts(), ['deux']); run(3); assert.deepEqual(texts(), []);
    for (let i = 0; i < 30; i++) feed.adds({ name: 'J1', text: String(i) }); run(1); assert.ok(texts().length <= 8 && texts()[0] === '29'); feed.clear(); assert.equal(texts().length, 0);
  } finally { globalThis.document = was; }
});

test('he sees the two of them, one, or none, and it is kept', async () => {
  const { ways } = await import('../src/ui/heard.js'), { cleanMeta, freshMeta, setSetting } = await import('../src/game/meta.js'), { PARTY } = await import('../src/data/texts.js'); let m = freshMeta(); const ui = { texts: { PARTY }, get settings() { return m.settings; }, setSetting(k, v) { m = setSetting(m, k, v); } }, [all, feed, heads] = ways(ui), now = () => [all.is(), feed.is(), heads.is()];
  assert.deepEqual(now(), [true, true, true]); feed.set(false); assert.deepEqual(now(), [null, false, true]); all.set(false); assert.deepEqual(now(), [false, false, false]); assert.deepEqual(cleanMeta(JSON.parse(JSON.stringify(m))).settings, m.settings); all.set(true); assert.deepEqual(now(), [true, true, true]); assert.equal(cleanMeta({ settings: { left: true } }).settings.feed, true, 'a save from before');
});

test('whoever is hidden is not read anywhere: over his head, in the corner, in the list', async () => {
  const { Chat } = await import('../src/ui/chat.js'), { Hidden } = await import('../src/game/hidden.js'), kept = {}, feed = { all: [], adds(m) { this.all.push({ m, el: { remove() {} } }); }, clear() { this.all.length = 0; }, drops: (await import('../src/ui/feed.js')).Feed.prototype.drops }, over = [], ui = { settings: {}, sound() {}, hidden: new Hidden({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }) };
  const chat = Object.assign(Object.create(Chat.prototype), { ui, feed, party: { code: 'A', me: 0, seats: ['a', 'b', 'c'] }, words: { seats: ['J1', 'J2', 'J3'] }, log: [], code: 'A', heads: new Map(), mute: new Set(), open: null, over: (s) => over.push(s) });
  chat.hears(1, { t: 'un', n: 'Vil' }); chat.hears(2, { t: 'deux' }); assert.equal(feed.all.length, 2); chat.hide(chat.log[0], true); assert.deepEqual(feed.all.map((q) => q.m.text), ['deux']); chat.hears(1, { t: 'trois', n: 'Vil' }); assert.equal(feed.all.length, 1); assert.deepEqual(over, [1, 2]); assert.equal(chat.log.length, 3, 'the list keeps its place, without the words');
  chat.hide(chat.log[1], true); chat.hears(2, { t: 'quatre' }); assert.equal(feed.all.length, 0, 'one without a name'); chat.hide(chat.log[0], false); chat.hide(chat.log[1], false); chat.hears(1, { t: 'cinq', n: 'Vil' }); assert.equal(feed.all.length, 1);
});
