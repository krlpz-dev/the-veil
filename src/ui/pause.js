import { grid, Sheet, COLD, level } from './press.js';
import { ear, hand, eye } from './icons.js';
import { Eye } from './eye.js';

export const sleepingEye = () => eye();
const BLACK = 0xff0d0c0c;

// Sound and vibration: an ear, a hand. Lit, or scratched out.
export function switches(ui, el) {
  const list = [['sound', ear, 'left', ui.texts.UI.sound]];
  if (typeof navigator !== 'undefined' && navigator.vibrate && matchMedia('(pointer:coarse)').matches) list.push(['vibration', hand, 'right', 'Vibration']);
  return list.map(([key, make, side, label]) => {
    const b = document.createElement('button'), i = make(); b.type = 'button'; b.className = 'icon'; b.style[side] = `calc(10px + var(--${side[0]}))`; b.style.bottom = 'calc(8px + var(--b))'; b.append(i.canvas);
    let ink = 1; const show = () => { b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', !!ui.settings[key]); i.set(0.8 * ink, !ui.settings[key]); };
    b.ink = (v) => { if (v !== ink) { ink = v; show(); } }; show();
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    ui.tap(b, () => { ui.setSetting(key, !ui.settings[key]); show(); if (key === 'sound') { ui.audio?.unlock?.(); if (ui.settings.sound) ui.sound('ui_tick'); } else if (ui.settings.vibration) ui.buzz([30, 40, 30]); });
    el.append(b); return b;
  });
}

let behind = null; // the big lids, kept from one pause to the next
// The pause: one is behind the eye. The lids come down on the picture, not quite to the end.
export async function hold(ui) {
  if (ui.held) return; ui.held = true; ui.audio?.duck?.(0.85, 0.4);
  const { clock } = ui, el = ui.open('hold'), W = Math.ceil(ui.vw / grid.dot), H = Math.ceil(ui.vh / grid.dot), s = new Sheet(W, H); s.canvas.classList.add('sheet'); el.append(s.canvas);
  const free = () => { ui.held = false; }; el.onclose = free;
  const lids = behind || (behind = await new Eye(ui.base + 'ui/').load().catch(() => null)); await ui.letters; if (ui.screen !== el) return;
  const cx = W / 2, cy = H * 0.41, d = lids?.d; if (lids) { lids.fit(Math.round((W * 1.07) / ((d.x[1] - d.x[0]) / d.size[0]))); lids.gy = 0.4; }
  const mx = lids ? (lids.x0 + lids.x1) / 2 : 0, wide = Math.hypot(W, H) / Math.max(1, lids ? lids.x1 - lids.x0 : W) * 2.6;
  const U = new Int16Array(W), TOP = new Float32Array(W), LOW = new Float32Array(W);
  // k: 0 nothing, 1 nearly shut
  const draw = (k) => {
    const { px } = s; if (!lids) { px.fill(k > 0.5 ? 0xd00d0c0c : 0); s.put(); return; }
    const z = 1 + (wide - 1) * (1 - k) ** 2.2, inv = 1 / z; lids.open = 1.22 - 0.87 * k; const T = lids.compose(0), { w, h, e, low, x0, x1, M, J } = lids, ky = lids.py + 8 * lids.f;
    for (let x = 0; x < W; x++) { const u = Math.floor(mx + (x - cx) * inv), on = u >= x0 && u <= x1; U[x] = u < 0 || u >= w ? -1 : u; TOP[x] = on ? cy + (e[u] - ky) * z : 1e6; LOW[x] = on ? cy + (low[u] - ky) * z : -1e6; }
    for (let y = 0, i = 0; y < H; y++) {
      const vi = Math.floor(ky + (y - cy) * inv), row = vi * w, out = vi < 0 || vi >= h, dim = 0.82 - 0.34 * Math.abs(y - cy) / (H * 0.42);
      for (let x = 0; x < W; x++, i++) {
        const a = y - TOP[x], b = LOW[x] - y;
        if (a > 0 && b > 0) { // what is still seen
          const t = (((x & 1) ^ (y & 1)) * 2 + (y & 1)) / 4 + 0.125; if (a > 15 && b > 7 && k <= 0.9 && a * inv * 1.5 >= J) { px[i] = 0; continue; }
          const j = (a * inv * 1.5) | 0, lash = j < J ? M[j * w + U[x]] / 255 : 0; px[i] = lash * (0.35 + 0.65 * k) > t * 0.9 || Math.min(a / 15, b / 7) < 1 - t || (k > 0.9 && t < 0.3) ? BLACK : 0; continue;
        }
        if (out || U[x] < 0) { px[i] = BLACK; continue; }
        const c = (T[row + U[x]] * dim) | 0; px[i] = c > 4 ? COLD[level(x, y, c)] || BLACK : BLACK;
      }
    }
    s.put();
  };
  await clock.run(ui.still ? 0.05 : 0.3, draw, { by: ui.ease.out }); if (ui.screen !== el) return;
  const go = ui.choice(ui.texts.UI.open, null, { size: 44, seed: 4 }); go.style.cssText += `;position:absolute;left:50%;transform:translateX(-50%);top:${Math.round(ui.vh * 0.765)}px`; el.append(go);
  const sw = switches(ui, el); clock.run(0.35, (k) => { go.word.set(k); });
  await new Promise((ok) => { const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', ui.texts.UI.open); hit.style.cssText = 'position:absolute;inset:0'; hit.onlit = (on) => go.word.set(1, on ? 1.5 : 1); el.append(hit, ...sw); ui.tap(hit, () => { ui.audio?.unlock?.(); ok(); }, { sound: 'ui_confirm' }); el.keys = { ok, no: ok }; el.onclose = () => { free(); ok(); }; });
  for (const b of sw) b.remove(); clock.run(0.12, (k) => go.word.set(1 - k));
  await clock.run(ui.still ? 0.05 : 0.22, (k) => draw(1 - k), { by: ui.ease.in });
  free(); ui.close(el);
}
