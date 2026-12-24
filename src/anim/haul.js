import { J, POSE } from './skeleton.js';
import { Dummy, pack } from './dummy.js';

// Somebody who draws something heavy behind him: his own walk, all of him bent over it, a rope over his right shoulder and both hands on it. `haul` while it moves, `haul_rest` when it does not.
//   LEAN    degrees his back goes down, HEAD how much of that his neck gives back: they look at the ground in front of their feet
//   NEAR, FAR   his two hands from his right shoulder, in metres: x to his left, y up, z in front of him
const LEAN = 34, HEAD = -8, NEAR = [0.13, -0.16, 0.2], FAR = [0.2, -0.36, 0.34], ROPE = [0.12, -0.5, 0.45], ELBOWS = { R: [-0.7, -0.8, 0.1], L: [0.6, -0.9, 0.1] };

export function hauls(asset) {
  const { clips: set } = asset; if (!set.skel || set.map.has('haul') || !set.map.has('walk')) return; const d = new Dummy(asset), s = d.s;
  for (const [from, name, k] of [['walk', 'haul', 1], ['idle', 'haul_rest', 0.8]]) {
    const c = set.map.get(from), n = c.n, out = new Int16Array(n * POSE);
    for (let f = 0; f < n; f++) {
      d.from(c, Math.min(f, c.loop ? c.span : n) / c.fps); d.back(LEAN * k, 0, 0).turn('neck', HEAD, 0, 0); const a = J.RightArm * 3, at = (p) => p.map((v, i) => d.pos[a + i] / s + v), r = at(NEAR), l = at(FAR);
      d.hold('R', r, ROPE, ELBOWS.R).hold('L', l, ROPE, ELBOWS.L); pack(out, f, d.p);
    }
    set.add(name, { ...c.def, data: out, frames: n, loop: true }, c.fps);
  }
}
