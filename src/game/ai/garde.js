import { wrapPi } from '../../core/mathx.js';
import { NOTCH, notches } from '../../anim/notch.js';
import { Ancien } from './ancien.js';

// He stood guard there, and nobody has told him that there is nothing left to guard. Both hands on his sword, then the sword above his head: he does not come running, he comes, he stops, and he waits.
// When you come closer he steps back, a little slower than you walk. What falls falls on whoever follows him, and it takes him a long time to lift it again.
const LETS = [0.45, 1.5];                       // metres he gives before it falls
const STANDS = [2.6, 5.4], COMES = 1.4;         // seconds he waits for you, and how fast he then comes and gets you
const CLOSE = 1.55, CUTS = 2.45, WALL = 0.16;   // metres: too close for him, and from where the blow reaches; seconds against something behind him
const LOOKS = 2.6, ALONE = 14, BENT = 0.6, MOST = 4;                                    // the round: seconds he stays at the end of it, or before the wall when there is no way out of there; how far he sees and hears with his eyes on what he cuts, 1 being on his way; strokes there is room for beside the others

export class Garde extends Ancien {
  constructor(e) { super(e); this.gives = this.given = 0; this.nears = false; this.high = false; this.stands(false); }
  // Straight in any case: at his post, or behind what is about to fall.
  stands(on) { this.high = on; const a = this.e.body.anim; a.style(this.e.armed ? { walk: 'walk_h', idle: on ? 'idle_h' : 'post_h' } : { walk: 'walk', idle: 'idle' }); }
  stance() {}

  // The last of the watch. spawn.duty: { wall: [x, z], yaw, way: [[x, z], ...], next, step, face, y }. He goes to the end of his round and comes back, always over the same ground, and each time he cuts one more stroke in the wall, beside the others.
  dormant(dt) {
    const e = this.e, g = e.spawn.duty; if (!g || !e.armed || e.still) { super.dormant(dt); return; }
    if (e.suspect(dt)) { e.dull = 1; e.notice(); return; } e.rest(); e.nerves = 0;
    if (e.suspicion > 0.45) { e.dull = 1; e.stop(); e.watch(); this.told = 0; return; }
    if (!this.beat_) { this.beat_ = [g.wall, ...g.way, ...g.way.slice(0, -1).reverse()]; this.post = this.told = 0; this.stays = 1; const { asset } = e.body; if (asset?.clips?.skel) notches(asset.clips, asset); }
    if (this.idles > 0) { this.idles -= dt; e.stop(); return; }
    const n = this.post, at = this.beat_[n], x = at[0] + (n ? 0 : Math.min(g.cut || 0, MOST) * g.step);
    if (this.stays <= 0) { if (this.goTo(x, at[1], e.def.walk * 0.9, dt) < (n ? 0.4 : 0.08)) this.stays = n === g.way.length ? LOOKS : n ? 0.02 : 1; return; }
    e.stop(); if (n) { if ((this.stays -= dt) <= 0) this.post = (n + 1) % this.beat_.length; return; }
    e.turnTo(g.yaw, 0.7); if (!this.told && Math.abs(wrapPi(g.yaw - e.yaw)) > 0.05) return;
    const s = e.body.anim.still, t = s?.name === 'notch' ? s.t : 0; if (this.told && (!t || t >= NOTCH.dur)) { this.told = this.stays = 0; e.dull = 1; this.post = 1 % this.beat_.length; if (!this.post) this.idles = ALONE; return; }
    e.pose('notch'); e.dull = BENT; NOTCH.at.forEach((a, i) => { if (this.told < a && t >= a) e.director.toil(e, 'notch', i); });
    if (this.told < NOTCH.at[1] + 0.5 && t >= NOTCH.at[1] + 0.5) { const { net } = this.ctx, all = (g.cut || 0) + 1; this.adds(all); if (net?.busy) net.say('stroke', { n: e.nid, all }); } this.told = t || this.told;
  }
  // One more stroke in the wall, on all the phones (src/net/net.js: on_stroke). all: how many of them he has cut by now.
  adds(all) { const g = this.e.spawn.duty; if (g) for (g.cut ||= 0; g.cut < Math.min(all, MOST + 1); g.cut++) this.ctx.stage?.sprite?.('round_one', g.next + g.cut * g.step, g.face, { y: g.y, wall: 0 }); }

  on_turn() { this.stands(true); }
  on_duel() { this.stands(true); this.given = 0; this.nears = false; this.gives = this.rng.range(...LETS); this.patience = this.rng.range(...STANDS) * (1.2 - 0.4 * this.nerve) * this.haste; }
  duel(dt) {
    const e = this.e, h = this.ctx.hero, R = this.habit.range, back = this.habit.back; e.guard = false; e.watch(); if (!e.armed) { this.bare(dt); return; }
    const near = e.los && e.d < R - 0.12, busy = h.phase === 'recover' || h.phase === 'use' || h.phase === 'cast';
    if (near) { e.run(this.round(e.yawTo + Math.PI, dt), back); this.given += Math.hypot(e.vx, e.vz) * dt; }
    else if (!e.los || e.d > R + (this.nears ? 0.3 : 1.1)) { this.nears = true; this.chase(e.d > 9 ? e.fast : e.def.walk, 0, dt); }
    else { this.nears = false; e.stop(); this.given = Math.max(0, this.given - 0.35 * dt); this.patience -= dt; }
    if (e.d < 8) e.faceHero(); if (Math.abs(e.off) > 0.45 || !e.los) return;
    this.ask -= dt; if (this.ask > 0) return; this.ask = 0.07;
    if (e.d < CUTS && (this.given > this.gives || e.d < CLOSE || (near && e.blocked > WALL) || (busy && this.rng.chance(0.3)))) { this.falls(); return; }
    if (this.patience <= 0 || (busy && h.phase !== 'recover' && e.d < R + 1.6)) this.go('goes');
  }
  falls() { return this.strikeWith(this.e.d < CLOSE - 0.25 && this.rng.chance(0.5) ? 'slash' : this.pick(this.e.d), { lead: 0.3, hold: this.rng.chance(0.2) ? this.rng.range(0.1, 0.25) : 0 }); }
  // You do not come. He does, straight, and only as far as he has to.
  goes(dt) {
    const e = this.e; e.watch(); e.faceHero(); if (e.d > this.habit.range + 2.2 || this.t > 2.4) { this.go('duel'); return; }
    this.chase(COMES, 0, dt); if (e.d < CUTS && e.los && Math.abs(e.off) < 0.45 && (this.ask -= dt) <= 0) { this.ask = 0.1; this.falls(); }
  }
  // It is on the ground, or in you. He lifts it again, and steps back first.
  after() { this.go('aside', this.rng.range(0.6, 0.9)); }
  resume() { if (this.e.armed) this.go('aside', this.rng.range(0.45, 0.7)); else super.resume(); }
  aside(dt) { super.aside(dt); this.e.guard = false; }
  parried() { this.patience = 0; this.given = 9; }
  maimed() { super.maimed(); this.stands(true); }
  bared() {}
}
