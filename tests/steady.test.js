// The shadows of the bodies stay on their side: what throws them never goes from one hand of the hero to the other.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Gaze } from '../src/gfx/fx/gaze.js';
import { Stage } from '../src/gfx/stage.js';

const DT = 1 / 60;
test('the light looks elsewhere, and what throws the shadows does not move', () => {
  const g = new Gaze(null), o = { x: 0, z: 0, dx: 0, dz: 0 }; g.follow(o, true);
  for (let i = 0; i < 240; i++) { o.dx = 2 * Math.sin(i / 40); o.dz = -2 * Math.sin(i / 60); o.x = 4 + o.dx; o.z = 1 + o.dz; g.update(DT); if (i > 60) assert.ok(Math.abs(g.light.pos.x - 2.85) < 0.01 && Math.abs(g.light.pos.z - 1.55) < 0.01); }
  assert.ok(g.light.aim.length() > 0.5, 'its pool does');
});
test('near a wall, it comes in front of him and stays on his side of it', () => {
  const wall = { type: 'seg', x1: -5, z1: -9, x2: -5, z2: 9, h: 3 }, s = { gaze: { pos: { x: 0, z: 0 } }, occluders: [wall], lean: { x: 0, z: 0 }, fresh: true }; let last = null;
  for (let x = 0; x > -4.6; x -= 0.02) {
    s.gaze.pos.x = x; const p = { x: x - 1.15, y: 2.7, z: 0.55 }; Stage.prototype.leans.call(s, p, DT); s.fresh = false;
    assert.ok(p.x <= x + 1e-9, 'never on his other hand'); assert.ok(p.x > -5, 'never behind the wall'); if (last !== null) assert.ok(Math.abs(p.x - x - last) < 0.06, 'and no leap'); last = p.x - x;
  }
  assert.ok(last > -0.3);
});
test('between two fires, the second shadow goes before it comes back from the other side', () => {
  const fire = (x, slot) => ({ pos: { x, y: 1, z: 0 }, lit: 1, slot }), a = fire(-2, 0), b = fire(2, 1), s = { slots: [a, b], cam: { target: { x: -1, z: 0 } }, frame: 9 }, at = (x, n) => { s.cam.target.x = x; let r; for (let i = 0; i < n; i++) r = Stage.prototype.bodyFire.call(s, DT); return r; };
  assert.ok(at(-1, 60).k > 0.9); assert.equal(s.fireShadow.of, a);
  for (let i = 0; i < 40; i++) { at(i % 2 ? 0.3 : -0.3, 1); assert.equal(s.fireShadow.of, a, 'he hesitates between them, it does not'); }
  let was = s.fireShadow.k, x = s.fireShadow.x; for (let i = 0; i < 90; i++) { const o = at(1, 1); if (o.x !== x) assert.ok(was < 0.05 && o.k < 0.1); was = o.k; x = o.x; }
  assert.equal(s.fireShadow.of, b); assert.ok(was > 0.9); s.slots = [null, null]; assert.equal(at(1, 1), null);
});
test('somebody comes close, falls and stays there: the light round the hero reaches as far as before', () => {
  for (const near of [1, 0.62]) {
    const c = [0, 0, 0], s = Object.assign(Object.create(Stage.prototype), { mood: { sky: c, under: c, moon: c, well: c, fog: c, mist: 0, glow: 1, near }, glow: 1, near: 1, fresh: true, lights: { gaze: { radius: 7 }, fog: 1 }, cast: { crowd: 1 }, hideUniforms: { uHide: { value: {} }, uHideZ: { value: {} }, uShow: { value: [{}, {}] } }, cam: { target: { x: 0, y: 0, z: 0 } }, seen: [{ who: null, k: 0 }, { who: null, k: 0 }], open() {} });
    for (let i = 0; i < 900; i++) { s.cast.crowd = i > 240 && i < 500 ? 2 : 1; s.fades(DT); s.hideHero(DT); assert.ok(Math.abs(s.near - near) < 1e-6, `picture ${i}: ${s.near}`); }
  }
});
