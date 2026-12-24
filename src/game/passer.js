import { makeRng, hash } from '../core/rng.js';
import { nearestOnPath } from '../world/geom.js';
import { Someone } from './someone.js';

// One man walks against the way: he comes from where all the others are going, and he is in a great hurry. He looks at nobody and answers nobody.
// Whoever is the first to come far enough sets him off for all of them (src/game/meets.js: 'passes').
const HURRY = 2.45, FROM = [15, 22], SEEN = 13, WIDE = 0.85, AHEAD = 3, TURN = 3.4;     // metres a second; metres from the way out: closer, he would appear before him, farther, he waits; from there one sees him; how far aside he goes, and from how far he does it; radians a second
const LOOK = { hair: null, beard: 'beard', top: 'shirt', legs: 'boots', cape: 'hood', dyes: { skin: [0.95, 0.9, 0.86], shirt: [0.3, 0.28, 0.27], feet: [0.7, 0.66, 0.62], legs: [0.6, 0.56, 0.52], cape: [0.95, 0.8, 0.68] } };

export class Passer extends Someone {
  constructor(me) {
    const { build } = me, lane = build.lanes[Math.floor(makeRng(hash(build.seed ?? 1, 661)).next() * build.lanes.length)], way = lane.slice().reverse(), [a, b] = way;
    me.at = { x: a[0], z: a[1], yaw: Math.atan2(b[0] - a[0], b[1] - a[1]) }; super(me, LOOK, null, null); this.high = 1.4; this.way = way; this.i = 1; this.pace = HURRY; this.on = this.met = false;
  }
  stands(b) { b.group.visible = this.on; }
  update(dt) { if (!this.on) { if (!this.comes()) return; this.starts(); this.me.say('passes'); } super.update(dt); }
  comes() { const { at, ctx: { hero, director } } = this.me, d = Math.hypot(hero.x - at.x, hero.z - at.z); return !!this.body && hero.alive && !(director.engaged > 0) && d > FROM[0] && d < FROM[1]; }
  starts() { this.on = true; if (this.body) this.body.group.visible = true; }
  struck(c) { return this.on && super.struck(c); }
  // Those who are in his way: he goes round them, on the side where he already is.
  lives(dt) {
    const { body: b, way: l } = this, { hero, net, enemies = [] } = this.me.ctx, us = [hero, ...(net?.there || [])], all = [...us, ...enemies.filter((e) => e.alive)];
    while (this.i < l.length - 1 && Math.hypot(l[this.i][0] - b.x, l[this.i][1] - b.z) < 0.9) this.i++;
    let [x, z] = l[this.i]; const d = Math.hypot(x - b.x, z - b.z) || 1, ux = (x - b.x) / d, uz = (z - b.z) / d; let aside = 0, first = AHEAD;
    for (const o of all) { const dx = o.x - b.x, dz = o.z - b.z, on = dx * ux + dz * uz, off = dx * uz - dz * ux; if (on > -0.2 && on < first && Math.abs(off) < WIDE) { first = on; aside = (off > 0 ? -1 : 1) * (WIDE - Math.abs(off)); } }
    const want = Math.atan2(ux, uz) + Math.atan2(aside, Math.max(first, 0.5)), turn = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    b.yaw += Math.max(-TURN * dt, Math.min(TURN * dt, turn)); this.pace += (HURRY * Math.max(0.5, Math.cos(turn)) - this.pace) * Math.min(1, dt * 3); b.x += Math.sin(b.yaw) * this.pace * dt; b.z += Math.cos(b.yaw) * this.pace * dt;
    for (const o of all) { const dx = b.x - o.x, dz = b.z - o.z, e = Math.hypot(dx, dz), r = (o.radius || 0.3) + 0.3; if (e < r && e > 1e-4) { b.x += (dx / e) * (r - e); b.z += (dz / e) * (r - e); } }
    const n = nearestOnPath(b.x, b.z, l, N), w = Math.max(0.5, (l[n.i][2] || 1.3) - 0.3); if (n.d > w) { b.x = n.x + ((b.x - n.x) * w) / n.d; b.z = n.z + ((b.z - n.z) * w) / n.d; }      // never off the way
    b.anim.loco(this.pace, b.yaw); const away = Math.min(...us.map((h) => Math.hypot(h.x - b.x, h.z - b.z))); if (away < SEEN && !this.met) { this.met = true; this.me.ctx.bus.emit('deed', { of: 'met', id: 'passant' }); } if ((this.met && away > SEEN) || (this.i >= l.length - 1 && d < 0.95)) this.dim = 1e-3;
  }
}
const N = {};
