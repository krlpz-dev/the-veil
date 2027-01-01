import { FPS, film } from './dummy.js';
import { carrier } from './burden.js';
import { J } from './skeleton.js';

// Two who are one. SHAPES.jumeaux (grow.js): what is moved here as his left arm is the other man, his head where the hand is. He faces where the elbow does not.
//   idle_j   one stands, the other looks for you    walk_j   one goes, the other hangs back
//   abat     the fist, from above: the other one turns away from it, and is thrown forward with it. Then he pulls    fauche   the same fist, across
const PALE = [0, 0.1, 1], BACK = [0.25, 0.1, -1];
export function twins(set, asset) {
  const { d, arm, other, head, body, walks } = carrier(set, asset), man = (p, v = PALE, pole = BACK) => other(p, v, pole), low = (p = [-0.36, 0.72, 0.16]) => arm(p, [-0.1, -0.8, 0.6], [-0.8, -0.2, -0.6]);
  const a = (body(0.06, 0, 16, 8, 12, 6), low(), man([0.42, 1.72, 0.26]), d.key()), b = (body(0.08, 0, 19, 11, 14, 10), low([-0.37, 0.7, 0.18]), man([0.38, 1.76, 0.38], [0, 0.3, 1]), d.key()), c = (body(0.07, 0, 17, 4, 9, 4), low(), man([0.52, 1.6, 0.2], [0.3, 0.1, 1]), d.key());
  set.add('idle_j', { ...film([[0, a], [0.9, b], [1.7, b], [2.6, c], [3.6, a]], 3.6), loop: true }, FPS);
  walks('walk_j', (pull, k) => d.hips(-0.02, -0.07 - 0.02 * k, 0).back(20 + 5 * k, 6 - 10 * pull, 13 + 5 * pull), (pull, k) => { head(-6 - 4 * k, 0, -8); low([-0.38, 0.74, 0.12 + 0.1 * pull]); man([0.5 + 0.03 * pull, 1.6 + 0.05 * k, 0.1 - 0.12 * pull], [0.2, 0.1 + 0.2 * k, 1]); });
  const feet = [0.2, -0.24, 0.19];
  {
    const back = (body(0.12, -0.05, 10, -24, 14, 0, ...feet), arm([-0.62, 1.1, -0.3], [-0.2, 0.5, -0.8], [-0.8, 0.3, -0.5]), man([0.6, 1.44, 0.24], [0.5, 0, 0.9]), d.key()), up = (body(0.03, -0.08, -14, -22, -4, 8, ...feet), arm([-0.34, 2.06, -0.14], [0, 0.5, -0.8], [-1, 0.1, 0.4]), man([0.66, 1.26, 0.02], [0.8, 0.1, 0.5]), d.key());
    const hangs = (body(0.05, -0.1, -18, -26, -8, 12, ...feet), arm([-0.4, 2.02, -0.24], [0, 0.4, -0.9], [-1, 0.1, 0.4]), man([0.64, 1.16, -0.04], [0.9, 0.1, 0.3]), d.key()), down = (body(0.24, 0.14, 48, 20, 10, -30, 0.3, -0.34, 0.19), arm([-0.08, 0.42, 0.82], [0.1, -0.3, 1], [-1, 0.4, 0.1]), man([0.46, 1.02, 0.78], [0, 0.6, 0.8]), d.key());
    const stays = (body(0.27, 0.14, 52, 18, 14, -24, 0.3, -0.34, 0.19), arm([-0.1, 0.36, 0.8], [0.1, -0.3, 1], [-1, 0.4, 0.1]), man([0.42, 0.9, 0.74], [0, 0.8, 0.5]), d.key()), pulled = (body(0.14, -0.06, 12, 34, -20, 10, 0.24, -0.28, 0.19, 0.05), arm([-0.3, 0.8, 0.42], [0, -0.6, 0.8], [-0.8, -0.2, -0.5]), man([0.78, 1.3, -0.16], [0.6, 0.2, 0.7]), d.key()), again = (body(0.16, -0.08, 14, 40, -25, 14, 0.24, -0.28, 0.19, 0.06), arm([-0.26, 0.84, 0.44], [0, -0.6, 0.8], [-0.8, -0.2, -0.5]), man([0.84, 1.18, -0.2], [0.7, 0.3, 0.6]), d.key());
    set.add('abat', { ...film([[0, a], [0.4, back], [0.85, up], [1.16, hangs], [1.34, down, 'hit'], [1.65, stays], [2.1, pulled], [2.5, again], [2.85, pulled], [3.3, a]], 3.3), marks: { wind: 1.16, hit0: 1.2, hit1: 1.35, end: 2.95 }, deep: true }, FPS);
  }
  {
    const back = (body(0.12, -0.03, 20, -46, 12, -6, ...feet), arm([-0.72, 1.06, -0.36], [-0.4, 0.3, -0.9], [-0.6, 0.5, -0.5]), man([0.34, 1.4, 0.5], [-0.3, 0.1, 1]), d.key()), mid = (body(0.14, 0.05, 26, 4, 8, -14, 0.26, -0.28, 0.19), arm([-0.36, 1.06, 0.86], [0.5, 0, 1], [-1, 0.4, 0]), man([0.6, 1.4, 0.14], [0.4, 0, 1]), d.key());
    const past = (body(0.15, 0.06, 26, 46, 0, -10, 0.26, -0.28, 0.19), arm([0.36, 0.98, 0.7], [1, 0, 0.4], [-0.5, 0.7, 0.5]), man([0.56, 1.26, -0.42], [0.8, 0, 0.5]), d.key()), stuck = (body(0.17, 0.04, 30, 42, 6, 8, 0.26, -0.28, 0.19), arm([0.34, 0.92, 0.62], [1, 0, 0.4], [-0.5, 0.7, 0.5]), man([0.62, 1.16, -0.34], [0.8, 0.2, 0.5]), d.key());
    set.add('fauche', { ...film([[0, a], [0.5, back], [0.9, back], [1.04, mid, 'hit'], [1.2, past], [1.6, stuck], [2.15, stuck], [2.7, a]], 2.7), marks: { wind: 0.88, hit0: 0.94, hit1: 1.18, end: 2.4 }, deep: true }, FPS);
  }
}

