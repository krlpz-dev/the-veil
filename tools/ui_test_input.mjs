// Gestures of src/core/input.js played by simulated thumbs. Run: node tools/ui_test_input.mjs
import assert from 'node:assert/strict';
import { Input } from '../src/core/input.js';

let T = 0;
const el = { addEventListener() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 844 }) };
const make = () => { T = 1000; return new Input(el, { ring: false, clock: () => T }); };
const types = (i) => i.poll().filter((e) => e.type !== 'any').map((e) => e.type).join(',');
// A finger that goes from a to b in `ms`, then waits, then leaves. Polled every 8 ms, like a real frame loop.
function swipe(i, id, a, b, ms, { rest = 0, up = true, out = [] } = {}) {
  i.sim.down(id, ...a, T);
  for (let t = 8; t <= ms; t += 8) { T += 8; const k = t / ms; i.sim.move(id, a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, T); out.push(...i.poll()); }
  for (let t = 0; t < rest; t += 8) { T += 8; out.push(...i.poll()); }
  if (up) i.sim.up(id, T);
  out.push(...i.poll());
  return out.filter((e) => e.type !== 'any');
}
const names = (l) => l.map((e) => e.type).join(',');
let n = 0; const test = (name, f) => { f(); n++; console.log('ok', name); };

