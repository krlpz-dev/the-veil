import { out } from '../game/edges.js';
import { DEAD_ARMS } from '../actors/enemy.js';
import { lostTo } from '../actors/slip.js';
import { ALONE } from '../data/crowd.js';
import { far, wantsOf } from '../data/wants.js';
import { PARTY } from '../data/texts.js';
import { SPELLS } from '../data/spells.js';
import { outline } from '../game/outline.js';
import { STAYS, WORKS } from '../game/works.js';
import { WEAPONS } from '../data/weapons.js';
import { hash, makeRng } from '../core/rng.js';
import { Ally } from './ally.js';
import { Show } from './show.js';
import { DELAY, F, PHASES, Packet, Strings, headOf, idAt, turnAt } from './strings.js';

// Two or three of them in the same place, each on his own phone. There is no master of the game: each phone moves its own man, exactly as when he is alone,
// and each of the dead is moved by one phone only, that of whoever it wants (data/wants.js), or of whoever is nearest while it wants nobody. Whoever strikes one of them takes it from the others in the same instant:
// a blade never waits for the network. The others see it a tenth of a second later (strings.js).
//   leads     the phone of the first of them who is there also decides who comes, when they are hunted, and which place is next
//   epoch     which place of which life a word is about. What is said of a place one has not reached yet waits for him at the door
const EVERY = 1 / 20, AWAY = 3.5, LOST = 3, NEARER = 1.5, KEEPS = 1, MINDS = 3;      // seconds between two packets; without a word from him: he is somewhere else; without a word from who moves it; metres; seconds before it changes hands again, and before it changes its mind
const RAISE = { near: 1.3, time: 2.5, light: 0.35, cost: 0.2, least: 0.12 };      // how one of them gets the other back on his feet: how close, how long, with how much light, of which this much is his own
const WAITS = 2.6, SHARE = 0.5, WIDE = 0.62;                                     // metres round an exit where one waits; what a death gives to those who only watched; how close two of them can stand
const MORE = 0.4;                                                                // for each one more of them: how many more dead (what each of them gains: data/crowd.js)
const SMALL = (o) => { const r = {}; for (const k in o) { const v = o[k]; if (typeof v === 'number' ? Number.isFinite(v) : typeof v === 'boolean' || typeof v === 'string') r[k] = v; } return r; };
const xyz = (p) => (p ? [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)] : [0, 0, 0]), of3 = (a) => ({ x: a[0], y: a[1], z: a[2], set(x, y, z) { this.x = x; this.y = y; this.z = z; return this; } });
// One more in the ring (game/circle.js): between two of them, a step behind if somebody is there already.
const between = (s, { marks: { circle: c }, spawns }) => { const ring = spawns.filter((q) => q.trance), a = Math.atan2(s.x - c.x, s.z - c.z), r = Math.hypot(s.x - c.x, s.z - c.z), at = (b, k) => ({ x: c.x + Math.sin(b) * k, z: c.z + Math.cos(b) * k }); let best = null, top = -1; for (let i = -4; i < 5; i++) for (const k of [r, r - 0.7]) { const p = at(a + i * 0.26, k), m = Math.min(...ring.map((q) => Math.hypot(q.x - p.x, q.z - p.z))) - Math.abs(i) * 0.02 - (k < r ? 0.1 : 0); if (m > top) { top = m; best = p; } } return { ...s, ...best, yaw: Math.atan2(c.x - best.x, c.z - best.z) }; };
const RESULT = ['kind', 'dmg', 'sever', 'crit', 'truth', 'kill', 'power', 'stop', 'heavy', 'corpse', 'void', 'burst', 'bite', 'through', 'spell', 'burn', 'great'], brief = (r) => { const o = {}; for (const k of RESULT) if (r?.[k] !== undefined && r[k] !== null && r[k] !== false) o[k] = r[k]; return o; };

export class Net {
  // say(what, seat), show(bytes): to the others who are playing. clock: seconds.
  constructor(game, { seat, say, show, clock = () => performance.now() / 1000, delay = DELAY }) {
    this.game = game; this.ctx = game.ctx; this.seat = seat; this.send = say; this.show = show; this.clock = clock; this.delay = delay; this.now = clock(); this.life = 0; this.epoch = 0; this.next = 0; this.allies = []; this.later = []; this.births = []; this.packet = new Packet(); this.tick = 0; this.owed = 0; this.count = 0; this.wait = 0; this.asked = 0; this.minds = 0; this.dress = '';
    const on = (n, f) => this.ctx.bus.on(n, f.bind(this)); this.off = [on('hit', this.hit), on('sever', this.sever), on('burst', this.burst), on('kill', this.kill), on('cast', this.cast), on('hurt', this.hurt), on('power', this.power), on('slip', this.slip), on('shed', this.shed), on('wreck', this.wreck), on('clash', this.bore)]; this.ctx.net = this; this.scene = new Show(this);
  }
  dispose() { this.scene.dispose(); for (const f of this.off) f(); for (const a of this.allies) a.dispose(); this.allies.length = 0; if (this.ctx.net === this) this.ctx.net = null; for (const e of this.ctx.enemies) if (e.strings) this.take(e); }

