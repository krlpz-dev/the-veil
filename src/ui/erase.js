import { clicks } from './gate.js';
import { Word } from './word.js';

// He takes back everything, over the menu: what is kept of him with his account, his lines in the lists of the day, the account, and what is on this phone. Google asks him once more who he is.
//   await erase(ui, host)      once he has thought better of it. When it is done the game is loaded again, as on a new phone. What he has bought is Google's to keep: it is still his.
const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
const MINE = /^(the-veil|veil\.)/, TONGUE = 'the-veil-account';          // everything the game has written here, but that he does not want to be asked
export const forgets = (store) => { const all = Array.from({ length: store.length }, (_, i) => store.key(i)); for (const k of all) if (MINE.test(k) && k !== TONGUE) store.removeItem(k); };

export async function erase(ui, host) {
  const { cloud, texts, profile } = ui, T = texts.MENU.erase, el = make('div', 'erase6'), col = make('div', 'gate6 anew6'), was = { keys: host.keys, refit: host.refit }; let busy = false, done; const over = new Promise((ok) => { done = ok; }); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.yes);
  const button = (text, fn, light = 1) => { const b = clicks(make('button', ''), fn); b.setAttribute('aria-label', text); b.append(new Word(text, { face: 'small', size: 28, seed: text.length + 3, width: 320, worn: 0.2 }).set(1, light).el); return b; }, line = (text) => make('span', '', text);
  const erases = async () => {
    if (busy) return; busy = true; const asked = cloud.erases(); col.replaceChildren(line(T.busy)); const e = await asked; busy = false; if (e) { draws(/closed|cancelled/.test(e) ? '' : /mismatch/.test(e) ? T.other : T.failed); return; }
    profile.empties(); col.replaceChildren(line(T.done), button(T.on, () => { try { forgets(localStorage); } catch { /* nothing is kept here */ } location.reload(); }));
  };
  function draws(wrong = '') { col.replaceChildren(line(T.says), ...(ui.shop && !ui.shop.shut ? [line(T.bought)] : []), ...(wrong ? [line(wrong)] : []), button(T.yes, erases), button(T.no, () => { if (!busy) done(); }, 1.25)); }
  host.keys = { no: () => { if (!busy && cloud.held.in) done(); } }; host.refit = () => {}; draws(); el.append(col); host.append(el); await over; el.remove(); host.keys = was.keys; host.refit = was.refit;
}
