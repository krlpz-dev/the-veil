import { ENEMIES } from '../data/enemies.js';
import { RISE } from '../data/climb.js';
import { BIOMES } from '../data/biomes.js';
import { Enemy } from '../actors/enemy.js';
import { Animal } from '../actors/animal.js';
import { clamp, damp, wrapPi } from '../core/mathx.js';
import { bus as mainBus } from '../core/bus.js';
import * as collide from '../world/collide.js';
import { Flow } from '../world/flow.js';
import { Strike } from '../combat/strike.js';
import { applyHit } from '../combat/apply.js';
import { lot, PERSON, throatOf, turnOf, voices } from '../audio/throats.js';

// Holds every corpse of a place: who sleeps, who hunts, who has the right to strike now, who is still to come.
// Fair rules live here: nobody strikes from outside the picture, two at a time, never two blows landing together,
// no blow lands within 0.75 s of being noticed, a breath after each wound.
// They get hungrier near the end of the way, and hungrier still each time he has looked into the pupil: they wait less, a third pair of hands comes in, then a fourth.
const LEAVES = 0.2, waiting = (e) => !!(e.brain.patient || typeof e.brain.calm === 'string');      // how much of him is seen in a hedge (park.js); somebody who only waits for what he will say (ring.js, oldest.js)
const MAX_ALIVE = 12, HANDS = 2, SURPRISE = 0.75;
const VIEW = { w: 4.05, up: 12.5, down: 11 }, WIDE = { w: 9.6, up: 6.4, down: 5.6 };            // metres round the camera that a phone shows; and when it lies on its side
// What the big crowns hide behind them: centre (sideways, then metres behind the foot) and half sizes of the patch of ground.
const CROWNS = { tree_oak_a: [-0.2, 4.1, 3.3, 3.1], tree_oak_b: [-1.4, 3.9, 2.7, 3], tree_yew: [0.3, 3.9, 2.8, 2.9] };

// What gives way under the weight of a big one (plows). Not what lights the place, and not what has something in it.
const BREAKS = /^(barrel|crates|cart|chair|bench|table_long|fence|loom|scaffold|weapon_rack|coffins|firewood|cairn|grave_[ab]|grave_man|stakes|thorn_dead|tree_red|bush_|column_broken|rubble_a|trough|timbers|slates|tree_burnt|pot$|drywall|ropeposts|rope_stake|hawthorn|spyglass|firebasket|bier|coffin_open|urns|bone_stack|stalagmites|cone_|pit_prop|pickaxes|driftwood|nets|pots_wicker|cask_sunk|oar_)/, STONE = /^(cairn|grave|column|rubble|slates|pot|drywall|urns|stalagmites|cone_)/, BONE = /^bone_/;
const keeps = (build, s) => { const m = build.marks || {}; return [m.chest, m.loot, m.meet, m.trader, m.page, m.fire, m.lock, ...(m.stash || [])].some((q) => q && Math.hypot(q.x - (s.x ?? s.x1), q.z - (s.z ?? s.z1)) < s.r + 0.6); };
const breaks = (build, s) => (s.frail ??= s.prop !== undefined && BREAKS.test(build.props[s.prop]?.id || '') && !keeps(build, s));

const CLOSE = 3.2;                                                               // metres: those who are after one another only count for him when they are that near
const STAYS = 1.4;                                                               // seconds the picture stays open round somebody who has struck, or who has just come out
const NEARBY = 7.5;                                                             // metres: from there on nobody kneels down with one of them after him
export class Director {
  constructor(ctx) {
    this.ctx = ctx; ctx.director = this;
    ctx.bus ||= mainBus; ctx.enemies ||= [];
    this.kit = { ...collide, Strike, applyHit, ...(ctx.kit || {}) };
    this.talk = []; this.worded = 0; this.silent = 0; this.time = 0; this.frozen = false; this.tempo = 1; this.stealth = 1; this.din = 0; this.threat = 0; this.mercy = 0; this.lastStart = -9;
    this.noise = 0; this.sound = { x: 0, z: 0, t: -9 };
    this.holders = []; this.later = []; this.arrivals = []; this.rouses = []; this.targets = [];
    this.cleared = true; this.hushed = false; this.grip = null; this.dt = 1 / 120; this.count = 0; this.kills = 0; this.released = -9; this.presence = 4; this.shadow = 0; this.look = 0; this.crowd = 0; this.behind = 0; this.dim = 0; this.early = false; this.hunger = 0; this.crowns = []; this.tall = []; this.shown = [];
    const on = (n, f) => ctx.bus.on(n, f);
    this.off = [
      on('hurt', () => { this.mercy = this.time + 0.8 - 0.2 * Math.min(this.hunger, 1.5); }),
      on('kill', (k) => this.onKill(k)),
      on('hit', (h) => { if (h.attacker === ctx.hero) this.heard(7); }),
      on('clash', () => this.heard(9)),
      on('foot', (f) => this.onFoot(f)),
    ];
    this.pl = { x: 0, y: 0, z: 0, set: put }; this.pr = { x: 0, y: 0, z: 0, set: put }; this.ph = { x: 0, y: 0, z: 0, set: put };
  }
  destroy() { this.leave(); for (const f of this.off) f(); }

