import { hash, makeRng } from '../core/rng.js';
import { AGAIN, ROAD, longAgo } from '../data/seldom.js';
import { VIEWS, painted } from '../data/views.js';
import { reads } from './reach.js';

// Now and then the night shows him something: a painting that fills the picture, and goes (src/ui/vision.js). Which one depends on where he is, where he comes from, what stands in front of him and what has just happened to him: src/data/views.js.
// It never costs him anything. Nothing moves while he looks, nobody has begun to strike, and whoever was near leaves him a breath when it is over. When there are several of them the world does not stop: then he only sees something where nobody is after him.
// They are rare, and the more of them he has seen the rarer they are (src/data/seldom.js). One he has seen does not come back before ten other lives, and none comes where somebody waits beside the way: one thing at a time.
const GAP = 40, FIRST = 25, SEES = 9, CROWD = 4, GRACE = 0.9;                    // seconds between two of them; before the first one; metres; how many round him are too many; seconds nobody strikes afterwards
const OFTEN = { land: 0.7, walk: 0.16, fire: 0.25 };                             // once it is time for one: how often it comes there. These happen everywhere, and would leave nothing for the others, which come every time
const WAITS = { land: 9, walk: 40, hunt: 4, learnt: 8, rift: 5, blade: 6, spared: 8, after: 8, fire: 12, lady: 12 };      // seconds: later than that it has nothing to do with it any more
const LATER = { land: [0.8, 1.6], walk: [7, 18], fire: [1.5, 3], spared: [1.2, 2], after: [1.2, 2], lady: [0.2, 0.4] };      // seconds before it comes
const FIGHT = new Set(['meets', 'crowd', 'hunt', 'rift']), WEAK = 0.34, MANY = 4;      // these come while somebody is after him; how little light is hardly any; how many dead are many
const GIVES = 0.1;                                                               // she has been looked at until she went: how much of what black pages keep for good she gives back

