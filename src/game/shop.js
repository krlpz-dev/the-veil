import { STORE } from '../app.js';

// The game that is sold (VEIL_STORE=1, src/app.js): the way is free as far as the first of those who wait on it, and one purchase opens all the rest, for good. Everywhere else there is no shop at all: shop is null, and nothing is shut.
//   FREE, before    the way until the dead knight (run.js, stops), as many lives as he wants, those who were always there (src/data/survivors.js), what he finds and does until then
//   BOUGHT          the rest of the way, the other survivors, playing with others, the road of the day
//   What he has found, done and earned before is his all the same: a survivor whose condition is already met gets up as soon as the game is bought.
// Who has paid is known by Google, and by the shell that asks it (android/app/src/store): it keeps the last answer on the phone, so that the game is whole without a network too.
//   shell   window.Shell:  owns()  shops()  buys()  restores()          it answers by window.VEIL_SHOP({ has, price, full, what })
//     price, full    as Google writes them, in his money. full: what it costs when nothing is taken off, or null
//     what           what has come of what he asked: 'bought', 'pending' (he pays elsewhere, later), 'closed' (he has thought better of it), 'none' (this account has not bought it), 'lost' (Google cannot be reached)
//   shop.shut   shop.pays: he has paid, and Google has not got it yet   buy()   restore()   on(fn): fn(shop) each time something has changed. Gives back what ends it
//   lent            those who judge the game for Google cannot buy it: an account of ours opens it for them (src/ui/lent.js, cloud.js), for as long as we leave it open
const LENT = 'the-veil-lent', box = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
export class Shop {
  constructor(shell = globalThis.Shell, world = globalThis, store = box()) { this.shell = shell; this.store = store; this.lent = false; try { this.lent = store.getItem(LENT) === '1'; } catch { /* nobody */ } this.ears = new Set(); this.waits = []; this.price = this.full = null; this.pays = false; this.own = !!shell?.owns?.(); this.has = this.own || this.lent; world.VEIL_SHOP = (o) => this.hears(o); }
  get shut() { return !this.has; }
  on(fn) { this.ears.add(fn); return () => this.ears.delete(fn); }
  hears({ has = this.own, price = this.price, full = this.full, what = null } = {}) {
    const was = this.has; this.own = !!has; this.has = this.own || this.lent; if (this.has) this.pays = false; else if (what) this.pays = what === 'pending' || (what === 'none' && this.pays); this.price = price; this.full = full === price ? null : full; if (!was && this.has) what = 'bought';
    for (const f of [...this.ears]) f(this); if (what) for (const ok of this.waits.splice(0)) ok(what);
  }
  lends(on) { if (this.lent === on) return; this.lent = on; try { if (on) this.store.setItem(LENT, '1'); else this.store.removeItem(LENT); } catch { /* until the game is closed */ } this.hears(); }
  // He only ever waits for the last thing he has asked.
  asks(how) { return new Promise((ok) => { for (const w of this.waits.splice(0)) w('closed'); if (!this.shell?.[how]) { ok('lost'); return; } this.waits.push(ok); try { this.shell[how](); } catch { this.hears({ what: 'lost' }); } }); }
  // The price, if it has not come yet.
  looks() { if (!this.price) try { this.shell?.shops?.(); } catch { /* he can still ask */ } }
  buy() { return this.asks('buys'); }
  restore() { return this.asks('restores'); }
}
export const shop = STORE ? new Shop() : null;
