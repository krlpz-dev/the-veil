import { clamp, lerp } from '../core/mathx.js';

// Time as the player feels it. One hit-stop and one slow motion at most: the strongest wins, nothing adds up into mush.
export function makeFeel() {
  const f = {
    left: 0, spent: 0, slowTo: 1, slowLeft: 0, slowOut: 0.18, k: 1, now: 0,
    // Freeze for s seconds (real time). Blows that land in a row freeze less and less.
    stop(s) {
      const room = clamp(1 - f.spent / 0.2, 0.15, 1), v = Math.min(s, 0.16) * room;
      if (v > f.left) { f.spent += v - f.left; f.left = v; }
    },
    // Time runs at `scale` for s seconds of real time, then comes back.
    slow(scale, s) { if (f.slowLeft > 0 && scale > f.slowTo && s < f.slowLeft) return; f.slowTo = Math.min(scale, f.slowLeft > 0 ? f.slowTo : 1); f.slowLeft = Math.max(s, f.slowLeft); },
    // Called once per picture with the real elapsed time: returns the time scale of this picture.
    scale(real) {
      f.now += real; f.spent = Math.max(0, f.spent - real * 0.45);
      const goal = f.slowLeft > 0 ? f.slowTo : 1; f.slowLeft = Math.max(0, f.slowLeft - real);
      f.k = goal < f.k ? lerp(f.k, goal, 1 - Math.exp(-40 * real)) : Math.min(goal, f.k + (real / f.slowOut) * Math.max(0.25, 1 - f.slowTo));
      if (f.k > 0.995) f.k = 1;
      if (f.left <= 0) return f.k;
      const froze = Math.min(f.left, real); f.left -= froze;
      return (f.k * (real - froze) + 0.02 * froze) / Math.max(real, 1e-6);
    },
    reset() { f.left = f.spent = f.slowLeft = 0; f.slowTo = f.k = 1; },
  };
  return f;
}
export const feel = makeFeel();
