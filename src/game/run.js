import { blank, seedOf, whoOf } from '../data/daily.js';
import { makeRng, hash } from '../core/rng.js';
import { clamp, lerp, smooth, easeIn } from '../core/mathx.js';
import { BIOMES, LANDS, airOf } from '../data/biomes.js';
import { GEAR, ON, somebody, somebodyElse } from '../data/wear.js';
import { DEATH, ENDING, PARTY, LEAVES, BOOK } from '../data/texts.js';
import { Co, tween } from './co.js';
import { Lines } from './lines.js';
import { Marks } from './marks.js';
import { Edges, out } from './edges.js';
import { First } from './first.js';
import { EYE } from '../data/eye.js';
import { mayOpen, openEye } from './eye.js';
import { bequeath, inherit } from './keep.js';
import { covers, hide, rise, up } from './wake.js';
import { BROKEN, DEAD, Regard, SEEN } from './regard.js';
import { Casket } from './casket.js';
import { Nave } from './nave.js';
import { Haul } from './haul.js';
import { Irons } from './irons.js';
import { Plateau } from './plateau.js';
import { Tracks } from './tracks.js';
import { Vigil } from './vigil.js';
import { Sleepers } from './sleepers.js';
import { Threshold } from './threshold.js';
import { Distant } from './distant.js';
import { Echoes } from './echoes.js';
import { Gloom } from './gloom.js';
import { Trail } from './trail.js';
import { Ledge } from './ledge.js';
import { Portcullis } from './portcullis.js';
import { Scribe } from './scribe.js';
import { Gate } from './gate.js';
import { Hall } from './hall.js';
import { Lake } from './lake.js';
import { Heap } from './heap.js';
import { Former } from './former.js';
import { Volley } from './volley.js';
import { Wrath } from './wrath.js';
import { Standard } from './standard.js';
import { Quests } from './quests.js';
import { QUESTS } from '../data/quests.js';
import { Behind } from './behind.js';
import { Bridge } from './bridge.js';
import { Winch } from './winch.js';
import { Above } from './above.js';
import { Absent } from './absent.js';
import { CrowRing } from './crowring.js';
import { Traps } from './traps.js';
import { Proud } from './proud.js';
import { Bell } from './bell.js';
import { Brawl } from './brawl.js';
import { Pack } from './pack.js';
import { Digger } from './digger.js';
import { mouth, tells } from './memory.js';
import { Dungeon } from './donjon.js';
import { Duel } from './duel.js';
import { Views } from './views.js';
import { Omens } from './omens.js';
import { Blaze } from './blaze.js';
import { Wind } from './wind.js';
import { Hunt } from './hunt.js';
import { Rift } from './rift.js';
import { Circle } from './circle.js';
import { Crown } from './crown.js';
import { Cage } from './cage.js';
import { Tree } from './tree.js';
import { Trader } from './trader.js';
import { Dealer } from './dealer.js';
import { BURNT } from '../data/dealer.js';
import { Meets } from './meets.js';
import { Boons } from './boons.js';
import { Tomb } from './tomb.js';
import { Hound } from './hound.js';
import { keepsake } from './things.js';
import { bodies } from './bodies.js';
import { Leaves } from './leaves.js';
import { Graces, offers } from './graces.js';
import { GRACES, costs } from '../data/graces.js';
import { Oaths } from './oaths.js';
import { Faithful } from './faithful.js';
import { Brew } from './brew.js';
import { Fires } from './fires.js';
import { suits } from '../data/meets.js';
import { PLACES } from '../data/seldom.js';
import { SIZES, SKINS } from '../data/dungeons.js';
import { campNames } from '../world/camps.js';
import { sceneNames, SCENES } from '../world/scenes.js';
import { shown } from '../data/signs.js';
import { wakes } from './lady.js';
import { Strokes } from './strokes.js';
import { Tether } from './tether.js';
import { ALL, FIRST, SURVIVORS, lastOf, near, wakes as awakes } from '../data/survivors.js';
import { ranks } from './stigmata.js';
import { SPELLS } from '../data/spells.js';
import { belongings } from './start.js';
import { Tally } from './tally.js';
import { EVERY, his, kept, lightOf, plain, setHis, setTheirs, theirs, waiting } from './kept.js';

// One life: one place after the other, until he falls. Night before it and night after it, and never in between: there he only walks through the air of the country.
const SHUT = 0.3, DAWN = 1.7, INTO = 0.8, OUT = 1.0, REST = 0.08, CLEARS = -0.8;                    // CLEARS: how much light there is when the night gives way: below zero, more than there ever was
// What one hears of the air between two places. x: from which side, the sea being on the right.
const GOES = { gale: { dur: 2, gain: 0.11, rate: 0.55 } };                             // what one hears of it: hardly more than the air
const LATE = 12;                                                                // seconds he walks in the air between two places before he is led somewhere else
const HERS = 'dawn.';                                                             // what is remembered of her pictures, for each place (src/ui/dawn.js)
const LIGHT = 0.35;                                                              // the light that is left to somebody who is raised
// The end of a life, in seconds: when the others come apart and how long each takes, from when to when the colours go, one goes up (FAR: how small the place is then) and the ink closes, and when the line comes.
const PARTS = 0.55, FADES = 1.1, GREY = [0.35, 1.5], RISE = [0.4, 3.8], FAR = 0.46, INK = [1.7, 4.2], SPEAKS = 3.2;

export class Run {
  constructor(game) {
    this.g = game; this.ctx = game.ctx;
    this.co = new Co();                    // clock time: nights, pages, menus
    this.playing = false;                  // the thumb commands the hero
    this.zoom = 1; this.focus = null; this.score = null; this.lid = 1; this.offered = new Set();
    this.rng = makeRng(1); this.edges = new Edges(this); this.regard = new Regard(this.ctx); this.omens = new Omens(this); this.blaze = new Blaze(this); this.wind = new Wind(this); this.nave = new Nave(this); this.bell = new Bell(this); this.haul = new Haul(this); this.irons = new Irons(this); this.crown = new Crown(this); this.plateau = new Plateau(this); this.tracks = new Tracks(this); this.vigil = new Vigil(this); this.cage = new Cage(this); this.duel = new Duel(this); this.brawl = new Brawl(this); this.heap = new Heap(this); this.former = new Former(this); this.volley = new Volley(this); this.wrath = new Wrath(this); this.standard = new Standard(this); this.quests = new Quests(this); this.pack = new Pack(this); this.tree = new Tree(this); this.behind = new Behind(this); this.digger = new Digger(this); this.sleepers = new Sleepers(this); this.dungeon = new Dungeon(this); this.bridge = new Bridge(this); this.winch = new Winch(this); this.above = new Above(this); this.absent = new Absent(this); this.ring = new CrowRing(this); this.traps = new Traps(this); this.proud = new Proud(this); this.threshold = new Threshold(this); this.echoes = new Echoes(this); this.distant = new Distant(this); this.gloom = new Gloom(this); this.trail = new Trail(this); this.ledge = new Ledge(this); this.portcullis = new Portcullis(this); this.scribe = new Scribe(this); this.gate = new Gate(this); this.hall = new Hall(this); this.lake = new Lake(this); this.casket = new Casket(this); this.views = new Views(this); this.hunt = new Hunt(this); this.lines = new Lines(this); this.marks = new Marks(this); this.fires = new Fires(this); this.brew = new Brew(this); this.tomb = new Tomb(this); this.strokes = new Strokes(this); this.tether = new Tether(this); this.rift = new Rift(this); this.circle = new Circle(this); this.trader = new Trader(this); this.dealer = new Dealer(this); this.meets = new Meets(this); this.boons = new Boons(this); this.hound = new Hound(this); this.faithful = new Faithful(this); this.leaves = new Leaves(this); this.oaths = new Oaths(this); this.graces = new Graces(this); this.first = new First(this); this.tally = new Tally(this.ctx);
    this.tells = this.told = this.heard = false; this.eyeDone = false; this.eyeOpen = false; this.step = 1; this.kills = 0; this.looked = 0; this.state = 'idle';
    this.shared = null; this.fallen = false;      // shared: the world they have in common, when they are several (src/net). fallen: he is down, and somebody is still there to help him up
    const on = (n, f) => this.ctx.bus.on(n, f); this.off = [on('clear', () => this.cleared()), on('former', (e) => this.lines.former(e.who)), on('notice', (e) => this.lines.names(e.who)), on('cast', (e) => { if (e.bone && e.what === 'sent' && e.hero === this.ctx.hero) this.regard.add(BROKEN); })];
  }
  // Whether there is something somewhere. When they are several it falls the same way for all of them: what one of them takes, the others find empty (marks.js). of: which question this is.
  dice(...of) { return this.shared ? makeRng(hash(this.seed, this.node?.seed ?? 0, ...of)) : this.rng; }
  // What the world remembers: his own past, or that of whoever opened the door. since: what it was when this life began, for whoever comes back to it.
  get world() { return this.shared || this.since || this.ctx.meta; }
  dispose() { for (const f of this.off) f(); this.graces.dispose(); this.co.clear(); this.first.end(); this.marks.dispose(); this.edges.clears(); this.omens.dispose(); this.views.dispose(); this.bell.dispose(); this.plateau.dispose(); this.duel.dispose(); this.brawl.dispose(); this.pack.dispose(); this.digger.dispose(); this.vigil.dispose(); this.echoes.dispose(); this.trail.dispose(); this.heap.dispose(); this.former.dispose(); this.volley.dispose(); this.wrath.dispose(); this.standard.clear(); this.quests.dispose(); this.behind.dispose(); this.bridge.dispose(); this.winch.dispose(); this.above.dispose(); this.absent.dispose(); this.traps.dispose(); this.proud.dispose(); this.hunt.dispose(); this.circle.dispose(); this.crown.dispose(); this.cage.dispose(); this.tree.dispose(); this.trader.dispose(); this.dealer.dispose(); this.meets.dispose(); this.hound.dispose(); this.faithful.dispose(); this.leaves.dispose(); this.ledge.dispose(); this.portcullis.dispose(); this.scribe.dispose(); this.gate.dispose(); this.hall.dispose(); this.lake.dispose(); this.fires.dispose(); this.brew.dispose(); this.tomb.dispose(); this.strokes.dispose(); this.tether.dispose(); this.tally.dispose(); }

