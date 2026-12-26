import { J, POSE } from './skeleton.js';
import { qnlerp } from './flat.js';
import { Dummy, FPS, hermite, pack, through } from './dummy.js';
import { clamp, smooth } from '../core/mathx.js';

// With a dagger, he goes behind them (src/actors/slip.js): he throws himself straight ahead, ducks past their side with one shoulder against them, plants the foot that is further from them, and gets up in their back while he turns round.
// Everything is counted in parts of the time it takes, 0..1.
//   sped    how far he is on his way: he is at full speed after RUSH, brakes from BRAKE on, and stands at STOP
//   turned  how much of the turn is done
export const lasting = (long) => clamp(0.3 + 0.09 * long, 0.46, 0.64);                          // seconds, for so many metres
const RUSH = 0.1, BRAKE = 0.42, STOP = 0.82, FROM = 0.5, TO = 0.93, AREA = RUSH / 2 + (BRAKE - RUSH) + (STOP - BRAKE) / 2;
export const sped = (u) => { const x = clamp(u); return (x < RUSH ? (x * x) / RUSH / 2 : x < BRAKE ? x - RUSH / 2 : x < STOP ? AREA - (STOP - x) ** 2 / (STOP - BRAKE) / 2 : AREA) / AREA; };
export const turned = (u) => smooth((u - FROM) / (TO - FROM));

const LONGS = [1.8, 2.7, 3.6], ROUND = 2.62, TAIL = 1.22;                                       // metres: one clip for each. rad: how far he turns. How much longer than the way the clip is
// metres and degrees
const SINK = [[0, 0], [0.09, -0.12], [0.24, -0.3], [0.38, -0.47], [0.56, -0.5], [0.72, -0.33], [0.9, -0.13], [1.08, -0.04], [TAIL, 0]];
const BOW = [[0, 0], [0.1, 26], [0.26, 44], [0.42, 52], [0.58, 46], [0.76, 24], [0.95, 7], [TAIL, 0]];
const TILT = [[0, 0], [0.1, 9], [0.4, 14], [0.6, 12], [0.8, 5], [TAIL, 0]];
const AWAY = [[0, 0], [0.2, 4], [0.42, 13], [0.6, 8], [0.8, 0], [TAIL, 0]];                      // off them, while he passes
const LEADS = [[0, 0], [0.3, -10], [0.45, 6], [0.62, 24], [0.8, 12], [1, 0], [TAIL, 0]];         // his chest turns before his hips do
const LOOKS = [[0, 0], [0.35, 0], [0.52, 34], [0.7, 26], [0.95, 0], [TAIL, 0]];                  // and his eyes before his chest
const ARMS = [[0, 0], [0.12, 0.7], [0.3, 1], [0.6, 1], [0.95, 0], [TAIL, 0]];
const OFF = 0.09, LANDS = 0.2, LEAVES = 0.35, PLANTS = 0.54, LAST = 0.76;                        // the first foot has pushed; the other one is down, and leaves; the first one is planted for the turn; the other one is where it stays

