// An iPhone that gives the page 980 px, then its own width, without a word.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { Cam } from '../src/gfx/camera.js';
import { boxOf, fits, glass, shown, unfolds, watches, xOf } from '../src/core/glass.js';

test('those who listen are told when the box has changed, and only then', () => {
  let box = { width: 980, height: 1660 }, told = 0, seen; const on = {}, late = [], win = { Event: class { constructor(type) { this.type = type; } }, ResizeObserver: class { constructor(f) { seen = f; } observe() {} }, document: { hidden: false, addEventListener: (n, f) => { on[n] = f; } }, addEventListener: (n, f) => { on[n] = f; }, setTimeout: (f) => late.push(f), dispatchEvent: (e) => { if (e.type === 'resize') told++; } };
  watches({ getBoundingClientRect: () => box }, win); seen(); assert.equal(told, 0); box = { width: 393, height: 665 }; seen(); seen(); assert.equal(told, 1);
  on.pageshow(); assert.ok(late.length > 1); late.forEach((f) => f()); assert.equal(told, 1 + late.length);
});

const PHONES = [[320, 568], [360, 640], [375, 667], [390, 844], [412, 915], [440, 956]];
test('a phone keeps its page, and so does a desk', () => {
  for (const [w, h] of PHONES) for (const dpr of [2, 2.625, 3]) { assert.equal(fits(w, h, { dpr }), 1, `${w}x${h}`); if (h > 640) assert.equal(fits(h, w, { dpr, sides: h > 800 ? 94 : 0, ends: h > 800 ? 21 : 0 }), 1, `${h}x${w}`); }
  for (const [w, h] of [[1440, 900], [2560, 1440], [390, 844]]) assert.equal(fits(w, h, { touch: false }), 1);
});
test('a tablet and an unfolded phone show the same page larger, and its dots fall on those of the screen', () => {
  for (const [w, h, dpr] of [[744, 1133, 2], [820, 1180, 2], [820, 1106, 2], [1024, 1366, 2], [1133, 744, 2], [1180, 746, 2], [1366, 1024, 2], [669, 867, 3], [951, 585, 3], [951, 669, 3]]) {
    const z = fits(w, h, { dpr }); assert.ok(z > 1 && z < 2.2, `${w}x${h} ${z}`); assert.ok(Math.abs(z * 4 * dpr - Math.round(z * 4 * dpr)) < 1e-9); assert.ok(Math.min(w, h) / z >= 380 && Math.max(w, h) / z >= 700, 'no page has less room than that of a phone');
  }
  assert.equal(fits(382, 580, { dpr: 3 }), 1); const z = fits(594, 368, { dpr: 3 }); assert.ok(z >= 0.75 && z < 0.85, 'folded and on its side, it is a little smaller');
});
test('opened or closed it is another glass, turned it is the same', () => {
  assert.ok(unfolds(382, 580, 951, 585)); assert.ok(unfolds(669, 867, 382, 580)); for (const [w, h] of [...PHONES, [820, 1180], [669, 867]]) assert.ok(!unfolds(w, h, h, w)); assert.ok(!unfolds(390, 844, 390, 760), 'the bar of the browser');
});
test('a finger and a place are told in the pixels of the page', () => {
  const p = { x: 300, y: 150, z: 4 }, el = { getBoundingClientRect: () => ({ left: 30, top: 60, right: 90, bottom: 90, width: 60, height: 30, x: 30, y: 60 }) }; assert.equal(shown(p), p); assert.equal(shown(null), null);
  glass.zoom = 1.5; try { assert.deepEqual(shown(p), { x: 200, y: 100, z: 4 }); assert.equal(xOf({ clientX: 300 }), 200); assert.equal(boxOf(el).width, 40); assert.equal(boxOf(el).top, 40); } finally { glass.zoom = 1; }
});
test('whoever is held to be seen on a large screen is in the picture, and a phone keeps its own measures', () => {
  for (const [w, h] of [...PHONES, ...PHONES.map(([w, h]) => [h, w]), [382, 580], [594, 368]]) { const c = new Cam(); c.screen(w, h); assert.equal(c.large, null, `${w}x${h}`); assert.equal(c.height, w > h ? 9.2 : 12); }
  for (const [w, h] of [[820, 1180], [1180, 746], [1366, 1024], [669, 867], [951, 585]]) {
    const c = new Cam(), at = (x, z) => { const p = new Vector3(x, 0, z).project(c.camera); return Math.max(Math.abs(p.x), Math.abs(p.y)); }; c.screen(w, h); c.cut(); c.update(0, w, h); c.camera.updateMatrixWorld();
    const { w: W, up, down } = c.large; for (const [x, z] of [[W, 0], [-W, 0], [0, -up], [0, down]]) assert.ok(at(x, z) < 1.08 && at(x, z) > 0.7, `${w}x${h} ${x} ${z} ${at(x, z)}`);
  }
});
