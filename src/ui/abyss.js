import { Plate, RATIO } from './plate.js';
import { Word } from './word.js';
import { Stone, smooth } from './stone.js';
import { dimmer } from './loot.js';
import { COLD, level, hash } from './press.js';

// The black page. The hands that hold it, the hole in it, and one question. The dust falls into it and does not come out.
// Far behind it, very small, there is a stone.

// The sheet of parchment inside the framed plate, in fractions of the plate.
const HOLE = { x: 0.5, y: 0.5, w: 0.44, h: 0.53 };

export async function page(ui) {
  const { clock, texts } = ui, V = texts.VOID, el = ui.open('abyss'), tight = ui.vh < 700, dim = dimmer(ui, el, 0.5), me = (ui.abyss = { el });
  dim(0); clock.run(0.3, dim, { by: ui.ease.out });
  const p = new Plate(ui.base + 'ui/', 'page'), eye = new Stone(ui.base + 'ui/'); await Promise.all([ui.letters, p.load(), eye.load().catch(() => {})]);
  if (ui.screen !== el) return false;
  const vw = ui.vw, vh = ui.vh, big = Math.min(vw * 0.76, (vh * (tight ? 0.5 : 0.5)) / RATIO, 340);
  p.fit(big); p.place((vw - p.css) / 2, vh * (tight ? 0.06 : 0.085)); el.append(p.el);
  const w = p.w, h = p.h, cx = HOLE.x * w, cy = HOLE.y * h, rx = (HOLE.w * w) / 2, ry = (HOLE.h * h) / 2;
  const motes = Array.from({ length: 70 }, (_, i) => ({ a: hash(i, 1, 4) * 6.28, r: 0.1 + hash(i, 2, 4), v: 0.5 + hash(i, 3, 4) }));
  me.look = 0; me.open = 0; me.gx = 0; me.gy = 0; me.calm = 1; me.t = 0; me.eye = eye;
  if (eye.d) { eye.fit(rx * 3.3); eye.light = { x: eye.bx - 26 * eye.f, y: eye.by - 40 * eye.f, r: eye.w * 0.44, k: 1.25, low: 0 }; }
  p.over = () => { // drawn over the plate at each print
    const px = p.sheet.px, ink = p.ink;
    for (const m of motes) {
      const e = m.r ** 0.8, x = Math.round(cx + Math.cos(m.a) * rx * e * 0.98), y = Math.round(cy + Math.sin(m.a) * ry * e * 0.98), t = 235 * (0.35 + 0.65 * m.r) * ink * me.calm;
      if (m.r > 0.07) { px[y * w + x] = COLD[level(x, y, t | 0)] || px[y * w + x]; if (m.r > 0.55) { const X = Math.round(x - Math.cos(m.a)), Y = Math.round(y - Math.sin(m.a)); px[Y * w + X] = COLD[level(X, Y, (t * 0.5) | 0)] || px[Y * w + X]; } }
    }
    if (me.look > 0 && eye.d) { // something, where there was nothing
      const { w: ew, y0, y1, bx, by, light: g } = eye, o = me.open; eye.sink = Math.min(1, o * 4); eye.lift = [o, smooth(0, 0.8, o), smooth(0.12, 1, o)]; eye.gx = me.gx; eye.gy = me.gy; eye.turn = me.t * 0.12; const W = eye.compose(me.t);
      for (let y = Math.ceil(cy - ry); y < cy + ry; y++) for (let x = Math.ceil(cx - rx); x < cx + rx; x++) {
        const u = (x - cx) / rx, v = (y - cy) / ry, e = 1 - (u * u) ** 2 - (v * v) ** 2; if (e <= 0) continue; const X = Math.round(x - cx + bx), Y = Math.round(y - cy + by); if (X < 0 || Y < 0 || X >= ew || Y >= eye.h) continue;
        const q = 1 - ((X - g.x) ** 2 + (Y - g.y) ** 2) / (g.r * g.r); if (q <= 0) continue; const t = (Y >= y0 && Y <= y1 ? W[(Y - y0) * ew + X] : eye.O[Y * ew + X]) * g.k * q * me.look * Math.min(1, e * 3) * ink, i = Math.round(y) * w + Math.round(x);
        if (me.look > 0.5 || t > 3) px[i] = COLD[level(x, y, t > 255 ? 255 : t | 0)] || 0xff000000;
      }
    }
  };
  let acc = 0; me.stop = clock.add((dt) => { if (!el.isConnected) return false; me.t += dt; for (const m of motes) { m.a += dt * (0.25 + 0.5 / (m.r + 0.12)) * m.v * 0.5; m.r -= dt * (0.05 + 0.06 / (m.r + 0.15)) * m.v; if (m.r < 0.05) { m.r = 1; m.a = Math.random() * 6.28; } } if ((acc += dt) < (me.look > 0 ? 0 : 1 / 31)) return; acc = 0; p.draw(); });
  clock.run(0.7, (k) => p.set(k, 0.95), { delay: 0.1 });

  const say = document.createElement('div'); say.className = 'line'; const top = p.y + p.css * RATIO; say.style.top = `${Math.round(top + (vh - top) * (tight ? 0.05 : 0.09))}px`; el.append(say);
  const ask = new Word(V.ask, { face: 'small', size: 30, width: vw - 44, seed: 9 }); ask.el.style.display = 'block'; ask.sheet.canvas.style.margin = '0 auto'; say.append(ask.el); clock.run(0.7, (k) => ask.set(k), { delay: 0.35 });
  Object.assign(me, { p, say, ask, vw });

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
  if (!me || !me.say || !me.el.isConnected) { ui.whisper(text, { dur: 2.6 }); return clock.wait(1.2); } // the page is already gone: only the words
  me.told = true; me.wait?.stop(); const { el, p, say, vw } = me; say.textContent = '';
  const w = new Word(text, { face: 'small', size: 30, width: vw - 44, seed: 11 }); w.el.style.display = 'block'; w.sheet.canvas.style.margin = '0 auto'; say.append(w.el);
  let skip; const out = new Promise((r) => { skip = r; }); ui.tap(el, () => skip(), { sound: null, after: 0.7 });
  clock.run(0.6, (k) => w.set(k), { delay: key === 'won' ? 1.55 : 0.2 });
  const snd = (kind, o) => ui.audio?.stone?.(kind, o);
  if (key === 'won') { // it was shut, it opens; it was looking elsewhere, it turns, and it stops
    me.gx = -0.9; me.gy = 0.3; snd('grind', { dur: 0.9, gain: 0.3, rate: 1.1 });
    clock.run(0.5, (k) => { me.calm = 1 - k; me.look = k; }, { delay: 0.05 }); clock.run(0.8, (k) => { me.open = k; }, { delay: 0.25, by: ui.ease.inout });
    clock.run(0.62, (k) => { me.gx = -0.9 * (1 - k); me.gy = 0.3 * (1 - k); }, { delay: 1.1, by: (k) => k ** 1.7 }).then(() => { if (!el.isConnected) return; me.gx = me.gy = 0; snd('thud', { dur: 0.05, gain: 0.7 }); ui.buzz(24); }); clock.run(0.3, (k) => { me.look = 1 - k; }, { delay: 2.6 });
  }
  if (key === 'lost') { me.gx = 1.15; me.gy = 0.25; snd('grind', { dur: 1.6, gain: 0.16, rate: 0.8 }); clock.run(2, (k) => { me.look = Math.sin(k * 3.14) ** 0.7 * 0.62; me.open = 0.46 * Math.sin(k * 3.14) ** 0.5; me.gx = 1.15 - k * 2.3; me.calm = 1 - Math.sin(k * 3.14); }, { delay: 0.1 }); } // it goes by, half open. It was not for you
  if (key === 'refused') clock.run(0.4, (k) => p.set(1, 0.95 - k * 0.55));
  if (key === 'spent') clock.run(0.5, (k) => { me.calm = 1 - k; });
  await Promise.race([clock.wait(key === 'won' ? 2.95 : 2.3), out]);
  el.style.pointerEvents = 'none';
  await clock.run(0.35, (k) => { p.set(1 - k); w.set(1 - k); }); ui.close(el);
}