  // ---- who is there ---------------------------------------------------------------------------------------------------
  get there() { return this.allies.filter((a) => a.here && !a.waking); }
  get size() { return 1 + this.allies.length; }
  get busy() { return this.allies.length > 0; }
  // The first of them who is there.
  get leader() { let s = this.seat; for (const a of this.allies) if (!a.away && a.seat < s) s = a.seat; return s; }
  get leads() { return this.leader === this.seat; }
  ally(seat) { return this.allies.find((a) => a.seat === seat) || null; }
  comes(seat, id) { if (this.ally(seat)) return; const a = new Ally(this, seat, id); this.allies.push(a); this.allies.sort((p, q) => p.seat - q.seat); this.dress = ''; this.weighs(); }
  leaves(seat) { const a = this.ally(seat); if (!a) return; this.allies.splice(this.allies.indexOf(a), 1); a.dispose(); this.ctx.run.marks.gone(seat); this.ctx.run.fires?.gone(seat); this.ctx.run.lake?.gone(seat); this.ctx.run.hall?.gone(seat); this.inherit(seat); this.weighs(); }
  // One of them has gone, or is back: what is standing there is worth that many at once.
  weighs() { for (const e of this.ctx.enemies) if (e.alive) e.faces?.(this.size - 1); }
  // Nobody moves what he was moving any more.
  inherit(seat) { if (this.leads) for (const e of this.ctx.enemies) if (e.alive && e.strings && e.owner === seat) this.claim(e); }
  say(k, m = {}, seat) { this.send({ k, e: this.epoch, ...m }, seat); }

  // ---- a life, a place ------------------------------------------------------------------------------------------------
  begin(life) { this.scene.drops(); this.life = life; this.next = life * 100 + 1; this.later = this.later.filter((q) => q.m.e >= this.next); for (const a of this.allies) { a.dark = 1; a.raised = 0; } }
  // Before the place is filled. The more they are, the more there is in it.
  enter(build) {
    this.scene.drops(); this.epoch = this.next; this.count = 0; this.wait = 0; this.pending = new Map(); this.goners = []; this.crowd(build);
    for (const a of this.allies) { a.seen = false; a.raised = 0; }
  }
  // He goes on alone for a moment, in a place he has come into with the others: what is in it is his to move, until they are back.
  adopts(epoch) { this.epoch = this.next = epoch; this.pending = new Map(); this.goners = []; for (const e of this.ctx.enemies) { e.turn ??= 0; if (e.strings) this.claim(e); e.owner = this.seat; e.since = e.heard = this.now; } }
  entered() { this.dress = ''; this.say('here'); const L = this.later; this.later = []; for (const q of L) this.hear(q.m, q.seat); }
  // forced: as many as when the others came in, for whoever comes back to a place where they are already.
  crowd(build) {
    const n = this.forced ?? this.size - 1; this.forced = null; if (n < 1 || build.crowd || !build.spawns?.length) return; build.crowd = n; const rng = makeRng(hash(build.seed || 0, 91)), L = build.spawns, plain = L.filter((s) => !ALONE.has(s.type) && !s.still && !s.holds);
    const more = Math.min(plain.length * n, Math.round(plain.length * MORE * n)); for (const s of rng.shuffle([...plain, ...plain]).slice(0, more)) { if (s.trance) { L.push(between(s, build)); continue; } const a = rng.range(0, Math.PI * 2), q = this.floor(build, s.x + Math.sin(a) * 1.3, s.z + Math.cos(a) * 1.3, s); L.push({ ...s, x: q.x, z: q.z, yaw: s.yaw + rng.range(-0.7, 0.7) }); }
  }
  floor(build, x, z, or) { const { kit } = this.ctx, w = this.ctx.world, f = kit.floorAt(x, z, w); if (f < -0.5) return or; const m = kit.moveCircle(or.x, or.z, 0.35, x - or.x, z - or.z, w, {}); return { x: m.x, z: m.z }; }
  // They do not all come in by the same foot of ground.
  door(e) { const s = this.seat - (this.size - 1) / 2, x = e.x + Math.cos(e.yaw) * s * 0.8, z = e.z - Math.sin(e.yaw) * s * 0.8; return this.floor(null, x, z, e); }

  // ---- words ----------------------------------------------------------------------------------------------------------
  hear(m, seat) {
    const a = this.ally(seat); if (!a) return; a.heard = this.now = this.clock(); if (m.k !== 'away') a.away = false;
    if (m.e > this.epoch) { this.later.push({ m, seat }); return; } if (m.e < this.epoch && m.k !== 'me' && m.k !== 'away') return;
    const f = this['on_' + m.k]; if (f) f.call(this, m, a);
  }
  on_me(m, a) { a.wear(m); }
  on_here(m, a) { this.dress = ''; for (const e of this.ctx.enemies) if (!e.alive && e.nid && !e.husk) this.say('dead', { n: e.nid, q: 1 }, a.seat); else if (e.alive && !e.strings) { this.say('mine', { n: e.nid, u: e.turn }, a.seat); for (const s of e.bare) this.say('shed', { n: e.nid, s, b: e.board, q: 1 }, a.seat); } for (const n of this.goners) this.say('quits', { n }, a.seat); for (const b of this.births) if (b.e === this.epoch && this.find(b.s.nid)?.alive) this.send(b, a.seat); this.ctx.run.graces.welcomes(a.seat); this.ctx.run.rift?.welcomes(a.seat); this.ctx.run.bell?.welcomes(a.seat); this.ctx.run.volley?.welcomes(a.seat); this.ctx.run.quests?.welcomes(a.seat); this.ctx.run.digger?.welcomes(a.seat); this.ctx.run.circle?.welcomes(a.seat); this.ctx.run.haul?.welcomes(a.seat); this.ctx.run.crown?.welcomes(a.seat); this.ctx.run.plateau?.welcomes(a.seat); this.ctx.run.vigil?.welcomes(a.seat); this.ctx.run.cage?.welcomes(a.seat); this.ctx.run.duel?.welcomes(a.seat); this.ctx.run.brawl?.welcomes(a.seat); this.ctx.run.heap?.welcomes(a.seat); this.ctx.run.former?.welcomes(a.seat); this.ctx.run.tree?.welcomes(a.seat); this.ctx.run.behind?.welcomes(a.seat); this.ctx.run.bridge?.welcomes(a.seat); this.ctx.run.winch?.welcomes(a.seat); this.ctx.run.above?.welcomes(a.seat); this.ctx.run.traps?.welcomes(a.seat); this.ctx.run.proud?.welcomes(a.seat); this.ctx.run.trader?.welcomes(a.seat); this.ctx.run.dealer?.welcomes(a.seat); this.ctx.run.meets?.welcomes(a.seat); this.ctx.run.fires?.welcomes(a.seat); this.ctx.run.ledge?.tells(a.seat); this.ctx.run.gate?.welcomes(a.seat); this.ctx.run.lake?.welcomes(a.seat); this.ctx.run.marks.welcomes(a.seat); this.scene.welcomes(a.seat); }
  // How much the one who has begun this life asks of the White Lady (game/graces.js).
  on_grant({ n, sure }, a) { this.ctx.run.graces.hears(a.seat, n, sure); }
  on_away(m, a) { a.away = true; this.inherit(a.seat); }

