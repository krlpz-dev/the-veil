import { PalePage, lid } from './page.js';
import { Strokes, lines } from './ink.js';
import { Paper } from './paper.js';
import { grid, inkOrder, Sheet, noise } from './press.js';
import { Eye } from './eye.js';
import { Thumb } from './thumb.js';

// One more death, one more fragment. The page is under the ink; what this life has earned comes out under the thumb.
// The last word does not. Then "Encore", which is there from the start for those who cannot wait.

const NEW = '#5e150c', BLACK = 0xff0d0c0c, LINES = [[0, 1], [2], null, [3, 4, 5], [6], null, [7, 8], null, [9], [10], [11, 12], null, [13, 14]]; // how the hand cut the sentences

// The page is always the same one, only its ink changes: it is made ahead, a few rows at a time while one plays, and kept.
let made = null;
function layout(ui) {
  const vw = ui.vw, vh = ui.vh, key = [vw, vh, grid.k, ui.safe.t, ui.safe.b].join(); if (made && made.key === key) return made;
  const F = ui.texts.PAGE, tight = vh < 700, w = Math.min(vw - (tight ? 16 : 22), 400), foot = (tight ? 96 : 126) + ui.safe.b, top0 = Math.max(tight ? 8 : 16, ui.safe.t * 0.8), room = vh - foot - top0;
  const text = document.createElement('div'), spans = [], padX = Math.round(w * 0.098); text.className = 'text';
  for (const l of LINES) { const p = document.createElement('p'); if (!l) { p.className = 'gap'; text.append(p); continue; } l.forEach((n, i) => { const s = document.createElement('span'); s.textContent = F[n].replace(/ ([?;:])/g, '\u00a0$1'); if (i) p.append(' '); p.append(s); spans[n] = s; }); text.append(p); }
  const never = document.createElement('span'), q = document.createElement('p'); never.textContent = '\u00a0'.repeat(24); q.append(never); text.append(q);
  text.style.cssText = `left:0;top:0;width:${w}px;padding:0 ${padX}px;visibility:hidden`; ui.root.append(text);
  let size = Math.min(34, w / 11.2), hText = 0; const inner = w - padX * 2, over = () => Math.max(...spans.map((s) => s.offsetLeft + s.offsetWidth)) - padX > inner + 6, frame = tight ? 92 : 116;
  for (let n = 0; n < 14; n++) { text.style.fontSize = size.toFixed(1) + 'px'; text.style.lineHeight = tight ? 1.3 : 1.36; for (const g of text.querySelectorAll('.gap')) g.style.height = `${Math.round(size * (tight ? 0.42 : 0.56))}px`; hText = text.offsetHeight; if (hText + frame <= room && !over()) break; size *= 0.965; }
  text.remove();
  const h = Math.min(room, hText + frame + Math.min(40, Math.max(0, room - hText - frame) * 0.4)), page = new PalePage(w, h, { seed: 4, slow: true });
  made = { key, tight, w, h, hText, text, spans, never, page, x0: (vw - w) / 2, y0: top0 + (room - h) * 0.4, padY: (h - hText) * (tight ? 0.34 : 0.4), order: null, back: null, clean: null };
  return made;
}
function finish(ui, m, until) {
  if (!m.page.make(until)) return false; if (!m.clean) { m.clean = m.page.t.slice(); if (until < Infinity) return false; }
  if (!m.order) { m.order = inkOrder(m.page.w, m.page.h, 6, 2); if (until < Infinity) return false; }
  if (!m.back) { m.back = new Paper(ui.vw, ui.vh, { seed: 8, dust: 0.6 }); m.solid = m.back.base.map((v) => v || BLACK); if (until < Infinity) return false; }
  if (!m.veil) { const { w, h } = m.back; m.veil = new Eye().fit(w, h, { pitch: 8, r: w * 0.2, mid: 0.47, y0: -0.4, y1: 1.4, side: 0.3, fold: 0.42, base: 0.12, seed: 9 }); m.veil.px = w / 2; }
  return true;
}
// Called when the game starts.
export function prepareDeath(ui) {
  const idle = window.requestIdleCallback ? (f) => requestIdleCallback(f, { timeout: 900 }) : (f) => setTimeout(f, 90);
  const more = () => { if (!ui.root.isConnected || ui.busy) { setTimeout(() => idle(more), 1500); return; } let m; try { m = layout(ui); if (!finish(ui, m, performance.now() + 3)) idle(more); } catch (e) { console.warn(e); } };
  ui.fonts.then(() => setTimeout(() => idle(more), 2500));
}

