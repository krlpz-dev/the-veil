import { shown } from '../core/glass.js';
import { MEETS } from '../data/meets.js';
import { roadOf } from '../data/seldom.js';
import { VIEWS } from '../data/views.js';
import { bus } from '../core/bus.js';
import * as texts from '../data/texts.js';
import { BODY, OATHS } from '../data/texts.js';
import { wordsOf } from '../ui/stuff.js';
import { makeRng } from '../core/rng.js';
import { clamp, damp, lerp } from '../core/mathx.js';
import { Player } from '../actors/player.js';
import { Relics } from './relics.js';
import { Growth } from './growth.js';
import { Things } from './things.js';
import { Magic } from './magic.js';
import { Mind } from './mind.js';
import { Wounds } from './wounds.js';
import { Juice } from './juice.js';
import { Scrapes } from './scrapes.js';
import { Trace } from '../ui/trace.js';
import { Dog } from '../actors/dog.js';
import { Run } from './run.js';
import { Chronicle } from './chronicle.js';
import { profile } from './profile.js';

// Holds the pieces together and owns time.
//   real   seconds of the clock, never more than 1/20 per picture
//   sim    what is left of it after hit-stops, slow motion and pauses; cut into equal steps of at most 1/120 s,
//          so slow motion is as smooth as the rest and a hit-stop is a true stop
const STEP = 1 / 120;
const GAIN = { kill: 0.03, truth: 0.05, open: 0.09 }, LESS = 0.75;             // light taken from the dead, a true blow gives more, one who was thrown open by a parry gives the most; a fire gives 0.4. LESS: what is left of it on each deeper night
const FALLS = 2.2;                                                              // how hard he goes over the edge when somebody has pushed him there
const QUIET = 0.1;                                                              // seconds without a word from a foot before its next step is heard
const VIEW = { half: 3.4, up: 9, down: 9, low: 4.6 };                                     // metres of the place kept round the camera's target. low: above and below, when the phone lies on its side

export class Game {
  constructor(kit) {
    this.kit = kit;
    const ctx = this.ctx = {
      hero: null, enemies: [], world: null, flow: null, build: null, node: null, rng: makeRng(1),
      stage: kit.stage, audio: kit.audio, ui: kit.ui, input: kit.input, bus, feel: kit.feel, phys: kit.phys, kit,
      assets: kit.assets, meta: kit.meta.loadMeta(), profile: kit.profile || kit.ui.profile || profile, run: null, relics: null, growth: null, things: null, magic: null, mind: null, director: null, net: null, time: 0,
      makeBody: (id, weapon = null, opts) => this.makeBody(id, weapon, opts), reborn: () => this.reborn(), makeDog: () => kit.newDog?.(this.ctx.stage) ?? new Dog(),
      scorch: (e, dmg, kind) => this.scorch(e, dmg, kind),
    };
    if (!ctx.meta.road) ctx.meta = { ...ctx.meta, road: roadOf(Object.keys(MEETS).filter((key) => ctx.profile.knows?.('people.' + key)), ctx.meta.views, ctx.meta.views.length / Object.keys(VIEWS).length, ctx.meta.runs) };
    this.time = 0; this.haste = 1; this.paused = 0; this.speed = 1; this.god = false; this.duel = 1; this.blow = null; this.idle = 0; this.film = false; this.owedSim = this.owedReal = 0;
    ctx.stage.hero = { x: 0, y: 0, z: 0 };
    ctx.hero = new Player(ctx);
    ctx.relics = new Relics(ctx); ctx.growth = new Growth(ctx); ctx.things = new Things(ctx); ctx.magic = new Magic(ctx); ctx.mind = new Mind(ctx); ctx.wounds = new Wounds(ctx);
    ctx.director = new kit.Director(ctx);
    this.juice = new Juice(this); this.trace = new Trace(ctx); ctx.scrapes = new Scrapes(this);
    this.run = ctx.run = new Run(this); this.chronicle = new Chronicle(ctx, ctx.profile);
    ctx.ui.who = this.who(); ctx.ui.calm = () => this.run.playing && !(ctx.director.engaged > 0);
    this.off = [
      ctx.profile.on((e) => { if (e.what === 'done') ctx.ui.honours?.(e.id); }),
      bus.on('dodge', (e) => { if (e.perfect && e.hero === ctx.hero && ctx.hero.onPerfect(e.attacker)) { ctx.relics.onPerfect(e.attacker); bus.emit('perfect', { hero: ctx.hero, attacker: e.attacker }); } }),
      bus.on('parry', (e) => { if (e.hero === ctx.hero) ctx.relics.parried(); }), bus.on('hurt', (e) => { if (e.hero === ctx.hero) this.wounded(e); }), bus.on('plunge', (e) => { if (e.hero === ctx.hero) this.plunges(e); }),
      bus.on('kill', (e) => { if (e.target.team !== 'hero') this.killed(e); }),
    ];
  }

