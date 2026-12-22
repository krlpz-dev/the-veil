import { grid } from './press.js';
import { Eye } from './eye.js';
import { Paper } from './paper.js';
import { Word } from './word.js';
import { switches } from './pause.js';

// Black. One thread, then others above and under it, as if on a loom: a sheet that hangs, and breathes. Nothing to see.
// Something leans on it from behind, and comes to the thumb. One touch, and the threads part round nothing, and we fall in.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export async function title(ui, { deaths = 0, open = false, ready = null } = {}) {
  const { clock, texts } = ui, el = ui.open('title', 'black'), eye = new Eye();
  const nails = () => deaths > 0 && { n: deaths, y: ui.vh - ui.safe.b - 40, x0: Math.max(86, ui.vw / 2 - 170), x1: Math.min(ui.vw - 86, ui.vw / 2 + 170), rows: ui.vh < 600 ? 1 : ui.vh < 720 ? 2 : 4 }, paper = new Paper(ui.vw, ui.vh, { seed: 14, dust: 0.6, tally: nails() }); el.append(paper.canvas);
  let name = null, call = null, sw = [], at = null, kept = !ready, dirty = true;
  if (ready) Promise.resolve(ready).catch(() => {}).then(() => { kept = true; });

  // The veil needs nothing: it is there at once. The words come when their letters have.
  const lay = () => {
    const { vw, vh } = ui, tall = vh / vw > 1.9, size = Math.min(vw * 0.262, 118), k = Math.max(1, Math.round((size / 43) * grid.dpr)) / grid.dpr, top = Math.round(vh * (tall ? 0.074 : 0.042) + ui.safe.t * 0.6), low = top + 50 * k, ask = Math.round(vh * (tall ? 0.835 : 0.822));
    at = { size, top, ask, mid: (low + ask - 24) / 2 / vh };
    eye.fit(paper.w, paper.h, { mid: at.mid, y0: (low - 26) / vh, y1: (ask + 4) / vh, soft: 0.2, r: Math.min(paper.w * 0.192, paper.h * 0.112) }); dirty = true;
  };
  const write = () => {
    name?.el.parentElement?.remove(); call?.remove(); sw.forEach((s) => s.remove());
    const top = document.createElement('div'); top.className = 'mid'; name = new Word(texts.TITLE || 'The Veil', { face: 'big', size: at.size, worn: 0.7, tone: 255, seed: 29, dir: 1, width: ui.vw }); top.style.top = `${at.top}px`; top.append(name.el); el.append(top);
    call = ui.choice(open ? texts.UI.again : texts.UI.open, null, { size: 44, seed: 4 }); call.style.position = 'absolute'; call.style.left = '50%'; call.style.transform = 'translate(-50%,-50%)'; call.style.top = `${at.ask}px`; el.append(call);
    sw = switches(ui, el);
  };
  lay(); eye.drawn = 0; eye.open = open ? 1 : 0;
  ui.audio?.load?.();

  let phase = 'sleep', x = 0, y = 0, tx = 0, ty = 0, lean = 0, want = 0, next = 3.4, touchAt = -9, held = false, acc = 0, loom = 0, tw = 0;
  const look = (e, far) => { tx = clamp((e.clientX / grid.dot - eye.px) / (eye.r * 0.95), -1.25, 1.25) * far; ty = clamp((e.clientY / grid.dot - eye.py) / (eye.r * 0.85), -1.25, 1.25) * far; touchAt = clock.t; };
  el.addEventListener('pointermove', (e) => look(e, phase === 'sleep' ? 1 : 0.4)); el.addEventListener('pointerdown', (e) => { held = true; look(e, phase === 'sleep' ? 1 : 0.4); });
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { held = false; });

  const stop = clock.add((dt, t) => {
    if (ui.screen !== el) return false;
    if (phase === 'fall') return;
    if (t < 0.8) paper.canvas.style.opacity = Math.min(1, t / 0.5);
    // One thread, the horizon. Two fifths of the others come by themselves, the rest as the game arrives. Never faster than a hand could.
    const load = kept ? 1 : clamp(ui.progress || 0, 0, 1), goal = Math.min(Math.min(1, t / 2.3) ** 1.7, 0.4 + 0.6 * load); loom += clamp(goal - loom, 0, dt * 0.95); eye.drawn = loom >= 0.999 ? 1 : loom;
    if (name && phase === 'sleep') { tw += dt; name.set(clamp((tw - 0.35) / 0.9, 0, 1)); call.word.set(clamp((tw - 0.9) / 0.7, 0, 1), 0.88 + 0.12 * Math.sin(t * 2.1)); for (const s of sw) s.ink(clamp((tw - 1.4) / 0.5, 0, 1)); }
    const mine = clock.t - touchAt < 2.4 || held;
    if (!ui.still) {
      if (phase === 'sleep' && !open) { // it comes, it waits, it goes away; a finger, and it is there
        if (mine) want = held ? 1.12 : 0.9; else if ((next -= dt) < 0) { const go = Math.random() < 0.3; next = (go ? 2.4 : 1.5) + Math.random() * 3; want = go ? 0 : 0.6 + Math.random() * 0.4; if (!go) { const a = Math.random() * 6.283, r = Math.random() ** 0.6; tx = Math.cos(a) * r; ty = Math.sin(a) * r * 0.8; } }
        lean += (want - lean) * (1 - Math.exp(-dt * (mine ? 7 : 1.7))); if (lean < 0.08 && !mine) { x = tx; y = ty; } eye.press = lean; eye.shiver += ((held ? 1 : 0) - eye.shiver) * Math.min(1, dt * 8);
      } else if (!mine && (next -= dt) < 0) { next = 0.7 + Math.random() * 2.4; const a = Math.random() * 6.283, r = Math.random() * 0.34; tx = Math.cos(a) * r; ty = Math.sin(a) * r; } // open: it hesitates
      const k = 1 - Math.exp(-dt * (phase === 'sleep' ? (mine ? 8 : 1.5) : 5)); x += (tx - x) * k; y += (ty - y) * k; eye.gx = x; eye.gy = y; eye.gain = 1 + 0.07 * Math.sin(t * 1.25);
    }
    if (open && phase === 'sleep') eye.pupil = 1 + 0.03 * Math.sin(t * 1.25);
    if ((acc += dt) < (phase === 'sleep' && !held && !kept ? 1 / 31 : 1 / 61) && !dirty) return; acc = 0; dirty = false; eye.print(paper.px, paper.base, t); paper.put(); // while the game arrives, half of the pictures are for it
  });
  el.refit = () => { paper.o.tally = nails(); paper.refit(ui.vw, ui.vh); lay(); if (name) { write(); name.set(1); call.word.set(1); } };
  await ui.letters; if (ui.screen !== el) return; write();

  // While it sleeps, the pointer is enough to be followed; the whole veil is the button.
  await new Promise((go) => {
    const hit = document.createElement('button'); hit.type = 'button'; hit.setAttribute('aria-label', open ? texts.UI.again : texts.UI.open); hit.style.cssText = 'position:absolute;inset:0'; el.append(hit); for (const s of sw) el.append(s);
    hit.onlit = (on) => { call.word.set(1, on ? 1.5 : 1); };
    el.keys = { ok: () => hit.click() };
    ui.tap(hit, (e) => { if (phase !== 'sleep') return; ui.audio?.unlock?.(); if (e.clientX) look(e, 1); go(); }, { sound: null });
  });

  // ---- it wakes
  phase = 'wake'; held = false; ui.sound('ui_confirm', { gain: 0.7 }); ui.sound('eye_open', { gain: 0.9 }); ui.buzz(18);
  for (const s of sw) s.remove();
  clock.run(0.28, (k) => call.word.set(1 - k)); clock.run(0.8, (k) => name.set(1 - k), { delay: 0.25 });
  let gone = 0; clock.run(0.95, (k) => { const b = paper.base; for (let i = Math.floor(gone * 97), n = Math.floor(k * 97); i < n; i++) for (let j = (i * 37) % 97; j < b.length; j += 97) b[j] = 0; gone = k; }, { delay: 0.1 }); // the paper goes out, grain by grain
  const { ease } = ui; next = 9;
  if (!open) {
    const p = eye.press; await clock.run(0.13, (k) => { eye.press = p * (1 - k); }); eye.shiver = 0; // it draws back, the cloth hangs straight, for an instant there is nothing
    eye.press = 0; await clock.wait(0.07); await clock.run(0.12, (k) => { eye.open = 0.16 * k; }, { by: ease.out }); await clock.wait(0.1);
    await clock.run(0.34, (k) => { eye.open = 0.16 + 0.98 * k; }, { by: ease.out });
  }
  const o1 = eye.open; await clock.run(0.3, (k) => { eye.open = o1 + (1 - o1) * k; });
  tx = 0.1; ty = 0.06; touchAt = -9; next = 1.2; // it was where the finger is; now it is in front of you, almost
  await clock.wait(0.34);
  // Nothing says "loading": threads still come, and the hole widens as the game arrives (ui.progress, 0..1).
  if (ready) {
    await clock.wait(0.02); let wide = 1; const t0 = clock.t;
    while (!kept && ui.screen === el) { // nobody tells how far we are: it opens all the same, less and less quickly
      const far = Math.max(Math.min(1, ui.progress || 0), 0.6 * (1 - Math.exp((t0 - clock.t) / 8)));
      wide += (1 + 0.42 * far - wide) * 0.06; eye.pupil = wide + 0.035 * Math.sin((clock.t - t0) * 1.9) - 0.12 * Math.max(0, Math.sin((clock.t - t0) * 0.83)) ** 14; await clock.wait(0.033);
    }
  }

  // ---- and we fall
  phase = 'fall'; const r0 = Math.max(4, eye.hole), x0 = eye.cx, y0 = eye.cy, t1 = clock.t; stop(); eye.gx = eye.gy = 0;
  await clock.run(ui.still ? 0.25 : 0.78, (k) => {
    const c = ease.smooth(k); eye.px = x0 + (paper.w / 2 - x0) * c; eye.py = y0 + (paper.h / 2 - y0) * c;
    eye.rho = r0 * (eye.all / r0) ** (k ** 1.9) * (1 - 0.1 * Math.sin(Math.min(1, k * 4) * 3.1416)); eye.print(paper.px, paper.base, t1 + k); paper.put(); // it closes a little first, as one takes a breath
  });
  paper.px.fill(0xff000000); paper.put(); ui.audio?.stop?.('eye_open', { fade: 0.25 });
  ui.started = true;
  el.style.pointerEvents = 'none';
  clock.run(0.12, () => {}).then(() => { if (ui.screen === el) ui.close(el); });
}