export async function death(ui, { uncovered = [], fresh = null, step = 0 } = {}) {
  const { clock, texts } = ui, el = ui.open('death'), known = new Set(uncovered); known.delete(fresh);
  await ui.fonts; if (ui.screen !== el) return;
  const m = layout(ui); finish(ui, m, Infinity); const { tight, w, h, hText, text, spans, never, page, order, back, veil, solid, x0, y0, padY } = m; page.t.set(m.clean);

  // ---- the words
  // What is covered does not exist before its ink is dry: nobody reads through it while the page comes.
  spans.forEach((s, n) => { s.style.color = ''; s.style.visibility = known.has(n) ? '' : 'hidden'; if (known.has(n)) s.removeAttribute('aria-hidden'); else s.setAttribute('aria-hidden', 'true'); });
  // The threads close over the last thing that was seen.
  let age = 0; const drape = (rho, gain) => { veil.rho = rho; veil.gain = gain; veil.print(back.px, solid, age, 0); back.put(); }; el.append(back.canvas); drape(veil.all, 0.9);
  const leaf = document.createElement('div'); leaf.className = 'at'; leaf.style.cssText = `left:${x0}px;top:${y0}px;width:${w}px;height:${h}px`; el.append(leaf);
  page.clear(); page.put(); page.canvas.style.position = 'absolute'; leaf.append(page.canvas, text); text.style.top = `${padY}px`; text.style.visibility = ''; text.style.opacity = 0;

  // ---- how far: nine marks. Those one has gone through have a hole.
  const pitch = Math.min(25, (page.w * 0.8) / 9), my = page.h - ((h - hText - padY) * 0.46) / grid.dot; for (let i = 0; i < 9; i++) lid(page, page.w / 2 + (i - 4) * pitch, my, i < step);

  // ---- the ink over them
  const ink = new Strokes(w, h); leaf.append(ink.sheet.canvas); ink.sheet.canvas.style.opacity = 0;
  const cover = (s, seed, tall = 0.56, dry = 1) => lines(s, leaf).map((r) => ink.add(r.x - 3, r.y + r.h * (0.53 - tall / 2), r.w + 6, r.h * tall, seed, dry));
  let wet = [];
  spans.forEach((s, i) => { if (known.has(i)) return; const b = cover(s, i * 3 + 1); if (i === fresh) wet = b; });
  const word = cover(never, 91, 0.74, 0.35); cover(never, 92, 0.62, 0.2); ink.draw();
  if (fresh !== null && spans[fresh]) spans[fresh].style.color = NEW;

  // ---- again
  let go; const out = new Promise((r) => { go = r; }); el.onclose = go;
  const again = ui.choice(texts.UI.again, null, { size: tight ? 50 : 57, seed: 13 }); again.style.cssText += `;position:absolute;left:50%;transform:translateX(-50%);bottom:calc(${tight ? 14 : 26}px + var(--b))`; el.append(again);
  const zone = document.createElement('button'); zone.type = 'button'; zone.setAttribute('aria-label', texts.UI.again); zone.style.cssText = `position:absolute;left:0;right:0;bottom:0;height:${Math.round(ui.vh - y0 - h + 4)}px`; el.append(zone);
  let pressed = false; el.keys = { ok: () => zone.click() }; ui.tap(zone, () => { if (!pressed) { pressed = true; again.word.set(1, 1.5); go(); } }, { fast: true, sound: 'ui_confirm', after: 0.3 });

  // ---- time
  const wide = ui.still ? 0 : veil.all; clock.run(0.34, (k) => drape(wide * (1 - k) ** 1.5, 0.95 - 0.4 * k)).then(() => { let acc = 0; clock.add((dt) => { if (!el.isConnected || pressed) return false; age += dt; if ((acc += dt) > 0.05 && !ui.still) { acc = 0; drape(0, 0.55); } }); });
  clock.run(0.36, (k) => page.show(k, order), { delay: 0.14 });
  clock.run(0.2, (k) => { text.style.opacity = ink.sheet.canvas.style.opacity = k; }, { delay: 0.3 }).then(() => { for (const s of spans) s.style.visibility = ''; });
  clock.run(0.3, (k) => { if (!pressed) again.word.set(k); }, { delay: 0.2 }); clock.add((dt, t) => { if (!el.isConnected || pressed) return false; if (t > 0.6) again.word.set(1, 1.02 + 0.09 * Math.cos((t - 0.6) * 2.4)); });

  const sum = () => wet.reduce((s, b) => s + ink.left(b), 0), full = sum(); let freed = !wet.length, sounded = false;
  const lift = (cx, cy, r, f) => {
    if (freed) return; let hit = false; for (const b of wet) if (cy > b.y0 - r && cy < b.y1 + r && cx > b.x0 - r && cx < b.x1 + r) { ink.rub(b, cx, cy, r, f); ink.draw(b); hit = true; } if (!hit) return;
    if (!sounded) { sounded = true; ui.sound('page_touch', { gain: 0.35, rate: 1.5 }); }
    if (sum() < full * 0.03) { freed = true; for (const b of wet) { for (let y = b.y0; y < b.y1; y++) ink.d.fill(0, y * ink.sheet.w + b.x0, y * ink.sheet.w + b.x1); } keep(); ink.draw(); spans[fresh]?.removeAttribute('aria-hidden'); ui.buzz(10); ui.sound('ui_tick', { gain: 0.5 }); }
  };
  const keep = () => spans.forEach((s, i) => { if (!known.has(i) && i !== fresh) cover(s, i * 3 + 1); }); // the neighbours' ink was under the same hand
  // By itself, from left to right, if no thumb helps.
  if (wet.length) clock.add((dt, t) => { if (freed || !el.isConnected) return false; if (t < 0.56) return; let d = ((t - 0.56) / 0.62) * wet.reduce((s, b) => s + b.x1 - b.x0, 0) * 1.25; for (const b of wet) { const l = b.x1 - b.x0, y = (b.y0 + b.y1) / 2; if (d > -10) lift(b.x0 + Math.min(d, l + 8), y, 16, 14 * dt); if (d > l * 0.35) lift(b.x0 + Math.min(d, l) * 0.5, y, l * 0.6 + 8, 5 * dt); d -= l; } });

  // ---- the thumb on the page
  let rubs = 0, opened = false, stained = 0, last = null; el.quiet = (e) => leaf.contains(e.target);
  const at = (e) => { const r = leaf.getBoundingClientRect(); return { x: (e.clientX - r.left) / grid.dot, y: (e.clientY - r.top) / grid.dot }; }, onWord = (p) => word.some((b) => p.x > b.x0 - 6 && p.x < b.x1 + 6 && p.y > b.y0 - 6 && p.y < b.y1 + 6);
  leaf.addEventListener('pointerdown', (e) => { const p = at(e); last = p; p.on = onWord(p); lift(p.x, p.y, 17, 0.75); if (p.on) insist(e); print(e, !p.on && stained > 0); });
  leaf.addEventListener('pointermove', (e) => { if (!last || !(e.buttons || e.pressure)) return; const p = at(e), n = Math.max(1, Math.round(Math.hypot(p.x - last.x, p.y - last.y) / 5)); for (let i = 1; i <= n; i++) lift(last.x + ((p.x - last.x) * i) / n, last.y + ((p.y - last.y) * i) / n, 17, 0.5); p.on = onWord(p); p.far = (last.far || 0) + Math.abs(p.x - last.x); if (p.on && p.far > 60) { p.far = 0; insist(e); } last = p; });
  leaf.addEventListener('pointerup', () => { last = null; });
  // A thumb is only damp. Unless it has touched the last word: that ink does not come off, it comes on.
  function print(e, black) {
    if (black) stained--; const t = new Thumb(), r = leaf.getBoundingClientRect(), v = black ? 0.5 + stained * 0.18 : 0.42; t.at(e.clientX - r.left, e.clientY - r.top).set(1, v, black ? Uint32Array.of(0, 0x5a0d0c0c, 0xa00d0c0c, 0xe60d0c0c) : Uint32Array.of(0, 0x33131618, 0x55131618, 0x77131618)); leaf.append(t.el);
    if (!black) clock.run(0.7, (k) => { t.el.style.opacity = 1 - k; }, { delay: 0.12 }).then(() => t.el.remove());
  }
  function insist(e) { rubs++; stained = Math.min(3, rubs + 1); ui.sound('ui_tick', { gain: 0.4, rate: 0.6 }); if (rubs >= 3 && !opened) { opened = true; glance(ui, leaf, word[0], e); } }

  await out;
  el.style.pointerEvents = 'none'; const all = ink.sheet;
  // The whole page is crossed out, by the same hand.
  clock.run(0.13, (k) => { const { px, w: W, h: H } = all; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (px[i] !== BLACK && noise((x * 0.88 - y * 0.47) / 64, (y * 0.88 + x * 0.47) / 6.5, 5) * 0.62 + noise(x / 60, y / 60, 9) * 0.38 < k * 1.06) px[i] = BLACK; all.put(); again.word.set(1 - k, 1.5); }).then(() => {
    if (ui.still) return ui.close(el); leaf.remove(); const far = veil.all; clock.run(0.27, (k) => { age += 0.03; drape(2 + far * k ** 1.7, 0.55 + 0.4 * k); }).then(() => ui.close(el)); // and the threads part: behind them it has already begun again
  });
}

