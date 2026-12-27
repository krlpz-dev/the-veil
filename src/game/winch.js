import { hash, makeRng } from '../core/rng.js';
import { clamp, lerp, smooth, yawOf } from '../core/mathx.js';
import { WINCH } from '../data/texts.js';
import { Winch as Windlass } from '../gfx/winch.js';
import { leans, rises } from './reach.js';

// The rope on the cliff (scene `treuil`, src/world/scenes.falaises.js). It goes over the edge from an old windlass, and something heavy hangs at the end of it.
// Whoever goes by leaves it there. Whoever turns the windlass hears it creak, and so do the flayed: the longer he turns, the more of them come (WHEN, SQUADS). When he lets go of it to fight, the weight takes some of the rope back.
// The rope wears out as it goes over the edge, and more each time the weight is caught again. One sees its threads come apart. When there is nothing left of it, all of it is gone.
//   still   it hangs      up   it is at the edge, he takes hold of it      over   it is on the land      gone   the rope has given way
// One time in three somebody has held on to it from below (HOLDS), and comes up with it: one hears him before that.
// Several of them: whoever turns says how far it is. The first of them who is there sends those who come.
export const TURNS = 21, WEARS = 0.5, CATCH = 0.055, HOLDS = 1 / 3;                      // seconds of turning; how much of the rope that takes, without ever letting go; and each time it is caught
export const WHEN = [0.4, 4.2, 8.4, 12.2, 16], SQUADS = [1, 2, 2, 2, 3], MORE = 7;       // after how many seconds of turning they are called, how many of them; from this place of a life on, one more each time
const PULL = 1.15, REST = 0.08, LOOSE = 0.7, SLIPS = 0.055, MOST = 0.085;                    // seconds: one go at it, until the next one, until the weight takes it back; how much of the way each second, and at most
const DEEP = 15, SEEN = 6, HOLD = 1.6, LANDS = 0.85, FALLS = 9.5, OUT = 1.3;                // metres of rope; from how far down one sees it; from how near they make him let go; seconds until it is on the land; metres a second, each second; seconds until it is out of sight
const GAP = [0.4, 1.1], UP = 5, SPIN = 1.9, BIG = 1.16, HEARD = 0.34, WARNS = [0.5, 0.78]; // seconds between two of them; how many at once; radians a second; how large it is; how near the top one hears who holds on to it; wear at which a thread goes
const TOLD = 3.2;