  // ---- small levers used by the scripts -------------------------------------------------------------------------------
  script(gen) { return this.co.run(gen); }
  hold() { this.playing = false; this.ctx.hero.steer.mag = 0; this.ctx.hero.auto = null; }
  // What the thumbs said during the scene is forgotten, the thumbs are not: one that never left the glass goes on leading. The picture is his again, whoever had borrowed it.
  release() { if (this.ctx.hero.alive && this.state === 'place') { this.playing = true; this.look(null); this.ctx.input.poll(); } }
  // Whatever was being told stops there, in the middle of a word: nobody is asleep any more and nothing is held.
  breaks() { for (const h of this.co.list) this.co.stop(h); this.g.paused = 0; if (this.waking) { this.waking = false; up(this); } this.look(null); }
  pause() { this.g.paused++; }
  resume() { this.g.paused = Math.max(0, this.g.paused - 1); }
  look(x, z, w = 0.5, zoom = 1) { if (x === null || x === undefined) { this.focus = null; this.zoom = 1; } else { this.focus = { x, z, w }; this.zoom = zoom; } }
  // The night between two lives, v of it. It takes him last and gives him back first.
  setLid(v) { this.lid = v; this.ctx.stage.post.night = v; }
  *shut(d = SHUT) { const a = this.lid; yield* tween(d, (k) => this.setLid(a + (1 - a) * easeIn(k, 1.7))); }
  *wake() { this.setLid(1); yield* tween(DAWN, (k) => this.setLid(1 - smooth(k))); }
  // k of the black fog that closes over him from one place to the next. In the dark, one land has taken the place of the other.
  air(k) { this.veil = k; this.ctx.stage.post.air?.(k, this.turn, this.turn < 0.5 ? -1 : 1); }

  // ---- a life -----------------------------------------------------------------------------------------------------------
  // Builds the first place in the dark. Nothing is visible, nothing moves yet.
  // depart: the name of the place where he was hidden. Whoever is given a weapon (testers) was not hidden: his way begins on the road.
  prepare({ seed = (Math.random() * 4294967296) >>> 0, step = 1, weapon = null, kind = null, wear = null, biome = null, depart = null, shared = null, salt = 0, back = null, day = null, by = null } = {}) {
    this.frees?.(); this.frees = null;                                             // whoever the shadow took is seen again
    this.asked = { step, kind, biome, depart, weapon }; this.shared = shared; this.salt = salt; this.life = 0; this.by = by; this.back = back; this.door = this.sent = null; this.owes = false; this.day = day; this.since = back && !shared ? { ...this.ctx.meta, ...back.past } : day ? blank(this.ctx.meta, this.ctx.kit.meta.freshMeta()) : null; this.fallen = this.telling = false; const { ctx, g } = this, { kit, hero } = ctx, from = inherit(); if (weapon) from.weapon = weapon; if (wear) from.wear = wear;
    this.co.clear(); this.waking = this.asleep = false; ctx.stage.hide = true; this.first.end(); kit.feel.reset?.(); g.paused = 0; g.haste = 1; this.state = 'waiting'; ctx.director.leave(); this.setLid(1);
    hero.look = back?.look ? { ...back.look } : { ...somebody(makeRng(salt ? hash(seed, 79, salt) : hash(seed, 79))), ...from.wear };                    // somebody else, every time
    const start = depart || (!weapon && !kind && step === 1), go = () => this.begin(from, { seed, step, kind, biome, start }), wait = kit.clothes?.(hero.look); return wait ? wait.then(go, go) : go();           // a garment that got lost on the way does not keep him from living
  }
  // The way of this life. more: what somebody has asked for on it (graces.js).
  draws(more = {}) { return this.ctx.kit.planRun(this.seed, this.world, { start: this.starts, trader: this.trader.sure, dealer: this.dealer.sure, meet: this.meets.sure, ...more }); }
  begin(from, { seed, step, kind, biome, start }) {
    const { ctx, g } = this, { kit, hero, relics, growth, things, stage } = ctx;
    this.seed = seed; this.rng = makeRng(this.salt ? hash(seed, 77, this.salt) : hash(seed, 77)); ctx.rng = makeRng(this.salt ? hash(seed, 78, this.salt) : hash(seed, 78));
    this.offered.clear(); this.told = this.eyeDone = this.eyeOpen = false; this.looked = 0; this.curse = null; this.kills = 0; this.goal = null; this.score = null; this.tally.reset();
    this.lines.busy = 0;
    hero.weapon = from.weapon; g.spawnHero(); ctx.wounds.reset(); relics.reset(); growth.reset(from); things.reset(from); ctx.magic.reset(); ctx.mind.reset(seed); hero.manner?.reset();
    stage.decals.clear?.(); stage.lights.dark = stage.lights.shut = 0; stage.lights.exposure = 1; stage.eye.close(); stage.post.dying = 0; stage.post.desat = 0; stage.post.grey = 0; stage.post.ink = 0; this.alone = false;
    stage.gaze.revive?.(1);
    this.look(null); this.setLid(1); this.air(0);
    this.trader.reset(); this.dealer.reset(); this.casket.reset(); this.crown.reset(); this.pack.reset(); this.volley.reset(); this.wrath.reset(); this.standard.reset(); this.quests.reset(); this.digger.reset(); this.meets.reset(); this.boons.reset(); this.strokes.reset(); this.tether.reset(); this.ledge.reset(); this.lake.reset(seed); this.hound.reset(); this.faithful.leaves(); this.oaths.reset(); this.graces.reset(); this.leaves.counts(); this.behind.reset(); this.fires.reset(); this.brew.reset(); this.starts = start; this.plan = this.draws(); this.regard.reset(step); this.omens.reset(); this.views.reset(seed); this.threshold.reset(); this.hunt.reset(seed); this.rift.reset(seed);
    this.firstLife = kit.meta.isFirstRun(ctx.meta); const { settings, hints, ...past } = this.world; this.past = plain(past); const { back } = this;
    const at = back ? back.door.node : this.nodeAt(step, kind, biome), node = back ? at : this.ledge.sure ? this.ledge.node(at) : this.lake.sure ? this.lake.node(at) : this.shows(at);
    const go = () => { if (back) this.returns(back); else { this.build(node); this.hidden = hide(this); } this.state = 'ready'; }, wait = kit.need?.(kit.generateZone(node, this.world), back ? [...back.door.followers, ...(back.door.theirs.hunt?.pack || [])].map((f) => f.type) : []);
    if (wait) return wait.then(go);
    go(); return null;
  }
  async prepareAsync(o) { await this.prepare(o); }
  // He had left without meaning to. back: { door, now, his, look } of kept.js. Alone he comes in by the entrance once more; with the others he is where he was, if they are still there.
  returns(back) {
    const { door, now } = back, { hero, relics } = this.ctx; setHis(this, back.his); setTheirs(this, door.theirs); this.graces.plans(); this.oaths.darkens(this.plan); this.told = true; this.build(door.node, door.followers);
    this.hidden = door.first && !this.shared ? hide(this) : null; if (now.here) { this.marks.owns(now.own); hero.place(now.x, now.z, now.yaw); this.g.aim(hero.x, hero.z); } hero.light = Math.min(relics.maxLight, back.light);
  }
  // The life he had left. k: what is kept of it.   alone: nobody is there any more, or there never was anybody.
  comesBack(k) { this.joined({ ...k.asked, seed: k.seed, salt: k.salt, meta: k.past, life: k.life, own: k.own, alone: !k.shared, back: { door: k.door, now: k.now, his: k.door.his, look: k.door.his.look, light: lightOf(k, false) } }); this.owes = !!k.sill; }