  // ------------------------------------------------------------ places
  enter(build, followers = []) {
    this.leave(); this.trails = []; this.waits = false;                                                    // waits: there are more to come, even when nobody is left (bell.js)
    const c = this.ctx, step = build.step ?? c.run?.step ?? 0, depth = c.meta?.depth ?? 0;
    this.build = build; this.kit = { ...collide, Strike, applyHit, ...(c.kit || {}) };
    this.time = 0; this.mercy = 0; this.lastStart = -9; this.noise = 0; this.count = 0; this.kills = 0; this.released = -9; this.presence = 3; this.threat = 0;
    this.tempo = clamp(1.12 - 0.02 * step - 0.05 * depth, 0.85, 1.15) * (1 - RISE.quick * (build.climb || 0)); this.early = step <= 1 && depth === 0;      // the first place teaches
    this.hunger = (build.kind === 'boss' ? 0 : clamp((step - 4) / 4)) + 0.5 * depth + RISE.hunger * (build.climb || 0);
    this.frozen = false; this.wide = this.through = null; this.opened = 0; this.dim = 0; if (c.stage) c.stage.shown = this.shown;
    this.crowns = (build.props || []).filter((p) => CROWNS[p.id]).map((p) => { const [u, b, rx, rz] = CROWNS[p.id], s = p.s || 1; return { x: p.x + u * s * (p.flip ? -1 : 1), z: p.z - b * s, rx: rx * s, rz: rz * s, fx: p.x, fz: p.z }; });
    this.tall = (build.solids || []).filter((q) => q.type === 'seg' && (q.seen ?? q.h) > 1.3 && Math.abs(q.x2 - q.x1) > 0.05).map((q) => (q.seen ? { ...q, h: q.seen } : q));       // seen: a wall that is drawn lower than it is
    this.entering = true; let nid = 0;                                                       // these are the same for everybody who comes in: nobody has to announce them
    for (const s of build.spawns || []) {
      const spec = { ...s, weak: !!s.weak, nid: ++nid };
      this.count++;
      if (s.trigger === 'later' || this.ctx.enemies.length >= MAX_ALIVE) this.later.push(spec); else this.add(spec);
    }
    (followers || []).slice(0, 3).forEach((f, i) => { this.count++; this.arrivals.push({ at: 3 + i * 0.55, spec: { ...f, trigger: 'hunt', group: 'followers', nid: 900 + i } }); }); this.entering = false;
    this.cleared = this.count === 0;
  }
  add(spec) {
    const e = new (ENEMIES[spec.type]?.beast ? Animal : Enemy)(spec.type, spec, this.ctx);
    if (e.def.plows && !this.through && this.ctx.world) { const w = this.ctx.world; this.through = new Flow(Object.assign(Object.create(w), { solids: w.solids.map((s) => (breaks(this.ctx.build, s) ? { ...s, off: true } : s)) }), { radius: e.radius + 0.05 }); }          // for him they are not there
    if (e.radius > 0.6 && !this.wide && this.ctx.world) this.wide = new Flow(this.ctx.world, { radius: e.radius + 0.05 });       // the big ones do not pass everywhere
    e.group = spec.group; e.trigger = spec.trigger || 'sight';
    const pose = spec.pose || (e.trigger === 'wake' ? 'lie' : 'stand');
    if (e.husk) { this.count--; this.ctx.enemies.push(e); return e; }                       // one of the dead, among them: nobody has to know about it
    if (e.trigger !== 'hunt') { if (pose === 'lie') e.lieDown(); else if (e.trigger === 'wake') e.sleep(pose); }
    if (e.trigger === 'near') e.dull = 0.6;                       // lost in what it does: it must feel you close
    if (spec.still || e.baits) { e.still = true; this.count--; }             // never moves, never counts, unless something wakes it (enemy.js: stirs)
    this.ctx.enemies.push(e); this.ctx.net?.born(e, this.entering);
    if (e.trigger === 'hunt') { e.aware = true; e.noticedAt = this.time; e.eyesTo = 0.8; this.ctx.bus.emit('notice', { who: e }); e.brain.go(e.brain.home || 'hunt'); }
    return e;
  }
  // Somebody who was sent. It comes out of the black, it knows where he is, and it does not belong to this place: the place is not less empty when it is dead.
  hunter(spec, x, z) {
    const c = this.ctx, out = this.kit.nearestFloor ? this.kit.nearestFloor(x, z, c.world, 0.4, {}) : { x, z };
    const e = this.add({ ...spec, x: out.x, z: out.z, yaw: Math.atan2(c.hero.x - out.x, c.hero.z - out.z), trigger: 'hunt', group: 'hunt', hunter: true }); return e;
  }
  leave() {
    for (const e of this.ctx.enemies) { e.saying?.stop?.(0.4); e.dispose(); }
    this.ctx.enemies.length = 0; this.holders.length = 0; this.later.length = 0; this.arrivals.length = 0; this.rouses.length = 0; this.shown.length = 0; this.cleared = true; this.hushed = false;
  }
  // Those who were after you when you left. Ask before leave().
  get followers() {
    return this.ctx.enemies.filter((e) => e.alive && e.aware && !e.hunter && !e.def.trails && !e.pair?.tied && e.legs === 2 && !e.doom && !e.weak && e.type !== 'noble' && !e.def.big && !e.def.beast && e.type !== 'precedent' && !e.def.living && e.d < 12)
      .sort((a, b) => a.d - b.d).slice(0, 3).map((e) => ({ type: e.type, hp: e.left(0.4), weapon: (!e.split && e.weapon) || '', look: e.spawn.look, missing: e.missing, ...(e.body.worn && { wears: e.body.worn, board: e.board }), x: 0, z: 0, yaw: 0 }));
  }

