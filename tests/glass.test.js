// An iPhone that gives the page 980 px, then its own width, without a word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { watches } from '../src/core/glass.js';

test('those who listen are told when the box has changed, and only then', () => {
  let box = { width: 980, height: 1660 }, told = 0, seen; const on = {}, late = [], win = { Event: class { constructor(type) { this.type = type; } }, ResizeObserver: class { constructor(f) { seen = f; } observe() {} }, document: { hidden: false, addEventListener: (n, f) => { on[n] = f; } }, addEventListener: (n, f) => { on[n] = f; }, setTimeout: (f) => late.push(f), dispatchEvent: (e) => { if (e.type === 'resize') told++; } };
  watches({ getBoundingClientRect: () => box }, win); seen(); assert.equal(told, 0); box = { width: 393, height: 665 }; seen(); seen(); assert.equal(told, 1);
  on.pageshow(); assert.ok(late.length > 1); late.forEach((f) => f()); assert.equal(told, 1 + late.length);
});
