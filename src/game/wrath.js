import { Vector3 } from 'three';
import { SEG } from '../anim/skeleton.js';
import { clamp, damp, wrapPi } from '../core/mathx.js';
import { CROSS, ENDS, LEAPS, STRIKES } from '../anim/wrath.js';

// What the great ones do that is more than a blow (game/ai/greats.js), and how one of them gets up. It comes from the ground, or from above: a blade does not stop it, one has to be somewhere else, or to go through it at the right moment.
//   blast   he comes down there       ring   what the ground gives back, further and further out       rend   the ground opens along a line       rush   he goes through where one is, and what falls off his sword burns behind him
// The body says it first, then the ground: whatever can be touched by it has been shown for as long as a hand needs.
// Several of them: whoever moves him says what he does, and each phone looks after its own hero.
export const LOCKS = 0.42, WARNS = 0.38, DARTS = 0.32;                             // seconds: before he comes down, he has chosen where; before the ground opens, one sees where it will; before he goes through, which way
export const BLAST = 1.7, RING = { from: 0.9, to: 5.4, v: 8.2, thick: 0.16 }, REND = { from: 0.9, to: 9, v: 15, wide: 0.5, tail: 1 }, RUSH = { least: 3.6, most: 8.6, wide: 0.75, tip: 1.1 };      // metres, and metres a second
const BITE = { blast: 0.68, ring: 0.3, rend: 0.44, rush: 0.52 }, DEAD = 3;          // of his light; what it takes from the dead who are in the way
// How each of them gets up.  near: how near one has to be for the picture to go to him     zoom, dark: how close it comes, how much of the light goes away     out: when it is given back, and what he does then: push, and what the ground does     end: when it is over     quiet: nothing is heard before that
const WAKES = {
  chevalier: { near: 9, zoom: 2.2, dark: 0.5, out: STRIKES.wakes, end: ENDS.wakes, push: 24, fire: 0.16 }, noble: { near: 9, zoom: 2.1, dark: 0.55, out: STRIKES.draws, end: ENDS.draws, push: 22, fire: 0.12, quiet: true },
  gardienne: { near: 12, zoom: 1.25, dark: 0.45, out: 1.25, end: 2.6, push: 26, fire: 0.1, ahead: 0 }, precedent: { near: 7, zoom: 1.7, dark: 0.4, out: 1.5, end: 2, fire: 0 }, dueliste: { near: 9, zoom: 1.8, dark: 0.35, out: 1.05, end: 1.5, fire: 0 },
};
const EVERY = 0.36, SINKS = 0.75, STAYS = { rend: 0.8, blast: 0.6 };               // metres between two flames; seconds they take to go back into the ground
const h1 = (n) => { const v = Math.sin(n * 127.1 + 3.7) * 4375.85; return v - Math.floor(v); };
const P = new Vector3();

