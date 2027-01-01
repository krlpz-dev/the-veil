import { clamp, lerp, smooth } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { VEILED, taken, villager } from '../data/wear.js';
import { HUNT } from '../data/texts.js';
import { RISE } from '../data/climb.js';
import { twists } from '../data/twisted.js';
import { ENEMIES } from '../data/enemies.js';
import { WAY } from '../data/weapons.js';
import { MORE } from './graces.js';
import { Habit } from './habit.js';
import { Outside } from './outside.js';

// The longer it looks at him, the more it sends after him: from behind, by the way he came, blackened by what sent them.
// Nothing falls out of the air. The birds leave, the country stops talking, the black comes up over the ground from where they will come, and a few seconds later they are there.
//   wait     nobody has found him yet
//   sign     the world says it (omens.js)
//   come     they walk out of the black, one after the other
//   on       they are here
//   outside  he sits by a fire: they stand where its light ends, and wait for him to get up
// They have been told how he strikes (habit.js), and they learn the rest from the ones who fall.
// Somebody he has met can stand in their way, or hide him, or bring one of them (boons.js, strangers.js).
// Under black cloth (rift.js) fewer of them find him, those who have found him lose him again, and nobody follows him to the next place who does not see him leave.
const FIRST = 75, EVERY = [110, 50], SIGN = 5.6;                              // seconds: before the first ones; between two hunts when it hardly looks, when it cannot look any harder; from the first bird to the first of them
const ROOM = 5.6, LATE = 14, MOST = 5;                                       // metres between him and the place where they come out; seconds they wait for that much room before they go round; how many follow him from one place to the next
const MUTE = 1.2, WARNS = 15;                                                 // seconds without a word from the one who is hunted; how long before the first bird leaves the others are told, whose crows have to know it too (omens.js)
const SAFE = new Set(['feu', 'boss', 'depart']);
const BESIDE = 3.5, DOUBTS = 1.2, LOOKS = [3, 5];                              // under black cloth: metres round him where they still know where he is; seconds until they do not any more, seconds they look for him
// Who comes, by how hard it looks (1..9). ' : one of a pack, it falls at the first blow.
const PACKS = [
  ['frais'],
  ['frais frais_f', "gueux frais'"],
  ['gueux frais', "frais frais_f' frais_f'"],
  ['gueux gueux', 'moignon frais frais_f'],
  ["ancien frais_f'", 'gueux moignon frais'],
  ['ancien gueux', "ancien frais_f' frais_f' frais'", "gueule frais'"],
  ['ancien ancien frais', "gueux gueux frais_f frais'", 'longues frais_f', "masse frais'"],
  ['abomination', "ancien ancien gueux frais_f'", 'geant', 'longues gueule', 'jumeaux frais_f', 'masse gueux'],
  ["abomination frais_f' frais_f'", 'ancien ancien gueux gueux', "geant frais' frais_f'", 'maudit', 'longues longues', 'masse jumeaux', "multiple frais' frais_f'"],
];
const AFTER = ["frais'", 'frais', 'frais_f', 'gueux', 'moignon', 'ancien'];      // who comes with them when he is far on his way (data/climb.js)
const TOOLS = ['serpe', 'gourdin', 'fourche', 'beche', 'troncon', 'serpe', 'gourdin'];

