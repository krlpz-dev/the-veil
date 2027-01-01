import { MOLTEN } from '../data/crowd.js';
import { EYE } from '../data/eye.js';
import { clamp } from '../core/mathx.js';
import { FIRST as SEEN } from '../data/texts.js';

// The bare plateau, over the sea (scenes.falaises.js: plateau). A chest in the middle of it, and some of the flayed who go round it without an end.
// As long as the wind blows, everything there may move. When it drops the light goes down with it, the flayed stop, and the ground opens an eye. Whatever still moves on the bare earth is struck, he or they, no matter which. Then the wind comes back.
// On the grass, along the edge, nothing is ever looked at. Somebody he has pushed cannot stop in time: it is taken instead of him.
//   phase   'wind' everything goes on, 'hush' the wind has dropped, one has to stop, 'look' it looks
// While the Eye is put away (data/eye.js) the wind never drops: they go round the chest, and that is all.
// One phone says when, each one judges its own player and the dead it moves.
const WIND = [5.2, 8.4], FIRST = 6.5, HUSH = 1.35, LOOK = 2.5;                         // seconds
const GRACE = 0.2, MOVE = 0.16, WALKS = 0.35;                                         // seconds after it has opened before it counts; metres he may still slide; metres a second from which one of the dead moves
const PRICE = 0.42, LEAST = 0.05, LAST = 0.14;                                        // light it takes from him; what it leaves him; under this much it takes all of it
const NEAR = 6.5, SIZE = 8, KEEPS = 2.2;                                                            // metres round the bare earth where it knows that somebody is there; width of the ground it opens, and how far from the grass its middle stays
const TOUCH = 0.2, PUSH = 5.2, TOTTERS = 1.7, AGAIN = 3.5, GOES = 0.7;                 // he walks into one of them: how near, how hard, how long it totters, until it can be pushed again, how fast he has to walk
const DARK = [0.3, 0.72];                                                             // how much of the light goes, in the hush and while it looks

