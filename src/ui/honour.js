import { xOf, yOf } from '../core/glass.js';
import { FEATS } from '../data/feats.js';
import { JEWELS } from '../data/jewels.js';
import { cross } from './icons.js';
import { Mark } from './marks.js';
import { tight } from './cut.js';
import { maskInk } from './press.js';

// Something he has done for the first time: its picture and its name at the very bottom of the screen, for a moment, between the two corners: one is that of the chat, and of the cards he uses. They wait for a quiet one, and come one after the other. Nothing is stopped, nothing has to be touched: a tap anywhere on it sends it away, its cross says so, or a finger that pushes it to one side or down.
//   ui.honours(id)     a deed (src/data/feats.js).   ui.calm()   given by the game: nobody is after him
const STAYS = 3.2, COMES = 0.35, GOES = 0.6, APART = 0.5, MOST = 4, SLIP = 12, FAR = 56, FAST = 420, LOW = 14, DEEP = 90;          // pixels before it follows the finger, pixels after which it goes, pixels a second that are enough by themselves; pixels down after which it goes, and is gone
export function honours(ui, id) {
  const q = (ui.owed ||= []); if (!FEATS[id]) return; q.push(id); if (q.length > MOST) q.splice(0, q.length - MOST); if (ui.honouring) return; ui.honouring = true;          // the oldest ones are in the grimoire anyway
  const other = () => ui.busy || !!ui.chat?.open;          // something else has the bottom of the screen: a screen, or the line one writes on
  let el = null, t = -APART; ui.clock.add((dt) => {
    const free = !other() && !ui.pause && !ui.line; if (!el) { if (!q.length) return (ui.honouring = false); if (!free || !(ui.calm?.() ?? true)) { t = -APART; return; } if ((t += dt) < 0) return; el = shows(ui, q.shift()); t = 0; return; }
    if (!el.isConnected) { el = null; t = -APART; return; } if (other()) { el.style.visibility = 'hidden'; el.away = true; return; } if (el.away) { el.away = false; el.style.visibility = ''; } if (el.gone) { if (el.slides(dt)) { el.remove(); el = null; t = -APART; } return; } if (el.held) { t = Math.max(t, COMES); maskInk(el, 1); return; } t += dt; el.slides(dt); maskInk(el, t < COMES ? t / COMES : t < COMES + STAYS ? 1 : 1 - (t - COMES - STAYS) / GOES); if (t > COMES + STAYS + GOES) { el.remove(); el = null; t = -APART; }
  });
}
function shows(ui, id) {
  const { texts } = ui, el = document.createElement('div'), say = document.createElement('div'), x = cross().set(0.8), m = new Mark(FEATS[id].icon, { size: ui.vw < 400 ? 40 : 52, base: ui.base }).set(1), p = (s, css) => { const e = document.createElement('p'); if (Array.isArray(s)) for (const l of s) { const q = document.createElement('span'); q.textContent = l; e.append(q, tight(l) ? '' : ' '); } else e.textContent = s; e.style.cssText = css; say.append(e); }; el.className = 'honour'; el.setAttribute('role', 'status');
  p(texts.FEATS[id].name, `font-size:${ui.vw < 400 ? 17 : 21}px;color:#e6dcc2`); for (const j in JEWELS) if (JEWELS[j].deed === id) p([`${texts.RELICS[j].name}${tight(texts.BOOK.appeared) ? '。' : '.'}`, texts.BOOK.appeared], `color:#a9b3a4${ui.vw < 400 ? ';font-size:13.5px' : ''}`); x.canvas.classList.add('shut'); el.append(m.canvas, say, x.canvas); maskInk(el, 0); pushed(ui, el); ui.root.insertBefore(el, ui.turn); ui.sound('page_touch', { gain: 0.35, rate: 0.75 }); return el;
}
// Under the finger. gone: which way it leaves, -1 or 1. slides(dt): one picture of it, true once it is out of sight.
function pushed(ui, el) {
  let id = null, x0 = 0, y0 = 0, down = 0, x = 0, v = 0, at = 0; const put = () => { el.style.transform = x || down ? `translate(calc(-50% + ${x.toFixed(1)}px),${down.toFixed(1)}px)` : ''; el.style.opacity = 1 - Math.min(1, Math.abs(x) / (ui.vw * 0.8) + down / DEEP); };
  el.slides = (dt) => { if (el.sinks) { down += dt * 420; put(); return down > DEEP; } if (el.gone) { x += el.gone * dt * ui.vw * 4; put(); return Math.abs(x) > ui.vw * 0.8; } if (x || down) { const k = Math.exp(-dt * 16); x = Math.abs(x) < 1 ? 0 : x * k; down = down < 1 ? 0 : down * k; put(); } return false; };
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (id !== null || el.gone || e.button) return; id = e.pointerId; x0 = xOf(e) - x; y0 = yOf(e) - down; v = 0; at = e.timeStamp; el.held = true; try { el.setPointerCapture(id); } catch { /* gone */ } });
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; const d = xOf(e) - x0, to = Math.abs(d) < SLIP ? 0 : d - Math.sign(d) * SLIP, dt = e.timeStamp - at; if (dt > 0) { v += ((to - x) / dt * 1000 - v) * 0.5; at = e.timeStamp; } x = to; down = Math.max(0, yOf(e) - y0 - SLIP); put(); });
  el.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = null; el.held = false; const still = !x && !down; if (down > LOW && down > Math.abs(x)) el.sinks = el.gone = 1; if (el.sinks || still || Math.abs(x) > FAR || (Math.abs(v) > FAST && v * x > 0)) { el.gone = Math.sign(x) || 1; if (still) el.sinks = 1; ui.sound('ui_tick', { gain: 0.6 }); ui.buzz(7); } });
  el.addEventListener('pointercancel', (e) => { if (e.pointerId === id) { id = null; el.held = false; } });
}
