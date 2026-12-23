import { Sheet, grid, hash, image, level, tones } from './press.js';

// Coins. They jump up from where they were and fall one after the other into an old leather purse. It pulls its cord, and goes back where he keeps his things. Nothing waits for it.
//   ui.coins(n, { x, y })      how many he has just found, and where, in css px. The world counts them at once (things.earn), the purse as they fall
//   purse(ui, high)            the same purse, for whoever wants to show it: { sheet, draw({ open, fat, tall, gain }) }
const LEATHER = Uint32Array.of(0xff090b0e, 0xff1a2334, 0xff3a5678, 0xff8cb8d4), BRASS = Uint32Array.of(0xff080c0e, 0xff18344a, 0xff3c7ca0, 0xff98d8ee);      // four tones of each, as ImageData wants them
const EDGE = 0xb0080a0b, CORD = 0.235, LIP = 0.085, HIGH = 60, COIN = 7;                                       // of its height, from the top: where the cord goes round, where the mouth is. Dots
const COMES = 0.15, UP = 0.4, STEP = 0.06, MOST = 12, SHUTS = 0.13, STAYS = 0.5, GOES = 0.22;                          // seconds; coins one can see
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 3, back = (t) => 1 + 2.6 * (t - 1) ** 3 + 1.6 * (t - 1) ** 2;

export function purse(ui, high = HIGH) {
  const wide = Math.round((high * 134) / 150), W = Math.round(wide * 1.36) + 6, H = Math.round(high * 1.14) + 4, sheet = new Sheet(W, H), me = { sheet, wide, high, ready: false, draw }; let t = null, m = null;
  me.load = image(ui.base + 'ui/purse.webp').then((img) => { if (!img) return; const h = img.height / 2; t = tones(img, wide, high, 0, 0, img.width, h, 0.5); m = tones(img, wide, high, 0, h, img.width, h); me.ready = true; });
  // How much wider it is at that height, from its foot (0) to its lip (1), when its mouth is open.
  const mouth = (v, open) => 1 + open * (v > 1 - CORD ? 0.3 + 0.16 * ((v - 1 + CORD) / CORD) : 0.3 * ease(clamp((v - 0.42) / (0.58 - CORD))));
  function draw({ open = 0, fat = 1, tall = 1, gain = 1 } = {}) {
    if (!t) return; const { px } = sheet, cx = (W - 1) / 2, lx = wide * 0.445, top = H - 2 - high * tall, rx = wide * 0.2 * fat * mouth(1, open), ry = high * 0.062 * open, ox = cx - (wide / 2 - lx), oy = top + high * LIP * tall; px.fill(0);
    for (let y = 0; y < H; y++) {
      const v = (H - 2 - y) / (high * tall); if (v < 0) continue; const sy = Math.floor((1 - v) * high), k = 1 / (fat * mouth(Math.min(v, 1), open));
      for (let x = 0; x < W; x++) {
        const a = (x - ox) / rx, b = (y - oy) / (ry || 1), e = open > 0.1 ? a * a + b * b : 9; let q = -1;
        if (e < 1) q = b < 0.1 && e > 0.55 ? 120 + 110 * Math.max(0, -a * 0.7 - b * 0.4) : 0;                                                                                                             // the far lip, and what one sees inside
        else if (sy >= 0) { const sx = Math.round((x - cx) * k + lx + (wide / 2 - lx) * k), i = Math.min(high - 1, sy) * wide + sx; if (sx >= 0 && sx < wide && m[i] >= 110) q = Math.min(255, t[i] * gain); }
        if (q >= 0) px[y * W + x] = LEATHER[level(x, y, q | 0)];
      }
    }
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) if (!px[i] && ((x && px[i - 1] > EDGE) || (x < W - 1 && px[i + 1] > EDGE) || (y && px[i - W] > EDGE) || (y < H - 1 && px[i + W] > EDGE))) px[i] = EDGE;      // black right round it
    sheet.put();
  }
  return me;
}