  // The first place that is about this hard (testers can ask for a kind or a country the plan did not choose there).
  nodeAt(step, kind = null, biome = null) {
    const [land, scene] = (this.at || '').split('_'), part = Object.values(QUESTS).filter((q) => q.land === land).flatMap((q) => q.parts).find((p) => p.scene === scene), its = part ? [part.kind] : SCENES[land]?.[scene]?.kinds.filter((k) => k !== 'depart'), one = !!its?.length; if (one) { biome = land; if (!its.includes(kind)) kind = its[0]; }      // one place among all of them, by its name
    const fire = land === 'feu' && LANDS.find((l) => campNames(l).includes(scene)); if (fire) { biome = fire; kind = 'feu'; }                               // and one fire, by the name of who sat there
    if (kind === 'fin') return this.plan.steps.at(-1)[0]; const all = this.plan.steps.flat(), near = Math.min(...all.map((q) => Math.abs(q.step - step))), list = all.filter((q) => Math.abs(q.step - step) === near), { sure } = this.meets, fit = (q) => (!kind || q.kind === kind) && (!biome || q.biome === biome), own = (q) => fit(q) && (!sure || !kind || suits(q, sure));
    const n = list.find(own) || list.find(fit) || list.find((q) => q.kind !== 'depart') || list[0]; if (own(n) && !this.foe && !this.sign && !this.rare && !one && !fire) return n;
    const q = { ...n, kind: kind || n.kind, biome: biome || (kind === 'boss' ? 'cour' : kind === 'depart' ? 'foret' : n.biome), scene: one ? scene : null, budget: undefined, rare: undefined, trader: /feu|solitude/.test(kind || n.kind) && (this.dealer.sure ? BURNT : this.trader.sure), id: n.id + '*' }, [rare, deep] = (this.rare || '').split('.'), event = PLACES[rare];
    if (rare === 'donjon') { const [, , skin = 'tombeau', size = 'moyen', vault] = this.rare.split('.'); for (const k of ['trader', 'precedent', 'knight', 'meet', 'sign']) delete q[k]; return Object.assign(q, { rare, dungeon: { skin, size, floors: SIZES[size].floors, vault: !!vault }, deep: +deep || 1, biome: SKINS[skin], kind: 'embuscade', scene: skin, odd: 0, budget: 0, exits: q.exits.slice(0, 1) }); }
    if (event) { for (const k of ['trader', 'precedent', 'knight', 'meet', 'sign']) delete q[k]; return Object.assign(q, deep && { deep: +deep }, { rare, biome: (deep && event.under) || event.land, kind: event.kind, scene: event.scene, odd: 0, budget: 0 }); }
    if (fire) q.camp = scene; if (one) { for (const k of ['meet', 'sign']) delete q[k]; if (part?.meet) { q.meet = part.meet; for (const k of ['trader', 'precedent', 'knight']) delete q[k]; return Object.assign(q, { quest: { id: '', part: 0 }, exits: q.exits.slice(0, 1) }); } if (!sceneNames(land, kind, q.exits?.length).includes(scene)) q.exits = q.exits.slice(0, 1); }
    if (sure || this.foe || one) for (const k of ['trader', 'precedent', 'knight']) delete q[k]; if (sure || q.meet) q.meet = suits(q, sure) ? sure : undefined; if (this.foe) q.foe = this.foe; if (this.foe === 'chevalier') { Object.assign(q, { knight: true, kind: 'solitude', biome: 'ruines', scene: 'colonnade' }); delete q.meet; delete q.sign; } else delete q.knight; if (this.sign) { delete q.meet; delete q.precedent; q.sign = shown(q, this.sign) ? this.sign : undefined; if (q.sign === 'fresque' && q.biome === 'ruines' && this.leaves.has('oeil')) q.whole = true; } return q;                     // whom a tester wants to see is there, and nobody else
  }

  // Whom a tester wants to see needs room: the first of these places where he has it.
  shows(n) { const { sure } = this.meets, mark = n.foe ? 'foe' : n.sign === 'fresque' && this.sign ? 'fresque' : sure && n.meet === sure ? 'meet' : null; if (!mark) return n; for (let i = 0; i < 16; i++) { const q = i ? { ...n, seed: hash(n.seed, i, 57) } : n; if (this.ctx.kit.generateZone(q, this.world).marks?.[mark]) return q; } return n; }