  // Where everybody is.
  see(bytes, seat) {
    const a = this.ally(seat); if (!a || bytes.byteLength < 8) return; const h = headOf(bytes); if (h.kind !== 1) return; this.now = this.clock(); a.tick(h.ms); if (h.epoch !== a.epoch) { a.epoch = h.epoch; a.strings.n = 0; a.seen = false; } if (h.epoch !== this.epoch) return; const t = h.ms / 1000;
    for (let i = 0; i < h.n; i++) {
      const id = idAt(h, i); if (id >= 60000) { a.strings.push(h, i, t); continue; }
      const e = this.find(id), u = turnAt(h, i); if (!e || !e.alive) continue; if (u !== e.turn || e.owner !== seat) { if (!this.better(e, u, seat)) continue; this.give(e, seat, u); } e.strings?.push(h, i, t); e.heard = this.now;
    }
  }
  find(nid) { for (const e of this.ctx.enemies) if (e.nid === nid) return e; return null; }

  // ---- whose they are -------------------------------------------------------------------------------------------------
  better(e, turn, seat) { return turn > e.turn || (turn === e.turn && seat < e.owner); }
  born(e, quiet) {
    e.turn = 0; e.owner = this.leader; e.since = e.heard = this.now; if (!e.nid) e.nid = 1000 * (this.seat + 1) + ++this.count;
    if (this.coming) { e.owner = this.coming.seat; } else if (!quiet) { e.owner = this.seat; const s = { ...e.spawn, nid: e.nid, weapon: e.weapon || '' }, m = { k: 'born', e: this.epoch, s, y: e.dark > 0 ? 1 : 0 }; this.births = this.births.filter((q) => q.e === this.epoch); this.births.push(m); this.send(m); }
    if (e.owner !== this.seat) this.tie(e);
  }
  on_born({ s, y }, a) {
    const { director, kit } = this.ctx; if (this.find(s.nid)) return; const at = this.epoch; this.pending.set(s.nid, 1);
    const make = () => { if (at !== this.epoch || !this.pending.delete(s.nid) || this.find(s.nid)) return; this.drop(s.nid); this.coming = { seat: a.seat }; try { const e = director.add(s); director.cleared = false; if (y && !e.hunter) e.emerge(); this.ctx.run.circle?.born(e); } finally { this.coming = null; } };
    const wait = kit.bodies?.([s]); if (wait?.then) wait.then(make, () => this.pending.delete(s.nid)); else make();
  }
  // It is not to come any more: it is here, or it has been.
  drop(nid) { const { later, arrivals } = this.ctx.director, i = later.findIndex((s) => s.nid === nid), k = arrivals.findIndex((q) => q.spec.nid === nid); if (i >= 0) later.splice(i, 1); if (k >= 0) arrivals.splice(k, 1); }
  tie(e) { if (e.strings) return; if (e.blow || e.act) e.cancel(); this.ctx.director.release(e); e.hold = e.fright = e.opened = e.twist = 0; e.felled = false; e.strings = new Strings(); e.body.tie(e.strings); e.heard = this.now; }
  give(e, seat, turn) { e.turn = turn; e.owner = seat; e.since = this.now; if (seat === this.seat) this.take(e); else this.tie(e); }
  // It is ours: its own muscles, its own will. mind: what it was thinking, when whoever gives it has said so.
  take(e, mind = e.mind) {
    if (!e.strings) return; const lies = e.body.untie(), b = e.brain; e.strings = null; e.owner = this.seat; e.since = this.now; e.noticedAt = e.now; e.spin = e.mx = e.mz = e.kx = e.kz = 0; e.clipNow = null; e.settles = true; e.crawling = false; e.astray = 0;
    if (mind) { for (const k in mind) if (k !== 'state' && k !== 't' && k in b && typeof b[k] !== 'function') { try { b[k] = mind[k]; } catch { /* only read */ } } } if (e.missing) { if (e.weapon && !e.hasR) e.weapon = null; b.maimed(); }
    if (lies && !e.lying && !e.asleep) { e.body.topple(); e.hold = 0.75; if (e.legs < 2) e.crawling = true; else e.felled = true; }
  }
  claim(e) { if (!e.strings) return; e.turn++; this.take(e); this.say('mine', { n: e.nid, u: e.turn }); }
  on_mine({ n, u }, a) { const e = this.find(n); if (e?.alive && this.better(e, u, a.seat)) this.give(e, a.seat, u); }
  on_yours({ n, to, u, s }) {
    const e = this.find(n); if (!e?.alive || !this.better(e, u, to)) return; if (to === this.seat && e.strings) { e.hp = s.hp * e.more; e.aware = s.aware; e.asleep = s.asleep; e.lying = s.lying; e.poiseLeft = s.poise; e.guard = false; e.eyesTo = e.aware ? 0.8 : 0; this.note(e, s.mind); }
    this.give(e, to, u);
  }
  note(e, mind) { e.mind = mind; }
  on_mind({ n, s }, a) { const e = this.find(n); if (e?.strings && e.owner === a.seat) this.note(e, s); }
  mindOf(e) { const s = SMALL(e.brain); delete s.state; delete s.t; return s; }
  // Who has struck it last.
  sore(e, seat) { e.sorest = seat; e.soreAt = this.now; }
  // Does it choose? Not one that has seen nobody, nor one that has no eyes, nor one that is after somebody else than them: those are moved by whoever is nearest.
  chooses(e) { return e.aware && !e.asleep && e.hasHead !== false && !e.quarry && !e.def.friend && !e.def.trails; }
  // Each of them goes to whoever it clearly wants more.
  share() {
    const { hero, enemies, kit, world, director, ui } = this.ctx, L = this.there.filter((a) => a.alive), up = hero.alive && !this.ctx.run.waking, on = {};
    const me = { seat: this.seat, x: hero.x, z: hero.z, yaw: hero.yaw, light: hero.light, busy: busy(hero, this.game, ui), hidden: hidden(hero, director) }, all = up ? [me, ...L] : L;
    for (const e of enemies) if (e.alive && e.aware) on[e.owner] = (on[e.owner] || 0) + 1;
    for (const e of enemies) {
      if (!e.alive) continue; if (e.strings) { if (this.now - e.heard > LOST && this.leads) this.claim(e); continue; }
      const thinks = this.chooses(e), stays = up && thinks && !me.hidden && e.turn > 0 ? MINDS : KEEPS;
      if (e.sworn !== null || e.against || !L.length || e.blow || e.act || e.hold > 0 || e.fright > 0 || e.doom > 0 || e.dark > 0.3 || e.rising || e.body.tumble || this.now - e.since < stays) continue;
      const k = thinks && wantsOf(e.type, !!e.spawn.pack), cost = (p) => (k ? far(k, e, p, { sees: kit.lineOfSight(e.x, e.z, p.x, p.z, world) !== false, others: all.filter((o) => o !== p), sore: e.sorest === p.seat ? this.now - e.soreAt : Infinity, on: (on[p.seat] || 0) - (p === me ? 1 : 0) }) : Math.hypot(e.x - p.x, e.z - p.z));
      let to = null, bd = up ? cost(me) - NEARER : 1e9; for (const a of L) { const d = cost(a); if (d < bd) { bd = d; to = a; } } if (!to) continue;
      if (e.aware) { on[this.seat]--; on[to.seat] = (on[to.seat] || 0) + 1; }
      const u = e.turn + 1; this.say('yours', { n: e.nid, to: to.seat, u, s: { hp: e.hp / e.more, aware: e.aware, asleep: e.asleep, lying: e.lying, poise: e.poiseLeft, mind: this.mindOf(e) } }); this.give(e, to.seat, u);
    }
  }
  rouse(e) { if (this.now - (e.roused || -9) < 1) return; e.roused = this.now; this.say('rouse', { n: e.nid }, e.owner); }
  on_rouse({ n }) { const e = this.find(n); if (e?.alive && !e.strings) { if (e.asleep) e.getUp(); else e.notice(); } }

