import { boxOf } from '../core/glass.js';

// What has just been said, low on the side of the thumb that walks: one line over the other, the last one on top. Each stays for a while, then fades and is gone; all of them can be read again in the list (chat.js).
// It lets the thumbs through. Where it stands a thumb walks as it does anywhere else, and only a short touch is for it.
//   adds(m)          m: { own, name, text }        step(dt, on)   on: he is playing, and wants to see it. Hidden, nothing in it grows older
//   has(x, y)        css px: is there something to read at this place?
const STAYS = 9, FADES = 2.5, COMES = 0.2, FALLS = 0.25, HURRY = 0.4, MANY = 8, SEEN = 0.25;          // seconds: read, fading, coming, the gap it leaves closes, when there is no room left; how many at most; fainter than that it cannot be touched
const ROOM = { up: 0.19, flat: 0.44 };                                                              // how much of the height it may take: under the words of the game when the phone stands, beside them when it lies
const make = (tag, text) => { const e = document.createElement(tag); e.textContent = text; return e; };

export class Feed {
  constructor(ui, before) { this.ui = ui; this.all = []; const el = (this.el = document.createElement('div')); el.className = 'feed9'; el.style.display = 'none'; el.setAttribute('role', 'log'); ui.root.insertBefore(el, before); }
  adds(m) { const el = make('p', ''); if (m.own) el.className = 'own'; el.append(make('b', m.name), ' ', m.text); el.style.opacity = 0; this.el.prepend(el); this.all.unshift({ m, el, age: 0, left: STAYS + FADES }); }
  step(dt, on) {
    const { all, el, ui } = this, there = on && all.length > 0; if (there !== this.there) { this.there = there; el.style.display = there ? '' : 'none'; } if (!there) return;
    el.classList.toggle('right', ui.lefty); const room = ui.vh * ROOM[ui.flat ? 'flat' : 'up']; let h = 0;
    for (const [i, q] of all.entries()) { q.tall = q.el.offsetHeight; h += q.tall; if (i && (h > room || i >= MANY)) q.left = Math.min(q.left, HURRY); }
    for (const q of [...all]) {
      q.age += dt; q.left -= dt; if (q.left <= -FALLS) { q.el.remove(); all.splice(all.indexOf(q), 1); continue; }
      q.v = Math.max(0, Math.min(1, q.age / COMES, q.left / FADES)); q.el.style.opacity = q.v.toFixed(2); q.el.style.marginBottom = q.left < 0 ? `${((q.left / FALLS) * q.tall).toFixed(1)}px` : '';
    }
  }
  has(x, y) { return !!this.there && this.all.some((q) => { if (!(q.v > SEEN)) return false; const r = boxOf(q.el); return x > r.left - 6 && x < r.right + 6 && y > r.top - 3 && y < r.bottom + 3; }); }
  drops(which) { for (const q of this.all) if (which(q.m)) q.el.remove(); this.all = this.all.filter((q) => !which(q.m)); }          // of whoever he does not want to read any more (chat.js)
  clear() { for (const q of this.all) q.el.remove(); this.all.length = 0; this.step(0, false); }
}
