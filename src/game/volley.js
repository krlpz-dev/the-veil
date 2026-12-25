import { SEG } from '../anim/skeleton.js';

// Those who shot that night have not been told that it is over (the last camp, src/world/scenes.camp.js: rakes). They do not see anything any more: they hear. Whatever makes noise on the ground they still aim at, a volley falls on it.
// One hears the strings, and then a shadow grows on the ground, as large as what is coming. Whoever steps out of it is not touched. It is all the same to them who is standing there: the dead who run through it are heard as well.
//   marks.volley    [{ x, z, r }]    the ground they still aim at          known   somebody has said where they stood (strangers.js): it is drawn on the ground until one leaves the camp
// The same shadow, a step wide, for the one arrow of an archer (game/ai/archer.js).
// Several of them: whoever is heard says so to the others. Each phone looks after its own hero and the dead that it moves.
export const FALLS = 1.75;                                                       // seconds from the strings to the ground
const LOUD = 2.2, REST = [5, 8], STEPS = 1.5;                                     // how loud one has to be (director.js, listen); seconds before they have drawn again; m/s from which one of the dead is heard
const HERO = 0.26, DEAD = 1.1, NEARBY = 16;                                       // what it takes of his light, what it takes of the others; metres
const ONE = { fall: 0.95, r: 0.62, bite: 0.2 };                                   // the arrow of one man
const CAST = { metal: { last: 0.85, r: 0.9, bite: 0.3, noise: 'sigh' }, black: { last: 1.05, r: 1.1, bite: 0.36, noise: 'whistle' } };      // what others throw: seconds to the ground, how wide it falls, what it takes of his light
const DROP = 0.17, HIGH = 6.5, MANY = 9, STAYS = 7;                               // seconds one sees them come down; from how high; how many one sees; seconds they stay in the ground
const SHAFT = { name: 'arrows', clip: 'charge', bite: HERO, dmg: DEAD, stop: 0.05, wild: true, hold: true };

