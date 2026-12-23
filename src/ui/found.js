import { grid, tones } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { Slab, Loose } from './slab.js';
import { wordsOf } from './tomb.js';

// Something small, found while the world goes on: its engraving comes up from where it was, with its name and one line, and goes. It stops nothing and answers to nobody.
//   ui.found({ kind, id } | { coins: 3 }, { x, y })      x, y: where it was, in css px
const COMES = 0.32, STAYS = 1.9, GOES = 0.5, UP = 74;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// As many coins as there are, one on the other, up to seven. All of them are the one in the middle of the engraving.
const COIN = { x: 55.4, y: 52.3, rx: 21.6, ry: 17.6 }, LIE = [[0, 0], [-1.1, 0.75], [1.15, 0.55], [-0.35, -1.25], [0.95, -0.95], [-1.45, -0.45], [0.15, 1.45]], MANY = 7;
function pile(slab, n, k) {
  const { x, y, rx, ry } = COIN, { cell, cols, things } = slab.d, i = things.indexOf('coins'), w = Math.round(rx * 2 * k), h = Math.round(ry * 2 * k), one = tones(slab.things, w, h, (i % cols) * cell + x - rx, ((i / cols) | 0) * cell + y - ry, rx * 2, ry * 2, 0.6);
  const at = LIE.slice(0, n), x0 = Math.min(...at.map((p) => p[0])), y0 = Math.min(...at.map((p) => p[1])), step = [w * 0.62, h * 0.66], W = Math.round((Math.max(...at.map((p) => p[0])) - x0) * step[0]) + w + 2, H = Math.round((Math.max(...at.map((p) => p[1])) - y0) * step[1]) + h + 3, t = new Uint8Array(W * H), m = new Uint8Array(W * H);
  for (const [a, b] of [...at].reverse()) for (let j = -1; j < h + 2; j++) for (let q = -1; q < w + 1; q++) {
    const u = (q + 0.5 - w / 2) / (w / 2), v = (j + 0.5 - h / 2) / (h / 2), e = u * u + v * v, o = (Math.round((b - y0) * step[1]) + j + 1) * W + Math.round((a - x0) * step[0]) + q + 1; if (e > 1.16) continue;
    m[o] = 255; t[o] = e > 1 || j < 0 || j >= h || q < 0 || q >= w ? 12 : one[j * w + (a > 0 && b < 0 ? w - 1 - q : q)];
  }
  return { w: W, h: H, t, m };
}

export async function found(ui, what, at) {
  const me = (ui.finding = {}), { clock, texts } = ui, slab = new Slab(ui.base + 'ui/'); await Promise.all([slab.load(), ui.fonts]); if (ui.finding !== me || ui.screen) return;
  const { dot } = grid, el = document.createElement('div'), money = what.coins, t = money ? { kind: 'trinket', id: 'purse' } : what, w = money ? { name: String(money), line: '' } : wordsOf(texts, t), arm = t.kind === 'weapon'; el.className = 'at'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
  slab.f = 62 / (slab.d.niches.brow[2] * 0.9); const s = arm ? slab.sprite(t, 150 / (slab.d.arms[t.id].h * slab.f), true) : money && money <= MANY ? pile(slab, money, 0.62) : slab.sprite(t), l = new Loose(slab, t, null, el, { s, x: 0, y: 0 }), half = (s.w / 2 + 4) * dot, x = clamp(at.x, half + 6, ui.vw - half - 6), y1 = Math.max(at.y - UP - (s.h * dot) / 2, ui.safe.t + 60 + (s.h * dot) / 2);
  const box = document.createElement('div'); box.className = 'at dark'; box.style.cssText = `left:${clamp(x, 118, ui.vw - 118)}px;top:${y1 + (s.h * dot) / 2 - 4}px;transform:translateX(-50%);width:236px;text-align:center`; el.prepend(box);
  const name = new Word(w.name, { face: 'small', size: money ? 42 : 26, seed: w.name.length + 1, width: 236 }), line = w.line ? new Say(w.line, '') : null; name.el.style.position = 'relative'; box.append(name.el); if (line) { line.el.style.cssText = 'position:relative;font-size:17.5px;line-height:1.24;color:#d8d0ba;text-wrap:balance;text-shadow:0 0 3px #0b0b0c,0 1px 8px #0b0b0c'; box.append(line.el); }
  const stay = STAYS + (w.line ? w.line.length * 0.022 : -0.5); let gone = 0;
  const stop = clock.add((dt, age) => {
    if (ui.screen || !el.isConnected) { end(); return false; } if (ui.finding !== me) gone += dt * 2.5; else if (age > COMES + stay) gone += dt;
    const k = clamp(age / COMES), e = 1 - (1 - k) ** 3, out = clamp(gone / GOES); if (out >= 1) { end(); return false; }
    l.x = x / dot; l.y = (at.y + (y1 - at.y) * e - out * 10 + Math.sin(age * 2) * 1.5) / dot; l.size = 0.25 + 0.75 * e; l.draw((1.1 + 0.5 * (1 - clamp(age - COMES))) * (1 - out)); l.place(0, 0); l.sheet.canvas.style.opacity = 1 - out * out;
    const ink = clamp((age - 0.16) / 0.3); name.set(ink * (1 - out), 1); if (line) { if (out) line.fade(out); else line.set(clamp((age - 0.24) / 0.5)); } box.style.setProperty('--k', ink * (1 - out) * 0.85);
  });
  const end = () => { stop(); el.remove(); if (ui.finding === me) ui.finding = null; };
}
