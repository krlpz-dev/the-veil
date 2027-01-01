import { J, POSE } from './skeleton.js';
import { Dummy, FPS, film, pack } from './dummy.js';

// Somebody whose right arm has become heavier than the rest of him (SHAPES.masse, grow.js). He goes where it lets him go. Nothing here is fast before it falls.
//   idle_m   he stands beside it: it lies on the ground, and he hangs from it
//   walk_m   one step of his own, then one to bring it along
//   heave    he takes it in his other hand, gets it as high as his hip, loses it, gets it over his head; then nobody holds it any more, and it stays where it has fallen
//   hurl     it is already behind him when he starts: he runs under it, and it goes over him
//   trail    what he was dragging comes round, close to the ground
// metres (of a man of 1.8 m), x to his left, z in front of him.
const LIES = [-0.66, 0.1, 0.36], FISTS = [0, -0.35, 1], OUT = [-1, 0.25, -0.2], HANG = [0.34, 0.82, 0.1];
const loop = (d, c, f) => d.from(c, Math.min(f, c.loop ? c.span : c.n) / c.fps);

// The same body to pose, for all those who carry something (twins.js). arm: the right one, other: the left one. drop: how much lower his hips are. bow, twist, lean: his back, degrees (lean: to his right). l, r: where his feet are, z.
export function carrier(set, asset) {
  const d = new Dummy(asset), s = d.s, idle = set.get('idle'), walk = set.get('walk');
  const arm = (p, v = FISTS, pole = OUT) => d.hold('R', p, v, pole), other = (p = HANG, v = [0.15, -0.9, 0.4], pole = [0.8, -0.2, -0.7]) => d.hold('L', p, v, pole), head = (x, y = 0, z = 0) => d.turn('neck', x * 0.5, y * 0.5, z * 0.5).turn('Head', x * 0.5, y * 0.5, z * 0.5);
  const rest = d.from(idle, 0).stand().key(), ball = { L: d.sole.L.ball.map((v) => v / s), R: d.sole.R.ball.map((v) => v / s) };
  const body = (drop, z, bow, twist, lean, nod, l = 0.05, r = -0.05, wide = 0.17, x = -0.03) => {
    d.like(rest).hips(x, -drop, z).turn('Hips', bow * 0.3, twist * 0.3, lean * 0.3).back(bow * 0.7, twist * 0.7, lean * 0.7); for (const k of ['L', 'R']) { const m = k === 'L' ? 1 : -1; d.foot(k, [m * wide, ball[k][1], k === 'L' ? l : r], 0, m * 14, 0, [m * 0.35, 0.05, 1]); } head(nod, 0, -lean * 0.5); return d;
  };
  // His own walk, and what becomes of it: each(pull, k) is asked for every picture, once his hips are where he wants them; pull goes from -1 to 1 and back with his steps.
  const walks = (name, hips, each) => {
    const n = walk.n, out = new Int16Array(n * POSE), span = walk.loop ? walk.span : n;
    for (let f = 0; f < n; f++) {
      const t = f / span, w = t * Math.PI * 2, pull = Math.sin(w), k = 0.5 + 0.5 * Math.sin(w - 0.9); loop(d, walk, f).stand(); const at = { L: d.sole.L.ball.map((v) => v / s), R: d.sole.R.ball.map((v) => v / s) };
      hips(pull, k); for (const q of ['L', 'R']) { const m = q === 'L' ? 1 : -1; d.foot(q, at[q], 0, 0, 0, [m * 0.3, 0.05, 1]); } each(pull, k); pack(out, f, d.p);
    }
    set.add(name, { ...walk.def, speed: walk.speed, data: out, frames: n, loop: true }, walk.fps);
  };
  return { d, s, arm, other, head, body, walks };
}

