// The film of the first screen is taken whole before it begins, once, and stops coming as soon as a life does.
import test from 'node:test';
import assert from 'node:assert/strict';
import { drops, reel } from '../src/ui/film.js';
import { patient } from '../src/game/net.js';

const turn = () => new Promise((ok) => setTimeout(ok, 5));
globalThis.document = { createElement: () => ({ on: {}, setAttribute() {}, removeAttribute() { this.src = ''; }, addEventListener(n, f) { this.on[n] = f; }, load() {}, pause() {} }) };

test('what was still coming stops when he goes, what has come whole is there the next time', async () => {
  let asked = 0, stopped = 0, gives = null; globalThis.fetch = (src, { signal }) => { asked++; signal.addEventListener('abort', () => { stopped++; }); return new Promise((ok, no) => { signal.addEventListener('abort', () => no(new Error('gone'))); gives = () => ok(new Response(new Blob(['film']))); }); };
  const ui = { vw: 390, vh: 844, base: 'assets/' }; reel(ui); assert.equal(asked, 1); drops(ui); assert.equal(stopped, 1); await turn();
  const r = reel(ui); assert.equal(asked, 2); assert.ok(!r.v.src, 'nothing is shown of a film that is not whole'); gives(); await turn(); await turn(); assert.match(r.v.src, /^blob:/); r.v.on.canplay(); assert.ok(r.ready); drops(ui); assert.equal(stopped, 1);
  const again = reel(ui); assert.match(again.v.src, /^blob:/); assert.equal(asked, 2, 'not twice'); drops(ui);
});
test('whoever asks for a file may call it off, and it is not asked for again', async () => {
  let asked = 0, off = false; const ask = (u, { signal }) => { asked++; return new Promise((ok, no) => signal.addEventListener('abort', () => { off = true; no(new Error('off')); })); }, stop = new AbortController();
  const p = patient(ask, { wait: async () => {} })('assets/film.mp4', { signal: stop.signal }); stop.abort(); await assert.rejects(p); assert.ok(off); assert.equal(asked, 1);
});