  // What the interface may know of him when he looks at himself: src/ui/pack.js.
  who() {
    const { ctx } = this, g = this;
    return {
      things: ctx.things, growth: ctx.growth, get luck() { return g.run?.boons.luck || 0; }, magic: ctx.magic,
      get light() { return clamp(ctx.hero.light); }, get breath() { return clamp(ctx.hero.breath); }, get most() { return clamp(ctx.relics.maxLight); },
      // What is open on him, and what takes care of it: wounds.js.
      wounds: ctx.wounds.list, heals: (t) => ctx.wounds.heals(t), treat: (t, o) => ((!o && g.run.boons.refuses(t)) || g.run.oaths.bars(t) ? false : ctx.wounds.treats(t, o)), refuses: (t) => !!g.run?.boons.refuses(t),
      // Why not: he has given his word (oaths.js). null: for another reason.
      sworn: (t) => (g.run?.oaths.forbids(t) || g.run?.oaths.bars(t) ? OATHS.refuses : null), get oaths() { return g.run?.oaths.sworn || []; }, get glow() { return g.run && (!g.run.tried || g.run.day) ? g.run.graces.glow : 0; },
      // The others do not stop while he looks at himself, or chooses.
      get together() { return !!ctx.net?.busy; },
      // Something he has not looked at yet.
      get waits() { return ctx.things.fresh.size > 0; },
      // Only between two gestures of his, and not once he is dead.
      get here() { return g.run.state === 'place' && ctx.hero.alive && !g.run.leaving; },
      // One of them is after him.
      get near() { return ctx.director.engaged > 0; },
      // In the middle of a gesture: nothing changes hands.
      get bound() { return !ctx.hero.alive || ctx.hero.phase !== 'free'; },
      // With one of them that close he can change what he wears and holds, and drop things; he does not take care of himself in there, nor brew, nor lay a fire.
      get sealed() { return this.near || this.bound; },
      // What he uses up, from the places he finds without looking.
      get using() { return ctx.hero.using?.thing || (ctx.hero.casting?.bone && ctx.hero.casting.thing) || null; },
      use: (place) => {
        const h = ctx.hero, t = ctx.things.get(place), type = t?.kind === 'spell' || t?.kind === 'bone' ? 'cast' : 'use'; if (!t || !g.run.playing || g.paused || !h.alive || h.phase === 'use' || h.phase === 'cast') return false;
        if (t.kind === 'fire') return g.run.fires.lays(t);
        if (type === 'use' && g.run.boons.refuses(t)) { g.run.lines.say(g.run.oaths.bars(t) ? OATHS.refuses : BODY.sewn.name, 2, 'low', 4); return false; }
        h.command({ type, place }); return h.want === type && (type === 'use' || ctx.magic.ready(t));
      },
      // Asked for while he looks at what he carries: he does it as soon as he has closed his bag.
      lights: (place) => { const t = ctx.things.get(place); if (t?.kind === 'fire') g.run.fires.wish = t; },
      // He has all it takes to brew a potion, and this is part of it; he does it once his bag is closed.
      brews: (t) => g.run.brew.can(t), brew: () => g.run.brew.wants(),
      at: () => shown(ctx.stage.toScreen({ x: ctx.hero.x, y: 1.05, z: ctx.hero.z })),
      // A level is owed to him: the three cards, and the one he takes. power: one of those he uses with his thumb.
      draw: () => ctx.growth.offer(ctx.rng), take: (id) => ctx.growth.take(id),
      power: (id) => (id === 'crown' ? g.run.crown.throws() : g.run.playing && !g.paused && ctx.growth.use(id)), get bears() { return g.run?.crown?.mine ? 'crown' : null; },
      // Himself, for the page where he looks at what he carries.
      // He lets go of something: it lies at his feet.
      quits: () => g.run.quits(), get returns() { return !!g.run.shared; },          // enough for now: back to the title. returns: he can come back to that life (kept.js)
      drop: (place) => { const t = ctx.things.drops(place); if (t) g.run.marks.left([t]); return !!t; },
    };
  }