  // One step of somebody another phone moves.
  hang(e, dt) {
    const a = this.ally(e.owner), o = a && e.strings.at(a.time(this.delay)), d = this.ctx.director, x = e.x, z = e.z;
    if (o) {
      const f = o.flags, p = PHASES[f & 7]; e.x = o.x; e.z = o.z; e.yaw = o.yaw; const k = 1 - Math.exp(-14 * dt), far = Math.hypot(e.x - x, e.z - z) > 1.5; e.vx += ((far ? 0 : (e.x - x) / dt) - e.vx) * k; e.vz += ((far ? 0 : (e.z - z) / dt) - e.vz) * k;
      e.hp = Math.min(e.hp, Math.max(o.hp, 0.001)); e.eyes = e.eyesTo = o.eyes; e.guard = !!(f & F.guard); e.ward = !!(f & F.ward); e.lying = !!(f & F.lying); e.asleep = !!(f & F.asleep); e.crawling = e.legs < 2; e.felled = !!(f & F.low) && !e.asleep && !e.crawling; e.opened = f & F.open ? 0.2 : 0;
      if (p !== e.phase) { e.phase = p; if (p === 'wind') d.voice(e, 'attack'); else if (p === 'hit') d.voice(e, 'swing'); }
      if (f & F.aware && !e.aware) { e.aware = true; e.noticedAt = e.now; e.suspicion = 1; this.ctx.bus.emit('notice', { who: e }); if (!e.def.mute) d.voice(e, 'alert'); }
      const lost = o.missing & ~e.missing; if (lost) { e.body.lose(lost); if (e.weapon && !e.hasR) { e.body.drop(); e.weapon = null; } }        // the word that said how has not come
    } else e.vx = e.vz = 0;
    const h = this.ctx.hero; e.dx = h.x - e.x; e.dz = h.z - e.z; e.d = Math.hypot(e.dx, e.dz) || 1e-4; e.yawTo = Math.atan2(e.dx, e.dz); e.los = true; e.place(); e.body.update(dt);
  }