export class Winch {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); }
  dispose() { this.clear(); }
  clear() { this.gear?.remove(); this.load?.remove?.(); this.gear = this.load = this.at = this.mark = this.box = null; this.state = 'none'; this.left = 1; this.wear = 0; this.done = 0; this.n = 0; this.idle = 9; this.slid = 0; this.t = 0; this.spun = 0; this.queue = []; this.crew = []; this.said = new Set(); this.hand = this.beaten = false; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('winch', m, seat); }
  tells(k) { if (this.said.has(k)) return; this.said.add(k); this.run.lines.say(WINCH[k], TOLD, 'low', 5); }

  enter(build) {
    this.clear(); const at = build.marks?.winch; if (!at) return; const { run } = this, { stage, hero } = this.ctx, by = hero.body?.weapons?.small; this.at = at; this.state = 'still'; this.rng = makeRng(hash(build.seed ?? 1, 613)); this.held = this.rng.next() < HOLDS;
    if (by?.material && stage.scene) this.gear = new Windlass(stage.scene, by.material, at, hash(build.seed ?? 1, 43)); this.load = stage.sprite?.('chest', at.hang.x, at.hang.z, { s: BIG }) || null;
    this.mark = Object.assign(run.marks.add('winch', at.to), { uid: 'winch' }); this.shows();
  }
  get low() { return 0.75 + this.left * DEEP; }
  shows() { const { gear, load, low } = this; gear?.sets(this.spun, low - 0.62, this.wear); if (load && this.state === 'still') { load.y = -low; load.alpha = clamp((SEEN - low) / 3); } }

  // ---- his hands on the bars -----------------------------------------------------------------------------------------------
  near() { return this.ctx.enemies.some((e) => e.alive && e.aware && e.d < HOLD); }
  *turns(m) {
    const { run, at } = this, { hero, audio } = this.ctx, still = () => hero.alive && hero.phase === 'free' && this.state === 'still' && !this.near(); if (!still()) return;
    run.hold(); hero.gaze = yawOf(at.x - hero.x, at.z - hero.z); leans(hero, { id: 'barrel' }); this.hand = true; audio.stuff?.('rope', { dur: 0.7, gain: 0.45, rate: 0.7 + 0.25 * this.wear }); let t = 0; this.caught();
    yield (dt) => { if (!still()) return true; t += dt; this.idle = 0; this.done += dt; this.left = Math.max(0, this.left - dt / TURNS); this.wears((dt * WEARS) / TURNS); this.spun += dt * SPIN * (0.45 + 1.1 * Math.sin(Math.min(1, t / PULL) * Math.PI)); return t >= PULL || this.left <= 0; };
    this.hand = false; if (this.state === 'still') { this.say({ s: 'pull', l: +this.left.toFixed(4), w: +this.wear.toFixed(4), d: +this.done.toFixed(2) }); if (this.left <= 0) this.lands(); } rises(hero); hero.gaze = null; run.release(); yield REST; m.away = this.state === 'still'; m.near = 0;
  }
  // The weight had begun to go down again.
  caught() { if (this.slid > 0) { this.wears(CATCH); this.ctx.audio.stuff?.('knock', { dur: 0.16, gain: 0.55, rate: 0.7 }); this.ctx.stage.cam?.shake?.(0.02, 0.2); } this.slid = 0; }
  wears(k) {
    const was = this.wear; this.wear = Math.min(1, was + k); const { audio } = this.ctx; for (const w of WARNS) if (was < w && this.wear >= w) { audio.stuff?.('snap', { dur: 0.2, gain: 0.35, rate: 1.6 }); if (w === WARNS[1]) this.tells('worn'); }
    if (this.wear >= 1 && this.state === 'still' && (this.hand || this.leads)) this.breaks();
  }
  breaks(told = false) {
    if (this.state !== 'still') return; const { audio, stage, ui } = this.ctx; this.state = 'gone'; this.t = 0; this.mark.done = true; if (!told) this.say({ s: 'gone' }); audio.stuff?.('snap', { dur: 0.5, gain: 1, rate: 0.6 }); audio.stuff?.('linen', { dur: 0.4, gain: 0.5, rate: 0.8 }); stage.cam?.shake?.(0.08, 0.35); ui.buzz?.(25); this.gear?.snaps(); this.tells('gone');
  }
  lands(told = false) {
    if (this.state !== 'still') return; this.state = 'up'; this.t = 0; this.left = 0; this.mark.done = true; this.shows(); if (!told) { this.say({ s: 'up' }); this.ctx.bus.emit('deed', { of: 'corde' }); } this.ctx.audio.stuff?.('knock', { dur: 0.3, gain: 0.6, rate: 0.5 });
  }
  // It is on the land: a chest like another. Whoever held on to it stands there too.
  opens() {
    const { run, at } = this, { stage, audio, director } = this.ctx; this.state = 'over'; if (this.load) { this.load.y = 0; this.load.alpha = 1; } this.box = run.marks.trunk(at.lay, { uid: 'corde', who: 'corde', s: BIG, sprite: this.load }); this.load = null;
    audio.stuff?.('knock', { dur: 0.4, gain: 0.9, rate: 0.42 }); stage.fx?.dust?.({ x: at.lay.x, y: 0.1, z: at.lay.z }, 0.5, 6); if (!this.held) return; this.tells('climbs');
    if (this.leads) { const e = director.add({ type: 'longues', x: at.climb.x, z: at.climb.z, yaw: yawOf(at.x - at.climb.x, at.z - at.climb.z), trigger: 'hunt', group: 'corde', climbs: true }); e.emerge?.(); this.crew.push(e); }
  }

  // ---- those who hear it --------------------------------------------------------------------------------------------------
  calls() {
    const { build, director } = this.ctx, more = (build.node?.step ?? this.run.step ?? 5) >= MORE ? 1 : 0; let at = 0; while (this.n < WHEN.length && this.done >= WHEN[this.n]) { for (let i = SQUADS[this.n] + (this.n ? more : 0); i > 0; i--) { this.queue.push(at); at += this.rng.range(...GAP); } this.n++; director.waits = true; }
  }
  sends(dt) {
    const { director, hero, build } = this.ctx; this.crew = this.crew.filter((e) => e.alive && !e.gone);
    for (let k = 0; k < this.queue.length; k++) if ((this.queue[k] -= dt) <= 0 && this.crew.length < UP) {
      this.queue.splice(k--, 1); const l = [build.entry, ...build.exits].filter((p) => Math.hypot(p.x - hero.x, p.z - hero.z) > 5.5), free = l.filter((p) => !director.visible(p, 0.3)), p = this.rng.pick(free.length ? free : l.length ? l : [build.entry]);
      const e = director.add({ type: this.rng.next() < 0.65 ? 'frais' : 'frais_f', x: p.x + this.rng.range(-0.4, 0.4), z: p.z, yaw: yawOf(hero.x - p.x, hero.z - p.z), trigger: 'hunt', group: 'corde', weak: this.rng.next() > 0.22 }); e.emerge?.(); this.crew.push(e);
    }
    director.waits = this.queue.length > 0;
  }

  // ---- every step, every picture ------------------------------------------------------------------------------------------
  update(dt) {
    if (this.state === 'none' || !(dt > 0)) return; const { hero, bus } = this.ctx, { at, load } = this; this.t += dt; if (hero.alive && Math.hypot(hero.x - at.to.x, hero.z - at.to.z) < 3.2) this.tells('line');
    if (this.state === 'still') {
      if (!this.hand && (this.idle += dt) > LOOSE && this.done > 0 && this.slid < MOST && this.left < 1) { const k = Math.min(SLIPS * dt, MOST - this.slid, 1 - this.left); this.slid += k; this.left += k; this.spun -= (k * TURNS * SPIN); if (k <= 0) this.slid = MOST; }
      if (this.held && this.done > 0 && this.left < HEARD) this.tells('holds'); this.shows();
    } else if (this.state === 'gone') { if (load) { const y = 0.5 * FALLS * this.t ** 2; load.y = -this.low - y; load.turn = (load.turn || 0) + dt * 0.7; if (this.t > OUT) { load.remove(); this.load = null; } } }
    else if (this.state === 'up') { const k = smooth(clamp(this.t / LANDS)); if (load) { load.x = lerp(at.hang.x, at.lay.x, k); load.z = lerp(at.hang.z, at.lay.z, k); load.y = lerp(-this.low, 0, clamp(k * 2)) + 0.25 * Math.sin(k * Math.PI); load.alpha = 1; } if (this.t >= LANDS) this.opens(); }
    if (this.leads) { this.calls(); this.sends(dt); }
    if (this.held && this.state === 'over' && !this.beaten) { const e = this.ctx.enemies.find((q) => q.spawn?.climbs); if (e && !e.alive) { this.beaten = true; bus.emit('deed', { of: 'corde_end' }); } }
  }

  // ---- the others ---------------------------------------------------------------------------------------------------------
  told({ s, l, w, d }) {
    if (this.state === 'none') return; if (s === 'pull' && this.state === 'still') { if (l < this.left) this.spun += (this.left - l) * TURNS * SPIN; this.left = l; this.wear = Math.max(this.wear, w); this.done = Math.max(this.done, d); this.idle = 0; this.slid = 0; this.ctx.audio.stuff?.('rope', { dur: 0.7, gain: 0.3, rate: 0.7 }); this.shows(); } else if (s === 'gone') this.breaks(true); else if (s === 'up') this.lands(true);
  }
  welcomes(seat) { if (this.state === 'none' || !this.done) return; if (this.state === 'gone') this.say({ s: 'gone' }, seat); else { this.say({ s: 'pull', l: this.left, w: this.wear, d: this.done }, seat); if (this.state !== 'still') this.say({ s: 'up' }, seat); } }
}
