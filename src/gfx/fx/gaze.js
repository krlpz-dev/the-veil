import { Vector2, Vector3 } from 'three';
import { clamp, damp, lerp, smoothstep } from '../../core/mathx.js';

// The light that follows him. Nobody carries it and nothing is seen of it: it falls from above and a little aside, cold, the way one
// looks at somebody. Its width is his life. Wounds narrow it, the dead widen it again. On a dead man it stays a while, narrow and pale: left.
const SIDE = -1.15, FRONT = 0.55, UP = 2.7;                // metres: from the left of the picture and a little before him, so that faces and stones keep their relief
const HUE = [0.50, 0.96, 0.62], WHITE = [0.92, 1, 0.95];
const FULL = 7.6, LAST = 3;                                // metres round him at full life, and just before the end

export class Gaze {
  constructor(stage) {
    this.stage = stage;
    this.light = { pos: new Vector3(SIDE, UP, FRONT), aim: new Vector2(), radius: FULL, intensity: 1, color: new Vector3(...HUE) };
    this.pos = new Vector3(0, 0, 0);                       // the point it looks at, on the ground
    this.owner = null; this.life = this.shown = 1; this.fear = this.fearNow = 0; this.white = this.whiteNow = 0; this.torn = 0; this.gulp = 0;
    this.dying = false; this.dead = 0; this.left = 1; this.time = 0; this.visible = true;
  }
  static radiusOf(life) { return life <= 0 ? 0 : LAST + (FULL - LAST) * Math.pow(life, 0.8); }

  // owner: anything with x and z. dx, dz: how much of that is the light looking elsewhere, and not him. The pool of light goes there, what throws the shadows stays on his left:
  // moved past him, it would send every shadow to the other side.
  follow(owner, snap = false) { this.owner = owner; if (snap && owner) { this.pos.set(owner.x - (owner.dx || 0), 0, owner.z - (owner.dz || 0)); this.light.aim.set(owner.dx || 0, owner.dz || 0); } }
  set(life) { this.life = clamp(life); if (this.life > 0 && this.dying) this.revive(this.life); }
  setWhite(k) { this.white = +k; }
  wound(amount = 0.3) { this.torn = Math.min(1, this.torn + 0.45 + amount); }
  feed(amount = 0.05) { this.gulp = Math.min(1, this.gulp * 0.6 + 0.25 + amount * 2); }
  die() { if (!this.dying) { this.dying = true; this.dead = 0; } }
  revive(life = 1) { this.dying = false; this.dead = 0; this.left = 1; this.life = this.shown = life; this.torn = 0; }

  update(dt, time = this.time + dt) {
    this.time = time; const L = this.light, d = Math.min(dt, 0.05), o = this.owner;
    this.shown = damp(this.shown, this.life, this.life < this.shown ? 7 : 2.6, d); this.whiteNow = damp(this.whiteNow, this.white, 5, d);
    this.fearNow = damp(this.fearNow, clamp(this.fear), this.fear > this.fearNow ? 14 : 4, d); this.torn = damp(this.torn, 0, 1.8, d); this.gulp = damp(this.gulp, 0, 3.5, d);
    if (o && d > 0) { const x = o.dx || 0, z = o.dz || 0, a = L.aim; this.pos.x = damp(this.pos.x, o.x - x, 11, d); this.pos.z = damp(this.pos.z, o.z - z, 11, d); a.set(damp(a.x, x, 11, d), damp(a.y, z, 11, d)); }
    if (this.dying) this.dead = Math.min(1, this.dead + dt / 2);
    const end = this.dying ? smoothstep(0, 0.85, this.dead) : 0, breath = Math.sin(time * 0.9 + 0.5 * Math.sin(time * 0.37));
    L.pos.set(this.pos.x + SIDE, UP, this.pos.z + FRONT);
    // It narrows a little when a blow is coming, and trembles after a wound.
    L.radius = Gaze.radiusOf(this.shown) * (1 + 0.012 * breath - 0.07 * this.fearNow + 0.03 * this.gulp) * lerp(1, 0.96, end) + 1e-3;
    L.intensity = Math.max(0, (1.75 + 0.05 * breath + 0.22 * this.gulp - this.torn * 0.45 * (0.5 + 0.5 * Math.sin(time * 31))) * lerp(1, 0.9, end) * this.left * (this.visible ? 1 : 0));
    const k = Math.max(this.whiteNow, end * 0.7); L.color.set(lerp(HUE[0], WHITE[0], k), lerp(HUE[1], WHITE[1], k), lerp(HUE[2], WHITE[2], k));
  }
}