test('right tap strikes', () => { const i = make(); assert.equal(names(swipe(i, 1, [300, 600], [300, 600], 72)), 'strike'); });
test('a very short tap between two polls is not lost', () => { const i = make(); i.sim.down(1, 300, 600, T); i.sim.up(1, T + 9); assert.equal(types(i), 'strike'); });
test('three quick taps give three strikes', () => { const i = make(); for (let k = 0; k < 3; k++) { i.sim.down(1, 300, 600, T); T += 50; i.sim.up(1, T); T += 40; } assert.equal(types(i), 'strike,strike,strike'); });
test('a sloppy tap (18 px) still strikes', () => { const i = make(); assert.equal(names(swipe(i, 1, [300, 600], [312, 613], 96)), 'strike'); });
test('right flick dodges before the finger leaves', () => {
  const i = make(); const out = swipe(i, 1, [300, 600], [220, 600], 96, { up: false });
  assert.equal(names(out), 'dodge'); assert.ok(out[0].x < -0.98 && Math.abs(out[0].y) < 0.05); T += 8; i.sim.up(1, T); assert.equal(types(i), '');
});
test('flick up gives y > 0', () => { const i = make(); const o = swipe(i, 1, [300, 600], [300, 500], 96); assert.ok(o[0].type === 'dodge' && o[0].y > 0.98); });
test('a short flick (28 px) dodges when the finger leaves', () => { const i = make(); assert.equal(names(swipe(i, 1, [300, 600], [300, 572], 64)), 'dodge'); });
test('hold loads, lift releases', () => { const i = make(); const o = swipe(i, 1, [300, 600], [300, 600], 8, { rest: 600 }); assert.equal(names(o), 'load,release'); assert.ok(o[1].held > 0.35 && o[1].held < 0.45, String(o[1].held)); });
test('a slow tap of 180 ms is still a light blow', () => { const i = make(); assert.equal(names(swipe(i, 1, [300, 600], [302, 601], 180)), 'strike'); });
test('flick while loading cancels it into a dodge', () => {
  const i = make(); const o = swipe(i, 1, [300, 600], [300, 600], 8, { rest: 400, up: false });
  for (let k = 1; k <= 10; k++) { T += 8; i.sim.move(1, 300 + k * 8, 600, T); } T += 8; i.sim.up(1, T);
  assert.equal(names(o) + ',' + types(i), 'load,dodge');
});
test('left thumb moves at once and is not a dodge', () => {
  const i = make(); i.sim.down(1, 90, 650, T); T += 16; i.sim.move(1, 110, 650, T); i.poll(); assert.ok(i.move.x > 0.25, 'x ' + i.move.x);
  T += 60; i.sim.move(1, 145, 650, T); T += 300; i.poll(); assert.ok(i.move.x > 0.95); T += 10; i.sim.up(1, T); assert.equal(types(i), ''); i.poll(); assert.equal(i.move.x, 0);
});
test('up the screen is y > 0', () => { const i = make(); i.sim.down(1, 90, 650, T); T += 200; i.sim.move(1, 90, 600, T); i.poll(); assert.ok(i.move.y > 0.8); });
test('the stick follows a thumb that goes too far, and turns at once', () => {
  const i = make(); i.sim.down(1, 60, 650, T); T += 400; i.sim.move(1, 190, 650, T); i.poll(); assert.ok(Math.abs(i.move.x - 1) < 1e-6); T += 100; i.sim.move(1, 120, 650, T); i.poll(); assert.ok(i.move.x < -0.1, 'x ' + i.move.x);
});
test('dead zone', () => { const i = make(); i.sim.down(1, 90, 650, T); T += 100; i.sim.move(1, 94, 650, T); i.poll(); assert.equal(i.move.x, 0); });
test('left tap strikes, left flick dodges (one thumb)', () => { const i = make(); assert.equal(names(swipe(i, 1, [90, 650], [92, 651], 80)), 'strike'); T += 500; assert.equal(names(swipe(i, 1, [90, 650], [170, 650], 110)), 'dodge'); });
test('slow drag on the right moves (one thumb), no strike when it leaves', () => { const i = make(); const o = swipe(i, 1, [300, 600], [300, 540], 480, { up: false }); assert.ok(i.move.y > 0.8, 'y ' + i.move.y); T += 200; i.poll(); i.sim.up(1, T); assert.equal(names(o) + types(i), ''); });
test('two thumbs: strike while running', () => {
  const i = make(); i.sim.down(1, 90, 650, T); T += 100; i.sim.move(1, 90, 600, T); const o = swipe(i, 2, [300, 600], [300, 600], 64); assert.equal(names(o), 'strike'); i.poll(); assert.ok(i.move.y > 0.8);
});
test('two thumbs: a slow swipe on the right is a dodge, not a second stick', () => {
  const i = make(); i.sim.down(1, 90, 650, T); T += 100; i.sim.move(1, 90, 600, T); assert.equal(names(swipe(i, 2, [300, 600], [250, 600], 230)), 'dodge'); i.poll(); assert.ok(i.move.y > 0.8);
});
test('two thumbs: dodge, keep the finger, it loads', () => {
  const i = make(); i.sim.down(1, 90, 650, T); T += 100; i.sim.move(1, 90, 600, T); assert.equal(names(swipe(i, 2, [300, 600], [240, 600], 80, { rest: 500 })), 'dodge,load,release');
});
test('one thumb: dodge, keep the finger, it runs on', () => { const i = make(); const o = swipe(i, 1, [300, 600], [220, 600], 80, { rest: 400, up: false }); assert.equal(names(o), 'dodge'); assert.ok(i.move.x < -0.9, 'x ' + i.move.x); });
test('the left thumb takes the stick back from a drag on the right', () => { const i = make(); swipe(i, 1, [300, 600], [300, 560], 400, { up: false }); i.sim.down(2, 90, 650, T); T += 50; i.sim.move(2, 140, 650, T); i.poll(); assert.ok(i.move.x > 0.8 && Math.abs(i.move.y) < 0.1); });
test('pointercancel while loading releases; a cancelled tap does not strike', () => {
  const i = make(); i.sim.down(1, 300, 600, T); T += 300; i.poll(); i.lift(1, T, true); assert.equal(types(i), 'release'); i.sim.down(1, 300, 600, T); T += 30; i.lift(1, T, true); assert.equal(types(i), '');
});
test('disabled: nothing; enabled again: clean', () => { const i = make(); i.sim.down(1, 90, 650, T); T += 100; i.sim.move(1, 140, 650, T); i.enabled = false; assert.equal(i.poll().length, 0); assert.equal(i.move.x, 0); i.enabled = true; assert.equal(i.poll().length, 0); assert.equal(i.move.x, 0); });
test('bots: stick, tap, flick, load, release', () => { const i = make(); i.sim.stick(0.5, -0.5); i.poll(); assert.equal(i.move.y, -0.5); i.sim.tap(); i.sim.flick(3, 4); i.sim.load(); T += 500; i.sim.release(); const o = i.poll(); assert.equal(names(o), 'strike,dodge,load,release'); assert.ok(Math.abs(o[1].x - 0.6) < 1e-9); assert.ok(Math.abs(o[3].held - 0.5) < 1e-9); i.sim.stick(); i.poll(); assert.equal(i.move.y, 0); });
test('nothing is allocated when nothing happens', () => { const i = make(); assert.equal(i.poll(), i.poll()); });
console.log(n, 'gestures verified');
