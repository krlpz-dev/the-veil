// The application that is sold: the phone asks him who he is, and hands a proof to the page (android, Account.java).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Cloud, phone } from '../src/game/cloud.js';
import { Profile } from '../src/game/profile.js';
import { memory } from './silent.js';

const shell = () => { const said = []; return { said, Shell: { enters: () => said.push('enters'), leaves: () => said.push('leaves') } }; };

test('the phone gives a proof, or says that he has closed its window, or that Google did not answer', async () => {
  const page = shell(), p = phone(page); let w = p.enter(); page.VEIL_ACCOUNT({ token: 'proof' }); assert.equal(await w, 'proof'); assert.equal(page.VEIL_ACCOUNT, null, 'one answer for one question');
  w = p.enter(); page.VEIL_ACCOUNT({ what: 'closed' }); await assert.rejects(w, { code: 'phone/popup-closed' }); w = p.enter(); page.VEIL_ACCOUNT({ what: 'lost' }); await assert.rejects(w, { code: 'phone/lost' });
  p.leave(); assert.deepEqual(page.said, ['enters', 'enters', 'enters', 'leaves']);
});

test('he signs in with it, and is out again when he closes it', async () => {
  const page = shell(), p = phone(page); let uid = null; const kit = { get uid() { return uid; }, enter: async () => { uid = `uid of ${await p.enter()}`; return uid; }, leave: async () => { p.leave(); uid = null; }, write: async (_, fn) => { fn(null); } }, c = new Cloud(new Profile(memory()), { config: {}, make: async () => kit, store: memory() });
  await c.ready(); let w = c.enter(); while (!page.VEIL_ACCOUNT) await new Promise((ok) => setImmediate(ok)); page.VEIL_ACCOUNT({ what: 'closed' }); assert.match(await w, /closed/); assert.equal(c.state, 'out');
  w = c.enter(); while (!page.VEIL_ACCOUNT) await new Promise((ok) => setImmediate(ok)); page.VEIL_ACCOUNT({ token: 'x' }); assert.equal(await w, undefined); assert.equal(c.state, 'in'); assert.equal(c.held.uid, 'uid of x'); await c.leave(); assert.equal(c.state, 'out'); assert.equal(page.said.at(-1), 'leaves');
});
