// Which changes keep two phones apart (tools/same.js), and what whoever cannot come in is told (src/net/party.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { same } from '../tools/same.js';
import { near } from '../src/net/link.js';
import { Party } from '../src/net/party.js';
import { PartyView } from '../src/ui/party.js';
import { PARTY } from '../src/data/texts.js';

test('a page or a word changes: they still play together. A place, a blow, a word between phones, one line more: they do not', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'same-')), root = pathToFileURL(dir + '/'); try {
    for (const p of ['src', 'public/assets/chars', 'package-lock.json']) fs.cpSync(new URL('../' + p, import.meta.url), path.join(dir, p), { recursive: true });
    const first = same(root), adds = (p, f = (s) => s + '\n// x\n') => { const at = path.join(dir, p), was = fs.readFileSync(at); fs.writeFileSync(at, f(was.toString())); const r = same(root); fs.writeFileSync(at, was); return r; }; assert.match(first, /^[0-9a-f]{10}$/); assert.equal(same(root), first);
    for (const p of ['src/ui/menu.js', 'src/audio/audio.js', 'src/main.js', 'src/data/turn.js', 'src/data/texts.fr.json']) assert.equal(adds(p), first, p); assert.equal(adds('src/data/texts.en.json', (s) => s.replace(/"sees": "[^"]*"/, '"sees": "x"')), first);
    for (const p of ['src/world/plan.js', 'src/net/net.js', 'src/data/weapons.js', 'src/ui/stuff.js', 'public/assets/chars/noble.anim.json']) assert.notEqual(adds(p), first, p); assert.notEqual(adds('src/data/texts.en.json', (s) => { const t = JSON.parse(s), l = Object.values(t).find((v) => v && Object.values(v).some(Array.isArray) && !v.seats); Object.values(l).find(Array.isArray).push('x'); return JSON.stringify(t); }), first, 'a line more');
  } finally { fs.rmSync(dir, { recursive: true }); }
});

test('two games that are not the same: whoever wants to come in is told which of the two has to be made new', async () => {
  for (const [mine, his, said] of [[1, 2, 'old'], [2, 1, 'older']]) {
    const code = 'same' + Math.random().toString(36).slice(2, 10), o = (made) => ({ tie: (c) => near(c), game: null, version: `v${made}`, made }), host = new Party(o(his)), guest = new Party(o(mine)); try {
      await host.open(code); await guest.join(code); for (let i = 0; i < 60 && guest.state !== 'old'; i++) await new Promise((r) => setTimeout(r, 50)); assert.equal(guest.state, 'old'); const view = Object.assign(Object.create(PartyView.prototype), { party: guest, words: PARTY }); assert.equal(view.message, PARTY[said]);
    } finally { guest.close(); host.close(); await new Promise((r) => setTimeout(r, 80)); }
  }
});
