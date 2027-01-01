import { hash, makeRng } from '../core/rng.js';
import { AGAIN, ROAD, longAgo, opening } from '../data/seldom.js';
import { EYE } from '../data/eye.js';
import { BEHIND, CALLS, HERALDS, REACH, REACHES, VIEWS, painted } from '../data/views.js';
import { shows } from './reach.js';

// Now and then the night shows him something: a painting that fills the picture, and goes (src/ui/vision.js). Which one depends on where he is, where he comes from, what stands in front of him and what has just happened to him: src/data/views.js.
// It never costs him anything. Nothing moves while he looks, nobody has begun to strike, and whoever was near leaves him a breath when it is over. When there are several of them it stops for all of them, and they see the same (src/net/show.js): then he only sees something where nobody is after him.
// They are rare, and the more of them he has seen the rarer they are (src/data/seldom.js). One he has seen does not come back before ten other lives, and none comes where somebody waits beside the way: one thing at a time.
const GAP = 40, FIRST = 25, SEES = 9, NEAR = 5, GRACE = 0.9;                     // seconds between two of them; before the first one; metres: to somebody, to what a place is about; seconds nobody strikes afterwards
const OFTEN = { land: 0.5 };                                                     // once it is time for one: how often it comes there. He is always coming into some country, and that would leave nothing for the others
const WAITS = { land: 9, hunt: 4, learnt: 8, rift: 5, after: 8 };                // seconds: later than that it has nothing to do with it any more
const LATER = { land: [0.8, 1.6], after: [1.2, 2] };                             // seconds before it comes
const OWN = new Set(['learnt']);                                                  // what happens to one of them only. The rest happens to all of them at once: the first of them asks for it, or there would be two or three times as many
const FIGHT = new Set(['meets', 'hunt', 'rift']), MANY = 4;                      // these come while somebody is after him; how many dead are many

