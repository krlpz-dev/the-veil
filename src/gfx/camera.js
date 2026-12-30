import { PerspectiveCamera, Vector3 } from 'three';
import { damp, clamp } from '../core/mathx.js';

// The eye above the scene: very far, very long lens, never turns.
export const PITCH = 42 * Math.PI / 180, FOV = 16;
export const SIN = Math.sin(PITCH), COS = Math.cos(PITCH);
const CLOSE = 1.12;                              // how much nearer it comes at most, in a room that is smaller than the picture
const HIGH = 12, FLAT = 9.2;                     // that height on a large screen, and on a phone that lies on its side: everybody is as large there as when it stands
const LARGE = 500, STANDS = 14.5;                // css px: a screen whose short side has as much is not a phone; and that height when it stands: he sees less far than on a phone, which is narrower, and further to the sides
const PLAYS = { w: 0.965, up: 0.92, down: 0.81, keeps: 0.66 };  // of half the picture, on such a screen: where somebody is seen well enough to strike (director.js), and how much of the place is kept round him (game.js). As on a phone
const TAN = Math.tan((FOV * Math.PI) / 360);

export class Cam {
  constructor() {
    this.camera = new PerspectiveCamera(FOV, 0.5, 30, 160);
    this.camera.rotation.set(-PITCH, 0, 0);
    this.target = new Vector3();
    this.zoom = 1;
    this.offset = new Vector3(0, 0, -0.7);      // a little more road ahead than behind
    this.width = 8.4;                            // metres seen across, in portrait
    this.flat = false;                           // the phone lies on its side: one sees far to the left and the right, and little above and below
    this.large = null;                           // a tablet, an unfolded phone: metres of ground seen round the target, { w, up, down, keeps }
    this.height = HIGH;                          // metres seen in the height of the picture, at least
    this.ahead = 0.32;                           // seconds of anticipation
    this.at = new Vector3(); this.vel = new Vector3(); this.last = new Vector3(); this.look = new Vector3();
    this.push = { x: 0, z: 0, vx: 0, vz: 0 };
    this.trauma = 0; this.traumaFall = 1; this.amp = 0;
    this.z = 1; this.t = 0; this.fresh = true;
    this.shift = [0, 0];                         // what the snapped grid leaves over, in internal pixels
    this.span = 18.2;
    this.room = null;                            // inside: { x0, x1, v0, v1 }, metres, what there is to see; the picture stops there. v: along the vertical of the picture
  }
  // w, h: css px of the screen.
  screen(w, h) {
    this.flat = h < 560 && w > h; const large = !this.flat && Math.min(w, h) >= LARGE; this.height = this.flat ? FLAT : large && h > w ? STANDS : HIGH;
    const span = Math.max(this.height, (this.width * h) / w), half = span / 2 / SIN; this.large = large ? { w: ((span * w) / h / 2) * PLAYS.w, up: half * PLAYS.up, down: half * PLAYS.down, keeps: half * PLAYS.keeps } : null;
  }
  // The middle of the picture, as near to what it wants as the walls allow. A room smaller than the picture lies in its middle. Whoever it follows is always in it.
  within(x, v, w, h) {
    const r = this.room, t = this.target, fit = (p, a, b, s, me, air) => clamp(b - a <= s ? (a + b) / 2 : clamp(p, a + s / 2, b - s / 2), me - s / 2 + air, me + s / 2 - air);
    return [fit(x, r.x0, r.x1, w, t.x, 1), fit(v, r.v0, r.v1, h, t.z * SIN - t.y * COS, 2.4)];
  }
  // Jumps to the target at the next frame, without travelling.
  cut() { this.fresh = true; }
  // A blow pushes the picture in one direction; a spring brings it back.
  kick(dx, dz, amp = 0.12) { const l = Math.hypot(dx, dz) || 1; this.push.vx += (dx / l) * amp * 26; this.push.vz += (dz / l) * amp * 26; }
  shake(amp = 0.08, dur = 0.25) {
    if (amp >= this.amp * this.trauma * this.trauma) { this.amp = Math.min(amp, 0.35); this.trauma = 1; this.traumaFall = 1 / Math.max(dur, 0.05); }
  }
  // It comes nearer at once, k of the way, and goes back by itself.
  punch(k = 0.04) { this.z = Math.max(this.z, Math.min(this.z, this.zoom) * (1 + k)); }
  update(dt, w, h) {
    const t = this.target;
    if (this.fresh) { this.at.copy(t); this.last.copy(t); this.vel.set(0, 0, 0); this.look.set(0, 0, 0); this.z = this.zoom; this.fresh = false; }
    if (dt > 0) {
      const ix = clamp((t.x - this.last.x) / dt, -9, 9), iz = clamp((t.z - this.last.z) / dt, -9, 9);
      this.vel.x = damp(this.vel.x, ix, 5, dt); this.vel.z = damp(this.vel.z, iz, 5, dt);
      this.last.copy(t);
      this.look.x = damp(this.look.x, this.vel.x * this.ahead, 3.2, dt);
      this.look.z = damp(this.look.z, this.vel.z * this.ahead, 3.2, dt);
      this.at.x = damp(this.at.x, t.x, 9, dt); this.at.y = damp(this.at.y, t.y, 6, dt); this.at.z = damp(this.at.z, t.z, 9, dt);
      this.z = damp(this.z, this.zoom, 5, dt);
      const p = this.push;                      // stiff, almost critically damped
      p.vx += (-260 * p.x - 24 * p.vx) * dt; p.vz += (-260 * p.z - 24 * p.vz) * dt;
      p.x = clamp(p.x + p.vx * dt, -0.5, 0.5); p.z = clamp(p.z + p.vz * dt, -0.5, 0.5);
      this.trauma = Math.max(0, this.trauma - this.traumaFall * dt);
      this.t += dt;
    }
    const s = this.amp * this.trauma * this.trauma, k = this.t;
    const sx = s * (Math.sin(k * 61) * 0.6 + Math.sin(k * 97 + 1.3) * 0.4), sy = s * (Math.sin(k * 71 + 2.1) * 0.6 + Math.sin(k * 113 + 0.4) * 0.4);
    const aspect = w / h;
    const all = Math.max(this.height, this.width / aspect), q = this.room, near = q ? clamp(all / (q.v1 - q.v0), 1, CLOSE) : 1, span = this.span = all / (this.z * near);    // metres in the height of the picture plane
    const dist = span / (2 * TAN);
    let x = this.at.x + this.look.x + this.push.x + this.offset.x + sx;
    // position along the vertical of the picture: moving by dz on the ground moves the picture by dz * SIN
    let v = (this.at.z + this.look.z + this.push.z + this.offset.z) * SIN - this.at.y * COS + sy;
    if (q) [x, v] = this.within(x, v, span * aspect, span);
    const px = span / h;                                                              // metres per internal pixel
    const gx = Math.round(x / px) * px, gv = Math.round(v / px) * px;
    this.shift[0] = (x - gx) / px; this.shift[1] = -(v - gv) / px;
    x = gx; v = gv;
    const c = this.camera, z = v / SIN;
    c.position.set(x, dist * SIN, z + dist * COS);
    if (c.aspect !== aspect) { c.aspect = aspect; }
    c.near = Math.max(4, dist - 26); c.far = dist + 70;
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.px = px;
  }
}
