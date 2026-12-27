import { STANDS, TIED, tiedOn } from '../data/girdle.js';
import { WINCH } from '../data/texts.js';
import { Ropes } from '../gfx/ropes.js';
import { EDGE, hauls } from '../anim/rim.js';
import { J } from '../anim/skeleton.js';
import { clamp, lerp, smooth } from '../core/mathx.js';
import { land, lip } from '../world/brink.js';
import { air, onFloor, solidAt } from '../world/collide.js';
import { qmuli, qrot } from '../anim/flat.js';

// A man who lives where the land ends has tied a rope round his waist (stayer.js, boons.roped). The first time something throws him over an edge, it catches on a stone and holds him: he hangs over the void, climbs back (src/anim/rim.js), and it has given way.
// The White Lady holds out her hand to whoever has asked for it (graces.js): the same, without a rope.
// Several of them: the others see him go over and come back. The rope is on his own screen only.
const ROUND = 0.42, ASIDE = [0, 0.3, -0.3, 0.6, -0.6, 0.9, -0.9], ROOM = 0.3, BACK = 2.8;                            // metres: how much of the ground says which way an edge looks; where else along it he can climb back; what has to be free round him, and how far he goes, before he is where one walks
const STONE = { near: 0.9, far: 3.2, best: 1.7, aside: 0.5, size: 0.7 }, DEEP = 1.34, LIP = 0.02, LOOSE = 0.75;         // metres from the edge: the stone it catches on, and how large it is when there was none; how far under the edge his waist stops; how high the rope goes over it; what hangs from him afterwards
const CREAKS = [0.94, 1.22, 1.5], TURNS = 0.3;                                                                        // seconds of his gesture; until the edge has the rope

