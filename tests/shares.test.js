// The application that is sold: its page has an address that leads nowhere, so the link is the one of the game on the web, and the phone hands it over.
import test from 'node:test';
import assert from 'node:assert/strict';
globalThis.__STORE__ = true;
const { PartyView } = await import('../src/ui/party.js');

test('in the application the phone is asked to share an address that leads somewhere', () => {
  const given = []; globalThis.Shell = { shares: (t) => given.push(t) };
  const party = { state: 'alone', code: null, on() {}, open() { this.state = 'opening'; this.code = 'abcdefghjk'; } }, ui = { texts: { TITLE: 'The Veil', PARTY: { share: 'come' } }, whisper() {} };
  new PartyView(ui, party).invite(); assert.deepEqual(given, ['come\nhttps://krlpz-dev.github.io/the-veil/#j=abcdefghjk']);
});
