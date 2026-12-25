import { lives } from '../data/climb.js';
import { hash, makeRng } from '../core/rng.js';
import { ENEMIES } from '../data/enemies.js';
import { TREE } from '../data/texts.js';
import { yawOf } from '../core/mathx.js';
import { nearestFloor } from '../world/collide.js';
import { dealt, given, pocket } from './pockets.js';
import { offer } from './loot.js';

// The great oak and those who hang from it (scenes.foret.js: pendus). Whoever stops under one of the lowest cuts his rope, and he comes down with what he had on him. Nothing asks for it: one can walk under the branches.
// Some of them get up. One of them, perhaps, for the first rope; more of them each time, and then it is not only the one who has just come down: others lie there already, and the ropes of those higher up give way.
// The highest hangs from a rope that is made fast to the trunk. He was a guard, he always gets up, never alone, and he keeps what he has until he is down for good.
// When there are several of them, whoever cuts a rope says which one it was and who gets up, and it is he who puts them there. A rope is only cut once.
//   gift    what each of the lowest has: a purse, a ring, a weapon, something else
export const NECK = { hung_a: 1.48, hung_b: 1.41, hung_c: 1.48, hung_d: 1.41, hung_top: 1.5 };               // metres from his feet to where the rope holds him
const LAID = { hung_a: 'laid_a', hung_c: 'laid_a', hung_b: 'laid_b', hung_d: 'laid_b' }, WHO = { hung_a: 'frais', hung_c: 'frais', hung_b: 'frais_f', hung_d: 'frais_f', hung_top: 'garde' };
const MORE = 0.5, MOST = 5, UP = 7, WITH = 2;                                        // how many more get up with each rope; how many at once, and how many of them there can be; how many come with the highest
const LIES = [0.75, 1.7], GIVES = [0.3, 1.5], STRONG = 1.9, HALE = 3;                // seconds on the ground before he gets up, seconds until the other ropes give way; how much stronger than a guard the highest is; one in so many has all his strength
const RAISES = 0.3, CUTS = 0.42, FALLS = 11, TELLS = 2.6, GLINT = 1.4;               // seconds: his arm goes up, the edge is through; metres a second, each second; metres from which he is told, once; seconds from one gleam to the next

