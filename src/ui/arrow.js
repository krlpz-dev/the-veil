import { Sheet, COLD } from './press.js';

// The very first thing he must not walk past: a plain triangle over it, its point down. It comes slowly, goes up and down as one breathes, and goes away slowly.
const W = 21, H = 13, EDGE = 3, DARK = 0xff0d0c0c;                             // dots: how wide, how high, the black round it
const COMES = 0.9, GOES = 0.7, BREATH = 2.1, FAR = 8, GAP = 7;                // seconds; css px it travels, and between its point and the thing at the lowest
const SIDE = 34, TOP = 104, FOOT = 60;                                        // css px kept free of it along the edges of the glass: his bag is at the top

const smooth = (v) => v * v * (3 - 2 * v);
function triangle() {
  const s = new Sheet(W + EDGE * 2, H + EDGE * 2), inside = (x, y) => y >= 0 && y < H && Math.abs(x - (W - 1) / 2) <= ((W - 1) / 2) * (1 - y / (H - 1)) + 0.01;
  for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) {
    const X = x - EDGE, Y = y - EDGE; let v = 0;
    if (inside(X, Y)) v = inside(X + 1, Y) && inside(X, Y + 1) ? COLD[3] : COLD[2];          // the edge the light does not reach
    else for (let b = -2; b < 3 && !v; b++) for (let a = -2; a < 3; a++) if (a * a + b * b < 6 && inside(X + a, Y + b)) { v = DARK; break; }
    s.px[y * s.w + x] = v;
  }
  s.put(); return s;
}

// at: a function that says where on the glass, for what moves with the picture. null: nothing is shown any more. When the thing is outside, it waits at the edge and points there.
export function points(ui, at) {
  const old = ui.pointing; if (at && old) { old.at = at; return; } if (!old && !at) return;
  if (old) { old.at = null; ui.pointing = null; return; }
  const s = triangle(), el = s.canvas, me = (ui.pointing = { at, el }); let k = 0, x = 0, y = 0, turn = 0;
  el.classList.add('at', 'gest'); Object.assign(el.style, { left: 0, top: 0, opacity: 0, willChange: 'transform,opacity' }); ui.root.insertBefore(el, ui.turn);
  ui.clock.add((dt, age) => {
    k = Math.max(0, Math.min(1, k + (me.at ? dt / COMES : -dt / GOES))); if (!k && !me.at) { el.remove(); return false; }
    const p = me.at?.(), { t, r, b, l } = ui.safe;
    if (p) { x = Math.max(l + SIDE, Math.min(ui.vw - r - SIDE, p.x)); y = Math.max(t + TOP, Math.min(ui.vh - b - FOOT, p.y)); const dx = p.x - x, dy = p.y - y; turn = Math.hypot(dx, dy) > 2 ? Math.atan2(-dx, dy) : 0; }
    const up = GAP + (H * s.dot) / 2 + (ui.still ? 0 : FAR * (0.5 - 0.5 * Math.cos((age / BREATH) * 6.2832)));
    el.style.opacity = smooth(k); el.style.transform = `translate(${x - (s.w * s.dot) / 2 + Math.sin(turn) * up}px,${y - (s.h * s.dot) / 2 - Math.cos(turn) * up}px) rotate(${turn}rad)`;
  });
}
