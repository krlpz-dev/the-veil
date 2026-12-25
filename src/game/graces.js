import { ALL, BOSS, GRACES as WAYS, asks, carried, costs, held, kept, left, near, open, weighs } from '../data/graces.js';
import { offered } from '../data/oaths.js';
import { SPELLS } from '../data/spells.js';
import { hash, makeRng } from '../core/rng.js';

// What the White Lady has given him for this life (src/data/graces.js), and the light he carries back to her.
//   takes(ids)      before he opens his eyes: she takes what it costs          has(id)          acts(id)   the same, where she goes with him: not in the last place
//   enter()         a place begins        update(dt)        gives()   what she gives once, before the first step
//   veil            the first blow of this place will do nothing (relics.js)        raises()   he should have died. True: not yet
//   limit           with others: { n, sure, seat }, how much the one who has begun this life asks for, and nobody takes more. sure: he has made up his mind. null: nothing holds him back       says(n, sure)   what he asks for himself, to the others
//   glow            how much light he has on him now          closes(won)   this life is over: what is left of it goes to her, and that is what this gives back
const HIDES = 11, LOW = 0.22, HOLDS = [0.3, 2.6], RISES = 0.6, SAFE = 2.2, STAYS = 1.6, COMES = 0.25;          // seconds nobody sees him; how little life it takes, how slow time is then and for how long; how much life she leaves him; seconds nothing can touch him; seconds she stays, and how long she takes to come
export const MORE = { finds: 2, light: 1.5, rest: 2 };          // how much further he sees what is hidden, how much more of their life the dead give him, how much longer it takes to find him
// What the White Lady can be asked, whoever he is now: his grimoire says it all, so that the first screen can ask too (src/ui/title.js). null: he has never fallen.   alone: nobody plays with him
export const offers = (profile, alone = true) => (!profile?.sum('deaths') ? null : { bank: held(profile), oaths: offered(profile, !alone), all: ALL.filter((id) => alone || !WAYS[id].alone).map((id) => ({ id, open: open(profile, id), near: near(profile, id) })) });
// What he has asked for beforehand, if it still holds: { graces, sworn }, or null.
export const holds = (o, want) => { if (!o || !want) return null; const graces = want.graces.filter((id) => o.all.some((q) => q.id === id && q.open)), sworn = want.sworn.filter((id) => left(o.oaths, graces).includes(id)), n = costs(graces); return n <= o.bank && asks(n) <= weighs(sworn) ? { graces, sworn } : null; };