export class Tether {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.fall = null; this.left = []; this.on = null; }
  reset() { this.leaves(); this.sees(); }
  enter() { this.leaves(); }
  leaves() { this.fall?.rope.remove(); this.fall = null; for (const o of this.left) o.remove(); this.left.length = 0; }
  dispose() { this.leaves(); }

  // It is round his waist for as long as it holds, whatever he has on.
  sees() {
    const b = this.ctx.hero.body, want = this.run.boons.roped && b?.asset ? tiedOn(b.asset.look) : null; if (!b?.has) return; for (const id of TIED) if (id !== want && b.has(id)) b.unties(id); if (want && !b.has(want)) b.fasten(want);
  }

  // Where the land stops that way, which way that edge looks, where he can climb back on it, and the nearest place where one walks (home). null: nowhere.
  edge(h, ux, uz) {
    const { world, build } = this.ctx, q = build?.relief, on = (x, z) => land(q, world, x, z), r = lip(q, world, h.x, h.z, ux, uz); if (r === Infinity) return null;
    const ex = h.x + ux * r, ez = h.z + uz * r; let nx = 0, nz = 0, best = null; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2, x = Math.cos(a), z = Math.sin(a); if (!on(ex + x * ROUND, ez + z * ROUND)) { nx += x; nz += z; } }
    const l = Math.hypot(nx, nz); if (l < 1) { nx = ux; nz = uz; } else { nx /= l; nz /= l; }
    for (const k of ASIDE) {
      const ax = ex - nz * k - nx * 0.7, az = ez + nx * k - nz * 0.7; if (!on(ax, az)) continue; const d = lip(q, world, ax, az, nx, nz, 1.6) - EDGE; if (d === Infinity) continue; const x = ax + nx * d, z = az + nz * d; if (!on(x, z) || solidAt(x, z, 0.1, world)) continue;
      for (let b = 0; b < BACK; b += 0.1) { const u = x - nx * b, v = z - nz * b; if (!onFloor(u, v, world) || air(u, v, u, v, world, 0) < ROOM) continue; const c = Math.abs(k) + b * 0.6; if (!best || c < best.c) best = { c, x, z, nx, nz, home: { x: u, z: v } }; break; }
    }
    return best;
  }
  // What it catches on: something that stands there, or stones nobody had seen.
  stone(at) {
    const { stage, world } = this.ctx, ex = at.x + at.nx * EDGE, ez = at.z + at.nz * EDGE; let best = null, least = 9;
    for (const s of world.solids || []) { if (s.off || s.type !== 'circle' || s.r > 0.8 || !(s.h > 0.12)) continue; const x = s.x - ex, z = s.z - ez, d = Math.hypot(x, z), v = Math.abs(d - s.r - STONE.best); if (d - s.r < STONE.near || d - s.r > STONE.far || -(x * at.nx + z * at.nz) < d * 0.6 || v > least) continue; least = v; best = { x: s.x - (x / d) * s.r, z: s.z - (z / d) * s.r }; }
    if (best) return best; const x = ex - at.nx * STONE.best - at.nz * STONE.aside, z = ez - at.nz * STONE.best + at.nx * STONE.aside; if (stage.sprite) this.left.push(stage.sprite('rubble_b', x, z + 0.06, { s: STONE.size, alpha: 0 })); return { x, z };
  }

  // He goes over. false: nothing holds him.
  catches({ x, z }) {
    const { ctx, run } = this, { hero, stage, feel, audio } = ctx, { boons } = run; const hand = !boons.roped && run.graces.acts('main'); if (!boons.roped && !hand) return false; const at = this.edge(hero, x, z); if (!at) return false; this.leaves(); this.sees(); boons.roped = false;
    const { marks } = hauls(hero.body.asset).get('rim_haul').def, by = hand ? at.home : this.stone(at), over = [at.x + at.nx * EDGE, LIP, at.z + at.nz * EDGE], m = hero.body.weapons?.small?.material, rope = m && stage.scene && !hand ? new Ropes(stage.scene, m, 2, -99) : NONE;
    this.fall = { at, hand, by: [by.x, 0.1, by.z], lip: over, rope, marks, was: 0, end: null, long: DEEP + Math.hypot(over[0] - by.x, over[2] - by.z) };
    hero.hangs(at, Math.atan2(-at.nx, -at.nz), 'rim_haul', marks.end); this.sees(); run.look(at.x + at.nx * 0.5, at.z + at.nz * 0.5 + 0.75, 1, 1.5); feel.slow(0.4, 0.34); audio.stuff?.('grunt', { dur: 0.4, gain: 0.5, made: true }); ctx.bus.emit('caught', { hero, at }); if (hand) run.graces.comes(at.home.x, at.home.z); return true;
  }

  // Every picture. Its waist is where his body is, the rest of it follows.
  update() {
    this.sees(); const f = this.fall; if (!f) return; const { ctx, run } = this, { hero, stage, feel, audio } = ctx, b = hero.body, { marks: M, at } = f, t = hero.floor?.clip === 'rim_haul' ? hero.floor.up : M.end + 1, past = (k) => f.was < k && t >= k, dust = (n) => stage.fx?.dust?.({ x: f.lip[0], y: 0.03, z: f.lip[2] }, 0.24, n);
    if (past(M.tight)) { feel.stop(0.07); stage.cam?.kick?.(at.nx, at.nz + 0.6, 0.26); ctx.ui.buzz?.(34); if (!f.hand) audio.stuff?.('rope', { dur: 0.7, gain: 0.6, rate: 0.8 }); audio.play?.('hit_body', { gain: 0.5, rate: 0.8 }); audio.stuff?.('grunt', { dur: 0.5, gain: 0.5, rate: 0.86, made: true }); dust(5); }
    for (const k of CREAKS) if (past(k) && !f.hand) audio.stuff?.('rope', { dur: 0.4, gain: 0.22, rate: 0.9 + k * 0.1 }); if (past(CREAKS[0])) audio.stuff?.('breath', { dur: 1.1, gain: 0.4 });
    for (const k of M.grips) if (past(k)) { audio.stuff?.('slap', { dur: 0.16, gain: 0.45, rate: 0.8 }); dust(2); }
    if (past(M.snaps)) { if (!f.hand) audio.stuff?.('snap', { dur: 0.24, gain: 0.7, rate: 0.8 }); stage.cam?.kick?.(at.nx, at.nz + 0.5, 0.12); ctx.ui.buzz?.(18); dust(4); this.gives(); }
    if (past(M.heaves)) audio.stuff?.('grunt', { dur: 0.6, gain: 0.45, rate: 0.92, made: true }); if (past(M.knee)) { audio.stuff?.('breath', { dur: 1, gain: 0.4, rate: 0.9 }); run.look(null); }
    for (const o of this.left) o.alpha = Math.min(1, t / 0.12); f.was = t; if (t >= M.end || !b) { this.lies(); run.look(null); if (hero.alive && !f.hand) run.lines.say(WINCH.gone, 3, 'low', 4); return; }
    this.draws(t);
  }
  // Where it is tied, on his belly.
  waist() { const { pos, quat, skel } = this.ctx.hero.body, k = J.Spine02; qmuli(Q, 0, quat, k * 4, skel.bindQuat, k * 4); qrot(V, 0, Q, 0, ...STANDS); return [pos[k * 3] + V[0], pos[k * 3 + 1] + V[1], pos[k * 3 + 2] + V[2]]; }
  // It goes from his waist over the edge to the stone. It is always as long: what is not pulled hangs.
  draws(t) {
    const f = this.fall, { rope: r, lip, by, marks: M } = f, w = this.waist();
    if (f.end !== null) { this.hangs(w, t); r.lay(1, [f.torn, [lerp(lip[0], by[0], 0.3), 0.02, lerp(lip[2], by[2], 0.3)], by], 0); r.sent(); return; }
    const k = smooth(clamp((t - M.over * 0.5) / TURNS)), over = [lerp(lerp(w[0], by[0], 0.5), lip[0], k), lerp(0.03, lip[1], k), lerp(lerp(w[2], by[2], 0.5), lip[2], k)], c = dist(w, over), more = Math.max(0, f.long - c - dist(over, by)), sag = Math.min(Math.sqrt(0.375 * c * more), w[1] > 0 ? w[1] * 0.8 : 1.2); r.lay(0, [w, over, by], sag); r.lay(1, [by, [by[0], by[1] + 0.001, by[2]]], 0); r.sent();
  }
  // Between the edge and him.
  gives() { const f = this.fall; f.end = [...f.lip]; f.torn = [f.lip[0] - f.at.nx * 0.1, 0.02, f.lip[2] - f.at.nz * 0.1]; }
  // What is left at his waist follows him, late. On the land it drags behind him.
  hangs(w, t) {
    const f = this.fall, { at, end } = f, on = w[1] > 0.1, to = on ? [at.x + at.nx * (EDGE - 0.12) - at.nz * 0.2, 0.02, at.z + at.nz * (EDGE - 0.12) + at.nx * 0.2] : [w[0] + at.nx * 0.05, w[1] - LOOSE, w[2] + at.nz * 0.05], k = 1 - Math.exp(-Math.max(0, t - f.was || 1 / 60) * 60 * 0.12); for (let i = 0; i < 3; i++) end[i] += (to[i] - end[i]) * k;
    f.rope.lay(0, [w, end], on ? Math.max(0, w[1] * 0.3) : 0.04);
  }
  // He is on his feet: it stays on the ground.
  lies() {
    const f = this.fall, { at, rope } = f, p = (u, v) => [at.x + at.nx * u - at.nz * v, 0.022, at.z + at.nz * u + at.nx * v]; if (f.end === null) this.gives(); rope.lay(0, [p(0.02, 0.3), p(0.2, 0.16), p(0.3, 0.34), p(0.46, 0.2)], 0); rope.lay(1, [f.torn, [lerp(f.lip[0], f.by[0], 0.3), 0.02, lerp(f.lip[2], f.by[2], 0.3)], f.by], 0); rope.sent(); this.left.push(rope); this.fall = null;
  }
}
const Q = new Float32Array(4), V = new Float32Array(3), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), NONE = { lay() {}, sent() {}, remove() {} };
