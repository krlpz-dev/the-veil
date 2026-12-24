import { clamp, wrapPi } from '../core/mathx.js';
import { air, moveCircle, nearestFloor } from '../world/collide.js';
import { near, road } from './someone.js';

// The dog of a dead man (strangers.js). He follows whoever went down on a knee in front of him, for the rest of that life: along his steps, a little behind, beside him when he stops, lying near him by a fire.
// He hears what is there before anybody sees it: he stops, turns towards it and growls, once for each pack, and once when somebody is about to come from behind (hunt.js).
// Nobody means him, and he is in nobody's way. In a fight he stays behind whoever he follows and shows his teeth. Where the last one waits he does not go in.
// When they are several each phone makes him walk by itself: all of them know whom he follows.
//   mine      it is this one he follows                    seat     otherwise: which of the others
//   enter(b)  another place. He comes in behind             joins(dog, seat)   he has got up, and goes with him
//   flees(dog)  somebody has struck the dead man he was lying on
//   update(dt)  every picture, in the time of the game
const { abs, atan2, cos, hypot, max, min, sin } = Math;
const SIZE = 0.2, NEAR = 1.15, FAR = 2.2, APART = 0.56, LOST = 15;                 // metres: how wide he is; how far behind he stays, from where he begins to run; how close he comes to a man; farther than that he has lost him, and is somewhere behind him
const WALKS = 1.3, RUNS = 3.2, TURNS = 4.2, STEP = 0.22;                           // metres and radians a second; metres between two marks of a trail
const AWAY = 0.55, BESIDE = [[0.8, 0.1], [1.1, 0.2], [0.7, 0.75], [0, 1.1]], SITS = 2.1, LIES = 13, WARM = [2.5, 7];                 // how far to the side of these marks he goes; where he waits, to the side and behind; seconds until he sits down, until he lies down; by a fire: until he lies down, until he sleeps
const HEARS = 11, ASLEEP = 8.5, SOUTH = 13, GROWLS = 1.9, AGAIN = 2.6;             // metres: from there he hears who is awake, who sleeps; seconds before they come from behind; how long he stands there and growls; between two of these
const FOES = 8.5, KEEPS = 2.5, BACK = 2.5;                                         // metres: in a fight; what he keeps between them and him; how far behind the other one he is
const SHOWS = 1.1, OUT = 7.5;                                                      // seconds he shows his teeth before he runs away; metres: from there nobody looks for him
const dist = (a, b) => hypot(a.x - b.x, a.z - b.z), sound = (p, h) => ({ x: p.x - h.x, z: p.z - h.z });