  // ------------------------------------------------------------ one step
  step(dt) {
    if (dt <= 0) return;
    const { hero, enemies, flow } = this.ctx;
    this.time += dt; this.dt = dt;
    this.stealth = hero.unseen > 0 || (this.ctx.relics?.on?.('linceul') && hero.phase === 'free' && Math.hypot(hero.vx || 0, hero.vz || 0) < 0.15) ? 0 : (hero.mods?.sight ?? 1) * (this.shade ?? 1) * (this.hid ? LEAVES : 1);
    this.listen(dt);
    flow?.target?.(hero.x, hero.z); this.wide?.target(hero.x, hero.z); this.through?.target(hero.x, hero.z);
    if (this.opened > 0 && (this.opened -= dt) <= 0) { flow?.refresh?.(); this.wide?.refresh(); }             // there is a way where there was none
    this.wake(); this.arrive(); this.hold();
    for (let i = 0; i < enemies.length; i++) enemies[i].step(dt);
    for (let i = enemies.length - 1; i >= 0; i--) if (enemies[i].gone) this.loses(enemies[i], i);
    this.apart(dt);
    if ((this.look -= dt) <= 0) { this.look = 0.15; this.surround(); }
    let alive = 0, load = 0, mute = false;
    for (const e of enemies) if (e.alive && (!e.still || e.baits)) { if (!e.def.trails && !e.still) alive++; if (e.def.mute) mute ||= e.d < (e.aware ? 14 : 9.5); else if (e.aware) load += e.def.budget * (e.weak ? 0.5 : 1) * clamp(1.4 - e.d / 14, 0.25, 1); }
    this.hushed = mute && load === 0;                                      // alone with somebody one has been, even before he gets up: nothing makes a sound but their steel
    const to = hero.alive ? clamp(load > 0 ? 0.22 + load / 9 : 0) : 0;
    this.threat = damp(this.threat, to, to > this.threat ? 2.2 : 0.35, dt);
    if (!this.cleared && alive === 0 && !this.waits && !this.later.length && !this.arrivals.length) { this.cleared = true; this.ctx.bus.emit('clear', { build: this.build }); }
  }
  // An animal that has left. There is nothing of it to stay here.
  loses(e, i) { if (e.lit) this.ctx.stage?.fx?.eyes?.(e.key, this.pl, this.pr, 0, 0); this.ctx.enemies.splice(i, 1); this.rouses = this.rouses.filter((r) => r.e !== e); e.dispose(); }
  get alive() { let n = 0; for (const e of this.ctx.enemies) if (e.alive && !e.still && !e.def.trails) n++; return n; }
  get engaged() { let n = 0; for (const e of this.ctx.enemies) if (e.alive && e.aware && !waiting(e) && !(e.hunts && e.far > CLOSE) && !((e.strings || e.def.trails) && e.d > 9)) n++; return n; }          // what is after somebody else, further away, is his

  // The same, close enough to matter to whoever bends down. One that has lost sight of him at the other end of the place, or cannot get to him, does not keep him from picking things up.
  get pressing() { let n = 0; for (const e of this.ctx.enemies) if (e.alive && e.aware && !waiting(e) && !(e.hunts && e.far > CLOSE) && (e.d < NEARBY || (e.blow && !e.strings))) n++; return n; }

  // What the hero lets them hear: his step if he does not hold it back, a blow, a fall.
  listen(dt) {
    const h = this.ctx.hero, v = Math.hypot(h.vx || 0, h.vz || 0);
    const r = h.phase === 'hit' ? 5.5 : h.unseen > 0 ? 0 : h.phase === 'dodge' ? 4.5 : v > 2.1 ? 4 : v > 1.6 ? 2.5 : v > 0.9 ? 1.2 : 0;
    this.noise = Math.max(r, this.noise - 9 * dt);
    if (r > 1.5) { this.sound.x = h.x; this.sound.z = h.z; this.sound.t = this.time; }
  }
  heard(r) { this.noise = Math.max(this.noise, r); const h = this.ctx.hero; this.sound.x = h.x; this.sound.z = h.z; this.sound.t = this.time; }

  // A crowd opens round the hero: each one leaves the side where another already is.
  surround() {
    const L = this.ctx.enemies, h = this.ctx.hero; this.crowd = 0; this.behind = 0;
    for (const e of L) {
      e.spread = 0; if (!e.alive || !e.aware || e.d > 6) continue;
      this.crowd++;
      e.round = Math.atan2(e.x - h.x, e.z - h.z); e.front = Math.abs(wrapPi(e.round - h.yaw)) < 1.2;
      if (!e.front) this.behind++;
    }
    // It comes out on the shorter side of what hides it.
    for (const e of L) {
      e.masked = e.alive && e.aware && e.d < 6.5 && this.masked(e.x, e.z); if (!e.masked) continue;
      const a = Math.atan2(e.x - h.x, e.z - h.z);
      let shut = 0;                                                        // the shorter side, but through a wall
      for (let k = 0.3; k < 2 && !e.spread; k += 0.35) for (let s = -1; s < 2 && !e.spread; s += 2) {
        const x = h.x + Math.sin(a - s * k) * e.d, z = h.z + Math.cos(a - s * k) * e.d; if (this.masked(x, z)) continue;
        if (this.kit.lineOfSight(e.x, e.z, x, z, this.ctx.world) === false) shut ||= s; else e.spread = s;
      }
      e.spread ||= shut;
    }
    this.reveal();
    if (this.crowd < 2) return;
    for (const e of L) {
      if (!e.alive || !e.aware || e.d > 6 || e.masked) continue;
      let gap = 9;
      for (const o of L) { if (o === e || !o.alive || !o.aware || o.d > 6) continue; const a = wrapPi(e.round - o.round); if (Math.abs(a) < Math.abs(gap)) gap = a; }
      // round = angle seen from the hero; walking with side = 1 makes it decrease
      if (Math.abs(gap) < 1.9) e.spread = gap === 0 ? e.rng.sign() : gap > 0 ? -1 : 1;
    }
  }

  // Round whom the picture must open its leaves: who is about to strike, then who is awake and hidden, the closest first. Two at most.
  // Whoever has it keeps it for a while: the leaves and the walls would blink when each of them takes his turn, or walks along the edge of what hides him.
  reveal() {
    const S = this.shown, t = this.time, strikes = (e) => this.holders.includes(e);
    for (let i = S.length - 1; i >= 0; i--) { const e = S[i]; if (strikes(e) || e.masked) e.shownAt = t; if (!e.alive || !(t - e.shownAt < STAYS)) S.splice(i, 1); }
    const adds = (e) => { e.shownAt = t; S.push(e); };
    for (const e of this.holders) if (!S.includes(e)) { if (S.length > 1) { const i = S.findIndex((o) => !strikes(o)); if (i < 0) break; S.splice(i, 1); } adds(e); }
    while (S.length < 2) { let best = null; for (const e of this.ctx.enemies) if (e.masked && e.alive && !S.includes(e) && (!best || e.d < best.d)) best = e; if (!best) break; adds(best); }
  }

