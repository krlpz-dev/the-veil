import { profile as mine } from '../game/profile.js';
import { official } from './gate.js';

// ?anew at the end of the address: he begins his grimoire again (profile.forgets), here and in his account, after having been asked once. No door of the game leads here. It looks like the way in with his account (gate.js): nothing but the dark and a few words.
//   await anew(ui)      once he has erased it, or has gone on without
const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };

export async function anew(ui, profile = mine) {
  const { cloud, texts } = ui, T = texts.MENU.anew, A = texts.BOOK.account, el = ui.open('gate', 'black'), col = make('div', 'gate6 anew6'); let busy = false, failed = false, done; const over = new Promise((ok) => { done = ok; });
  const button = (text, fn) => { const b = make('button', 'without', text); b.type = 'button'; b.addEventListener('touchstart', (e) => e.stopPropagation(), { passive: true }); b.addEventListener('click', fn); return b; }, line = (text) => make('span', '', text);
  const enters = async () => { if (busy) return; busy = true; draws(); const e = await cloud.enter(); busy = false; failed = !!e && !/closed|cancelled/.test(e); draws(); };
  const erases = async () => {
    if (busy) return; busy = true; draws(); const his = !!cloud.held.in; await cloud.going; if (!profile.forgets()) { col.replaceChildren(line(T.full), button(T.on, done)); return; }
    if (his) await cloud.sync(); col.replaceChildren(line(his && cloud.state !== 'in' ? T.kept : T.done), button(T.on, done));
  };
  function draws() { if (busy || cloud.state === 'busy') { col.replaceChildren(line(A.busy)); return; } const out = cloud.state === 'out'; col.replaceChildren(line(T.says), ...(out ? [line(failed ? A.refused : T.here), official(ui, enters)] : []), button(T.yes, erases), button(T.no, done)); }
  el.append(col); el.onclose = done; if (cloud.state === 'out') { cloud.ready().catch(() => {}); if (cloud.held.in) { busy = true; draws(); await cloud.wakes(); busy = false; } } draws(); await over;
}
