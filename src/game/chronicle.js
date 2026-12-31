import { CARDS } from '../data/cards.js';
import { SCHOLARS } from '../data/seldom.js';
import { pale } from '../data/spells.js';
import { WEAPONS } from '../data/weapons.js';
import { FEATS } from '../data/feats.js';
import { SURVIVORS } from '../data/survivors.js';
import { voidOf } from '../data/taint.js';
import { entry, foePage, pageOf } from '../data/book.js';
import { SEG } from '../anim/skeleton.js';
import { profile } from './profile.js';

// Listens to everything that happens to him and writes it down in his profile (profile.js). It only looks: nothing in the game goes otherwise because of it.
// Most of it is said by the game already. What nobody said has one word of its own, `deed`: { of: the figure it adds to, id: which one of them }.
//   chests stashes fires camps      opened, found, sat by, lit                 met { id }       somebody beside the way (src/data/meets.js), the merchant, the dog
//   lost refused looks              a black page: it brought something, he turned away, he has read it                 raised dame      a companion on his feet again; the white one, at the edge of the light
//   trap     one of the dead that came after him has put its foot in an iron      seau     what somebody has sent down from the hide
//   row      the women in a row on the strand: he has gone through it, and none of them has looked up
// The figures (sums and tops) are those src/data/feats.js asks for, and those the first page of the grimoire shows.
const CHAIN = 6, BRINK = 0.15, SEES = 10, STANDS = 3.4, LOOKS = 0.4;       // seconds between the first and the last of several; how little life is hardly any; metres from which one has seen somebody, and a wall; seconds between two looks round

const OPENS = new Set(Object.values(SURVIVORS).map((s) => s.opens?.deed));          // somebody wakes when it is done: he hears of it sooner

export class Chronicle {
  constructor(ctx, p = profile) {
    this.ctx = ctx; this.p = p; this.wait = 0; this.life(); const mine = (f) => (e) => { if (e.hero === ctx.hero) f.call(this, e); };
    const on = { kill: this.kill, hit: this.hit, sever: this.sever, notice: (e) => { this.sees(e.who); if (e.who?.spawn?.gleans && this.here) this.here.row = false; }, former: (e) => this.sees(e.who), mood: (e) => this.sees(e.who), parry: mine(this.parry), perfect: () => p.add('asides'), clear: this.clear, hurt: mine(this.hurt),
      wound: mine(() => p.add('wounds')), healed: mine(() => p.add('healed')), break: mine(() => p.add('broke')), use: mine((e) => { if (e.what === 'done') p.add('used'); }), cast: mine(this.cast), given: mine((e) => p.finds(pageOf(e.thing))), learnt: mine((e) => p.finds('spells.' + e.id)),
      level: (e) => { p.add('levels'); p.most('level', e.level); }, notch: (e) => p.most('rank', e.n), card: this.card, things: this.things, coins: (e) => { if (e.n > 0) p.add('coins', e.n); p.most('coins', e.all); }, trade: (e) => p.add(e.what),
      hunt: (e) => { if (e.state === 'over' && ctx.hero.alive) p.add('hunts'); }, rift: (e) => { const k = { open: 'rifts', hand: 'dips', cape: 'capes' }[e.what]; if (k) p.add(k); }, eye: (e) => { if (e.state === 'open') p.add('watched'); }, search: mine(() => p.add('searched')),
      life: () => { this.life(); p.add('lives'); p.add('who.' + (ctx.growth.who || 'vagabond')); if (!ctx.run?.day) p.most('who_at.' + (ctx.growth.who || 'vagabond'), Date.now()); p.rouses(); this.day(); this.place(ctx.build); p.save(); }, zone: this.zone, death: () => { this.gone(this.ctx.meta.last?.t); this.ends('deaths'); }, ending: this.ending, deed: this.deed };
    this.off = Object.entries(on).map(([n, f]) => ctx.bus.on(n, f.bind(this))); this.off.push(p.on((e) => { if (e.what === 'found') this.news.push(e.id); }));
    const doc = globalThis.document; if (doc?.addEventListener) { const hide = () => { if (doc.hidden) { this.walks(); p.save(); } }; doc.addEventListener('visibilitychange', hide); this.off.push(() => doc.removeEventListener('visibilitychange', hide)); }
  }
  dispose() { for (const f of this.off) f(); }
  // One of them begins. news: the pages this one has written.
  life() { const { p } = this; this.from = Object.fromEntries(Object.keys(FEATS).filter((id) => !p.has(id)).map((id) => [id, p.along(id)[0]])); this.news = []; this.kills = this.parries = this.looks = this.clean = this.quiet = 0; this.row = []; this.here = null; this.walked = this.time = 0; this.dog = false; this.by = null; }

