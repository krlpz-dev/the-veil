import { Thumb } from './thumb.js';
import { Say } from './say.js';
import { Sheet, grid, COLD } from './press.js';

// First steps: a thumbprint does the gesture, where the thumb will do it, until the thumb has understood.

const up = (a, b, t) => Math.max(0, Math.min(1, (t - a) / (b - a))), smooth = (v) => v * v * (3 - 2 * v);

// t: seconds in the loop -> [dx, dy, ink, light, scale] for each print. Distances in css px.
const GESTURES = {
  move: { x: 0.26, y: 0.75, loop: 2.7, ring: true, at: (t) => { const g = smooth(up(0.35, 1.0, t)); return [[8 * Math.sin(g * 3) * g, -52 * g, up(0, 0.12, t) * (1 - up(2.05, 2.4, t)), 0.95, 1]]; } },
  strike: { x: 0.74, y: 0.75, loop: 1.9, at: (t) => { const one = (a) => up(a, a + 0.05, t) * (1 - up(a + 0.12, a + 0.42, t)); const a = one(0.1), b = one(0.62); return [[0, 0, Math.max(a, b), 1.15, 1 - 0.05 * Math.max(a, b)]]; } },
  dodge: { x: 0.82, y: 0.74, loop: 1.7, at: (t) => [0, 0.05, 0.1].map((late, i) => { const g = up(0.3 + late, 0.46 + late, t) ** 0.8; return [-128 * g, -20 * g, up(0.05, 0.18, t) * (1 - up(0.5 + i * 0.02, 0.95 - i * 0.12, t)) * (i ? (g > 0 && g < 1 ? 0.6 : 0) : 1), i ? 0.5 : 1.05, 1]; }) },
  heavy: { x: 0.74, y: 0.75, loop: 2.6, at: (t) => { const k = up(0.15, 1.35, t), shake = k > 0.6 && t < 1.45 ? Math.sin(t * 90) * 1.1 : 0; return [[shake, 0, up(0.05, 0.16, t) * (1 - up(1.5, 1.85, t)), 0.55 + 0.75 * k + (t > 1.45 && t < 1.62 ? 1 : 0), 1 - 0.07 * k + 0.16 * up(1.45, 1.55, t)]]; } },
};

export function hint(ui, key) {
  const old = ui.hinting; ui.hinting = null;
  if (old) { old.stop(); ui.clock.run(0.3, (k) => { old.el.style.opacity = 1 - k; }).then(() => old.el.remove()); }
  const text = key && ui.texts?.HINTS?.[key], g = GESTURES[key]; if (!text || !g) return;
  if (ui.line) ui.whisper(null); // one sentence at a time: the last one to speak has the floor

  const el = document.createElement('div'); el.className = 'at gest'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
  const say = new Say(text, 'whisper'); say.el.style.bottom = `calc(${Math.round(ui.vh * 0.105)}px + var(--b))`; say.el.setAttribute('role', 'status'); el.append(say.el);
  const x0 = ui.vw * g.x, y0 = ui.vh * g.y, prints = [];
  let ring = null;
  if (g.ring) { // where the thumb rests, a stick is born
    const r = Math.round(56 / grid.dot); ring = new Sheet(r * 2 + 3, r * 2 + 3); for (let i = 0; i < 44; i++) { const a = (i / 44) * 6.2832; ring.px[Math.round(r + 1 + Math.sin(a) * r) * ring.w + Math.round(r + 1 + Math.cos(a) * r)] = COLD[i & 1 ? 2 : 3]; } ring.put();
    Object.assign(ring.canvas.style, { position: 'absolute', left: `${x0 - (ring.w * grid.dot) / 2}px`, top: `${y0 - (ring.h * grid.dot) / 2}px`, opacity: 0 }); el.append(ring.canvas);
  }
  const me = { el, stop: null }; let quiet = 0;
  me.stop = ui.clock.add((dt, age) => {
    if (ui.line || quiet) { quiet = Math.max(0, Math.min(1, quiet + (ui.line ? dt * 6 : -dt * 3))); say.el.style.opacity = 1 - quiet; } // the night says something: the print goes on alone
    if (age < 0.45 + 0.05 * say.words.length) say.set(age / (0.4 + 0.05 * say.words.length)); else if (say.v < 1) say.set(1);
    const all = g.at(ui.still ? g.loop * 0.45 : Math.max(0, age - 0.25) % g.loop);
    for (let i = all.length - 1; i >= 0; i--) { let p = prints[i]; if (!p) { p = prints[i] = new Thumb(); if (!i) p.el.classList.add('dark'); el.append(p.el); } const [dx, dy, ink, light, s] = all[i]; p.at(x0 + dx, y0 + dy, s * 1.12).set(ink, light); if (!i) p.el.style.setProperty('--k', (0.86 * ink).toFixed(2)); }
    if (ring) ring.canvas.style.opacity = all[0][2] * 0.5;
  });
  ui.hinting = me;
}