  // ------------------------------------------------------------ the right to strike
  visible(e, m = 0) {
    const t = this.ctx.stage?.cam?.target, h = this.ctx.hero, x = t && (t.x || t.z) ? t.x : h.x, z = t && (t.x || t.z) ? t.z : h.z, { cam } = this.ctx.stage || {}, V = cam?.large || (cam?.flat ? WIDE : VIEW);
    return Math.abs(e.x - x) < V.w + m && e.z - z > -V.up - m && e.z - z < V.down + m;
  }
  // Behind a crown of leaves or a high wall the player does not see it: nobody strikes from there. (The picture opens by itself round the hero.)
  masked(x, z) {
    const h = this.ctx.hero, near = Math.hypot(x - h.x, (z - h.z) * 0.67) < 1.5;
    for (const c of this.crowns) {
      if (near && c.fz > h.z + 0.3) continue;
      const u = (x - c.x) / c.rx, b = (z - c.z) / c.rz;
      if (u * u + b * b < 1 || (Math.abs(x - c.fx) < 0.5 && z < c.fz && z > c.fz - 2.5)) return true;
    }
    for (const w of this.tall) {
      const k = (x - w.x1) / (w.x2 - w.x1); if (k < 0 || k > 1) continue;
      const f = w.z1 + (w.z2 - w.z1) * k; if (f > z && w.h - (f - z) * 0.9 > 1.05 && !(near && f > h.z + 0.3)) return true;
    }
    return false;
  }
  may(e, wind) {
    const h = this.ctx.hero, t = this.time;
    if (this.frozen || !h.alive || h.phase === 'down' || t < this.mercy || t + wind - e.noticedAt < SURPRISE || !this.visible(e) || this.masked(e.x, e.z)) return false;
    if (this.crowd > 2 && e.front && this.behind > 0 && e.rng.chance(0.6)) return false;      // those behind you go first
    const at = t + wind, cost = e.def.cost || 1; let n = 0;
    for (const o of this.holders) { if (o === e) continue; n += o.token; if (Math.abs(o.hitAt - at) < 0.3) return false; }
    if (n + cost > HANDS + Math.min(2, Math.round(this.hunger)) || t - this.lastStart < (e.weak ? 0.28 : 0.18)) return false;
    e.token = cost; e.hitAt = at; this.lastStart = t;
    if (!this.holders.includes(e)) this.holders.push(e);
    this.reveal();
    return true;
  }
  // The way to one of the dead, for whoever is after him: one map for all of them, and it serves again.
  trail(q) {
    const { flow } = this.ctx; if (!flow?.apart) return null; let o = this.trails.find((t) => t.q === q) || this.trails.find((t) => !t.q.alive); if (!o) { if (this.trails.length < 3) this.trails.push((o = { f: flow.apart() })); else o = this.trails[0]; }
    o.q = q; o.f.target(q.x, q.z); return o.f;
  }
  release(e) { const i = this.holders.indexOf(e); if (i >= 0) this.holders.splice(i, 1); e.token = 0; }
  // Is somebody else on him?
  pressure(e) { let n = 0; for (const o of this.holders) if (o !== e) n++; return n; }
  // Whom a blow can touch: the hero, and the other dead when it is wide enough.
  targetsOf(e) {
    const T = this.targets, h = this.ctx.hero; T.length = 0;
    if (h.alive && !e.def.friend) T.push(h); if (e.sworn !== null) return T;                // it is between the two of them (duel.js)
    if (this.ctx.net && !e.def.friend) for (const a of this.ctx.net.there) if (a.alive) T.push(a);
    if (e.against) T.push(e.against);
    if (e.blow && e.blow.move.dmg > 0) for (const o of this.ctx.enemies) if (o !== e && o !== e.against && o.alive && !o.lying && Math.abs(o.x - e.x) < 5 && Math.abs(o.z - e.z) < 5) T.push(o);
    return T;
  }