// One coin, as it turns: a rim, a field that somebody struck a long time ago, and its thickness when it is seen from the side.
const FACES = new Map();
function face(turn) {
  const n = 8, k = Math.round(Math.abs(Math.cos(turn)) * n), side = Math.cos(turn) < 0 ? 1 : 0, key = k * 2 + side; if (FACES.has(key)) return FACES.get(key);
  const S = COIN * 2 + 5, c = (S - 1) / 2, px = new Uint32Array(S * S), ry = Math.max(0.6, (k / n) * COIN), edge = 1.6 * (1 - k / n) + 0.4;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const a = (x - c) / COIN, b = (y - c) / ry, d = Math.hypot(a, b), low = Math.hypot(a, (y - c - edge * 1.3) / ry), i = y * S + x; let v = -1;
    if (d <= 1) { const rim = d > 0.8, lit = 0.5 - 0.42 * (a * 0.7 + b * 0.7); v = rim ? 150 + 105 * lit : 74 + 120 * lit; if (!rim && (side ? Math.abs(a) < 0.16 || Math.abs(b) < 0.14 : Math.abs(d - 0.42) < 0.13)) v += 74; if (hash(x, y, 5) < 0.06) v *= 0.6; } else if (low <= 1.02) v = 60; else if (Math.min(d, low) < 1 + 1.25 / Math.max(2, ry)) v = 0;
    if (v >= 0) px[i] = BRASS[level(x, y, Math.min(255, v) | 0)];
  }
  FACES.set(key, px); return px;
}

export function coins(ui, n, at) {
  if (!(n > 0) || !at || ui.screen) return; const all = ui.who?.things.coins ?? n; if (ui.falling?.more(n, at, all)) return;
  ui.falling?.done(); ui.falling = new Fall(ui, all - n); ui.falling.more(n, at, all);
}

