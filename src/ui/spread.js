import { Sheet, grid, level, noise } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { Slab, Loose } from './slab.js';
import { stuffOf, wordsOf } from './tomb.js';

// What was in the chest. Each thing comes up out of it as an engraving and waits in the air above him. One touch, and it is on him.
//
//   await ui.spread({ items, from, to, take })
//     items      [{ kind, id }]
//     from(), to()   where the chest and the man are on the screen, in css px: the picture behind still moves
//     take(t)    it is his. Called when the engraving has reached him. false: he cannot carry more
// It ends with the last thing, or with a touch under them: what is left stays where it was.
const INK = [0, 0x7a0c0b0b, 0xc80c0b0b, 0xf00c0b0b], RISE = 0.6, GO = 0.36, BREATH = 1.9;        // seconds
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t);

// How each stuff sounds when a hand takes it.
export function handled(ui, t, gain = 1) {
  const s = stuffOf(t), { audio } = ui;
  if (s === 'iron') ui.sound('clang', { gain: 0.2 * gain, rate: t.kind === 'weapon' ? 1.15 : 1.6 }); else if (s === 'ring' || s === 'bell') ui.sound('clang', { gain: 0.08 * gain, rate: 2.6 }); else if (s === 'glass') ui.sound('ui_tick', { gain: 0.5 * gain, rate: 1.9 }); else if (s === 'bone') ui.sound('hit_bone', { gain: 0.16 * gain, rate: 1.7 });
  else audio?.stuff?.('cloth', { dur: 0.4, gain: 0.42 * gain, rate: t.id === 'jerkin' || t.id === 'boots' ? 0.75 : 1 });
}

// Black above, where one reads; nothing below, where he is.
function night(ui, el) {
  const s = new Sheet(Math.ceil(ui.vw / grid.dot), Math.ceil(ui.vh / grid.dot)), f = new Uint8Array(s.w * s.h); s.canvas.classList.add('sheet'); el.append(s.canvas);
  for (let y = 0, i = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, i++) { const e = Math.abs(x / s.w - 0.5) * 2, v = y / s.h - e * e * 0.05 + (noise(x / 34, y / 22, 6) - 0.5) * 0.12; f[i] = 250 * soft(clamp((0.63 - v) / 0.22)); }
  return (k) => { const { w, h, px } = s; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = INK[level(x, y, (f[i] * k) | 0)]; s.put(); };
}

