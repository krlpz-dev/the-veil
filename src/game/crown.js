import { inward } from './edges.js';
import { clamp, lerp, yawOf } from '../core/mathx.js';
import { nearestFloor } from '../world/collide.js';
import { standing } from '../gfx/small.js';
import { kneels, rises } from './reach.js';
import { thing } from './things.js';

// The gold circle, in the court (scenes.cour.js: trone). They stand in front of an empty throne and look at what lies on it. Whoever walks through the hall and leaves it there is nobody to them.
//   rests   it lies on the throne, and none of them moves
//   held    one of those who play has it in his left hand: all of them want him. seat: which one
//   down    it is on the ground, for whoever comes first
//   won     none of them is left, and whoever had it keeps it
//   borne   one of them has it, and the others want him. He would like to put it back where it was. nid: which one
// It belongs to whoever goes out of there with it, or to whoever has it when none of them is left.
// When there are several of them each phone decides for those it moves, and says it. n: how many times it has changed hands. Of two things said at once, the one of whoever sits first is true.
export const GOLD = 'cercle_or';
const WAKES = [0.2, 0.75], NEAR = 0.72, FAR = 4.6, AIR = 0.5, HANDS = 0.32;          // seconds until each of them turns round; metres from which it is picked up; how far it is thrown at most; seconds in the air, and for them seconds bent over it
const SPARES = 0.42;                                                                 // of their strength, against one another: they tear it out of each other's hands, and it lasts
const TELLS = 3.6;                                                                   // seconds during which he is told that he can throw it
const BESIDE = 2.1, JOSTLE = 1.5, BLOWS = 0.7;                                       // metres: from where whoever has it turns against one of them; how near it two of them come to blows, and how often, times a second
const SEAT = [0.24, 0.86, 0.42], BIG = 2.5, GLINT = 1.15;                                           // where the seat is, from the foot of the throne: to its side, up, towards us; how much larger than in the hand it is when it lies somewhere, seconds from one gleam to the next
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export class Crown {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.ctx.crown = this; this.owes = false; this.clear(); }
  dispose() { this.clear(); }
  reset() { this.owes = this.gives = false; this.clear(); }
  clear() { this.hides(); this.carried(null); this.state = 'none'; this.at = this.mark = null; this.n = 0; this.by = this.seat = 0; this.nid = 0; this.t = 0; this.gleam = 0; this.spot = { x: 0, z: 0, alive: true }; }
  get me() { const { net } = this.ctx; return net?.busy ? net.seat : 0; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  get mine() { return this.state === 'held' && this.seat === this.me; }
  get court() { return this.ctx.enemies.filter((e) => e.spawn.court && e.alive); }
  get bearer() { return this.state === 'borne' ? this.ctx.enemies.find((e) => e.nid === this.nid) : null; }
  ally(seat) { return this.ctx.net?.there?.find((a) => a.seat === seat) || null; }

  enter(build) {
    this.clear(); if (this.owes) { this.owes = false; this.gives = true; } const at = build.marks?.crown; if (!at) return; this.at = at; this.state = 'rests'; Object.assign(this.spot, at.to); this.mark = Object.assign(this.run.marks.add('crown', at.to), { uid: 'crown' }); this.seats();
  }
  // He goes, and it is still in his hand.
  leaves() { if (this.mine) this.owes = true; }

  // ---- what one sees of it --------------------------------------------------------------------------------------------
  hides() { this.mesh?.removeFromParent(); this.mesh = null; }
  lies(x, y, z) {
    const { hero, stage } = this.ctx, by = hero.body?.weapons?.small; if (!by?.material || !stage.scene) return; if (!this.mesh) stage.scene.add((this.mesh = standing(by, 'circlet', { x, y, z, k: BIG }))); const m = this.mesh.matrix.elements; m[12] = x; m[13] = y; m[14] = z; this.mesh.matrixWorld.copy(this.mesh.matrix);
  }
  seats() { const { x, z, side } = this.at; this.lies(x + SEAT[0] * side, SEAT[1], z + SEAT[2]); }
  // In whose left hand it is now.
  carried(who) { if (this.hand === who) { if (who?.body && !who.body.small && (who !== this.ctx.hero || who.phase === 'free')) who.body.bring?.('circlet'); return; } this.hand?.body?.bring?.(null); this.hand = who; who?.body?.bring?.('circlet'); }
  get holder() { return this.state === 'held' ? (this.mine ? this.ctx.hero : this.ally(this.seat)) : this.bearer; }

  // ---- whose it is ----------------------------------------------------------------------------------------------------
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('crown', m, seat); }
  now() { const { n, by, state: s, seat, nid, spot: { x, z } } = this; return { n, by, s, seat, nid, x: +x.toFixed(2), z: +z.toFixed(2) }; }
  // Something has happened to it, here. o: seat, nid, x, z
  turns(state, o = {}) { this.n++; this.by = this.me; this.becomes(state, o); this.say(this.now()); }
  told(m) { if (this.state === 'none' || m.n < this.n || (m.n === this.n && m.by >= this.by)) return; this.n = m.n; this.by = m.by; this.becomes(m.s, m); }
  welcomes(seat) { if (this.state !== 'none' && this.n && this.leads) this.say(this.now(), seat); }
  becomes(state, { seat = 0, nid = 0, x = this.spot.x, z = this.spot.z, from = null }) {
    const { audio } = this.ctx; this.state = state; this.seat = seat; this.nid = nid; this.spot.x = x; this.spot.z = z; this.t = 0; this.from = from; this.mark.done = state !== 'rests'; this.carried(this.holder);
    if (state === 'rests') { this.mark.away = false; this.seats(); this.calms(); } else if (state === 'down') this.lies(from?.x ?? x, from ? 1.1 : 0.05, from?.z ?? z); else this.hides();
    if (state !== 'down' && state !== 'won') audio.stuff?.('jewel', { dur: 0.3, gain: 0.2, rate: 2.3, ...this.ear(this.holder || this.at) }); else if (!from) this.rings();
  }
  ear(p) { const { director } = this.ctx; return director.from ? director.from(p) : {}; }
  // Gold on stone.
  rings() { const { audio, stage } = this.ctx, { x, z } = this.spot; audio.stuff?.('jewel', { dur: 0.3, gain: 0.5, rate: 2.7, ...this.ear(this.spot) }); stage.fx.sparks?.({ x, y: 0.06, z }, 3); }
  // It is back where it was, and so are they.
  calms() { for (const e of this.court) { e.aware = false; e.suspicion = 0; e.sore = 0; e.quarry = null; e.eyesTo = 0; e.guard = false; } }

  // ---- him ------------------------------------------------------------------------------------------------------------
  // He is in front of the throne, and has stopped.
  *takes(m) {
    const { run, at } = this, { hero, bus } = this.ctx, still = () => hero.alive && hero.phase === 'free' && this.state === 'rests'; let t = 0; if (this.state !== 'rests') return;
    run.hold(); hero.gaze = yawOf(at.x - hero.x, at.z - hero.z); kneels(hero); yield (dt) => (t += dt) > HANDS || !still(); const got = still(); if (got) { this.turns('held', { seat: this.me }); bus.emit('deed', { of: 'crown' }); }
    hero.gaze = null; rises(hero); yield 0.05; run.release(); m.away = false; if (got) { this.tells = TELLS; this.ctx.ui.hint?.('crown'); }
  }
  // Out of his hands, among those who want it. False: he does not have it.
  throws() {
    const { hero, world, director, audio } = this.ctx; if (!this.mine || !hero.alive || !this.run.playing) return false; const l = this.court.filter((e) => e.aware), far = l.filter((e) => dist(e, hero) > 1.2), of = far.length ? far : l; let x = Math.sin(hero.yaw), z = Math.cos(hero.yaw), n = FAR;
    if (of.length) { x = z = 0; for (const e of of) { const d = dist(e, hero) || 1, w = 1 / (1 + d * 0.25); x += ((e.x - hero.x) / d) * w; z += ((e.z - hero.z) / d) * w; } const k = Math.hypot(x, z); if (k < 0.15) { x = of[0].x - hero.x; z = of[0].z - hero.z; } const s = Math.hypot(x, z) || 1; x /= s; z /= s; n = clamp(Math.max(...of.map((e) => (e.x - hero.x) * x + (e.z - hero.z) * z)), 2.8, FAR); }
    const m = director.kit.moveCircle(hero.x, hero.z, 0.3, x * n, z * n, world, {}), p = inward(this.ctx, nearestFloor(m.x, m.z, world, 0.4, {})); this.turns('down', { x: p.x, z: p.z, from: { x: hero.x, z: hero.z } }); audio.play?.('swing_light', { gain: 0.5, rate: 1.4 }); return true;
  }

  // ---- them -----------------------------------------------------------------------------------------------------------
  // What one of them does at this step, when it has something to do with it. True: that was all.
  moves(b, dt) {
    const { e } = b, { hero } = this.ctx; e.spares = SPARES; if (this.state === 'none' || this.state === 'won') return false; if (!e.aware) { if (this.state !== 'rests' && !b.called) { b.called = true; this.ctx.director.rouse(e, lerp(...WAKES, e.rng.next())); } this.stands(b, dt); return true; } b.called = false; if (this.state === 'rests' || b.state === 'crawl' || b.state === 'frenzy' || (e.sore > e.now && hero.alive)) { e.quarry = null; return false; }
    if (this.state === 'held') { e.quarry = this.mine ? null : this.ally(this.seat); return false; } const own = this.bearer === e, all = this.court;
    if (this.state === 'borne' && !own) { e.quarry = this.bearer?.alive ? this.bearer : null; return !e.quarry; }
    if (own) { let near = null, d = BESIDE; for (const o of all) if (o !== e && dist(o, e) < d) { d = dist(o, e); near = o; } e.quarry = near; if (near || all.length < 2) return false; if (this.goes(b, this.at.to, dt, 0.8) < 0.5) this.turns('rests', this.at.to); return true; }
    // on the ground: straight to it, and whoever is there first is in the way of the others
    const { spot } = this, d = dist(e, spot); e.quarry = null; if (this.t < AIR * 0.6) { e.stop(); e.turnTo(yawOf(spot.x - e.x, spot.z - e.z)); return true; }
    if (d < JOSTLE + 0.6 && b.rng.chance(BLOWS * dt)) { const o = all.find((q) => q !== e && !q.asleep && dist(q, e) < 1.5 && Math.abs(Math.atan2(Math.sin(yawOf(q.x - e.x, q.z - e.z) - e.yaw), Math.cos(yawOf(q.x - e.x, q.z - e.z) - e.yaw))) < 1); if (o) { e.quarry = o; e.sense(1e-3); if (e.attack(b.claw || 'hack', { lead: 0.3 })) return true; e.quarry = null; } }
    if (this.goes(b, spot, dt) > NEAR * 0.8) { b.bent = 0; return true; } e.stop(); b.bent = (b.bent || 0) + dt; if (b.bent > HANDS && this.t > AIR && e.phase === 'free') { b.bent = 0; this.turns('borne', { nid: e.nid }); } return true;
  }
  goes(b, p, dt, k = 1) {
    const { e } = b, d = dist(e, p), f = d > 1.2 ? this.ctx.director.trail(p === this.spot ? p : (this.home ||= { alive: true, ...this.at.to })) : null; WAY.x = WAY.z = 0; f?.dir(e.x, e.z, WAY); e.rest(); e.run(b.round(WAY.x || WAY.z ? Math.atan2(WAY.x, WAY.z) : yawOf(p.x - e.x, p.z - e.z), dt), Math.min(e.fast * k, Math.max(0.9, d * 4))); return d;
  }
  // They have been standing there for a long time, and each of them has his place.
  stands(b, dt) { const { e } = b, { x, z, yaw } = e.spawn, d = Math.hypot(x - e.x, z - e.z); e.quarry = null; e.rest(); e.nerves = 0; if (d > 0.35 && (b.homeward || d > 0.8)) { b.homeward = true; b.goTo(x, z, e.def.walk, dt); } else { b.homeward = false; e.stop(); e.turnTo(yaw, 0.35); } }

  // ---- every step -----------------------------------------------------------------------------------------------------
  step(dt) {
    if (this.state === 'none' || this.state === 'won' || this.run.state !== 'place') return; const { ctx, spot } = this, { hero } = ctx; this.t += dt; if (this.tells > 0 && ((this.tells -= dt) <= 0 || !this.mine)) { this.tells = 0; this.ctx.ui.hint?.(null); } if (this.hand !== this.holder || this.hand) this.carried(this.holder);
    if (this.state === 'held') {
      if (this.mine) { if (!hero.alive) this.turns('down', { x: hero.x, z: hero.z }); else if (!this.court.length && this.run.playing) { this.turns('won'); this.gives = true; } } else { const a = this.ally(this.seat); if (this.leads && (!a || !a.alive)) this.turns('down', a ? { x: a.x, z: a.z } : this.at.to); }
    } else if (this.state === 'borne') { const e = this.bearer; if (!e?.alive && this.leads) { const p = inward(ctx, nearestFloor(e?.x ?? spot.x, e?.z ?? spot.z, ctx.world, 0.4, {})); this.turns('down', { x: p.x, z: p.z }); } } else if (this.state === 'down') {
      if (this.from && this.t <= AIR) { const k = clamp(this.t / AIR), f = this.from; this.lies(lerp(f.x, spot.x, k), lerp(1.1, 0.05, k) + Math.sin(k * Math.PI) * 0.9, lerp(f.z, spot.z, k)); if (k >= 1) this.from = null; } else if (this.from) { this.from = null; this.lies(spot.x, 0.05, spot.z); this.rings(); }
      if (this.t > AIR + 0.35 && hero.alive && this.run.playing && dist(hero, spot) < NEAR && hero.phase !== 'stagger') this.turns('held', { seat: this.me });
    }
    if ((this.gleam -= dt) <= 0) { this.gleam = GLINT; const h = this.holder, p = h ? { x: h.x, y: 0.95, z: h.z, set() { return this; } } : { ...spot, y: 0.1 }; if (h && h !== hero && h.body?.hand) h.body.hand({ set(x, y, z) { p.x = x; p.y = y; p.z = z; return p; } }, 'L'); if (this.state === 'rests') { const { x, z, side } = this.at; p.x = x + SEAT[0] * side; p.y = SEAT[1] + 0.08; p.z = z + SEAT[2]; } if (h !== hero) ctx.stage.fx.glint?.(p, 0.8); }
  }
  // It is his, and nobody wants it any more: he looks at it. Every picture.
  update() { const { run } = this; if (!this.gives || run.state !== 'place' || !run.playing || run.co.busy || this.ctx.ui.busy) return; this.gives = false; run.script(this.keeps()); }
  *keeps() { const { hero, bus } = this.ctx, { run } = this; run.offered.add(GOLD); run.hold(); bus.emit('deed', { of: 'crown_end' }); yield* run.marks.offers([thing(GOLD)], { x: hero.x + Math.sin(hero.yaw) * 0.4, z: hero.z + Math.cos(hero.yaw) * 0.4, high: 0.9 }); yield 0.05; run.release(); }
}
const WAY = { x: 0, z: 0, d: 0 };
