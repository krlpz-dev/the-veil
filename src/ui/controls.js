import { hands } from '../data/hands.js';
import { cross } from './icons.js';
import { scrolls } from './scroll.js';
import { Word } from './word.js';

// All that his thumbs can ask for (src/core/input.js), over the menu: what it does on the left, the gesture on the right, and nothing else. A cross at the top on the right goes back.
//   await controls(ui, host)     host: the menu, which gives its keys and what happens when the phone is turned
//   A keyboard and a mouse are only told where there is a mouse, a gamepad where one is plugged in. On its side: two columns.
const TOUCH = ['moves', 'fight', 'magic', 'bag', 'world', 'party'];
const make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.textContent = text; return e; };
const mouse = () => matchMedia('(any-pointer:fine)').matches, pad = () => !!navigator.getGamepads && [...navigator.getGamepads()].some((g) => g?.connected);

export function controls(ui, host) {
  const { clock, texts } = ui, T = texts.CONTROLS, el = make('div', 'keys6', 'opacity:0'), was = { keys: host.keys, refit: host.refit }; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title); host.append(el);
  let s = null, over = false, answer; const done = new Promise((ok) => { answer = ok; });
  const back = () => { if (over) return; over = true; host.keys = was.keys; host.refit = was.refit; el.style.pointerEvents = 'none'; clock.run(ui.still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => { s?.stop(); el.remove(); answer(); }); };
  const part = (id) => { const p = make('section'), d = make('dl'), h = new Word(T[id].title, { face: 'small', left: true, size: 25, seed: id.length + 4, width: 900, worn: 0.2 }).set(1, 1.1); for (const [what, how] of T[id].rows) { const r = make('div'); r.append(make('dt', '', '', what), make('dd', '', '', hands(how))); d.append(r); } p.append(h.el, d); return p; };
  const lays = () => {
    const { flat, safe } = ui, at = s ? s.y / Math.max(1, s.high) : 0, tight = ui.vh < 700, top = safe.t + (flat ? 10 : tight ? 12 : 26), wide = Math.min(ui.vw - safe.l - safe.r - (flat ? 136 : 40), flat ? 900 : 460), left = safe.l + (ui.vw - safe.l - safe.r - wide) / 2; s?.stop();
    const title = new Word(T.title, { face: 'small', size: flat || tight ? 30 : 36, seed: 6, width: 900, worn: 0.25 }).set(1, 1.15), head = make('div', 'head6', `top:${top}px`), box = make('div', 'box6', `left:${left}px;width:${wide}px;top:${top + (flat ? 42 : tight ? 52 : 66)}px;bottom:${flat ? 0 : safe.b}px`), inner = make('div', 'in6'); head.append(title.el); inner.style.paddingBottom = `${(flat ? safe.b : 0) + 30}px`;
    const x = cross(), shut = make('button', 'icon', 'right:calc(6px + var(--r));top:calc(2px + var(--t))'); x.set(0.95); shut.type = 'button'; shut.setAttribute('aria-label', texts.PACK.close); shut.append(x.canvas); shut.onlit = (on) => x.set(on ? 1.6 : 0.95); ui.tap(shut, back);
    inner.append(...[...TOUCH, ...(mouse() ? ['keyboard'] : []), ...(pad() ? ['gamepad'] : [])].map(part)); inner.classList.toggle('two6', flat); box.append(inner); el.replaceChildren(head, box, shut);
    s = scrolls(ui, box, inner, { high: () => inner.offsetHeight }); s.high = inner.offsetHeight; s.to(at * s.high, true);
  };
  lays(); host.refit = lays; host.keys = { ok: back, no: back }; clock.run(ui.still ? 0.02 : 0.25, (k) => { if (!over) el.style.opacity = k; }); return done;
}