  // ------------------------------------------------------------ who wakes, who comes
  onNotice(e) {
    if (e.def.mute) return; this.voice(e, 'alert');
    for (const o of this.ctx.enemies) {
      if (o === e || !o.alive || o.aware || o.asleep || o.still) continue;
      const d = Math.hypot(o.x - e.x, o.z - e.z);
      if (o.group === e.group && d < 9) this.rouse(o, (o.weak ? 0.12 : 0.3) + d * (o.weak ? 0.05 : 0.1) + e.rng.range(0, 0.4));
      else if (d < 5) o.suspicion = Math.max(o.suspicion, 0.45);
    }
  }
  rouse(e, delay) { if (e.def.mute || (e.spawn?.goes && !e.aware)) return; for (const r of this.rouses) if (r.e === e) { r.at = Math.min(r.at, this.time + delay); return; } this.rouses.push({ e, at: this.time + delay }); }
  sleepers(e, r) { let n = this.later.length; for (const o of this.ctx.enemies) if (o !== e && o.alive && !o.aware && !o.still && Math.hypot(o.x - e.x, o.z - e.z) < r) n++; return n; }
  scream(e, r) {
    this.voice(e, 'scream');
    this.ctx.bus.emit('scream', { who: e });
    for (const o of this.ctx.enemies) if (o !== e && o.alive && !o.aware && !o.still && Math.hypot(o.x - e.x, o.z - e.z) < r) this.rouse(o, 0.4 + e.rng.range(0, 0.9));
    this.called = true;
  }
  wake() {
    const h = this.ctx.hero, R = this.rouses;
    for (let i = R.length - 1; i >= 0; i--) if (this.time >= R[i].at) { const e = R[i].e; R.splice(i, 1); if (e.alive && !e.aware) { if (e.asleep) e.getUp(); else e.notice(); } }
    if (!h.alive || this.frozen) return;
    for (const e of this.ctx.enemies) {
      if (!e.alive || !e.asleep || e.still || e.rising || e.strings) continue;
      if (e.trigger === 'near' && e.def.voice !== 'flayed' && e.d < 2.6) { e.getUp(); continue; }
      // They let you walk past. Then the one behind you, then the others.
      if (e.trigger === 'wake' && ((h.z < e.z - 1.6 && e.d < 7) || e.d < 1.05)) {
        for (const o of this.ctx.enemies) if (o.alive && o.asleep && !o.still && o.trigger === 'wake' && (o.group === e.group || o.d < 4)) this.rouse(o, o === e ? 0 : 0.25 + e.rng.range(0, 0.9) + (o.group === e.group ? 0 : 1.2));
      }
    }
  }
  // A hand on the ankle: the hero can strike, he cannot leave. A dodge tears him away.
  // sure: the hand has closed on him already, and the start it gives him does not open it. What is made of iron (game/traps.js) opens for nothing, it only wears out.
  snare(e, t, sure = false) {
    const h = this.ctx.hero; if ((h.iframe && !sure) || (h.phase === 'dodge' && !e.iron) || !h.alive) return;
    this.grip = { e, t, x: h.x, z: h.z, firm: sure ? 0.4 : 0 }; this.ctx.bus.emit('grab', { who: e, hero: h });
  }
  hold() {
    const g = this.grip, h = this.ctx.hero; if (!g) return;
    g.t -= this.dt; g.firm -= this.dt;
    if (g.t <= 0 || !g.e.alive || g.e.hold > 0 || (!g.e.iron && (h.phase === 'dodge' || (h.phase === 'stagger' && !(g.firm > 0)))) || h.phase === 'down' || !h.alive) { this.grip = null; return; }
    const dx = h.x - g.x, dz = h.z - g.z, d = Math.hypot(dx, dz), room = 0.16;
    if (d > room) { h.x = g.x + (dx / d) * room; h.z = g.z + (dz / d) * room; h.vx *= 0.3; h.vz *= 0.3; }
  }
  arrive() {
    const c = this.ctx; if (c.net && !c.net.leads) return;                                  // one phone decides who comes, and says it
    for (let i = this.arrivals.length - 1; i >= 0; i--) {
      const a = this.arrivals[i];
      if (this.time < a.at || this.alive >= MAX_ALIVE) continue;
      this.arrivals.splice(i, 1);
      const p = c.build.entry || c.hero, out = this.kit.nearestFloor ? this.kit.nearestFloor(p.x + c.rng.range(-0.8, 0.8), p.z + 0.4, c.world, 0.4, {}) : p;
      this.add({ ...a.spec, x: out.x, z: out.z, yaw: p.yaw ?? Math.PI }).emerge?.();
    }
    if (!this.later.length || !c.hero.alive || this.frozen) return;
    let alive = 0, awake = 0; for (const e of c.enemies) if (e.alive) { alive++; if (e.aware) awake++; }
    const start = this.called || this.kills > 0 || awake > 0;
    if (!start || awake > 1 || alive >= MAX_ALIVE || this.time - this.released < 2.2) return;
    if (!this.called && this.kills === 0 && this.time < 6) return;
    // the next group, two at a time, never out of thin air: from beyond the picture
    const g = this.later[0].group; let n = 0;
    for (let i = 0; i < this.later.length && n < 2; i++) {
      const s = this.later[i]; if (s.group !== g) continue;
      const at = this.beyond(s); if (!at) continue;
      this.later.splice(i--, 1); n++;
      this.add({ ...s, x: at.x, z: at.z, trigger: 'hunt' });
    }
    if (n) this.released = this.time;
  }
  beyond(s) {
    if (!this.visible(s, 0.5)) return s;
    const c = this.ctx, b = c.build, h = c.hero, far = [];
    for (const p of [b.entry, ...(b.exits || [])]) if (p && !this.visible(p, 0.3)) far.push(p);
    if (far.length) { const p = c.rng.pick(far); return { x: p.x, z: p.z }; }
    void h; return this.time - this.released > 7 ? { x: s.x, z: s.z } : null;
  }

  // ------------------------------------------------------------ fear
  onKill({ target, result, other, attacker }) {
    if (!target || target.team !== 'dead') return;
    if (result?.kind === 'eye') { this.kills++; return; }                                    // it made no noise, and nobody has done it (plateau.js)
    if (attacker?.def?.beast || (attacker?.team === 'dead' && attacker.quarry === target)) { for (const o of this.ctx.enemies) if (o !== target && o.alive && !o.aware && !o.asleep && !o.still && Math.hypot(o.x - target.x, o.z - target.z) < 5) o.suspicion = Math.max(o.suspicion, 0.45); return; }      // between them: he has nothing to do with it, and it is quickly over
    this.kills++;
    if (!other) this.heard(6);
    // A death cry carries. Those who stand next to it turn round, the others answer from the dark.
    for (const o of this.ctx.enemies) if (o.alive && !o.aware && !o.asleep && !o.still && o.def.voice === 'flayed' && Math.hypot(o.x - target.x, o.z - target.z) < 17) this.rouse(o, (Math.hypot(o.x - target.x, o.z - target.z) < 5.5 ? 0.15 : 0.8) + o.rng.range(0, 0.9));
    const head = result?.sever === 2, true_ = result?.crit || result?.truth;
    if (!true_) return;
    for (const o of this.ctx.enemies) if (o !== target && o.alive && o.aware && o.type !== 'noble' && o.type !== 'precedent' && !o.def.living && Math.hypot(o.x - target.x, o.z - target.z) < 6.5) o.fear((head ? 0.9 : 0.5) * (o.def.budget > 5 ? 0.4 : 1) * o.rng.range(0.85, 1.15));
  }

  // The Eye. They stop where they are and look down.
  eye(on) { this.frozen = on; for (const e of this.ctx.enemies) if (e.alive) e.freeze(on); if (!on) this.mercy = Math.max(this.mercy, this.time + 0.7); }

