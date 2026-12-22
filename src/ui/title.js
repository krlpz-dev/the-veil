import { grid, print, inkOrder, COLD, level, noise } from './press.js';
import { Eye } from './eye.js';
import { Paper } from './paper.js';
import { Word } from './word.js';
import { switches } from './pause.js';

// Black. Then an eye, asleep, engraved. Under the lid something turns towards the thumb. One touch, and it opens, and it looks, and we fall in.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export async function title(ui, { deaths = 0, open = false, ready = null } = {}) {
  const { clock, texts } = ui, el = ui.open('title', 'black');
  const eye = await new Eye(ui.base + 'ui/').load(); await ui.letters;
  if (ui.screen !== el) return;

  const nails = () => deaths > 0 && { n: deaths, y: ui.vh - ui.safe.b - 40, x0: Math.max(86, ui.vw / 2 - 170), x1: Math.min(ui.vw - 86, ui.vw / 2 + 170), rows: ui.vh < 600 ? 1 : ui.vh < 720 ? 2 : 4 }, paper = new Paper(ui.vw, ui.vh, { seed: 14, dust: 0.72, tally: nails() }); el.append(paper.canvas);
  let W, H, ew, ex, ey, order, name, call, sw;
  const lay = () => {
    W = paper.w; H = paper.h; const css = ui.vw, tall = ui.vh / ui.vw;
    ew = Math.min(W, Math.round(460 / grid.dot), Math.round((H * 0.62) / eye.d.size[1] * eye.d.size[0])); eye.fit(ew);
    ex = Math.round(W / 2 - eye.px); ey = Math.round(H * (tall > 1.9 ? 0.47 : 0.485) - eye.py); order = inkOrder(ew, eye.h, 12, 2);
    name?.el.parentElement?.remove(); call?.remove(); sw?.forEach((s) => s.remove());
    const top = document.createElement('div'); top.className = 'mid'; name = new Word(texts.TITLE || 'The Veil', { face: 'big', size: Math.min(css * 0.262, 118), worn: 0.7, tone: 255, seed: 29, dir: 1, width: css });
    top.style.top = `calc(${Math.max(14, Math.round((ey * grid.dot + eye.h * grid.dot * 0.055) * 0.5 - name.sheet.h * name.sheet.dot * 0.5 + 8))}px + var(--t) * .6)`; top.append(name.el); el.append(top);
    call = ui.choice(open ? texts.UI.again : texts.UI.open, null, { size: 44, seed: 4 });
    call.style.position = 'absolute'; call.style.left = '50%'; call.style.transform = 'translateX(-50%)';
    const low = (ey + eye.h * 0.93) * grid.dot; call.style.top = `${Math.round(low + (ui.vh - low) * (tall > 1.9 ? 0.36 : 0.24) - 32)}px`; el.append(call);
    sw = switches(ui, el);
  };
  lay();
  el.refit = () => { paper.o.tally = nails(); paper.refit(ui.vw, ui.vh); lay(); name.set(1); call.word.set(1); dirty = true; };
  ui.audio?.load?.();

  let ink = 0, dirty = true, phase = 'sleep', px = 0, py = 0, touchAt = -9, tx = 0, ty = 0, next = 1.4, blink = 5 + Math.random() * 4, acc = 0, breath = 1, waiting = false;
  eye.open = open ? 1 : 0; eye.pupil = open ? 1.5 : 1; eye.gx = eye.gy = 0; eye.shiver = 0;

  // Prints the eye on the paper.
  const paint = (t) => {
    const T = eye.compose(t), w = eye.w, h = eye.h, s = paper, b = s.base, front = ink * 345;
    for (let y = 0; y < h; y++) {
      const Y = ey + y; if (Y < 0 || Y >= H) continue;
      let i = y * w, o = Y * W + ex;
      for (let x = 0; x < w; x++, i++, o++) {
        const X = ex + x; if (X < 0 || X >= W) continue;
        let v = T[i];
        if (v && ink < 1) { const a = (front - order[i]) / 90; v = a <= 0 ? 0 : a < 1 ? (v - (1 - a) * 90) * a : v; }
        v = v <= 0 ? 0 : v * breath;
        s.px[o] = v > 3 ? COLD[level(X, Y, v | 0)] || b[o] : b[o];
      }
    }
    s.put(0, clamp(ey, 0, H), W, Math.min(H - Math.max(0, ey), h));
  };

  const look = (x, y) => { tx = clamp((x / ui.vw - 0.5) * 2.4, -1, 1); ty = clamp((y - (ey + eye.py) * grid.dot) / (ui.vh * 0.3), -1, 1); touchAt = clock.t; };
  el.addEventListener('pointermove', (e) => look(e.clientX, e.clientY));
  el.addEventListener('pointerdown', (e) => { look(e.clientX, e.clientY); });

  const stop = clock.add((dt, t) => {
    if (ui.screen !== el) return false;
    if (phase === 'fall') return;
    // Ink comes: first the eye, then the name, then what is asked.
    if (ink < 1) { ink = Math.min(1, t / 1.15); paper.canvas.style.opacity = Math.min(1, t / 0.7); }
    if (phase === 'sleep') { name.set(clamp((t - 0.55) / 0.9, 0, 1)); call.word.set(clamp((t - 1.0) / 0.7, 0, 1), 0.86 + 0.14 * Math.sin(t * 2.1)); for (const s of sw) s.ink(clamp((t - 1.5) / 0.5, 0, 1)); }
    // The ball: towards the finger if there is one, or wherever dreams go.
    if (clock.t - touchAt > 2.2) { if ((next -= dt) < 0) { next = 0.7 + Math.random() * 2.6; const a = Math.random() * 6.28, r = Math.random() ** 0.6; tx = Math.cos(a) * r; ty = Math.sin(a) * r * 0.8; } }
    const k = 1 - Math.exp(-dt * (phase === 'sleep' ? 9 : 22)); px += (tx - px) * k; py += (ty - py) * k;
    if (!ui.still) { eye.gx = px; eye.gy = py; }
    if (phase === 'sleep' && !open && !ui.still) { // a slow breath, and now and then the lid almost gives way
      breath = 0.95 + 0.05 * Math.sin(t * 1.25);
      if ((blink -= dt) < 0) { blink = 6 + Math.random() * 6; clock.run(0.9, (q) => { if (phase === 'sleep') { eye.open = Math.sin(q * 3.14) * 0.09; eye.shiver = Math.sin(q * 3.14); } }); }
    } else if ((open || waiting) && !ui.still && (blink -= dt) < 0) { blink = 4 + Math.random() * 5; const o = eye.open; clock.run(0.24, (q) => { if (phase !== 'fall') eye.open = o * (1 - Math.sin(q * 3.1416) * 1.04); }).then(() => { if (phase !== 'fall') eye.open = o; }); }
    if ((acc += dt) < (phase === 'sleep' && t > 2.2 ? 1 / 24 : 1 / 60) && !dirty) return;
    acc = 0; dirty = false; paint(t);
  });
  // While it sleeps, the pointer is enough to be followed; the whole paper is the button.
  await new Promise((go) => {
    const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', open ? texts.UI.again : texts.UI.open); hit.style.cssText = 'position:absolute;inset:0'; el.append(hit); for (const s of sw) el.append(s);
    hit.onlit = (on) => { call.word.set(1, on ? 1.5 : 1); if (!open) clock.run(0.12, (k) => { if (phase === 'sleep') eye.open = on ? -0.3 * k : eye.open; }); };
    el.keys = { ok: () => hit.click() };
    ui.tap(hit, (e) => { if (phase !== 'sleep') return; ui.audio?.unlock?.(); if (e.clientX) look(e.clientX, e.clientY); go(); }, { sound: null });
  });

  // ---- it wakes
  phase = 'wake'; ink = 1; breath = 1; ui.sound('ui_confirm', { gain: 0.7 }); ui.sound('eye_open', { gain: 0.9 }); ui.buzz(18);
  for (const s of sw) s.remove();
  clock.run(0.28, (k) => call.word.set(1 - k)); clock.run(0.8, (k) => name.set(1 - k), { delay: 0.25 });
  let gone = 0; clock.run(0.95, (k) => { const b = paper.base; for (let i = Math.floor(gone * 97), n = Math.floor(k * 97); i < n; i++) for (let j = (i * 37) % 97; j < b.length; j += 97) { b[j] = 0; if (j < ey * W || j >= (ey + eye.h) * W) paper.px[j] = 0; } gone = k; paper.put(); }, { delay: 0.1 }); // the paper goes out, grain by grain
  if (!open) {
    const from = eye.open; eye.shiver = 1;
    await clock.run(0.09, (k) => { eye.open = from + (-0.42 - from) * k; }); eye.shiver = 0; eye.pupil = 2.1;
    await clock.run(0.36, (k) => { eye.open = -0.42 + 1.56 * k; }, { by: ui.ease.out });
  }
  await clock.run(0.3, (k) => { eye.open = 1.14 - 0.14 * k; eye.pupil = 2.1 - 1.45 * ui.ease.out(k); });
  tx = 0; ty = 0.04; touchAt = clock.t + 1e3; // it was looking at the finger; now at you
  await clock.wait(0.34);
  // Nothing says "loading": it keeps looking, and its pupil opens as the game arrives (ui.progress, 0..1).
  if (ready) {
    let kept = false; Promise.resolve(ready).catch(() => {}).then(() => { kept = true; }); await clock.wait(0.02); waiting = !kept; blink = 3; let wide = eye.pupil; const t0 = clock.t;
    while (!kept && ui.screen === el) { // nobody tells how far we are: it opens all the same, less and less quickly
      const far = Math.max(Math.min(1, ui.progress || 0), 0.6 * (1 - Math.exp((t0 - clock.t) / 8)));
      wide += (0.65 + 1.5 * far - wide) * 0.08; eye.pupil = wide + noise(clock.t * 1.3, 4, 2) * 0.22; await clock.wait(0.05);
    }
    if (waiting) { waiting = false; tx = 0; ty = 0.04; touchAt = clock.t + 1e3; await clock.wait(0.3); }
  }

  // ---- and we fall
  phase = 'fall'; const p0 = eye.pupil, cx0 = ex + eye.px + eye.gx * 0, cy0 = ey + eye.py, far = Math.hypot(W, H) * 0.56; stop();
  const need = far / (eye.f * eye.d.iris * 0.97);
  await clock.run(ui.still ? 0.25 : 0.62, (k) => {
    eye.pupil = p0 + (3.06 - p0) * Math.min(1, ui.ease.smooth(k * 1.15)); const z = 1 + (need - 1) * k ** 3.2;
    const c = ui.ease.smooth(k); eye.fall(paper.px, W, H, cx0 + (W / 2 - cx0) * c, cy0 + (H / 2 - cy0) * c, z); paper.put();
  });
  paper.clear(); paper.put(); ui.audio?.stop?.('eye_open', { fade: 0.25 });
  ui.started = true;
  el.style.pointerEvents = 'none';
  clock.run(0.12, () => {}).then(() => { if (ui.screen === el) ui.close(el); });
}