  // ---- what happens to them -------------------------------------------------------------------------------------------
  mine(who) { const h = this.ctx.hero; return who === h || who?.echoOf === h; }
  // Our blade in one of them, a blow in our own flesh: the others see and hear it.
  hit({ attacker, target, contact: c, result: r }) {
    if (this.hearing || !r || r.kind === 'none' || r.kind === 'dodge') return; const me = target === this.ctx.hero; if (!me && (!this.mine(attacker) || !target.nid)) return; if (!me) this.sore(target, this.seat);
    this.say('hit', { n: me ? -1 : target.nid, s: c.seg, g: c.edge, p: xyz(c.point), v: xyz(c.vel), r: brief(r) });
  }
  told(f) { this.hearing = true; try { f(); } finally { this.hearing = false; } }
  on_hit({ n, s, g, p, v, r }, a) {
    const target = n === -1 ? a : this.find(n); if (!target?.body) return; const vel = of3(v), result = { sever: -1, stop: 0.05, dmg: 0, bite: 0, power: 1, ...r }, contact = { target, seg: s, edge: g, point: of3(p), vel, speed: Math.hypot(...v) }; if (target !== a) { target.lastBy = a; this.sore(target, a.seat); }
    if (target.husk) { const l = Math.hypot(...v) || 1; target.topples({ x: v[0] / l, y: v[1] / l, z: v[2] / l }, result.power, contact.point); }
    target.body.flash?.(); if (target.body.gore && s >= 0) target.body.gore[s] = Math.min(1, target.body.gore[s] + 0.25 + result.dmg * 0.35 + result.bite * 0.5); this.told(() => this.ctx.bus.emit('hit', { attacker: a, target, contact, result }));
  }
  sever({ target, seg, point, dir, result }) { if (!this.hearing && target.nid && !result?.corpse && !target.strings) this.say('cut', { n: target.nid, s: seg, p: xyz(point), d: xyz(dir), r: brief(result) }); }
  burst({ target, seg, point, dir, result }) { if (!this.hearing && target.nid && !result?.corpse && !target.strings) this.say('cut', { n: target.nid, s: seg, p: xyz(point), d: xyz(dir), r: brief(result), b: 1 }); }
  on_cut({ n, s, p, d, r, b }, a) {
    const e = this.find(n); if (!e?.body || (!b && e.missing & (1 << s))) return; const point = of3(p), dir = of3(d), result = { ...r }; e.lastBy = a; if (b) { if (!e.body.burst?.(s)) return; } else e.body.sever(s, point, dir, r.power || 1, result); if (e.weapon && !e.hasR) e.weapon = null;
    this.told(() => this.ctx.bus.emit(b ? 'burst' : 'sever', { target: e, seg: s, point, dir, result }));
  }
  // What he had on him comes off: a helmet, half a shield. And the wood remembers how often it has been struck, whoever strikes next.
  shed({ who, name, vel }) { if (!this.hearing && who.nid && !who.strings) this.say('shed', { n: who.nid, s: name, b: who.board, v: vel }); }
  wreck({ who, i, x, z }) { if (!this.hearing && !who.strings) this.say('wreck', { i, x, z }); }
  on_wreck({ i, x, z }) { this.ctx.director.wreck(i, x, z); }
  bore({ b, contact }) { if (contact?.board && !this.hearing && b.nid && !b.strings) this.say('shed', { n: b.nid, b: b.board }); }
  // q: it had already come off when we came in.
  on_shed({ n, s, b, v, q }) { const e = this.find(n); if (!e?.body) return; e.board = b; if (!s) return; if (q) { e.body.unfasten(s); e.brain.bared?.(s); } else this.told(() => e.sheds(s, v)); }
  kill({ target: e, result: r, contact: c }) {
    if (this.hearing || !e.nid || e.strings) return; const v = c?.vel, l = v ? Math.hypot(v.x, v.y, v.z) || 1 : 1, h = this.ctx.hero, fall = r?.kind === 'fall';
    this.say('dead', { n: e.nid, r: brief(r), k2: r?.kind, d: v ? [v.x / l, v.y / l, v.z / l] : fall ? [0, 0, 0] : [Math.sin(e.yaw) * 0.6, 0.1, Math.cos(e.yaw) * 0.6], p: c?.point ? xyz(c.point) : [e.x, 1.2, e.z], m: this.mine(e.lastBy) || e.lastBy === h ? 1 : 0, ...(e.lastBy?.def?.beast && { w: e.lastBy.nid }) });
    if (e.type === 'precedent') this.forget();
  }
  // w: one of the animals has done it, and not a or anybody else.
  on_dead({ n, r = {}, d = [0, 0, 0], p, q, m, w }, a) {
    this.pending?.delete(n); this.drop(n); const e = this.find(n); if (!e?.alive) return; if (e.blow || e.act) e.cancel(); const result = { sever: -1, dmg: 0, bite: 0, power: 1, truth: null, crit: false, kind: 'flesh', ...r, kill: true, burn: undefined }, dir = of3(d), point = of3(p || [e.x, 1, e.z]);
    e.strings = e.body.strings = null; e.alive = false; e.hp = 0; e.lastBy = a; e.body.die(dir, q ? 0.2 : result.power, point, result); if (q) { e.buried = true; e.phase = 'down'; e.eyes = e.eyesTo = 0; this.ctx.director.release(e); this.ctx.director.kills++; return; }
    e.over(); this.told(() => this.ctx.bus.emit('kill', { target: e, attacker: (w && this.find(w)) || a, result, other: true })); if (e.type === 'precedent') this.forget(); if (m && !this.game.run.guards(e)) this.game.witness(e, SHARE);
  }
  // An animal that has gone away: nobody has killed it.
  quits(e) { if (!e.nid || e.strings) return; this.goners.push(e.nid); this.say('quits', { n: e.nid }); }
  on_quits({ n }) { this.pending?.delete(n); this.drop(n); if (!this.goners.includes(n)) this.goners.push(n); const e = this.find(n); if (e?.alive) { e.strings = e.body.strings = null; e.quits(true); } }
  // Who he was before is laid to rest, whoever did it: it was the life of the one who opened the door.
  forget() { if (this.game.run.shared?.own) this.game.remember(this.ctx.kit.meta.forgetLast, this.game.run.node?.precedent?.n); }