  // What the last screen says of what comes next: who has woken because of this life, and the deed it has brought closest: { id, v, n }, or null.
  get woken() { return this.news.filter((k) => k.startsWith('survivors.')).map((k) => k.slice(10)).filter((id) => SURVIVORS[id]?.opens); }
  nearest() {
    let best = null; for (const id in this.from) { const [v, n] = this.p.along(id); if (this.p.has(id) || n < 2 || !(v > this.from[id])) continue; const k = v / n + (OPENS.has(id) ? 0.35 : 0); if (!best || k > best.k) best = { id, v: Math.floor(v), n, k }; } return best;
  }

  // ---- fights -----------------------------------------------------------------------------------------------------------
  sees(e) { const h = this.ctx.hero; if (!e || e.team === 'hero' || !e.type || Math.hypot(e.x - h.x, e.z - h.z) > SEES) return; this.p.finds(foePage(e.type)); if (e.spawn?.feigns) this.p.finds('foes.assise'); }
  kill({ target, attacker, result: r, other }) {
    const { p, ctx } = this, { hero } = ctx; if (target.team === 'hero' || other || !(attacker === hero || attacker?.echoOf === hero || r?.burn)) return; const w = WEAPONS[hero.weapon];
    this.sees(target); p.add('kills'); p.add('kill.' + target.type); if (target.spawn?.feigns) p.add('kill.assise'); p.most('kills', ++this.kills); if (this.here) this.here.kills++;
    if (r?.burn) { if (r.kind === 'burn') p.add('by.burn'); } else if (r?.spell) p.add('by.spell'); else { p.add('by.' + (w ? w.class : 'hand')); if (w) p.add('arm.' + hero.weapon); if (w?.poor) p.add('by.tool'); if (voidOf(hero.weapon)) p.add('by.void'); if (hero.act?.sly) { p.add('unseen'); if (ctx.run?.tally) ctx.run.tally.unseen++; } }
    if (hero.light < BRINK && hero.alive) p.add('brink');
    this.row = [...this.row.filter((t) => ctx.time - t < CHAIN), ctx.time]; p.most('chain', this.row.length);
  }
  hit({ attacker, target, result: r }) {
    const { p, ctx: { hero } } = this; if (target === hero) { this.sees(attacker); return; } if (attacker !== hero || !r || r.corpse || !(r.dmg > 0)) return; this.sees(target);
    p.add('damage', r.dmg); p.most('blow', r.dmg); if (r.spell || r.burn) return; if (r.truth) p.add('truths'); if (hero.act?.heavy) p.add('heavy');
  }
  sever({ target, seg, result: r }) { const { p, ctx: { hero } } = this; if (target === hero || r?.corpse || (target.lastBy && target.lastBy !== hero)) return; p.add('severs'); if (seg === SEG.head) p.add('heads'); }
  parry({ heavy }) { this.p.add('parries'); if (heavy) this.p.add('stops'); this.p.most('parries', ++this.parries); }
  hurt({ bite, attacker }) { if (bite > 0) { this.by = attacker?.type || null; this.clean = 0; if (this.here) this.here.hurt = true; } }
  clear() { const h = this.here; if (!h || h.hurt || !h.kills || h.over) return; h.over = true; this.p.add('clean'); this.p.most('clean', ++this.clean); }

