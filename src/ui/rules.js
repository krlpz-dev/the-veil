import { clicks } from './gate.js';
import { Word } from './word.js';

// What one may not do to the others, before anything of his is seen by them: he asks somebody to come with him (party.js), or his name goes in the list of the day (daily.js). Google asks for it in the game that is sold. Once he has agreed he is not asked again on this phone, unless the rules change: then NTH does.
//   await rules(ui, host)     true: he agrees, now or long ago
const KEY = 'the-veil-rules', NTH = '1', box = () => { try { return globalThis.localStorage ?? null; } catch { return null; } };
const make = (tag, cls, text) => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };
export const agreed = (store = box()) => { try { return store.getItem(KEY) === NTH; } catch { return false; } }, agrees = (store = box()) => { try { store.setItem(KEY, NTH); } catch { /* he will be asked again */ } };

export async function rules(ui, host, store = box()) {
  if (agreed(store)) return true;
  const T = ui.texts.PARTY.rules, el = make('div', 'erase6 rules6' + (ui.flat ? ' flat6' : '')), col = make('div', 'gate6 anew6'), was = { keys: host.keys, refit: host.refit, covered: host.covered }; let done; const over = new Promise((ok) => { done = ok; }); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title);
  const word = (text, size, light) => new Word(text, { face: 'small', size, seed: text.length + 3, width: Math.min(360, ui.vw - 32), worn: 0.2 }).set(1, light).el, button = (text, fn, light) => { const b = clicks(make('button', ''), () => { ui.sound('ui_tick', { gain: 0.5 }); fn(); }); b.setAttribute('aria-label', text); b.append(word(text, 28, light)); return b; }, row = make('div', 'two6');
  const yes = () => { agrees(store); done(true); }, no = () => done(false); row.append(button(T.no, no, 0.8), button(T.yes, yes, 1.3)); const head = make('div', 'head6'); head.append(word(T.title, 30, 1.15)); col.append(head, ...T.says.map((s) => make('span', '', s)), row);
  host.covered = true; host.keys = { ok: yes, no }; host.refit = () => el.classList.toggle('flat6', !!ui.flat); el.onpointerdown = (e) => e.stopPropagation(); el.append(col); host.append(el); const how = await over; el.remove(); Object.assign(host, was); return how;
}
