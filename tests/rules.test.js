import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PartyView } from '../src/ui/party.js';
import { agreed, agrees } from '../src/ui/rules.js';
import { PAGES, opens } from '../src/ui/about.js';

test('nobody is asked to come before he has agreed to the rules, and he is asked once', async () => {
  const kept = {}, store = { getItem: (k) => kept[k] ?? null, setItem: (k, v) => { kept[k] = v; } }; assert.equal(agreed(store), false); agrees(store); assert.equal(agreed(store), true); assert.equal(agreed({ getItem() { throw new Error('shut'); } }), false);
  let says = false, opened = 0; const ui = { texts: { PARTY: { share: 'come' }, UI: {} }, screen: {}, agrees: async () => says }, party = { state: 'alone', on() {}, open() { opened++; } }, v = new PartyView(ui, party); v.el = ui.screen; v.refresh = () => {};
  v.invite(); await 0; await 0; await 0; assert.equal(opened, 0); says = true; v.invite(); await new Promise((r) => setTimeout(r, 5)); assert.equal(opened, 1);
});
test('the pages of the site are there, and the shell lets nothing else through', () => {
  const java = readFileSync(new URL('../android/app/src/main/java/io/github/krlpzdev/theveil/Veil.java', import.meta.url), 'utf8'), only = new RegExp(`^${/page\.matches\("(.+?)"\)/.exec(java)[1].replaceAll('\\\\', '\\')}$`), got = []; globalThis.Shell = { opens: (p) => got.push(p) };
  try { for (const p of Object.values(PAGES)) { assert.ok(readFileSync(new URL(`../web/${p}/index.html`, import.meta.url), 'utf8').includes('lang="en"')); opens(p, 'fr'); } } finally { delete globalThis.Shell; }
  assert.equal(got.length, 3); for (const p of got) assert.match(p, only); for (const p of ['../x', 'a/b/', '//evil.com/', 'x/?lang=fr&y=1']) assert.doesNotMatch(p, only);
});
