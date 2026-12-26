import { Thumb } from './thumb.js';
import { Say } from './say.js';
import { Sheet, grid, COLD } from './press.js';

// First steps: a thumbprint does the gesture, where the thumb will do it, until the thumb has understood.

const up = (a, b, t) => Math.max(0, Math.min(1, (t - a) / (b - a))), smooth = (v) => v * v * (3 - 2 * v);

// t: seconds in the loop -> [dx, dy, ink, light, scale] for each print. Distances in css px.
// A stroke: the print slides, its shadow follows late, then the thumb leaves. from, to: css px.
const stroke = (loop, x0, x1, lift, t0 = 0.3, dur = 0.24) => (t) => [0, 0.04, 0.08].map((late, i) => { const g = smooth(up(t0 + late, t0 + dur + late, t)); return [x0 + (x1 - x0) * g, -lift * Math.sin(g * 3.1416), up(0.05, 0.18, t) * (1 - up(t0 + dur + 0.1, t0 + dur + 0.42 - i * 0.1, t)) * (i ? (g > 0 && g < 1 ? 0.55 : 0) : 1), i ? 0.5 : 1.05, 1]; });
const GESTURES = {
  move: { x: 0.26, y: 0.75, loop: 2.7, ring: true, at: (t) => { const g = smooth(up(0.35, 1.0, t)); return [[8 * Math.sin(g * 3) * g, -52 * g, up(0, 0.12, t) * (1 - up(2.05, 2.4, t)), 0.95, 1]]; } },
  // the same way, and past the edge of the stick
  run: { x: 0.26, y: 0.75, loop: 2.9, ring: true, at: (t) => { const g = smooth(up(0.3, 0.7, t)), far = smooth(up(1.05, 1.3, t)); return [[6 * Math.sin(g * 3) * g, -46 * g - 62 * far, up(0, 0.12, t) * (1 - up(2.3, 2.65, t)), 0.95 + 0.15 * far, 1]]; } },
  trace: { x: 0.72, y: 0.7, loop: 1.7, at: stroke(1.7, 72, -72, 16) },
  // the same thumb, without leaving the glass: there, and back
  back: { x: 0.72, y: 0.7, loop: 2.1, at: (t) => { const g = smooth(up(0.25, 0.47, t)) - smooth(up(0.62, 0.86, t)); return [[72 - 144 * g, -14 * g, up(0.03, 0.14, t) * (1 - up(1.0, 1.35, t)), 1.05, 1]]; } },
  parry: { x: 0.27, y: 0.75, loop: 1.6, at: (t) => { const one = (a) => up(a, a + 0.03, t) * (1 - up(a + 0.07, a + 0.13, t)), a = one(0.25), b = up(0.43, 0.46, t) * (1 - up(0.58, 0.95, t)), k = Math.max(a, b); return [[0, 0, k, 1.2, 1.04 - 0.07 * k]]; } },
  swipe: { x: 0.3, y: 0.75, loop: 1.7, at: stroke(1.7, 40, -74, 6, 0.3, 0.15) },
  // up, towards them
  slip: { x: 0.27, y: 0.77, loop: 1.7, at: (t) => { const g = smooth(up(0.3, 0.45, t)); return [[4 * g, 34 - 112 * g, up(0.05, 0.18, t) * (1 - up(0.55, 0.9, t)), 1.05, 1]]; } },
  hold: { x: 0.8, y: 0.7, loop: 2.9, at: (t) => { const k = up(0.15, 1.3, t), g = smooth(up(1.5, 1.68, t)), shake = k > 0.6 && g === 0 ? Math.sin(t * 90) * 1.1 : 0; return [[shake - 140 * g, 6 * g, up(0.05, 0.16, t) * (1 - up(1.8, 2.15, t)), 0.55 + 0.75 * k, 1 - 0.07 * k + 0.1 * g]]; } },
};

GESTURES.cast = { x: 0.72, y: 0.7, loop: 1.6, at: GESTURES.parry.at };