  // Never two in the same place.
  apart(dt) {
    const L = this.ctx.enemies, h = this.ctx.hero, n = L.length;
    for (let i = 0; i < n; i++) { const a = L[i]; a.sx = 0; a.sz = 0; }
    if (this.frozen) return;
    for (let i = 0; i < n; i++) {
      const a = L[i]; if (!a.alive || a.lying || (a.still && a.asleep)) continue;
      for (let j = i + 1; j < n; j++) {
        const b = L[j]; if (!b.alive || b.lying || (b.still && b.asleep)) continue;
        let dx = b.x - a.x, dz = b.z - a.z; const min = a.radius + b.radius, room = min + 0.55, d2 = dx * dx + dz * dz;
        if (d2 > room * room) continue;
        const d = Math.sqrt(d2) || 1e-3; dx /= d; dz /= d;
        const k = 1 - (d - min) / 0.55, ma = b.mass / (a.mass + b.mass), mb = 1 - ma, s = clamp(k, 0, 1.5) * 1.7;
        a.sx -= dx * s * ma * 2; a.sz -= dz * s * ma * 2; b.sx += dx * s * mb * 2; b.sz += dz * s * mb * 2;
        if (d < min) { const p = Math.min((min - d) * 0.5, 2.4 * dt); a.nudge(-dx * p * ma * 2, -dz * p * ma * 2); b.nudge(dx * p * mb * 2, dz * p * mb * 2); }
      }
      if (this.ctx.net && !a.strings) for (const o of this.ctx.net.there) if (o.alive) { const x = a.x - o.x, z = a.z - o.z, d = Math.hypot(x, z) || 1e-3, p = Math.min(a.radius + o.radius - d, 3 * dt); if (p > 0) a.nudge((x / d) * p * 0.7, (z / d) * p * 0.7); }
      if (!h.alive) continue;
      const dx = a.x - h.x, dz = a.z - h.z, min = a.radius + h.radius, d2 = dx * dx + dz * dz;
      if (d2 < min * min) {
        const d = Math.sqrt(d2) || 1e-3, p = Math.min(min - d, 3 * dt);
        a.nudge((dx / d) * p * (a.mass > 2 ? 0.2 : 0.7), (dz / d) * p * (a.mass > 2 ? 0.2 : 0.7));
      }
    }
  }