class Fall {
  constructor(ui, had) {
    this.ui = ui; this.shown = had; this.want = had; this.list = []; this.t = 0; this.end = 0; this.shut = 0; this.kick = 0; this.kv = 0; const el = (this.el = document.createElement('div')); el.className = 'at'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
    this.night = document.createElement('div'); this.night.className = 'at dark'; el.append(this.night); this.bag = purse(ui); this.back = document.createElement('div'); this.front = document.createElement('div'); for (const d of [this.back, this.bag.sheet.canvas, this.front]) { d.classList.add('at'); el.append(d); } Object.assign(this.back.style, { left: 0, top: 0 }); Object.assign(this.front.style, { left: 0, top: 0 });
    this.sum = document.createElement('div'); this.sum.className = 'at coins'; this.sum.textContent = String(had); el.append(this.sum); this.x = ui.vw / 2; this.y = ui.safe.t + 66;                  // the middle of it, its top
    this.stop = ui.clock.add((dt) => this.step(dt)); this.step(0);
  }
  // How many more, or nothing when it is too late: it has shut its mouth.
  more(n, at, all) {
    if (this.shut) return null; const seen = Math.min(n, MOST), { ui } = this, S = COIN * 2 + 5, from = Math.max(this.t, this.last || 0);
    for (let i = 0; i < seen; i++) {
      const s = new Sheet(S, S); s.canvas.classList.add('at'); s.canvas.style.visibility = 'hidden'; this.front.append(s.canvas); const u = seen > 1 ? (i / (seen - 1)) * 2 - 1 : 0;
      this.list.push({ s, t: -(from - this.t) - 0.05 - i * STEP, x0: at.x + (Math.random() - 0.5) * 26, y0: at.y, bend: ((i % 2 ? 1 : -1) * (24 + Math.random() * 40)) * (0.5 + Math.abs(u) * 0.5), top: 20 + Math.random() * 26, spin: 13 + Math.random() * 9, a: Math.random() * 6, worth: Math.floor((n * (i + 1)) / seen) - Math.floor((n * i) / seen) });
    }
    this.last = from + seen * STEP; this.want = all; ui.audio?.stuff?.('cloth', { dur: 0.16, gain: 0.16, rate: 1.5 }); return this;
  }
  step(dt) {
    const { ui, bag, el } = this, d = grid.dot; if (!el.isConnected || ui.screen) { this.done(); return false; } this.t += dt;
    const come = clamp(this.t / COMES), open = this.shut ? 1 - ease(clamp(this.shut / SHUTS)) : ease(clamp((this.t - 0.06) / 0.16)), go = clamp((this.shut - STAYS) / GOES), W = bag.sheet.w * d, H = bag.sheet.h * d;
    this.kv += (-this.kick * 900 - this.kv * 24) * Math.min(dt, 0.03); this.kick += this.kv * Math.min(dt, 0.03); const pull = this.shut && this.shut < 0.24 ? Math.sin((this.shut / 0.24) * Math.PI) * 0.07 : 0, tall = 1 - this.kick + pull, fat = 1 + this.kick * 0.9 - pull;
    if (bag.ready) bag.draw({ open, fat, tall, gain: 1.04 + 0.25 * clamp(this.lit || 0) }); this.lit = Math.max(0, (this.lit || 0) - dt * 5);
    const size = (0.5 + 0.5 * back(come)) * (1 - 0.62 * ease(go)), y = this.y - 34 * (1 - out(come)) - (this.y - ui.safe.t + 12) * go * go; bag.sheet.canvas.style.transform = `translate(${(this.x - W / 2).toFixed(1)}px,${(y + H * (1 - size) * 0.5).toFixed(1)}px) scale(${size.toFixed(3)})`; bag.sheet.canvas.style.opacity = Math.min(come * 1.4, 1 - go ** 3).toFixed(2);
    Object.assign(this.sum.style, { left: `${this.x + W * 0.42}px`, top: `${this.y + H * 0.46}px`, opacity: (clamp((this.t - 0.1) / 0.14) * (1 - clamp(go * 2.2))).toFixed(2) });
    this.night.style.cssText = `left:${this.x - 62}px;top:${this.y - 26}px;width:150px;height:${H + 40}px`; this.night.style.setProperty('--k', (come * (1 - go) * 0.7).toFixed(2));
    const mx = this.x - W * 0.02, my = this.y + H * 0.2; let left = 0;
    for (const c of this.list) {
      if (c.in) continue; left++; c.t += dt; if (c.t < 0) continue; const { s } = c, S = s.w * d, high = Math.max(60, c.y0 - my + c.top), g = (2 * high) / (UP * UP), down = Math.sqrt((2 * c.top) / g), T = UP + down, k = c.t / T;
      if (k >= 1) { this.takes(c); continue; }
      const h = high - 0.5 * g * (c.t - UP) ** 2, x = c.x0 + (mx - c.x0) * k + Math.sin(Math.PI * k) * c.bend; if (c.t > UP && !c.over) { c.over = true; this.back.append(s.canvas); }                 // from here on it is behind the lip
      s.px.set(face(c.a + c.t * c.spin)); s.put(); s.canvas.style.visibility = ''; s.canvas.style.transform = `translate(${(x - S / 2).toFixed(1)}px,${(c.y0 - h - S / 2).toFixed(1)}px)`;
    }
    if (!left && this.t > 0.3) { if (!this.shut) { ui.audio?.leather?.('in', { dur: 0.13, gain: 0.26, rate: 1.5 }); this.shut = 1e-3; ui.buzz(6); this.write(this.want); } this.shut += dt; if (go >= 1) { ui.bags?.(0.6); this.done(); return false; } }
  }
  takes(c) { const { ui } = this; c.in = true; c.s.canvas.remove(); this.kick = Math.min(0.2, this.kick + 0.05); this.kv += 1.5; this.lit = 1; this.write(Math.min(this.want, this.shown + c.worth)); ui.audio?.stuff?.('coin', { dur: 0.12, gain: 0.34, rate: 0.93 + Math.random() * 0.16 }); if ((ui.clock.t - (this.felt ?? -1)) > 0.05) { this.felt = ui.clock.t; ui.buzz(4); } }
  write(n) { this.shown = n; this.sum.textContent = String(n); }
  done() { this.stop?.(); this.el.remove(); if (this.ui.falling === this) this.ui.falling = null; }
}