export class Hound {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.dog = null; this.reset(); }
  reset() { this.dog?.dispose(); this.dog = null; this.with = false; this.seat = null; this.trail = []; this.settles(); this.lost?.dog.dispose(); this.lost = null; }
  dispose() { this.reset(); }
  settles() { this.v = 0; this.still = 0; this.runs = false; this.side = 1; this.turn = 6; this.stuck = 0; this.quiet = 0; this.t = 0; this.fights = 0; this.to = null; this.grief = 0; this.wary = 0; this.south = false; this.waits = false; this.listens = 0.8; this.told = new WeakSet(); }
  get mine() { return this.with && this.seat === null; }

  // Whom he follows: whoever knelt down, or the nearest of the others when that one is not there.
  get master() {
    const { hero, net } = this.ctx, a = this.seat === null ? null : net?.ally?.(this.seat); if (this.seat === null || !net?.busy) return hero; if (a?.here && !a.waking) return a;
    return [hero, ...net.there].filter((h) => h.alive).sort((p, q) => dist(p, this.dog || hero) - dist(q, this.dog || hero))[0] || hero;
  }

  // ---- he comes with him ---------------------------------------------------------------------------------------------
  // dog: the one that was lying there, if it is here. seat: of the one who has him, when it is somebody else: he says so himself, without a dog, to whoever comes in later.
  joins(dog, seat = null) {
    if (this.with) { if (dog) { if (dog !== this.dog) dog.dispose(); } else if (this.seat !== null && seat !== null) this.seat = seat; return; } this.with = true; this.ctx.bus.emit('deed', { of: 'dog' }); this.seat = seat ?? null; this.settles(); this.dog = dog || null; if (dog) { this.comes = 0; this.trail = []; } else if (this.ctx.build) this.enter(this.ctx.build);
  }
  // Behind him, on the way he came by.
  enter(build) {
    this.lost?.dog.dispose(); this.lost = null; if (!this.with) return; const { ctx } = this, h = this.master, e = build.entry, s = sin(e.yaw), c = cos(e.yaw), p = nearestFloor(h.x - s * 1.5 - c * 0.45, h.z - c * 1.5 + s * 0.45, ctx.world, SIZE, {});
    this.settles(); this.comes = -1; this.dog ||= ctx.makeDog(); this.dog.paws.ground = null; this.dog.paws.look = null; this.dog.place(p.x, p.z, e.yaw, 'stand'); this.trail = [[h.x, h.z]]; this.waits = build.kind === 'boss'; this.dog.update(1 / 60);
  }

  // ---- every picture ----------------------------------------------------------------------------------------------------
  update(dt) {
    if (this.lost && dt > 0) this.away(dt); const { dog, ctx } = this; if (!this.with || !dog || dt <= 0) return; const h = this.master; this.t += dt; this.quiet -= dt; this.wary -= dt;
    if (dog.paws.ground && dist(dog, this.run.meets.at || dog) > 1) dog.paws.ground = null;
    this.follows(h, dt); if (h.alive) this.grief = 0; const foe = this.foe(h);
    if (this.comes >= 0) this.rises(h, dt);
    else if (!h.alive) this.grieves(h, dt);
    else if (this.waits) this.stays(h, dt);
    else if (foe) this.fight(h, foe, dt);
    else if (this.to) this.warns(h, dt);
    else { if (this.fights > 0 && (this.fights -= dt) <= 0) { this.holds('stand'); dog.shakes(); this.says('shake', 0.9, 0.22); } if ((this.listens -= dt) <= 0) { this.listens = 0.25; this.hears(h); } this.walks(h, dt); }
    this.apart(dt); dog.update(dt);
  }

  // Where the other one has been: a mark at every step.
  follows(h, dt) {
    const l = this.trail, last = l[l.length - 1]; if (!last || hypot(h.x - last[0], h.z - last[1]) > STEP) l.push([h.x, h.z]); if (l.length > 120) l.shift();
    const v = dt > 0 && this.was ? hypot(h.x - this.was.x, h.z - this.was.z) / dt : 0; (this.was ||= {}).x = h.x; this.was.z = h.z; this.pace = (this.pace || 0) + (v - (this.pace || 0)) * min(1, dt * 8); this.still = this.pace < 0.25 ? this.still + dt : 0;
  }
  // Along these marks: the next one, and how much of the way is left.
  next(h) {
    const { trail: l, dog } = this; if (dist(h, dog) < 1.6) l.length = 0; while (l.length && hypot(l[0][0] - dog.x, l[0][1] - dog.z) < 0.42) l.shift(); if (l.length > 1) { let k = 0; for (let i = 1; i < l.length; i++) if (hypot(l[i][0] - dog.x, l[i][1] - dog.z) < hypot(l[k][0] - dog.x, l[k][1] - dog.z)) k = i; if (k) l.splice(0, k); }
    let left = 0, x = dog.x, z = dog.z; for (const [a, b] of l) { left += hypot(a - x, b - z); x = a; z = b; } left += hypot(h.x - x, h.z - z); return { x: l[0]?.[0] ?? h.x, z: l[0]?.[1] ?? h.z, left };
  }
  // That way, no faster than that. face: he goes on looking there.
  goes(x, z, speed, dt, face = null) {
    const { dog, ctx } = this, dx = x - dog.x, dz = z - dog.z, d = hypot(dx, dz), want = face ?? (d > 0.05 ? atan2(dx, dz) : dog.yaw), turn = wrapPi(want - dog.yaw); dog.yaw = wrapPi(dog.yaw + clamp(turn, -TURNS * dt, TURNS * dt));
    const up = dog.paws.now.h > 0.5 && dog.paws.now.c > 0.48, go = up ? min(speed, d * 3.5) * (face === null ? max(0, cos(turn)) ** 1.4 : 1) : 0; this.v += (go - this.v) * min(1, dt * 5.5); if (this.v < 0.01) return d;
    const a = face === null ? dog.yaw : atan2(dx, dz), m = moveCircle(dog.x, dog.z, SIZE, sin(a) * this.v * dt, cos(a) * this.v * dt, ctx.world), real = hypot(m.x - dog.x, m.z - dog.z) / dt; dog.x = m.x; dog.z = m.z;
    this.stuck = this.v > 0.3 && real < this.v * 0.35 ? this.stuck + dt : max(0, this.stuck - dt * 2); return d;
  }
  // He does not stand on their feet.
  apart(dt) {
    const { ctx, dog } = this; for (const h of [ctx.hero, ...(ctx.net?.busy ? ctx.net.there : [])]) { if (!h.alive) continue; const dx = dog.x - h.x, dz = dog.z - h.z, d = hypot(dx, dz) || 0.01; if (d >= APART) continue; const k = min(APART - d, 1.7 * dt) / d, m = moveCircle(dog.x, dog.z, SIZE, dx * k, dz * k, ctx.world); dog.x = m.x; dog.z = m.z; }
  }
  holds(as, slow) { this.dog.holds(as, slow); }
  says(what, dur, gain, rate = 1, dog = this.dog) { const { audio, hero: h } = this.ctx; audio?.stuff?.(what, { dur, gain: gain * clamp(1.25 - dist(dog, h) / 14), rate: rate * (0.96 + Math.random() * 0.08), ...sound(dog, h) }); }

  // ---- when nothing is there ----------------------------------------------------------------------------------------------
  walks(h, dt) {
    const { dog } = this, { left, x, z } = this.next(h), camp = this.ctx.build.kind === 'feu' || !!this.run.fires?.near(h), low = this.wary > 0 ? 'wary' : 'stand';
    if (left > LOST && !this.ctx.director?.visible?.(dog)) { const p = nearestFloor(h.x, h.z + 9, this.ctx.world, SIZE, {}); if (!this.ctx.director.visible(p)) { dog.place(p.x, p.z, atan2(h.x - p.x, h.z - p.z), 'stand'); this.trail = [[h.x, h.z]]; return; } }
    if (this.still < 0.9 || left > 3.2) {                                          // he goes on
      this.spot = null; dog.look(null); this.runs = left > (this.runs ? NEAR : FAR); if (dog.paws.hold !== low && (left > NEAR || dog.paws.hold === 'stand')) this.holds(low); const p = this.aside(x, z, left, dt); this.goes(p.x, p.z, this.runs ? clamp(1 + (left - 1) * 1.15, 1.95, RUNS) : clamp((left - 0.95) * 1.7, 0, WALKS), dt); return;
    }
    this.runs = false; if (!this.spot) this.stuck = 0; let s = (this.spot ||= this.beside(h)); if (this.stuck > 0.4) { this.stuck = 0; s = this.spot = this.here(h); } const d = this.goes(s.x, s.z, 1.15, dt, dist(s, dog) < 0.2 ? s.yaw : null), there = d < 0.14, [lies, sleeps] = camp ? WARM : [LIES, 60];
    if (!there) { if (dog.paws.hold !== low) this.holds(low); return; }
    const as = this.wary > 0 ? 'wary' : this.still > sleeps ? 'rest' : this.still > lies ? 'lie' : this.still > SITS ? 'sit' : 'stand'; if (dog.paws.hold !== as) { this.holds(as, as === 'lie' || as === 'rest' ? 1.3 : 1); if (as === 'lie' && camp) this.says('sigh', 0.9, 0.2); }
    const t = this.still % 9; dog.look(as === 'rest' || as === 'wary' ? null : t < 4.2 ? { x: h.x, y: h.body?.anim?.still ? 1 : 1.5, z: h.z } : null); dog.paws.wag = as === 'sit' && t < 2.6 ? 0.35 : 0;
  }
  // Not on his heels: to one side, and now and then he crosses to the other.
  aside(x, z, left, dt) {
    const { dog, ctx } = this, dx = x - dog.x, dz = z - dog.z, l = hypot(dx, dz); if ((this.turn -= dt) < 0) { this.turn = 7 + Math.random() * 9; this.side = -this.side; } if (this.stuck > 0.3) { this.stuck = 0; this.side = -this.side; this.turn = 7; this.close = 1.5; } if ((this.close = (this.close || 0) - dt) > 0 || l < 0.05 || left > 6) return { x, z };
    const p = { x: x - (dz / l) * AWAY * this.side, z: z + (dx / l) * AWAY * this.side }; return air(dog.x, dog.z, p.x, p.z, ctx.world, 0) > SIZE + 0.02 ? p : { x, z };
  }
  here(h) { const { dog } = this; return { x: dog.x, z: dog.z, yaw: atan2(h.x - dog.x, h.z - dog.z) }; }
  // Near him, where he can go straight, and turned towards him: on the side that is nearer, and rather where one sees him from the side.
  beside(h) {
    const { dog, ctx } = this, s = sin(h.yaw), c = cos(h.yaw), first = (dog.x - h.x) * c - (dog.z - h.z) * s >= 0 ? 1 : -1; let best = null, most = 0;
    for (const k of [first, -first]) for (const [out, back] of BESIDE) {
      const x = c * out * k - s * back, z = -s * out * k - c * back, good = abs(x) / hypot(x, z) + (k === first ? 0.25 : 0); if (good > most + 0.02 && air(dog.x, dog.z, h.x + x, h.z + z, ctx.world, 0) > SIZE + 0.03) { most = good; best = [x, z]; }
    }
    if (!best) return this.here(h); const at = atan2(-best[0], -best[1]); return { x: h.x + best[0], z: h.z + best[1], yaw: wrapPi(at + wrapPi(h.yaw - at) * 0.2) };
  }

  // ---- what he hears --------------------------------------------------------------------------------------------------------
  hears(h) {
    const { enemies, director, build } = this.ctx, { hunt } = this.run, { told } = this; if (this.quiet > 0) return; let best = null, bd = 1e9;
    const all = [...enemies.filter((e) => e.alive && !e.aware && !e.still), ...(director?.later || []).filter((s) => Number.isFinite(s.x))];
    for (const e of all) { const d = dist(e, h), sleeps = e.asleep || e.trigger === 'later'; if (d < (sleeps ? ASLEEP : HEARS)) { this.wary = max(this.wary, 0.6); if (d < bd && !told.has(e)) { bd = d; best = e; } } }
    if (best) { for (const e of all) if (e === best || (best.group !== undefined && e.group === best.group) || dist(e, best) < 4) told.add(e); this.turns(best); return; }
    // whoever is sent after him comes by the way he came
    if (hunt.state === 'wait' && hunt.left < SOUTH && !this.south && !/^(feu|boss|depart)$/.test(build.kind)) { this.south = true; this.turns(hunt.behind()); } else if (hunt.state === 'on') this.south = false;
    else if (hunt.state === 'sign' || hunt.state === 'come') { const p = hunt.behind(); this.wary = 1; if (this.spot) this.spot.yaw = atan2(p.x - this.dog.x, p.z - this.dog.z); }
  }
  turns(p) { this.to = { x: p.x, z: p.z, t: 0 }; this.wary = 2.5; }
  // He stands there, turned towards it.
  warns(h, dt) {
    const { dog, to } = this, off = wrapPi(atan2(to.x - dog.x, to.z - dog.z) - dog.yaw), was = to.t; to.t += dt; this.v *= 1 - min(1, dt * 9); this.still = min(this.still, 1); dog.yaw = wrapPi(dog.yaw + clamp(off, -TURNS * dt, TURNS * dt)); dog.look({ x: to.x, y: 1, z: to.z }); dog.paws.wag = 0;
    if (dog.paws.hold !== 'growl') this.holds('growl', 0.7); dog.paws.tremble = clamp(to.t * 3); if (was < 0.22 && to.t >= 0.22) this.says('growl', 1.6, 0.62);
    if (to.t > GROWLS) { this.to = null; this.quiet = AGAIN; dog.paws.tremble = 0; dog.look(null); }
  }

  // ---- in a fight -------------------------------------------------------------------------------------------------------------
  foe(h) { let best = null, bd = FOES; for (const e of this.ctx.enemies) if (e.alive && e.aware && !e.still) { const d = min(dist(e, h), dist(e, this.dog)); if (d < bd) { bd = d; best = e; } } return best; }
  fight(h, foe, dt) {
    const { dog } = this, d = dist(foe, dog), l = dist(foe, h) || 1, ux = (h.x - foe.x) / l, uz = (h.z - foe.z) / l, yaw = atan2(foe.x - dog.x, foe.z - dog.z), new_ = this.fights <= 0; this.told.add(foe); this.to = null; this.fights = 1.4; this.wary = 1; this.spot = null; this.still = 0; dog.paws.wag = 0; dog.look({ x: foe.x, y: 1, z: foe.z });
    if (new_) { this.moves = false; this.says('bark', 0.42, 0.5); this.next_ = 2 + Math.random() * 2; } else if ((this.next_ -= dt) <= 0) { this.next_ = 3.5 + Math.random() * 3.5; this.says(Math.random() < 0.35 ? 'bark' : 'growl', 0.5 + Math.random() * 0.7, 0.36); }
    const x = h.x + ux * BACK, z = h.z + uz * BACK, off = hypot(x - dog.x, z - dog.z); this.moves = off > (this.moves ? 0.45 : 1.5) || d < KEEPS; const as = this.moves ? 'wary' : 'growl'; if (dog.paws.hold !== as) this.holds(as, 0.6); dog.paws.tremble = this.moves ? 0 : 0.6;
    if (this.moves) this.goes(x, z, d < KEEPS ? RUNS : 1.8, dt, d > KEEPS && off < 2.2 ? yaw : null); else { this.v = 0; dog.yaw = wrapPi(dog.yaw + clamp(wrapPi(yaw - dog.yaw), -TURNS * dt, TURNS * dt)); }
  }

  // ---- what is left -------------------------------------------------------------------------------------------------------------
  // He gets up from where he was lying, comes to the one who is on his knee, and shakes himself.
  rises(h, dt) {
    const { dog } = this, was = this.comes, t = (this.comes += dt); if (was === 0) { this.holds('stand', 1.15); this.says('whine', 0.7, 0.3); } if (t < 0.75) return;
    const under = moveCircle(dog.x, dog.z, 0.1, 0, 0, this.ctx.world).solid; if (under) under.off = true; const s = (this.spot ||= this.beside(h)), d = this.goes(s.x, s.z, 1.1, dt, dist(s, dog) < 0.2 ? s.yaw : null); if (under) under.off = false; // the dead man is in nobody's way but the others'
    if (d > 0.16 && t < 5) return; if (!this.shook) { this.shook = true; dog.shakes(); this.says('shake', 0.9, 0.3); this.at = t; return; } if (t > this.at + 1.05) { this.comes = -1; this.shook = false; this.still = 1; }
  }
  // Something is in there that he knows. He sits down where the way begins, and does not go farther.
  stays(h, dt) { const { dog } = this, e = this.ctx.build.entry; if (this.t > 3 && this.ctx.director?.cleared && !this.ctx.enemies.some((q) => q.alive)) { this.waits = false; return; } if (this.t < 1.6) { this.goes(h.x, h.z, WALKS, dt); return; } this.v *= 1 - min(1, dt * 6); if (dog.paws.hold !== 'sit') { this.holds('sit'); this.says('whine', 1, 0.4); } dog.look(dist(h, e) < 9 ? { x: h.x, y: 1.5, z: h.z } : null); }
  // He turns towards whoever has done it, then he runs along the way, on the side where nobody is.
  flees(dog) { this.lost?.dog.dispose(); this.lost = { dog, t: 0, v: 0, l: null, i: 0, k: 0 }; dog.paws.push = 0; dog.paws.ground = null; dog.holds('growl', 0.7); this.says('growl', 1.1, 0.6, 1, dog); }
  away(dt) {
    const { lost: o, ctx } = this, { dog } = o, { hero, net, build, world } = ctx, was = o.t; o.t += dt; dog.paws.tremble = o.t < SHOWS ? 0.8 : 0;
    if (o.t < SHOWS) { dog.look({ x: hero.x, y: 1.2, z: hero.z }); const off = wrapPi(atan2(hero.x - dog.x, hero.z - dog.z) - dog.yaw); dog.yaw = wrapPi(dog.yaw + clamp(off, -2.4 * dt, 2.4 * dt)); }
    else {
      if (was < SHOWS) { dog.look(null); dog.holds('wary', 0.5); this.says('bark', 0.42, 0.45, 1, dog); o.l = road(build, dog); o.i = o.l.indexOf(near(o.l, dog)); const a = o.l[max(0, o.i - 2)], b = o.l[min(o.l.length - 1, o.i + 2)], d = (p) => hypot(p[0] - hero.x, p[1] - hero.z); o.by = d(b) >= d(a) ? 1 : -1; }
      while (o.l[o.i + o.by] && hypot(o.l[o.i][0] - dog.x, o.l[o.i][1] - dog.z) < 0.8) o.i += o.by; const [x, z] = o.l[o.i], turn = wrapPi(atan2(x - dog.x, z - dog.z) - dog.yaw); dog.yaw = wrapPi(dog.yaw + clamp(turn, -6 * dt, 6 * dt)); o.v += (RUNS * 1.15 * max(0.12, cos(turn)) - o.v) * min(1, dt * 5);
      const m = moveCircle(dog.x, dog.z, SIZE, sin(dog.yaw) * o.v * dt, cos(dog.yaw) * o.v * dt, world); dog.x = m.x; dog.z = m.z; if (min(...[hero, ...(net?.there || [])].map((h) => dist(h, dog))) > OUT || o.t > 9 || o.k) dog.fade(1 - (o.k += dt / 0.9));
    }
    dog.update(dt); if (o.k >= 1) { dog.dispose(); this.lost = null; }
  }
  // He goes to him, smells him, and lies down against him.
  grieves(h, dt) {
    const { dog } = this, b = h.body?.pos, x = b?.[0] ?? h.x, z = b?.[2] ?? h.z; this.to = null; dog.paws.tremble = 0; dog.paws.wag = 0; dog.look(null); const d = hypot(x - dog.x, z - dog.z);
    if (this.grief === 0 && d > 0.72) { if (dog.paws.hold !== 'stand') this.holds('stand'); this.goes(x, z, d > 3 ? 2.2 : 1, dt); return; } const was = this.grief; this.grief += dt; this.v = 0; const off = wrapPi(atan2(x - dog.x, z - dog.z) + (this.grief > 2 ? 0.7 : 0) - dog.yaw); dog.yaw = wrapPi(dog.yaw + clamp(off, -1.6 * dt, 1.6 * dt));
    if (was === 0) this.holds('sniff'); if (was < 1.9 && this.grief >= 1.9) this.says('whine', 1, 0.42, 0.9); if (was < 2.3 && this.grief >= 2.3) this.holds('rest', 1.4);
  }
}
