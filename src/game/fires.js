import { clamp, smooth, wrapPi, yawOf } from '../core/mathx.js';
import { air, moveCircle, onFloor } from '../world/collide.js';
import { LIGHTS } from '../world/draft.js';
import { AWAY, camps } from '../anim/camp.js';
import { PARTY, UI } from '../data/texts.js';
import { offer } from './loot.js';
import { comes } from './reach.js';

// Fires: the one that burns in a place, and those they make themselves, out of a log, dry wood and a flint. He sits down by it, the others sit down beside him, and everything the night has taken comes back.
//   lays(t)          he makes one here, out of what is in his bag. False: not now, or not here. wish: the same, as soon as his hands are free
//   rests(m)         he goes to this one (marks.js) and sits down by it, or lights it when it is only wood. He stays until one of his thumbs moves, or something comes
//   told(m, seat)    one of the others has laid one down, lit it, goes to sit down by it, sits there, has got up
//   near(p, r)       something burns within r metres
// A fire: { i, x, z, how, made }. i: its name, the same on all the phones. how: 'laid' the wood is there, 'lit', 'out' the black has gone over it. made: by one of them. It burns until they leave the place.
const RAD = Math.PI / 180, SIDES = [100, 130, 75, 155, 50];                                    // degrees from the side one looks from: where he makes it, best first. One has to see his hands
const RING = [[90, 110, 70], [130, 152, 180], [46, 22, 0]], APART = 1.05;                      // the same for where he sits: beside it, behind it, before it; radians between two of them
const ROOM = 0.6, BODY = 0.26, HEAP = 0.42, OUT = 1.5;                                         // metres: free round it; round whoever sits; how large it is; and how fast it keeps the others off it
const TAKES = 1.7, DIES = 0.9, SINKS = 1.5, SMOKES = 5;                                        // seconds: until it burns high, until it is out, until nothing is left of it, until its smoke stands above it
const LIFE = [0.55, 1.35, 2.15], SHARE = 0.42, GIVES = 3.1;                                    // when what was his comes back to him, how much of it each time; and when he looks at what lies beside it
const LOUD = 0.95, LOW = 0.45, HEARD = 11, CALLED = 5.5, THUMB = 0.35, SETTLES = 24;         // SETTLES: pictures, until a body has come down to where a posture wants it
const CALLS = new Set(['line', 'load', 'dodge', 'parry', 'cast']);                             // what his right thumb can say to get him up

