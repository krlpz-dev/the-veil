import { xOf, yOf } from '../core/glass.js';
import { grid, inkOrder, dimmer } from './press.js';
import { Stone, smooth } from './stone.js';
import { Paper } from './paper.js';
import { Word } from './word.js';

// The stone of the beginning, much closer. Nobody has to open it this time: it is open, and what is in it comes out of it.
// Before one answers, a line says what it costs to look: this life.
// 'look': we go in, and there is nothing else. 'turn': we turn our head, the stone goes by, and it follows us as long as it can.

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export async function ending(ui, { depth = 0 } = {}) {
  const { clock, texts, ease } = ui, T = texts.UI, el = ui.open('ending'), dim = dimmer(ui, el, 0.1), eye = new Stone(ui.base + 'ui/'), snd = (kind, o) => ui.audio?.stone?.(kind, o);
  dim(0); clock.run(0.7, (k) => { dim(k); el.style.background = `rgba(12,12,13,${(k * k * k).toFixed(3)})`; });
  await Promise.all([ui.letters, eye.load()]); if (ui.screen !== el) return 'turn';
  const paper = new Paper(ui.vw, ui.vh, { seed: 12 + depth, dust: 0.4 }), show = (k) => { paper.canvas.style.opacity = k; };
  let W, H, cx, cy, order, hub; const fits = () => { W = paper.w; H = paper.h; eye.fit(Math.min(W * 1.95, 640)); eye.table(W, H, 40, Math.round(H * 0.14)); cx = Math.round(W * (ui.flat ? 0.36 : 0.5)); cy = Math.round(H * (ui.flat ? 0.5 : 0.4)); order = inkOrder(W, H, 7, 2); hub = eye.R * 0.5 * (eye.oil = 1.16); };
  fits(); eye.sink = 1; eye.lift = [1, 1, 1]; show(0); el.append(paper.canvas);
  const light = (k) => { eye.light = { x: eye.bx - 46 * eye.f, y: eye.by - 40 * eye.f, r: W * 0.86, k: 1.12 * k, low: 0.05 * k }; };
  let phase = 'wait', gx = -0.35, gy = 0.2, tx = 0, ty = 0, t = 0, acc = 0, ink = 0, off = 0, out = 0, speed = 0.05; light(1); el.refit = () => { dim.refit(); paper.refit(ui.vw, ui.vh); fits(); light(1); paint(); };          // turned: the same stone, cut again for the other side
  // It looks at the thumb, when there is one. Otherwise at us.
  const look = (e) => { tx = clamp((xOf(e) / ui.vw - 0.5) * 0.8, -0.45, 0.45); ty = clamp((yOf(e) / ui.vh - 0.4) * 0.9, -0.4, 0.4); };
  el.addEventListener('pointerdown', look); el.addEventListener('pointermove', look); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { tx = ty = 0; });
  const paint = () => {
    const beat = 1 + 0.07 * Math.max(0, Math.sin(t * 2.35)) ** 6; eye.gx = gx; eye.gy = gy; eye.compose(t);
    if (out > 0) eye.plunge(paper.px, W, H, cx + off, cy, { zoom: 1, spread: hub * (0.7 + out * 1.05) * beat, hole: hub * (0.1 + 0.2 * out) * beat, gain: 1.05, base: paper.base }); else eye.print(paper.px, paper.base, W, H, Math.round(cx + off - eye.bx), Math.round(cy - eye.by), { time: t });
    if (ink < 1) { const m = ink * 330; for (let i = 0, p = paper.px; i < p.length; i++) if (order[i] > m) p[i] = paper.base[i] || 0xff0d0c0c; } paper.put();
  };
  const stop = clock.add((dt, age) => {
    if (ui.screen !== el) return false; if (phase === 'done') return; t += dt;
    if (ink < 1) { ink = clamp((age - 0.35) / 1.1, 0, 1); show(clamp((age - 0.3) / 0.3, 0, 1)); }
    if (!ui.still) { const k = 1 - Math.exp(-dt * 2.6); gx += (tx - gx) * k; gy += (ty - gy) * k; eye.turn += speed * dt; }
    if (phase === 'wait' && age > 1.2) out = Math.min(1, out + dt * 0.42); // it comes out, slowly, and it goes on
    if ((acc += dt) < 1 / 31) return; acc = 0; paint();
  });
  snd('grind', { dur: 1.1, gain: 0.3, rate: 0.75 });

  const foot = document.createElement('div'); foot.className = 'mid two'; el.append(foot);
  const warns = new Word(texts.ENDING.warns, { face: 'small', size: 27, width: Math.min(Math.min(ui.vw, ui.vh) * 0.7, 300), seed: 6 }); warns.el.style.marginBottom = '14px'; foot.append(warns.el); clock.run(0.7, (k) => warns.set(k), { delay: 1.2 });       // as wide as the short side allows, so that it stays when the phone is turned
  let answer; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer('turn');
  const a = ui.choice(T.look, () => answer('look'), { size: 50, seed: 3, sound: 'ui_confirm', after: 0.4 }), b = ui.choice(T.turn, () => answer('turn'), { size: 43, seed: 8, after: 0.4 }); foot.append(a, b); el.keys = { ok: () => a.click(), no: () => b.click() };
  clock.run(0.5, (k) => a.word.set(k), { delay: 1.5 }); clock.run(0.5, (k) => b.word.set(k, 0.8), { delay: 1.8 });
  const said = await done; foot.style.pointerEvents = 'none'; clock.run(0.2, (k) => { foot.style.opacity = 1 - k; }); ink = 1; show(1); if (ui.screen !== el) return said;

  if (said === 'look') {
    ui.buzz([24, 140, 18, 90, 26, 60, 40]); phase = 'fall'; tx = ty = 0; snd('thud', { dur: 0.05, gain: 0.9 }); await clock.run(ui.still ? 0.05 : 0.5, (k) => { gx *= 1 - k; gy *= 1 - k; speed = 0.05 * (1 - k); });
    phase = 'done'; stop(); const s0 = hub * (0.7 + out * 1.05), h0 = hub * (0.1 + 0.2 * out), far = Stone.far(W, H, cx, H / 2); let last = 0;
    await clock.run(ui.still ? 0.25 : 1.5, (k) => {
      const c = ease.smooth(k), dt = k - last; last = k; eye.turn -= dt * (0.1 + 2.4 * k * k);
      eye.plunge(paper.px, W, H, cx, cy + (H / 2 - cy) * c, { zoom: 1 + 1.8 * k ** 2.4, spread: s0 * ((far * 2.4) / s0) ** (ease.smooth(clamp(k / 0.7, 0, 1)) ** 1.3), hole: h0 * ((far * 1.02) / h0) ** (clamp((k - 0.25) / 0.75, 0, 1) ** 1.8), gain: 1.05 }); paper.put();
    });
    paper.px.fill(0xff000000); paper.put(); el.style.pointerEvents = 'none'; clock.wait(0.45).then(() => ui.close(el)); return said;
  }
  phase = 'turn'; el.style.pointerEvents = 'none';
  if (ui.still) await clock.run(0.3, (k) => { el.style.opacity = 1 - k; });
  else { // the ball turns against us: it does not let go
    const x0 = off, g0 = out; snd('grind', { dur: 1.3, gain: 0.35, rate: 0.9 });
    await clock.run(1.5, (k) => { const c = ease.inout(k); off = x0 - c * W * 1.35; tx = smooth(0.1, 0.55, k) * 1.2; gx += (tx - gx) * 0.35; out = g0 * (1 - smooth(0, 0.24, k)); if (k > 0.24) out = 0; });
    phase = 'done'; stop(); await clock.run(0.45, (k) => { show(1 - k); dim(1 - k); el.style.background = `rgba(12,12,13,${(1 - k).toFixed(3)})`; });
  }
  ui.close(el); return said;
}