// The crossed-out word has threads, for a moment, and they part under the thumb. Nothing is heard meanwhile.
async function glance(ui, leaf, b, e) {
  const w = b.x1 - b.x0 - 6, h = Math.round((b.y1 - b.y0) * 0.94), s = new Sheet(w, h), eye = new Eye().fit(w, h, { pitch: Math.max(3, h / 7), r: h * 0.27, mid: 0.5, y0: -0.3, y1: 1.3, side: 0.8, fold: 0.2, base: 0.34, rough: 0.5, seed: 2, reach: w }); if (!leaf.isConnected) return;
  Object.assign(s.canvas.style, { position: 'absolute', left: `${(b.x0 + 3) * grid.dot}px`, top: `${(b.y0 + (b.y1 - b.y0 - h) / 2) * grid.dot}px` }); leaf.append(s.canvas);
  const r = leaf.getBoundingClientRect(), none = new Uint32Array(w * h); eye.px = Math.max(h * 0.8, Math.min(w - h * 0.8, (e.clientX - r.left) / grid.dot - b.x0 - 3)); eye.py = h / 2; ui.audio?.hush?.(1.1, 0.6); ui.buzz([0, 60, 24]);
  const draw = (t) => { eye.print(s.px, none, t); s.put(); };
  await ui.clock.run(0.16, (k) => { eye.drawn = k; draw(k); }); await ui.clock.run(0.12, (k) => { eye.open = k; draw(k); }, { by: ui.ease.out }); await ui.clock.run(0.5, draw); await ui.clock.run(0.09, (k) => { eye.open = 1 - k; eye.gain = 1 - k * 0.8; draw(1); }); s.canvas.remove();
}