export class Views {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.sure = null; this.reset(1); const on = (n, f) => this.ctx.bus.on(n, f);
    this.off = [
      on('hunt', (e) => { if (e.state !== 'sign') return; this.faces(e.pack); this.asks('hunt'); }), on('learnt', (e) => { if (e.hero === this.ctx.hero) this.asks('learnt'); }), on('rift', (e) => { if (e.what === 'open') this.asks('rift'); }),
      on('things', ({ thing, found }) => { if (found && thing?.kind === 'weapon') this.asks('blade'); }), on('clear', () => { const { hero, director } = this.ctx; if (hero.light < WEAK) this.asks('spared'); else if (director.kills >= MANY) this.asks('after'); }),
    ];
  }
  dispose() { for (const f of this.off) f(); }
  // A new life. sure: the one a tester wants to see (?view=oeil).
  reset(seed) { this.rng = makeRng(hash(seed, 89)); this.shown = new Set(); this.met = new Set(); this.kept = new Map(); this.land = null; this.since = GAP - FIRST; this.wish = null; this.here = false; this.look = 0; this.told = false; }

  // ---- which one ----------------------------------------------------------------------------------------------------------
  suits(id, when, who = null) {
    const v = VIEWS[id], { build, node } = this.ctx; return v.when === when && !this.shown.has(id) && longAgo(this.ctx.meta, 'view.' + id) && this.painted(id) && (!v.lands || v.lands.includes(build?.biome)) && (!v.from || v.from.includes(this.came)) && !((node?.place ?? 1) <= v.after) && (!who || v.who.includes(who));
  }
  painted(id) { return painted(id); }
  // Is it time for one?
  get due() { const { n, view } = this.ctx.meta.road || ROAD; return n >= view; }
  // One he has never seen, or else the one he saw longest ago, when that is ten lives ago.
  picks(when, who) {
    if (!this.due) return null; const all = Object.keys(VIEWS).filter((id) => this.suits(id, when, who)); if (!all.length) return null; const seen = this.ctx.meta.views || [], fresh = all.filter((id) => !seen.includes(id));
    if (!this.rng.chance(OFTEN[when] ?? 1)) return null; if (fresh.length) return this.rng.pick(fresh); const old = all.sort((a, b) => seen.indexOf(a) - seen.indexOf(b))[0]; return this.rng.chance(AGAIN) ? old : null;
  }
  // It is fetched before it is needed: nobody waits in front of a black picture.
  brings(id) { const w = { id, ready: false }, { ui } = this.ctx, l = VIEWS[id].art.map((a) => ui.brings?.(a)); Promise.all(l).then((r) => { w.ready = r.every((q) => q !== null); }, () => {}); return w; }
  asks(when) {
    const mine = this.wish && VIEWS[this.wish.id].when; if (mine === 'lady' || (when !== 'lady' && (this.here || this.since < GAP))) return; const id = this.picks(when); if (!id) return;
    this.wish = Object.assign(this.brings(id), { after: LATER[when] ? this.rng.range(...LATER[when]) : 0, left: WAITS[when] });
  }
  // Whoever is there and has not been met yet in this life.
  faces(list) { for (const { type } of list || []) if (!this.met.has(type) && !this.kept.has(type)) { const id = this.picks('meets', type); this.kept.set(type, id ? this.brings(id) : null); } }

  // ---- a place ------------------------------------------------------------------------------------------------------------
  enter(build) {
    this.came = this.land; this.land = build.biome; this.here = false; this.wish = null; this.kept.clear(); this.faces(build.spawns); const n = build.spawns?.length || 0, id = n >= CROWD ? this.picks('crowd') : null; this.crowd = id && this.brings(id);
    if (this.sure && VIEWS[this.sure] && !this.told) { this.told = true; this.wish = Object.assign(this.brings(this.sure), { after: 1, left: 60 }); return; }
    const { marks: m } = build; if (m?.meet || m?.trader || m?.knight) { this.here = true; return; } if (build.kind === 'depart' || build.kind === 'silence') return; if (build.kind === 'feu') this.asks('fire'); else this.asks(this.came !== this.land ? 'land' : 'walk');
  }

  // Every picture.
  update(dt) {
    const { run, wish } = this, { hero, ui, director, net } = this.ctx; if (run.state !== 'place' || !run.playing || run.g.paused) return; this.since += dt;
    if (wish) { wish.after -= dt; if (wish.after <= 0 && (wish.left -= dt) <= 0) this.wish = null; }
    if (ui.busy || run.co.busy || run.leaving || !hero.alive || hero.phase !== 'free' || director.holders.length) return; const quiet = director.engaged === 0;
    if (this.wish && this.wish.after <= 0 && this.wish.ready && (quiet || (!net?.busy && FIGHT.has(VIEWS[wish.id].when)))) { this.wish = null; this.shows(wish.id); return; }
    if ((this.look -= dt) > 0) return; this.look = 0.15; if (net?.busy || this.sure) return;
    if (this.crowd?.ready && !this.here && this.since > GAP && director.crowd >= CROWD) { const { id } = this.crowd; this.crowd = null; this.shows(id); return; }
    for (const e of this.ctx.enemies) {
      const w = this.kept.get(e.type); if (this.met.has(e.type) || !e.alive || e.unreal || !(e.d < SEES) || !director.visible(e, -0.5) || director.masked(e.x, e.z)) continue; const v = w && VIEWS[w.id];
      if (v?.many && this.ctx.enemies.filter((o) => o.alive && v.who.includes(o.type) && o.d < SEES).length < v.many) continue; this.met.add(e.type); if (!w?.ready || this.here || this.since < GAP) continue; this.shows(w.id); return;
    }
  }
  shows(id) { this.here = true; this.wish = null; this.since = 0; this.shown.add(id); this.run.script(this.opens(id)); }
  *opens(id) {
    const { run } = this, { hero, ui, director, mind, kit } = this.ctx, v = VIEWS[id]; run.hold(); if (!run.tried) { run.g.remember(kit.meta.sees, id); run.g.remember(kit.meta.rests); }
    const whole = yield* reads(run, ui.vision({ art: v.art, pace: v.pace }), () => hero.alive && hero.phase === 'free'); director.mercy = Math.max(director.mercy, director.time + GRACE); if (whole && v.when === 'lady') mind.mends(GIVES); run.release();
  }
}