// side: 1 they are on his left, -1 on his right
function pass(d, guard, side, long) {
  const dur = lasting(long), n = Math.round(dur * TAIL * FPS) + 1, out = new Int16Array(n * POSE), P = new Float32Array(POSE); d.like(guard).stand();
  const outer = side > 0 ? 'R' : 'L', inner = side > 0 ? 'L' : 'R', ball = (k) => d.sole[k].ball.map((v) => v / d.s), B = { R: ball('R'), L: ball('L') }, gone = (u) => long * sped(u), left = (u) => long - gone(u);
  // where he will stand, seen from where he stops, along the way he came
  const spin = (x, z, a) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)], end = (k) => spin(B[k][0], B[k][2], side * ROUND), E = { R: end('R'), L: end('L') };
  const body = (u) => {
    const bow = through(BOW, u), tilt = through(TILT, u), away = through(AWAY, u) * side, leads = through(LEADS, u) * side, looks = through(LOOKS, u) * side;
    d.like(guard).hips(0, through(SINK, u), -0.05 * Math.sin(Math.PI * clamp(u))).turn('Hips', tilt, 0, away * 0.4).back(bow, leads, away * 0.6).turn('neck', -(bow + tilt) * 0.42, looks * 0.5, 0).turn('Head', -(bow + tilt) * 0.36, looks * 0.5, 0);
  };
  // The dagger low and back beside his hip, ready; the other hand ahead of him and near the ground.
  const arms = (u) => {
    const w = through(ARMS, u); if (w < 1e-3) return; P.set(d.p); const { pos, s } = d, r = J.RightArm * 3, l = J.LeftArm * 3, low = smooth((u - 0.15) / 0.25);
    d.hold('R', [pos[r] / s - 0.05, pos[r + 1] / s - 0.40, pos[r + 2] / s - 0.02 + 0.12 * low], [-0.12, -0.32, 0.94], [-0.4, 0.2, -0.9]);
    d.push('L', [pos[l] / s + 0.02, pos[l + 1] / s - 0.38 - 0.06 * low, pos[l + 2] / s + 0.26], [-0.15, -0.95, 0.25], [-0.25, -0.35, 0.9], [0.45, 0.1, -0.85]);
    for (const i of [J.RightArm, J.RightForeArm, J.RightHand, J.LeftArm, J.LeftForeArm, J.LeftHand]) qnlerp(P, 3 + i * 4, P, 3 + i * 4, d.p, 3 + i * 4, w); d.like(P);
  };
  // A foot at (x, z) from his hips along the way he came, h above the ground, turned by a rad from that way, its heel up by x degrees.
  const put = (k, x, z, h, a, heel, toes = 0.2) => { const t = side * ROUND * turned(u), [px, pz] = spin(x, z, -t), y = a - t, sg = k === 'L' ? 1 : -1, c = Math.sin(y), e = Math.cos(y); d.foot(k, [px, B[k][1] + h, pz], heel, (y * 180) / Math.PI, 0, [c * 0.9 + sg * 0.35 * e, 0.12, Math.max(0.35, e)], toes); };
  const step = (x, a, b) => a + (b - a) * smooth(x), z1 = 0.38, feet = { L: new Uint8Array(n), R: new Uint8Array(n) }, half = 0.055; let u = 0;
  for (let f = 0; f < n; f++) {
    u = f / FPS / dur; body(u); arms(u); const o = outer, i = inner, turn = side * ROUND;
    // the outer one pushes, comes through, and is planted across the way
    if (u <= OFF) put(o, B[o][0], B[o][2] - gone(u), 0, 0, 38 * (u / OFF), 0);
    else if (u < PLANTS) { const x = (u - OFF) / (PLANTS - OFF); put(o, step(x, B[o][0], E[o][0] - side * 0.12), hermite(x, 1, B[o][2] - gone(OFF), E[o][1] + left(PLANTS), -0.9, 0), 0.13 * Math.sin(Math.PI * x), turn * 0.4 * smooth((x - 0.5) * 2), 52 * (1 - x) ** 1.2 * (1 - smooth(x * 1.2) * 0.4), 0.4); }
    else { const x = smooth((u - PLANTS) / (0.94 - PLANTS)); put(o, E[o][0] - side * 0.12 * (1 - x), E[o][1] + left(u), 0, turn * (0.4 + 0.6 * x), 16 * Math.sin(Math.PI * x), 0); }
    // the inner one is thrown ahead, carries him past them, and comes round behind
    if (u < LANDS) { const x = u / LANDS; put(i, step(x, B[i][0], side * half), hermite(x, 1, B[i][2], z1, 0.6, -0.3), 0.14 * Math.sin(Math.PI * x ** 0.8), 0, -10 * smooth(x * 1.5) + 18 * Math.sin(Math.PI * x), 0.1); }
    else if (u <= LEAVES) { const x = (u - LANDS) / (LEAVES - LANDS); put(i, side * half, z1 - (gone(u) - gone(LANDS)), 0, 0, 44 * x * x, 0); }
    else if (u < LAST) { const x = (u - LEAVES) / (LAST - LEAVES), z0 = z1 - (gone(LEAVES) - gone(LANDS)); put(i, step(x, side * half, E[i][0]), hermite(x, 1, z0, E[i][1] + left(LAST), -0.4, 0), 0.09 * Math.sin(Math.PI * x), turn * smooth(x), 44 * (1 - x) ** 1.4, 0.3); }
    else put(i, E[i][0], E[i][1] + left(u), 0, turn, 0, 0);
    feet[o][f] = u <= OFF || (u >= PLANTS && u < 0.6) || u > 0.94 ? 1 : 0; feet[i][f] = (u >= LANDS && u <= LEAVES) || u >= LAST + 0.1 ? 1 : 0; pack(out, f, d.p);
  }
  return { data: out, frames: n, marks: { end: dur * TAIL }, leap: true, feet };
}

export function passes(set, asset) {
  if (!set.has('idle_dagger')) return; const d = new Dummy(asset), guard = d.from(set.get('idle_dagger'), 0).key();
  LONGS.forEach((l, i) => { for (const side of [1, -1]) { const { feet, ...def } = pass(d, guard, side, l), c = set.add(`pass_${side > 0 ? 'l' : 'r'}${i}`, def, FPS); c.feet[0].set(feet.L); c.feet[1].set(feet.R); } });
}
// side: where they are when he passes, long: metres, dur: seconds
export function takePass(anim, side, long, dur) {
  let i = 0; for (let k = 1; k < LONGS.length; k++) if (Math.abs(LONGS[k] - long) < Math.abs(LONGS[i] - long)) i = k; const name = `pass_${side > 0 ? 'l' : 'r'}${i}`; if (!anim.clips?.has?.(name)) return false; anim.play(name, { dur: dur * TAIL, blend: 0.05 }); return true;
}