export class Fires {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.seats = new Map(); this.sat = this.whole = this.wish = null; this.count = 0; this.loud = 0; this.off = this.ctx.bus.on('whole', (e) => { this.whole = e; }); }
  dispose() { this.off?.(); }
  reset() { this.whole = this.wish = null; this.count = 0; }

  // Another place. What was in the one before went with it.
  enter() {
    this.list.length = 0; this.seats.clear(); this.sat = null; this.loud = 0; this.said = false;
    for (const m of this.run.marks.list) if (m.kind === 'fire') this.list.push((m.fire = { i: m.key, x: m.x, z: m.z, how: 'lit', made: false, k: 1, mark: m }));
  }
  // One by which he could sit down now, a few steps from him.
  calls(p) { return this.list.find((f) => f.how === 'lit' && f.k >= 1 && Math.hypot(p.x - f.x, p.z - f.z) < CALLED) || null; }
  near(p, r = 2.6) { return this.list.some((f) => f.how === 'lit' && Math.hypot(p.x - f.x, p.z - f.z) < r); }

  // ---- what it is made of ------------------------------------------------------------------------------------------------
  // The last piece has joined the others in his bag: he sees them come together (ui/join.js). The one who has just found it is still on his knees; whoever has bought it sees it a moment later.
  *joins() { const e = this.whole; if (!e) return; this.whole = null; const { ui, things } = this.ctx, place = things.where(e.thing); if (place && ui.joins) yield ui.joins({ of: e.of, whole: e.thing, place }); }
  *shows() { const run = this.run, waits = !this.ctx.net?.busy; run.hold(); if (waits) run.pause(); yield* this.joins(); if (waits) run.resume(); run.release(); }

  // ---- he makes one --------------------------------------------------------------------------------------------------
  lays(t) {
    const { hero, director } = this.ctx, run = this.run; if (!run.playing || run.g.paused || !hero.alive || hero.phase !== 'free') return false;
    const near = director.pressing > 0, at = near ? null : this.room(); if (!at) { run.lines.say(near ? UI.near : UI.ground, 2, 'low', 4); return false; }
    run.script(this.kindles(at, t)); return true;
  }
  // Where there is room for it, an arm's length from him: rather to the side he looks at, and never on somebody, nor in a way out.
  room() {
    const { hero: h, world, build, enemies, net } = this.ctx, { marks, rift } = this.run, side = Math.sin(h.yaw) < 0 ? -1 : 1, far = (p, x, z, r) => Math.hypot(p.x - x, p.z - z) > r;
    for (const d of SIDES) for (const s of [side, -side]) {
      const yaw = d * s * RAD, x = h.x + Math.sin(yaw) * AWAY, z = h.z + Math.cos(yaw) * AWAY;
      if (onFloor(x, z, world) && air(x, z, x, z, world, 0) > ROOM && air(h.x, h.z, x, z, world, 0) > BODY && !(rift?.depth({ x, z }) > 0.02) && build.exits.every((e) => far(e, x, z, e.r + 1)) && this.list.every((f) => far(f, x, z, 2.4))
        && marks.list.every((m) => m.done || far(m, x, z, 1.1)) && marks.laid.every((p) => far(p, x, z, 1)) && enemies.every((e) => far(e.body || e, x, z, e.alive ? 0.8 : 0.9)) && (net?.there || []).every((a) => far(a, x, z, 0.8))) return { x, z, yaw };
    }
    return null;
  }
  // He kneels, lays the wood down, strikes his flint until something takes, and sits there. t: the thing in his bag, or none: then f, the wood that is there already. Disturbed, he leaves it as it is: whoever comes back to it goes on.
  *kindles(at, t = null, f = null) {
    const { hero, things, audio } = this.ctx, b = hero.body;
    try {
      this.begins(at); if (!(yield* this.turns(at.yaw))) return;
      const m = camps(b.asset).get('camp_light').def.marks, on = () => this.still(f) && !this.wants(), from = t ? 0 : m.twigs + 0.08; let c = from;
      const until = function* (k) { yield (dt) => (c += dt) >= k || !on(); return on(); };
      b.anim.pose('camp_light', { from, loop: false, blend: 0.18 }); if (f) this.takes(f);
      if (t) {
        audio.stuff?.('cloth', { dur: 0.4, gain: 0.3 }); if (!(yield* until(0.26))) return; b.bring('log', true);
        if (!(yield* until(m.log)) || !things.lose(t)) return;                                 // until there it is still his
        f = this.puts(this.ctx.net?.busy ? `fire ${this.ctx.net.seat} ${++this.count}` : `fire ${++this.count}`, at.x, at.z); this.tells('laid', f, { x: f.x, z: f.z }); this.takes(f); b.bring(null);
        if (!(yield* until(m.log + 0.3))) return; b.bring('twigs'); if (!(yield* until(m.twigs))) return; b.bring(null); this.adds(f);
      }
      b.bring('flint'); for (const s of m.strikes) { if (!(yield* until(s))) return; if (f.how === 'laid') this.strikes(f); }
      if (!(yield* until(m.breath))) return; b.bring(null); audio.stuff?.('breath', { dur: 0.7, gain: 0.3 });
      if (!(yield* until(m.takes))) return; if (f.how === 'laid') { this.lights(f); this.ctx.bus.emit('deed', { of: 'camps' }); this.tells('lit', f, { x: f.x, z: f.z }); }
      if (!(yield* until(m.end))) return;
      yield* this.sits(f, 'camp_sit');
    } finally { this.ends(); }
  }

  // ---- what one sees of it --------------------------------------------------------------------------------------------
  // The wood is on the ground.
  puts(i, x, z) {
    const { stage, audio } = this.ctx, { marks } = this.run, f = { i, x, z, how: 'laid', made: true, k: 0, t: 0, flash: 0, in: 0, wood: stage.sprite?.('laid_wood', x, z, { alpha: 0 }) || null };
    f.light = stage.fire?.({ kind: 'camp', x, z, ...LIGHTS.camp, intensity: 0 }) || null; if (f.light) f.light.lit = 0;
    f.mark = Object.assign(marks.add('fire', f), { key: null, uid: i, asked: true, fire: f }); this.list.push(f);
    audio.stuff?.('knock', { dur: 0.16, gain: 0.5, rate: 0.72, ...this.off(f) }); stage.fx.dust({ x, y: 0.05, z: z + 0.05 }, 0.3, 4); return f;
  }
  adds(f) { const { stage, audio } = this.ctx; if (f.light) f.light.lit = 1; audio.stuff?.('snap', { dur: 0.22, gain: 0.34, rate: 1.35, ...this.off(f) }); stage.fx.dust({ x: f.x, y: 0.08, z: f.z + 0.05 }, 0.2, 2); }
  strikes(f) { const { stage, audio } = this.ctx; f.flash = 1; if (f.light) f.light.lit = 1; audio.stuff?.('strike', { dur: 0.3, gain: 0.55, rate: 0.95 + Math.random() * 0.12, ...this.off(f) }); stage.fx.sparks?.({ x: f.x, y: 0.26, z: f.z + 0.06 }, { x: 0, y: 0.7, z: 0.2 }, 7); }
  // It takes.
  lights(f) {
    const { stage, audio } = this.ctx; f.how = 'lit'; f.t = 0; f.flash = 0; if (f.light) f.light.lit = 1;
    f.flame = stage.fx.flame?.({ x: f.x, y: 0.2, z: f.z + 0.06 }, 0.15, 'camp', f.light?.index) || null; f.stain = stage.stain?.('ash', f.x, f.z, { size: 1.9, alpha: 0 }) || null;
    audio.play('fire_ignite', { gain: 0.5, rate: 0.9, ...this.off(f) }); stage.fx.embers({ x: f.x, y: 0.2, z: f.z + 0.05 }, 9); this.loud = 0;
  }
  // The black has come up over it.
  dies(f) { const { stage, audio } = this.ctx; f.how = 'out'; f.t = 0; f.mark.done = true; audio.play('light_out', { gain: 0.5, ...this.off(f) }); stage.fx.dust({ x: f.x, y: 0.3, z: f.z }, 0.5, 6); }
  off(f) { const { hero } = this.ctx; return { x: f.x - hero.x, z: f.z - hero.z }; }
  // Every picture.
  update(real) {
    const { stage, hero, audio, ui, things } = this.ctx, run = this.run, { rift } = run; let near = 1e9;
    if ((this.whole || this.wish) && run.playing && !ui.busy && !run.co.busy && !run.g.paused) { const t = this.wish; if (t) { this.wish = null; if (things.where(t)) this.lays(t); } else if (this.still()) run.script(this.shows()); }
    for (const f of this.list) {
      if (f.how === 'lit') near = Math.min(near, Math.hypot(f.x - hero.x, f.z - hero.z)); if (!f.made) continue; f.t += real; const left = f.how === 'out' ? 1 - clamp(f.t / SINKS) : 1;
      if (f.in < 1 || left < 1) { f.in = Math.min(1, f.in + real * 7); if (f.wood) { f.wood.alpha = f.in * left; if (!left) { f.wood.remove(); f.wood = null; } } }
      if (f.how !== 'out' && rift?.depth(f) > 0.05) this.dies(f);
      f.k = clamp(f.k + (f.how === 'lit' ? real / TAKES : -real / DIES)); f.flash = Math.max(0, f.flash - real * 9); const k = smooth(f.k), { light, flame } = f;
      if (light) { light.intensity = LIGHTS.camp.intensity * (f.how === 'laid' ? 0.7 * f.flash : k); if (f.how === 'out' && !f.k) light.lit = 0; }
      if (flame) { flame.size = 0.15 + 0.85 * k; if (f.how === 'out') { flame.target = 0; if (!f.k) { flame.remove(); f.flame = null; } } } f.stain?.dims?.(0.85 * Math.max(f.stained || 0, k)); f.stained = Math.max(f.stained || 0, k);
      if (f.how === 'lit' && !f.smoke && f.k >= 1) this.smokes(f, stage.fx.smoke); if (f.smoke) { f.smoke.age += real; const w = Math.floor(Math.min(1, f.smoke.age / SMOKES) * left * 14) / 14; if (w !== f.smoke.was) { f.smoke.was = w; f.smoke.k = f.smoke.to * w; stage.fx.smoke.build(stage.fx.smoke.list); } }
    }
    if (hero.body) hero.body.warm = !!this.sat; for (const a of this.ctx.net?.allies || []) if (a.body) a.body.warm = !!this.seats.get(a.seat)?.on;
    if ((this.ear = (this.ear || 0) - real) > 0 || !this.list.some((f) => f.made)) return; this.ear = 0.4;      // a fire of the place has its own sound (run.js)
    const g = this.sat ? LOUD : near > HEARD ? 0 : LOW * (1 - near / HEARD); if (Math.abs(g - this.loud) > 0.03 || (!g && this.loud)) { this.loud = g; if (g) audio.loop('fire', { gain: g, fade: 0.6 }); else audio.stop?.('fire', { fade: 1 }); }
  }
  smokes(f, smoke) { if (!smoke?.build) return; f.smoke = { x: f.x, z: f.z - 0.02, y: 0.55, w: 0.26, h: 4.2, k: 0, to: 0.34, hot: 0.3, age: 0, was: 0 }; smoke.build([...smoke.list, f.smoke]); }
  // Nobody walks through it.
  step(dt) {
    const { hero, enemies, world } = this.ctx; for (const f of this.list) if (f.made && f.how !== 'out') for (const w of [hero, ...enemies, this.run.hound?.dog]) {
      if (!w || w.alive === false || w.strings) continue; const dx = w.x - f.x, dz = w.z - f.z, d = Math.hypot(dx, dz) || 0.01, r = HEAP + (w.radius || 0.2); if (d >= r) continue; const k = Math.min(r - d, OUT * dt) / d, m = moveCircle(w.x, w.z, w.radius || 0.2, dx * k, dz * k, world, {}); w.x = m.x; w.z = m.z;
    }
  }

  // ---- he sits down -----------------------------------------------------------------------------------------------------
  *rests(m) {
    const f = m.fire, { hero } = this.ctx; if (!f || f.how === 'out') return; this.run.first.done('fire'); m.asked = true; m.away = false; const p = this.seat(f);
    if (f.how === 'laid') { const a = yawOf(hero.x - f.x, hero.z - f.z), q = p || { a }; try { this.begins(f); if (!(yield* this.goes(f, q))) return; } finally { this.ends(); } if (f.how === 'laid') { yield* this.kindles({ x: f.x, z: f.z, yaw: hero.yaw }, null, f); return; } }
    if (!p) return; try { this.begins(f); this.takes(f, p.a); if (yield* this.goes(f, p)) yield* this.sits(f, 'camp_down'); } finally { this.ends(); }
  }
  // The place he goes to is his before he is there, so that nobody else goes to it.
  takes(f, a = yawOf(this.ctx.hero.x - f.x, this.ctx.hero.z - f.z), on = false) { this.seats.set('his', { i: f.i, a, on }); this.tells(on ? 'sits' : 'goes', f, { a }); }
  // Beside it, where one sees them both; behind it, or before it, when somebody or something is there. When they are several each of them looks first at a side of his own.
  seat(f) {
    const { hero: h, world, net } = this.ctx, { rift } = this.run, own = net?.busy ? net.seat % 3 : -1, by = wrapPi(yawOf(h.x - f.x, h.z - f.z)), one = own === 0 ? -1 : own === 1 ? 1 : by < 0 ? -1 : 1, rings = own === 2 ? [RING[1], RING[0], RING[2]] : RING;
    for (const ring of rings) for (const s of [one, -one]) for (const d of ring) {
      const a = d * s * RAD, x = f.x + Math.sin(a) * AWAY, z = f.z + Math.cos(a) * AWAY; if ([...this.seats.values()].some((q) => q.i === f.i && Math.abs(wrapPi(q.a - a)) < APART) || (net?.there || []).some((p) => p.alive && Math.hypot(p.x - x, p.z - z) < 0.6)) continue;
      if (onFloor(x, z, world) && air(x, z, x, z, world, 0) > BODY && !(rift?.depth({ x, z }) > 0.02)) return { x, z, a };
    }
    return null;
  }
  // He has been sitting there since before a page went out (stayer.js). holds: what he has in his hand.
  finds(f, holds = null) { const { hero } = this.ctx, b = hero.body, p = this.seat(f); if (!p) return false; hero.place(p.x, p.z, yawOf(f.x - p.x, f.z - p.z)); hero.gaze = hero.yaw; camps(b.asset); b.anim.pose('camp_knee', { loop: true, blend: 0 }); if (holds) b.bring(holds); this.takes(f, p.a, true); this.lies(); for (let i = 0; i < SETTLES; i++) b.update(1 / 60); return true; }
  *stays(f) { try { this.begins(f); yield* this.sits(f, null); } finally { this.ends(); } }
  // There, by the shorter way round it. False: something has come between. Where he cannot go, he stays where he is.
  *goes(f, p) {
    const gen = comes(this.ctx, f, p, AWAY), on = () => this.still(f) && !this.wants(); let r = gen.next(); while (!r.done) { const y = r.value; if (typeof y === 'function') yield (dt) => y(dt) || !on(); else yield y; if (!on()) { gen.return(); this.ctx.hero.auto = null; return false; } r = gen.next(); }
    this.lies(); return Math.hypot(this.ctx.hero.x - f.x, this.ctx.hero.z - f.z) < AWAY + 0.8;
  }
  *turns(yaw) { const { hero } = this.ctx; let t = 0; hero.frees(); hero.gaze = yaw; yield (dt) => { t += dt; const s = hero.body.sheath; return !this.still() || t > 1.1 || (Math.abs(wrapPi(hero.yaw - yaw)) < 0.25 && s?.state !== 'in' && !(s?.at && s.state === 'hand')); }; this.lies(); return this.still(); }
  // What has no place on him is on the ground at his side.
  lies() { const b = this.ctx.hero.body; b.lies = !!b.weapon && !b.sheath?.away; }
  // how: the gesture that takes him to the ground, if he is not there yet. What he has lost comes back in three times, and he stays there.
  *sits(f, how) {
    const { hero, relics, wounds, magic, mind, net, director, things, audio } = this.ctx, run = this.run, { anim } = hero.body, set = camps(hero.body.asset), a = yawOf(hero.x - f.x, hero.z - f.z), sat = (this.sat = { f, t: 0 }), end = how ? set.get(how).def.marks.end : 0, on = () => this.still(f) && !this.wants(); let n = 0;
    if (how) anim.pose(how, { from: 0, loop: false, blend: 0.16, next: net?.busy && net.seat % 2 ? 'camp_knee' : 'camp_rest' }); this.takes(f, a, true); this.ear = 0; if (!f.made) this.ctx.audio.loop('fire', { gain: LOUD, fade: 1.5 });
    yield (dt) => (sat.t += dt) > end || !this.still(f); if (!this.still(f)) return; sat.t = 0;
    wounds.rest(); if (things.mends()) audio.stuff?.('strike', { dur: 0.5, gain: 0.3, rate: 0.7 }); if (!f.known) { f.known = true; this.ctx.bus.emit('deed', { of: 'fires' }); magic.mend(); mind.rests(); run.lines.fire(); }                     // the first time it gives back everything
    yield (dt) => { sat.t += dt; if (n < LIFE.length && sat.t > LIFE[n]) { n++; if (hero.light < relics.maxLight - 0.005) { run.g.juice.souls({ x: f.x, z: f.z }, SHARE, 5); this.ctx.stage.fx.embers({ x: f.x, y: 0.4, z: f.z }, 5); } } return sat.t > GIVES || !on(); };
    if (on() && !f.made && !f.given && run.marks.reaches(f.i)) { f.given = true; yield 0.05; if (run.marks.has(f.i)) { run.marks.empties(f.i); yield* run.marks.offers(offer(run, 1, { weapon: 0.35 }), f); this.looks(f); this.rested = false; this.lies(); } }
    yield () => !on();
    if (!hero.alive || hero.phase !== 'free') return; const up = set.get('camp_up').def.marks.end, fast = director.pressing > 0; let t = 0; this.sat = null; hero.gaze = null; anim.pose('camp_up', { from: 0, loop: false, blend: 0.16, ends: true, rate: fast ? 1.5 : 1 });
    yield (dt) => { t += dt * (fast ? 1.5 : 1); if (t > 0.18) hero.body.lies = false; return t > up - 0.06 || !hero.alive || hero.phase !== 'free'; };
  }

  // ---- him ----------------------------------------------------------------------------------------------------------------
  begins(at) { const { hero } = this.ctx; this.run.hold(); this.rested = false; this.called = false; this.looks(at); hero.auto = null; }
  looks(at) { const { hero } = this.ctx; this.run.look(at.x * 0.62 + hero.x * 0.38, at.z * 0.62 + hero.z * 0.38 - 0.15, 1, 1.6); }
  // Nothing has happened to him, or to it. Somebody who is after him, but far away or unable to come, does not keep him from his fire.
  still(f = null) { const { hero, director } = this.ctx; return hero.alive && hero.phase === 'free' && director.pressing === 0 && (!f || f.how !== 'out'); }
  // A thumb that was there before says nothing until it has been lifted once.
  wants() { const { move } = this.ctx.input, on = Math.hypot(move.x, move.y) > THUMB; if (!on) this.rested = true; return this.called || (on && this.rested); }
  hears(e) { if (CALLS.has(e.type)) this.called = true; }
  // On his feet again, whatever happened: he has everything back in his hands.
  ends() {
    const { hero, audio } = this.ctx, run = this.run, b = hero.body, { still } = b.anim; if (this.seats.delete('his')) this.tells('up'); if (this.sat && !this.sat.f.made) audio.loop('fire', { gain: LOW, fade: 2 }); this.sat = null; this.ear = 0;
    b.bring(null); b.lies = false; hero.gaze = null; hero.auto = null; if (run.leaving || run.fallen || !hero.alive) return; if (still && /^camp_(?!up)/.test(still.name)) b.anim.pose(null, { blend: 0.2 }); run.look(null); run.release();
  }

  // ---- the others ----------------------------------------------------------------------------------------------------------
  tells(how, f = null, o = {}, seat) { const { net } = this.ctx; if (net?.busy) net.say('fire', { how, i: f?.i, ...o }, seat); }
  told({ how, i, x, z, a }, seat) {
    if (how === 'up') { this.seats.delete(seat); return; } if (how === 'sits' || how === 'goes') { this.seats.set(seat, { i, a, on: how === 'sits' }); return; }
    const f = this.list.find((q) => q.i === i) || this.puts(i, x, z); if (how !== 'lit' || f.how !== 'laid') return;
    this.lights(f); const { hero } = this.ctx; if (hero.alive && !this.said && Math.hypot(f.x - hero.x, f.z - hero.z) > 4) { this.said = true; this.run.lines.say(PARTY.fire, 2.6, 'low', 3); }
  }
  gone(seat) { this.seats.delete(seat); }
  // Whoever has just come in.
  welcomes(seat) { for (const f of this.list) if (f.made && f.how !== 'out') this.tells(f.how, f, { x: f.x, z: f.z }, seat); const s = this.seats.get('his'); if (s) this.tells(s.on ? 'sits' : 'goes', s, { a: s.a }, seat); }
}