  // A new life: words first, then the light comes back.
  open() {
    const { ctx, g } = this, { hero } = ctx;
    if (this.state !== 'ready' || (ctx.ui.party && !ctx.ui.party.through(this))) return;
    if (this.day && this.hidden && !this.told && !this.back) { this.told = this.telling = true; this.co.run(this.days()); return; }
    if (this.tells && this.hidden && !this.told) { this.told = this.telling = true; this.co.run(this.before()); return; }
    if (this.telling) return;
    const { back } = this; this.state = 'place'; this.playing = !this.hidden; this.started = g.time;
    if (!back) { if (!this.day) g.remember(ctx.kit.meta.startRun); this.walked(); ctx.bus.emit('life', {}); } this.writes();
    this.ambience(1.6); ctx.audio.theme?.(null, { fade: 7 }); ctx.ui.reveal?.();
    this.co.run(this.wake());
    const fell = this.fell && Math.max(1, ctx.meta.depth); this.fell = false; if (fell && !(this.hidden && this.told && !back)) this.lines.begins(fell);       // it is not quite the same night any more
    if (this.hidden) this.co.run(this.comes(this.hidden, fell)); else { if (back?.now.here) { hero.dons(); this.preload(); } else this.arrive(); this.teach(); }
    if (this.sent) { const [exit, sent] = this.sent; this.sent = null; this.leave(exit, sent); }                   // they have gone on while he was coming back
  }
  // What happened, before him (ui/tale.js). It is told once: whoever begins again is somebody else, in the same world. tells: false for whoever comes to look at one place only.
  *before() {
    const { heard, graces, ctx } = this, { ui } = ctx; if (this.dawning) ui.dawns?.(this.dawning); const says = (n, sure) => graces.says(n, sure); this.heard = true; if (!this.offers) says(0, true); if (!this.fell) yield ui.tale(heard); const some = this.lying(), who = some.length > 1 ? yield ui.sleepers(some, { last: lastOf(ctx.profile), profile: ctx.profile, anew: () => this.lying() }) : null, { offers } = this;          // what she holds is counted after he has chosen: he may have spent some of it there
    // Then the White Lady, for the one he has chosen. Whoever has been asked to come takes no more than the one who has begun.
    const { limit } = graces, none = !offers || (limit?.sure && !limit.n && !offers.oaths.length), deal = none ? null : yield ui.wishes({ ...offers, limit: () => graces.limit, leads: graces.leads, told: (n) => says(n, false) }); says(costs(deal?.graces || []), true);
    if (who || deal || this.ctx.profile) this.becomes(who?.id, deal?.sworn, deal?.graces); yield* this.dawns(); this.telling = false; this.open();
  }
  // Then he is asleep, and somebody comes: once for each of the places where a life begins, whoever he is. Whoever has seen her there only finds her light.
  get dawning() { const { build, meta } = this.ctx, where = `${build.biome}_${build.scene}`; return this.hidden && (this.dawned || meta.road?.lives[HERS + where] === undefined) ? where : null; }          // dawned: a tester wants to see her again (?dawn)
  *dawns() { const { ctx: { ui, kit }, dawning: where } = this; if (where && (yield ui.dawn?.(where)) && !this.dawned) this.g.remember(kit.meta.keeps, HERS + where); }
  *days() { this.becomes(whoOf(this.day)); this.counts(); yield* this.dawns(); this.telling = false; this.open(); }
  // What there is of it so far is written down as he goes: whoever leaves it has had his try.
  counts(won = false, over = won) { const { ctx: { profile, ui } } = this; if (!this.day || !profile) return; profile.tries(this.day, { m: this.tally.walked, n: this.kills, p: this.node?.place, won }); profile.save(); ui.roads?.tells(this.day, { m: this.tally.walked, n: this.kills, over }); }
  // What the White Lady can be asked tonight (src/ui/graces.js). null: he has never fallen, or there is nothing he could take and nothing he could swear.
  get offers() {
    const { profile, net } = this.ctx, o = offers(profile, !net?.busy); return o && (o.oaths.length || o.all.some((q) => q.open && GRACES[q.id].price <= o.bank)) ? o : null;
  }
  // All those he can be, and those who still sleep: { id, at, up, near } (src/data/survivors.js), and what each of them has. Whoever has nothing of his own has what is in the chest already.
  lying() {
    const { ctx } = this, { first } = this.marks; if (!first || !ctx.profile) return []; const lays = (l) => Object.fromEntries(l.filter((t) => t.kind === 'weapon' || t.kind === 'wear').map((t) => [t.kind === 'weapon' ? 'held' : this.marks.on(t), t]));
    return ALL.map((id) => ({ id, up: awakes(ctx.profile, id), near: near(ctx.profile, id), at: { who: id, ...lays(belongings(makeRng(hash(this.seed, 911, this.salt || 0)), id) || first.items) } }));
  }
  // He is that one, from his first breath on. Nothing of it is left when he dies.
  becomes(id, sworn = [], graces = []) {
    this.graces.takes(graces); this.oaths.swears(sworn);
    const { ctx } = this, { growth, hero, relics, magic, profile } = ctx; growth.who = SURVIVORS[id]?.gives || SURVIVORS[id]?.arm ? id : null; growth.bears(this.day || this.tried ? {} : ranks(profile, growth.who || FIRST)); this.boons.luck = Math.max(this.boons.luck, growth.m.luck); hero.light = relics.maxLight; const { self } = growth; if (self.look) { hero.look = somebodyElse(hero.look, id, self.look); if (hero.body) hero.dons(); } this.marks.packs(); this.marks.betters(); for (const k of self.knows || []) magic.learn(k);
    if (growth.self.spell) { const r = makeRng(hash(this.seed, 89, this.salt || 0)), all = Object.keys(SPELLS), had = all.filter((k) => profile?.knows('spells.' + k)); magic.learn(r.pick(had.length ? had : all)); ctx.mind.rests(); }
    if (growth.stigma('second')) { const r = makeRng(hash(this.seed, 97, this.salt || 0)), free = Object.keys(SPELLS).filter((k) => !magic.knows(k)), had = free.filter((k) => profile?.knows('spells.' + k)); magic.learn(r.pick(had.length ? had : free)); ctx.mind.rests(); }
    this.graces.gives(); this.door.his = his(this); this.door.theirs = theirs(this);
  }
  // He was hidden. He comes out, and then he is ours.
  *comes(way, fell) { this.hidden = null; if (this.told && !this.back) this.co.run(wakes(this, () => this.lines.begins(fell || 0))); this.waking = true; this.lines.enter(this.ctx.build); this.preload(); yield* rise(this, way); this.waking = false; this.release(); this.teach(); }
  teach() { if (this.firstLife || !this.ctx.meta.hints.dodge) this.first.begin(); }

  // A place, from the plan to the ground under the feet.
  build(node, followers = []) {
    const { ctx, g } = this, { kit, stage, hero, director } = ctx;
    if (node.precedent && !node.again && !this.shared && kit.meta.inherited(ctx.meta) && bodies(ctx.meta).some((q) => q.n === node.precedent.n)) node = { ...node, precedent: undefined };          // this life has had its share (meta.js): he waits for the next one
    const { again } = node, first = !this.door && (!this.back || this.back.door.first);
    if (!first) { const way = [node.seed ?? 0, this.salt || 0]; this.rng = makeRng(hash(this.seed, 77, ...way)); ctx.rng = makeRng(hash(this.seed, 78, ...way)); }          // whoever comes back to this place finds the same one
    this.door = { node: plain(node), followers: plain(node.rare ? [] : followers), theirs: theirs(this), his: his(this), first }; this.node = ctx.node = node; this.step = node.step; this.leaving = false; this.tally.moved();
    const b = ctx.build = kit.generateZone(this.casket.wants(node), this.world), net = ctx.net;
    if (node.rare) { followers = []; if (!node.dungeon) this.keeps('place.' + node.rare); if (node.opens) this.keeps('first'); } else if (this.curse && !again) { this.haunt(b); this.curse = null; }          // that place is an event by itself: what was after him waits for the next one
    if (again) { b.spawns = again.spawns.map((s) => ({ ...s })); b.crowd = again.crowd; if (net) net.forced = again.crowd; }
    ctx.world = kit.makeWorld(b); ctx.flow = new kit.Flow(ctx.world); const from = (this.from = again?.at ? mouth(ctx, b, again.at) : b.entry);
    kit.phys.clear?.();
    kit.phys.setWorld(ctx.world); net?.enter(b);
    const at = net?.busy && b.kind !== 'depart' ? net.door(from) : from; hero.place(at.x, at.z, from.yaw);
    this.look(null); g.aim(hero.x, hero.z);                                    // whatever he was looking at has stayed behind
    stage.build(b); this.cover = covers(this);
    g.juice.lead(0, true);
    ctx.relics.onZone(); ctx.growth.onZone(!!again); ctx.magic.onZone(); ctx.mind.onZone(); hero.safe = 0.6; this.graces.enter(node.place > 1 && !again);
    this.edges.enter(); this.marks.enter(b, node); this.fires.enter(); this.trader.enter(b, node); this.dealer.enter(b, node); this.meets.passes(b); this.meets.enter(b, node);
    director.enter(b, followers); this.boons.enter(b); this.omens.enter(b); this.blaze.enter(b); this.wind.enter(b); this.nave.enter(b); this.bell.enter(b); this.haul.enter(b); this.irons.enter(b); this.crown.enter(b); this.plateau.enter(b); this.tracks.enter(b); this.vigil.enter(b); this.cage.enter(b); this.duel.enter(b); this.brawl.enter(b); this.heap.enter(b); this.former.enter(b); this.volley.enter(b); this.wrath.enter(); this.standard.enter(b); this.quests.enter(b); this.pack.enter(b); this.tree.enter(b); this.behind.enter(b); this.digger.enter(b); this.sleepers.enter(b); this.dungeon.enter(b); this.bridge.enter(b); this.winch.enter(b); this.above.enter(b); this.absent.enter(b); this.ring.enter(b); this.traps.enter(b); this.proud.enter(b); this.threshold.enter(b); this.echoes.enter(b); this.distant.enter(b); this.gloom.enter(b); this.trail.enter(b); this.ledge.enter(b); this.portcullis.enter(b); this.scribe.enter(b); this.gate.enter(b); this.hall.enter(b); this.lake.enter(b); this.casket.enter(b); this.tomb.enter(b); this.strokes.enter(b); this.tether.enter(b); this.views.enter(b); this.hunt.enter(b); this.rift.enter(b); this.circle.enter(b); this.hound.enter(b); this.faithful.enter(b); this.leaves.enter(b, node);
    if (again) tells(this, again);
    this.fought = director.alive > 0; this.t = 0; this.eyeAt = this.eyeDone || net?.busy || node.rare ? 1e9 : 6 + this.rng.next() * 9; this.eyeRoll = this.rng.next(); if (!EYE.on) this.eyeAt = 1e9;          // drawn all the same: what comes after it in this life does not change
    ctx.bus.emit('zone', { build: b, node }); net?.entered();
  }

