import { SITE } from '../app.js';
import { plate } from './closer.js';
import { lent } from './lent.js';
import { scrolls } from './scroll.js';
import { Word } from './word.js';

// Who has made what is heard and seen here and wants to be named, and the three pages of the site that everybody must be able to find: what is kept of him, what one may not do to the others, how he takes it all back. Under the name of the game, the door of those who judge it (lent.js).
//   await about(ui, host)     host: the page under it, which gives its keys and what happens when the phone is turned
const make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.textContent = text; return e; };
export const PAGES = { privacy: 'confidentialite', rules: 'regles', erase: 'suppression' };
// The browser of the phone opens it: the application itself leads nowhere.
export const opens = (page, tongue) => { const at = `${page}/?lang=${tongue}`; if (globalThis.Shell?.opens) globalThis.Shell.opens(at); else globalThis.open?.(SITE + at, '_blank', 'noopener'); };

export function about(ui, host) {
  const { clock, texts, still } = ui, T = texts.MENU.about, el = make('div', 'help6 menu6 about6', 'opacity:0'), was = { keys: host.keys, refit: host.refit }; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title); host.append(el);
  let over = false, s = null, answer; const done = new Promise((ok) => { answer = ok; });
  const back = () => { if (over) return; over = true; s?.stop(); host.keys = was.keys; host.refit = was.refit; el.style.pointerEvents = 'none'; clock.run(still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(); }); };
  const word = (text, size, light = 1, o = {}) => new Word(text, { face: 'small', size, seed: text.length + 3, width: 900, worn: 0.2, ...o }).set(1, light);
  const lays = () => {
    s?.stop(); const { flat, safe } = ui, tight = ui.vh < 700, wide = Math.min(ui.vw - safe.l - safe.r - 44, 400), x = safe.l + (ui.vw - safe.l - safe.r - wide) / 2, top = safe.t + (flat ? 14 : tight ? 26 : 64), y = top + (flat ? 46 : 66), foot = safe.b + (flat ? 12 : tight ? 14 : 28);
    const head = make('div', 'head6', `top:${top}px`); head.append(word(T.title, flat || tight ? 30 : 36, 1.15).el); const box = make('div', 'rolls6', `left:${x}px;width:${wide}px;top:${y}px;bottom:${foot + 64}px`), inner = make('div'), links = [];
    for (const [id, page] of Object.entries(PAGES)) { const b = make('button', 'link6'), w = word(T[id], tight || flat ? 25 : 28, 0.95, { left: true }); b.type = 'button'; b.setAttribute('aria-label', T[id]); b.append(w.el); b.addEventListener('click', (e) => { if (!e.detail) opens(page, texts.tongue); }); inner.append(b); links.push([b, page]); }          // a finger is heard by the roll itself, which has to tell a touch from a pull
    const made = make('p', 'made6', '', `${texts.TITLE}${ui.version ? ` ${ui.version}` : ''}`); inner.append(made, ...T.credits.map((c) => make('p', '', '', c))); box.append(inner);
    const press = make('div', 'ways3', `bottom:${foot}px`); press.append(plate(ui, texts.DAILY.back, () => { ui.sound('ui_tick', { gain: 0.5 }); back(); }, { how: 'back', wide: 210 })); el.replaceChildren(head, box, press);
    s = scrolls(ui, box, inner, { high: () => inner.offsetHeight, taps: (_, at) => { const l = links.find(([b]) => at >= b.offsetTop && at < b.offsetTop + b.offsetHeight); if (ui.shop && at >= made.offsetTop - 12 && at < made.offsetTop + made.offsetHeight + 8) lent(ui, el); else if (l) { ui.sound('ui_tick', { gain: 0.5 }); ui.buzz(8); opens(l[1], texts.tongue); } } });
  };
  lays(); host.refit = lays; host.keys = { ok: back, no: back }; clock.run(still ? 0.02 : 0.25, (k) => { if (!over) el.style.opacity = k; }); return done;
}