  // Things the player keeps from one life to the next. fn: a pure function of src/game/meta.js.
  remember(fn, ...args) { this.ctx.meta = fn(this.ctx.meta, ...args); this.kit.meta.saveMeta(this.ctx.meta); return this.ctx.meta; }

  makeBody(id, weapon, opts = {}) {
    const { kit, stage, assets } = this.ctx, body = kit.newBody(id, assets, stage, opts);
    body.equip(typeof weapon === 'string' ? weapon : opts.weapon ?? null);
    // A foot dragged too far under a turning body lands again at every step of the clock. It is heard once: when it had been silent.
    const last = [-9, -9], land = body.onStep;
    if (land) body.onStep = (side, speed) => { const t = this.ctx.time, was = last[side]; last[side] = t; if (t - was > QUIET || t < was) land(side, speed); };
    return body;
  }

  // Another body, and only then the end of the one he had: he is never without. What he should wear and is still on its way comes later, over what is there.
  spawnHero() {
    const { hero: h, assets } = this.ctx, old = h.body, here = (look) => (look && (assets.wardrobe?.ready(look) ?? true) ? look : null);
    h.body = this.makeBody('hero', null, { hero: true, look: here(h.look) || here(old?.asset.look) }); old?.dispose();
    h.body.owner = h; h.dons();
    h.revive();
    h.equip(h.weapon);
    if (h.body.sheath) h.body.sheath.tell = (what, dur) => this.ctx.bus.emit('sheath', { who: h, what, dur, id: h.weapon });
    h.asleep();
    this.blow = null;
  }

  // The same one, in a body made otherwise: the bones of a man and of a woman are not the same.
  reborn() {
    const { hero: h } = this.ctx, old = h.body, b = this.makeBody('hero', null, { hero: true, look: h.look }); h.body = b; b.owner = h; b.x = old.x; b.y = old.y; b.z = old.z; b.yaw = old.yaw; if (b.sheath) b.sheath.tell = old.sheath?.tell; b.group.visible = old.group.visible; old.dispose();
    const { armed, second } = h; b.equip(h.weapon); b.bear?.(second); if (!armed) b.sheath?.sleep?.(); h.straps();
    // Whatever he was in the middle of, he goes on with it: he may still be coming out of where he was hidden (wake.js).
    const { still } = old.anim; if (still?.name && b.anim.clips.has(still.name)) { const { t, loop, rate, next, ends } = still; b.anim.pose(still.name, { from: t, loop, rate, next, ends, blend: 0, mirror: still.clip === old.anim.clips.get(still.name).mirrored }); } b.feet.on = old.feet.on;
  }

