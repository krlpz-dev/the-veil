import { about } from './about.js';
import { plate } from './closer.js';
import { Word } from './word.js';

// Whether he is shown what to do the first time (src/game/first.js), over the menu, and a way to be shown all of it once more. Under them, who has made the game (about.js).
//   await help(ui, host)     host: the menu, which gives its keys and what happens when the phone is turned
const make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.textContent = text; return e; };

export function help(ui, host) {
  const { clock, texts, still } = ui, M = texts.MENU, T = M.help, el = make('div', 'help6 menu6', 'opacity:0'), was = { keys: host.keys, refit: host.refit }; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title); host.append(el);
  let over = false, asked = false, answer; const done = new Promise((ok) => { answer = ok; });
  const back = () => { if (over) return; over = true; host.keys = was.keys; host.refit = was.refit; el.style.pointerEvents = 'none'; clock.run(still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(); }); };
  const word = (text, size, light = 1, o = {}) => new Word(text, { face: 'small', size, seed: text.length + 3, width: 900, worn: 0.2, ...o }).set(1, light);
  const lays = () => {
    const { flat, safe } = ui, tight = ui.vh < 700, wide = Math.min(ui.vw - safe.l - safe.r - 44, 400), x = safe.l + (ui.vw - safe.l - safe.r - wide) / 2, top = safe.t + (flat ? 14 : tight ? 26 : 64), y = top + (flat ? 52 : 84), size = tight || flat ? 25 : 28, px = `left:${x}px;width:${wide}px;`;
    const head = make('div', 'head6', `top:${top}px`); head.append(word(T.title, flat || tight ? 30 : 36, 1.15).el);
    const row = make('div', 'row6', `${px}top:${y}px;height:54px`), pair = make('div', 'pair6'), is = () => ui.settings.hints !== false, all = [[true, M.on], [false, M.off]].map(([v, text]) => { const b = make('button'), w = word(text, 23); b.type = 'button'; b.setAttribute('aria-label', `${T.show}, ${text}`); b.append(w.el); b.onlit = (on) => w.set(1, on ? 1.6 : v === is() ? 1.25 : 0.42); ui.tap(b, () => { if (v === is()) return; ui.setSetting('hints', v); shows(); }); return [v, b]; });
    pair.append(...all.map(([, b]) => b)); row.append(word(T.show, size, 0.95, { left: true }).el, pair); const says = make('p', 'says6', `${px}top:${y + 60}px`, T.says), more = make('button', 'more6', `left:${x}px;top:${y + (flat ? 116 : 136)}px`); more.type = 'button';
    const shows = () => { for (const [v, b] of all) { b.onlit(false); b.setAttribute('aria-pressed', String(v === is())); } const text = asked ? T.ready : T.again, w = word(text, size, asked ? 0.6 : 0.95, { left: true }); more.replaceChildren(w.el); more.setAttribute('aria-label', text); more.onlit = (on) => { if (!asked) w.set(1, on ? 1.6 : 0.95); }; };
    ui.tap(more, () => { if (asked) return; asked = true; ui.onAgain?.(); if (!is()) ui.setSetting('hints', true); ui.buzz(8); shows(); });
    const who = make('button', 'more6', `left:${x}px;top:${y + (flat ? 164 : 190)}px`), whose = word(texts.MENU.about.title, size, 0.95, { left: true }); who.type = 'button'; who.setAttribute('aria-label', texts.MENU.about.title); who.append(whose.el); who.onlit = (on) => whose.set(1, on ? 1.6 : 0.95); ui.tap(who, () => about(ui, el).then(() => { if (!over) lays(); }));
    const press = make('div', 'ways3', `bottom:${safe.b + (flat ? 12 : tight ? 14 : 28)}px`); press.append(plate(ui, texts.DAILY.back, () => { ui.sound('ui_tick', { gain: 0.5 }); back(); }, { how: 'back', wide: 210 })); el.replaceChildren(head, row, says, more, who, press); shows();
  };
  lays(); host.refit = lays; host.keys = { ok: back, no: back }; clock.run(still ? 0.02 : 0.25, (k) => { if (!over) el.style.opacity = k; }); return done;
}
