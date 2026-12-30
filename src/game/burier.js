import { shown } from '../core/glass.js';
import { clamp, smooth, wrapPi } from '../core/mathx.js';
import { SPADE } from '../anim/beside.js';
import { frame } from '../anim/limb.js';
import { qnlerp } from '../anim/flat.js';
import { HEAD } from '../world/buried.js';
import { worth } from '../data/prices.js';
import { thing } from './things.js';
import { Someone } from './someone.js';

// The last one of a village that he has buried himself. He digs beside the way, and those he has already laid down are behind him, row after row (src/world/buried.js).
// He stops when somebody comes, and rests on his spade. One can pay him for a grave: whoever dies after that is laid in it with everything he had, and the next one finds it (tomb.js). A gold tooth that was one of theirs does as well. Whoever does not pay leaves him digging, and can come back.
const LOOK = { hair: 'hair_ring', beard: 'beard', top: 'jerkin', legs: 'boots', cape: null, dyes: { hair: [4.6, 6.8, 10.5], skin: [1, 0.94, 0.88], shirt: [0.92, 0.86, 0.76], top: [0.34, 0.3, 0.28], legs: [0.36, 0.33, 0.31], feet: [0.6, 0.55, 0.52] } };
export const PRICE = 15;
const SEES = 4.6, LOSES = 7, AGAIN = 3.2, TURN = 2.5, LEANS = 0.45, SHRUGS = 1.7;                // metres: from there he hears somebody, there he goes back to work, and there one has to go before he stops for him again; radians a second; seconds
const LIFTED = [2.45, 0.2];                                                     // when his spade is in the air, seconds of the clip

export class Burier extends Someone {
  constructor(me) { super(me, LOOK, 'beche', 'dig'); this.high = 1.3; this.kneels = false; this.up = this.done = false; this.shrug = 0; }
  get char() { return 'gueux'; }                                                // only those who work know how to dig
  get makes() { return 'spade'; }
  // Turned towards his hole, away from the way.
  get to() { return -this.me.at.side * (Math.PI / 2); }
  stands(b) { b.yaw = this.to; super.stands(b); if (b.mesh) b.mesh.userData.foe = null; }          // he is nobody's enemy
  page() { return { price: { yes: PRICE } }; }
  stays(how) { return how === 'no'; }
  plays(how) {
    const { ctx, run } = this.me; if (how === 'shows') { run.boons.pays(worth(thing('dent_or'))); return how; } if (how === 'yes' && ctx.things.pay(PRICE)) { run.boons.pays(PRICE); return 'yes'; }
    this.shrug = SHRUGS; this.body?.anim.pose('spade_kept', { loop: false, blend: 0.3 }); return 'no';
  }
  // Behind the page he has gone back to his hole, and there is a rod at the head of it now.
  turns(how) {
    const { body: b, me: { at, ctx } } = this; this.here = false; if (how === 'no') return; const { hole } = at, k = hole?.flip ? -1 : 1; if (hole) this.rod = ctx.stage.sprite?.('peg', hole.x + HEAD[0] * k, hole.z + HEAD[1], { flip: hole.flip }) || null;
    this.up = false; if (b) { b.yaw = this.to; b.look(null); this.k = 0; b.anim.pose('dig', { loop: true, blend: 0 }); }
  }
  *ends() { yield 0.4; }

  lives(dt) {
    const { body: b, me: { ctx } } = this, { hero } = ctx, d = Math.hypot(hero.x - b.x, hero.z - b.z), s = b.anim.still, digs = s?.name === 'dig'; if (d > AGAIN) this.done = false;
    if (this.shrug > 0) { this.watches(); if ((this.shrug -= dt) <= 0) this.done = true; return; }
    const up = this.here && !this.done && hero.alive && d < (this.up ? LOSES : SEES); if (up !== this.up && (!digs || this.lifted(s))) { this.up = up; b.anim.pose(null, { blend: 0.4 }); }
    const off = wrapPi((this.up ? 0 : this.to) - b.yaw); if (Math.abs(off) > 0.05) { b.yaw += clamp(off, -TURN * dt, TURN * dt); b.anim.loco(0.32, b.yaw); b.look(null); return; }
    const name = this.up ? 'spade_out' : 'dig'; if (s?.name !== name) { b.anim.loco(0); b.anim.pose(name, { loop: true, blend: this.up ? 0.55 : 0.4 }); this.was = 0; return; }
    if (this.up) this.watches(); else { b.look(null); this.strokes(s); }
  }
  lifted({ t, clip }) { const u = t % clip.dur; return u > LIFTED[0] || u < LIFTED[1]; }
  // One hears him from far away (director.js, toil).
  strokes({ t, clip }) {
    const { body: b, me: { ctx } } = this, u = t % clip.dur, at = clip.def?.marks?.at || [], { was = 0 } = this; this.was = u;
    at.forEach((v, i) => { if (u >= was ? v > was && v <= u : v > was || v <= u) ctx.director.toil?.({ x: b.x, z: b.z, yaw: b.yaw, body: b, spawn: {} }, 'dig', i); });
  }
  // While he rests on it, it is the ground that holds his spade, not his hand.
  after(dt) {
    const b = this.body; if (!b?.wmesh || this.dead) return; const on = /^spade/.test(b.anim.still?.name || ''), k = smooth((this.k = clamp((this.k || 0) + (on ? dt : -dt) / LEANS))); if (!k) return;
    const s = Math.sin(b.yaw), c = Math.cos(b.yaw), { at, up, tip } = SPADE, [x, y, z] = at.map((v, i) => v + up[i] * tip); b.weaponAt(P, 0, Q, 0); frame(Q, 4, -(up[0] * c + up[2] * s), -up[1], -(up[2] * c - up[0] * s), s, 0, c);
    P[0] += (b.x + x * c + z * s - P[0]) * k; P[1] += (b.y + y - P[1]) * k; P[2] += (b.z + z * c - x * s - P[2]) * k; qnlerp(Q, 0, Q, 0, Q, 4, k); b.carry(b.wmesh, P, Q);
  }
  // Whoever strikes him down has no grave any more, and what he had given for it lies there.
  dies(c) { super.dies(c); const { run, ctx } = this.me, n = run.boons.owed(); if (n) { ctx.things.earn(n); ctx.ui.coins?.(n, shown(ctx.stage.toScreen?.({ x: c.x, y: 0.4, z: c.z }))); } }
  dispose() { this.rod?.remove(); this.rod = null; super.dispose(); }
}
const P = new Float32Array(3), Q = new Float32Array(8);