  // ---- one picture --------------------------------------------------------------------------------------------------
  frame(elapsed) {
    const real = Math.min(Math.max(elapsed, 0), 1 / 20) * this.speed, { kit, stage, ui, director, hero } = this.ctx;
    if (ui.pause && !this.ctx.net?.busy) { if (++this.idle % 6 === 0) stage.render(0, this.time, real); return; }        // somebody holds the game: nothing moves, almost nothing is drawn
    if (stage.away || stage.renderer?.getContext?.().isContextLost?.()) { this.ctx.input.poll(); return; }        // the phone took the paintings away, they are coming back: nobody fights blind
    // The film of the first screen has the phone for itself.
    const film = !!ui.showing && this.run.state === 'ready' && !this.ctx.net?.busy; if (film !== this.film) { this.film = film; if (stage.canvas?.style) stage.canvas.style.visibility = film ? 'hidden' : ''; } if (film) { this.ctx.input.poll(); return; }
    this.time += real;
    this.read();
    let sim = 0;
    if (!this.stopped) sim = real * kit.feel.scale(real);
    if (sim > 0) {
      // While time is slowed by a perfect dodge, he is a little less slow than the others.
      this.haste = hero.alive && hero.reply > 0.5 && kit.feel.k < 0.97 ? lerp(1, 1.7, clamp((1 - kit.feel.k) / 0.7)) : 1;
      this.shuffle();
      const n = Math.max(1, Math.ceil(sim / STEP - 1e-6)), h = sim / n;
      for (let i = 0; i < n; i++) this.fixed(h);
    }
    this.run.update(real, sim); this.ctx.net?.frame(real);
    director.frame?.(real, sim);
    this.juice.frame(real, sim);
    this.look(real); this.trace.frame(real); this.chronicle.look(real);
    // Between two lives nothing is painted; behind a page one picture in three is enough. The phone stays cool.
    this.owedSim = Math.min(0.1, this.owedSim + (this.paused ? real : sim)); this.owedReal = Math.min(0.1, this.owedReal + real);
    const st = this.run.state; if (ui.busy && !this.warming && (st === 'ready' || ((this.paused || st === 'dead') && ++this.idle % 3))) return;
    stage.render(this.owedSim, this.time, this.owedReal); this.owedSim = this.owedReal = 0;
  }

  // Nothing moves. When there are several of them, only while they all look at the same thing (src/net/show.js).
  get stopped() { const { net } = this.ctx; return this.paused > 0 && (!net?.busy || !!net.scene?.on || !!this.run.threshold?.on); }

  fixed(h) {
    const { hero, relics, growth, magic, director, phys } = this.ctx;
    this.ctx.time += h;
    this.run.wind.step(h); hero.step(h * this.haste);
    relics.step(h); growth.step(h); magic.step(h); this.run.rift.step(h); this.run.circle.step(h); this.run.crown.step(h); this.run.plateau.step(h); this.run.tracks.step(h); this.run.vigil.step(h); this.run.scribe.step(); this.run.cage.step(h); this.run.brawl.step(); this.run.quests.step(h); this.run.pack.step(h); this.run.tree.step(h); this.run.digger.step(h); this.run.sleepers.step(h); this.run.trader.step(); this.run.dealer.step(); this.run.meets.step(); this.run.proud.step(); this.run.fires.step(h); this.ctx.wounds.step();
    if (!this.run.alone) director.step(h); this.ctx.mind.step(h);          // alone: he is dead, and nobody is left there
    phys.step(h); this.ctx.net?.step(h);
    if (hero.alive && hero.light <= 0) this.dying();
  }

  // The feet of the living push what lies on the ground.
  shuffle() {
    const { hero, enemies, phys } = this.ctx;
    if (!phys.kick) return;
    if (hero.alive && hero.speed > 0.4) phys.kick(hero.x, hero.z, hero.radius, hero.vx, hero.vz);
    for (const e of enemies) if (e.alive && !e.lying && Math.abs(e.vx) + Math.abs(e.vz) > 0.4) phys.kick(e.x, e.z, e.radius, e.vx, e.vz);
  }

  // Draws once in the dark, so that the first real picture is not the one that compiles everything.
  warm() { const p = this.paused; this.paused = 1; this.warming = true; for (let i = 0; i < 2; i++) this.frame(1 / 60); this.paused = p; this.warming = false; }

  // The thumbs, once per picture.
  read() {
    const { input, hero, ui } = this.ctx, s = hero.steer, ok = this.run.playing && !this.paused && !ui.pause, events = input.poll(), m = input.move;
    const l = Math.hypot(m.x, m.y), k = l > 1 ? 1 / l : 1;
    if (ok) { s.x = m.x * k; s.z = -m.y * k; s.mag = Math.min(1, l); } else { s.x = s.z = s.mag = 0; }
    if (ok && input.runs && !hero.mayRun) input.runs = false; s.run = ok && input.runs;                        // once it is over he does not set off by himself
    for (const e of events) { if (!this.ctx.net?.scene?.on) this.run.onInput(e); if (ok || e.type === 'lower') hero.command(e); }        // a finger that leaves is always heard: nothing may stay up in the dark
    if (!ok) hero.waiting = 0;
  }