export class Plateau {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.at = null; this.phase = 'wind'; }
  dispose() { this.leaves(); }
  leaves() { if (this.at && this.phase !== 'wind') this.opens(false); this.at = null; this.phase = 'wind'; this.t = 0; this.left = FIRST; this.dark = 0; this.quiet = false; this.was = null; this.taken = 0; }
  get on() { return !!this.at; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }

  enter(build) {
    this.leaves(); const at = build.marks?.plateau; if (!at) return; this.at = at; const { stage, audio } = this.ctx; this.run.wind.left = 0.4; this.pushed = new Map();
    const m = this.run.marks.add('chest', at.chest); Object.assign(m, { id: 'chest', uid: 'plateau', who: 'plateau', items: [], coins: 0, flip: at.chest.flip }); m.sprite = stage.sprite?.('chest', m.x, m.z, { flip: m.flip }) || null; this.run.marks.hears(m); audio?.keep?.('split', 0.55, 1);
  }
  // On the bare earth.
  inside(p, more = 0) { return !!this.at && Math.hypot(p.x - this.at.x, p.z - this.at.z) < this.at.r + more; }

  // ---- every step, after him and before the dead ----------------------------------------------------------------------
  step(dt) {
    if (!this.at || this.run.state !== 'place') return; const { hero, net } = this.ctx; this.shoves(dt);
    if (this.phase === 'look') this.judges();
    const someone = (hero.alive && this.inside(hero, NEAR)) || (net?.there || []).some((a) => a.alive && this.inside(a, NEAR)); if (this.phase === 'wind' && (!someone || !this.leads || (!net?.busy && !this.run.playing))) return;
    if (!EYE.on) return; this.t += dt; if (!this.leads) { if (this.t > this.left + 3) this.turns('wind'); return; }        // whoever says when has gone: it does not stay open
    if (this.t >= this.left) this.turns({ wind: 'hush', hush: 'look', look: 'wind' }[this.phase]);
  }
  turns(phase, told = false, left = null) {
    const was = this.phase; if (phase === was || !EYE.on) return; this.phase = phase; this.t = 0; this.left = left ?? (phase === 'hush' ? HUSH : phase === 'look' ? LOOK : WIND[0] + (WIND[1] - WIND[0]) * Math.random()); if (!told) this.tells();
    if (phase === 'wind') { this.opens(false); this.run.wind.left = 0.5; } else if (was === 'wind') this.opens(true); if (phase === 'look') { this.was = null; this.struck = false; this.met = new Set(); }
  }
  // Everything stops, and the ground gives way under him, or beside the chest when he is not there.
  opens(on) {
    const { stage, audio, director, hero, ui } = this.ctx, { wind } = this.run; if (!on) { stage.eye?.close(); director.eye(false); this.run.eyeOpen = false; return; }
    this.run.eyeOpen = true; const g = wind.gust; if (g) g.to = Math.min(g.to, g.far + 3); wind.left = Infinity; director.eye(true); const p = this.inside(hero) ? this.under(hero) : { x: this.at.x + 1.4, z: this.at.z + 1.6 }; stage.eye?.open(p.x, p.z, SIZE); audio.eye ? audio.eye(0.8) : audio.play('eye_open', { gain: 0.7 }); ui?.buzz?.(18);
    if (!this.knows) { this.knows = true; this.ctx.bus.emit('eye', { state: 'open' }); }
  }
  under(p) { const x = p.x - this.at.x, z = p.z - this.at.z, k = Math.min(1, (this.at.r - KEEPS) / (Math.hypot(x, z) || 1)); return { x: this.at.x + x * k, z: this.at.z + z * k }; }
  // Who has moved since it opened. Whoever it has found, it does not find twice.
  judges() {
    const { hero, stage, enemies, net } = this.ctx; if (this.t < GRACE) return; if (!this.was) this.was = { x: hero.x, z: hero.z };
    if (this.inside(hero)) stage.eye?.look(hero.x, hero.z); const { was } = this, begun = hero.phase === 'wind' || hero.phase === 'hit' || hero.phase === 'dodge';
    if (!this.struck && hero.alive && (this.run.playing || net?.busy) && this.inside(hero) && (begun || Math.hypot(hero.x - was.x, hero.z - was.z) > MOVE)) this.strikes();
    for (const e of enemies) if (e.alive && !e.strings && !this.met.has(e) && this.inside(e, 0.3) && (e.hold > 0 || Math.hypot(e.vx, e.vz) > WALKS)) { this.met.add(e); this.takes(e); }
  }
  strikes() {
    const { hero, stage, bus } = this.ctx, { run } = this; this.struck = true; if (run.g.god) return; run.lines.say(SEEN, 2.2, 'low', 9); hero.light = hero.light < LAST ? 0 : Math.max(LEAST, hero.light - PRICE);
    stage.gaze.wound?.(PRICE); stage.post.hit?.(0.9); run.g.juice.buzz(70); stage.cam.shake(0.1, 0.5); bus.emit('eye', { state: 'seen' });
  }
  takes(e) {
    const { audio, stage, hero } = this.ctx, d = Math.hypot(e.x - hero.x, e.z - hero.z); this.taken++; audio.stuff?.('split', { dur: 0.5, gain: 0.7 * clamp(1 - d / 14), rate: 0.7, x: e.x - hero.x }); stage.cam?.shake?.(0.05, 0.3); if (e.great) { this.ctx.scorch(e, e.maxHp * MOLTEN, 'eye'); return; } e.perish(e.x - this.at.x, e.z - this.at.z, 0.5, 'eye'); this.run.g.juice.swallow?.(e);
  }
  // He goes straight through one of them: it gives way, and takes a moment to find its feet again.
  shoves(dt) {
    const { hero, enemies, audio } = this.ctx; for (const [e, t] of this.pushed) if (t - dt <= 0) this.pushed.delete(e); else this.pushed.set(e, t - dt);
    if (!hero.alive || hero.speed < GOES || !this.inside(hero, 1)) return;
    for (const e of enemies) {
      if (!e.alive || e.low || e.mass > 2 || e.blow?.locked || this.pushed.has(e)) continue; const x = e.x - hero.x, z = e.z - hero.z, d = Math.hypot(x, z) || 0.01; if (d > e.radius + hero.radius + TOUCH || (x * hero.vx + z * hero.vz) / d < GOES * 0.7) continue;
      e.claim(); if (e.strings) continue; this.pushed.set(e, AGAIN); e.stagger(TOTTERS); e.shove(x, z, PUSH); e.suspicion = Math.max(e.suspicion, 0.9); audio.stuff?.('cloth', { dur: 0.3, gain: 0.4, rate: 0.9 }); this.ctx.bus.emit('bump', { who: e, hero });
    }
  }

  // ---- every picture --------------------------------------------------------------------------------------------------
  update(real) {
    if (!this.at) return; const { stage, audio } = this.ctx, { run } = this, to = this.phase === 'wind' ? 0 : this.phase === 'hush' ? DARK[0] : DARK[1], quiet = this.phase !== 'wind', { wind } = run;
    if (this.dark !== to) { this.dark = to > this.dark ? Math.min(to, this.dark + real / 1.1) : Math.max(to, this.dark - real / 0.9); if (run.state === 'place') stage.lights.dark = this.dark; }
    if (quiet !== this.quiet) { this.quiet = quiet; wind.up = !quiet && wind.din > 0.12; audio.loop?.(run.amb, { gain: run.loud * (quiet ? 0.06 : 1), fade: quiet ? 0.5 : 1.2 }); }
    if (!quiet && !wind.gust && wind.left > 2.2) wind.left = 2.2;                       // up there it hardly ever stops blowing by itself
  }

  // ---- several of them ------------------------------------------------------------------------------------------------
  tells(seat) { this.ctx.net?.say?.('plateau', { p: this.phase, l: +(this.left - this.t).toFixed(2) }, seat); }
  told({ p, l }) { if (this.at) this.turns(p, true, l); }
  welcomes(seat) { if (this.at && this.leads && this.phase !== 'wind') this.tells(seat); }
}