export class Views {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.sure = null; this.reset(1); const on = (n, f) => this.ctx.bus.on(n, f);
    this.off = [
      on('hunt', (e) => { if (e.state !== 'sign') return; this.faces(e.pack); this.asks('hunt'); }), on('learnt', (e) => { if (e.hero === this.ctx.hero) this.asks('learnt'); }), on('rift', (e) => { if (e.what === 'open') this.asks('rift'); }),
      on('clear', () => { if (this.ctx.director.kills >= MANY) this.asks('after'); }),
    ];
  }
  dispose() { for (const f of this.off) f(); }
  // A new life. sure: the one a tester wants to see (?view=oeil).
  reset(seed) { this.rng = makeRng(hash(seed, 89)); this.shown = new Set(); this.met = new Set(); this.kept = new Map(); this.land = null; this.since = GAP - FIRST; this.wish = null; this.scene = null; this.here = false; this.look = 0; this.told = false; }

  // ---- which one ----------------------------------------------------------------------------------------------------------
  suits(id, when, who = null) {
    const v = VIEWS[id], { build } = this.ctx; return v.when === when && !this.shown.has(id) && longAgo(this.ctx.meta, 'view.' + id) && this.painted(id) && (!v.lands || v.lands.includes(build?.biome)) && (!v.scenes || v.scenes.includes(`${build?.biome}_${build?.scene}`)) && (!v.from || v.from.includes(this.came)) && (!who || v.who.includes(who));
  }
  painted(id) { return painted(id); }
  // Is it time for one?
  get due() { if (opening(this.ctx.meta)) return false; const { n, view } = this.ctx.meta.road || ROAD; return n >= view; }
  // One he has never seen, or else the one he saw longest ago, when that is ten lives ago.
  picks(when, who) {
    if (!this.due) return null; const all = Object.keys(VIEWS).filter((id) => this.suits(id, when, who)); if (!all.length) return null; const seen = this.ctx.meta.views || [], fresh = all.filter((id) => !seen.includes(id));
    if (!this.rng.chance(OFTEN[when] ?? 1)) return null; if (fresh.length) return this.rng.pick(fresh); const old = all.sort((a, b) => seen.indexOf(a) - seen.indexOf(b))[0]; return this.rng.chance(AGAIN) ? old : null;
  }
  // It is fetched before it is needed: nobody waits in front of a black picture.
  brings(id) { const w = { id, ready: false }, { ui } = this.ctx, l = VIEWS[id].art.map((a) => ui.brings?.(a)); Promise.all(l).then((r) => { w.ready = r.every((q) => q !== null); }, () => {}); return w; }
  asks(when) {
    const { net } = this.ctx; if (this.here || this.since < GAP || (net?.busy && !net.leads && !OWN.has(when))) return; const id = this.picks(when); if (!id) return;
    this.wish = Object.assign(this.brings(id), { after: LATER[when] ? this.rng.range(...LATER[when]) : 0, left: WAITS[when] });
  }
  // Whoever is there and has not been met yet in this life.
  faces(list) { for (const { type } of list || []) if (!this.met.has(type) && !this.kept.has(type)) { const id = this.picks('meets', type); this.kept.set(type, id ? this.brings(id) : null); } }

  // ---- a place ------------------------------------------------------------------------------------------------------------
  enter(build) {
    this.came = this.land; this.land = build.biome; this.here = false; this.wish = null; this.kept.clear(); this.scene = null; this.faces(build.spawns);
    if (this.sure && VIEWS[this.sure] && !this.told) { this.told = true; this.wish = Object.assign(this.brings(this.sure), { after: 1, left: 60 }); return; }
    const { rare, deep = 0 } = this.ctx.node || {}, herald = deep === (BEHIND[rare] || 0) && (rare !== 'regard' || EYE.on) && HERALDS[rare]; if (herald) { this.here = true; const w = (this.wish = { ...REACH, ...REACHES[rare], art: herald, boss: CALLS[rare], ready: false }); Promise.resolve(this.ctx.ui.brings?.(herald)).then((r) => { w.ready = r !== null; }, () => {}); return; }
    const { marks: m } = build; if (m?.meet || m?.trader || m?.knight || this.run.nave?.waits || this.ctx.node?.rare) { this.here = true; return; } if (build.kind === 'depart') return;
    const id = build.landmark && this.picks('scene'); if (id) this.scene = this.brings(id); else if (this.came !== this.land && build.kind !== 'silence' && build.kind !== 'feu') this.asks('land');
  }

  // Every picture.
  update(dt) {
    const { run, wish } = this, { hero, ui, director, net } = this.ctx; if (run.state !== 'place' || !run.playing || run.g.paused) return; this.since += dt;
    if (wish && !wish.art) { wish.after -= dt; if (wish.after <= 0 && (wish.left -= dt) <= 0) this.wish = null; }
    if (ui.busy || run.co.busy || run.leaving || !hero.alive || hero.phase !== 'free' || director.holders.length) return; const quiet = director.engaged === 0;
    if (this.wish && !this.wish.art && this.wish.after <= 0 && this.wish.ready && (quiet || (!net?.busy && FIGHT.has(VIEWS[wish.id]?.when)))) { this.wish = null; this.shows(wish.id); return; }
    if (this.wish?.art && this.nears(this.wish, quiet)) return;
    if ((this.look -= dt) > 0) return; this.look = 0.15; if (net?.busy || this.sure) return;
    if (this.scene?.ready && quiet && !this.here && this.since > GAP) { const { x, z } = this.ctx.build.landmark; if (Math.hypot(x - hero.x, z - hero.z) < NEAR) { this.shows(this.scene.id); return; } }
    for (const e of this.ctx.enemies) {
      const w = this.kept.get(e.type); if (this.met.has(e.type) || !e.alive || e.unreal || !(e.d < SEES) || !director.visible(e, -0.5) || director.masked(e.x, e.z)) continue;
      this.met.add(e.type); if (!w?.ready || this.here || this.since < GAP) continue; this.shows(w.id); return;
    }
  }
  // What announces the place he is in: when he gets near what it is about. Once somebody there is after him it is too late for it.
  nears(h, quiet) {
    const { hero, build, enemies } = this.ctx, { run } = this; if (!quiet) { if (h.foes) this.wish = null; return false; } if (!h.ready) return false;
    const at = run.haul.on ? run.haul : build.landmark, to = (o) => Math.hypot(o.x - hero.x, o.z - hero.z); if (!(at && to(at) < h.near) && !(h.foes && enemies.some((e) => e.alive && to(e) < h.foes))) return false;
    this.wish = null; this.since = 0; run.script(this.opens(null, { art: [h.art], pace: 'herald', boss: h.boss }, ['herald', h.art])); return true;
  }
  shows(id) { this.here = true; this.wish = this.scene = null; this.since = 0; this.shown.add(id); this.run.script(this.opens(id)); }
  *opens(id, v = VIEWS[id], tag = id && ['view', id]) {
    const { run } = this, { hero, ui, director, kit } = this.ctx; run.hold(); if (id && !run.tried) { run.g.remember(kit.meta.sees, id); run.g.remember(kit.meta.rests); }
    if (v.boss) run.lines.known.add(v.boss); yield* shows(run, 'vision', { art: v.art, pace: v.pace, ...(v.boss && { boss: v.boss }) }, () => hero.alive && hero.phase === 'free', tag); director.mercy = Math.max(director.mercy, director.time + GRACE); run.release();
  }
}