  // What he would come back to is written down (kept.js). shelf: where; a life that somebody tries has none.
  writes() { this.page = EVERY; this.counts(); if (!this.shelf || this.leaving) return; const k = kept(this); if (k) this.shelf.write(k); else if (this.state === 'place') this.shelf.clear(); }
  // One place more on his way. A life that somebody tries by its address does not count, and the road of the day leaves nothing in his world.
  get tried() { const { step, kind, weapon } = this.asked || {}; return step > 1 || !!kind || !!weapon || !!this.day; }
  // Something rare has come, and stays away for many lives (src/data/seldom.js).
  keeps(key) { if (!this.tried) this.g.remember(this.ctx.kit.meta.keeps, key); }
  walked() { if (!this.tried) this.g.remember(this.ctx.kit.meta.walks, !!this.meets.who && !!this.meets.at); }
  arrive() {
    const { hero, build } = this.ctx, e = this.from;
    hero.auto = { x: e.x + Math.sin(e.yaw) * 1.3, z: e.z + Math.cos(e.yaw) * 1.3, speed: 1.7 };
    this.lines.enter(build);
    hero.dons(); this.preload();
  }
  // What the next places need arrives while one walks.
  preload() { try { this.fetches(); } catch (e) { console.error('[run]', e); } }        // it is only for later: whatever goes wrong there must not touch this place
  fetches() { const { ctx, plan } = this, i = Math.max(0, plan.steps.findIndex((l) => l.some((n) => n.id === ctx.node.id))); ctx.kit.ahead?.({ level: this.regard.level, next: plan.steps.slice(i, i + 4).flat(), worn: new Set([ctx.hero, ...ctx.enemies].map((w) => { const g = w.body?.mesh?.geometry; return g?.userData.of || g; })) }); }

  ambience(fade = 1.2) {
    const { audio, build, node } = this.ctx, amb = (this.amb = airOf({ ...node, biome: build.biome }));
    this.loud = build.kind === 'feu' ? 0.45 : 0.9; audio.loop(amb, { gain: this.loud, fade }); const f = build.lights?.some((l) => l.kind === 'camp'); if (f) audio.loop('fire', { gain: 0.35, fade: 2 }); else audio.stop('fire', { fade: 0.6 });
  }

  // Who comes when the void has looked back from the wrong side.
  haunt(b) {
    const { hero } = this.ctx, lane = b.lanes?.[0], e = b.entry; let x = b.marks?.loot?.x ?? e.x, z = b.marks?.loot?.z ?? (b.bounds.minZ + b.bounds.maxZ) / 2;
    if (lane?.length) { const p = lane[Math.floor(lane.length * 0.55)]; x = p[0]; z = p[1]; }
    const deep = this.step >= 5, type = deep ? 'abomination' : 'precedent';
    if (b.spawns.some((s) => s.type === type)) return;
    b.spawns.push({ type, x, z, yaw: Math.PI, group: 99, trigger: 'sight', weapon: null, ...(deep ? {} : { weapon: hero.weapon, look: hero.look, manner: hero.manner?.sum() || null, second: hero.second, own: true }) });       // it is you, as you are now
  }

  // ---- from one place to the next --------------------------------------------------------------------------------------
  leave(exit, sent = null) {
    if (sent && this.state === 'ready') { this.sent = [exit, sent]; return; }
    if (this.leaving || this.state !== 'place') return; if (!sent && this.stops(exit)) { this.waitsThere(exit); return; } this.spends();
    this.leaving = true; this.playing = false; this.crown.leaves();
    const { hero } = this.ctx; if (sent) { this.breaks(); this.ctx.ui.close?.(); hero.gaze = null; if (hero.alive) hero.body.anim.pose(null); }     // the others are going: whatever he was looking at stays here
    hero.safe = 2;
    hero.auto = { x: hero.x + Math.sin(hero.yaw) * 3, z: hero.z + Math.cos(hero.yaw) * 3, speed: hero.pace };
    this.co.run(this.pass(exit, sent));
  }
  // The end of what is free (src/game/shop.js): the way out of the nave where the dead knight is, whether he lies there or not. What goes down from there and comes up again is still the same place.
  stops(exit) {
    if (!this.ctx.ui.shop?.shut || exit.trail || this.node.up) return false; const last = this.plan.steps.find((l) => l.some((n) => n.knight)); return !last || this.node.place >= last[0].place;
  }
  // He is asked there, once. What he has lived is written down meanwhile, for a phone that closes the game while he pays: then it goes on by itself the next time. Whoever does not buy it has ended that life: the first screen, or another one at once (Karl).
  waitsThere(exit) {
    const { hero } = this.ctx; this.leaving = true; this.playing = false; this.crown.leaves(); hero.safe = 1e9; this.co.run(this.sold(exit));
  }
  *sold(exit) {
    const { ui, hero } = this.ctx, way = this.onward(exit); this.hunt.pack = way.pack; this.hunt.near = way.near; ui.sill?.write(waiting(this, way)); this.first.hide(); this.pause(); const how = yield ui.sells();
    if (how === 'bought') { this.g.paused = 0; hero.safe = 2; hero.auto = { x: hero.x + Math.sin(hero.yaw) * 3, z: hero.z + Math.cos(hero.yaw) * 3, speed: hero.pace }; this.co.run(this.pass(exit, way)); this.owes = true; return; }
    if (!ui.shop.pays) ui.sill?.clear(); this.setLid(1); this.state = 'left'; this.co.run(this.goes(null, how === 'again'));
  }
  // The life that waited has been taken up again, and has gone on from there, or ended.
  spends() { if (this.owes) { this.owes = false; this.ctx.ui.sill?.clear(); } }
  // Who follows, what hunts, and the place behind this edge.
  onward(exit) {
    const { kit, director } = this.ctx; this.hunt.follow(); const followers = director.followers || [], chased = followers.length > 0 || this.hunt.pack.length > 0, meant = kit.ripe(kit.nextNode(this.plan, exit) || this.nodeAt(this.step + 1, exit.next), this.regard.level); if (exit.trail || this.node.up) return { followers: [], next: exit.trail ? this.dungeon.goes(meant, exit) : this.dungeon.leaves(), pack: this.hunt.pack, near: this.hunt.near };
    const next = this.ledge.after(this.quests.wants(this.meets.locks(meant)), chased); return { followers, next: next.rare ? next : this.lake.after(next, chased), pack: this.hunt.pack, near: this.hunt.near };
  }
  // sent: the same, already decided for all of them (src/net/net.js).
  *pass(exit, sent) {
    const { ctx, g } = this, { director, kit } = ctx, from = ctx.build?.biome;
    this.lines.busy = 0; ctx.ui.whisper(null); this.first.hide(); this.turn = this.rng.next();
    for (const [name, o] of Object.entries(GOES)) ctx.audio.stuff?.(name, o);
    yield* tween(INTO, (k) => this.air(k));
    const { followers, next, pack, near } = sent || this.onward(exit); this.hunt.pack = pack; this.hunt.near = near;
    director.leave(); if (this.fallen) this.stands();
    g.remember(ctx.kit.meta.reachStep, next.step);
    const wait = kit.need?.(kit.generateZone(next, this.world), [...(this.curse && next.step >= 5 ? ['abomination'] : []), ...this.quests.brings]); let to = next;
    if (wait) {                                                               // a slow network: one simply walks a little longer, and never for ever
      let here = false; wait.then(() => { here = true; }, (e) => { console.error('[run]', e); }); const late = () => { let t = 0; return (dt) => here || (t += dt) > LATE; };
      yield late(); while (!here && !(to = sent ? null : this.meanwhile(next, from))) { to = next; yield late(); } if (here) to = next;
    }
    this.build(to, followers); this.air(1);
    yield REST;                                                               // the first picture of a place is the slowest: nobody sees it
    yield* this.threshold.opens();
    this.state = 'place'; this.playing = true;
    this.co.run(this.clears());                                               // by itself, and first of all: whatever goes wrong when he arrives, he sees where he is
    if (!to.again) this.walked();
    this.ambience();
    this.arrive();
  }
  *clears() { yield* tween(OUT, (k) => this.air(1 - k)); }
  // The next place does not come. A quiet one, made only of what is here already, and the way out of it leads to the one that was missing. null: there is none.
  meanwhile(next, from) {
    const { kit } = this.ctx, id = next.id.replace('*', ''), { trader, meet, sign, precedent, knight, foe, watcher, rare, opens, scene, ...q } = next;
    for (const biome of new Set([from, 'foret'])) for (let i = 0; biome !== 'cour' && i < 6; i++) {
      const n = { ...q, id: id + '*', biome, kind: 'silence', scene: null, seed: hash(next.seed, i, 91), exits: [{ side: 'only', next: next.kind, to: id }], odd: 0, budget: 0 };
      if (!kit.need(kit.generateZone(n, this.world))) return n;
    }
    return null;
  }

