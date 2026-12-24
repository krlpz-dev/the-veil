import { Word } from './word.js';

// The language, in the corner at the bottom left: both words, the one that is spoken is lit. A touch anywhere on them and it is the other one.
//   const c = tongues(ui, el, () => {...})   changed: the words are the other ones now, what is on the screen has to be written again.   c.ink(k)   0..1
export function tongues(ui, el, changed) {
  const { texts } = ui, all = texts.TONGUES, b = document.createElement('button'); let ink = 0;
  b.type = 'button'; b.style.cssText = 'position:absolute;left:calc(14px + var(--l));bottom:calc(8px + var(--b));min-width:92px;height:76px;padding:0;display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:7px;z-index:2';
  const words = Object.entries(all).map(([id, name], i) => { const w = new Word(name, { size: 22, width: 200, seed: 5 + i, worn: 0.15 }); b.append(w.el); return [id, w]; });
  const show = (lit) => { const next = Object.keys(all).find((id) => id !== texts.tongue); b.lang = next; b.setAttribute('aria-label', all[next]); for (const [id, w] of words) w.set(ink, lit ? 1.5 : id === texts.tongue ? 1.15 : 0.5); }; show();
  b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.onlit = show;
  ui.tap(b, () => { ui.speaks(b.lang); show(); changed?.(); });
  el.append(b); return { el: b, ink: (k) => { if (k !== ink) { ink = k; show(); } }, remove: () => b.remove() };
}