  // One of ours reaches one of them. He is the only one who knows whether his blade was up.
  strike(e, a, c, b) { this.say('struck', { n: e.nid, s: c.seg, g: c.edge, p: xyz(c.point), v: xyz(c.vel), o: c.falloff ?? 1, m: SMALL(b.move), w: e.armed ? e.weapon : null }, a.seat); }
  on_struck({ n, s, g, p, v, o, m, w }) {
    const { hero, kit } = this.ctx, e = this.find(n); if (!e || !hero.alive || this.scene.on || this.ctx.run.threshold?.on) return; const vel = of3(v), point = of3(p), contact = { target: hero, seg: s, edge: g, point, vel, speed: Math.hypot(...v), falloff: o, t: 0.5, along: 0.5, u: 1, order: 0, weapon: false, waist: false, level: 0, strike: null };
    const r = kit.applyHit(e, hero, contact, m, w ? DEAD_ARMS[w] || null : null, hero.mods || {}); if (r && !['dodge', 'parry', 'none', 'clash'].includes(r.kind) && m.push) e.repel(m.push, m.board);
  }
  // Whoever looks into his bag stands still, and the night goes on round him. Nothing warns him that one of them is coming: the first bite does, and it shuts whatever he was looking at.
  hurt({ hero }) { const { ui } = this.ctx; if (hero === this.ctx.hero && (this.game.paused || ui.held) && this.busy) ui.close?.(); }
  whistle(a) { const j = this.game.juice, d = WEAPONS[a.weapon], h = this.ctx.hero; if (Math.hypot(a.x - h.x, a.z - h.z) < 12) j.play(d?.swing || 'swing_light', j.at(a.x, a.z, { gain: 0.5 })); }
  power({ hero, id }) { if (hero === this.ctx.hero) this.say('power', { i: id }); }
  on_power({ i }, a) { const h = this.ctx.hero; if (a.here && Math.hypot(a.x - h.x, a.z - h.z) < 14) this.ctx.bus.emit('power', { hero: a, id: i }); }
  // He has gone behind somebody. Whoever moves that one has to know, and the others see what he leaves where he was.
  slip({ hero, target, shade, what }) { if (hero === this.ctx.hero && what === 'goes' && this.busy) this.say('slip', { n: target.nid || 0, b: shade ? 1 : 0 }); }
  on_slip({ n, b }, a) {
    const { bus, magic, hero } = this.ctx, e = this.find(n); e?.loses(...lostTo(!!b)); if (!a.here || Math.hypot(a.x - hero.x, a.z - hero.z) > 14) return; bus.emit('slip', { hero: a, target: e, shade: !!b, what: 'goes' });
    if (b) { a.dark = Math.max(a.dark, 0.4); const work = outline(a); magic.running.push(work); bus.emit('slip', { hero: a, target: e, shade: true, what: 'there', work }); }
  }
  // Black magic is seen by everybody. What it does is done by whoever called it.
  cast({ hero, id, what, call }) { if (hero !== this.ctx.hero || !['begin', 'broken', 'sent'].includes(what)) return; this.say('cast', { i: id, w: what, y: hero.yaw, c: { wind: call?.wind, power: call?.power, ...(call?.stays && { stays: true }) }, n: call?.target?.nid || 0, o: call?.at ? [+call.at.x.toFixed(2), +call.at.z.toFixed(2)] : 0 }); }
  // n: whom it is for, o: where on the ground. What stays in the place acts here too, on those this phone moves; for the rest his own phone does it, and here it is only seen.
  on_cast({ i, w, y, c, n, o }, a) {
    const { magic, bus, hero } = this.ctx, def = SPELLS[i], call = { ...c, def, target: (n && this.find(n)) || null, at: o ? { x: o[0], z: o[1] } : null }; if (!def || !a.here || (Math.hypot(a.x - hero.x, a.z - hero.z) > 14 && !(c?.stays && w === 'sent'))) return; a.yaw = y; const work = w === 'sent' ? WORKS[i]?.(STAYS.has(i) ? this.ctx : { ...this.ctx, enemies: [] }, a, def, call) : null;
    bus.emit('cast', { hero: a, id: i, what: w, call, work: work || null }); if (work?.step) magic.running.push(work);
  }

  // ---- those who fall -------------------------------------------------------------------------------------------------
  // Is anybody of them still on his feet?
  get hope() { return this.allies.some((a) => !a.away && (a.alive || a.epoch !== this.epoch)); }
  fell(a) { this.ctx.audio.play('death', { gain: 0.35 }); this.ctx.ui.buzz?.([20, 60, 20]); this.game.run.lines.say?.(PARTY.down, 2.8, 'low', 5); a.raised = 0; }
  // Whoever stands beside him, quietly, for long enough, gives him some of his own light.
  raise(dt) {
    const { hero, director, stage } = this.ctx, calm = hero.alive && hero.phase === 'free' && hero.speed < 0.4 && director.engaged === 0;
    for (const a of this.allies) {
      if (!a.here || a.alive) { a.raised = 0; continue; } const p = a.body.pos, near = calm && Math.hypot(p[0] - hero.x, p[2] - hero.z) < RAISE.near; a.raised = near ? a.raised + dt : Math.max(0, a.raised - dt * 2);
      if (near && Math.floor(a.raised * 5) !== Math.floor((a.raised - dt) * 5)) stage.fx.soul?.({ x: hero.x, y: 1.2, z: hero.z }, (o) => { o.x = p[0]; o.y = 0.3; o.z = p[2]; return o; }, 1, () => {});
      if (a.raised > RAISE.time) { a.raised = 0; hero.light = Math.max(Math.min(hero.light, RAISE.least), hero.light - RAISE.cost); this.say('up', {}, a.seat); this.ctx.bus.emit('deed', { of: 'raised' }); this.game.juice.play('light_in', { gain: 0.7 }); }
    }
  }
  on_up() { this.game.run.raised(RAISE.light); }