  // ---- every picture ---------------------------------------------------------------------------------------------------
  update(real, sim) {
    const { hero, build, director, ui, net } = this.ctx, all = net?.scene;
    if (!all?.on || all.mine) this.co.update(real); if (all?.on && !ui.busy) return;          // what he was doing waits until all of them have seen it
    this.watch(real); this.ctx.mind.update(real); this.rift.update(real); this.trader.update(real); this.dealer.update(real); this.meets.update(real); this.casket.update(real); this.hound.update(sim); this.faithful.update(sim); this.graces.update(sim); this.fires.update(real); this.brew.update(); this.tomb.update(); this.strokes.update(); this.tether.update(); this.omens.update(real, sim); this.blaze.update(sim); this.wind.update(); this.nave.update(); this.bell.update(sim); this.haul.update(sim); this.irons.update(sim); this.crown.update(); this.plateau.update(real); this.vigil.update(real); this.duel.update(sim); this.brawl.update(sim); this.heap.update(sim); this.former.update(sim); this.volley.update(sim); this.wrath.update(sim); this.standard.update(sim); this.quests.update(sim); this.pack.update(); this.behind.update(sim); this.digger.update(sim); this.bridge.update(sim); this.winch.update(sim); this.above.update(sim); this.absent.update(sim); this.ring.update(sim); this.traps.update(sim); this.proud.update(sim); this.echoes.update(real); this.distant.update(real); this.gloom.update(sim); this.trail.update(sim); this.ledge.update(); this.portcullis.update(sim); this.scribe.update(sim); this.gate.update(sim); this.hall.update(sim); this.lake.update(sim); this.views.update(real);
    if (this.state !== 'place' || !build) return;
    if ((this.page = (this.page ?? EVERY) - real) <= 0) this.writes();
    if (sim > 0 && !this.leaving && this.ctx.net?.busy && (this.playing || this.fallen)) this.ctx.net.leave(sim, build);
    this.lines.update(real); this.first.update(real);
    if (!hero.alive) return;
    this.hunt.show(real); if (sim > 0) this.tally.step(sim);
    if (sim > 0 && (this.playing || (this.fires.sat && this.ctx.net?.busy))) { this.t += sim; this.regard.step(sim); this.boons.step(sim); this.hunt.step(sim); }        // while he sits by a fire the night only waits for him when he is alone
    this.edges.update(sim);
    if (this.playing && sim > 0) {
      this.marks.update(sim); this.lines.look(hero, director.engaged === 0); if (!this.node.rare) this.ctx.mind.haunts(sim);
      if (this.playing && !this.ctx.net?.busy && !this.duel.on && !this.portcullis.shut) for (const x of build.exits) if (out(x, hero.x, hero.z)) { this.leave(x); break; }
      if (this.t > this.eyeAt && !this.eyeDone && mayOpen(this)) { if (this.eyeRoll < 0.35) this.script(openEye(this)); else this.eyeAt = 1e9; }
    }
    if (build.kind === 'boss' && !this.node.end && !this.met && director.engaged > 0 && this.lines.busy <= 0) { this.met = true; this.lines.say(ENDING.kneel, 2.8, 'low', 4); }
  }

  // A script that breaks must not take the thumb with it: when nobody tells anything any more and the hand was never given back, give it back.
  watch(real) {
    const lost = !this.fallen && !this.co.busy && !this.ctx.ui.busy && (this.state === 'place' ? !this.playing || (this.veil > 0 && !this.leaving) : this.state === 'dead' || this.state === 'over');
    this.orphan = lost ? (this.orphan || 0) + real : 0;
    if (this.orphan < 2) return;
    this.orphan = 0; console.warn('[run] a script was lost in', this.state);
    if (this.state !== 'place' || this.leaving) { this.rescue(); return; }
    const { hero, stage } = this.ctx; this.g.paused = 0; hero.gaze = null; hero.body.anim.pose(null); stage.lights.dark = 0; this.look(null); this.setLid(0); this.air(0); this.release();
  }
  // Rather a new night than a dead picture.
  rescue() { this.co.clear(); this.ctx.ui.close?.(); this.ctx.ui.whisper(null); const wait = this.prepare(); this.co.run(this.again(wait)); }

  onInput(e) { this.tapped = true; this.fires.hears(e); if (this.waking || (this.state === 'dead' && e.type !== 'any')) this.hurry = true; if (e.type === 'cast' && (this.took || !this.ctx.magic.which(null))) e.type = 'tap'; if (e.type === 'tap') this.took = !!(this.ctx.ui.chat?.touch(e.px, e.py) || this.ctx.ui.powers?.touch(e.px, e.py) || this.ctx.ui.quick?.touch(e.px, e.py) || this.ctx.ui.reaches?.(e.px, e.py) || this.marks.touch(e)); }      // two touches on something there is to take are two touches

  cleared() { this.marks.cleared(); this.rift.cleared(); this.score = null; }

  killed(e) {
    const type = e.target.type;
    this.kills++; this.regard.add(DEAD); this.boons.lays(); if (e.attacker === this.ctx.hero) this.marks.leaves(e);
    if (this.guards(e.target)) { this.over(e.target); return; }
    if (type === 'precedent') this.putDown(e.target);
  }

  // Those who wait at the end of a stretch, in the court (GUARDS, src/world/plan.js). When none of them is left the gate behind them goes up (portcullis.js) and the way goes on; behind the last ones there is only the Eye.
  guards(e) { return this.node?.kind === 'boss' && (e.type === 'noble' || e.type === 'gardienne'); }
  over(noble) { if (this.ctx.enemies.some((e) => e.alive && this.guards(e))) return; if (this.fallen) this.raised(LIGHT); if (this.state === 'place' && !this.ctx.build.exits.length) this.script(this.victory(noble)); }

  // Somebody one has been. One thing of his is there to be taken back, unless it is what he has been fought for (keepsake, former.js), and nobody will meet him any more. One that was only your reflection, the black takes back.
  putDown(t) {
    if (t.spawn.own) { this.g.juice.swallow(t); return; } const p = this.node.precedent;
    const had = this.former.left(t); this.forgets(p); if (had && !had.length) { this.marks.unseats(); this.marks.searched.add(t); return; }
    if (p) this.ctx.bus.emit('deed', { of: 'heir', id: p.t }); const one = p && (had ? { ...p, on: had, bag: [], coins: 0 } : keepsake(p, this.shared ? null : (id) => this.ctx.things.has(id))); if (one && !one.bag.length) this.marks.unseats();
    this.marks.spoils(t, one || { on: [t.spawn.weapon, ...ON.map((k) => t.look?.[k])].filter((id) => id && GEAR[id]?.worth !== 0), black: t.look?.black ? [t.look.cape] : [] });
  }
  forgets(p) { if (!this.shared || this.shared.own) this.g.remember(this.ctx.kit.meta.forgetLast, p?.n); }

