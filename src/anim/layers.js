import { J, NJ } from './skeleton.js';
import { glide, qlog, qmul, qmuli, qrot } from './flat.js';
import { clamp, damp, wrapPi } from '../core/mathx.js';

// Everything that is not in the clip: lean, breath, effort, the drag of the steel, the look.
// Each layer adds world-space rotation vectors to `body.lay`; joints pass them on to what hangs from them.
const Q = new Float32Array(12), V = new Float32Array(12);
const STAND = { hero: 0.24 };
let l = null, cy = 1, sy = 0;
const pitch = (j, v) => { l[j * 3] += cy * v; l[j * 3 + 2] -= sy * v; }, roll = (j, v) => { l[j * 3] += sy * v; l[j * 3 + 2] += cy * v; }, yaw = (j, v) => { l[j * 3 + 1] += v; };

export function layers(b, dt) {
  const a = b.anim, low = !!a.low, speed = Math.hypot(b.vx, b.vz); l = b.lay; cy = Math.cos(b.yaw); sy = Math.sin(b.yaw); l.fill(0);
  // lean into acceleration and turns, from the ground up
  const k = low ? 0 : 0.011 * (a.act?.blow ? a.legs : b.feet.leap ? 0.4 : 1); // a blow carries its own lean: a second one would throw the point up and down. A quick step has most of it too
  const lx = clamp(b.ax * k, -0.15, 0.15), lz = clamp(b.az * k, -0.15, 0.15), bank = clamp(b.spin * speed * k, -0.2, 0.2);
  b.leanX = damp(b.leanX, lz + bank * -sy, 11, dt); b.leanZ = damp(b.leanZ, -lx - bank * cy, 11, dt);
  // what is left of the walk in this body: a blow or a dodge takes it over within a tenth of a second, never in one picture
  b.walk = glide(b.stroll, a.act ? a.legs : 1, 28, dt);
  // hips towards the walk, chest towards the target
  if (!low && Math.abs(a.turn * b.walk) > 0.002) { const t = a.turn * b.walk; yaw(J.Hips, t); yaw(J.Spine02, -t * 0.35); yaw(J.Spine01, -t * 0.35); yaw(J.Spine, -t * 0.3); }
  // he runs in armour: the back of the clip is too low, it straightens with speed and the neck pays for it
  const up = low ? 0 : (a.use.run === 'run' ? STAND[b.asset.id] || 0 : 0) * a.wRun * b.walk; if (up > 1e-3) { pitch(J.Spine02, -up * 0.4); pitch(J.Spine01, -up * 0.35); pitch(J.Spine, -up * 0.25); pitch(J.neck, up * 0.3); pitch(J.Head, up * 0.25); }
  if (b.heel) { roll(J.Spine01, -b.heel); roll(J.Spine, -b.heel * 0.7); roll(J.neck, b.heel); }
  if (!low) { b.aim.step(b, dt); b.aim.bend(pitch, yaw, roll); }
  // breath: slow at rest, short after an effort
  // whoever counts his breath (the hero) shows what is left of it, and folds over his knees when there is none
  const own = b.owner, left = own?.breath, effort = clamp(speed / 4 + (a.act?.blow ? 0.7 : 0));
  if (left === undefined) b.tired = damp(b.tired, effort, speed > 1 ? 0.35 : 0.22, dt); else { const g = Math.max(1 - left, effort * 0.5) + (own.winded ? 0.5 : 0); b.tired = damp(b.tired, g, g > b.tired ? 5 : 1.6, dt); }
  b.breath += dt * (1.5 + b.tired * 3.2); const br = Math.sin(b.breath) * (0.016 + 0.024 * b.tired);
  const bent = own?.winded && !a.act ? 1 : 0; if (bent || b.spent > 1e-3) { b.spent = damp(b.spent, bent, bent ? 7 : 4, dt); const w = b.spent * (1 + br * 5); pitch(J.Spine02, 0.07 * w); pitch(J.Spine01, 0.09 * w); pitch(J.Spine, 0.08 * w); pitch(J.neck, 0.1 * w); pitch(J.LeftArm, -0.12 * w); pitch(J.RightArm, -0.14 * w); }
  pitch(J.Spine01, br); pitch(J.Spine, br * 0.8); pitch(J.neck, -br * 1.4); if (!low) { roll(J.LeftArm, -br * 0.9); roll(J.RightArm, br * 0.9); }
  // a loaded blow trembles
  if (a.held) { a.shake = Math.min(1, a.shake + dt * 0.8); const t = a.time, k = a.shake; pitch(J.Spine, Math.sin(t * 47) * 0.006 * k); roll(J.RightArm, Math.sin(t * 53 + 1) * 0.02 * k); pitch(J.RightForeArm, Math.sin(t * 61) * 0.022 * k); pitch(J.LeftForeArm, Math.sin(t * 57 + 2) * 0.02 * k); } else a.shake = damp(a.shake, 0, 8, dt);
  // the steel stays behind the wrist, then passes it
  const r = b.react;
  if (b.weapon && b.ready && !low && !b.sheath?.away) {
    const h = J.RightHand, t = r.tgt; qmuli(Q, 0, b.quat, h * 4, b.prevQuat, h * 4); qlog(V, 0, Q, 0);
    const k = (-0.0085 * b.heft) / dt; let x = V[0] * k, y = V[1] * k, z = V[2] * k; const n = Math.hypot(x, y, z), m = 0.32; if (n > m) { const s = m / n; x *= s; y *= s; z *= s; }
    t[h * 3] = damp(t[h * 3], x, 60, dt); t[h * 3 + 1] = damp(t[h * 3 + 1], y, 60, dt); t[h * 3 + 2] = damp(t[h * 3 + 2], z, 60, dt); r.live = true;
  } else if (r.tgt[J.RightHand * 3] || r.tgt[J.RightHand * 3 + 1]) r.tgt.fill(0);
  r.step(dt); if (r.live) for (let i = 0; i < NJ * 3; i++) l[i] += r.x[i];
}