// Two short touches of one finger, there where the thing is.
const touch = (t) => { const one = (a) => up(a, a + 0.05, t) * (1 - up(a + 0.12, a + 0.3, t)), k = Math.max(one(0.3), one(1.0)); return [[0, 0, k, 1.15, 1.06 - 0.09 * k]]; };
GESTURES.use = { loop: 2.2, at: touch, spot: (ui) => ({ x: ui.hand(ui.vw - ui.far - 40), y: ui.safe.t + 42 }) };
GESTURES.search = GESTURES.rift = GESTURES.fire = { loop: 2.2, at: touch };
GESTURES.crown = { loop: 2.2, high: 0.2, at: touch, spot: (ui) => ui.powers.where('crown') };
GESTURES.wound = { loop: 2.2, at: touch, spot: (ui) => ({ x: ui.vw / 2, y: ui.safe.t + 44 }) };

// at: a function that says where on the glass, for what moves with the picture.
export function hint(ui, key, at = null) {
  const old = ui.hinting; ui.hinting = null;
  if (old) { old.stop(); ui.clock.run(0.3, (k) => { old.el.style.opacity = 1 - k; }).then(() => old.el.remove()); }
  const text = key && ui.texts?.HINTS?.[key], side = ui.lefty ? -1 : 1, g = GESTURES[key]; if (!text || !g) return;
  if (ui.line) ui.whisper(null); // one sentence at a time: the last one to speak has the floor

  const el = document.createElement('div'); el.className = 'at gest'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
  const say = new Say(text, 'gothic whisper'); say.el.style.bottom = `calc(${(g.high || 0.105) * 100}% + var(--b))`; say.el.setAttribute('role', 'status'); el.append(say.el);
  const where = g.spot ? () => g.spot(ui) : at, first = where?.() || null, prints = []; let x0 = first ? first.x : ui.hand(ui.vw * (g.x ?? 0.5)), y0 = first ? first.y : ui.vh * (g.y ?? 0.5);
  let ring = null;
  if (g.ring) { // where the thumb rests, a stick is born
    const r = Math.round(56 / grid.dot); ring = new Sheet(r * 2 + 3, r * 2 + 3); for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.2832; ring.px[Math.round(r + 1 + Math.sin(a) * r) * ring.w + Math.round(r + 1 + Math.cos(a) * r)] = COLD[i & 1 ? 2 : 3]; } ring.put();
    Object.assign(ring.canvas.style, { position: 'absolute', opacity: 0 }); el.append(ring.canvas);
  }
  const me = { el, stop: null }; let quiet = 0;
  me.stop = ui.clock.add((dt, age) => {
    if (ui.line || quiet) { quiet = Math.max(0, Math.min(1, quiet + (ui.line ? dt * 6 : -dt * 3))); el.style.opacity = 1 - quiet; } // the night says something: the thumb waits, they would be on top of each other
    if (age < 0.45 + 0.05 * say.words.length) say.set(age / (0.4 + 0.05 * say.words.length)); else if (say.v < 1) say.set(1);
    if (where) { const p = where(); if (p) { x0 = p.x; y0 = p.y; } } else { x0 = ui.hand(ui.vw * (g.x ?? 0.5)); y0 = ui.vh * (g.y ?? 0.5); }
    const all = g.at(ui.still ? g.loop * 0.45 : Math.max(0, age - 0.25) % g.loop);
    for (let i = all.length - 1; i >= 0; i--) { let p = prints[i]; if (!p) { p = prints[i] = new Thumb(); if (!i) p.el.classList.add('dark'); el.append(p.el); } const [dx, dy, ink, light, s] = all[i]; p.at(x0 + dx * side, y0 + dy, s * 1.12).set(ink, light); if (!i) p.el.style.setProperty('--k', (0.86 * ink).toFixed(2)); }
    if (ring) Object.assign(ring.canvas.style, { left: `${x0 - (ring.w * grid.dot) / 2}px`, top: `${y0 - (ring.h * grid.dot) / 2}px`, opacity: all[0][2] * 0.5 });
  });
  ui.hinting = me;
}
