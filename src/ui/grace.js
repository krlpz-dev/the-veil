import { Sheet, grid, level } from './press.js';

// He has reached a level: light falls on him from above, once, and it is gone within a second. It comes quickly and goes slowly, and never twice in a row: nothing here may blink.
//
//   grace(ui, x, y)      x, y: his feet, in css px      false: there was one a moment ago, or a page is open
const COMES = 0.08, GOES = 0.95, REST = 2.5, WIDE = 80;                      // seconds; dots: the picture of the ray
const LIT = [0, 0x3cc9e6ee, 0x8cd6eef4, 0xe6e4f6fb], clamp = (v) => Math.min(1, Math.max(0, v));

// The ray, less strong in front of him, and the light it leaves on the ground round his feet. X, Y: where they are, in dots.
function ray(s, X, Y) {
  const { w, h, px } = s; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const down = y / Y, d = Math.abs(x - X), half = 9 + 13 * clamp(down), core = y <= Y ? clamp(1 - d / half) ** 1.3 * (0.16 + 0.58 * down * down) * (1 - 0.62 * clamp((down - 0.78) / 0.22)) : 0, thin = y <= Y ? clamp(1 - Math.abs(d - half * 0.62) / 1.6) * 0.2 * down : 0;
    const r = Math.hypot(x - X, (y - Y) * 2.1), round = clamp(1 - r / 37) ** 1.4 * 0.62; px[i] = LIT[level(x, y, (clamp(core + thin + round) * 250) | 0)];
  } s.put();
}

export function grace(ui, x, y) {
  const now = ui.clock.t; if (ui.screen || now - (ui.graced ?? -99) < REST) return false; ui.graced = now;
  const el = document.createElement('div'), d = grid.dot, Y = Math.max(20, Math.round(y / d)), s = new Sheet(WIDE, Y + 24), c = s.canvas; el.className = 'at'; el.style.cssText = 'inset:0;pointer-events:none;opacity:0;will-change:opacity'; el.setAttribute('aria-hidden', 'true');
  el.style.background = `radial-gradient(circle at ${x.toFixed(0)}px ${y.toFixed(0)}px,rgba(250,244,222,.58),rgba(232,234,212,.30) 20%,rgba(206,222,204,.10) 48%,rgba(190,214,200,.02) 80%)`; c.classList.add('at'); c.style.left = `${Math.round(x / d - WIDE / 2) * d}px`; c.style.top = 0; ray(s, WIDE / 2, Y); el.append(c); ui.root.insertBefore(el, ui.root.firstChild);
  const all = COMES + GOES; ui.clock.run(all, (k) => { const t = k * all; el.style.opacity = (t < COMES ? t / COMES : (1 - (t - COMES) / GOES) ** 1.7).toFixed(3); }).then(() => el.remove()); return true;
}