export class Tree {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.off = this.ctx.bus.on('kill', (e) => { if (this.at && e.target?.spawn?.hanged > 1) this.leaves(e.target); }); this.clear(); }
  dispose() { this.off?.(); this.clear(); }
  clear() { for (const h of this.hung || []) h.sprite?.remove?.(); this.at = null; this.hung = []; this.due = []; this.n = 0; this.gleam = 0; this.said = {}; }
  get leads() { const { net } = this.ctx; return !net?.busy || net.leads; }
  get top() { return this.hung.find((h) => h.id === 'hung_top'); }

  // state: hangs, falls, lies, up (he has got to his feet, or he is about to)
  enter(build) {
    this.clear(); const at = build.marks?.tree; if (!at) return; const { stage, kit } = this.ctx; this.at = at; this.rng = makeRng(hash(build.seed ?? 1, 919)); kit.bodies?.([{ type: 'garde' }, { type: 'frais' }, { type: 'frais_f' }]);
    this.hung = at.hung.map((h, i) => ({ ...h, i, state: 'hangs', v: 0, sprite: stage.sprite?.(h.id, h.x, h.z, { y: h.y + NECK[h.id], wall: 0, flip: h.flip }) || null }));
    for (const h of this.hung) if (h.to) h.mark = Object.assign(this.run.marks.add('rope', h.to), { uid: 'rope ' + h.i, i: h.i });
  }

  // ---- he cuts one ----------------------------------------------------------------------------------------------------
  *cuts(m) {
    const { run } = this, { hero, audio } = this.ctx, h = this.hung[m.i], still = () => hero.alive && hero.phase === 'free' && h.state === 'hangs'; if (!still()) return;
    run.hold(); const top = h === this.top; hero.gaze = top ? yawOf(this.at.x - hero.x, this.at.z - hero.z) : yawOf(h.x - hero.x, h.z - 0.6 - hero.z); hero.armed = true; if (top) run.look(this.at.x, this.at.z - 1.5, 0.6, 0.94); yield RAISES;
    if (still()) { hero.body.anim.play?.('light2', { wind: 0.2, hit: 0.12, end: 0.3, blend: 0.08 }); audio.play?.('swing_light', { gain: 0.5, rate: 1.2 }); yield CUTS - 0.14; if (still()) this.cut(m.i); yield 0.25; }
    hero.gaze = null; run.look(null); run.release(); m.away = false;
  }
  // Who gets up this time: him first, more often than not, then those who lie there, then those who still hang higher up.
  wakes(h) {
    const { rng } = this, { director } = this.ctx, top = h === this.top, free = Math.max(1, UP - director.alive), n = Math.min(top ? WITH + 1 + Math.floor(this.n * MORE) : Math.floor(this.n * MORE + rng.next()), MOST, top ? Math.max(3, free) : free), l = [];
    if (n > 0 && (top || rng.chance(0.65))) l.push(h.i); const lie = rng.shuffle(this.hung.filter((q) => q.state === 'lies')), high = rng.shuffle(this.hung.filter((q) => q.state === 'hangs' && !q.to && q !== h)); while (l.length < n) { const q = (lie.length && (!high.length || rng.chance(0.4)) ? lie : high).pop(); if (!q) break; l.push(q.i); }
    if (l.length < n && !l.includes(h.i)) l.push(h.i); return l;
  }
  cut(i) { const h = this.hung[i]; if (!h || h.state !== 'hangs') return; this.n++; const up = this.wakes(h); this.gives(i, up, true); this.ctx.net?.say?.('tree', { i, up }); this.ctx.bus.emit('deed', { of: 'tree' }); }
  gives(i, up, mine = false) {
    const { audio } = this.ctx, h = this.hung[i]; if (h.mark) h.mark.done = true; this.drops(h, true); audio.stuff?.('rope', { dur: 0.3, gain: 0.4, rate: 1.3 });
    up.forEach((j, k) => { const q = this.hung[j]; if (q.state === 'up') return; q.wakes = true; const wait = j === i ? 0 : GIVES[0] + ((k * 0.37 + j * 0.13) % 1) * (GIVES[1] - GIVES[0]); this.due.push({ q, mine, at: wait, falls: q.state === 'hangs' && j !== i, left: LIES[0] + ((j * 0.31) % 1) * (LIES[1] - LIES[0]) }); });
  }
  drops(h, gift = false) { if (h.state !== 'hangs') return; h.state = 'falls'; h.v = 0; h.gift = gift ? h.gift : null; if (h.mark) h.mark.done = true; }

  // ---- they are on the ground -----------------------------------------------------------------------------------------
  ear(p) { const { director } = this.ctx; return director.from ? director.from(p) : {}; }
  lands(h) {
    const { stage, audio } = this.ctx; h.state = 'lies'; h.y = 0; h.sprite?.remove?.(); h.sprite = stage.sprite?.(LAID[h.id] || 'laid_a', h.x, h.z, { flip: h.flip }) || null;
    audio.play?.('body_fall', { gain: 0.75, rate: h.id === 'hung_top' ? 0.8 : 1, ...this.ear(h) }); stage.fx.dust?.({ x: h.x, y: 0.05, z: h.z }, 0.6, 6); stage.cam?.shake?.(0.03, 0.2); if (h.gift) this.spills(h);
  }
  // What he had on him goes a little further than he does.
  spills(h) {
    const { run } = this, { world } = this.ctx, side = h.x < this.at.x ? 1 : -1, p = nearestFloor(h.x + side * 0.55, h.z + 0.6, world, 0.35, {}), t = dealt(run, 40 + h.i, (rng) => (h.gift === 'purse' ? { coins: 7 + Math.floor(rng.next() * 9) } : h.gift === 'ring' ? pocket(run, 'hanged') : offer(run, 1, { weapon: h.gift === 'arm' ? 1 : 0.35, dark: 1 })[0])); if (!t) return;
    const m = run.marks.add(t.coins ? 'stash' : 'rest', { x: p.x, z: p.z }); Object.assign(m, t.coins ? { coins: t.coins } : { items: [t] }, { uid: 'hung ' + h.i, after: 0.25, falls: true }); run.marks.hears(m);
  }
  rises(q, mine) {
    if (q.state === 'up') return; q.state = 'up'; q.sprite?.remove?.(); q.sprite = null; if (!mine) return; const { director, hero } = this.ctx, top = q.id === 'hung_top', type = WHO[q.id];
    const e = director.add({ type, x: q.x, z: q.z, yaw: yawOf(hero.x - q.x, hero.z - q.z), trigger: 'wake', pose: 'lie', group: 'tree', hanged: top ? 2 : 1, weak: !top && q.i % HALE > 0, ...(top && { hp: ENEMIES[type].hp * STRONG * lives(this.ctx.build.climb) }) }); director.cleared = false; e.getUp();
  }
  // The highest is down for good.
  leaves(e) { const { run } = this, { director, world, bus } = this.ctx; bus.emit('deed', { of: 'tree_end' }); const z = e.z + 0.7, m = run.marks.add('rest', director.kit.onFloor(e.x, z, world) ? { x: e.x, z } : e); Object.assign(m, { items: given(run, 39, true, false), after: 1.2, falls: true, uid: 'hung top' }); run.marks.hears(m); }

  // ---- the others -----------------------------------------------------------------------------------------------------
  told({ i, up, all }) {
    if (!this.at) return; if (all) { all.forEach((s, j) => { const h = this.hung[j]; if (!h || !s || h.state !== 'hangs') return; if (h.mark) h.mark.done = true; h.gift = null; h.sprite?.remove?.(); if (s > 1) { h.state = 'up'; h.sprite = null; } else { h.y = 0; this.lands(h); } }); this.n = i; return; }
    const h = this.hung[i]; if (!h) return; this.n++; if (h.state === 'hangs') this.gives(i, up || []);
  }
  welcomes(seat) { if (this.at && this.n && this.leads) this.ctx.net.say('tree', { i: this.n, all: this.hung.map((h) => (h.state === 'hangs' ? 0 : h.state === 'up' || h.wakes ? 2 : 1)) }, seat); }

  // ---- every step -----------------------------------------------------------------------------------------------------
  tells(k, line) { if (this.said[k]) return; this.said[k] = true; this.run.lines.say(line, 3.2, 'low', 5); }
  step(dt) {
    if (!this.at || this.run.state !== 'place') return; const { hero, stage } = this.ctx;
    for (const h of this.hung) if (h.state === 'falls') { h.v += FALLS * dt; h.y -= h.v * dt; if (h.y <= 0.04) this.lands(h); else if (h.sprite) h.sprite.y = h.y + NECK[h.id]; }
    if (this.due.length) this.due = this.due.filter((o) => { if ((o.at -= dt) > 0) return true; if (o.falls) { o.falls = false; this.drops(o.q); } if (o.q.state === 'hangs' || o.q.state === 'falls') return true; if ((o.left -= dt) > 0) return true; this.rises(o.q, o.mine); return false; });
    if (this.run.playing && hero.alive) for (const h of this.hung) if (h.to && h.state === 'hangs' && Math.hypot(h.to.x - hero.x, h.to.z - hero.z) < (h === this.top ? 1.6 : TELLS)) this.tells(h === this.top ? 'top' : 'low', h === this.top ? TREE.top : TREE.low);
    if ((this.gleam -= dt) <= 0) { this.gleam = GLINT; const l = this.hung.filter((h) => h.state === 'hangs' && (h.gift || h.id === 'hung_top')); if (l.length) { const h = l[Math.floor(Math.random() * l.length)]; stage.fx.glint?.({ x: h.x + (h.flip ? -0.2 : 0.2), y: h.y + 0.75, z: h.z + 0.05 }, 0.8); } }
  }
}
