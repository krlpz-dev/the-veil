import { Plate, RATIO } from './plate.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { Strokes, lines } from './ink.js';
import { Sheet, grid, noise, level, inkOrder } from './press.js';
import { PalePage } from './page.js';

// "Il tient quelque chose dans chaque main." Two framed plates over the dimmed picture. The first touch looks. Then one takes, or leaves.

// The picture behind, put out: darker where one reads.
export function dimmer(ui, el, low = 0.5) {
  const s = new Sheet(Math.ceil(ui.vw / grid.dot), Math.ceil(ui.vh / grid.dot)); s.canvas.classList.add('sheet'); el.append(s.canvas);
  const f = new Uint8Array(s.w * s.h), INK = [0, 0x780c0b0b, 0xc40c0b0b, 0xee0c0b0b];
  for (let y = 0, i = 0; y < s.h; y++) { const d = 150 + 70 * Math.min(1, Math.max(0, (y / s.h - low + 0.15) / 0.4)); for (let x = 0; x < s.w; x++, i++) { const e = Math.abs(x / s.w - 0.5) * 2, t = d + e * e * 46 + (noise(x / 40, y / 40, 6) - 0.5) * 34; f[i] = t > 255 ? 255 : t; } }
  return (k) => { const { w, h, px } = s; for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) px[i] = INK[level(x, y, (f[i] * k) | 0)]; s.put(); };
}

