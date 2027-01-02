import { plate } from './closer.js';
import { Word } from './word.js';

// What he wants to see of what they say to each other: the lines in the corner (feed.js), the words over their heads (chat.js), or both at once.
//   ways(ui)                [{ id, text, is(), set(on) }]     is(): true, false, or null when only one of the two is on
//   await heard(ui, host)   the same, over the menu, which gives its keys and what happens when the phone is turned
export const sees = (ui, id) => ui.settings[id] !== false;
export function ways(ui) {
  const T = ui.texts.PARTY.ways, both = ['feed', 'heads'], one = (id) => ({ id, text: T[id], is: () => sees(ui, id), set: (on) => ui.setSetting(id, on) });
  return [{ id: 'all', text: T.all, is: () => (sees(ui, 'feed') === sees(ui, 'heads') ? sees(ui, 'feed') : null), set: (on) => { for (const id of both) ui.setSetting(id, on); } }, ...both.map(one)];
}

const make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };
export function heard(ui, host) {
  const { clock, texts, still } = ui, M = texts.MENU, T = texts.PARTY.ways, el = make('div', 'help6 menu6', 'opacity:0'), was = { keys: host.keys, refit: host.refit }; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title); host.append(el);
  let over = false, answer; const done = new Promise((ok) => { answer = ok; });
  const back = () => { if (over) return; over = true; host.keys = was.keys; host.refit = was.refit; el.style.pointerEvents = 'none'; clock.run(still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(); }); };
  const word = (text, size, light = 1, o = {}) => new Word(text, { face: 'small', size, seed: text.length + 3, width: 900, worn: 0.2, ...o }).set(1, light);
  const lays = () => {
    const { flat, safe } = ui, tight = ui.vh < 700, wide = Math.min(ui.vw - safe.l - safe.r - 44, 400), x = safe.l + (ui.vw - safe.l - safe.r - wide) / 2, top = safe.t + (flat ? 14 : tight ? 26 : 64), y = top + (flat ? 52 : 84), high = flat ? 54 : 62, all = [], shows = () => { for (const f of all) f(); };
    const head = make('div', 'head6', `top:${top}px`); head.append(word(T.title, flat || tight ? 30 : 36, 1.15).el);
    const list = ways(ui); let size = tight || flat ? 25 : 28; const said = (text) => word(text, size, 0.95, { left: true }); while (size > 14 && list.some((w) => { const { sheet } = said(w.text); return sheet.w * sheet.dot > wide - 122; })) size--;          // all three the same
    const rows = list.map((w, i) => {
      const row = make('div', 'row6', `left:${x}px;width:${wide}px;top:${y + i * high}px;height:${high}px`), pair = make('div', 'pair6'), name = said(w.text);
      pair.append(...[[true, M.on], [false, M.off]].map(([v, text]) => { const b = make('button'), k = word(text, 23); b.type = 'button'; b.setAttribute('aria-label', `${w.text}, ${text}`); b.append(k.el); b.onlit = (on) => k.set(1, on ? 1.6 : v === w.is() ? 1.25 : 0.42); all.push(() => { b.onlit(false); b.setAttribute('aria-pressed', String(v === w.is())); }); ui.tap(b, () => { if (v === w.is()) return; w.set(v); shows(); }); return b; }));
      row.append(name.el, pair); return row;
    });
    const press = make('div', 'ways3', `bottom:${safe.b + (flat ? 12 : tight ? 14 : 28)}px`); press.append(plate(ui, texts.DAILY.back, () => { ui.sound('ui_tick', { gain: 0.5 }); back(); }, { how: 'back', wide: 210 })); el.replaceChildren(head, ...rows, press); shows();
  };
  lays(); host.refit = lays; host.keys = { ok: back, no: back }; clock.run(still ? 0.02 : 0.25, (k) => { if (!over) el.style.opacity = k; }); return done;
}
