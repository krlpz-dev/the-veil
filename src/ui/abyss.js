import { Plate, RATIO } from './plate.js';
import { Word } from './word.js';
import { Eye } from './eye.js';
import { dimmer } from './loot.js';
import { COLD, level, hash } from './press.js';

// The black page. The hands that hold it, the hole in it, and one question. The dust falls into it and does not come out.

// The sheet of parchment inside the framed plate, in fractions of the plate.
const HOLE = { x: 0.5, y: 0.5, w: 0.44, h: 0.53 };

export async function page(ui) {
  const { clock, texts } = ui, V = texts.VOID, el = ui.open('abyss'), tight = ui.vh < 700, dim = dimmer(ui, el, 0.5), me = (ui.abyss = { el });
  dim(0); clock.run(0.3, dim, { by: ui.ease.out });
  const p = new Plate(ui.base + 'ui/', 'page'), eye = new Eye(ui.base + 'ui/'); await Promise.all([ui.letters, p.load(), eye.load()]);
  if (ui.screen !== el) return false;
  const vw = ui.vw, vh = ui.vh, big = Math.min(vw * 0.76, (vh * (tight ? 0.5 : 0.5)) / RATIO, 340);
  p.fit(big); p.place((vw - p.css) / 2, vh * (tight ? 0.06 : 0.085)); el.append(p.el);
  const w = p.w, h = p.h, cx = HOLE.x * w, cy = HOLE.y * h, rx = (HOLE.w * w) / 2, ry = (HOLE.h * h) / 2;
  const motes = Array.from({ length: 70 }, (_, i) => ({ a: hash(i, 1, 4) * 6.28, r: 0.1 + hash(i, 2, 4), v: 0.5 + hash(i, 3, 4) }));
  me.look = 0; me.open = 0; me.gx = 0; eye.fit(Math.round(rx * 2.15)); me.calm = 1;
  p.over = () => { // drawn over the plate at each print
    const px = p.sheet.px, ink = p.ink;
    for (const m of motes) {
      const e = m.r ** 0.8, x = Math.round(cx + Math.cos(m.a) * rx * e * 0.98), y = Math.round(cy + Math.sin(m.a) * ry * e * 0.98), t = 235 * (0.35 + 0.65 * m.r) * ink * me.calm;
      if (m.r > 0.07) { px[y * w + x] = COLD[level(x, y, t | 0)] || px[y * w + x]; if (m.r > 0.55) { const X = Math.round(x - Math.cos(m.a)), Y = Math.round(y - Math.sin(m.a)); px[Y * w + X] = COLD[level(X, Y, (t * 0.5) | 0)] || px[Y * w + X]; } }
    }
    if (me.look > 0) { // something opens in it
      eye.open = me.open; eye.gx = me.gx; const T = eye.compose(0), W = eye.w, H = eye.h, ox = Math.round(cx - eye.px), oy = Math.round(cy - eye.py), reach = W * 0.5;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const X = ox + x, Y = oy + y, d = Math.hypot((x - eye.px) / (reach * 0.98), (y - eye.py) / (reach * 0.62)); if (d > 1) continue; const v = T[y * W + x] * me.look * Math.min(1, (1 - d) * 3.2); if (v > 5) px[Y * w + X] = COLD[level(X, Y, v | 0)] || px[Y * w + X]; }
    }
  };
  let acc = 0; me.stop = clock.add((dt) => { if (!el.isConnected) return false; for (const m of motes) { m.a += dt * (0.25 + 0.5 / (m.r + 0.12)) * m.v * 0.5; m.r -= dt * (0.05 + 0.06 / (m.r + 0.15)) * m.v; if (m.r < 0.05) { m.r = 1; m.a = Math.random() * 6.28; } } if ((acc += dt) < (me.look > 0 ? 0 : 1 / 31)) return; acc = 0; p.draw(); });
  clock.run(0.7, (k) => p.set(k, 0.95), { delay: 0.1 });

  const say = document.createElement('div'); say.className = 'line'; const top = p.y + p.css * RATIO; say.style.top = `${Math.round(top + (vh - top) * (tight ? 0.05 : 0.09))}px`; el.append(say);
  const ask = new Word(V.ask, { face: 'small', size: 30, width: vw - 44, seed: 9 }); ask.el.style.display = 'block'; ask.sheet.canvas.style.margin = '0 auto'; say.append(ask.el); clock.run(0.7, (k) => ask.set(k), { delay: 0.35 });
  Object.assign(me, { p, eye, say, ask, vw });

  let answer; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer(false);
  const foot = document.createElement('div'); foot.className = 'mid'; foot.style.cssText = `bottom:calc(${Math.round(vh * (tight ? 0.03 : 0.075))}px + var(--b));gap:${tight ? 26 : 38}px`; el.append(foot);
  const yes = ui.choice(V.yes, () => answer(true), { size: 43, seed: 2, cursor: true, after: 0.25, sound: 'ui_confirm' }), no = ui.choice(V.no, () => answer(false), { size: 43, seed: 5, after: 0.25 }); foot.append(yes, no); ui.pair(yes, no); el.keys = { ok: () => answer(!yes.contains(ui.mark(yes)) ? false : true), left: () => ui.mark(yes, yes), right: () => ui.mark(yes, no), no: () => answer(false) };
  clock.run(0.4, (k) => { yes.word.set(k); yes.cursor.set(k); no.word.set(k); }, { delay: 0.75 });
  const said = await done;
  foot.style.pointerEvents = 'none'; clock.run(0.2, (k) => { foot.style.opacity = 1 - k; ask.set(1 - k); }).then(() => foot.remove());
  me.said = said; me.wait = clock.run(2.5, () => {}); me.wait.then(() => { if (!me.told) ui.close(el); }); // nobody has anything to add
  return said;
}

export async function pageResult(ui, key) {
  const { clock, texts } = ui, V = texts.VOID, me = ui.abyss, text = V[key]; if (!text) return;
  if (!me || !me.el.isConnected) { ui.whisper(text, { dur: 2.6 }); return clock.wait(1.2); } // the page is already gone: only the words
  me.told = true; me.wait?.stop(); const { el, p, say, vw } = me; say.textContent = '';
  const w = new Word(text, { face: 'small', size: 30, width: vw - 44, seed: 11 }); w.el.style.display = 'block'; w.sheet.canvas.style.margin = '0 auto'; say.append(w.el);
  let skip; const out = new Promise((r) => { skip = r; }); ui.tap(el, () => skip(), { sound: null, after: 0.7 });
  clock.run(0.6, (k) => w.set(k), { delay: key === 'won' ? 0.55 : 0.2 });
  if (key === 'won') { clock.run(0.55, (k) => { me.calm = 1 - k; me.look = k; me.open = k * 1.04; }, { delay: 0.15, by: ui.ease.out }); clock.run(0.3, (k) => { me.look = 1 - k; }, { delay: 2.25 }); }
  if (key === 'lost') { clock.run(1.9, (k) => { me.look = Math.sin(k * 3.14) * 0.42; me.open = 0.62; me.gx = 1 - k * 2; me.calm = 1 - Math.sin(k * 3.14); }, { delay: 0.2 }); } // it goes by, it looks elsewhere
  if (key === 'refused') clock.run(0.4, (k) => p.set(1, 0.95 - k * 0.55));
  if (key === 'spent') clock.run(0.5, (k) => { me.calm = 1 - k; });
  await Promise.race([clock.wait(key === 'won' ? 2.7 : 2.3), out]);
  el.style.pointerEvents = 'none';
  await clock.run(0.35, (k) => { p.set(1 - k); w.set(1 - k); }); ui.close(el);
}
