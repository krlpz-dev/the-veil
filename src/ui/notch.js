import { Sheet, level, COLD, hash } from './press.js';
import { Word } from './word.js';
import { Say } from './say.js';
import { tally, wide } from './nail.js';

// One more notch. The name of what has grown, the strokes that were there already, and a nail that adds one. Then the sentence that came with it.
// It is told when nobody is near, stops nothing, and a finger goes through it.
//
//   ui.notch({ path, n, line, scar })      n: how many there are now, with this one. scar: something is owed to him
const ROOM = 150, PAD = 8, TALL = 48, BIG = 2;                                   // dots: how wide the strokes may go, and how high the sheet is with the dust that falls
const clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function notch(ui, { path, n, line = '', scar = false }) {
  const { clock, texts, audio, still } = ui; ui.noted?.();
  const el = document.createElement('div'); el.className = 'at'; el.style.cssText = `left:0;right:0;bottom:calc(${Math.round(ui.vh * 0.115)}px + var(--b));text-align:center;pointer-events:none;padding:16px 0 12px;background:radial-gradient(closest-side,rgba(8,10,10,.66),rgba(8,10,10,.4) 55%,rgba(8,10,10,0))`; el.setAttribute('role', 'status');
  const soft = ';position:static;padding:0 34px;font-size:19px;line-height:1.26', name = new Word(texts.PATHS[path].name, { face: 'small', size: 28, seed: n + 2 }), w = wide(n, ROOM, BIG), sheet = new Sheet(w + PAD * 2, TALL), say = new Say(line, 'whisper'), more = scar && new Say(texts.UI.scar, 'whisper');
  name.el.style.filter = sheet.canvas.style.filter = 'drop-shadow(0 0 3px #0b0b0c) drop-shadow(0 0 7px #0b0b0c)'; Object.assign(sheet.canvas.style, { margin: '1px auto 0' }); say.el.style.cssText += soft; if (more) more.el.style.cssText += soft + ';color:#c4684e;margin-top:3px';
  const box = document.createElement('div'); box.append(name.el); el.append(box, sheet.canvas, say.el); if (more) el.append(more.el); ui.root.insertBefore(el, ui.screen || ui.turn);

  const tone = new Uint8Array(sheet.w * sheet.h), put = (x, y, v) => { if (x >= 0 && y >= 0 && x < sheet.w && y < sheet.h) tone[y * sheet.w + x] = Math.max(tone[y * sheet.w + x], v); }, dust = [];
  const same = { room: ROOM, rows: 1, seed: 40, size: BIG }; let cut = -1, end = null, heard = false;
  const draw = (old, fresh) => {
    tone.fill(0); tally(put, PAD, PAD, n - 1, { ...same, bright: 0.5 * old }); if (fresh > 0) end = tally(put, PAD, PAD, n - 1, { ...same, part: fresh, only: n - 1, bright: 1.7 }) || end;
    for (const d of dust) if (d.v > 0) put(Math.round(d.x), Math.round(d.y), d.v);
    const { px, w: W, h: H } = sheet; for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) px[i] = tone[i] ? COLD[Math.max(1, level(x, y, tone[i]))] : 0; sheet.put();
  };
  const from = 0.5, dur = 0.16, last = more ? 4.1 : 3.4; let gone = false;
  const stop = clock.add((dt, t) => {
    name.set(clamp(t / 0.32)); say.set(clamp((t - 0.72) / 0.7)); if (more) more.set(clamp((t - 1.5) / 0.6));
    const u = still ? (t > from ? 1 : 0) : clamp((t - from) / dur); if (u > 0 && !heard) { heard = true; audio?.stone?.('grind', { dur: 0.17, gain: 0.34, rate: 1.9 }); ui.buzz(16); }
    if (u >= 1 && cut < 1 && end && !still) { audio?.stone?.('crumbs', { dur: 0.2, gain: 0.22, rate: 1.3 }); for (let i = 0; i < 7; i++) dust.push({ x: end.x + (hash(i, n, 1) - 0.5) * 8, y: end.y - hash(i, n, 4) * 12, vx: (hash(i, n, 2) - 0.5) * 16, vy: -4 - 10 * hash(i, n, 3), v: 160 + 80 * hash(i, n, 5) }); } cut = u;
    for (const d of dust) { d.vy += 120 * dt; d.x += d.vx * dt; d.y += d.vy * dt; d.v -= 190 * dt; }
    if (t < from + 1.6) draw(clamp(t / 0.4), u);
    if (t > last && !gone) leave(0.55);
  });
  function leave(d) { if (gone) return; gone = true; if (ui.noted === me) ui.noted = null; clock.run(d, (k) => { el.style.opacity = 1 - k; }).then(() => { stop(); el.remove(); }); }
  const me = (ui.noted = () => leave(0.12));
}
