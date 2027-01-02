import { plate } from './closer.js';
import { Word } from './word.js';

// The languages of the game, over the menu, each one under its own name: he touches his, and everything is written again.
//   await tongues(ui, host)     -> true when he has taken another one.   host: the menu, which gives its keys and what happens when the phone is turned
//   Upright: one under the other. On its side: two columns.
const make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };
let names = null; const letters = (ui) => (names ||= typeof FontFace === 'undefined' ? Promise.resolve() : Promise.all([['names-cjk', 'U+3400-9FFF'], ['names-ko', 'U+AC00-D7A3']].map(([file, unicodeRange]) => { const f = new FontFace('VeilNames', `url(${ui.base}fonts/${file}.woff2)`, { unicodeRange }); document.fonts.add(f); return f.load().catch(() => null); })));

export async function tongues(ui, host) {
  const { clock, texts, still } = ui, M = texts.MENU, all = Object.entries(texts.TONGUES), el = make('div', 'tongues6 help6 menu6', 'opacity:0'), was = { keys: host.keys, refit: host.refit }; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', M.tongue); await letters(ui); host.append(el);
  let over = false, busy = false, answer; const done = new Promise((ok) => { answer = ok; });
  const back = (how = false) => { if (over) return; over = true; host.keys = was.keys; host.refit = was.refit; if (how) { answer(true); return; } el.style.pointerEvents = 'none'; clock.run(still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(false); }); };
  const takes = async (id) => { if (over || busy) return; if (id === texts.tongue) { back(); return; } busy = true; const ok = await ui.speaks(id); busy = false; if (ok) back(true); };
  const lays = () => {
    const { flat, safe } = ui, tight = ui.vh < 700, cols = flat ? 2 : 1, rows = Math.ceil(all.length / cols), gap = 30, wide = Math.min(ui.vw - safe.l - safe.r - 44, flat ? 620 : 400), one = (wide - gap * (cols - 1)) / cols, x = safe.l + (ui.vw - safe.l - safe.r - wide) / 2, top = safe.t + (flat ? 14 : tight ? 26 : 64), y = top + (flat ? 52 : 84), foot = safe.b + (flat ? 12 : tight ? 14 : 28), high = Math.min(58, (ui.vh - y - foot - 62) / rows);
    const head = make('div', 'head6', `top:${top}px`); head.append(new Word(M.tongue, { face: 'small', size: flat || tight ? 30 : 36, seed: 6, width: 900, worn: 0.25 }).set(1, 1.15).el);
    const list = all.map(([id, text], i) => { const b = make('button', 'tongue6', `left:${x + Math.floor(i / rows) * (one + gap)}px;width:${one}px;top:${y + (i % rows) * high}px;height:${high}px`), on6 = id === texts.tongue, w = new Word(text, { face: 'names', size: tight || flat ? 25 : 28, seed: i + 3, width: 900, worn: 0.2 }); b.type = 'button'; b.lang = texts.codeOf(id); b.setAttribute('aria-label', text); b.setAttribute('aria-pressed', String(on6)); b.append(w.el); b.onlit = (on) => w.set(1, on ? 1.6 : on6 ? 1.25 : 0.6); b.onlit(false); ui.tap(b, () => takes(id)); return b; });
    const press = make('div', 'ways3', `bottom:${foot}px`); press.append(plate(ui, texts.DAILY.back, () => { ui.sound('ui_tick', { gain: 0.5 }); back(); }, { how: 'back', wide: 210 })); el.replaceChildren(head, ...list, press);
  };
  lays(); host.refit = lays; host.keys = { ok: () => back(), no: () => back() }; clock.run(still ? 0.02 : 0.25, (k) => { if (!over) el.style.opacity = k; }); return done;
}