export class Volley {
  get one() { return ONE.fall; }
  constructor(run) { this.run = run; this.ctx = run.ctx; this.known = false; this.list = []; this.shots = []; this.left = []; this.off = this.ctx.bus.on('clash', ({ point }) => { if (point) for (const q of this.list) if (this.within(q, point)) this.wakes(q); }); }
  dispose() { this.off?.(); this.clear(); }
  reset() { this.known = false; this.clear(); }
  clear() { for (const o of [...this.shots, ...this.left]) this.wipes(o); for (const q of this.list) q.sign?.remove?.(); this.list = []; this.shots = []; this.left = []; }
  wipes(o) { o.shade?.remove?.(); o.light?.remove?.(); for (const s of o.sprites || []) s.remove?.(); }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('volley', m, seat); }
  within(q, p) { return Math.hypot(p.x - q.x, p.z - q.z) < q.r; }

  enter(build) {
    this.clear(); if (build.biome !== 'camp') this.known = false; this.list = (build.marks?.volley || []).map((p, i) => ({ i, ...p, rest: 1.5 })); if (this.known) this.draws();
  }
  // Somebody was there, and remembers where each of them stood.
  learns(told = false) { if (this.known) return; this.known = true; this.draws(); if (!told) this.say({ k: 1 }); }
  draws() { for (const q of this.list) q.sign ||= this.ctx.stage.fx?.shades?.cast(q.x, q.z, q.r, { sign: true, k: 0.8 }) || null; }

  // ---- they hear ---------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0) || this.run.state !== 'place') return; const { hero, director, enemies } = this.ctx;
    for (const q of this.list) {
      if ((q.rest -= dt) > 0) continue; if (hero.alive && !this.run.waking && director.noise > LOUD && this.within(q, hero)) { this.wakes(q); continue; }
      for (const e of enemies) if (e.alive && e.aware && !e.strings && !e.asleep && this.within(q, e) && Math.hypot(e.vx, e.vz) > STEPS) { this.wakes(q); break; }
    }
    for (const s of [...this.shots]) this.comes(s, dt);
    for (const o of [...this.left]) if ((o.t -= dt) <= 0) { if (o.t < -1) { this.wipes(o); this.left.splice(this.left.indexOf(o), 1); } else { if (o.light && o.t < 0) { o.light.remove?.(); o.light = null; } for (const s of o.sprites) s.alpha = Math.max(0, 1 + o.t); } }
  }
  wakes(q, told = false) {
    if (!told && q.rest > 0) return; q.rest = FALLS + REST[0] + Math.random() * (REST[1] - REST[0]); this.falls({ x: q.x, z: q.z, r: q.r, last: FALLS, bite: HERO, many: MANY, zone: true }); if (!told) this.say({ i: q.i });
  }
  // One man, and one arrow. by: who has shot it.
  looses(by, x, z, told = false) { this.falls({ x, z, r: ONE.r, last: ONE.fall, bite: ONE.bite, many: 1, by }); if (!told) this.say({ x: +x.toFixed(2), z: +z.toFixed(2), n: by?.nid || 0 }); }
  // What is thrown from afar and is not an arrow (game/ai/lanceur.js). How long it takes to fall.
  takes(kind) { return CAST[kind]?.last || 0; }
  casts(by, x, z, kind, told = false) { const c = CAST[kind]; this.falls({ x, z, ...c, many: 0, by, kind }); if (!told) this.say({ x: +x.toFixed(2), z: +z.toFixed(2), n: by?.nid || 0, c: kind }); }
  falls(o) {
    const { stage, audio, hero } = this.ctx, far = Math.hypot(o.x - hero.x, o.z - hero.z), k = Math.max(0, 1 - far / NEARBY); o.t = 0; o.sprites = []; o.shade = stage.fx?.shades?.cast(o.x, o.z, o.r * 1.12) || null; this.shots.push(o);
    if (k <= 0) return; if (o.zone) { for (let i = 0; i < 5; i++) audio.stuff?.('snap', { dur: 0.12, gain: 0.2 * k, rate: 0.55 + i * 0.05, delay: i * 0.05, x: -3 }); audio.stuff?.('whistle', { dur: 1.1, gain: 0.12 * k, rate: 1.5, delay: FALLS - 1.1, x: o.x - hero.x }); } else if (o.kind) audio.stuff?.(CAST[o.kind].noise, { dur: 0.5, gain: 0.4 * k, rate: 0.6, x: (o.by?.x ?? o.x) - hero.x, z: (o.by?.z ?? o.z) - hero.z }); else audio.stuff?.('snap', { dur: 0.14, gain: 0.35 * k, rate: 0.6, x: (o.by?.x ?? o.x) - hero.x, z: (o.by?.z ?? o.z) - hero.z });
  }
  comes(s, dt) {
    const was = s.t; s.t += dt; const k = Math.min(1, s.t / s.last); s.shade?.set(0.3 + 0.55 * k, k);
    if (!s.sprites.length && s.t > s.last - DROP) for (let i = 0; i < s.many; i++) { const a = i * 2.4, q = s.many > 1 ? Math.sqrt((i + 0.4) / s.many) * s.r * 0.85 : 0, o = this.ctx.stage.sprite?.('arrows', s.x + Math.cos(a) * q, s.z + Math.sin(a) * q, { s: s.many > 1 ? 0.9 + 0.12 * (i % 3) : 0.75, flip: i % 2 > 0, y: HIGH }); if (o) s.sprites.push(o); }
    for (const o of s.sprites) o.y = Math.max(0, (HIGH * (s.last - s.t)) / DROP); if (was < s.last && s.t >= s.last) this.lands(s);
  }
  // What it leaves where it falls.
  bursts(s) {
    const { stage, audio, hero } = this.ctx, p = { x: s.x, y: 0.15, z: s.z }, o = { x: s.x - hero.x, z: s.z - hero.z }; this.shots.splice(this.shots.indexOf(s), 1); s.shade?.remove?.(); s.shade = null;
    if (s.kind === 'metal') { stage.fx?.sparks?.(p, { x: 0, y: 2.4, z: 0 }, 22); s.light = stage.pale?.(s.x, 0.3, s.z, { radius: 3.4, intensity: 1.5, color: [1, 0.42, 0.12] }); s.sprites = [stage.sprite?.('slag', s.x, s.z, { s: 0.7 })].filter(Boolean); s.t = 2.4; s.hot = 1.6; this.left.push(s); audio.stuff?.('sigh', { dur: 0.9, gain: 0.5, rate: 0.8, ...o }); }
    else { stage.fx?.dust?.(p, 1.1, 14); stage.fx?.blood?.(p, { x: 0, y: 2.2, z: 0 }, 0.7, 'black'); audio.play?.('void_hit', { gain: 0.5 }); stage.cam?.shake?.(0.04, 0.2); }
    this.strikes(s);
  }
  lands(s) {
    if (s.kind) { this.bursts(s); return; }
    this.shots.splice(this.shots.indexOf(s), 1); s.shade?.remove?.(); s.shade = null; for (const o of s.sprites) o.y = 0; s.t = STAYS; this.left.push(s); while (this.left.length > 4) { this.wipes(this.left[0]); this.left.shift(); }
    const { hero, enemies, stage, audio, kit, director } = this.ctx, o = { x: s.x - hero.x, z: s.z - hero.z }, far = Math.hypot(o.x, o.z), k = Math.max(0, 1 - far / NEARBY);
    for (let i = 0; i < (s.zone ? 5 : 1); i++) audio.stuff?.('knock', { dur: 0.08, gain: 0.5 * k, rate: 0.8 + 0.1 * i, delay: i * 0.03, ...o }); stage.fx?.dust?.({ x: s.x, y: 0.03, z: s.z }, s.r * 0.6, s.zone ? 9 : 3); if (s.zone && far < 6) stage.cam?.shake?.(0.05 * k, 0.2);
    this.strikes(s);
  }
  strikes(s) {
    const { hero, enemies, kit, director } = this.ctx;
    const from = { x: s.x, z: s.z, team: 'sky', alive: true, yaw: 0, def: {} }, hits = (t, move) => kit.applyHit(from, t, this.contact(t), move, null, (t === hero && hero.mods) || {});
    if (hero.alive && !(hero.safe > 0) && !this.run.waking && this.run.playing && Math.hypot(hero.x - s.x, hero.z - s.z) < s.r + 0.1) hits(hero, { ...SHAFT, bite: s.bite, ...(s.kind && { name: s.kind }) });
    for (const e of [...enemies]) if (e !== s.by && e.alive && !e.strings && !e.asleep && !e.still && !e.def.friend && Math.hypot(e.x - s.x, e.z - s.z) < s.r + 0.1) { if (s.zone) director.voice?.(e, 'hurt'); hits(e, s.kind ? { ...SHAFT, name: s.kind } : SHAFT); if (!e.alive && !s.kind) this.ctx.bus.emit('deed', { of: 'volley' }); if (s.kind === 'metal' && e.alive) this.ctx.relics?.ignite?.(e); }
  }
  contact(t) { const y = (t.def?.height || 1.8) * 0.74; return { target: t, seg: SEG.torso, t: 0.5, along: 0.5, u: 1, order: 0, edge: 'point', weapon: false, waist: false, level: 0, strike: null, speed: 9, point: { x: t.x, y, z: t.z }, vel: { x: 2, y: -8, z: 0 } }; }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told({ i, k, x, z, n, c }) { if (k) { this.learns(true); return; } if (i !== undefined) { const q = this.list.find((o) => o.i === i); if (q) this.wakes(q, true); return; } const by = this.ctx.net?.find?.(n) || null; if (c) this.casts(by, x, z, c, true); else this.looses(by, x, z, true); }
  welcomes(seat) { if (this.known) this.say({ k: 1 }, seat); }
}