  // ---- the way out ----------------------------------------------------------------------------------------------------
  // The place lets them go when they are all at the same edge of it. Those who lie on the ground are carried.
  leave(dt, build) {
    if (this.ctx.run.duel?.on || this.ctx.run.portcullis?.shut) return;                                                  // nobody goes while two of them are fighting
    const { hero, run, ui } = this.ctx, up = [...(hero.alive ? [hero] : []), ...this.allies.filter((a) => !a.away && (a.alive || a.epoch !== this.epoch))], at = (p, x, r) => out(x, p.x, p.z, r); this.wait = Math.max(0, this.wait - dt);
    for (let i = 0; i < build.exits.length; i++) {
      const x = build.exits[i], here = hero.alive && at(hero, x, 0), all = up.every((p) => (p === hero || p.here) && at(p, x, WAITS)); if (here && !all && this.wait <= 0) { this.wait = 7; ui.whisper(PARTY.wait, { dur: 2.6 }); }
      if (!this.leads || !all || !up.some((p) => at(p, x, 0)) || run.leaving) continue; const sent = run.onward(x), m = { i, t: this.epoch + 1, ...sent }; this.say('pass', m); this.on_pass(m); return;
    }
  }
  on_pass({ i, t, next, followers, pack, near }) { const { run, build } = this.ctx; if (this.next >= t) return; this.scene.drops(); this.next = t; run.leave(build.exits[i], { next, followers, pack, near }); }

  // ---- what hunts them -------------------------------------------------------------------------------------------------
  hunted(m) { this.say('hunt', m); }
  on_hunt(m, a) { if (a.seat === this.leader) this.ctx.run.hunt.echo?.(m); }
  // The ground has given way: at the same place for everybody (game/rift.js).
  on_bell(m) { this.ctx.run.bell.told(m); }
  // Who has the gold circle now, or where it lies (game/crown.js).
  on_crown(m) { this.ctx.run.crown.told(m); }
  // The key of the cage, and the cage (game/cage.js).
  on_cage(m) { this.ctx.run.cage.told(m); }
  // The two who fight over a chest (game/brawl.js).
  on_brawl(m) { this.ctx.run.brawl.told(m); }
  // The man who digs (game/digger.js).
  on_digger(m) { this.ctx.run.digger.told(m); }
  // One of them has taken the second sword (game/duel.js).
  on_duel(m) { this.ctx.run.duel.told(m); }
  // A rope of the great oak, and who gets up (game/tree.js).
  on_tree(m) { this.ctx.run.tree.told(m); }
  on_rift(m) { this.ctx.run.rift.echo(m); }
  // Who goes into it, and what comes out of it (game/circle.js).
  on_circle(m) { this.ctx.run.circle.echo(m); }
  // A painting, or somebody who speaks: they all see it (show.js).
  on_show(m, a) { this.scene.told(m, a); }
  // What one of them has laid down is there for the others.
  on_left({ i, x, z, l }) { this.ctx.run.marks.lay?.(i, x, z, l); }
  // Whatever there is to be found is there once: a hand goes into it, takes it or lets it go (game/marks.js).
  on_hand({ i }, a) { this.ctx.run.marks.hand(i, a.seat); }
  on_free({ i }, a) { this.ctx.run.marks.free(i, a.seat); }
  on_took({ i, l, c }) { this.ctx.run.marks.taken(i, l, c); }
  // What the merchant has is sold once. Whoever strikes him drives him away from all of them (game/trader.js).
  on_sold({ i, who }) { this.ctx.run[who ? 'dealer' : 'trader']?.taken(i); }
  on_fled({ who, at }) { this.ctx.run[who ? 'dealer' : 'trader']?.flees(true, at); }
  // Somebody beside the way is answered once, for all of them (game/meets.js).
  on_met({ how, id }, a) { this.ctx.run.meets?.told(how, id, a.seat); }
  // A fire one of them has made, and who sits by it (game/fires.js).
  on_fire(m, a) { this.ctx.run.fires?.told(m, a.seat); }
  // How far the chest has been drawn, or that it has been left there.
  on_winch(m) { this.ctx.run.winch?.told(m); }
  // The bucket that comes down from the hide (game/above.js), the irons that have closed (game/traps.js), and the small white cairn that somebody has walked into (game/proud.js).
  on_above(m) { this.ctx.run.above?.told(m); }
  // Somebody has gone through a wall that is not there (game/absent.js).
  on_absent(m) { this.ctx.run.absent?.hears(m); }
  on_traps(m) { this.ctx.run.traps?.told(m); }
  on_proud(m) { this.ctx.run.proud?.told(m); }
  // The last of the watch has cut one more stroke in his wall (game/ai/garde.js).
  on_stroke({ n, all }) { const e = this.find(n), had = e?.spawn.duty?.cut || 0; e?.brain?.adds?.(all); if (e && all === had + 1) this.ctx.director.toil(e, 'notch', 1); }
  on_bridge(m) { this.ctx.run.bridge?.told(m); }
  on_behind(m) { this.ctx.run.behind?.told(m); }
  on_heap(m) { this.ctx.run.heap?.told(m); }
  on_former(m) { this.ctx.run.former?.told(m); }
  // Arrows on a piece of ground (game/volley.js); one of the army who is not where he lay any more (game/standard.js); what is asked of them over several places (game/quests.js).
  on_volley(m) { this.ctx.run.volley?.told(m); }
  // What a great one does with the ground (game/wrath.js).
  on_wrath(m) { this.ctx.run.wrath?.told(m); }
  on_standard(m) { this.ctx.run.standard?.told(m); }
  on_quest(m) { this.ctx.run.quests?.told(m); }
  on_haul(m) { this.ctx.run.haul?.told(m); }
  // The wind has dropped, or it is back (game/plateau.js).
  // To whom the White Lady goes (game/lake.js); who carries the flame, and whether the castle has been seen (ledge.js); its door (gate.js); what the old man does (hall.js).
  on_lake(m, a) { this.ctx.run.lake?.told(m, a); }
  on_ledge(m, a) { this.ctx.run.ledge?.told(m, a); }
  on_gate(m) { this.ctx.run.gate?.told(m); }
  on_hall(m, a) { this.ctx.run.hall?.told(m, a); }
  // The candle, whoever holds it, and how high it burns (game/vigil.js).
  on_vigil(m, a) { this.ctx.run.vigil?.told(m, a); }
  on_plateau(m) { this.ctx.run.plateau?.told(m); }