  // ---- the black page --------------------------------------------------------------------------------------------------
  // He looks. Something that has not seen him the first time finds him more easily the second one, and every look is one more that it owes him. m: the page (marks.js)
  gaze(m) {
    const p = m.page; if (p.spent) return 'spent'; this.looked++; this.regard.add(SEEN);
    if (this.rng.chance(p.tries++ ? 0.9 : 0.72)) { p.spent = true; return 'won'; }
    this.curse = true; this.ctx.mind.looked(); return 'lost';
  }

  // ---- death -----------------------------------------------------------------------------------------------------------
  death() {
    if (this.state === 'dead') return; if (!this.fallen && this.state === 'place' && this.ctx.net?.hope) { this.falls(); return; }
    const { ctx, g } = this, { hero, kit, stage, audio } = ctx, was = this.fallen; this.fallen = false;
    this.state = 'dead'; this.playing = false; this.hurry = false; this.shelf?.clear(); this.spends();
    hero.spoil(); hero.alive = false; hero.phase = 'down'; hero.light = 0;
    // first of all, what must not be lost
    const n = this.node, at = { biome: n.biome, kind: n.kind, scene: n.scene || ctx.build.scene, seed: n.seed, ways: n.exits?.length || 1, ...(n.wide && { wide: true }), ...(n.below && { below: n.below }), x: hero.x, z: hero.z };
    this.counts(false, true); if (!this.day) ctx.meta = kit.meta.recordDeath(ctx.meta, { ...bequeath(ctx), step: this.step, place: n.place, at, t: Date.now(), dog: this.hound.mine, buried: this.boons.paid > 0, void: !this.boons.paid && (this.looked > 0 || ctx.things.taint > 0), kills: this.kills }); kit.meta.saveMeta(ctx.meta);
    const glow = this.graces.closes(); ctx.bus.emit('death', { step: this.step, kills: this.kills });
    this.breaks(); this.first.end(); this.lines.busy = 0;
    kit.feel.stop(0.13); kit.feel.slow(0.2, 1.3);
    audio.music(null, { fade: 0.5 }); this.score = null; audio.play('death', { gain: 1 }); audio.duck(0.85, 2.6);
    stage.gaze.die?.();
    const d = g.blow || { x: 0, y: 0, z: 0, px: hero.x, py: 1.2, pz: hero.z, power: 0.4 };
    hero.body.look?.(null); if (!was) hero.body.die({ x: d.x, y: d.y, z: d.z }, d.power, { x: d.px, y: d.py, z: d.pz });
    this.co.run(this.dying(glow));
  }
  // He is down, and he is not alone: nothing is over. He lies there and looks at the others, until one of them comes and stays beside him, or until there is nobody left.
  falls() {
    const { ctx, g } = this, { hero, stage, audio, feel } = ctx, d = g.blow || { x: 0, y: 0, z: 0, px: hero.x, py: 1.2, pz: hero.z, power: 0.4 }; this.fallen = true; this.playing = false; if (this.leaving) { g.paused = 0; this.look(null); } else this.breaks(); ctx.ui.close?.();
    hero.spoil(); hero.alive = false; hero.phase = 'down'; hero.light = 0; feel.stop(0.13); feel.slow(0.2, 1.1); audio.play('death', { gain: 0.8 }); hero.body.look?.(null); hero.body.die({ x: d.x, y: d.y, z: d.z }, d.power, { x: d.px, y: d.py, z: d.pz }); stage.post.desat = 0.55; this.lines.say(PARTY.fallen, 3.4, 'low', 6);
  }
  // On his feet again, with what the other one had to give, or carried as far as the next place.
  stands(light = LIGHT) {
    const { hero, stage } = this.ctx, { x, z } = hero.body, yaw = hero.yaw; this.fallen = false; this.g.spawnHero(); hero.place(x, z, yaw); hero.alive = true; hero.light = light; hero.safe = 1.6; stage.post.desat = 0; hero.steer.mag = 0; this.g.blow = null;
  }
  raised(light) { if (!this.fallen || this.leaving) return; this.stands(light); this.co.run(this.gathers()); }
  *gathers() { const { hero, audio } = this.ctx; audio.play('light_in', { gain: 0.8 }); hero.body.anim.pose('kneel'); yield 0.7; hero.body.anim.pose(null); yield 0.25; this.release(); }
  // How a life ends. Whatever killed him comes apart, and so do all the others: there is nobody there but him. The colours leave the place, from him outwards, and one goes up, away from him, while the ink closes over the picture (src/gfx/fx/post.js).
  // One line is left on the black, then what this life comes to, and two ways out. A touch makes it shorter.
  *dying(glow = 0) {
    const { ctx, day } = this, { ui, stage, hero, audio } = ctx, { post } = stage; let t = 0, how = null, over = false, gone = false, pale = null; const ease = (a, b) => smooth(clamp((t - a) / (b - a)));
    if (ctx.net) ui.whisper(null);        // nobody can raise him any more
    const goes = (dt) => {
      t += this.hurry ? dt * 3 : dt; post.grey = ease(...GREY); post.ink = clamp((t - INK[0]) / (INK[1] - INK[0])); this.zoom = lerp(1, FAR, ease(...RISE)); stage.lights.dark = 0.3 * post.grey; stage.lights.exposure = 1 + 0.35 * post.grey;
      if (!gone && t > PARTS) { gone = true; this.empties(); }
      if (!pale && t > GREY[0]) pale = stage.pale?.(hero.body.x, 1.5, hero.body.z + 0.5, { radius: 3.6, intensity: 2.4, quick: true, color: [0.8, 0.9, 1] });              // wherever he fell, one finds him
    };
    yield (dt) => { goes(dt); return t >= SPEAKS; };
    ui.death({ line: day ? null : this.epitaph(), walked: this.tally.walked, kills: this.kills, glow, woken: this.g.chronicle?.woken, day }).then((v) => { how = v; over = true; });
    yield (dt) => { goes(dt); return over; };
    yield* this.shut(0.32); pale?.remove();
    audio.stop('fire', { fade: 0.5 }); audio.muffle(0);
    const wait = this.prepare(); this.co.run(day ? this.ranks(day, wait) : this.again(how === 'title' ? ui.title({ ready: wait }) : wait));          // by the first screen, for whoever wants to stop there. prepare() has cleared what was running, this included: nothing may be waited for here
  }
  // They come apart, those who are near him first: black, then smoke, then not even that.
  empties() {
    const { ctx } = this, { hero, enemies, stage, audio, mind } = ctx, all = enemies.filter((e) => e.alive && e.body), far = (e) => Math.hypot(e.x - hero.x, e.z - hero.z);
    mind.next = Infinity; for (const e of mind.figures) mind.fades(e);          // and those he alone saw
    this.co.run((function* (run) {
      const l = all.sort((a, b) => far(a) - far(b)), back = []; run.frees = () => { for (const f of back) f(); }; let t = 0, i = 0; if (l.length) audio.play('whisper', { gain: 0.3, rate: 0.6 });
      yield (dt) => { t += dt; while (i < l.length && t >= Math.min(i * 0.09, 0.6)) { const e = l[i++], { x, z } = e.body; back.push(run.g.juice.takes(e.body, FADES)); stage.fx.dust({ x, y: 0.9, z }, 0.5, 7); stage.fx.dust({ x, y: 0.2, z }, 0.6, 5); } return i >= l.length; };
      yield FADES; run.alone = true;
    })(this));
  }
  // One of the lines, never the same twice in a row.
  epitaph() { const { ctx } = this, all = DEATH.lines, was = ctx.meta.said - 1, i = Math.floor(Math.random() * (was >= 0 ? all.length - 1 : all.length)), n = was >= 0 && i >= was ? i + 1 : i; this.g.remember((m) => ({ ...m, said: n + 1 })); return all[n]; }
  // The path of the day is over, however it ended: where he stands among all the others (ui/daily.js), then the first screen. day: null for any other life.
  *ranks(day, wait) { const { ui } = this.ctx; if (day) yield ui.ranks(day); yield* this.again(ui.title({ ready: wait })); }
  // The others are ready, or the first of them is: a new life, the same one for all of them, whatever this phone was showing.
  // It may still have been loading: then he has no title to go through (main.js), and the life waits for the stone to be gone (ui.stone).
  joined({ seed, meta, salt, life, own, alone = false, ...o }) {
    const { ui } = this.ctx, door = ui.screen?.begin ? ui.screen : null; this.co.clear(); if (door) door.begin(); else { ui.close?.(); ui.started = true; } ui.whisper(null); const wait = this.prepare({ ...o, seed, salt, shared: alone ? null : { ...this.ctx.meta, ...meta, own } }); this.life = life; this.co.run(this.again(Promise.all([wait, door ? door.white : ui.stone])));
  }
  // He has asked to stop, in what he carries (ui/pack.js). The others see him go, and he is in front of the title again, where he can go back to them (kept.js) or begin another life. Alone, that life is over.
  get party() { const { party } = this.ctx.ui; return party?.party || party || null; }
  quits() {
    if (this.state !== 'place' || this.leaving || !this.ctx.hero.alive) return false; this.counts(false, true); this.writes(); this.spends(); const k = this.shelf?.read() || null;
    this.breaks(); this.playing = false; this.state = 'left'; this.pause(); this.ctx.hero.safe = 1e9; this.party?.close(); this.co.run(this.goes(k)); return true;          // held: nothing of that place can touch him any more
  }
  *goes(k, anew = false) { const { audio } = this.ctx; this.first.end(); audio.music(null, { fade: 0.5 }); this.score = null; yield* this.shut(0.32); audio.stop('fire', { fade: 0.5 }); audio.muffle(0); const { day } = this, wait = this.prepare(); this.co.run(day ? this.ranks(day, wait) : anew ? this.again(wait) : this.stays(k, wait)); }          // anew: another life at once, without the first screen
  *stays(k, wait) {
    const { ui } = this.ctx, party = k?.party && this.party, how = yield ui.title({ ready: wait, kept: k && (() => { if (party) Promise.resolve(wait).then(() => party.returns(k)); return !!party; }) });
    if (how === 'back') { this.comesBack(k); return; }
    yield* this.again(how);
  }
  // shown: what the screen is busy with. The first screen may answer that he wants the road of the day (src/data/daily.js).
  *again(shown) {
    const how = shown?.then ? yield shown : shown; if (how?.sill) { this.comesBack(how.sill); return; } if (how?.day) { const wait = this.prepare({ seed: seedOf(how.day), day: how.day }); this.co.run(this.again(wait)); return; }          // prepare() has cleared what was running, this included
    if (this.state !== 'ready') yield () => this.state === 'ready'; this.open();
  }