// The head follows what it looks at, late, and only as far as a neck goes. Called when the chest is final.
export function gaze(b) {
  const { pos, quat, lay } = b, n = J.neck, h = J.Head, dt = b.dt; let ty = 0, tp = 0;
  b.lookW = damp(b.lookW, b.looking ? 1 : 0, 6, dt);
  if (b.looking) {
    qmul(Q, 0, quat, n * 4, b.anim.out, 3 + h * 4); qrot(V, 6, Q, 0, b.headFwd[0], b.headFwd[1], b.headFwd[2]);
    const dx = b.target[0] - pos[n * 3], dy = b.target[1] - (pos[n * 3 + 1] + 0.15 * b.scale), dz = b.target[2] - pos[n * 3 + 2], d = Math.hypot(dx, dz) || 1e-3;
    ty = wrapPi(Math.atan2(dx, dz) - Math.atan2(V[6], V[8])); if (Math.abs(ty) > 2.4) ty = 0; ty = clamp(ty, -1.2, 1.2);
    tp = clamp(-Math.atan2(dy, d) + Math.asin(clamp(V[7], -1, 1)), -0.6, 0.6);
  }
  b.lookYaw = damp(b.lookYaw, ty * b.lookW, 9, dt); b.lookPitch = damp(b.lookPitch, tp * b.lookW, 8, dt);
  if (Math.abs(b.lookYaw) + Math.abs(b.lookPitch) < 1e-4) return;
  const a = Math.atan2(V[6], V[8]) + b.lookYaw, c = Math.cos(a), s = Math.sin(a), py = b.lookPitch;
  lay[n * 3 + 1] += b.lookYaw * 0.45; lay[h * 3 + 1] += b.lookYaw * 0.55;
  lay[n * 3] += c * py * 0.4; lay[n * 3 + 2] -= s * py * 0.4; lay[h * 3] += c * py * 0.6; lay[h * 3 + 2] -= s * py * 0.6;
}