  // ---- light: the only number that matters --------------------------------------------------------------------------
  wounded(e) {
    const { hero, relics } = this.ctx, v = e.contact?.vel, p = e.contact?.point;
    if (!(e.bite > 0)) return;
    if (this.god) hero.light = 1;
    for (const t of this.ctx.things.wears(e.contact?.seg)) { this.ctx.bus.emit('torn', { hero, thing: t }); this.run.lines.say(texts.fill(texts.STATS.gone, { name: wordsOf(texts, t).name }), 2.6, 'low', 4); }
    // what the last wound did to the body, in case it was the last
    const b = this.blow ||= { x: 0, y: 0, z: 0, px: 0, py: 0, pz: 0, power: 1 };
    let dx = v?.x ?? hero.x - (e.attacker?.x ?? hero.x), dy = v?.y ?? 0, dz = v?.z ?? hero.z - (e.attacker?.z ?? hero.z); const l = Math.hypot(dx, dy, dz) || 1;
    b.x = dx / l; b.y = dy / l; b.z = dz / l; b.px = p?.x ?? hero.x; b.py = p?.y ?? 1.2; b.pz = p?.z ?? hero.z; b.power = clamp(0.8 + e.bite * 1.5, 0.8, 2.2);
    relics.onHurt(e.bite, e.attacker);
  }
  // There was nothing behind him, and he has been pushed there. No wound: he falls.
  plunges({ x, z }) { const { hero } = this.ctx; if (this.god) { hero.kx = x * 26; hero.kz = z * 26; return; } if (this.run.tether.catches({ x, z })) return; this.blow = { x, y: 0.12, z, px: hero.x, py: 1.15, pz: hero.z, power: FALLS }; this.run.duel.drops(); this.dying(); }
  dying() {
    const { hero, relics } = this.ctx; if (this.run.duel.yields()) return;
    if (this.ctx.growth.survive() || relics.onDeath() || this.run.graces.raises()) return;
    if (this.god) { hero.light = 1; return; }
    this.run.death();
  }
  killed(e) {
    const { hero, relics } = this.ctx;
    if (!hero.alive && !this.run.guards(e.target)) return;
    const mine = !e.other && (e.attacker === hero || e.attacker?.echoOf === hero || e.result?.burn);
    if (!mine) { if (this.run.guards(e.target)) this.run.over(e.target); return; }                                // whoever did it, the king is dead
    const open = e.target.opened > 0, gain = (open ? GAIN.open : e.result?.truth ? GAIN.truth : GAIN.kill) * LESS ** this.ctx.meta.depth * relics.onKill(e.target, e.result);
    this.juice.souls(e.target, gain, open ? 9 : e.result?.truth ? 6 : 3);
    this.run.killed(e);
  }

  // One of the others has put him down. Whoever was there has a part of the light.
  witness(target, k) { const { hero, meta } = this.ctx; if (hero.alive && Math.hypot(target.x - hero.x, target.z - hero.z) < 14) this.juice.souls(target, GAIN.kill * k * LESS ** (this.run.world.depth ?? meta.depth), 2); }

  // Fire on a corpse, or poison, or a bell: no blade, no stop, only less and less of it.
  scorch(e, dmg, kind = 'burn') {
    if (!e.alive) return; e.claim?.();
    e.hp = Math.max(e.least || 0, e.hp - (e.bleeds?.(dmg) ?? dmg)); e.lastBy = this.ctx.hero;
    if (e.hp > 0 || e.perish) return;                                         // a real corpse notices by itself that it is over
    e.hp = 0; e.alive = false; e.phase = 'down';
    e.body.die({ x: 0, y: 0, z: 0 }, 0.2, { x: e.x, y: 1, z: e.z });
    bus.emit('kill', { target: e, attacker: this.ctx.hero, result: { burn: true, truth: null, kill: true, dmg, kind } });
  }

