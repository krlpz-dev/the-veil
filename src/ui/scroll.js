import { boxOf, xOf, yOf } from '../core/glass.js';
// Something longer than the place it has: the finger pulls it, it goes on by itself for a while, and stops at its ends. The browser is not asked: it never gets the touches of the game (ui.listen).
//   const s = scrolls(ui, box, inner, { high(), moves(y), taps(x, y) })
//     box      what one sees of it, inner: what moves in it.   high(): how high inner is, in css px.   moves(y): it stands there now.   taps(x, y): a touch that pulled nothing, from the corner of inner
//     s.to(y, quick)   s.y   s.stop()
const FAR = 8, DRAG = 3.2;
export function scrolls(ui, box, inner, { high, moves = () => {}, taps = null }) {
  let y = 0, v = 0, id = null, y0 = 0, last = 0, at = 0, far = false, x1 = 0, goal = null; const most = () => Math.max(0, high() - box.clientHeight), put = (to) => { y = Math.min(most(), Math.max(0, to)); inner.style.transform = `translateY(${-Math.round(y)}px)`; const k = most(); box.style.setProperty('--up', y > 2 ? 1 : 0); box.style.setProperty('--down', y < k - 2 ? 1 : 0); moves(y); };
  box.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (id !== null || (e.pointerType === 'mouse' && e.button)) return; id = e.pointerId; y0 = last = yOf(e); x1 = xOf(e); at = performance.now(); far = Math.abs(v) > 40; v = 0; goal = null; try { box.setPointerCapture(id); } catch { /* gone */ } });
  box.addEventListener('pointermove', (e) => { if (e.pointerId !== id) return; if (!far && Math.abs(yOf(e) - y0) < FAR) return; far = true; const now = performance.now(), d = last - yOf(e); v = v * 0.6 + (d / Math.max(4, now - at)) * 1000 * 0.4; last = yOf(e); at = now; put(y + d); });
  const ends = (e) => { if (e.pointerId !== id) return; id = null; if (performance.now() - at > 90) v = 0; if (!far && e.type === 'pointerup' && taps && Math.abs(xOf(e) - x1) < 16) { const r = boxOf(box); taps(xOf(e) - r.left, yOf(e) - r.top + y); } }; box.addEventListener('pointerup', ends); box.addEventListener('pointercancel', ends);
  box.addEventListener('wheel', (e) => { e.preventDefault(); v = 0; goal = null; put(y + e.deltaY); }, { passive: false });
  const stop = ui.clock.add((dt) => { if (!box.isConnected) return false; if (id !== null) return; if (goal !== null) { const d = goal - y; put(Math.abs(d) < 1 ? goal : y + d * Math.min(1, dt * 12)); if (Math.abs(goal - y) < 1 || y <= 0 || y >= most()) goal = null; } else if (Math.abs(v) > 6) { put(y + v * dt); v *= Math.exp(-DRAG * dt); if (y <= 0 || y >= most()) v = 0; } });
  put(0); return { get y() { return y; }, to(to, quick = false) { v = 0; if (quick || ui.still) { goal = null; put(to); } else goal = Math.min(most(), Math.max(0, to)); }, stop };
}