  // ---- what he learns and what he finds ------------------------------------------------------------------------------------
  cast({ bone, what, id, thing }) { if (what !== 'sent' || pale(id)) return; this.p.add('casts'); if (id) this.p.add('cast.' + id); if (bone) { this.p.add('bones'); this.p.finds('bones.' + thing.id); } }
  card({ id, tier }) { const { p } = this, c = CARDS[id], { cards } = this.ctx.growth; p.finds('cards.' + id); if (tier === c.tiers.length && tier > 1) p.add('last'); if (c.rare === 2 && tier === 1) p.add('rare'); let n = 0; for (const k of cards.keys()) if (CARDS[k].of === c.of) n++; p.most('same', n); }
  things({ thing: t, place, found }) { const { p, ctx: { things } } = this; if (found && t) p.finds(pageOf(t)); if (!place || !things) return; p.most('weight', things.weight); p.most('void', things.onHim.filter((q) => voidOf(q.id)).length); }
  deed({ of, id }) {
    const { p } = this; if (of === 'met') { if (entry('people.' + id)) { p.add('met'); p.add('met.' + id); p.finds('people.' + id); } if (id === 'dame_eau') p.finds('people.dame'); return; }
    if (of === 'leaf') p.finds('leaves.' + id); if (of === 'heir') p.heir(id); if (of === 'hand') p.frees(); if (of === 'dog') { this.dog = true; p.finds('people.chien'); } if (of === 'dame') p.finds('people.dame'); if (of === 'wakes') { p.finds('people.dame'); return; }
    if (of === 'looks') p.most('looks', ++this.looks); p.add(of);
  }

  // ---- the road -----------------------------------------------------------------------------------------------------------
  place(build) {
    const { p, ctx } = this, { run } = ctx; this.here = { hurt: false, kills: 0, fought: ctx.director?.alive > 0, row: !!build?.spawns?.some((s) => s.gleans) }; if (!build) return;
    p.finds(build.camp ? 'fires.feu_' + build.camp : SCHOLARS.includes(build.scene) ? 'erudits.erudits_' + build.scene : `${build.biome}.${build.biome}_${build.scene}`); if (run) { p.most('step', run.step); p.most('regard', run.regard.level); }
  }
  // The first place of a life is built before it begins (run.js): it is only seen when he opens his eyes.
  zone({ build }) {
    const { p, ctx } = this, { run, net } = ctx; if (run?.state !== 'place') return; const h = this.here; if (h) { this.quiet = h.fought ? (h.kills ? 0 : this.quiet + 1) : this.quiet; p.most('quiet', this.quiet); if (h.row) p.add('row'); }
    p.add('places'); if (net?.busy) p.add('with'); this.place(build); if (this.dog && run.hound?.with && run.step >= 9) p.add('dogend'); this.walks(); p.save();
  }
  // What the tally of this life has counted since the last time.
  walks() { const { p } = this, t = this.ctx.run?.tally; if (!t) return; if (t.walked > this.walked) p.add('km', (t.walked - this.walked) / 1000); if (t.time > this.time) p.add('hours', (t.time - this.time) / 3600); this.walked = t.walked; this.time = t.time; }
  day() { const d = new Date(this.p.clock()), n = d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate(); if (n > this.p.top('day')) { this.p.most('day', n); this.p.add('days'); } }
  ends(how) { this.walks(); this.p.add(how); this.p.save(); }
  // His page among the lives he has had (src/ui/book.js).
  gone(t, won = false) {
    const { ctx, p } = this, { run, build, growth, things } = ctx, own = (k) => things?.get(k)?.id, on = Object.fromEntries(['held', 'top', 'legs', 'cape'].filter(own).map((k) => [k, own(k)])); if (run?.tried) return;
    p.buries({ t: t || p.clock(), who: growth?.who || 'vagabond', land: build ? (build.camp ? 'feu_' + build.camp : `${build.biome}_${build.scene}`) : null, by: won ? null : this.by, m: run?.tally?.walked, s: run?.tally?.time, n: run?.kills, on, won, vows: run?.oaths?.sworn });
  }
  ending() { const { p, ctx } = this, sworn = ctx.run?.oaths?.sworn || []; this.gone(0, true); for (const id of sworn) { p.finds('oaths.' + id); p.add('oath.' + id); } p.most('oaths', sworn.length); p.most('deep', ctx.meta.depth); p.most('shadow', ctx.run?.tally?.unseen); if (ctx.net?.busy) p.add('endwith'); this.ends('ends'); }

  // Every picture: what one only has to walk up to.
  look(real) {
    if ((this.wait -= real) > 0) return; this.wait = LOOKS; const { ctx } = this, { hero, build, run } = ctx, f = build?.marks?.fresque?.at; if (run?.state !== 'place' || !hero.alive) return;
    if (f && !this.here?.fresque && Math.hypot(hero.x - f.x, hero.z - f.z) < STANDS) { if (this.here) this.here.fresque = true; this.deed({ of: 'met', id: 'fresque' }); }
  }
}
