import { price } from '../data/prices.js';
import * as TEXTS from '../data/texts.js';
import { wordsOf } from '../ui/stuff.js';
import { thing } from './things.js';

// The man behind the grille (src/data/meets.js: preteur). He gives good money for a thing, more than any trader, ties a label to it and puts it with the others. On the label there is the name of whoever left it.
// It stays there when he dies. Whoever comes after him can have it back for what was lent on it: meta.pawn { kind, id, left?, make?, lent }. As long as something is there, the town has him in it (src/world/plan.js: strangers).
// It counts as what a life may take from another one (meta.js: inherits): who has had his share is shown it and goes without.
const LENDS = 0.9, MOST = 3, LEAST = 6;                                            // of what it is worth, where a trader gives a third; how many things he looks at; nothing under that many coins
const nameOf = (t) => wordsOf(TEXTS, t).name;
const KINDS = /^(weapon|wear|relic)$/;
export class Pawn {
  constructor(me) { const { id, x, z, flip, s = 1 } = me.at.door; this.me = me; this.sprite = me.ctx.stage.sprite?.(id, x, z, { s, flip }); this.body = null; this.here = true; this.gone = false; this.high = 1.35; this.kneels = false; }
  get left() { return this.me.ctx.meta?.pawn || null; }
  get shared() { const { ctx } = this.me; return ctx.kit.meta.inherited(ctx.meta); }
  // What he could leave there, the dearest first. Not what he has in his hand.
  get all() { const { things } = this.me.ctx, { at } = things; return Object.keys(at).filter((p) => p !== 'held' && at[p] && KINDS.test(at[p].kind) && !at[p].black && lent(at[p]) >= LEAST).map((p) => at[p]).sort((a, b) => price(b) - price(a)).slice(0, MOST); }
  page() {
    const T = TEXTS.ENCOUNTERS.preteur, { left } = this, texts = {}, cost = {}, ways = [], theirs = left && !this.mine, no = theirs && this.shared; this.shown = this.all;
    if (no) this.shown = []; else if (left) { ways.push('back'); texts.back = T.back.replace('{thing}', nameOf(left)); cost.back = left.lent; } else this.shown.forEach((t, i) => { ways.push('lend' + i); texts['lend' + i] = T.lend.replace('{thing}', nameOf(t)).replace('{coins}', lent(t)); });
    return { ways: [...ways, 'no'], texts, price: cost, line: no ? T.refused.replace('{thing}', nameOf(left)) : theirs ? T.theirs.replace('{thing}', nameOf(left)) : left ? T.yours : this.shown.length ? T.line : T.nothing, ends: { ...Object.fromEntries(this.shown.map((_, i) => ['lend' + i, T.lent])), back: T.returned, no: T.left } };
  }
  plays(way) {
    const { ctx, run } = this.me, { things, kit, bus } = ctx;
    if (way === 'back') { const { left } = this; if (!left || (!this.mine && this.shared) || !things.pay(left.lent)) return 'no'; this.owes = thing(left.id, left.left, left.make); run.g.remember(kit.meta.pawns, null); if (!this.mine) { run.g.remember(kit.meta.inherits); bus.emit('deed', { of: 'ville_pawn' }); } return way; }
    const t = this.shown?.[+way.slice(4)]; if (/^lend/.test(way) && t && !this.left) { const n = lent(t); things.lose(t); things.earn(n); run.g.remember(kit.meta.pawns, { kind: t.kind, id: t.id, ...(t.left > 0 && { left: t.left }), ...(t.make && { make: t.make }), lent: n }); this.mine = true; } return way;
  }
  stays(how) { return how !== 'back'; }
  turns() {}
  *ends(how) { const { run, at } = this.me; if (how !== 'back' || !this.owes) return; const t = this.owes; this.owes = null; yield* run.marks.offers([t], { x: at.at?.x ?? at.x, z: at.z + 0.35, high: 1.05 }); }
  update() { const { me: { ctx: { hero, audio }, at } } = this; if (!this.heard && hero.alive && Math.hypot(hero.x - at.x, hero.z - at.z) < 5) { this.heard = true; audio.stuff?.('coins', { dur: 0.6, gain: 0.25, x: at.x - hero.x, z: at.z - hero.z }); } }
  struck() { return false; }
  dispose() { this.sprite?.remove(); }
}
export const lent = (t) => Math.round(price(t) * LENDS);
