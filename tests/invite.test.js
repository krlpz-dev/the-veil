// One touch on the two hoods opens the door, and the link goes to whoever he wants (src/ui/party.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { PartyView } from '../src/ui/party.js';

test('a touch on the two hoods opens the door and gives the link', async () => {
  const given = [], told = [], nav = Object.getOwnPropertyDescriptor(globalThis, 'navigator'); Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { clipboard: { writeText: async (t) => { given.push(t); } } } });
  const party = { state: 'alone', code: null, on() {}, open() { this.state = 'opening'; this.code = 'abcdefghjk'; } }, ui = { texts: { TITLE: 'The Veil', PARTY: { share: 'come', copied: 'copied' } }, whisper: (t) => told.push(t) };
  try {
    const v = new PartyView(ui, party, { page: () => 'https://a.b/c/' }); v.invite(); await new Promise((r) => setTimeout(r, 5)); assert.equal(party.state, 'opening'); assert.deepEqual(given, ['https://a.b/c/#j=abcdefghjk']); assert.deepEqual(told, ['copied']);
  } finally { if (nav) Object.defineProperty(globalThis, 'navigator', nav); else delete globalThis.navigator; }
});