  // ------------------------------------------------------------ signs: what the player reads
  // The truth of a blow, always the same: eyes, a dull glint, a breath, `tell` seconds before it can touch.
  tell(e, b) {
    const s = this.ctx.stage, p = this.ph;
    this.voice(e, 'attack');
    if (!s?.fx?.glint) return;
    if (e.armed && e.body.tip) e.body.tip(p); else if (e.body.hand) e.body.hand(p, b.move.hands === 'L' ? 'L' : 'R'); else p.set(e.x, e.def.height * 0.75, e.z);
    s.fx.glint(p, e.def.height > 2.3 ? 1.5 : 1, 'warn');
  }
  // The ground answers.
  quake(e, x, z, r) {
    const s = this.ctx.stage;
    s?.cam?.shake?.(0.16, 0.45); s?.fx?.wave?.(QP.set(x, 0.02, z), r * 1.25, 0.45); s?.fx?.dust?.(QP, r * 0.8, 16);
    if (e.def.topples) this.play('abom_slam', { x, z }, 0.7, { rate: 1.2 }); else if (e.kin === 'gueux') this.play('abom_slam', { x, z }, 0.42, { rate: 1.4 }); else this.play(e.def.voice === 'abom' ? 'abom_slam' : 'swing_heavy', { x, z }, 1);
    this.ctx.bus.emit('quake', { who: e, x, z, r });
  }
  // He has gone down with what he had thrown (Enemy.goesDown).
  falls(e, x, z) { const s = this.ctx.stage; s?.cam?.shake?.(0.08, 0.3); s?.fx?.dust?.(QP.set(x, 0.02, z), 0.9, 12); this.play('thud', { x, z }, 0.7); }
  // It does not go round what is standing there. Everything it touches while it runs, and that a man could have put up or could cut down, goes to pieces.
  plows(e) {
    const { world, build } = this.ctx, v = Math.hypot(e.mx, e.mz); if (!world || !build || v < 2.4) return; const ux = e.mx / v, uz = e.mz / v, R = e.radius + 0.16;
    for (let i = 0; i < world.solids.length; i++) {
      const s = world.solids[i]; if (s.off || !breaks(build, s)) continue; let x = s.x, z = s.z;
      if (s.type === 'seg') { const dx = s.x2 - s.x1, dz = s.z2 - s.z1, t = clamp(((e.x - s.x1) * dx + (e.z - s.z1) * dz) / (dx * dx + dz * dz || 1)); x = s.x1 + dx * t; z = s.z1 + dz * t; }
      const dx = x - e.x, dz = z - e.z, d = Math.hypot(dx, dz); if (d > R + s.r || dx * ux + dz * uz < d * 0.25) continue; this.wreck(i, ux, uz); this.ctx.bus.emit('wreck', { who: e, i, x: ux, z: uz });
    }
  }
  // i: which solid. x, z: which way it is thrown.
  wreck(i, x, z) {
    const { world, build, stage, audio } = this.ctx, s = world?.solids[i], p = build.props[s?.prop]; if (!p || s.off) return; const mat = STONE.test(p.id) ? 'stone' : BONE.test(p.id) ? 'bone' : 'wood', at = { x: s.x ?? (s.x1 + s.x2) / 2, y: Math.min(1, s.h * 0.5), z: s.z ?? (s.z1 + s.z2) / 2 }, from = this.from(at);
    for (const o of world.solids) if (o.prop === s.prop) o.off = true; stage?.sprites?.fade?.(p, 0, 0.16); stage?.fx?.chips?.(at, { x: x * 1.6, y: 1, z: z * 1.6 }, 14, mat); stage?.fx?.dust?.({ x: at.x, y: 0, z: at.z }, 0.8, 8); stage?.cam?.shake?.(0.07, 0.25);
    if (mat === 'wood') audio?.stuff?.('split', { dur: 0.35, gain: 0.9, ...from }); else this.play('step_stone', at, 0.9, { rate: 0.6 }); this.opened = 0.12;
  }
  impact(e, k, d = e.radius) {
    const s = this.ctx.stage;
    s?.cam?.shake?.(0.12 * k, 0.4); s?.fx?.dust?.({ x: e.x, y: 0, z: e.z }, 1.4, 14); s?.fx?.chips?.({ x: e.x + Math.sin(e.yaw) * d, y: 1.2, z: e.z + Math.cos(e.yaw) * d }, { x: -Math.sin(e.yaw), y: 0.4, z: -Math.cos(e.yaw) }, 12);
    if (e.kin === 'gueux') this.ctx.audio?.stuff?.('knock', { dur: 0.2, gain: 1, ...this.from(e) }); else this.play('abom_slam', e, 0.9);
    this.ctx.bus.emit('crash', { who: e });
  }
  // What it was doing before you came. One hears it before one sees it. what: the work, n: which stroke of it.
  toil(e, what, n) {
    const { stage, audio } = this.ctx, fx = stage?.fx, p = this.ph, at = this.from(e), s = Math.sin(e.yaw), c = Math.cos(e.yaw), near = Math.hypot(at.x, at.z) < 15, hard = e.spawn.on === 'stone';
    if (e.body.tip) e.body.tip(p); else p.set(e.x + s, 0.5, e.z + c);
    if (what === 'reap') audio?.stuff?.('mow', { dur: 0.55, gain: 0.34, ...at });
    else if (what === 'dig' && !n) { audio?.stuff?.('spade', { dur: 0.2, gain: 0.6, ...at }); if (near) fx?.dust?.(p.set(p.x, 0, p.z), 0.25, 3); }
    else if (what === 'dig') { audio?.stuff?.('earth', { dur: 0.55, gain: 0.4, delay: 0.16, ...at }); if (near) fx?.chips?.(p, { x: c, y: 0.5, z: -s }, 7, 'earth'); }                    // over the left shoulder
    else if (what === 'hew') { if (hard) this.play('clang', e, 0.42, { rate: 0.72 }); else audio?.stuff?.('knock', { dur: 0.2, gain: 0.85, rate: e.weapon === 'gourdin' ? 0.82 : 1.06, made: true, ...at }); if (near) fx?.chips?.(p, { x: -s, y: 0.4, z: -c }, 4, hard ? 'stone' : 'wood'); }
    else if (what === 'notch') { audio?.stuff?.('notch', { dur: 0.6, gain: n ? 0.55 : 0.7, ...at }); if (near) fx?.chips?.(p, { x: -s, y: -0.2, z: -c }, 3, 'stone'); }
    else if (what === 'gleans' && !n) { audio?.stuff?.('pinch', { dur: 0.24, gain: 0.5, ...at }); if (near) fx?.dust?.(p.set(p.x, 0, p.z), 0.1, 1); }
    else if (what === 'gleans') audio?.stuff?.('tooth', { dur: 0.3, gain: 0.42, rate: 0.94 + 0.12 * e.rng.next(), ...at });
    else { this.play('hit_flesh', e, n ? 0.6 : 0.42, { rate: 0.86 }); if (near) fx?.blood?.(p, { x: -s * 0.4, y: 0.9, z: -c * 0.4 }, n ? 0.3 : 0.18); }
  }
  // Measured from the middle of the picture.
  from(e) { const t = this.ctx.stage?.cam?.target || this.ctx.hero; return { x: e.x - t.x, z: e.z - t.z }; }
  play(name, e, gain = 1, o = null) { this.ctx.audio?.play?.(name, { ...this.from(e), gain: gain * this.reach, ...(o || {}) }); }
  get reach() { return 1 - 0.75 * this.din; }                                    // din: how much of everything the wind covers (game/wind.js)
  // Before he has got up there is only a picture behind the pages: the title, the choice of who he is, the graces. Nobody is heard in it.
  get unheard() { const s = this.ctx.run?.state; return !!s && s !== 'place' && s !== 'dead'; }
  voice(e, what) {
    const v = VOICES[e.def.voice]; if (!v || this.unheard) return;
    if (e.def.voice === 'flayed' && this.throat(e, what)) return;
    const n = v[what]; if (!n) return;
    if (Array.isArray(n)) { const [kind, dur, gain, rate = 1] = n; this.ctx.audio?.stuff?.(kind, { dur, gain: gain * this.reach, rate: rate * (0.95 + 0.02 * (e.id % 6)), ...this.from(e) }); return; }
    const rate = e.type === 'frais_f' ? 1.12 : e.kin === 'gueux' && what !== 'swing' ? 0.84 + 0.02 * (e.id % 7) : 0;       // they have not all the same throat
    this.play((what === 'swing' && e.armed && e.weaponDef().swing) || n, e, (what === 'idle' ? 0.55 : 1) * (e.weak ? 0.75 : 1), rate ? { rate } : null);
  }

  // One of the flayed, with the voice he had (audio/throats.js). false: the cry of the sprite is heard instead. He never says two things at once, and no more than TALK of them talk together: one of them with words.
  throat(e, what) {
    const { audio, build } = this.ctx, t = e.throat ||= throatOf(build?.seed || 0, e.nid || e.id, { woman: HERS.has(e.def.char) || e.type === 'ramasseuse', frail: e.weak, mass: e.mass, says: e.def.says }); if (what === 'swing') { t.turned = true; return false; }
    const now = audio?.clock || 0, idle = what === 'idle';
    if (idle) {
      if (!e.hasHead || e.saying?.until > now) return true; this.talk = this.talk.filter((s) => s.until > now); if (this.talk.length >= TALK) return true;
      // Nobody has wept, muttered or begged for a while: this one does, and it is his voice from now on.
      if (now > this.silent && !t.turned && !(t.low < 1) && e.d < NEAR) { this.turn ??= Math.floor(lot(build?.seed || 0, 77) * 8); t.kind = turnOf(this.turn++); e.told = 0; this.worded = 0; }
    } else { if (what === 'alert' && e.saying?.words && e.saying.until > now) return true; e.saying?.stop(); }          // he has seen somebody: he asks him to the end
    const s = voices(t, what, idle ? e.told || 0 : (e.said = (e.said ?? -1) + 1)); if (!s || !audio?.says) return idle; if (s.words && idle && now < this.worded) return true;
    const person = idle && PERSON.has(s.family), said = audio.says(s.family, { ...this.from(e), gain: this.reach * (e.weak && !idle ? 0.9 : 1), rate: s.rate, take: s.take, far: person });
    if (said) { e.saying = said; said.words = s.words; if (idle) { this.talk.push(said); e.told = (e.told || 0) + 1; } if (s.words) this.worded = now + WORDED; if (person) this.silent = now + QUIET + QUIET * 0.6 * lot(e.id, Math.floor(now)); } return !!said || idle;
  }