// All those arms (SHAPES.multiple). He goes on three: his two short legs, and the long right arm, which is planted in front of him and which he pulls himself over. The others go where his left one goes.
//   idle_x  walk_x    elan     he stands up on his legs, all of them in the air, and throws himself forward    pleut_d  pleut_g  rafle   the long one, the left ones, the left ones across: each leaves from where the last has ended, and none of them stops him
//   croule   the last one, and him with it    vide_x   he lies over his arm, and breathes
//   renverse   the last one, for whoever is behind him: he lets himself fall on his back, the long arm stretched out over his head    vide_r   he lies there    mal_r   he is struck there    leve_r   he turns over his arm, and is on three again
export function arms(set, asset) {
  const { d, s, arm, other, head, body, walks } = carrier(set, asset), walk = set.get('walk');
  const plant = (x, z, y = 0.05) => d.push('R', [-x, y, z], [0, -1, y > 0.1 ? -0.5 : 0], [-0.15, y > 0.1 ? -0.6 : 0, 1], [-1, 0.35, -0.35]), left = (p, v = [0.1, -0.5, 0.9], pole = [0.9, 0.3, -0.5]) => other(p, v, pole);
  const a = (body(0.06, -0.18, 80, 8, 6, -52, -0.1, -0.24), plant(0.3, 0.62), left([0.42, 0.5, 0.5]), d.key()), b = (body(0.09, -0.17, 85, 4, 8, -58, -0.1, -0.24), plant(0.3, 0.62), left([0.45, 0.44, 0.54]), d.key()), c = (body(0.05, -0.19, 77, 12, 4, -42, -0.1, -0.24), plant(0.3, 0.62), left([0.4, 0.55, 0.46]), d.key());
  set.add('idle_x', { ...film([[0, a], [1.0, b], [2.1, c], [3.1, a]], 3.1), loop: true }, FPS);
  // ---- three paws. The hand stays where it is on the ground for STAY of the time, and the body goes over it
  const STAY = 0.62, T = (walk.loop ? walk.span : walk.n) / walk.fps, goes = (walk.speed * T * STAY) / s, FRONT = 0.55 + goes / 2;
  let f = 0; const n = walk.loop ? walk.span : walk.n, at = () => (f / n) % 1;
  walks('walk_x', () => { const w = at() * Math.PI * 2; d.hips(-0.03 * Math.cos(w), -0.05 - 0.03 * Math.cos(w * 2), -0.16).turn('Hips', 26, 0, 0).back(54 + 7 * Math.sin(w), 12 * Math.cos(w), 7 * Math.cos(w)); }, () => {
    const t = at(), w = t * Math.PI * 2, k = (t - STAY) / (1 - STAY), e = k > 0 ? k * k * (3 - 2 * k) : 0; head(-50 - 8 * Math.sin(w), 0, 6 * Math.cos(w));
    plant(0.3 + (k > 0 ? 0.1 * Math.sin(Math.PI * k) : 0), k > 0 ? FRONT - goes + goes * e : FRONT - goes * (t / STAY), 0.05 + (k > 0 ? 0.26 * Math.sin(Math.PI * k) : 0)); left([0.44 + 0.03 * Math.cos(w), 0.52 + 0.06 * Math.sin(w), 0.44 + 0.12 * Math.cos(w)]); f++;
  });
  // ---- he throws himself. foot: which one is in front
  const feet = (q) => (q > 0 ? [0.14, -0.3] : [-0.3, 0.14]), back = (q) => [0.42 + 0.06 * q, 1.02, -0.1];
  const ends = {
    pleut_d: () => (body(0.08, 0.02, 82, 20, 4, -58, ...feet(1)), plant(0.16, 0.95), left([0.55, 1.2, -0.02], [0.2, 0.5, -0.8]), d.key()),
    pleut_g: () => (body(0.09, 0.02, 78, -26, -6, -54, ...feet(-1)), plant(0.42, 0.3), left([0.06, 0.3, 0.98], [-0.2, -0.4, 0.9]), d.key()),
    rafle: () => (body(0.07, 0, 70, -38, -10, -46, ...feet(1)), plant(0.44, 0.34), left([-0.3, 0.62, 0.78], [-0.9, 0, 0.3], [0.5, 0.7, 0.3]), d.key()),
  };
  const blow = (name, wind, from, tops, hits, hit = 0.14) => set.add(name, { ...film([[0, from], ...tops, [wind + hit * 0.85, hits, 'hit'], [wind + hit + 0.14, ends[name]()], [wind + hit + 0.34, ends[name]()], [wind + hit + 0.9, a]], wind + hit + 0.9), marks: { wind: wind - 0.02, hit0: wind + 0.02, hit1: wind + hit, end: wind + hit + 0.3 }, deep: true }, FPS);
  {
    const low = (body(0.14, -0.2, 84, 0, 0, -60, -0.1, -0.24), plant(0.28, 0.5), left([0.36, 0.36, 0.5]), d.key()), up = (body(0.0, -0.12, 4, 8, 4, -12, 0.06, -0.16), arm([-0.55, 2.5, 0.3], [0, 0.6, -0.7], [-1, 0.2, 0]), left([0.46, 1.72, 0.05], [0, 0.6, -0.7]), d.key()), sways = (body(0.01, -0.16, -8, -8, -4, 4, 0.06, -0.2), arm([-0.62, 2.55, -0.1], [0, 0.5, -0.8], [-1, 0.2, 0]), left([0.52, 1.78, -0.1], [0, 0.5, -0.8]), d.key());
    const down = (body(0.08, 0.06, 74, 12, 4, -52, ...feet(1)), plant(0.2, 1.05), left([0.5, 1.3, 0.06], [0.2, 0.5, -0.8]), d.key()); ends.elan = ends.pleut_d; blow('elan', 1.0, a, [[0.34, low], [0.68, up], [0.97, sways]], down, 0.16);
  }
  {
    const top = (body(0.02, -0.04, 34, 26, 8, -30, 0.0, -0.1), arm([-0.5, 2.15, 0.5], [0, 0.5, -0.8], [-1, 0.2, 0.2]), left([0.3, 0.5, 0.72], [-0.2, -0.5, 0.8]), d.key()), down = (body(0.08, 0.05, 76, 8, 2, -54, ...feet(1)), plant(0.12, 1.1), left([0.5, 1.0, 0.1], [0.2, 0.3, -0.8]), d.key());
    blow('pleut_d', 0.44, ends.pleut_g(), [[0.4, top]], down);
  }
  {
    const top = (body(0.03, -0.03, 36, 32, 10, -32, -0.1, 0.0), plant(0.34, 0.85), left([0.48, 1.66, -0.06], [0.1, 0.5, -0.8]), d.key()), down = (body(0.09, 0.06, 72, -16, -4, -50, ...feet(-1)), plant(0.4, 0.5), left([0.06, 0.56, 1.02], [-0.2, -0.2, 1]), d.key());
    blow('pleut_g', 0.38, ends.pleut_d(), [[0.34, top]], down);
  }
  {
    const far = (body(0.05, -0.04, 52, 46, 12, -40, -0.1, 0.0), plant(0.34, 0.85), left([0.82, 1.14, -0.08], [0.6, 0.2, -0.7], [0.5, 0.8, -0.3]), d.key()), mid = (body(0.08, 0.04, 62, -10, 0, -46, ...feet(1)), plant(0.4, 0.5), left([0.3, 0.74, 1.0], [-0.6, 0, 0.8], [0.8, 0.6, 0]), d.key());
    blow('rafle', 0.46, ends.pleut_d(), [[0.42, far]], mid, 0.2);
  }
  {
    // on his back: z, where his hips are; up, how high; arch, his chest above the ground; roll, to his right
    const high = (d.like(a), d.pos[J.Hips * 3 + 1] / s), stood = (body(0, 0, 0, 0, 0, 0, 0.06, -0.06), d.key()), lain = (up, z, lies, arch, roll, knees) => {
      const h = (d.like(stood), d.pos[J.Hips * 3 + 1] / s); d.hips(0, up - h, z).turn('Hips', -lies, 0, 0).turn('Hips', 0, 0, roll).back(arch, 0, roll * 0.4); for (const k of ['L', 'R']) { const m = k === 'L' ? 1 : -1; d.foot(k, [m * 0.24, 0.05, z + knees + m * 0.05], -12, m * 24, 0, [m * 0.5, 1, 0.3]); } head(14 - arch, 0, 0);
    };
    const over = (x, y, z) => arm([-x, y, z], [0, 0.35, -1], [-1, 0.3, 0.2]), wide = (x, y, z) => left([x, y, z], [0.5, 0.2, -0.8], [0.7, 0.6, 0.2]);
    const up = (body(0.02, -0.06, -4, 4, 0, -4, 0.06, -0.16), arm([-0.5, 2.5, 0.35], [0, 0.6, -0.7], [-1, 0.2, 0]), left([0.46, 1.7, 0.1], [0, 0.6, -0.7]), d.key()), arched = (body(0.05, -0.16, -26, 0, 0, 10, 0.1, -0.08), arm([-0.4, 2.5, -0.35], [0, 0.4, -0.9], [-1, 0.2, 0]), left([0.6, 1.5, -0.1], [0.3, 0.5, -0.8]), d.key());
    const goes = (lain(high * 0.62, -0.42, 50, -14, 0, 0.5), over(0.3, 1.5, -1.5), wide(0.7, 1.0, -0.5), d.key()), lands = (lain(0.16, -0.62, 84, -4, 0, 0.5), over(0.2, 0.1, -2.5), wide(0.8, 0.3, -0.9), d.key());
    const thrown = (lain(0.2, -0.64, 80, 8, 0, 0.52), over(0.22, 0.16, -2.5), wide(0.84, 0.36, -0.86), d.key()), flat = (lain(0.15, -0.64, 86, -2, 0, 0.5), over(0.26, 0.07, -2.45), wide(0.84, 0.12, -0.9), d.key()), chest = (lain(0.17, -0.64, 82, -14, 2, 0.5), over(0.28, 0.07, -2.43), wide(0.8, 0.14, -0.86), d.key()), flat2 = (lain(0.15, -0.64, 86, 0, -3, 0.48), over(0.26, 0.07, -2.45), wide(0.86, 0.12, -0.92), d.key());
    set.add('renverse', { ...film([[0, ends.pleut_d()], [0.45, up], [0.9, arched], [1.12, goes], [1.27, lands, 'hit'], [1.42, thrown], [1.62, flat], [2.1, flat]], 2.1), marks: { wind: 0.94, hit0: 0.98, hit1: 1.27, end: 1.75 }, deep: true }, FPS);
    set.add('vide_r', { ...film([[0, flat], [0.5, chest], [1.0, flat2], [1.5, chest], [2.0, flat]], 2), loop: true, keeps: true }, FPS);
    const jerks = (lain(0.24, -0.62, 74, 24, -4, 0.44), over(0.4, 0.5, -2.2), wide(0.7, 0.7, -0.5), d.key());
    set.add('mal_r', { ...film([[0, flat], [0.1, jerks, 'hit'], [0.32, flat2], [0.5, flat]], 0.5), deep: true }, FPS);
    const sits = (lain(0.24, -0.6, 30, 26, 10, 0.5), arm([-0.75, 0.3, -0.7], [-0.2, 0.2, -1], [-0.8, 0.6, 0]), left([0.5, 0.4, 0.3]), d.key()), squats = (body(0.2, -0.34, 50, 20, 14, -30, -0.1, -0.24), plant(0.6, 0.3), left([0.4, 0.3, 0.42]), d.key());
    set.add('leve_r', { ...film([[0, flat], [0.5, sits], [0.95, squats], [1.35, a]], 1.35), deep: true, keeps: true }, FPS);
  }
  {
    const up = (body(0.0, -0.1, 0, 4, 0, -6, 0.06, -0.16), arm([-0.5, 2.5, 0.25], [0, 0.5, -0.8], [-1, 0.2, 0]), left([0.42, 1.8, 0], [0, 0.5, -0.8]), d.key()), sways = (body(0.02, -0.16, -12, 10, 8, 8, 0.06, -0.2), arm([-0.62, 2.5, -0.15], [0, 0.4, -0.9], [-1, 0.2, 0]), left([0.44, 1.82, -0.12], [0, 0.4, -0.9]), d.key());
    const down = (body(0.2, 0.06, 92, 0, 0, -56, 0.1, -0.3), plant(0.2, 1.1), left([0.24, 0.17, 0.95], [0, -0.1, 1]), d.key());
    const lies = (k, q) => (body(0.3 - 0.07 * k, -0.02, 100 - 12 * k, 5 * q, 7 * q, -10 - 22 * k, 0.02, -0.28, 0.2), plant(0.34, 0.86), left([0.4 + 0.02 * q, 0.19, 0.66], [0.1, -0.3, 0.9]), d.key()), low = lies(0, 1), breath = lies(1, 0.3), low2 = lies(0, -1), breath2 = lies(1, -0.3);
    set.add('croule', { ...film([[0, ends.pleut_d()], [0.42, up], [0.78, sways], [0.96, down, 'hit'], [1.3, low], [1.9, low]], 1.9), marks: { wind: 0.78, hit0: 0.82, hit1: 0.97, end: 1.6 }, deep: true }, FPS);
    set.add('vide_x', { ...film([[0, low], [0.45, breath], [0.9, low2], [1.35, breath2], [1.8, low]], 1.8), loop: true, keeps: true }, FPS);
  }
}
