import { grid, inkOrder, COLD, level, noise } from './press.js';
import { Eye } from './eye.js';
import { Paper } from './paper.js';
import { dimmer } from './loot.js';

// The eye of the beginning, much closer. This time nobody asks to open it. It is the one that waits.
// 'look': we fall in. 'turn': we turn our head; it does not stop looking.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export async function ending(ui, { depth = 0 } = {}) {
  const { clock, texts } = ui, T = texts.UI, el = ui.open('ending'), dim = dimmer(ui, el, 0.1);
  dim(0); clock.run(0.7, (k) => { dim(k); el.style.background = `rgba(12,12,13,${(k * k * k).toFixed(3)})`; });
  const eye = await new Eye(ui.base + 'ui/').load(); await ui.letters; if (ui.screen !== el) return 'turn';
  const paper = new Paper(ui.vw, ui.vh, { seed: 12 + depth, dust: 0.5 }), W = paper.w, H = paper.h; el.append(paper.canvas); paper.base.fill(0); paper.clear(); paper.put();
  eye.fit(Math.min(eye.d.size[0], Math.round(Math.min(W * 1.42, H * 0.8)))); eye.open = 1.06; eye.pupil = 1.2;
  const w = eye.w, h = eye.h, ex = Math.round(W / 2 - eye.px), ey = Math.round(H * 0.4 - eye.py), order = inkOrder(w, h, 21, 2);
  let ink = 0, phase = 'wait', px = 0, py = 0, tx = 0, ty = 0.05, slide = 0, acc = 0;

  const paint = (t) => {
    const O = eye.compose(t), front = ink * 345, off = Math.round(slide), px0 = paper.px; px0.fill(0);
    for (let y = 0; y < h; y++) {
      const Y = ey + y; if (Y < 0 || Y >= H) continue;
      for (let x = Math.max(0, -ex - off), i = y * w + x; x < w; x++, i++) {
        const X = ex + off + x; if (X >= W) break;
        let v = O[i]; if (!v) continue;
        if (ink < 1) { const a = (front - order[i]) / 90; if (a <= 0) continue; if (a < 1) v = (v - (1 - a) * 90) * a; }
        if (v > 3) px0[Y * W + X] = COLD[level(X, Y, v | 0)];
      }
    }
    paper.put();
  };
  const look = (e) => { tx = clamp((e.clientX / ui.vw - 0.5) * 2, -1, 1); ty = clamp((e.clientY - (ey + eye.py) * grid.dot) / (ui.vh * 0.4), -1, 1); };
  el.addEventListener('pointerdown', look); el.addEventListener('pointermove', look);
  const stop = clock.add((dt, t) => {
    if (ui.screen !== el) return false; if (phase === 'done') return;
    ink = clamp((t - 0.35) / 1.1, 0, 1); const k = 1 - Math.exp(-dt * 14); px += (tx - px) * k; py += (ty - py) * k;
    eye.gx = px * 0.7; eye.gy = py * 0.7; if (phase === 'wait') eye.pupil = 1.25 + 0.4 * Math.max(0, Math.sin(t * 2.35)) ** 6 + noise(t * 0.7, 2, 3) * 0.25; // it beats
    if ((acc += dt) < 1 / 31 && phase === 'wait' && ink >= 1) return; acc = 0; paint(t);
  });

  const tight = ui.vh < 700, foot = document.createElement('div'); foot.className = 'mid'; foot.style.cssText = `flex-direction:column;gap:${tight ? 0 : 8}px;bottom:calc(${Math.round(ui.vh * (tight ? 0.03 : 0.06))}px + var(--b))`; el.append(foot);
  let answer; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer('turn');
  const a = ui.choice(T.look, () => answer('look'), { size: 50, seed: 3, sound: 'ui_confirm', after: 0.4 }), b = ui.choice(T.turn, () => answer('turn'), { size: 43, seed: 8, after: 0.4 }); foot.append(a, b); el.keys = { ok: () => a.click(), no: () => b.click() };
  clock.run(0.5, (k) => a.word.set(k), { delay: 1.5 }); clock.run(0.5, (k) => b.word.set(k, 0.8), { delay: 1.8 });
  const said = await done; foot.style.pointerEvents = 'none'; clock.run(0.2, (k) => { foot.style.opacity = 1 - k; }); ink = 1;

  if (said === 'look') {
    ui.buzz(24); phase = 'fall'; const p0 = eye.pupil; tx = ty = 0; await clock.run(0.22, (k) => { eye.pupil = p0 + (0.7 - p0) * k; });
    phase = 'done'; stop(); const need = (Math.hypot(W, H) * 0.56) / (eye.f * eye.d.iris * 0.97), cx = ex + eye.px, cy = ey + eye.py;
    await clock.run(ui.still ? 0.25 : 0.8, (k) => { eye.pupil = 0.7 + 2.36 * Math.min(1, ui.ease.smooth(k * 1.15)); const c = ui.ease.smooth(k); eye.fall(paper.px, W, H, cx + (W / 2 - cx) * c, cy + (H / 2 - cy) * c, 1 + (need - 1) * k ** 3.2); paper.put(); });
    paper.clear(); paper.put(); el.style.pointerEvents = 'none'; clock.wait(0.45).then(() => ui.close(el)); return said;
  }
  phase = 'slide'; el.style.pointerEvents = 'none'; tx = 1.4; ty = 0; const p1 = eye.pupil;
  if (ui.still) await clock.run(0.3, (k) => { el.style.opacity = 1 - k; });
  else { await clock.run(0.62, (k) => { slide = -W * 1.25 * k; eye.pupil = p1 + (0.55 - p1) * k; }, { by: ui.ease.in }); phase = 'done'; stop(); paper.clear(); paper.put(); await clock.run(0.3, (k) => { dim(1 - k); el.style.background = `rgba(12,12,13,${(1 - k).toFixed(3)})`; }); }
  ui.close(el); return said;
}
