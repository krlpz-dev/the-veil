import { ear, hand, eye } from './icons.js';

export const sleepingEye = (base) => eye(base);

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

// The pause: the stone shuts on the picture, not quite to the end.
export async function hold(ui) {
  if (ui.held) return; ui.held = true; ui.audio?.duck?.(0.85, 0.4);
  const { clock, gate } = ui, el = ui.open('hold'), k0 = gate.k, free = () => { ui.held = false; if (gate.slit) { gate.slit = 0; gate.pose(k0); } }; el.onclose = free;
  await Promise.all([gate.load().catch(() => el.classList.add('black')), ui.letters]); if (ui.screen !== el) return;
  gate.gain = gate.force = 1; if (!k0) gate.place(); await gate.shut({ slit: 0.2, dur: 0.5 }); if (ui.screen !== el) return;
  const go = ui.choice(ui.texts.UI.open, null, { size: 44, seed: 4 }); go.style.cssText += `;position:absolute;left:50%;transform:translateX(-50%);top:${Math.round(ui.vh * 0.765)}px`; el.append(go);
  const sw = switches(ui, el); clock.run(0.35, (k) => { go.word.set(k); });
  await new Promise((ok) => {
    const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', ui.texts.UI.open); hit.style.cssText = 'position:absolute;inset:0'; hit.onlit = (on) => go.word.set(1, on ? 1.5 : 1); el.append(hit, ...sw);
    ui.tap(hit, () => { ui.audio?.unlock?.(); hit.remove(); ok(); }, { sound: 'ui_confirm' }); el.keys = { ok, no: ok }; el.onclose = () => { free(); ok(); };
  });
  if (ui.screen !== el) return;
  for (const b of sw) b.remove(); clock.run(0.12, (k) => go.word.set(1 - k));
  await gate.part({ dur: 0.34, to: k0 });
  ui.close(el);
}