export async function spread(ui, { items, from, to, take }) {
  if (!items.length) return;
  const { clock, texts } = ui, el = ui.open('spread'), dark = night(ui, el), slab = new Slab(ui.base + 'ui/'); el.quiet = () => true; let over = false, answer; const done = new Promise((ok) => { answer = ok; }); el.onclose = () => { over = true; answer(); };
  dark(0); clock.run(0.34, dark, { by: ui.ease.out }); await Promise.all([slab.load(), ui.fonts]); if (over) return done;

  // ---- where they wait: each weapon on its side, on its own line, the rest three by three
  const { dot } = grid, W = ui.vw / dot, H = ui.vh / dot, tight = ui.vh < 700, arms = items.filter((t) => t.kind === 'weapon'), small = items.filter((t) => t.kind !== 'weapon'), rows = arms.map((t) => [t]); while (small.length) rows.push(small.splice(0, 3));
  const wide = Math.min(W, 380) / 3, name = (t, w) => new Word(wordsOf(texts, t).name, { face: 'small', size: tight ? 24 : 26, seed: t.id.length + 2, width: w * dot }), all = [], top = ui.safe.t / dot + H * (tight ? 0.035 : 0.06), room = H * 0.6 - top, gap = tight ? 6 : 12;
  const plan = (k) => {
    let y = top; all.length = 0; slab.made.clear(); slab.f = (Math.min(wide - 8, 108) * k) / (slab.d.niches.brow[2] * 0.9);
    for (const row of rows) {
      const put = row.map((t, i) => { const arm = t.kind === 'weapon', a = arm && slab.d.arms[t.id], s = arm ? slab.sprite(t, (clamp(a.h * 0.66, W * 0.44, Math.min(W, 380) * 0.8) * k) / (a.h * slab.f), true) : slab.sprite(t), x = arm ? W / 2 : W / 2 + (i - (row.length - 1) / 2) * wide; return { t, s, x, w: name(t, arm ? W * 0.9 : wide - 4) }; });
      const high = Math.max(...put.map((o) => o.s.h)), under = Math.max(...put.map((o) => o.w.sheet.h * o.w.sheet.dot)) / dot;
      for (const o of put) { o.y = y + high / 2; o.under = y + high + 1; o.half = row.length > 1 ? wide / 2 : Math.max(o.s.w / 2 + 14, wide / 2); o.y0 = y - gap / 2; o.y1 = y + high + under + gap / 2; all.push(o); } y += high + under + gap;
    }
    return y;
  };
  let end = plan(1); if (end - top > room) end = plan(clamp(room / (end - top), 0.5, 1));

  all.forEach((o, i) => {
    o.l = new Loose(slab, o.t, null, el, { s: o.s, x: o.x - o.s.w / 2, y: o.y - o.s.h / 2 }); o.late = 0.16 + i * 0.15; o.age = -o.late; o.l.sheet.canvas.style.visibility = 'hidden';
    const w = o.w.el; w.classList.add('at'); w.style.cssText = `left:${o.x * dot}px;top:${o.under * dot}px;transform:translateX(-50%)`; el.append(w);
  });
  const line = document.createElement('div'); line.className = 'at'; line.style.cssText = `left:0;right:0;top:${Math.round((end + 2) * dot)}px;pointer-events:none`; el.append(line);

  // ---- one line, each time he takes something
  let said = null; const say = (text) => { const old = said; said = null; if (old) clock.run(0.12, (k) => old.fade(k)).then(() => old.el.remove()); if (!text) return; const s = (said = new Say(text, 'line say')); s.el.style.cssText += `;font-size:${tight ? 19 : 21}px;line-height:1.28;color:#d8d0ba`; line.append(s.el); clock.run(0.42, (k) => s.set(k)); };

  let left = all.length, t = 0;
  function grab(o) {
    if (over || o.gone || o.age < RISE * 0.5) return; o.gone = true; o.go = 0; left--; ui.buzz(9); handled(ui, o.t, 0.6); const { x, y } = o.l; o.x0 = x; o.y0_ = y; const ink = o.w.ink; clock.run(0.16, (k) => o.w.set(ink * (1 - k)));
  }
  const arrive = (o) => { o.l.remove(); o.landed = true; handled(ui, o.t); ui.buzz(14); const more = take(o.t) !== false, text = wordsOf(texts, o.t).line; if (more && (left || all.some((q) => q.gone && !q.landed))) say(text); else leave(text); };

  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; const a = from(), b = to();
    all.forEach((o, i) => {
      if (o.landed) return; const { l } = o; o.age += dt; if (o.age < 0) return;
      if (o.gone) { const k = Math.min(1, (o.go += dt) / GO), s = k * k * (1.7 - 0.7 * k), bow = Math.sin(Math.PI * k) * 10; l.x = o.x0 + (b.x / dot - o.x0) * s; l.y = o.y0_ + (b.y / dot - o.y0_) * s - bow; l.size = 1 - 0.8 * s; l.up = 0; l.draw(1.3 + 0.5 * k); l.place(0, 0); if (k >= 1) arrive(o); return; }
      const k = Math.min(1, o.age / RISE), s = 1 - (1 - k) ** 3, beat = Math.sin(t * BREATH - i * 0.9); if (!o.seen) { o.seen = true; l.sheet.canvas.style.visibility = ''; ui.sound('page_touch', { gain: 0.22, rate: 1.25 + i * 0.06 }); }
      l.x = a.x / dot + (o.x - a.x / dot) * s; l.y = a.y / dot + (o.y - a.y / dot) * s + beat * 1.4 * k; l.size = 0.16 + 0.84 * s; l.sway = Math.sin(t * 1.1 + i * 2) * 0.6 * k; l.draw(0.96 + 0.3 * k + (k < 1 ? 0 : 0.12 * Math.max(0, beat))); l.place(0, 0);
      o.w.set(clamp((o.age - RISE * 0.55) / 0.4), 0.95);
    });
  });

  // ---- a finger: on one of them, or under them all
  const at = (e) => { const x = e.clientX / dot, y = e.clientY / dot; let best = null, bd = 1e9; for (const o of all) { if (o.gone || y < o.y0 - 6 || y > o.y1 + 4 || Math.abs(x - o.x) > o.half) continue; const d = Math.hypot(x - o.x, y - o.y); if (d < bd) { bd = d; best = o; } } return best; };
  el.addEventListener('pointerdown', (e) => { if (over || e.isPrimary === false) return; ui.audio?.unlock?.(); const o = at(e); if (o) grab(o); else if (t > 0.9 && e.clientY > (end + 6) * dot) leave(); });
  const next = () => all.find((o) => !o.gone); el.keys = { ok: () => { const o = next(); if (o) grab(o); }, no: () => leave() }; el.refit = () => leave(); el.state = { all, spot: (id) => { const o = all.find((q) => q.t.id === id); return [o.x * dot, o.y * dot]; } };

  // What he did not want goes back down.
  async function leave(text = null) {
    if (over) return; over = true; el.style.pointerEvents = 'none'; say(null); const rest = all.filter((o) => !o.gone), a = from(); rest.forEach((o) => { o.x0 = o.l.x; o.y0_ = o.l.y; o.landed = true; });
    await clock.run(0.34, (k) => { dark(1 - k); for (const o of rest) { const s = k * k; o.l.x = o.x0 + (a.x / dot - o.x0) * s; o.l.y = o.y0_ + (a.y / dot - o.y0_) * s; o.l.size = 1 - 0.85 * s; o.l.draw(1.1 - 0.4 * k); o.l.place(0, 0); o.w.set(1 - clamp(k * 2.5)); } });
    el.onclose = null; ui.close(el); if (text) ui.whisper(text, { dur: 2.2 }); answer();
  }
  return done;
}
