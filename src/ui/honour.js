import { FEATS } from '../data/feats.js';
import { JEWELS } from '../data/jewels.js';
import { Mark } from './marks.js';
import { maskInk } from './press.js';

// Something he has done for the first time: its picture and its name at the top of the screen, for a moment. They wait for a quiet one, and come one after the other. Nothing is stopped, nothing has to be touched.
//   ui.honours(id)     a deed (src/data/feats.js).   ui.calm()   given by the game: nobody is after him
const STAYS = 3.2, COMES = 0.35, GOES = 0.6, APART = 0.5, MOST = 4;
export function honours(ui, id) {
  const q = (ui.owed ||= []); if (!FEATS[id]) return; q.push(id); if (q.length > MOST) q.splice(0, q.length - MOST); if (ui.honouring) return; ui.honouring = true;          // the oldest ones are in the grimoire anyway
  let el = null, t = -APART; ui.clock.add((dt) => {
    const free = !ui.busy && !ui.pause && !ui.line; if (!el) { if (!q.length) return (ui.honouring = false); if (!free || !(ui.calm?.() ?? true)) { t = -APART; return; } if ((t += dt) < 0) return; el = shows(ui, q.shift()); t = 0; return; }
    if (!el.isConnected) { el = null; t = -APART; return; } el.style.visibility = ui.busy ? 'hidden' : ''; if (ui.busy) return; t += dt; maskInk(el, t < COMES ? t / COMES : t < COMES + STAYS ? 1 : 1 - (t - COMES - STAYS) / GOES); if (t > COMES + STAYS + GOES) { el.remove(); el = null; t = -APART; }
  });
}
function shows(ui, id) {
  const { texts } = ui, el = document.createElement('div'), say = document.createElement('div'), m = new Mark(FEATS[id].icon).set(1), p = (s, css) => { const e = document.createElement('p'); e.textContent = s; e.style.cssText = css; say.append(e); }; el.className = 'honour'; el.setAttribute('role', 'status'); m.canvas.style.background = '#0c0c0d';
  p(texts.FEATS[id].name, 'font-size:22px;color:#e6dcc2'); for (const j in JEWELS) if (JEWELS[j].deed === id) p(`${texts.RELICS[j].name}. ${texts.BOOK.appeared}`, 'color:#a9b3a4'); el.append(m.canvas, say); maskInk(el, 0); ui.root.insertBefore(el, ui.turn); ui.sound('page_touch', { gain: 0.35, rate: 0.75 }); return el;
}
