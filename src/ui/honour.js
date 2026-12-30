import { xOf } from '../core/glass.js';
import { FEATS } from '../data/feats.js';
import { JEWELS } from '../data/jewels.js';
import { Mark } from './marks.js';
import { maskInk } from './press.js';

// Something he has done for the first time: its picture and its name at the top of the screen, for a moment. It covers what is up there. They wait for a quiet one, and come one after the other. Nothing is stopped, nothing has to be touched: a tap sends it away, or a finger that pushes it to one side.
//   ui.honours(id)     a deed (src/data/feats.js).   ui.calm()   given by the game: nobody is after him
const STAYS = 3.2, COMES = 0.35, GOES = 0.6, APART = 0.5, MOST = 4, SLIP = 12, FAR = 56, FAST = 420;          // pixels before it follows the finger, pixels after which it goes, pixels a second that are enough by themselves
export function honours(ui, id) {
  const q = (ui.owed ||= []); if (!FEATS[id]) return; q.push(id); if (q.length > MOST) q.splice(0, q.length - MOST); if (ui.honouring) return; ui.honouring = true;          // the oldest ones are in the grimoire anyway
  let el = null, t = -APART; ui.clock.add((dt) => {
    const free = !ui.busy && !ui.pause && !ui.line; if (!el) { if (!q.length) return (ui.honouring = false); if (!free || !(ui.calm?.() ?? true)) { t = -APART; return; } if ((t += dt) < 0) return; el = shows(ui, q.shift()); t = 0; return; }
    if (!el.isConnected) { el = null; t = -APART; return; } el.style.visibility = ui.busy ? 'hidden' : ''; if (ui.busy) return; if (el.gone) { if (el.slides(dt)) { el.remove(); el = null; t = -APART; } return; } if (el.held) { t = Math.max(t, COMES); maskInk(el, 1); return; } t += dt; el.slides(dt); maskInk(el, t < COMES ? t / COMES : t < COMES + STAYS ? 1 : 1 - (t - COMES - STAYS) / GOES); if (t > COMES + STAYS + GOES) { el.remove(); el = null; t = -APART; }
  });
}
function shows(ui, id) {
  const { texts } = ui, el = document.createElement('div'), say = document.createElement('div'), m = new Mark(FEATS[id].icon, { base: ui.base }).set(1), p = (s, css) => { const e = document.createElement('p'); e.textContent = s; e.style.cssText = css; say.append(e); }; el.className = 'honour'; el.setAttribute('role', 'status');
  p(texts.FEATS[id].name, 'font-size:22px;color:#e6dcc2'); for (const j in JEWELS) if (JEWELS[j].deed === id) p(`${texts.RELICS[j].name}. ${texts.BOOK.appeared}`, 'color:#a9b3a4'); el.append(m.canvas, say); maskInk(el, 0); pushed(ui, el, [m.canvas, say]); ui.root.insertBefore(el, ui.turn); ui.sound('page_touch', { gain: 0.35, rate: 0.75 }); return el;
}
// Under the finger. gone: which way it leaves, -1 or 1. slides(dt): one picture of it, true once it is out of sight.
function pushed(ui, el, what) {
  let id = null, x0 = 0, x = 0, v = 0, at = 0; const put = () => { for (const e of what) e.style.transform = x ? `translateX(${x.toFixed(1)}px)` : ''; el.style.opacity = 1 - Math.min(1, Math.abs(x) / (ui.vw * 0.8)); };
  el.slides = (dt) => { if (el.gone) { x += el.gone * dt * ui.vw * 4; put(); return Math.abs(x) > ui.vw * 0.8; } if (x) { x = Math.abs(x) < 1 ? 0 : x * Math.exp(-dt * 16); put(); } return false; };
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (id !== null || el.gone || e.button) return; id = e.pointerId; x0 = xOf(e) - x; v = 0; at = e.timeStamp; el.held = true; try { el.setPointerCapture(id); } catch { /* gone */ } });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const d = xOf(e) - x0, to = Math.abs(d) < SLIP ? 0 : d - Math.sign(d) * SLIP, dt = e.timeStamp - at; if (dt > 0) { v += ((to - x) / dt * 1000 - v) * 0.5; at = e.timeStamp; } x = to; put(); });
  el.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = null; el.held = false; const still = !x; if (still || Math.abs(x) > FAR || (Math.abs(v) > FAST && v * x > 0)) { el.gone = Math.sign(x) || 1; ui.sound('ui_tick', { gain: 0.6 }); ui.buzz(7); } });
  el.addEventListener('pointercancel', (e) => { if (e.pointerId === id) { id = null; el.held = false; } });
}