export class Hunt {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.habit = new Habit(); this.watchers = new Outside(run.ctx); this.reset(1);
    const on = (n, f) => this.ctx.bus.on(n, f.bind(this)); this.off = [on('phase', this.watch), on('hit', this.felt), on('ward', this.met)];
  }
  dispose() { for (const f of this.off) f(); this.watchers.clear(); }
  // A new life. seed: of the run, so that the same life is hunted by the same ones.
  reset(seed) { this.watchers.clear(); this.rng = makeRng(hash(seed, 83)); this.state = 'wait'; this.left = FIRST * this.rng.range(0.9, 1.15); this.k = 0; this.n = 0; this.pack = []; this.gap = 0; this.waited = 0; this.other = null; this.wait = null; this.told = false; this.shown = 0; this.quiet = 0; this.lost = false; this.mute = 0; this.habit.reset(); }
  // How many of his gestures they can keep in mind.
  get mind() { return this.run.regard.level > 4 ? 2 : 1; }
  // His arm goes up. Those who know this one put something in the way.
  watch({ who, phase }) { const h = this.ctx.hero; if (who !== h || phase !== 'wind' || h.act.heavy || !this.habit.knows(h.act.id)) return; for (const e of this.ctx.enemies) if (e.hunter) e.brace(WAY[h.act.id]); }
  // His blade has gone into somebody.
  felt({ attacker, target, contact, result: r }) {
    const h = this.ctx.hero, way = WAY[h.act?.id]; if (attacker !== h || !target || target.team !== 'dead' || !r || r.corpse || r.kind === 'clash' || h.act.heavy || !way) return;
    if (this.habit.add(way, contact.strike || h.strike) && target.hunter) this.habit.learn(way, this.mind);
  }
  met() { if (this.shown === 0 || (this.quiet <= 0 && this.rng.chance(0.3))) { this.shown++; this.quiet = 40; this.line = this.rng.pick(HUNT.knows); this.saying = 0.35; } }
  get busy() { return this.state !== 'wait'; }
  get here() { let n = 0; for (const e of this.ctx.enemies) if (e.alive && e.hunter && (e.aware || e.asleep)) n++; return n; }
  // Nothing finds him there: a fire, the end of the way, a place that is an event by itself (PLACES, src/data/seldom.js).
  get safe() { return SAFE.has(this.ctx.build.kind) || !!this.run.node?.rare; }
  // Seconds until something happens, when nobody has come yet and somebody will.
  get soon() { const { build, net } = this.ctx; return this.state !== 'wait' || !build || this.safe || (this.run.boons.covered && !net?.busy) ? Infinity : this.left; }
  // Seconds until the next ones.
  // Somebody has let them go by.
  passes() { if (this.state === 'wait') this.left = Math.max(this.left, this.rest()); }
  rest() { return lerp(EVERY[0], EVERY[1], this.run.regard.weight) * this.rng.range(0.85, 1.2) * (1 - RISE.sooner * this.climb) * (this.run.graces.has('oubli') ? MORE.rest : 1); }
  get climb() { return this.ctx.build?.climb || 0; }

  // Who comes next, and with what.
  muster(level) {
    const r = this.rng, list = PACKS[clamp(level, 1, PACKS.length) - 1], out = [];
    const more = Array.from({ length: Math.round(RISE.hunt * this.climb) }, () => r.pick(this.climb > 0.6 ? AFTER : AFTER.slice(0, 4)));      // the further he goes, the more of them
    for (const w of [...r.pick(list).split(' '), ...more]) { const weak = w.endsWith("'"), type = weak ? w.slice(0, -1) : w, s = { type, weak }; if (type === 'gueux') s.weapon = r.pick(TOOLS); if (ENEMIES[type].char === 'gueux') s.look = ENEMIES[type].shape ? taken(r, type) : villager(r); out.push(s); }
    twists(out.map((s, i) => Object.assign(s, { x: i, z: this.n })), this.climb, hash(this.ctx.build?.seed ?? 1, 89)); for (const s of out) { delete s.x; delete s.z; } return out;
  }

  // Where they come from: the way he came by, just out of the picture; when there is not enough of it behind him, the very edge of the place.
  // He does not move from there: they have gone round, and the black crosses the ground with them.
  behind() {
    const { build, hero, director } = this.ctx, e = build.entry, round = this.waited > LATE - 5; let best = null, bd = 18;
    for (const l of build.lanes || []) for (const [x, z] of l) { if (z < hero.z + 3 || z > e.z + 0.3) continue; const d = Math.hypot(x - hero.x, z - hero.z); if (d < bd && !director.visible({ x, z }, 0.7)) { bd = d; best = { x, z }; } }
    if (best || !round || this.room(e) >= ROOM) return best || { x: e.x, z: e.z };
    if (this.other && this.room(this.other) >= ROOM) return this.other;
    for (const l of build.lanes || []) for (const [x, z] of l) { if (z > e.z + 0.3) continue; const d = Math.hypot(x - hero.x, z - hero.z), far = d + (director.visible({ x, z }, 0) ? 5 : 0); if (d >= ROOM + 0.6 && far < bd) { bd = far; best = { x, z }; } }
    return (this.other = best) || { x: e.x, z: e.z };
  }
  room(q) { return Math.hypot(q.x - this.ctx.hero.x, q.z - this.ctx.hero.z); }

  // Something has been heard: it is this one that comes, and it does not wait.
  calls(pack) { const { net } = this.ctx; if (net?.busy && !net.leads) return; if (this.state === 'wait') this.begin(pack); else { this.pack.push(...pack); this.fetch(); if (this.state === 'on') this.state = 'come'; } }
  begin(pack = null) {
    const { ctx, run } = this; this.state = 'sign'; this.k = 0; this.waited = 0; this.other = null; this.cried = false; this.pack = pack || this.muster(run.regard.level); this.habit.tell(this.mind); this.fetch();
    const q = this.behind(); run.omens.flight(Math.round(lerp(8, 13, this.rng.next())), q.x, q.z); ctx.ui?.buzz?.([14, 90, 22]);
    if (this.n === 0 || this.rng.chance(0.3)) this.line = this.rng.pick(ctx.build.floor?.under ? [HUNT.below, ...HUNT.signs.slice(1)] : HUNT.signs);
    this.n++; ctx.bus.emit('hunt', { state: 'sign', pack: this.pack });
  }
  // Their bodies, before they are needed. A slow network: they are a little late.
  fetch() { const w = this.ctx.kit.bodies?.(this.pack); this.wait = w || null; w?.then?.(() => { if (this.wait === w) this.wait = null; }, () => { if (this.wait === w) { this.wait = null; this.pack = []; } }); }

  // He has black cloth on. Whoever is not beside him and does not hear him has soon lost him: it goes to where it saw him last, and looks for him there (actors/enemy.js).
  veiled(dt) {
    const { hero, enemies, director, things } = this.ctx; if (!things.black || !hero.alive) return;
    for (const e of enemies) { if (!e.alive || !e.hunter || !e.aware || e.strings) continue; e.doubt = e.astray > 0 || e.blow || e.d < Math.max(BESIDE, director.noise * (e.def.ears || 1)) ? 0 : (e.doubt || 0) + dt; if (e.doubt > DOUBTS) { e.doubt = 0; e.lose(e.rng.range(...LOOKS)); } }
  }

  // Every simulated step while he is free to move.
  step(dt) {
    this.veiled(dt);
    if (this.ctx.net?.busy && !this.follows(dt)) return;
    const { ctx, run } = this, { build, hero, director } = ctx, O = run.omens; if (!build || !hero.alive) return;
    if (this.quiet > 0) this.quiet -= dt; if (this.saying > 0 && (this.saying -= dt) <= 0 && run.lines.say(this.line, 2.6, 'low', 3)) this.line = null;
    if (this.state === 'outside') { O.sign(0.4, build.entry.x, build.entry.z); return; }
    if (this.state === 'wait') {
      if (this.safe || run.ring?.holds || (run.boons.covered && !ctx.net?.busy)) return;                  // nothing finds him by a fire, nor whoever cannot be seen
      if ((this.left -= dt * (ctx.things.black ? VEILED.sent : 1) * (ctx.growth?.m?.sent ?? 1)) > 0 || run.eyeOpen || director.engaged > (run.regard.level > 4 ? 2 : 0) || (run.t < 6 && this.n === 0)) return;
      if (run.boons.stops()) { this.left = this.rest(); return; } this.begin();
    }
    if (this.state === 'sign') {
      const q = this.behind(), far = this.room(q) >= ROOM; this.k = Math.min(1, this.k + dt / SIGN); O.sign(smooth(this.k), q.x, q.z);
      if (this.line && this.k > 0.22 && run.lines.say(this.line, 2.8, 'low', 3)) this.line = null;
      if (!this.cried && this.k > 0.62) { this.cried = true; const t = ctx.stage?.cam?.target || hero; ctx.audio?.play?.('flayed_alert', { x: q.x - t.x, z: q.z - t.z + 4, gain: 1.3, rate: 0.72 }); }
      if (this.k >= 1) { this.waited += dt; if (!this.wait && !run.eyeOpen && ((far && q !== this.other) || this.waited > LATE)) { this.state = 'come'; this.gap = 0; } }
    }
    if (this.state === 'come') {
      if ((this.gap -= dt) <= 0 && this.pack.length && director.alive < 12) { const s = this.pack.shift(); this.send(s, this.behind()); this.gap = this.rng.range(0.45, 0.95); }
      if (!this.pack.length) { this.state = 'on'; ctx.bus.emit('hunt', { state: 'on' }); }
    }
    if (this.state === 'on') {
      const n = this.here; O.sign(n ? 0.3 : 0); if (n) return;
      this.state = 'wait'; this.left = this.rest(); ctx.bus.emit('hunt', { state: 'over' });
    }
  }
  // Several of them: the first one is hunted, the others see the same birds. False when it is not for this phone to decide.
  // When he has his nose in his bag, or lies on the ground, nothing comes any closer and he says nothing: the others have their colours back until it goes on.
  follows(dt) {
    const { net, build } = this.ctx, O = this.run.omens;
    if (net.leads) { if (((this.spoke = (this.spoke || 0) - dt) <= 0 || this.said !== this.state) && (this.state !== 'wait' || this.said !== 'wait' || this.soon < WARNS)) { this.spoke = this.state === 'wait' ? 2 : 0.5; this.said = this.state; const q = this.state === 'sign' || this.state === 'come' ? this.behind() : build.entry; net.hunted({ s: this.state, q: this.k, n: this.n, x: q.x, z: q.z, w: this.left, pack: this.pack }); } return true; }
    this.mute += dt; const on = this.mute < MUTE; if (on && this.state === 'sign') this.k = Math.min(1, this.k + dt / SIGN); if (on && this.at && this.state !== 'wait') O.sign(this.state === 'outside' ? 0.4 : this.state === 'on' ? 0.3 : smooth(this.k), this.at.x, this.at.z); else O.sign(0); if (this.quiet > 0) this.quiet -= dt; return false;
  }
  echo({ s, q, n, x, z, w, pack }) {
    if (s === 'sign' && this.state === 'wait') { this.run.omens.flight(10, x, z); this.ctx.ui?.buzz?.([14, 90, 22]); this.habit.tell(this.mind); this.pack = pack; this.fetch(); } this.state = s; this.k = q; this.n = n; this.left = w; this.pack = pack; this.at = { x, z }; this.mute = 0;
  }
  send(s, q) {
    const { director, hero, audio, stage } = this.ctx, side = this.rng.range(-0.75, 0.75), e = director.hunter(s, q.x + side, q.z); if (!e) return; if (this.ctx.things.black) e.lose(e.rng.range(...LOOKS));            // it only knows where he was
    const t = stage?.cam?.target || hero; audio?.play?.(ENEMIES[s.type].voice === 'abom' ? 'abom_roar' : s.type === 'ancien' ? 'bone_attack' : 'flayed_attack', { x: e.x - t.x, z: e.z - t.z, gain: s.weak ? 0.6 : 1, rate: 0.84 });
  }

  // He goes on to another place. Those who are on his heels come with him, and so do those who had not arrived yet.
  // The more they have lost, the less they are: a wound does not close on the road.
  follow() {
    const { enemies, things } = this.ctx, black = things.black || this.run.boons.covered, on = enemies.filter((e) => e.alive && e.hunter && e.aware && !(black && e.astray > 0) && e.legs === 2 && !e.doom).sort((a, b) => a.d - b.d).slice(0, MOST)
      .map((e) => ({ type: e.type, weak: e.weak, hp: e.left(0.35), weapon: (!e.split && e.weapon) || '', look: e.spawn.look, missing: e.missing }));
    this.near = on.length > 0; this.pack = [...on, ...(this.state === 'on' || black ? [] : this.pack)].slice(0, MOST); this.lost = black && !on.length;
  }
  enter(build) {
    this.watchers.clear(); if (this.state === 'wait') return;
    if (!this.pack.length || build.kind === 'boss' || this.run.node?.rare) { this.state = 'wait'; this.left = Math.max(this.left, this.lost ? this.rest() : 30); this.pack = []; this.run.omens.sign(0); return; }
    const e = build.entry; this.fetch(); this.waited = 0; this.other = null; this.cried = true;
    if (build.kind === 'feu') { this.state = 'outside'; if (!this.told) { this.told = true; this.line = null; this.say = 4.5; } return; }
    this.state = 'sign'; this.k = this.near ? 0.35 : Math.min(this.k, 0.3); this.run.omens.sign(this.k, e.x, e.z);
  }
  // Every picture. By the fire they are only shapes, and their eyes (outside.js).
  show(real) {
    if (this.state !== 'outside') { if (this.watchers.of) this.watchers.clear(); return; } const e = this.ctx.build?.entry; if (!e) return;
    if (this.say > 0 && (this.say -= real) <= 0) this.run.lines.say(HUNT.fire, 3, 'low', 3);
    this.watchers.shows(this.pack, e, real);
  }
}
