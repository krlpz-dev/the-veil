import { segSeg } from '../core/mathx.js';
import { hash, makeRng } from '../core/rng.js';
import { MEETS } from '../data/meets.js';
import { ENCOUNTERS, VOICES } from '../data/texts.en.js';
import { air } from '../world/collide.js';
import { kneels, reads, rises } from './reach.js';
import { STRANGERS } from './strangers.js';

// Somebody beside the way, or something. One comes near and stops: a painting opens (src/ui/meet.js), one answers, and what was answered happens there.
//   who there is: src/data/meets.js. When: src/world/plan.js. Where he is in the place: src/world/meets.js. What he does there: strangers.js
const STANDS = [0, 0.45, -0.45, 0.9, -0.9], ROOM = 0.25;                         // from where one looks at him, best first: radians; metres
const MILD = /^(frais|frais_f|gueux)$/;                                          // who can let somebody pass

export class Meets {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.sure = null; this.reset(); }        // sure: the one a tester wants to see (?meet=dague)
  reset() { this.leaves(); this.mercy = false; }

  // ---- a place --------------------------------------------------------------------------------------------------------
  enter(build) {
    this.leaves(); const { ctx, run } = this, at = build.marks?.meet, Who = at && STRANGERS[at.key]; if (!at) return; this.at = at; this.build = build; this.how = this.from = this.last = null; this.def = MEETS[at.key];
    if (!Who || Who.not?.(ctx)) { this.frees(); this.at = null; return; }
    this.who = new Who(this); const m = (this.mark = run.marks.add('meet', at, /meute|embuscade/.test(build.kind))); m.high = this.who.high; ctx.ui.brings?.(this.def.art);
  }
  // Nobody is there any more: one walks through.
  frees() { const s = this.ctx.world?.solids?.[this.at?.solid]; if (s) s.off = true; }
  leaves() { this.who?.dispose(); this.who = this.at = this.build = this.mark = null; this.how = this.from = this.last = null; this.free = false; }
  dispose() { this.leaves(); }
  // One of them has seen that he left the ring where it was: in the next place where somebody waits, somebody does not move.
  passes(build) {
    if (!this.mercy) return; const list = (build.spawns || []).filter((s) => MILD.test(s.type) && !s.still && !s.hunter && !s.own); if (!list.length) return;
    this.mercy = false; makeRng(hash(build.seed ?? 1, 419)).pick(list).still = true;
  }

  // ---- every picture ---------------------------------------------------------------------------------------------------
  // While a page is open and nothing moves, he waits with the rest: one sees him go when it has gone out.
  update(dt) { const { who } = this; if (!who || (this.run.g.paused && !this.ctx.net?.busy)) return; who.update(dt); if (who.gone && !this.free) { this.free = true; this.frees(); } }
  // Every step of the clock: is there steel in him? In a fight nobody means him.
  step() {
    const { who } = this, { hero, director } = this.ctx, b = who?.body; if (!b || who.dead || hero.phase !== 'hit' || !hero.weapon || director.engaged > 0) return; const e = hero.body?.blade; if (!e?.on) return;
    for (const c of b.capsules) if (c.on && segSeg(e.ax, e.ay, e.az, e.bx, e.by, e.bz, c.ax, c.ay, c.az, c.bx, c.by, c.bz, HIT).d2 < (c.r + e.r) ** 2) {
      const s = HIT.s, x = e.ax + (e.bx - e.ax) * s, y = e.ay + (e.by - e.ay) * s, z = e.az + (e.bz - e.az) * s, dx = e.bx - e.qx, dz = e.bz - e.qz, l = Math.hypot(dx, dz) || 1; if (who.struck({ x, y, z, dir: { x: dx / l, y: 0.1, z: dz / l } })) { if (this.mark) this.mark.done = true; this.say('killed'); } return;
    }
  }

  // ---- what one answers --------------------------------------------------------------------------------------------------
  // It has been answered, by him or by one of the others: nobody else will be asked.
  answers(how, told = false) { if (this.how) return; this.how = how; if (this.mark) this.mark.done = true; this.who?.turns(how); if (this.at?.key === 'anneau' && how === 'no') this.mercy = true; if (!told) this.say(how); }
  say(how, seat, id) { this.ctx.net?.say?.('met', id ? { how, id } : { how }, seat); }
  // He says this. Whoever comes back to him finds him where he was: at the last thing he said.
  hears(id) { this.from = id; if (this.who?.hears?.(id)) { this.last = id; this.say('hears', undefined, id); } }
  // One of the others was there first.
  told(how, id) { const { who } = this; if (how === 'mercy') { this.mercy = true; return; } if (!who) return; if (how === 'hears') { who.hears?.(this.last = id); return; } if (how === 'killed') { if (!who.dead && who.body) { const { x, z } = who.body; who.struck({ x, y: 1, z, dir: { x: 0, y: 0.1, z: 1 } }); } if (this.mark) this.mark.done = true; return; } this.answers(how, true); who.sinks?.(); }
  welcomes(seat) { if (this.who?.dead) this.say('killed', seat); else if (this.how) this.say(this.how, seat); else if (this.last) this.say('hears', seat, this.last); if (this.mercy) this.say('mercy', seat); }

  *deals(m) {
    const { ctx, run, at, who, def } = this, { hero, world, ui } = ctx; if (!who?.here) return; run.hold(); let to = null; const from = Math.atan2(at.at.x - at.x, at.at.z - at.z);
    for (const a of STANDS) { const x = at.x + Math.sin(from + a) * def.near, z = at.z + Math.cos(from + a) * def.near; if (air(x, z, x, z, world, 0) > ROOM) { to = { x, z }; break; } }
    if (to && Math.hypot(hero.x - to.x, hero.z - to.z) > 0.22) { let t = 0; const on = (hero.auto = { ...to, speed: hero.pace }); yield (dt) => (t += dt) > 2.6 || hero.auto !== on || Math.hypot(hero.x - to.x, hero.z - to.z) < 0.12; hero.auto = null; }
    const still = () => hero.alive && hero.phase === 'free' && this.who === who && (who.here || !!m.mine); if (!still()) { run.release(); return; }
    hero.gaze = Math.atan2(at.x - hero.x, at.z - hero.z); run.look((at.x + hero.x) / 2, Math.min(at.z, hero.z) - 0.5, 0.9, 1.55); yield 0.25; if (who.kneels) { kneels(hero); yield 0.45; }
    let how = null; m.mine = false; if (still()) how = yield* reads(run, ui.meet(this.page(m)), still);
    if (how && this.who === who && !def.talks) { this.answers(how); yield* who.ends(how); }
    if (who.kneels) rises(hero); hero.gaze = null; run.look(null); yield 0.2; run.release(); m.mine = false; if (!how || def.talks) { m.away = false; m.asked = !!how; }      // whoever speaks can be spoken to again, with a finger
  }
  page(m) {
    const { art, talks } = this.def, { key } = this.at, T = (talks ? VOICES : ENCOUNTERS)[key], chosen = (way) => { const how = this.who?.plays?.(way) ?? way; m.mine = true; this.answers(how); return how; };       // not everything that happens is his to choose
    return talks ? { art, line: T.line, talk: T.talk, from: this.from || undefined, hears: (id) => { m.mine = true; this.hears(id); } } : { art, line: T.line, ways: [{ how: 'yes', text: T.yes }, { how: 'no', text: T.no }], ends: { yes: T.taken, no: T.left, ...(T.lost && { lost: T.lost }) }, chosen, ...(key === 'bouche_cousue' && { writes: this.run.boons.named() }) };
  }
}
const HIT = { s: 0, t: 0, d2: 0 };
