import { OATHS } from '../data/oaths.js';
import { plate } from './closer.js';
import { COLD, Sheet, grid, image, level, tones } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';

// The words he can give before he leaves (src/data/oaths.js), each under its seal of black wax. A touch and the seal takes the light: he has sworn. Another one and he has not.
//   const s = await seal(ui, id, wide)       .el   .set(k)  how much light falls on it, 0..2
//   await vows(ui, host, all, sworn)          over the screen where he chooses who gets up. all: what he can swear. sworn: a Set, what he has sworn; it is changed on the way
const DULL = 0.6, SWORN = 1.4, ROUND = [15, 55, 290, 290];                       // light on a seal; where it is in its picture (tools/ui_seals.py)
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };

export async function seal(ui, id, wide) {
  const n = Math.round(wide / grid.dot), img = await image(`${ui.base}ui/book/${OATHS[id].art}.webp`), s = new Sheet(n, n), t = img ? tones(img, n, n, ...ROUND, 0.6) : new Uint8ClampedArray(n * n); let was = -1;
  const o = { el: s.canvas, set(k) { k = Math.round(k * 24) / 24; if (k === was) return o; was = k; for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) s.px[i] = (t[i] && COLD[level(x, y, Math.min(255, t[i] * k) | 0)]) || 0; s.put(); return o; } }; return o.set(0);
}

export async function vows(ui, host, all, sworn) {
  const { clock, texts: { OATHS: T }, flat, safe } = ui, tight = ui.vh < 700, el = make('div', 'vows', 'opacity:0'), { keys, refit } = host; host.append(el); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title); let answer, shut = false; const done = new Promise((ok) => { answer = ok; });
  const title = new Word(T.title, { face: 'small', size: tight ? 32 : 40, seed: 5, width: ui.vw - 30, worn: 0.3 }).set(1, 1.05); title.el.classList.add('at'); title.sheet.canvas.style.margin = '0 auto'; el.append(title.el);
  const n = all.length, W = Math.min(ui.vw - 28 - safe.l - safe.r, flat ? 900 : 440), head = safe.t + (flat ? 58 : tight ? 62 : 96), foot = safe.b + (flat ? 74 : tight ? 78 : 104), room = ui.vh - head - foot, gap = flat ? 14 : 6, w = flat ? (W - gap * (n - 1)) / n : W, h = flat ? room : Math.min(118, (room - gap * (n - 1)) / n), x0 = (ui.vw - W) / 2, y0 = head + (flat ? 0 : (room - h * n - gap * (n - 1)) * 0.4), size = flat ? Math.min(w * 0.7, h * 0.46) : h * 0.84;
  title.el.style.cssText += `;left:0;right:0;text-align:center;top:${flat ? safe.t + 12 : y0 - (tight ? 50 : 74)}px`;
  const rows = await Promise.all(all.map(async (id, i) => {
    const t = T[id], b = make('button', flat ? 'vow tall' : 'vow', `left:${x0 + (flat ? i * (w + gap) : 0)}px;top:${y0 + (flat ? 0 : i * (h + gap))}px;width:${w}px;height:${h}px`), s = await seal(ui, id, size), box = make('div', 'words'), name = new Word(t.name, { face: 'small', left: !flat, size: flat ? 22 : tight ? 25 : 29, width: flat ? w : w - size - 16, seed: i + 2, worn: 0.2 }), says = new Say(t.line); says.set(1);
    b.type = 'button'; b.setAttribute('aria-label', `${t.name}. ${t.line}`); box.append(name.el, says.el); b.append(s.el, box); el.append(b); const o = { id, b, s, name, v: 0, on: false };
    b.onlit = (on) => { o.on = on; }; ui.tap(b, () => { if (shut) return; const yes = !sworn.has(id); if (yes) sworn.add(id); else sworn.delete(id); b.setAttribute('aria-pressed', String(yes)); ui.buzz(yes ? [14, 30, 22] : 8); ui.sound(yes ? 'ui_confirm' : 'ui_tick', { gain: 0.5, rate: yes ? 0.7 : 0.6 }); }, { sound: null }); b.setAttribute('aria-pressed', String(sworn.has(id))); return o;
  }));
  const back = plate(ui, T.back, () => leaves(), { how: 'back', wide: Math.min(230, W) }), low = make('div', 'ways3', `bottom:${safe.b + (flat ? 10 : tight ? 12 : 26)}px;top:auto`); low.append(back); el.append(low);
  const stop = clock.add((dt) => { for (const o of rows) { const to = (sworn.has(o.id) ? SWORN : DULL) + (o.on ? 0.25 : 0); o.v += (to - o.v) * Math.min(1, dt * 9); o.s.set(o.v); o.name.set(1, sworn.has(o.id) ? 1.35 : 0.72); o.b.classList.toggle('sworn', sworn.has(o.id)); } });
  let at = -1; const go = (d) => { at = (at + d + n) % n; rows.forEach((o, i) => { o.on = i === at; }); }; host.keys = { left: () => go(-1), right: () => go(1), up: () => go(-1), down: () => go(1), ok: () => at >= 0 && rows[at].b.click(), no: () => leaves() };
  const ends = (how) => { if (shut) return; shut = true; stop(); host.keys = keys; host.refit = refit; answer(how); }; host.refit = () => { el.remove(); ends('again'); refit?.(); };
  function leaves() { if (shut) return; el.style.pointerEvents = 'none'; ui.sound('ui_tick', { gain: 0.4 }); clock.run(ui.still ? 0.02 : 0.22, (k) => { el.style.opacity = 1 - k; }).then(() => el.remove()); ends('done'); }
  clock.run(ui.still ? 0.02 : 0.3, (k) => { el.style.opacity = clamp(k); }); return done;
}