export class Wrath {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.list = []; this.fires = []; this.lit = new Map(); this.scene = null; this.dim = 0; this.off = this.ctx.bus.on('notice', ({ who }) => { if (WAKES[who.type] && !who.spawn?.own && !who.against) this.wakes(who); }); }
  dispose() { this.off?.(); this.clear(); }
  reset() { this.clear(); }
  enter() { this.clear(); }
  clear() {
    for (const o of this.list) this.drops(o); for (const f of this.fires) f.remove?.(); for (const s of this.lit.values()) s.burn.over = s.edge.over = true; this.list = []; this.fires = []; this.lit.clear(); if (this.scene) this.gives(); if (this.dim) { this.dim = 0; this.ctx.stage.lights.dark = 0; }
  }
  drops(o) { o.shade?.remove?.(); o.light?.remove?.(); if (o.hoop) o.hoop.over = true; if (o.sign) o.sign.over = true;  if (o.kind === 'rush') this.ctx.stage.fx?.trail?.(o, P, P, 0); }
  say(m) { const { net } = this.ctx; if (net?.busy) net.say('wrath', m); }
  at(x, z) { const { hero } = this.ctx; return { x: x - hero.x, z: z - hero.z }; }
  heard(x, z) { const { hero } = this.ctx; return clamp(1.15 - Math.hypot(x - hero.x, z - hero.z) / 16); }

  // ---- what burns on him: nothing, or some of it, and all of the sword when he is about to do one of these
  fire(e) {
    let s = this.lit.get(e); if (s) return s; const { fx } = this.ctx.stage; s = { body: 0, blade: 0, left: 0, burn: { id: 'burning', target: e, k: 0.01, big: true, over: false }, edge: { id: 'flame', who: e, k: 0.01, over: false } };
    fx?.black?.add?.(s.burn); fx?.black?.add?.(s.edge); this.lit.set(e, s); return s;
  }
  // The blade burns for t seconds.
  arms(e, t) { if (e.def?.living) return; const s = this.fire(e); s.left = Math.max(s.left, t); }
  burns(dt) {
    for (const [e, s] of this.lit) {
      if (!e.alive) { s.burn.over = s.edge.over = true; this.lit.delete(e); continue; } s.left -= dt; s.blade = damp(s.blade, s.left > 0 ? 1 : 0, s.left > 0 ? 6 : 4, dt); s.edge.k = 0.01 + 1.05 * s.blade; s.burn.k = damp(s.burn.k, 0.01 + s.body, 3, dt);
    }
  }
  // A flame that comes out of the ground, and goes back into it.
  flame(x, z, size, stays = 0.3, v = null) { const { fx } = this.ctx.stage; if (this.fires.length > 64) { this.fires.shift().remove?.(); } const f = fx?.flames?.add?.(x, 0, z, 0.01, 'black', 3 + ((x * 13 + z * 7) | 0)); if (f) { this.fires.push(f); f.wrath = { t: 0, size, stays, v }; } }
  flames(dt) {
    for (let i = this.fires.length - 1; i >= 0; i--) {
      const f = this.fires[i], o = f.wrath; o.t += dt; if (o.v) { f.x += o.v.x * dt; f.z += o.v.z * dt; } const k = clamp(o.t / 0.09) * clamp(1 - (o.t - o.stays) / SINKS); f.size = Math.max(0.01, o.size * k * (o.t < o.stays ? 1 : k)); if (o.t > o.stays && k <= 0) { f.remove?.(); this.fires.splice(i, 1); }
    }
  }

  // ---- he gets up --------------------------------------------------------------------------------------------------------
  // Nothing is held: whoever wants to go away can do it. The picture goes to him, the light sinks, and what he drives into the ground gives all of it back at once.
  wakes(e) {
    const { audio, hero } = this.ctx, w = WAKES[e.type]; if (w.fire) this.fire(e); if (Math.hypot(e.x - hero.x, e.z - hero.z) > w.near) { this.scene = null; return; }
    this.scene = { e, w, t: 0, focus: null }; audio.duck?.(0.9, Math.max(0.8, w.out - 1.1), 0.5);
  }
  // Once, when the time comes.
  beat(s, was, at, f) { if (was < at && s.t >= at) f(); }
  rises(dt) {
    const s = this.scene; if (!s) return; const { e, w } = s, { stage, audio, hero, feel } = this.ctx, { fx } = stage, was = s.t, o = this.at(e.x, e.z), { run } = this; if (!e.alive || !hero.alive) { this.gives(); return; } s.t += dt; const { t } = s;
    if (t < w.out) {
      if (!run.focus && run.playing) { run.look(e.x, e.z, 0.6, 1); s.focus = run.focus; }
      if (run.focus === s.focus && s.focus) { const k = clamp((t - 0.15) / Math.max(0.6, w.out - 0.5)); run.zoom = 1 + (w.zoom - 1) * k * k * (3 - 2 * k); s.focus.w = 0.45 + 0.4 * clamp(t / Math.min(1.6, w.out * 0.6)); }
      this.dims(w.dark * clamp(t / Math.min(1.6, w.out * 0.6)), dt);
      s.light ||= stage.pale?.(e.x + 0.5, 2.6, e.z + 1.1, { radius: 3.6, intensity: 0.01, color: [0.62, 0.72, 0.78] }); if (s.light) s.light.intensity = 0.01 + 2.6 * clamp((t - 0.3) / 2.4);
    }
    const st = this.lit.get(e); if (st) st.body = t < 1.6 ? 0 : t < w.out ? 1.75 * w.fire * clamp((t - 1.6) / 2.4) : damp(st.body, w.fire, 1.4, dt);
    if (e.type === 'chevalier') this.knight(s, was, o); else if (e.type === 'noble') this.veiled(s, was, o);
    this.beat(s, was, w.out, () => {
      if (!w.push) { this.gives(true); return; } const f = w.ahead ?? 1.5, x = e.x + Math.sin(e.yaw) * f, z = e.z + Math.cos(e.yaw) * f, dx = hero.x - e.x, dz = hero.z - e.z, d = Math.hypot(dx, dz) || 1; this.gives(true); feel?.stop?.(0.13); feel?.slow?.(0.28, 0.55); this.breaks(x, z, 1.25); this.ring({ e, x, z, bite: 0 });
      if (d < 7 && !hero.iframe) { const v = w.push * clamp(1.25 - d / 8); hero.kx = (hero.kx || 0) + (dx / d) * v; hero.kz = (hero.kz || 0) + (dz / d) * v; } this.run.g.juice?.buzz?.([60, 40, 110]);
    });
    if (w.push && !w.quiet) this.beat(s, was, w.out + 0.65, () => this.roars(e, 0.9)); if (t > w.end) this.scene = null;
  }
  // What is heard of the knight: stone that has grown on him, iron that has not moved for years, and his breath.
  knight(s, was, o) {
    const { e } = s, { stage, audio } = this.ctx, { fx } = stage;
    this.beat(s, was, 0.5, () => { audio.stuff?.('strain', { dur: 1.1, gain: 0.3, rate: 0.6, ...o }); fx?.dust?.({ x: e.x, y: 1.2, z: e.z }, 0.4, 5); });
    this.beat(s, was, 1.5, () => { audio.stuff?.('iron', { dur: 0.5, gain: 0.6, rate: 0.75, ...o }); fx?.dust?.({ x: e.x, y: 0.05, z: e.z }, 0.6, 3); });
    this.beat(s, was, 2.15, () => { audio.stuff?.('plate', { dur: 0.7, gain: 0.7, rate: 0.7, ...o }); audio.stuff?.('crumbs', { dur: 0.8, gain: 0.55, rate: 0.9, delay: 0.15, ...o }); fx?.chips?.({ x: e.x, y: 1.3, z: e.z }, { x: 0, y: 0, z: 0 }, 9, 'stone'); fx?.dust?.({ x: e.x, y: 0.9, z: e.z }, 0.6, 4); stage.cam?.shake?.(0.03, 0.5); });
    this.beat(s, was, 2.95, () => { audio.play?.('abom_step', { gain: 0.8, rate: 0.7, ...o }); audio.stuff?.('links', { dur: 0.6, gain: 0.45, rate: 0.8, ...o }); fx?.dust?.({ x: e.x, y: 0.03, z: e.z }, 0.7, 3); stage.cam?.shake?.(0.05, 0.25); });
    this.beat(s, was, 3.55, () => { this.arms(e, 2.2); audio.stuff?.('strain', { dur: 1, gain: 0.45, rate: 0.5, ...o }); audio.stuff?.('growl', { dur: 1.1, gain: 0.5, rate: 0.6, ...o }); });
    this.beat(s, was, 4.2, () => { if (e.body.tip) e.body.tip(P); else { P.x = e.x; P.y = 1.6; P.z = e.z; } fx?.glint?.(P, 1.5, 'load'); });
  }
  // Nothing is heard of him but the blade.
  veiled(s, was, o) {
    const { e } = s, { stage, audio } = this.ctx, { fx } = stage;
    this.beat(s, was, 0.9, () => { audio.stuff?.('hide', { dur: 0.9, gain: 0.4, rate: 0.7, ...o }); fx?.dust?.({ x: e.x, y: 0.05, z: e.z }, 0.6, 5); });
    this.beat(s, was, 2.05, () => { this.arms(e, 1.6); audio.stuff?.('plate', { dur: 0.6, gain: 0.4, rate: 0.6, ...o }); });
    this.beat(s, was, 2.42, () => { audio.play?.('swing_heavy', { gain: 0.9, rate: 0.7, ...o }); fx?.dust?.({ x: e.x, y: 0.03, z: e.z }, 1.1, 9); stage.cam?.shake?.(0.05, 0.25); });
    this.beat(s, was, 2.95, () => { if (e.body.tip) e.body.tip(P); else { P.x = e.x; P.y = 1.6; P.z = e.z; } fx?.glint?.(P, 1.5, 'load'); audio.stuff?.('strain', { dur: 0.5, gain: 0.4, rate: 0.5, ...o }); });
  }
  // The picture is his again.
  gives(more = false) { const s = this.scene; if (s?.focus && this.run.focus === s.focus) this.run.look(null); s?.light?.remove?.(); if (s) s.focus = s.light = null; if (!more) this.scene = null; }
  dims(to, dt) { const { stage } = this.ctx; if (this.run.state !== 'place' || stage.lights.dark > this.dim + 0.02) return; this.dim = to > this.dim ? Math.min(to, this.dim + dt * 0.5) : Math.max(to, this.dim - dt * 1.6); stage.lights.dark = this.dim; }
  roars(e, k = 1) { const { audio } = this.ctx, o = this.at(e.x, e.z), g = k * this.heard(e.x, e.z); audio.stuff?.('snarl', { dur: 1.5, gain: 0.95 * g, rate: 0.4, ...o }); }

  // Some of his iron has come off, and what was under it burns.
  opens(e, told = false) {
    const s = this.fire(e); s.body = Math.min(0.62, s.body + 0.22); this.arms(e, 1.3); if (!WAKES[e.type]?.quiet) this.roars(e); this.ring({ e, x: e.x, z: e.z, bite: 0 }); this.ctx.stage.cam?.shake?.(0.14 * this.heard(e.x, e.z), 0.5); if (!told) this.say({ w: 'opens', n: e.nid || 0 });
  }

  // ---- what he does ------------------------------------------------------------------------------------------------------
  hard(e) { const b = e.blows?.chop?.bite, a = e.def?.blows?.chop?.bite; return a && b ? b / a : 1; }                // further on he is worse, and so is this
  add(o) { o.t = 0; this.list.push(o); return o; }
  // He is in the air. Under him there is his shadow, and it stops where he will come down.
  leaps(e, told = false) {
    const { stage, audio } = this.ctx, k = this.heard(e.x, e.z), o = this.at(e.x, e.z); this.add({ kind: 'leap', e, last: STRIKES.falls - LEAPS, shade: stage.fx?.shades?.cast(e.x, e.z, BLAST * 0.8) || null }); this.arms(e, 1.5);
    stage.fx?.dust?.({ x: e.x, y: 0.03, z: e.z }, 1, 12); audio.stuff?.('thud', { dur: 0.3, gain: 0.8 * k, rate: 0.7, ...o }); audio.play?.('swing_heavy', { gain: 0.8 * k, rate: 0.55, ...o }); if (!told) this.say({ w: 'leaps', n: e.nid || 0 });
  }
  falls(e, x, z, bite = 1, told = false) { this.add({ kind: 'blast', e, x, z, bite, last: LOCKS, shade: this.ctx.stage.fx?.shades?.cast(x, z, BLAST * 1.1) || null, hoop: this.hoop(x, z, BLAST * 1.7, 0) }); if (!told) this.say({ w: 'falls', n: e.nid || 0, x: +x.toFixed(2), z: +z.toFixed(2), m: +bite.toFixed(2) }); }
  // How far one goes that way before the first wall.
  free(x, z, s, c, from, most, r) { const { kit, world } = this.ctx; let to = from; while (to < most) { const px = x + s * to, pz = z + c * to, m = kit.moveCircle(px, pz, r, s * 0.3, c * 0.3, world); if (Math.hypot(m.x - px, m.z - pz) < 0.24) break; to += 0.3; } return Math.min(to, most); }
  // From his feet, that way. It stops at the first wall.
  rends(e, x, z, a, bite = 1, told = false) {
    const s = Math.sin(a), c = Math.cos(a), to = this.free(x, z, s, c, REND.from, REND.to, 0.12);
    this.add({ kind: 'rend', e, x, z, a, s, c, bite, to, front: REND.from, lit: REND.from, seed: h1(x * 3 + z + a) * 40 }); if (!told) this.say({ w: 'rends', n: e.nid || 0, x: +x.toFixed(2), z: +z.toFixed(2), a: +a.toFixed(3), m: +bite.toFixed(2) });
  }
  // All round, for whoever is too large to be walked round.
  star(e, n, bite) { const a = e.yaw; for (let i = 0; i < n; i++) this.rends(e, e.x, e.z, a + ((i + 0.5) / n) * Math.PI * 2, bite); }
  // He is about to be over there. Gives how far.
  rushes(e, x, z, a, far, bite = 1, told = false) {
    const s = Math.sin(a), c = Math.cos(a), to = this.free(x, z, s, c, 0, far, 0.4); this.add({ kind: 'rush', e, x, z, a, s, c, to, bite, front: 0, lit: 0.5, seed: h1(x + z * 3 + a) * 40 }); if (!told) this.say({ w: 'rushes', n: e.nid || 0, x: +x.toFixed(2), z: +z.toFixed(2), a: +a.toFixed(3), f: +far.toFixed(2), m: +bite.toFixed(2) }); return to;
  }
  ring({ e, x, z, bite = 1 }) { this.add({ kind: 'ring', e, x, z, r: RING.from, bite }) .hoop = this.hoop(x, z, RING.from); }
  hoop(x, z, r, k = 1) { const w = { id: 'hoop', x, z, r, k, tall: 0, wide: 0.03, over: false }; this.ctx.stage.fx?.black?.add?.(w); return w; }
  // The ground takes all of it.
  breaks(x, z, k = 1) {
    const { stage, audio, hero } = this.ctx, { fx } = stage, h = this.heard(x, z), o = this.at(x, z), p = { x, y: 0.05, z }; fx?.wave?.({ x, y: 0.02, z }, 3.4 * k, 0.6); fx?.dust?.(p, 1.6 * k, 22); fx?.chips?.(p, { x: 0, y: 1, z: 0 }, 16, 'stone'); stage.decals?.cracks?.(x, z, 1.5 * k); if (Math.hypot(o.x, o.z) < 9) stage.post?.heaves?.(x, z); void hero;
    stage.cam?.shake?.(0.27 * h * k, 0.6); stage.cam?.punch?.(0.05 * h); audio.play?.('abom_slam', { gain: h, rate: 0.62, ...o }); audio.stuff?.('breach', { dur: 0.9, gain: 0.9 * h, rate: 0.75, delay: 0.02, ...o }); audio.stuff?.('thud', { dur: 0.4, gain: h, rate: 0.5, ...o }); audio.stuff?.('crumbs', { dur: 1.1, gain: 0.5 * h, rate: 0.8, delay: 0.35, ...o });
  }

  // ---- every step --------------------------------------------------------------------------------------------------------
  update(dt) {
    if (!(dt > 0)) return; if (this.run.state !== 'place') { if (this.list.length || this.fires.length || this.scene) this.clear(); return; }
    this.rises(dt); if (this.dim > 0 && !this.scene?.focus) this.dims(0, dt); this.burns(dt); this.flames(dt); for (const o of [...this.list]) { o.t += dt; if (this[`_${o.kind}`](o, dt) === false) { this.drops(o); this.list.splice(this.list.indexOf(o), 1); } }
  }
  _leap(o) { if (o.t > o.last || !o.e.alive) return false; o.shade?.move?.(o.e.x, o.e.z); o.shade?.set(0.5, clamp(o.t / o.last)); return true; }
  _blast(o) {
    if (!o.e.alive && o.t < o.last - 0.1) return false; const k = clamp(o.t / o.last); o.shade?.set(0.45 + 0.5 * k, k); o.hoop.k = clamp(k * 3); o.hoop.r = BLAST * (1.7 - 0.7 * clamp(k * 1.4)); if (o.t < o.last) return true; const { hero } = this.ctx; this.breaks(o.x, o.z); this.ring({ e: o.e.alive ? o.e : undefined, x: o.x, z: o.z, bite: o.bite });
    for (let i = 0; i < 7; i++) { const a = i * 0.9 + h1(i + o.x), r = 0.25 + 0.9 * h1(i * 2.3); this.flame(o.x + Math.sin(a) * r, o.z + Math.cos(a) * r, 0.7 + 0.6 * h1(i * 5), STAYS.blast * 0.5); }
    if (Math.hypot(hero.x - o.x, hero.z - o.z) < BLAST + 0.1) this.hits(o, 'blast', true); this.mows(o, (e) => Math.hypot(e.x - o.x, e.z - o.z) < BLAST); return false;
  }
  _ring(o, dt) {
    const { hero } = this.ctx, d = Math.hypot(hero.x - o.x, hero.z - o.z), was = o.r; o.r += RING.v * dt; if (o.bite && !o.done && d > was - RING.thick - 0.1 && d < o.r + RING.thick && o.r < RING.to) { o.done = true; this.hits(o, 'ring', false); } const k = clamp((o.r - RING.from) / (RING.to - RING.from)), h = o.hoop; h.r = o.r; h.tall = 0.95 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * k)); h.wide = 0.03 + 0.13 * (1 - k); return o.r < RING.to;
  }
  _rend(o, dt) {
    const { hero, stage, audio } = this.ctx; if (!o.e.alive && o.t < WARNS) return false; const h = this.heard(o.x + o.s * o.front, o.z + o.c * o.front);
    if (o.t < WARNS) { if (!o.sign) { o.sign = { id: 'seam', x: o.x, z: o.z, s: o.s, c: o.c, from: REND.from, to: o.to, k: 0, wide: 0, front: 0, over: false }; stage.fx?.black?.add?.(o.sign); audio.stuff?.('crack', { dur: 0.4, gain: 0.45 * h, rate: 0.7, ...this.at(o.x, o.z) }); } o.sign.k = clamp(o.t / (WARNS * 0.75)); return true; }
    if (!o.on) { o.on = true; this.breaks(o.x + o.s * 1.2, o.z + o.c * 1.2, 0.7); audio.stuff?.('split', { dur: 0.9, gain: 0.8 * h, rate: 0.7, ...this.at(o.x + o.s * 3, o.z + o.c * 3) }); if (o.sign) { o.sign.k = 1; o.sign.wide = 1; } }
    o.front = Math.min(o.to + REND.tail, o.front + REND.v * dt); const lit = Math.min(o.front, o.to); if (o.sign && !o.gone) o.sign.front = o.front;
    while (o.lit < lit) { const i = o.lit * 9 + o.seed, off = (h1(i) - 0.5) * 0.35, x = o.x + o.s * o.lit + o.c * off, z = o.z + o.c * o.lit - o.s * off; this.flame(x, z, 0.85 + 0.75 * h1(i * 1.7), STAYS.rend * 0.35); if (h1(i * 2.9) < 0.4) stage.fx?.chips?.({ x, y: 0.05, z }, { x: 0, y: 1, z: 0 }, 3, 'stone'); if (h1(i * 4.1) < 0.35) stage.fx?.dust?.({ x, y: 0.04, z }, 0.5, 3); o.lit += EVERY; }
    const dx = hero.x - o.x, dz = hero.z - o.z, along = dx * o.s + dz * o.c, side = Math.abs(dx * o.c - dz * o.s); if (!o.done && side < REND.wide + 0.12 && along > o.front - REND.tail && along < lit + 0.1) { o.done = true; this.hits(o, 'rend', true); }
    this.mows(o, (e) => { const x = e.x - o.x, z = e.z - o.z, a = x * o.s + z * o.c; return Math.abs(x * o.c - z * o.s) < REND.wide && a > REND.from && a < lit; });
    if (h > 0.3 && o.front < o.to) stage.cam?.shake?.(0.07 * h, 0.15); if (o.front < o.to + REND.tail) return true; if (o.sign) { o.gone = (o.gone || 0) + dt; o.sign.wide = clamp(1 - o.gone / SINKS); if (o.gone < SINKS) return true; o.sign.over = true; } return false;
  }
  _rush(o, dt) {
    const { e } = o, { hero, stage, audio } = this.ctx; if (!e.alive || (o.t < DARTS && !e.act && !e.strings)) return false; const h = this.heard(o.x + o.s * o.front, o.z + o.c * o.front);
    if (o.t < DARTS) { if (!o.sign && !e.def?.living) { o.sign = { id: 'seam', x: o.x, z: o.z, s: o.s, c: o.c, from: 0.7, to: Math.max(1, o.to), k: 0, wide: 0, front: 0, over: false }; stage.fx?.black?.add?.(o.sign); } if (o.sign) o.sign.k = clamp(o.t / (DARTS * 0.6)); return true; }
    if (!o.on) { o.on = true; const at = this.at(o.x, o.z); audio.play?.('swing_heavy', { gain: h, rate: 0.62, ...at }); audio.play?.('abom_step', { gain: 0.7 * h, rate: 0.8, ...at }); stage.fx?.dust?.({ x: o.x, y: 0.03, z: o.z }, 1.3, 12); stage.cam?.shake?.(0.1 * h, 0.25); }
    const k = clamp((o.t - DARTS) / CROSS), b = e.body?.blade; o.front = o.to * (1 - (1 - k) ** 1.7); if (b?.on && k < 1) stage.fx?.trail?.(o, { x: b.ax, y: b.ay, z: b.az }, { x: b.bx, y: b.by, z: b.bz }, 1);
    while (o.lit < o.front) { const i = o.lit * 9 + o.seed, off = (h1(i) - 0.5) * 0.5; if (!e.def?.living) this.flame(o.x + o.s * o.lit + o.c * off, o.z + o.c * o.lit - o.s * off, 0.6 + 0.6 * h1(i * 1.7), 0.18); if (h1(i * 3.1) < 0.4) stage.fx?.dust?.({ x: o.x + o.s * o.lit, y: 0.03, z: o.z + o.c * o.lit }, 0.6, 3); o.lit += EVERY * 0.8; }
    const dx = hero.x - o.x, dz = hero.z - o.z, along = dx * o.s + dz * o.c, side = Math.abs(dx * o.c - dz * o.s); if (!o.done && k < 1 && side < RUSH.wide && along > o.front - 1.1 && along < o.front + RUSH.tip) { o.done = true; this.hits(o, 'rush', true); stage.cam?.shake?.(0.16 * h, 0.3); }
    this.mows(o, (q) => { const x = q.x - o.x, z = q.z - o.z, a = x * o.s + z * o.c; return Math.abs(x * o.c - z * o.s) < RUSH.wide && a > 0 && a < o.front + 0.8; }); if (k >= 1) { o.gone = (o.gone || 0) + dt; if (o.sign) o.sign.k = clamp(1 - o.gone / 0.4); } return k < 1 || o.gone < 0.4;
  }

  // ---- whom it touches ---------------------------------------------------------------------------------------------------
  get may() { const { hero } = this.ctx; return hero.alive && !(hero.safe > 0) && hero.phase !== 'down' && !this.run.waking && this.run.playing; }
  hits(o, name, knock, bite = BITE[name] * (o.bite ?? 1)) {
    const { hero, kit } = this.ctx; if (!this.may) return; const e = o.e, from = e?.alive ? e : { x: o.x, z: o.z, team: 'sky', alive: true, yaw: 0, def: {} };
    kit.applyHit(from, hero, this.contact(hero, o.x ?? e.x, o.z ?? e.z, name), { name, clip: 'judgment', bite: Math.min(0.95, bite * (e ? this.hard(e) : 1)), dmg: 2, stop: 0.09, wild: true, hold: true, ...(knock && { knock: true }) }, null, hero.mods || {});
  }
  // The others who are in the way are nothing to him.
  mows(o, there) {
    const { enemies, kit } = this.ctx, l = (o.dead ||= new Set()); for (const q of [...enemies]) { if (q === o.e || l.has(q) || !q.alive || q.strings || q.great || q.still || q.def.friend || !there(q)) continue; l.add(q); kit.applyHit({ x: o.x ?? o.e.x, z: o.z ?? o.e.z, team: 'sky', alive: true, yaw: 0, def: {} }, q, this.contact(q, o.x ?? o.e.x, o.z ?? o.e.z, 'blast'), { name: 'wrath', clip: 'judgment', dmg: DEAD, stop: 0.03, wild: true, hold: true }, null, {}); }
  }
  contact(t, x, z, name) { const y = (t.def?.height || 1.8) * (name === 'rush' ? 0.6 : 0.4), dx = t.x - x, dz = t.z - z, l = Math.hypot(dx, dz) || 1; return { target: t, seg: SEG.torso, t: 0.5, along: 0.5, u: 1, order: 0, edge: name === 'rush' ? 'blade' : 'ground', weapon: false, waist: false, level: 0, strike: null, speed: 9, point: { x: t.x, y, z: t.z }, vel: { x: (dx / l) * 8, y: 4, z: (dz / l) * 8 } }; }
  // What is about to touch somebody who stays there: { o, left, x, z }, left: seconds, x, z: from where it comes. null: nothing. What an eye can see of it (sandbox/bot.js).
  due(h) {
    let best = null; const is = (o, left, x, z) => { if (left >= 0 && (!best || left < best.left)) best = { o, left, x, z }; };
    for (const o of this.list) {
      if (o.kind === 'blast') { if (Math.hypot(h.x - o.x, h.z - o.z) < BLAST + 0.3) is(o, o.last - o.t, o.x, o.z); }
      else if (o.kind === 'ring') { const d = Math.hypot(h.x - o.x, h.z - o.z); if (o.bite && !o.done && d < RING.to + 0.2) is(o, (d - o.r) / RING.v, o.x, o.z); }
      else if (o.kind === 'rend') { const dx = h.x - o.x, dz = h.z - o.z, a = dx * o.s + dz * o.c, q = dx * o.c - dz * o.s; if (!o.done && Math.abs(q) < REND.wide + 0.35 && a > 0 && a < o.to + 0.3) is(o, Math.max(0, WARNS - o.t) + Math.max(0, a - o.front) / REND.v, h.x + o.c * (q > 0 ? -1 : 1), h.z - o.s * (q > 0 ? -1 : 1)); }
      else if (o.kind === 'rush') { const dx = h.x - o.x, dz = h.z - o.z, a = dx * o.s + dz * o.c, q = dx * o.c - dz * o.s; if (!o.done && Math.abs(q) < RUSH.wide + 0.35 && a > o.front - 1 && a < o.to + RUSH.tip) { const w = 1 - clamp((a - RUSH.tip) / Math.max(0.1, o.to)), k = 1 - w ** (1 / 1.7); is(o, Math.max(0, DARTS + k * CROSS - o.t), h.x + o.c * (q > 0 ? -1 : 1), h.z - o.s * (q > 0 ? -1 : 1)); } }
    }
    return best;
  }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told({ w: k, n, x, z, a, f, m = 1 }) {
    const e = this.ctx.net?.find?.(n); if (!e?.alive) return; if (k === 'leaps') this.leaps(e, true); else if (k === 'opens') this.opens(e, true); else if (k === 'falls') this.falls(e, x, z, m, true); else if (k === 'rends') this.rends(e, x, z, a, m, true); else if (k === 'rushes') this.rushes(e, x, z, a, f, m, true);
  }
}