export function burdens(set, asset) {
  const { d, s, arm, other, head, body, walks } = carrier(set, asset);
  // ---- he stands
  const a = (body(0.1, 0, 24, 6, 17, -4), arm(LIES), other(), d.key()), b = (body(0.125, 0.01, 29, 7, 19, 2), arm(LIES), other([0.33, 0.79, 0.13]), d.key());
  set.add('idle_m', { ...film([[0, a], [1.5, b], [3.4, a]], 3.4), loop: true }, FPS);
  // ---- he walks: the arm stays where it is while his left foot goes, and comes when the right one does
  walks('walk_m', (pull, k) => d.hips(-0.03 - 0.03 * k, -0.11 - 0.035 * k, 0).back(24 + 9 * k, 16 - 15 * pull, 15 + 7 * k), (pull, k) => {
    head(-14 - 6 * k, -6, -9 - 9 * pull); arm([-0.5, 0.1 + 0.035 * Math.max(0, pull), -0.5 + 0.2 * pull], [0.1, -0.45, -0.9], [-0.9, 0.5, 0.3]); other([0.4, 0.84 + 0.03 * pull, 0.16 - 0.16 * pull], [0.1, -0.6, 0.8]);
  });
  // ---- from above
  {
    const grip = (up = 0.3) => { const h = J.RightHand * 3, e = J.RightForeArm * 3, p = [0, 1, 2].map((i) => (d.pos[h + i] * (1 - up) + d.pos[e + i] * up) / s); d.hold('L', [p[0] + 0.1, p[1] + 0.03, p[2] + 0.04], [-0.7, 0.2, 0.6], [0.9, -0.3, 0.2]); };
    const low = (body(0.3, -0.02, 50, -20, 22, -26, 0.12, -0.16), arm([-0.52, 0.1, 0.5]), grip(), d.key()), hip = (body(0.16, -0.05, 12, -26, 20, -6, 0.14, -0.2), arm([-0.8, 0.8, 0.5], [0, 0.2, 1], [-0.7, -0.4, -0.7]), grip(), d.key());
    const slips = (body(0.27, 0.02, 36, -18, 26, 10, 0.14, -0.2), arm([-0.72, 0.4, 0.52], [0, -0.1, 1]), grip(0.45), d.key()), again = (body(0.12, -0.06, 2, -24, 10, -12, 0.16, -0.24), arm([-0.66, 1.5, 0.62], [0, 0.8, 0.6], [-1, -0.3, -0.2]), grip(0.5), d.key());
    const top = (body(0.02, -0.07, -21, -16, 6, 14, 0.2, -0.26), arm([-0.26, 2.3, -0.2], [0.1, 0.5, -0.85], [-1, 0.1, 0.5]), other([0.12, 1.72, 0.2], [-0.5, 0.6, 0.3], [0.9, 0.2, 0.3]), d.key()), sways = (body(0.05, -0.1, -26, -20, 12, 18, 0.2, -0.26), arm([-0.36, 2.22, -0.34], [0.1, 0.3, -0.95], [-1, 0.1, 0.5]), other([0.34, 1.6, 0.26], [0, 0.8, 0.5], [0.9, 0.1, -0.3]), d.key());
    const down = (body(0.34, 0.16, 62, 10, 6, -40, 0.3, -0.34), arm([-0.16, 0.12, 1.16], [0.1, -0.1, 1], [-1, 0.4, 0.2]), other([0.5, 0.66, -0.2], [0.5, -0.4, -0.6], [0.6, 0.4, -0.7]), d.key()), sinks = (body(0.4, 0.16, 66, 8, 10, -30, 0.3, -0.34), arm([-0.16, 0.08, 1.16], [0.1, -0.1, 1], [-1, 0.4, 0.2]), other([0.44, 0.5, 0.34], [0.2, -0.8, 0.4]), d.key());
    const tugs = (body(0.3, -0.02, 46, 22, 2, -34, 0.3, -0.34), arm([-0.18, 0.1, 1.14], [0.1, -0.1, 1], [-1, 0.3, 0.1]), grip(0.45), d.key()), comes = (body(0.26, -0.08, 38, 4, 18, -14, 0.2, -0.28), arm([-0.4, 0.14, 0.56], FISTS), other(), d.key());
    set.add('heave', { ...film([[0, a], [0.24, low], [0.56, hip], [0.76, slips], [1.1, again], [1.42, top], [1.62, sways], [1.79, down, 'hit'], [2.1, sinks], [2.55, tugs], [2.85, sinks], [3.25, tugs], [3.6, comes], [4.1, a]], 4.1), marks: { wind: 1.62, hit0: 1.66, hit1: 1.8, end: 3.7 }, deep: true }, FPS);
  }
  // ---- with all of him
  {
    const back = (body(0.16, -0.1, 14, -42, 16, -6, 0.2, -0.22), arm([-0.66, 0.5, -0.62], [-0.3, -0.3, -0.9], [-0.7, 0.7, 0]), other([0.3, 1.1, 0.42], [-0.2, 0.3, 0.9]), d.key()), leans = (body(0.2, 0.1, 34, -36, 12, -20, 0.1, -0.1), arm([-0.66, 1.0, -0.66], [-0.3, 0.2, -0.9], [-0.9, 0.5, 0.2]), other([0.36, 1.2, 0.5], [0, 0.3, 0.9]), d.key());
    const over = (body(0.1, 0.16, 8, -22, 4, -8, 0.36, -0.3), arm([-0.42, 2.1, -0.24], [0, 0.4, -0.9], [-1, 0.2, 0.3]), other([0.52, 1.2, 0.3], [0.5, 0.2, 0.7]), d.key()), lands = (body(0.42, 0.3, 70, 16, 2, -46, 0.5, -0.5), arm([0.02, 0.1, 1.2], [0.1, -0.1, 1], [-1, 0.4, 0.2]), other([0.62, 0.8, -0.24], [0.6, 0.1, -0.7], [0.5, 0.5, -0.7]), d.key());
    const heap = (body(0.48, 0.3, 74, 12, 8, -30, 0.5, -0.5), arm([0, 0.07, 1.18], [0.1, -0.1, 1], [-1, 0.4, 0.2]), other([0.4, 0.24, 0.6], [0.2, -0.4, 0.8]), d.key()), up = (body(0.28, 0, 44, 2, 18, -18, 0.24, -0.28), arm([-0.36, 0.14, 0.6], FISTS), other(), d.key());
    set.add('hurl', { ...film([[0, a], [0.4, back], [0.74, leans], [1.0, over], [1.2, lands, 'hit'], [1.6, heap], [2.3, heap], [2.8, up], [3.3, a]], 3.3), marks: { wind: 0.96, hit0: 1.0, hit1: 1.22, end: 2.9 }, deep: true }, FPS);
  }
  // ---- along the ground
  {
    const far = (body(0.24, -0.04, 36, -52, 20, -24, 0.24, -0.2), arm([-0.66, 0.12, -0.66], [-0.3, -0.2, -0.9], [-0.7, 0.7, -0.2]), other([0.1, 1.0, 0.5], [-0.5, 0.2, 0.8]), d.key()), mid = (body(0.3, 0.06, 46, -4, 14, -30, 0.28, -0.26), arm([-0.5, 0.26, 0.98], [0.4, 0, 1], [-1, 0.5, 0]), other([0.5, 1.0, 0.2], [0.5, 0, 0.8]), d.key());
    const past = (body(0.28, 0.06, 40, 48, 2, -18, 0.28, -0.26), arm([0.62, 0.3, 0.86], [0.9, 0, 0.3], [-0.3, 0.8, 0.5]), other([0.5, 0.96, -0.4], [0.4, -0.4, -0.8], [0.7, 0.2, -0.6]), d.key()), spent = (body(0.34, 0.04, 50, 40, 0, 6, 0.28, -0.26), arm([0.5, 0.1, 0.84], [0.8, -0.2, 0.5], [-0.3, 0.8, 0.5]), other([0.44, 0.7, 0], [0.2, -0.8, 0.2]), d.key()), home = (body(0.22, 0, 36, 12, 16, -6), arm([-0.2, 0.12, 0.62]), other(), d.key());
    set.add('trail', { ...film([[0, a], [0.5, far], [0.95, far], [1.1, mid, 'hit'], [1.24, past], [1.7, spent], [2.2, spent], [2.65, home], [3.1, a]], 3.1), marks: { wind: 0.92, hit0: 0.97, hit1: 1.24, end: 2.7 }, deep: true }, FPS);
  }
}
