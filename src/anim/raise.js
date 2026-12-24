import { J, POSE } from './skeleton.js';
import { Dummy, pack } from './dummy.js';

// Somebody who lies on the ground like the others, and whose right arm is up, straight, with what he holds in the same line: `raised`. Nothing in it moves.
//   UP     his hand from his right shoulder, in metres: x to his left, y up, z in front of him       ALONG   where the point of it is turned       ELBOW   where his elbow would go
const UP = [0.02, 0.56, 0.03], ALONG = [0.05, 1, 0.04], ELBOW = [-1, 0, -0.2];

export function raises(asset) {
  const { clips: set } = asset; if (!set.skel || set.map.has('raised') || !set.map.has('rise')) return; const c = set.map.get('rise'), d = new Dummy(asset), s = d.s, a = J.RightArm * 3, out = new Int16Array(2 * POSE);
  d.from(c, 0).hold('R', UP.map((v, i) => d.pos[a + i] / s + v), ALONG, ELBOW); pack(out, 0, d.p); pack(out, 1, d.p); set.add('raised', { ...c.def, data: out, frames: 2, loop: true, travel: undefined, marks: undefined }, c.fps);
}