  // ---- time ------------------------------------------------------------------------------------------------------------
  step(dt) {
    const { hero, kit, world, run } = this.ctx; for (const a of this.allies) a.step(dt, this.delay);
    if (hero.alive && run.playing) for (const a of this.there) { if (!a.alive) continue; const dx = hero.x - a.x, dz = hero.z - a.z, d = Math.hypot(dx, dz); if (d < WIDE) { const p = Math.min(WIDE - d, 1.1 * dt), u = d > 0.02 ? dx / d : Math.cos(this.seat * 2.1), v = d > 0.02 ? dz / d : Math.sin(this.seat * 2.1), m = kit.moveCircle(hero.x, hero.z, hero.radius, u * p, v * p, world, {}); hero.x = m.x; hero.z = m.z; } }
    this.raise(dt);
  }
  frame(real) {
    this.now = this.clock(); if (!this.epoch) return; const { run } = this.ctx;
    for (const a of this.allies) if (!a.away && this.now - a.heard > AWAY) { a.away = true; this.inherit(a.seat); }
    this.scene.frame(); if ((this.asked -= real) <= 0) { this.asked = 0.25; if (run.state === 'place') this.share(); this.mirror(); }
    if ((this.again = (this.again || 0) - real) <= 0) { this.again = 4; this.dress = ''; }          // a word can be lost: what he holds is said again
    if ((this.minds -= real) <= 0) { this.minds = 1; for (const e of this.ctx.enemies) if (e.alive && !e.strings && e.aware && (ALONE.has(e.type) || e.kin === 'ancien')) this.say('mind', { n: e.nid, s: this.mindOf(e) }); }
    if (run.fallen && !this.hope) run.death();
    this.owed = Math.min(EVERY * 2, this.owed + real); if (this.owed < EVERY) return; this.owed -= EVERY; if (this.busy) this.tell();
  }
  // What he wears, when it changes, and how much of his left arm is black (game/mind.js).
  mirror() { const h = this.ctx.hero, m = { look: h.look, weapon: h.snapped ? null : h.weapon, second: h.second || null, arm: +(1 - (this.ctx.mind?.top ?? 1)).toFixed(2) }, key = JSON.stringify(m); if (key === this.dress || !h.body) return; this.dress = key; this.say('me', m); }
  tell() {
    const { hero, enemies, run } = this.ctx, k = this.packet, n = ++this.tick; if (!hero.body) return; k.begin(this.seat, this.epoch, this.now * 1000);
    k.add({ id: 60000 + this.seat, turn: 0, x: hero.x, z: hero.z, yaw: hero.yaw, hp: Math.max(0, hero.light), eyes: 0, flags: code(hero.phase) | (hero.alive ? 0 : F.dead) | (run.waking || run.state !== 'place' && run.state !== 'over' && hero.alive ? F.waking : 0) | (hero.body.sheath?.away ? F.away : 0) | (hero.body.lies ? F.lying : 0) | (hero.iframe ? F.safe : 0) | (busy(hero, this.game, this.ctx.ui) ? F.busy : 0) | (hidden(hero, this.ctx.director) ? F.hidden : 0) }, hero.body);
    for (const e of enemies) {
      if (!e.alive || e.strings || !e.body.ready || !(e.aware ? n % 4 : (n + e.nid) % 6 === 0)) continue; if (!k.room) { this.show(k.done()); k.begin(this.seat, this.epoch, this.now * 1000); }
      k.add({ id: e.nid, turn: e.turn, x: e.x, z: e.z, yaw: e.yaw, hp: e.hp, eyes: e.eyes, flags: code(e.phase) | (e.guard ? F.guard : 0) | (e.ward ? F.ward : 0) | (e.low ? F.low : 0) | (e.opened > 0 ? F.open : 0) | (e.aware ? F.aware : 0) | (e.asleep ? F.asleep : 0) | (e.lying ? F.lying : 0) }, e.body);
    }
    this.show(k.done());
  }
}
const code = (p) => Math.max(0, PHASES.indexOf(p === 'cast' || p === 'use' ? 'free' : p));
// What the dead see of him, wherever they are: his hands are not on his sword; he is not there any more.
const busy = (h, game, ui) => h.phase === 'use' || h.phase === 'cast' || !!(game.paused || ui.held), hidden = (h, d) => h.unseen > 0 || !!d.hid;
