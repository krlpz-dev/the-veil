import { grid, noise } from './press.js';
import { Eye } from './eye.js';
import { Paper } from './paper.js';
import { dimmer } from './loot.js';

// The veil of the beginning, much closer. This time nobody asks to part it. It is open, and it waits.
// 'look': the hole takes everything. 'turn': we turn our head, and there is only cloth; what was behind it has not moved.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export async function ending(ui, { depth = 0 } = {}) {
  const { clock, texts, ease } = ui, T = texts.UI, el = ui.open('ending'), dim = dimmer(ui, el, 0.1);
  dim(0); clock.run(0.7, (k) => { dim(k); el.style.background = `rgba(12,12,13,${(k * k * k).toFixed(3)})`; });
  await ui.letters; if (ui.screen !== el) return 'turn';
  const paper = new Paper(ui.vw, ui.vh, { seed: 12 + depth, dust: 0.5 }), W = paper.w, H = paper.h, tight = ui.vh < 700; el.append(paper.canvas); paper.base.fill(0); paper.clear(); paper.put();
  const eye = new Eye().fit(W, H, { pitch: 8.4, r: Math.min(W * 0.3, H * 0.165), mid: 0.4, y0: -0.34, y1: tight ? 0.8 : 0.79, soft: 0.3, side: 0.4, fold: 0.44, base: 0.1, seed: 3 }); eye.open = 1; eye.drawn = 0;
  let phase = 'wait', x = 0, y = 0, tx = 0.1, ty = 0.08, acc = 0;
  const look = (e) => { tx = clamp((e.clientX / ui.vw - 0.5) * 1.1, -0.6, 0.6); ty = clamp((e.clientY / grid.dot - eye.py) / (H * 0.4), -0.6, 0.6); };
  el.addEventListener('pointerdown', look); el.addEventListener('pointermove', look);
  const stop = clock.add((dt, t) => {
    if (ui.screen !== el) return false; if (phase === 'done') return;
    if (eye.drawn < 1) eye.drawn = clamp((t - 0.35) / 1.2, 0, 1);
    const k = 1 - Math.exp(-dt * 5); x += (tx - x) * k; y += (ty - y) * k; eye.gx = x; eye.gy = y;
    if (phase === 'wait') eye.pupil = 1 + 0.085 * Math.max(0, Math.sin(t * 2.35)) ** 6 + (noise(t * 0.7, 2, 3) - 0.5) * 0.08; // it beats
    if ((acc += dt) < 1 / 61) return; acc = 0; eye.print(paper.px, paper.base, t); paper.put();
  });

  const foot = document.createElement('div'); foot.className = 'mid'; foot.style.cssText = `flex-direction:column;gap:${tight ? 0 : 8}px;bottom:calc(${Math.round(ui.vh * (tight ? 0.03 : 0.06))}px + var(--b))`; el.append(foot);
  let answer; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer('turn');
  const a = ui.choice(T.look, () => answer('look'), { size: 50, seed: 3, sound: 'ui_confirm', after: 0.4 }), b = ui.choice(T.turn, () => answer('turn'), { size: 43, seed: 8, after: 0.4 }); foot.append(a, b); el.keys = { ok: () => a.click(), no: () => b.click() };
  clock.run(0.5, (k) => a.word.set(k), { delay: 1.5 }); clock.run(0.5, (k) => b.word.set(k, 0.8), { delay: 1.8 });
  const said = await done; foot.style.pointerEvents = 'none'; clock.run(0.2, (k) => { foot.style.opacity = 1 - k; }); eye.drawn = 1;

  if (said === 'look') {
    ui.buzz(24); phase = 'fall'; const p0 = eye.pupil; tx = ty = 0; await clock.run(0.24, (k) => { eye.pupil = p0 + (0.82 - p0) * k; });
    phase = 'done'; stop(); const r0 = Math.max(4, eye.hole), x0 = eye.cx, y0 = eye.cy, t0 = clock.t; eye.gx = eye.gy = 0;
    await clock.run(ui.still ? 0.25 : 0.95, (k) => { const c = ease.smooth(k); eye.px = x0 + (W / 2 - x0) * c; eye.py = y0 + (H / 2 - y0) * c; eye.rho = r0 * (eye.all / r0) ** (k ** 1.7); eye.print(paper.px, paper.base, t0 + k); paper.put(); });
    paper.px.fill(0xff000000); paper.put(); el.style.pointerEvents = 'none'; clock.wait(0.45).then(() => ui.close(el)); return said;
  }
  phase = 'slide'; el.style.pointerEvents = 'none'; tx = ty = 0;
  if (ui.still) await clock.run(0.3, (k) => { el.style.opacity = 1 - k; });
  else {
    const p0 = eye.px, s0 = eye.slide; await clock.run(0.66, (k) => { eye.px = p0 - (p0 + eye.r * 2.4) * k; eye.slide = s0 + W * 1.3 * k; }, { by: ease.inout }); // the folds go by with it
    await clock.run(0.45, (k) => { eye.gain = 1 - k; dim(1 - k); el.style.background = `rgba(12,12,13,${(1 - k).toFixed(3)})`; }); phase = 'done'; stop();
  }
  ui.close(el); return said;
}
