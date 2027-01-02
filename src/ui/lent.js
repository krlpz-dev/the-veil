import { clicks } from './gate.js';
import { Word } from './word.js';

// Those who judge the game for Google can neither buy it nor use an account of theirs: they are given a code, and with it an account of ours that has everything (src/game/cloud.js, shop.js). Nobody can guess it, and it is shut as soon as they have done.
//   await lent(ui, host)     once he has thought better of it. With the right code the game is loaded again, whole.
const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
export async function lent(ui, host) {
  const { cloud, shop } = ui, T = ui.texts.MENU.about.lent, el = make('div', 'erase6 lent6'), col = make('div', 'gate6 anew6'), f = make('input', ''), says = make('span', '', T.says), was = { keys: host.keys, refit: host.refit }; let busy = false, done; const over = new Promise((ok) => { done = ok; }); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.says);
  const button = (text, fn, light) => { const b = clicks(make('button', ''), fn); b.setAttribute('aria-label', text); b.append(new Word(text, { face: 'small', size: 28, seed: text.length + 3, width: 320, worn: 0.2 }).set(1, light).el); return b; };
  const goes = async () => { const code = f.value.trim(); if (busy || !code) return; busy = true; f.blur(); says.textContent = T.busy; const e = await cloud.enter(code); busy = false; if (e) { says.textContent = /invalid|wrong|disabled|not-found|missing/.test(e) ? T.wrong : T.lost; return; } shop.lends(true); location.reload(); };
  f.type = 'text'; f.maxLength = 64; f.autocomplete = 'off'; f.autocapitalize = 'none'; f.spellcheck = false; f.enterKeyHint = 'go'; f.setAttribute('aria-label', T.says); for (const n of ['touchstart', 'touchmove', 'pointerdown', 'pointerup', 'selectstart', 'contextmenu']) f.addEventListener(n, (e) => e.stopPropagation(), { passive: true }); f.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') goes(); });
  const row = make('div', 'two6'), no = () => { if (!busy) done(); }; row.append(button(T.no, no, 0.8), button(T.yes, goes, 1.3)); host.keys = { ok: goes, no }; host.refit = () => {}; col.append(says, f, row); el.append(col); host.append(el); await over; el.remove(); Object.assign(host, was);
}
