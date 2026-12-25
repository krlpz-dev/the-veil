import { BIOMES } from '../data/biomes.js';
import { clamp, wrapPi, yawOf } from '../core/mathx.js';

// The strand keeps every step, and some of them follow his. They go to and fro across it (spawn.walks): whoever of them comes upon a fresh print stops, looks at it, and goes from one to the next, his eyes on the ground, until he finds who made them.
// Water and stones keep nothing: that is where one loses them.
const KEEPS = 150, FRESH = 110, UPON = 0.95, NEXT = 1.75, SEEKS = 3.4, READS = 1.15, LOOKS = 2.6, EVERY = 0.2, BENT = 0.6, HEARD = 13;      // prints of his that can be followed; seconds one stays fresh; metres from which he sees one at his feet, between one and the next, between the last one and where they begin again; seconds he reads the first one, looks round when there are no more, between two looks at the ground; how far he sees with his eyes on it, 1 being standing up; metres from which one hears him smell it
const SOLE = { w: 0.062, l: 0.158 }, PAW = { w: 0.055, l: 0.065, paw: true }, HAND = { w: 0.08, l: 0.105 };

export class Trail {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.ctx.trail = this; this.on = false; this.list = []; this.t = 0; this.off = this.ctx.bus?.on('foot', (f) => this.foot(f)); }
  enter(build) {
    this.on = !!BIOMES[build.biome]?.prints; this.build = build; this.list = []; this.t = 0; this.wet = 0; const { prints } = this.ctx.stage || {}; prints?.clear(); const { open } = BIOMES[build.biome] || {}; if (open) this.ctx.director.shade = open;      // open ground: there is nothing between him and them, he is seen from further away
    if (!this.on) return;
    for (const l of build.marks?.steps || []) this.lays(l);
  }
  dispose() { this.off?.(); }
  // What the ground is there. keeps: how well it takes a print. water: how much of it stands on it.
  soil(x, z) {
    const s = this.build?.splat, b = this.build?.bounds; if (!s?.data || !b) return { keeps: 1, water: 0 }; const i = Math.min(s.w - 1, Math.max(0, Math.floor(((x - b.minX) / (b.maxX - b.minX)) * s.w))), j = Math.min(s.h - 1, Math.max(0, Math.floor(((z - b.minZ) / (b.maxZ - b.minZ)) * s.h))), k = (j * s.w + i) * 4, [sand, silt, weed, last] = s.data.subarray(k, k + 4);
    const all = sand + silt + weed + last + 1; return { keeps: clamp(((sand + weed * 0.3) / all - 0.3) / 0.35), water: silt / all };
  }
  // Those of somebody who went there long before him: a line of points, one after the other.
  lays({ path, deep = 0.55, gait = 0.62, w = 0.09 }) {
    let left = 0, side = 1; const { prints } = this.ctx.stage || {}; if (!prints) return;
    for (let i = 1; i < path.length; i++) {
      const [ax, az] = path[i - 1], [bx, bz] = path[i], l = Math.hypot(bx - ax, bz - az); if (l < 1e-3) continue; const u = (bx - ax) / l, v = (bz - az) / l, yaw = yawOf(u, v);
      for (; left < l; left += gait) { side = -side; const x = ax + u * left + v * w * side, z = az + v * left - u * w * side, q = this.soil(x, z); if (q.keeps > 0.15) prints.add(x, z, yaw + side * 0.1, { ...SOLE, deep: deep * q.keeps, soak: 0.75, born: 60 }); } left -= l;
    }
  }
  foot(f) {
    if (!this.on || this.run.state !== 'place') return; const { who, x, z } = f, his = who?.team === 'hero', q = this.soil(x, z), { stage } = this.ctx;
    if (q.keeps > 0.12) stage?.prints?.add(x, z, f.yaw + (f.side === 'R' ? -0.09 : 0.09), { ...(f.paw ? PAW : f.hand ? HAND : SOLE), deep: q.keeps * (his ? 1 : 0.85), soak: 0.45 + 0.55 * Math.min(1, q.water * 3) });
    if (q.water > 0.45 && (his || Math.hypot(x - this.ctx.hero.x, z - this.ctx.hero.z) < 5) && this.t - this.wet > 0.18) { this.wet = this.t; stage?.lake?.falls(x, z, 0.42); }
    if (his && q.keeps > 0.3) { this.list.push({ x, z, yaw: f.yaw, t: this.t, who }); if (this.list.length > KEEPS) this.list.shift(); }
  }
  update(dt) { this.t += dt; }

  // ---- those who follow. Called by the brain of whoever walks there and does not know yet that he has company. Gives back whether it has decided for him.
  moves(b, dt) {
    const e = b.e; if (!this.on || !e.spawn?.walks) return false; e.dull = b.track ? BENT : 1; if (e.suspect(dt)) { e.dull = 1; e.notice(); return true; } if (e.suspicion > 0.5) { e.stop(); e.watch(); return true; }
    if (b.track) this.follows(b, b.track, dt); else { if ((b.sniffs = (b.sniffs || 0) - dt) <= 0) { b.sniffs = EVERY; this.across(b, e); } if (!b.track) this.beats(b, dt); } return true;
  }
  across(b, e) {
    for (let i = this.list.length - 1; i >= 0; i--) { const q = this.list[i]; if (this.t - q.t > FRESH) break; if (Math.hypot(q.x - e.x, q.z - e.z) < UPON) { b.track = { at: q, t: 0, state: 'reads' }; const { hero, audio } = this.ctx, d = Math.hypot(e.x - hero.x, e.z - hero.z); if (d < HEARD) audio?.stuff?.('breath', { dur: 0.6, gain: 0.55 * (1 - d / HEARD), rate: 1.25, x: e.x - hero.x, z: e.z - hero.z }); return; } }
  }
  // The print that comes after this one, of the same feet. far: how much further it may be.
  after(q, far) { for (let i = this.list.indexOf(q) + 1; i < this.list.length; i++) { const n = this.list[i]; if (n.who === q.who) return Math.hypot(n.x - q.x, n.z - q.z) < far ? n : null; } return null; }
  follows(b, q, dt) {
    const e = b.e; q.t += dt; e.rest(); if (this.list.indexOf(q.at) < 0) { b.track = null; return; }
    if (q.state === 'reads') { e.stop(); e.eyesTo = 0; e.lookAt = -1; e.turnTo(Math.abs(wrapPi(q.at.yaw - e.yaw)) > 0.05 ? q.at.yaw : e.yaw, 0.6); if (q.t > READS) { q.state = 'goes'; q.t = 0; } return; }
    if (q.state === 'lost') { e.stop(); e.watch(); const n = this.after(q.at, SEEKS); if (q.t > LOOKS * 0.55 && n) { q.at = n; q.state = 'goes'; q.t = 0; } else if (q.t > LOOKS) { b.track = null; b.sniffs = 3; } return; }
    e.lookAt = -1; const d = b.goTo(q.at.x, q.at.z, Math.min(e.def.walk * 1.3, e.def.run || 9), dt); if (d > 0.42 && q.t < 6) return;
    const n = this.after(q.at, NEXT); if (n) { q.at = n; q.t = 0; } else { q.state = 'lost'; q.t = 0; }
  }
  // To one end, a while there, then to the other.
  beats(b, dt) {
    const e = b.e, l = e.spawn.walks; b.leg ??= 0; e.rest(); if ((b.waits = (b.waits || 0) - dt) > 0) { e.stop(); return; }
    const [x, z] = l[b.leg % l.length]; if (b.goTo(x, z, e.def.walk * 0.85, dt) < 0.45) { b.leg++; b.waits = 1.2 + 2.4 * b.rng.next(); }
  }
}
