import { shows } from './reach.js';

// Those who bar the road, seen before anything has moved: a painting, and the name of whoever is on it (src/ui/named.js). Every time one meets him: they are not rare, unlike all that is in src/data/seldom.js. When he has got up before that, his name comes then (lines.js).
// She who has two swords has hers with her scene (HERALDS, src/data/views.js).
//   art    the painting      near: metres from him, further than where he wakes by himself (game/ai)
export const FACED = {
  chevalier: { art: 'nave', near: 7 }, noble: { art: 'noble_seuil', near: 6 }, precedent: { art: 'revenant', near: 6.2 }, gardienne: { art: 'veille', near: 8.4 },
};
export class Nave {
  constructor(run) { this.run = run; this.ctx = run.ctx; this.waits = false; this.who = null; }
  enter() {
    const { ctx } = this; this.who = ctx.enemies.find((e) => FACED[e.type] && !e.spawn?.own) || null; const f = this.faced;
    this.waits = !!f; if (this.waits) ctx.ui.brings?.(f.art);                  // nothing else is shown there (views.js)
  }
  get faced() { return this.who ? FACED[this.who.type] : null; }
  get knight() { return this.ctx.enemies.find((e) => e.type === 'chevalier') || null; }
  // Another phone has shown it to all of them.
  seen(type) { if (this.who?.type === type) this.waits = false; }
  update() {
    if (!this.waits) return; const { run, who: k } = this, { hero, ui, director } = this.ctx; if (!k.alive || k.aware) { this.waits = false; return; }
    if (!run.playing || ui.busy || run.co.busy || !hero.alive || hero.phase !== 'free' || director.engaged > 0 || Math.hypot(k.x - hero.x, k.z - hero.z) > this.faced.near) return; this.seen(k.type); run.script(this.shows(k));
  }
  *shows(k) {
    const { run } = this, { hero, ui } = this.ctx; run.hold(); run.lines.known.add(k.type);
    yield* shows(run, 'vision', { art: FACED[k.type].art, boss: k.type }, () => hero.alive && hero.phase === 'free' && !k.aware, ['faced', k.type]); run.release();
  }
}
