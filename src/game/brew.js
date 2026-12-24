import { BREWS, ITEMS } from '../data/items.js';
import { thing } from './things.js';

// Three herbs and an empty vial make a potion (BREWS, src/data/items.js). The vial is what is left of the last one he has drunk; now and then somebody had one in his pocket (pockets.js).
//   joins()    he has just found the last thing it takes: he sees them together, and brews it or leaves them as they are (src/ui/join.js)
//   wants()    he has asked for it himself, in his bag: it is done as soon as he has closed it
const POTION = 'flask';

export class Brew {
  constructor(run) {
    this.run = run; this.ctx = run.ctx; this.wish = this.sure = this.drinks = false; const { bus } = this.ctx;
    this.off = [bus.on('things', (e) => { if (e.found && !this.drinks) this.finds(e.thing); }), bus.on('use', (e) => { const left = e.what === 'done' && e.hero === this.ctx.hero && ITEMS[e.thing?.id]?.leaves; if (left) this.keeps(left); })];
  }
  dispose() { for (const f of this.off) f(); }
  reset() { this.wish = this.sure = false; }

  // It is only shown to him by the thing that was missing, not by every herb that comes after.
  finds(t) { const { things } = this.ctx, { of } = BREWS[POTION], n = of.filter((id) => id === t.id).length; if (n && things.inBag.filter((q) => q.id === t.id).length === n && things.brews(POTION)) this.wish = true; }
  // He has drunk. The vial goes back into his bag, or lies at his feet when there is no room in it.
  keeps(id) { const { things } = this.ctx; if (things.has(id)) return; const t = thing(id); this.drinks = true; if (!things.accept(t)) this.run.marks.left([t]); this.drinks = false; }

  can(t = null) { return (!t || BREWS[POTION].of.includes(t.id)) && !!this.ctx.things.brews(POTION); }
  wants() { if (this.can()) this.wish = this.sure = true; }
  *joins() {
    if (!this.wish) return; const { sure } = this, { ui, things } = this.ctx, of = things.brews(POTION); this.reset(); if (!of || !ui.joins) return;
    yield ui.joins({ of, whole: thing(POTION), asks: !sure, makes: () => things.brew(POTION) });
  }
  *shows() { const { run } = this, waits = !this.ctx.net?.busy; run.hold(); if (waits) run.pause(); yield* this.joins(); if (waits) run.resume(); run.release(); }
  // Every picture.
  update() { const { run } = this, { ui, hero, director } = this.ctx; if (this.wish && run.playing && !ui.busy && !run.co.busy && !run.g.paused && hero.alive && hero.phase === 'free' && !(director.engaged > 0)) run.script(this.shows()); }
}