  // ------------------------------------------------------------ once per picture
  frame(real, sim) {
    const { stage, enemies, hero } = this.ctx, fx = stage?.fx;
    for (const e of enemies) {
      if (!e.alive) { if (e.lit) { e.lit = false; fx?.eyes?.(e.key, this.pl, this.pr, 0, 0); } continue; }
      this.sockets(e);
      const face = clamp(Math.cos(e.yaw + (e.body.lookYaw || 0)) * 0.5 + 0.5 + 0.15);
      e.lit = true;
      fx?.eyes?.(e.key, this.pl, this.pr, e.hasHead ? e.eyes : 0, face, e.body.hooded && !e.baits);
      e.voiceT -= sim;
      if (e.voiceT <= 0) { e.voiceT = e.rng.range(e.aware ? 2.5 : 4, e.aware ? 6 : 10); if (!e.lying && !(e.asleep && e.spawn.up) && !this.frozen && e.d < 15 && !e.blow) this.voice(e, 'idle'); }
    }
    void hero; this.haunt(sim); if (this.build?.kind === 'boss') this.gloom(real);
  }
  // The last mood of the noble: the fires sink, the court goes away. It only comes back while his blade catches the light, before each blow.
  gloom(dt) {
    const L = this.ctx.stage?.lights; if (!L) return;
    let n = null; for (const e of this.ctx.enemies) if (e.alive && e.type === 'noble' && e.brain.mood === 3) n = e;
    if (!n && this.dim === 0) return;
    const lit = n && n.flareT > 0; this.dim = damp(this.dim, n ? (lit ? 0.4 : 0.97) : 0, lit ? 22 : 1.8, dt); if (!n && this.dim < 0.02) this.dim = 0;
    L.dark = this.dim;
  }
  sockets(e) {
    const b = e.body, l = this.pl, r = this.pr;
    if (b.eye && b.eye(l, 'l') && b.eye(r, 'r')) return;
    const h = this.ph; h.set(e.x, e.def.height * 0.93, e.z); b.head?.(h);
    const c = Math.cos(e.yaw), s = Math.sin(e.yaw);
    l.set(h.x + s * 0.1 + c * 0.035, h.y + 0.02, h.z + c * 0.1 - s * 0.035); r.set(h.x + s * 0.1 - c * 0.035, h.y + 0.02, h.z + c * 0.1 + s * 0.035);
  }
  // Nobody is there. Somebody walks at your pace, a little late, and stops when you stop.
  haunt(dt) {
    if (this.engaged > 0 || this.frozen || this.unheard || !this.build || this.build.kind === 'feu' || this.build.kind === 'boss') { this.shadow = 0; return; }
    if (this.shadow > 0) { this.shadow -= dt; return; }
    if ((this.presence -= dt) > 0) return;
    this.presence = this.ctx.rng.range(9, 20);
    if (this.ctx.rng.chance(0.5)) { this.shadow = this.ctx.rng.range(4, 8); this.shadowX = this.ctx.rng.sign() * this.ctx.rng.range(3, 5); }
    else { const h = this.ctx.hero, s = this.ctx.rng.sign(); this.ctx.audio?.says?.(['growl', 'moan', 'breath'][Math.floor(Math.random() * 3)], { ...this.from({ x: h.x + s * 6, z: h.z - 5 }), gain: 0.3 * this.reach, rate: 0.8 }); }
  }
  onFoot({ who, x, z }) {
    if (who !== this.ctx.hero || !(this.shadow > 0)) return;
    const stone = this.build && !BIOMES[this.build.biome]?.soft;
    this.play(stone ? 'step_stone' : 'step_grass', { x: x + this.shadowX, z: z + 4 }, 0.35, { delay: 0.19, rate: 0.9 });
  }
}

const QP = { x: 0, y: 0, z: 0, set: put };
function put(x, y, z) { this.x = x; this.y = y; this.z = z; return this; }
const TALK = 2, NEAR = 11, QUIET = 20, WORDED = 14, HERS = new Set(['frais_f']);                             // QUIET: seconds, up to half as much again, after which the next one who opens his mouth within NEAR metres is still somebody. WORDED: between two who speak with words
const VOICES = {
  flayed: { alert: 'flayed_alert', attack: 'flayed_attack', scream: 'flayed_attack', death: 'flayed_death', swing: 'swing_light' },
  bone: { idle: 'bone_idle', alert: 'bone_idle', attack: 'bone_attack', death: 'bone_death', swing: 'swing_sword' },
  // The throats of animals (audio/matter.js, or audio/stuff.js until it is there): what, how long, how loud, how fast.
  wolf: { attack: ['snarl', 0.62, 0.85], death: ['whine', 0.5, 0.6, 1.2] },
  dog: { alert: ['growl', 1.3, 0.4, 1.1], attack: ['snarl', 0.45, 0.6, 1.35], death: ['whine', 0.4, 0.6, 1.35] },
  boar: { idle: ['grunt', 0.6, 0.42], alert: ['grunt', 0.6, 0.85, 0.9], attack: ['squeal', 0.7, 0.8], death: ['squeal', 0.7, 0.7, 0.8] },
  abom: { idle: 'abom_idle', alert: 'abom_idle', attack: 'abom_idle', roar: 'abom_roar', scream: 'abom_roar', death: 'abom_death', swing: 'swing_heavy' },
};
void ENEMIES; void wrapPi;
