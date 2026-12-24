import { segSeg } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { MEETS } from '../data/meets.js';
import { ENCOUNTERS, VOICES } from '../data/texts.js';
import { air } from '../world/collide.js';
import { rests } from '../world/plan.js';
import { kneels, reads, rises } from './reach.js';
import { Passer } from './passer.js';
import { STRANGERS } from './strangers.js';

// Somebody beside the way, or something. One comes near and stops: a painting opens (src/ui/meet.js), one answers, and what was answered happens there.
//   who there is: src/data/meets.js. When: src/world/plan.js. Where he is in the place: src/world/meets.js. What he does there: strangers.js
const STANDS = [0, 0.45, -0.45, 0.9, -0.9], ROOM = 0.25;                         // from where one looks at him, best first: radians; metres
const MILD = /^(frais|frais_f|gueux)$/;                                          // who can let somebody pass
const CALM = /^(solitude|silence|feu)$/, GLOW = { radius: 7, intensity: 1.4, color: [1, 0.46, 0.16] };      // where there can be a chest that is shut; the light of a fire, behind an exit

export class Meets {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = null; this.reset(); this.off = this.ctx.bus.on('things', ({ thing, found }) => { if (found && thing?.id === 'cle') this.say('key'); }); }        // sure: the one a tester wants to see (?meet=dague)
  reset() { this.leaves(); this.mercy = this.keys = false; }

  // ---- a place --------------------------------------------------------------------------------------------------------
  enter(build, node) {
    this.leaves(); const { ctx, run } = this, at = build.marks?.meet, Who = at && STRANGERS[at.key]; this.keys = false; if (ctx.things.has('cle')) this.say('key'); if (!at) { if (node?.sign === 'passant') { this.build = build; this.who = new Passer(this); } return; } this.at = at; this.build = build; this.how = this.from = this.last = null; this.def = MEETS[at.key];
    if (!Who || Who.not?.(ctx)) { this.frees(); this.at = null; return; }
    this.who = new Who(this); const m = (this.mark = run.marks.add('meet', at, /meute|embuscade/.test(build.kind))); m.high = this.who.high; m.reach = (this.def.near || 0) + 0.25; ctx.ui.brings?.(this.def.art);
  }
  // Nobody is there any more: one walks through.
  frees() { const s = this.ctx.world?.solids?.[this.at?.solid]; if (s) s.off = true; }
  leaves() { this.glow?.remove(); this.glow = null; this.who?.dispose(); this.who = this.at = this.build = this.mark = null; this.how = this.from = this.last = this.by = null; this.free = false; }
  dispose() { this.leaves(); this.off(); }
  // One of them has seen that he left the ring where it was: in the next place where somebody waits, somebody does not move.
  passes(build) {
    if (!this.mercy) return; const list = (build.spawns || []).filter((s) => MILD.test(s.type) && !s.still && !s.feigns && !s.hunter && !s.own); if (!list.length) return;
    this.mercy = false; makeRng(hash(build.seed ?? 1, 419)).pick(list).still = true;
  }

  // One of them has an old key: the next quiet place has something that is shut with it (src/world/meets.js). keys: one of the others has one.
  locks(node) { return (this.keys || this.ctx.things.has('cle')) && CALM.test(node.kind) && !node.precedent && !node.rare ? { ...node, locked: true } : node; }
  // Somebody has said where one can rest. When it is behind one of these exits, one sees its light from here.
  rests() {
    const { run, build, ctx } = this, n = rests(run.plan, run.node.id); if (!n) return null; const abyss = build.biome === 'cour';
    for (const e of build.exits) if (e.to === n.id) { e.next = 'feu'; this.glow ||= ctx.stage.pale?.(e.x, 0.8, e.z - (abyss ? 1.5 : 3), GLOW) || null; } return n;
  }

  // ---- every picture ---------------------------------------------------------------------------------------------------
  // While a page is open and nothing moves, he waits with the rest: one sees him go when it has gone out.
  update(dt) { const { who } = this; if (!who || (this.run.g.paused && !this.ctx.net?.busy)) return; who.update(dt); if (who.gone && !this.free) { this.free = true; this.frees(); } }
  // Every step of the clock: is there steel in him? In a fight nobody means him.
  step() {
    const { who } = this, { hero, director } = this.ctx, b = who?.body; if (!b || who.dead || hero.phase !== 'hit' || !hero.weapon || director.engaged > 0) return; const e = hero.body?.blade; if (!e?.on) return;
    for (const c of b.capsules) if (c.on && segSeg(e.ax, e.ay, e.az, e.bx, e.by, e.bz, c.ax, c.ay, c.az, c.bx, c.by, c.bz, HIT).d2 < (c.r + e.r) ** 2) {
      const s = HIT.s, x = e.ax + (e.bx - e.ax) * s, y = e.ay + (e.by - e.ay) * s, z = e.az + (e.bz - e.az) * s, dx = e.bx - e.qx, dz = e.bz - e.qz, l = Math.hypot(dx, dz) || 1; this.finds({ x, y, z, dir: { x: dx / l, y: 0.1, z: dz / l } }); return;
    }
  }
  // Steel has found him: all the others know it.
  finds(c) { if (!this.who.struck(c)) return; if (this.mark) this.mark.done = true; this.say('killed'); }

  // ---- what one answers --------------------------------------------------------------------------------------------------
  // It has been answered, by him or by one of the others: nobody else will be asked.
  answers(how, told = false) { if (this.how) return; this.how = how; if (this.mark) this.mark.done = true; this.who?.turns(how); if (this.at?.key === 'anneau' && how === 'no') this.mercy = true; if (!told) this.say(how); }
  say(how, seat, id) { this.ctx.net?.say?.('met', id ? { how, id } : { how }, seat); }
  // He says this. Whoever comes back to him finds him where he was: at the last thing he said.
  hears(id) { this.from = id; if (this.who?.hears?.(id)) { this.last = id; this.say('hears', undefined, id); } }
  // One of the others was there first.
  told(how, id, seat) { const { who } = this; if (how === 'dog') { this.run.hound.joins(null, seat); return; } if (how === 'mercy') { this.mercy = true; return; } if (how === 'key') { this.keys = true; return; } if (!who) return; if (how === 'passes') { who.starts?.(); return; } if (how === 'hears') { who.hears?.(this.last = id); return; } if (how === 'killed') { if (!who.dead && who.body) { const { x, z } = who.body; who.struck({ x, y: 1, z, dir: { x: 0, y: 0.1, z: 1 } }); } if (this.mark) this.mark.done = true; return; } this.by = seat; this.answers(how, true); who.sinks?.(); }
  welcomes(seat) { if (this.who?.dead) this.say('killed', seat); else if (this.how) this.say(this.how, seat); else if (this.last) this.say('hears', seat, this.last); if (this.mercy) this.say('mercy', seat); if (this.ctx.things.has('cle')) this.say('key', seat); if (this.run.hound.mine) this.say('dog', seat); }

  *deals(m) {
    const { ctx, run, at, who, def } = this, { hero, world, ui } = ctx; if (!who?.here) return; run.hold(); let to = null; const from = Math.atan2(at.at.x - at.x, at.at.z - at.z);
    for (const a of STANDS) { const x = at.x + Math.sin(from + a) * def.near, z = at.z + Math.cos(from + a) * def.near; if (air(x, z, x, z, world, 0) > ROOM) { to = { x, z }; break; } }
    if (to && Math.hypot(hero.x - to.x, hero.z - to.z) > 0.22) { let t = 0; const on = (hero.auto = { ...to, speed: hero.pace }); yield (dt) => (t += dt) > 2.6 || hero.auto !== on || Math.hypot(hero.x - to.x, hero.z - to.z) < 0.12; hero.auto = null; }
    const still = () => hero.alive && hero.phase === 'free' && this.who === who && (who.here || !!m.mine); if (!still()) { run.release(); return; }
    hero.gaze = Math.atan2(at.x - hero.x, at.z - hero.z); run.look((at.x + hero.x) / 2, Math.min(at.z, hero.z) - 0.5, 0.9, 1.55); yield 0.25; if (who.kneels) { kneels(hero); yield 0.45; }
    let how = null; m.mine = false; if (still()) { if (!m.met) { this.ctx.bus.emit('deed', { of: 'met', id: at.key }); if (!run.tried) run.g.remember(ctx.kit.meta.speaks, at.key); } m.met = true; how = yield* reads(run, ui.meet(this.page(m)), still); }
    const stays = def.talks || who.stays?.(how); if (how && this.who === who && !stays) { this.answers(how); yield* who.ends(how); }
    if (who.kneels) rises(hero); hero.gaze = null; run.look(null); yield 0.2; run.release(); m.mine = false; if (!how || stays) { m.away = false; m.asked = !!how; }      // whoever speaks, or still waits, can be asked again with a finger
  }
  page(m) {
    const { art, talks } = this.def, { key } = this.at, T = (talks ? VOICES : ENCOUNTERS)[key], { who } = this, chosen = (way) => { const how = who?.plays?.(way) ?? way; m.mine = true; if (!who?.stays?.(how)) this.answers(how); return how; }, { ways = ['yes', 'no'], price = {}, ...more } = who?.page?.() || {}, asks = (how) => price[how] && { cost: price[how], short: this.ctx.things.coins < price[how] };       // not everything that happens is his to choose
    return talks ? { art, line: T.line, talk: T.talk, from: this.from || undefined, hears: (id) => { m.mine = true; this.hears(id); } } : { art, line: T.line, ways: ways.map((how) => ({ how, text: T[how], ...asks(how) })), ends: { yes: T.taken, no: T.left, ...(T.lost && { lost: T.lost }) }, chosen, ...more };
  }
}
const HIT = { s: 0, t: 0, d2: 0 };