export class Graces {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.her = null; this.off = [this.ctx.bus.on('kill', (e) => this.falls(e.target))]; this.reset(); }
  dispose() { for (const f of this.off) f(); this.goes(); }
  reset() { this.had = []; this.slain = []; this.rose = this.over = this.veil = this.held = false; this.asked = null; this.weight = null; this.goes(); }
  has(id) { return this.had.includes(id); }
  acts(id) { return this.has(id) && !this.run.node?.end; }
  // How much of something there is with her: one of MORE, or 1.
  more(id, what) { return this.acts(id) ? MORE[what] : 1; }
  // ---- with others
  get leads() { const { run, ctx: { net } } = this; return !!net?.busy && !!run.shared?.own; }
  // Whoever has gone holds nobody back, and whoever looks away has said what he had to say.
  get limit() { const { run, ctx: { net } } = this, a = run.shared && !run.shared.own && run.by !== null ? net?.ally(run.by) : null; return a ? { seat: a.seat, n: this.asked?.n || 0, sure: !!this.asked?.sure || a.away } : null; }
  says(n, sure) { if (!this.leads || (this.asked?.n === n && this.asked.sure === sure)) return; this.asked = { n, sure }; this.ctx.net.say('grant', { n, sure }); }
  // One of them has only just come in: he may have missed it.
  welcomes(seat) { if (this.leads && this.asked) this.ctx.net.say('grant', this.asked, seat); }
  hears(seat, n, sure) { if (seat === this.run.by && Number.isFinite(n)) this.asked = { n: Math.max(0, n), sure: !!sure }; }
  // Paid at once: whoever stops there has spent it.
  takes(ids = []) {
    const { run, ctx: { profile } } = this; this.had = [...new Set(ids)].filter((id) => ALL.includes(id)); const { limit } = this, n = costs(this.had); this.weight = limit ? limit.n : null; if (limit && n > limit.n) this.had = []; if (!this.had.length) return this;
    if (!run.tried && profile) { if (n > held(profile)) { this.had = []; return this; } profile.add('glow_out', n); for (const id of this.had) { profile.add('grace.' + id); profile.finds('graces.' + id); } profile.most('gauge', n); profile.save(); }
    this.plans(); return this;
  }
  // The way is drawn once more, with the one she leads him to. What he sees when he wakes is the same.
  plans() { if (this.has('corps')) this.run.plan = this.run.draws({ near: true }); }
  gives() {
    const { run, ctx: { magic, mind, profile } } = this; if (this.has('oubli')) run.hunt.left *= MORE.rest;
    if (this.has('sort')) { const r = makeRng(hash(run.seed, 97, run.salt || 0)), free = Object.keys(SPELLS).filter((k) => !magic.known.some((t) => t.id === k)), had = free.filter((k) => profile?.knows('spells.' + k)); if (free.length) magic.learn(r.pick(had.length ? had : free)); mind?.rests(); }
    this.enter();
  }
  // Every place, he and she. first: he has just come in from another one.
  enter(first = false) {
    const { ctx: { growth, relics, wounds } } = this; this.goes(); this.held = false; this.veil = this.acts('voile'); relics.apply(); if (this.acts('pas')) growth.fades(HIDES);
    if (first && this.acts('plaie') && wounds.worst) wounds.closes(wounds.worst);
  }
  // It took that blow. True, once.
  hides() { const had = this.veil; this.veil = false; return had; }
  raises() {
    const { ctx } = this, { hero, relics, bus } = ctx; if (!this.acts('relever') || this.rose) return false;
    this.rose = true; hero.light = relics.maxLight * RISES; hero.safe = SAFE; relics.around(5, 1.5); bus.emit('power', { hero, id: 'grace' }); this.comes(); return true;
  }
  // She stands behind him, the time one needs to know who it was.
  comes(x, z) { const { ctx: { hero, stage } } = this, s = Math.sin(hero.yaw), c = Math.cos(hero.yaw); this.goes(); this.her = stage.sprite?.('lady_wake', x ?? hero.x - s * 0.6, z ?? hero.z - c * 0.6 - 0.1, { own: 1, flip: (x ?? hero.x - s) < hero.x, y: 0.02 }) || null; this.t = 0; if (this.her) this.her.alpha = 0; }
  goes() { this.her?.remove?.(); this.her = null; }
  update(dt) {
    const { her, ctx: { hero, feel, director, bus } } = this; if (her && dt > 0) { this.t += dt; her.alpha = Math.max(0, Math.min(1, this.t / COMES, (STAYS - this.t) / 0.7)); if (this.t >= STAYS) this.goes(); }
    if (!this.held && hero.alive && hero.light < LOW && director?.engaged > 0 && this.acts('temps')) { this.held = true; feel.slow(...HOLDS); bus.emit('power', { hero, id: 'held' }); }
  }

  // ---- the light he brings back
  falls(e) { const { node } = this.run; if (BOSS[e?.type] && (node?.knight || node?.kind === 'boss') && !this.slain.includes(e.type)) this.slain.push(e.type); }
  get glow() { const { run } = this; return carried(run.node?.place || 1, this.slain, run.oaths.sworn); }
  closes(won = false) {
    const { run, ctx: { profile } } = this; if (this.over || (run.tried && !run.day) || !profile) return 0; this.over = true; const n = kept(this.glow, this.slain, won); profile.add('glow', n); profile.save(); return n;
  }
}