  // ---- where the picture looks --------------------------------------------------------------------------------------
  look(real) {
    const { hero, stage, build } = this.ctx, cam = stage.cam;
    if (!hero.body || !build?.bounds) return;
    const s = hero.steer, k = this.run.focus, o = AT;
    o.x = hero.x; o.z = hero.z;
    let duel = 1;
    const eyes = this.run.fallen && this.ctx.net?.there.find((a) => a.alive);           // he lies there, and looks at those who are still standing
    if (eyes) { o.x = eyes.x; o.z = eyes.z; }
    else if (!hero.alive) { o.x = hero.body.x; o.z = hero.body.z; }                  // what is left of him
    else if (k) { o.x = lerp(o.x, k.x, k.w); o.z = lerp(o.z, k.z, k.w); }
    else {
      const a = s.mag > 0.45 ? 0.9 : 0.45; o.x += s.x * a; o.z += s.z * a;
      const f = this.ctx.enemies.find((e) => e.def?.prowls && e.alive && e.aware && Math.hypot(e.x - hero.x, e.z - hero.z) < 11) || hero.threatNear(7);
      if (f) { const k = f.def?.prowls ? 0.42 : 0.16; o.x += (f.x - hero.x) * k; o.z += (f.z - hero.z) * k; }                  // she is so large that one has to look at her as much as at him
      duel = this.crowd();
    }
    this.frameIn(o);
    this.tx = damp(this.tx ?? o.x, o.x, 5, real); this.tz = damp(this.tz ?? o.z, o.z, 5, real); this.duel = damp(this.duel, duel, 1.6, real);
    if (this.cut) { this.tx = o.x; this.tz = o.z; this.duel = duel; this.cut = false; cam.cut?.(); }
    cam.target.set(this.tx, 0, this.tz);
    cam.zoom = (this.run.zoom * this.duel) / this.ctx.growth.far;
    const h = stage.hero; h.x = eyes ? eyes.x : hero.body.x; h.y = 0; h.z = eyes ? eyes.z : hero.body.z;
  }
  // One against one, the picture leans in. A crowd or a giant needs air.
  crowd() {
    const { hero, enemies } = this.ctx; let n = 0, big = false, near = false, huge = false;
    for (const e of enemies) { if (!e.alive || !e.awake || e.hidden) continue; const d = Math.hypot(e.x - hero.x, e.z - hero.z); if (d > 9) continue; n++; if (e.radius > 0.6) big = true; if (e.def?.prowls) huge = true; if (d < 5) near = true; }
    return huge ? 0.84 : big ? 0.95 : n === 1 && near ? 1.06 : n > 3 ? 0.96 : 1;
  }
  // The picture never leaves what is painted.
  frameIn(o) {
    const b = this.ctx.build.bounds, z = (this.run.zoom || 1) / this.ctx.growth.far, hw = VIEW.half / z, { flat, large } = this.ctx.stage.cam, up = (large ? large.keeps : flat ? VIEW.low : VIEW.up) / z, down = (large ? large.keeps : flat ? VIEW.low : VIEW.down) / z;
    if (b.maxX - b.minX > hw * 2) o.x = clamp(o.x, b.minX + hw, b.maxX - hw); else o.x = (b.minX + b.maxX) / 2;
    if (b.maxZ - b.minZ > up + down) o.z = clamp(o.z, b.minZ + up, b.maxZ - down); else o.z = (b.minZ + b.maxZ) / 2;
    return o;
  }
  // The very first picture of a place is already where it should be.
  aim(x, z) { AT.x = x; AT.z = z; this.frameIn(AT); this.tx = AT.x; this.tz = AT.z; this.ctx.stage.cam.target.set(AT.x, 0, AT.z); this.cut = true; }

  dispose() { for (const f of this.off) f(); this.ctx.growth.dispose(); this.ctx.wounds.dispose(); this.ctx.mind.dispose(); this.juice.dispose(); this.trace.dispose(); this.run.dispose(); this.chronicle.dispose(); this.ctx.director.destroy(); this.ctx.hero.body?.dispose(); }
}
const AT = { x: 0, z: 0 };
