import { clamp, lerp, smooth } from '../core/mathx.js';
import { longAgo } from '../data/seldom.js';
import { Ropes } from '../gfx/ropes.js';

// Somebody lives up there, and nobody ever sees who (scenes `affut` and `echelles`, src/world/scenes.foret.js).
// The hide on its posts: its boards give when he comes near. The dead who wait at the foot of it keep whoever is inside from coming down. When none of them is left a bucket comes down on a rope with something for him, and goes up again once it is empty. One is given that once in many lives (src/data/seldom.js); the rest of the time there is only the sound of the boards.
//   waits   somebody listens      lets   it comes down      down   it is on the ground, a container like another (marks.js)      goes   it goes up again      over
// The dead tree with its three ladders: a rung gives, very high, and some bark comes down.
const KEY = 'seau', NEAR = 3.4, STILL = 3.4, DOWN = 5.2, UP = 4, AFTER = 1.2, AGAIN = [8, 16];                          // metres; seconds: since the last of them fell, for it to come down, to go up, from the moment it is empty; between two sounds
const SILL = 3.52, TOP = 2.72, OUT = 0.5, ASIDE = 0.1, KNOT = 0.86, LINE = [0.3, 0.23, 0.145], CREAKS = 0.85;                // metres: the slit it comes from, how high the bucket is then, how far in front of the posts and beside the middle of them; its knot; what the rope is made of; seconds between two sounds of the rope
const RUNGS = [2.4, 9], HIGH = 9.5, pick = ([a, b]) => a + Math.random() * (b - a);                                     // seconds after he has come to the foot of the ladders; metres

export class Above {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.state = 'none'; }
  dispose() { this.clear(); }
  clear() { this.rope?.remove(); this.pail?.remove?.(); this.rope = this.pail = this.box = this.at = this.tree = null; this.state = 'none'; this.t = this.calm = this.said = this.creak = 0; this.gives = false; this.left = 0; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('above', m, seat); }

  enter(build) {
    this.clear(); const { hide, climb } = build.marks || {}; if (climb) { this.tree = { ...climb, left: 0, n: 0 }; return; } if (!hide) return;
    this.at = { x: hide.x, z: hide.z, px: hide.x + hide.m * ASIDE, pz: hide.z + OUT }; this.state = 'waits'; this.gives = this.run.tried || longAgo(this.ctx.meta, KEY);
  }
  get crew() { return this.ctx.enemies.filter((e) => /^below/.test(e.group)); }
  sound(name, o) { const { hero, audio } = this.ctx, at = this.at || this.tree; audio.stuff?.(name, { x: at.x - hero.x, z: at.z - hero.z, ...o }); }
  // One board, then what lay between them.
  boards(gain = 0.55) { const { at } = this; this.sound('beam', { dur: 1.1, gain, rate: 1.25 + Math.random() * 0.25 }); for (const k of [-0.6, 0.3, 0.8]) this.ctx.stage.fx?.dust?.({ x: at.x + k, y: 2.3, z: at.z - 0.35 }, 0.22, 2); this.left = pick(AGAIN); }

  lets(told = false) {
    if (this.state !== 'waits') return; const { stage, hero } = this.ctx, small = hero.body?.weapons?.small; this.state = 'lets'; this.t = this.creak = 0; if (!told) this.say({ s: 'lets' }); this.run.keeps(KEY); this.boards(0.4);
    this.pail = stage.sprite?.('pail', this.at.px, this.at.pz, { y: TOP }) || null; if (small?.material && stage.scene) this.rope = new Ropes(stage.scene, small.material, 1, -99, LINE); this.hangs(TOP);
  }
  hangs(y, swing = 0) {
    const { at, pail, rope } = this, x = at.px + swing * 0.5; if (pail) { pail.y = Math.max(0, y); pail.x = x; pail.turn = -swing * 0.5; } if (rope) { rope.lay(0, [[at.px, SILL, at.z + 0.05], [x, y + KNOT, at.pz]], 0.004); rope.sent(); }
  }
  lands(dumb = false) {
    this.state = 'down'; this.hangs(0); this.box = this.run.marks.trunk({ x: this.at.px, z: this.at.pz }, { uid: 'seau', who: 'seau', id: 'bag', sprite: this.pail }); if (dumb) return;
    this.sound('knock', { dur: 0.3, gain: 0.6, rate: 0.62 }); this.ctx.stage.fx?.dust?.({ x: this.at.px, y: 0.05, z: this.at.pz }, 0.3, 3);
  }
  pulls(dt) { if ((this.creak -= dt) <= 0) { this.creak = CREAKS; this.sound('rope', { dur: 0.7, gain: 0.34, rate: 0.95 + Math.random() * 0.2 }); } }

  // Every step.
  update(dt) {
    if (!(dt > 0) || this.run.state !== 'place') return; const { hero, director } = this.ctx; if (this.tree) { this.climbs(dt); return; } if (this.state === 'none' || this.state === 'over') return;
    const { at } = this, d = Math.hypot(hero.x - at.x, hero.z - at.z); this.t += dt;
    if (this.state === 'waits') {
      if (d < NEAR + 1.4 && hero.alive && (this.left -= dt) <= 0 && (d < NEAR || this.said)) { this.boards(this.said ? 0.36 : 0.6); this.said = 1; }
      if (!this.gives || !this.leads) return; const l = this.crew; this.calm = l.length && !l.some((e) => e.alive) && !(director.engaged > 0) && d < 9 && hero.alive ? this.calm + dt : 0; if (this.calm > STILL) this.lets();
    } else if (this.state === 'lets') { const k = clamp(this.t / DOWN); this.pulls(dt); this.hangs(lerp(TOP, 0, smooth(k)), Math.sin(this.t * 2.3) * 0.07 * (1 - k * k)); if (k >= 1) this.lands(); }
    else if (this.state === 'down') { if (!this.box.done) this.t = 0; else if (this.t > AFTER) { this.state = 'goes'; this.t = this.creak = 0; if (d < 3) this.ctx.bus.emit('deed', { of: 'seau' }); } }
    else if (this.state === 'goes') { const k = clamp(this.t / UP); this.pulls(dt); this.hangs(lerp(0, TOP, k * k * (1.6 - 0.6 * k)), Math.sin(this.t * 2.7) * 0.08 * k); if (k >= 1) { this.rope?.remove(); this.pail?.remove?.(); this.rope = this.pail = null; this.state = 'over'; } }
  }
  // Nobody ever comes down, and nothing else happens there.
  climbs(dt) {
    const { tree: t } = this, { hero, stage } = this.ctx; if (t.n >= RUNGS.length || Math.hypot(hero.x - t.x, hero.z - t.z) > 3 || !hero.alive || (t.left += dt) < RUNGS[t.n]) return; t.n++; t.left = 0;
    this.sound('beam', { dur: 0.8, gain: 0.3, rate: 1.6 }); const p = { x: t.x + t.m * 0.1, y: HIGH, z: t.z + 0.45 }; stage.fx?.chips?.(p, { x: 0, y: -0.4, z: 0.1 }, 7, 'wood');
  }

  told({ s }) { if (s === 'lets') this.lets(true); else if (s === 'down' && this.state === 'waits') { this.lets(true); this.lands(true); } }
  welcomes(seat) { if (this.state === 'lets') this.say({ s: 'lets' }, seat); else if (this.state === 'down') this.say({ s: 'down' }, seat); }
}
