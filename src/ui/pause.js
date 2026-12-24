import { ear, hand } from './icons.js';
import { dimmer } from './press.js';

// Sound and vibration: an ear, a hand. Lit, or scratched out. top: one under the other at the top on the left, because the corner on the right leads to who he is (book.js).
const REACH = 38;          // on the title the finger may land this far beside a sign, and as far as the edge of the glass
export function switches(ui, el, top = false) {
  const list = [['sound', ear, 'left', ui.texts.UI.sound]];
  if (typeof navigator !== 'undefined' && navigator.vibrate && matchMedia('(pointer:coarse)').matches) list.push(['vibration', hand, top ? 'left' : 'right', ui.texts.UI.vibration]);
  return list.map(([key, make, side, label], n) => {
    const b = document.createElement('button'), i = make(); b.type = 'button'; b.className = 'icon'; b.style[side] = `calc(10px + var(--${side[0]}))`; b.style[top ? 'top' : 'bottom'] = `calc(${top ? 8 + n * 72 : 8}px + var(--${top ? 't' : 'b'}))`; b.append(i.canvas);
    if (top) { b.classList.add('wide'); b.style.setProperty('--wide', `${n ? -4 : 'calc(-8px - var(--t))'}${n ? 'px' : ''} -${REACH}px ${n < list.length - 1 ? -4 : -REACH}px calc(-10px - var(--l))`); }
    let ink = 1; const show = () => { b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', !!ui.settings[key]); i.set(0.8 * ink, !ui.settings[key]); };
    b.ink = (v) => { if (v !== ink) { ink = v; show(); } }; show();
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    ui.tap(b, () => { ui.setSetting(key, !ui.settings[key]); show(); if (key === 'sound') { ui.audio?.unlock?.(); if (ui.settings.sound) ui.sound('ui_tick'); } else if (ui.settings.vibration) ui.buzz([30, 40, 30]); });
    el.append(b); return b;
  });
}

// The pause: the picture goes dark, and a touch anywhere brings it back.
export async function hold(ui) {
  if (ui.held) return; ui.held = true; ui.audio?.duck?.(0.85, 0.4);
  const { clock } = ui, el = ui.open('hold'), dim = dimmer(ui, el, 0.3), T = ui.texts.UI; let ok; const done = new Promise((r) => { ok = r; }); el.onclose = () => { ui.held = false; ok(); }; el.keys = { ok, no: ok };
  el.refit = dim.refit; dim(0); clock.run(0.25, dim); await ui.letters; if (ui.screen !== el) return;
  const go = ui.choice(T.resume, null, { size: 50, seed: 4 }), row = document.createElement('div'); row.className = 'mid'; row.style.cssText = 'inset:0;pointer-events:none'; row.append(go);
  const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', T.resume); hit.style.cssText = 'position:absolute;inset:0'; hit.onlit = (on) => go.word.set(1, on ? 1.5 : 1); ui.tap(hit, () => { ui.audio?.unlock?.(); ok(); }, { sound: 'ui_confirm' });
  el.append(row, hit); switches(ui, el); clock.run(0.35, (k) => { go.word.set(k); });
  await done; if (ui.screen !== el) return; await clock.run(0.16, (k) => { el.style.opacity = 1 - k; }); ui.close(el);
}
