import test from 'node:test';
import assert from 'node:assert/strict';
import { flight, FLOCK, RATE } from '../src/data/flight.js';

test('what flies behind the scholar goes picture by picture, and never jumps', () => {
  let was = flight(20), birds = 0, seen = 0;
  assert.deepEqual(flight(20 + 0.4 / RATE), was, 'between two pictures nothing moves');
  for (let n = 1; n < 40 * RATE; n++) {
    const now = flight(20 + n / RATE);
    for (let i = 0; i < FLOCK * 4; i += 4) {
      const [x, y, size, cell] = now.fly.slice(i, i + 4); assert.ok(size > 0 && cell >= 0 && cell < 64 && Number.isInteger(cell));
      const far = Math.hypot(x - was.fly[i], y - was.fly[i + 1]), born = y > 0.38 && y < 0.7 && Math.abs(x) < 0.16;      // it may only start again behind his cloak
      assert.ok(far < 0.03 || born, `${i / 4} jumps by ${far}`); seen++; if (cell < 32) birds++;
      if (was.fly[i + 3] < 32 && cell >= 32) assert.ok(born, 'a crow never turns back into a page');
    }
    was = now;
  }
  assert.ok(birds / seen > 0.35 && birds / seen < 0.8, `crows: ${birds / seen}`);
});
