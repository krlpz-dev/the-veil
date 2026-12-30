import { ask, ear, hand } from './icons.js';
import { dimmer } from './press.js';

// Sound and vibration: an ear, a hand. Lit, or scratched out. hints: the box of the hints too, for a screen that puts them all in a row.
export function switches(ui, el, { hints = false } = {}) {
  const list = [['sound', ear, 'left', ui.texts.UI.sound]];
  if (typeof navigator !== 'undefined' && navigator.vibrate && matchMedia('(pointer:coarse)').matches) list.push(['vibration', hand, 'right', ui.texts.UI.vibration]);
  if (hints) list.push(['hints', ask, 'right', ui.texts.MENU.help.show]);
  return list.map(([key, make, side, label]) => {
    const b = document.createElement('button'), i = make(); b.type = 'button'; b.className = 'icon'; b.dataset.set = key; b.style[side] = `calc(10px + var(--${side[0]}))`; b.style.bottom = 'calc(8px + var(--b))'; b.append(i.canvas);
    let ink = 1; const show = () => { b.setAttribute('aria-label', label); b.setAttribute('aria-pressed', !!ui.settings[key]); i.set(0.8 * ink, !ui.settings[key]); };
    b.ink = (v) => { if (v !== ink) { ink = v; show(); } }; show();
    b.addEventListener('pointerdown', (e) => e.stopPropagation());
    ui.tap(b, () => { ui.setSetting(key, !ui.settings[key]); show(); if (key === 'sound') { ui.audio?.unlock?.(); if (ui.settings.sound) ui.sound('ui_tick'); } else if (key === 'vibration' && ui.settings.vibration) ui.buzz([30, 40, 30]); });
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
