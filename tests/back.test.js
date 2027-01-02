// The swipe at the edge of an iPhone does not throw the game away (src/back.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { apple, holds } from '../src/back.js';

const PHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) CriOS/140 Mobile Safari/604.1';
function page({ agent = PHONE, standalone = false } = {}) {
  const on = {}, hears = { addEventListener: (n, f) => { on[n] = f; } }, all = [{ state: null, url: 'https://x.io/the-veil/' }]; let at = 0;
  const history = { get length() { return all.length; }, get state() { return all[at].state; }, pushState(state, _, url) { all.length = ++at; all.push({ state, url }); }, replaceState(state, _, url) { all[at] = { state, url }; } };
  const win = { ...hears, document: hears, navigator: { userAgent: agent, standalone }, history, location: { get href() { return all[at].url; } } };
  return { win, all, get at() { return at; }, touch() { on.pointerdown?.(); on.pointerup?.(); }, begins() { on.pointerdown?.(); }, link(url) { all.length = ++at; all.push({ state: null, url }); on.popstate?.({ state: null }); }, back() { at--; on.popstate?.({ state: all[at].state }); } };
}

test('on an iPhone the page before the game is the game, and it is so again after each swipe', () => {
  const p = page(); assert.ok(holds(p.win)); assert.equal(p.all.length, 1, 'not without a touch'); p.touch(); p.touch(); assert.equal(p.all.length, 2, 'once');
  p.back(); assert.equal(p.at, 0); p.touch(); assert.equal(p.at, 1); assert.equal(p.all.length, 2);
});

test('the friends he plays with are still in the address after a swipe', () => {
  const p = page(); holds(p.win); p.touch(); p.win.history.replaceState(p.win.history.state, '', 'https://x.io/the-veil/#h=ABCD'); p.begins(); p.back(); assert.equal(p.win.location.href, 'https://x.io/the-veil/#h=ABCD');
});

test('another invitation, touched while the game is open, is not taken for a swipe', () => {
  const to = 'https://x.io/the-veil/#j=second'; for (const before of [() => {}, (p) => p.touch(), (p) => { p.touch(); p.back(); }]) { const p = page(); holds(p.win); before(p); p.link(to); assert.equal(p.win.location.href, to); }
});

test('nowhere else is anything added', () => {
  for (const o of [{ agent: 'Mozilla/5.0 (Linux; Android 16; Pixel 9) Chrome/140 Mobile' }, { standalone: true }]) { const p = page(o); assert.ok(!holds(p.win)); p.touch(); assert.equal(p.all.length, 1); }
  assert.ok(apple({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)', maxTouchPoints: 5 })); assert.ok(!apple({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X)' }));
});
