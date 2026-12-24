import { hash, makeRng } from '../core/rng.js';
import { yawOf } from '../core/mathx.js';
import { BRIDGE } from '../data/texts.js';
import { Deck } from '../gfx/bridge.js';
import { Ropes } from '../gfx/ropes.js';
import { makeWorld } from '../world/collide.js';
import { leans, rises, walk } from './reach.js';

// The bridge over the gulf (scene `pont`, src/world/scenes.ruines.js). A cart has turned over in the middle of it, and its chest is still in chains. On the other side there is a crowd, and as soon as somebody comes near the bridge it starts to cross.
// Whoever takes the ledge round the gulf hears them go by, and never knows what was in it. Whoever stands in their way is pushed aside, and there is nothing on either side. The chains make a noise: the first of them calls all those who are left, and it takes four of them to open that chest.
// The two posts at the near end hold the whole of it. Whoever cuts them has the bridge fall with all those who are on it, and with the chest if it is still there.
//   still   they wait      goes   they are crossing      called   they are after him      over   nobody else comes. down: the bridge is not there any more
// Several of them: every chain is undone for all of them. The first of them who is there brings the others in.
export const CHAINS = 4, BIG = 1.22;                                                // how many hold the chest, and how much larger than the others it is
const SEEN = 4.2, APART = 1.05, LATE = 0.5;                                         // metres from the bridge at which they start; seconds from one of them to the next, and how much of that changes
const TUG = 1.35, BACK = 0.25;                                                       // seconds: one chain, and until he can take the next one
const FIRST = 1.6, NEXT = 1.7, MOST = 5;                                            // seconds until the first of those who are called, and from one to the next; how many at once
const RAISES = 0.3, STROKE = 0.55, GIVES = 0.35, FALLS = 9.5, OUT = 0.9;            // seconds: his arm, each of the two strokes, until it goes; metres a second each second; seconds until what was on it is out of sight
const IRON = [0.17, 0.165, 0.16], TOLD = 3;