  // ---- the end ---------------------------------------------------------------------------------------------------------
  // Nothing keeps Malthaus any more. He lays down his pen, gets up, and what he calls takes whoever has come that far. For everybody there, and nobody has a say in it.
  *victory(noble) {
    const { ctx } = this, { hero, stage, audio, ui, build, kit } = ctx, free = this.scribe.mayBeStopped(), at = build.marks?.scribe || build.marks?.medallion || { x: noble.x, z: noble.z }, dark = (to, d) => { const a = stage.lights.dark; return tween(d, (k) => { stage.lights.dark = lerp(a, to, k); }); };
    hero.safe = 1e9; this.state = 'over'; this.shelf?.clear();
    // first of all, what must not be lost
    ctx.meta = kit.meta.recordVictory(ctx.meta, { looked: true, kills: this.kills }); kit.meta.saveMeta(ctx.meta); this.counts(true); this.graces.closes(true); ctx.bus.emit('ending', {});
    audio.music(null, { fade: 0.2 }); audio.hush(1.6, 2.5); ctx.feel.slow(0.2, 1.5); ui.brings?.('malthaus');
    this.look(noble.x, noble.z, 0.6, 1.12);
    yield 2.6;
    if (hero.phase !== 'free') yield (dt) => hero.phase === 'free' || (hero.safe -= dt) < 1e9 - 2;
    if (free) { this.look(at.x, at.z, 1, 1.3); yield 1.8; yield ui.vision({ art: 'ecrit', boss: 'malthaus' }); ui.whisper(ENDING.writes, { dur: 3.6 }); yield 1.6; this.look(null); if (yield* this.scribe.waits()) { yield* this.stopped(at); return; } }
    this.hold(); ui.whisper(null); hero.gaze = Math.atan2(at.x - hero.x, at.z - hero.z); ui.close?.();
    this.look(at.x, at.z, 1, 1.45); yield 1.3;
    this.scribe.stops(); yield 1.1;
    this.scribe.rises(); audio.play('page_touch', { gain: 0.5, rate: 0.7 }); if (!free) ui.announce(LEAVES.sign, BOOK.people.malthaus.name, { low: 0.7 }); yield free ? 3.4 : 4.2;          // who he was: said once, over his painting or while he gets up
    // the warm light goes out behind him, and the black comes up to his hand
    const all = [hero, ...(ctx.net?.there || []).filter((a) => a.alive && a.body)], w = this.scribe.calls(all.map((a) => a.body)); audio.play('light_out', { gain: 0.9, rate: 0.7 }); audio.play('void_open', { gain: 1, rate: 0.8 }); audio.loop('void_pulse', { gain: 0.9, fade: 2 }); stage.cam.shake(0.05, 3);
    this.co.run(dark(0.5, 2.6)); yield* tween(3, (k) => { w.call = k; }); yield 0.35;
    this.scribe.casts(); audio.play('void_bolt', { gain: 1, rate: 0.75 }); stage.cam.shake(0.16, 1.2); ui.buzz?.([30, 40, 60]); yield 0.4;
    yield ui.vision({ art: 'malthaus', pace: 'reaches' });
    this.look(hero.x, hero.z, 1, 1.35); yield* tween(1.15, (k) => { w.runs = k; });
    // it has him: he can only go down on his knees
    hero.body.anim.pose('kneel'); audio.play('void_open', { gain: 1, rate: 0.6 }); stage.cam.shake(0.1, 2.4); yield 0.7;
    const back = all.map((a) => this.g.juice.takes(a.body, 1.5)); this.frees = () => { for (const f of back) f(); }; yield* tween(1.7, (k) => { w.shuts = k; stage.lights.dark = lerp(0.5, 0.8, k); }); yield 0.25;
    yield* this.shut(0.9); audio.stop('void_pulse', { fade: 1.6 }); yield 0.9;
    ui.whisper(ENDING.gone, { dur: 4.4, where: 'mid' }); yield 6.2;
    w.over = true; const { day } = this, wait = this.prepare(); this.fell = true; this.co.run(this.ranks(day, wait));          // the next night is a little deeper
  }

  // The other end. He has read all that there is to read (src/data/leaves.js), he has been here before, and he has cut off the hand that wrote. It goes on for a while without anybody. Then the old man lifts his head, and the night is not as dark as it was.
  *stopped(at) {
    const { ctx } = this, { hero, stage, audio, ui, kit } = ctx; this.hold(); ui.whisper(null); hero.gaze = Math.atan2(at.x - hero.x, at.z - hero.z);
    ctx.meta = { ...ctx.meta, depth: Math.max(0, ctx.meta.depth - 1) }; kit.meta.saveMeta(ctx.meta); ctx.bus.emit('deed', { of: 'hand' });          // this time it has not become any deeper
    yield 0.5; yield ui.vision({ art: 'tranche', pace: 'writes' });
    yield ui.vision({ art: 'leve', pace: 'dream' });
    this.look((at.x + hero.x) / 2, (at.z + hero.z) / 2, 1, 1.2); const was = stage.lights.dark; this.co.run(tween(5, (k) => { stage.lights.dark = lerp(was, CLEARS, smooth(k)); })); yield 4.6;
    yield ui.vision({ art: 'aube', pace: 'rise' }); yield* this.shut(1.6); yield 1.4; const { day } = this, wait = this.prepare(); this.co.run(this.ranks(day, wait));
  }

  // ---- testers ---------------------------------------------------------------------------------------------------------
  async gotoAsync(step, kind = null, biome = null) { this.ctx.ui.close?.(); this.ctx.ui.whisper(null); await this.prepare({ seed: this.seed ?? 1, step, weapon: this.ctx.hero.weapon || 'epee', kind, biome }); this.open(); this.co.clear(); this.setLid(0); this.air(0); return this.ctx.build.kind; }
}