export async function loot(ui, { items = [], known = new Set(), fire = false } = {}) {
  if (!items.length) return null;
  const { clock, texts } = ui, T = texts.UI, el = ui.open('loot'), tight = ui.vh < 700, dim = dimmer(ui, el, 0.42);
  const words = (it) => (it.kind === 'weapon' ? texts.WEAPONS[it.id] : texts.RELICS[it.id]) || { name: it.id, line: '' };
  dim(0); clock.run(0.24, dim, { by: ui.ease.out });
  const plates = items.slice(0, 2).map((it) => Object.assign(new Plate(ui.base + 'ui/', it.id), { it }));
  await Promise.all([ui.fonts, ...plates.map((p) => p.load())]);
  if (ui.screen !== el) return null;

  // ---- where things go
  const vh = ui.vh, vw = Math.min(ui.vw, 470), x0 = (ui.vw - vw) / 2, two = plates.length > 1, small = two ? Math.min(188, (vw - 40) / 2) : Math.min(250, vw * 0.62), big = Math.min(vw * 0.72, (vh * (tight ? 0.43 : 0.455)) / RATIO, 330);
  const topY = vh * (tight ? 0.05 : 0.07), restY = vh * (tight ? 0.27 : 0.3), slot = (i) => (two ? { x: x0 + vw / 2 + (i ? 7 : -7 - small), y: restY + (i ? 0 : tight ? 12 : 20) } : { x: x0 + (vw - small) / 2, y: restY });
  const ask = new Say(fire ? '' : two ? T.hands : T.hand, 'line say'); // by the fire nobody holds anything: no sentence
  ask.el.style.top = `calc(${Math.round(vh * (tight ? 0.1 : 0.155))}px + var(--t) * .4)`; ask.el.style.fontSize = '22px'; el.append(ask.el);
  let picked = -1, settle = null, block = null;

  plates.forEach((p, i) => {
    const s = slot(i); p.fit(small); p.place(s.x, s.y); el.append(p.el);
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('aria-label', words(p.it).name); p.el.append(b); p.b = b;
    b.onlit = (on) => { if (picked !== i) p.set(p.ink, on ? 1.3 : picked < 0 ? 0.92 : 0.5); };
    const follow = (e) => { const r = p.el.getBoundingClientRect(); p.light((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height, 0.7); };
    b.addEventListener('pointerdown', follow); b.addEventListener('pointermove', (e) => { if (e.pressure > 0 || e.buttons) follow(e); });
    ui.tap(b, () => pick(i), { after: 0.2 });
    clock.run(0.75, (k) => p.set(k, 0.92), { delay: 0.12 + i * 0.16 });
  });
  clock.run(0.7, (k) => ask.set(k), { delay: 0.05 });
  plates.forEach((p, i) => clock.wait(1.05 + i * 0.12).then(() => el.isConnected && p.make(big)));

  // ---- choices
  const foot = document.createElement('div'); foot.className = 'mid'; foot.style.cssText = `bottom:calc(${Math.round(vh * (tight ? 0.025 : 0.055))}px + var(--b));gap:${tight ? 6 : 14}px`; el.append(foot);
  let answer; const done = new Promise((r) => { answer = r; }); el.onclose = () => answer(null);
  const take = ui.choice(T.take, () => { if (picked >= 0) answer(items[picked].id); }, { size: 42, seed: 6, cursor: true, sound: 'ui_confirm', after: 0.2 });
  const leave = ui.choice(T.leave, () => answer(null), { size: 42, seed: 7, after: 0.25 });
  el.keys = { left: () => pick(0), right: () => pick(two ? 1 : 0), ok: () => (picked < 0 ? pick(0) : answer(items[picked].id)), no: () => answer(null) };
  take.style.display = 'none'; foot.append(take, leave); ui.pair(take, leave); clock.run(0.4, (k) => leave.word.set(k, 0.8), { delay: 0.6 });

  // A swipe goes from one hand to the other.
  let from = null; el.addEventListener('pointerdown', (e) => { from = e.clientX; }); el.addEventListener('pointermove', (e) => { if (from === null || picked < 0 || !two || !(e.buttons || e.pressure)) return; const d = e.clientX - from; if (Math.abs(d) > 44) { from = null; pick(d < 0 ? 1 : 0); } }); el.addEventListener('pointerup', () => { from = null; });

  // ---- looking at one of them
  function pick(i) {
    if (picked === i) return; const before = picked; picked = i; settle?.stop(); ui.sound('ui_confirm', { gain: 0.35, rate: 1.2 });
    if (before < 0) { clock.run(0.18, (k) => ask.fade(k)).then(() => ask.el.remove()); take.style.display = ''; clock.run(0.3, (k) => { take.word.set(k); take.cursor.set(k); }, { delay: 0.12 }); }
    const go = plates.map((p, j) => {
      const from = { x: p.x, y: p.y, w: p.css * p.s, g: p.gain, lx: p.lx, ly: p.ly };
      if (j === i) { p.fit(big); p.el.style.zIndex = 2; return { p, from, to: { x: x0 + (vw - p.css) / 2, y: topY, w: p.css, g: 1.12 } }; }
      p.el.style.zIndex = 1; const w = small, y = topY + (big * RATIO - w * RATIO) * 0.5; // the other hand stays in sight
      return { p, from, to: { x: x0 + (j ? vw - 40 : 40 - w), y, w, g: 0.5 } };
    });
    settle = clock.run(ui.still ? 0.05 : 0.24, (k) => { for (const { p, from, to } of go) { const m = (a, b) => a + (b - a) * k; p.place(m(from.x, to.x), m(from.y, to.y), m(from.w, to.w) / p.css); p.lx = m(from.lx, 0.34); p.ly = m(from.ly, 0.26); p.pool = 0.4; p.set(1, m(from.g, to.g)); } }, { by: ui.ease.out });
    write(items[i]);
  }

  function write(it) {
    const w = words(it), old = block; if (old) old.remove();
    const b = (block = document.createElement('div')); b.className = 'at'; b.style.cssText = `left:${x0}px;width:${vw}px;top:${Math.round(topY + big * RATIO + (tight ? 9 : 18))}px;text-align:center`; el.append(b);
    const name = new Word(w.name, { face: 'small', size: tight ? 27 : 30, seed: it.id.length + 2, width: vw - 36 }), line = new Say(w.line, 'say'), secret = it.kind === 'weapon' ? w.truth : w.effect, knows = known?.has?.(it.id);
    line.el.style.cssText = `margin-top:${tight ? 3 : 8}px;font-size:${tight ? 18 : 20}px;line-height:1.28;text-wrap:balance`;
    b.append(name.el, line.el);
    clock.run(0.32, (k) => name.set(k)); clock.run(0.42, (k) => line.set(k), { delay: 0.08 });
    if (!secret) return;
    // What it does is written on a slip of paper, tied to it. Not known yet: somebody went over it with a brush.
    const slip = document.createElement('div'), t = document.createElement('p'); slip.className = 'slip'; slip.style.cssText = `margin-top:${tight ? 8 : 16}px;max-width:${Math.min(vw - 44, 340)}px;padding:${tight ? '9px 24px 11px' : '12px 26px 14px'}`; t.className = 'text'; t.style.cssText = `font-size:${tight ? 18 : 20}px;line-height:1.26`; t.textContent = secret.replace(/ ([?;:])/g, '\u00a0$1'); slip.append(t); b.append(slip);
    const range = document.createRange(); range.selectNodeContents(t); const wide = Math.max(...[...range.getClientRects()].map((r) => r.width)); slip.style.width = `${Math.ceil(wide) + 56}px`; // as wide as its words
    const r = slip.getBoundingClientRect(), leaf = new PalePage(r.width, r.height, { seed: it.id.charCodeAt(0) + it.id.length, folds: 0, torn: 4, shade: 12, damp: 0, tone: 226 }), order = inkOrder(leaf.w, leaf.h, 3, 1); Object.assign(leaf.canvas.style, { position: 'absolute', left: 0, top: 0 }); slip.prepend(leaf.canvas);
    let s = null;
    if (!knows) {
      t.setAttribute('aria-label', T.unknown); s = new Strokes(r.width, r.height); const rows = [];
      for (const q of lines(range, slip)) { const m = rows.find((o) => Math.abs(o.y - q.y) < 6); if (m) { const x1 = Math.max(m.x + m.w, q.x + q.w); m.x = Math.min(m.x, q.x); m.w = x1 - m.x; } else rows.push({ ...q }); }
      rows.forEach((q, n) => s.add(q.x - 4, q.y + q.h * 0.25, q.w + 8, q.h * 0.6, n * 5 + it.id.length)); s.draw(); slip.append(s.sheet.canvas);
      const hush = new Say(T.unknown, 'say'); hush.el.style.cssText = `margin-top:${tight ? 5 : 9}px;font-size:${tight ? 16 : 17}px;color:#98a295`; b.append(hush.el); clock.run(0.4, (k) => hush.set(k), { delay: 0.45 });
    }
    if (s) t.style.visibility = 'hidden'; // not even for a tenth of a second
    clock.run(0.34, (k) => { leaf.show(k, order); t.style.opacity = k; if (s) s.sheet.canvas.style.opacity = Math.min(1, k * 1.6); }, { delay: 0.16 }).then(() => { t.style.visibility = ''; });
  }

  const got = await done;
  // The hand closes.
  el.style.pointerEvents = 'none'; const chosen = got && picked >= 0 ? plates[picked] : null;
  await clock.run(0.2, (k) => { for (const p of plates) p.set(p === chosen ? 1 : 1 - k, p === chosen ? 1.1 + k * 0.8 : 0.5); foot.style.opacity = 1 - k; if (block) block.style.opacity = 1 - k; ask.el.style.opacity = 1 - k; });
  clock.run(0.28, (k) => { chosen?.set(1 - k, 1.5 - k); dim(1 - k); }).then(() => ui.close(el));
  return got || null;
}