export class Bridge {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.clear(); }
  dispose() { this.clear(); }
  clear() {
    this.deck?.remove(); this.iron?.remove(); for (const s of this.on || []) s.remove?.(); this.deck = this.iron = this.at = this.mark = this.moor = this.box = null; this.on = []; this.state = 'none'; this.left = CHAINS; this.down = this.cutting = false; this.crew = []; this.more = []; this.t = 0; this.next = 0; this.gone = 0; this.said = {};
  }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  say(m, seat) { const { net } = this.ctx; if (net?.busy) net.say('bridge', m, seat); }
  over(p, m = 0) { const { at } = this; return !!at && Math.abs(p.x - at.x) < at.w + 0.35 && p.z < at.a + m && p.z > at.b - m; }

  enter(build) {
    this.clear(); const at = build.marks?.bridge; if (!at) return; const { run } = this, { stage, enemies, hero, director } = this.ctx, by = hero.body?.weapons?.small; this.at = at; this.state = 'still'; this.rng = makeRng(hash(build.seed ?? 1, 827));
    this.crew = enemies.filter((e) => e.trigger === 'pont').sort((a, b) => b.z - a.z); this.more = [...at.more]; director.waits = true; for (const e of this.crew) e.dull = 0;
    this.on = [stage.sprite?.('cart_2', at.cart.x, at.cart.z, { flip: at.s < 0 }), stage.sprite?.('chest', at.chest.x, at.chest.z, { s: BIG })].filter(Boolean);
    if (by?.material && stage.scene) { this.deck = new Deck(stage.scene, by.material, at, hash(build.seed ?? 1, 41)); this.iron = new Ropes(stage.scene, by.material, CHAINS, 0.02, IRON); this.binds(); }
    this.mark = Object.assign(run.marks.add('chains', at.to), { uid: 'chains' }); this.moor = Object.assign(run.marks.add('moor', at.moor), { uid: 'moor' });
  }
  // The chains over the chest: two across it, one round it, one that goes to the cart.
  binds() {
    const { iron, left, at } = this; if (!iron) return; const { x, z } = at.chest, f = z + 0.34, c = at.cart, all = [[[x - 0.52, 0.03, f], [x - 0.2, 0.6, f - 0.04], [x + 0.2, 0.62, f - 0.04], [x + 0.5, 0.03, f]], [[x - 0.56, 0.34, f], [x, 0.3, f + 0.05], [x + 0.56, 0.36, f]], [[x + 0.48, 0.6, f - 0.05], [x + 0.05, 0.36, f + 0.03], [x - 0.5, 0.05, f]], [[x + 0.45, 0.4, f - 0.1], [x + 0.6, 0.35, z - 0.3], [c.x + 0.3, 0.75, c.z + 0.2]]];
    all.forEach((l, i) => iron.lay(i, i < left ? l : l.map(([a, , b], k) => [a + 0.12 * Math.sin(i * 2 + k), 0.02, b + 0.14 + 0.05 * i]), 0.03)); iron.sent();
  }

  // ---- his hands on the chains -------------------------------------------------------------------------------------------
  *undoes(m) {
    const { run, at } = this, { hero, audio } = this.ctx, still = () => hero.alive && hero.phase === 'free' && this.left > 0 && !this.down; if (!still()) return; run.hold(); hero.gaze = yawOf(at.chest.x - hero.x, at.chest.z - hero.z); leans(hero, { id: 'chest' });
    let t = 0, n = 0; yield (dt) => { if (!still()) return true; t += dt; if (t > (n + 1) * 0.42 && t < TUG) { n++; audio.play?.('clang', { gain: 0.1 + 0.04 * n, rate: 0.55 + 0.12 * n }); } return t >= TUG; };
    if (still()) { this.opens(); this.say({ s: 'chain', n: this.left }); } rises(hero); hero.gaze = null; run.release(); yield BACK; m.away = this.left > 0; m.near = 0;
  }
  opens(told = null) {
    if (this.down || !this.left) return; const { audio, stage, bus, ui } = this.ctx; this.left = told ?? this.left - 1; this.binds(); audio.play?.('clang', { gain: 0.3, rate: 0.62 }); ui.buzz?.(12); stage.fx?.dust?.({ x: this.at.chest.x, y: 0.1, z: this.at.chest.z + 0.4 }, 0.3, 3); this.calls();
    if (this.left > 0) return; this.mark.done = true; const { run, at } = this, { hero, world } = this.ctx, c = (this.box = run.marks.add('chest', at.chest)), s = this.on.find((o) => o.id === 'chest') || null;
    Object.assign(c, { id: 'chest', s: BIG, uid: 'pont', who: 'pont', items: [], coins: 0, sprite: s, flip: false }); c.flip = [false, true].sort((a, b) => walk(hero, { ...c, flip: a }, world) - walk(hero, { ...c, flip: b }, world))[0]; if (s) s.flip = c.flip; run.marks.hears(c); if (told === null) bus.emit('deed', { of: 'pont' });
  }

  // ---- the two posts -----------------------------------------------------------------------------------------------------
  *cuts(m) {
    const { run, at } = this, { hero, audio, net } = this.ctx, mates = () => (net?.there || []).some((h) => this.over(h)), still = () => hero.alive && hero.phase === 'free' && !this.down && !this.over(hero, -0.1) && !mates(); if (!still()) return;
    run.hold(); hero.gaze = yawOf(at.moor.x - hero.x, at.a - 0.4 - hero.z); hero.armed = true; yield RAISES;
    for (const k of [0, 1]) if (still()) { hero.body.anim.play?.(k ? 'light1' : 'light2', { wind: 0.2, hit: 0.12, end: 0.3, blend: 0.08 }); audio.play?.('swing_light', { gain: 0.5, rate: 1.1 }); yield STROKE * 0.5; audio.stuff?.('snap', { dur: 0.25, gain: 0.35 + 0.25 * k, rate: 1.2 - 0.3 * k }); yield STROKE * 0.5; }
    if (still()) { this.say({ s: 'cut' }); this.breaks(true); } hero.gaze = null; run.release(); m.away = false;
  }
  breaks(mine = false) {
    if (this.down) return; const { ctx, run } = this, { audio, stage, bus } = ctx; this.down = true; this.gone = 0; this.mine = mine; for (const m of [this.moor, this.mark]) if (m) m.done = true; audio.stuff?.('rope', { dur: 0.6, gain: 0.7, rate: 0.6 }); stage.cam?.shake?.(0.05, 0.4); this.due = GIVES;
    if (mine) bus.emit('deed', { of: 'pont_cut' }); run.lines.say(BRIDGE.cut, 3, 'low', 5);
  }
  // Nothing holds it any more: those who are on it go with it. The land is what it is without it, and those who are left have the ledge.
  goes() {
    const { ctx, at } = this, { build, world, flow, enemies, hero, audio, stage, director, net } = ctx; build.floor.whole = null; const { solids } = world; Object.assign(world, makeWorld(build), { solids }); flow.refresh(); this.deck?.cut(); if (this.box) this.box.done = true;
    for (const m of this.run.marks.list) if (!m.done && this.over(m)) { m.done = true; m.sprite?.remove?.(); m.mesh?.removeFromParent?.(); }
    for (const e of enemies) if (e.alive && this.over(e)) { if (e.strings) continue; e.lastBy = this.mine ? hero : e.lastBy; e.fall(); } if (hero.alive && this.over(hero, -0.2) && !net?.busy) hero.z = at.a + 0.6;
    audio.play?.('body_fall', { gain: 0.9, rate: 0.5 }); audio.stuff?.('knock', { dur: 0.5, gain: 0.9, rate: 0.45 }); stage.cam?.shake?.(0.12, 0.6); stage.fx?.dust?.({ x: at.x, y: 0.1, z: at.a }, 1.2, 12); this.iron?.remove(); this.iron = null; this.more = []; director.waits = this.state === 'still';
    for (const e of this.crew) if (e.alive && !e.strings && !e.aware) { e.spawn.goes = null; director.rouse(e, 0.3 + this.rng.next()); }
    if (this.state !== 'over') this.state = 'called';
  }

  // ---- those on the other side -------------------------------------------------------------------------------------------
  // They walk, and they look at nobody.
  sets(told = false) {
    if (this.state !== 'still') return; const { at } = this, { build } = this.ctx; this.state = 'goes'; this.t = 0; if (!told) this.say({ s: 'go' }); this.tells('go', BRIDGE.come);
    this.crew.forEach((e, i) => { const o = ((i * 0.37) % 1) - 0.5, free = at.s * 0.45; e.sets = i * (APART + this.rng.next() * LATE); e.path = [[at.x + free + o * 0.5, at.b - 0.6], [at.x + free + o * 0.3, (at.a + at.b) / 2], [at.x + free + o * 0.5, at.a + 0.8], [build.entry.x + o, build.entry.z]]; });
  }
  calls(told = false) {
    if (this.state === 'called' || this.state === 'over' || this.state === 'none') return; const { director } = this.ctx; this.state = 'called'; this.t = 0; this.next = FIRST; if (!told) this.say({ s: 'call' });
    for (const e of this.crew) e.dull = 1; for (const e of this.crew) if (e.alive && !e.aware && !e.strings) { e.path = null; e.spawn.goes = null; director.rouse(e, 0.2 + this.rng.next() * 0.9); }
  }
  tells(k, line) { if (this.said[k]) return; this.said[k] = true; this.run.lines.say(line, TOLD, 'low', 5); }
  update(dt) {
    if (this.state === 'none' || !(dt > 0)) return; const { hero, director, bus } = this.ctx, { at } = this; this.deck?.step(dt);
    if (this.due > 0 && (this.due -= dt) <= 0) { this.due = 0; this.goes(); }
    if (this.down && !this.due && this.gone < OUT) { this.gone += dt; const y = -0.5 * FALLS * this.gone ** 2; for (const s of this.on) { s.y = y; s.turn = (s.turn || 0) + dt * 0.8; s.alpha = Math.max(0, 1 - this.gone / OUT); if (this.gone >= OUT) s.remove(); } }
    if (hero.alive && !this.down && Math.hypot(hero.x - at.moor.x, hero.z - at.moor.z) < 1.5) this.tells('moor', BRIDGE.moor);
    if (this.state === 'still') { if (hero.alive && this.run.playing && hero.z < at.a + SEEN) this.sets(); if (this.crew.some((e) => !e.alive || e.aware)) this.calls(); return; }
    this.t += dt; if (this.state === 'goes') { for (const e of this.crew) if (e.path && this.t > e.sets && !e.strings) { e.spawn.goes = e.path; e.path = null; } if (this.crew.some((e) => e.aware || (!e.alive && !e.gone))) this.calls(); else if (this.crew.every((e) => e.gone || !e.alive)) director.waits = false; return; }
    if (this.state !== 'called') return; if (this.leads) this.others(dt);
    if (!this.more.length && !this.crew.some((e) => e.alive && !e.gone)) { this.state = 'over'; director.waits = false; this.say({ s: 'over' }); if (!this.down) bus.emit('deed', { of: 'pont_end' }); }
  }
  others(dt) {
    const { director, hero, build } = this.ctx; if (!this.more.length) { director.waits = false; return; } if ((this.next -= dt) > 0 || this.crew.filter((e) => e.alive && !e.gone).length >= MOST) return; this.next = NEXT * (0.7 + 0.6 * this.rng.next());
    const l = [...build.exits, this.at.far].filter((p) => Math.hypot(p.x - hero.x, p.z - hero.z) > 6), p = l.find((q) => !director.visible(q, 0.5)) || l[0]; if (!p) return; const e = director.add({ ...this.more.shift(), x: p.x, z: p.z + 0.8, yaw: 0, trigger: 'hunt', group: 'pont' }); this.crew.push(e); if (director.visible(e, 0)) e.emerge?.();
  }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told({ s, n }) { if (this.state === 'none') return; if (s === 'go') this.sets(true); else if (s === 'call') this.calls(true); else if (s === 'chain') { if (n < this.left) this.opens(n); } else if (s === 'cut') this.breaks(); else if (s === 'over' && this.state !== 'over') { this.state = 'over'; this.more = []; this.ctx.director.waits = false; } }
  welcomes(seat) { if (this.state === 'none' || this.state === 'still') return; this.say({ s: 'go' }, seat); if (this.state !== 'goes') this.say({ s: 'call' }, seat); if (this.left < CHAINS) this.say({ s: 'chain', n: this.left }, seat); if (this.down) this.say({ s: 'cut' }, seat); if (this.state === 'over') this.say({ s: 'over' }, seat); }
}
