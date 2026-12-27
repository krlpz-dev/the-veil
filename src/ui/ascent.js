import { Sheet, COLD, BLOOD, grid, inkOrder, level, noise, hash } from './press.js';

// Of three cards he has touched one. The two others go back into the dark; his comes to the middle, turns white, and burns away into a few stars.
//
//   const up = new Ascent(ui, card)            beforehand, while he reads: what all of them need is worked out once (three cards of one size)
//   up.fades(card, k, flip)                    0..1: the light leaves it in patches, its shape drifts like smoke, then even its black is gone
//   up.whitens(card, k)                        0..1: light comes through it in patches, until there is nothing but white, words and all
//   up.burns(card, k)                          0..1: the white is eaten from its foot to its head, in tatters whose rim cools down to bone and teal
//   up.sows(k, x, y, scale)                    0..1: the stars that have left it by then
//   up.halo(k), up.place()                     the light behind it, 0..1 | where the middle of the screen is, if the phone has been turned
//   up.lets()                                  the last stars go out by themselves, over whatever comes next
const PAPER = 0xff0d0c0c, WHITE = 0xfff6fdff, SOFT = 80, DRIFT = 17;          // DRIFT, in dots: how far the smoke goes
const TORN = 0.36, RIM = 0.075;                                              // how much the blotches of the paper count against its height; how wide the rim is that cools
const GLOW = [0, 0x3cc9e6ee, 0x82d6eef4, 0xd2e4f6fb], STARS = 34, clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smooth = (v) => v * v * (3 - 2 * v);

export class Ascent {
  constructor(ui, card) {
    const { w, h } = card.sheet, n = w * h; this.ui = ui; this.w = w; this.h = h; this.order = inkOrder(w, h, 23); this.dx = new Int8Array(n); this.dy = new Int8Array(n); this.none = new Uint8Array(n);
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { this.dx[i] = (noise(x / 26, y / 15, 41) - 0.5) * 254; this.dy[i] = noise(x / 19, y / 24, 43) * 127; }
    // The light behind it, and the way up it opens: printed once, only its strength changes.
    const W = Math.round(w * 1.7), up = Math.round(h * 0.95), H = Math.round(up + h * 1.55), s = (this.light = new Sheet(W, H)), X = W / 2, Y = up + h / 2, a = w * 0.5, b = h * 0.5, far = Math.min(w * 0.45, h * 0.62);
    for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i++) {
      const ox = Math.max(0, Math.abs(x - X) - a * 0.78), oy = Math.max(0, Math.abs(y - Y) - b * 0.78), round = clamp(1 - Math.hypot(ox, oy) / far) ** 1.8 * 0.8 * (0.35 + 0.65 * clamp(Math.hypot((x - X) / a, (y - Y) / b) - 0.35)), rise = y < Y ? clamp(1 - (Y - y) / (up + b)) ** 1.5 * clamp(1 - Math.abs(x - X) / (a * 1.02)) ** 0.7 * (0.3 + 0.34 * noise(x / 9, 3, 5)) : 0;
      s.px[i] = GLOW[level(x, y, Math.min(255, (round + rise * (1 - round)) * 250) | 0)];
    }
    s.put(); const c = s.canvas; this.behind = c; c.classList.add('at'); c.style.cssText += ';pointer-events:none;opacity:0;z-index:2;will-change:opacity'; this.mid = Y; this.list = []; this.left = 0;
  }
  place() { const { ui, light: s } = this, d = s.dot; this.behind.style.left = `${Math.round((ui.vw / d - s.w) / 2) * d}px`; this.behind.style.top = `${Math.round(ui.vh / 2 / d - this.mid) * d}px`; }
  halo(k) { this.behind.style.opacity = clamp(k).toFixed(3); }

  // flip: the other way round, so that two of them never go in the same patches
  fades(card, k, flip = false) {
    const { w, h, order, dx, dy, none } = this, { px } = card.sheet, T = card.T || none, B = card.B || none, last = w * h - 1, front = k * (255 * 1.45 + SOFT * 2), far = (DRIFT * k * k) / 127;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const j = flip ? last - i : i, a = order[j] + SOFT - front, gone = clamp((a + 255 * 0.45 + SOFT * 0.4) / SOFT); if (gone < 1 && gone * 16 <= DOTS[((y & 3) << 2) | (x & 3)]) { px[i] = 0; continue; }
      const u = x + ((dx[j] * far) | 0), v = y + ((dy[j] * far) | 0); if (u < 0 || u >= w || v >= h) { px[i] = PAPER; continue; }
      const q = v * w + u, t = level(x, y, (T[q] * clamp(a / SOFT)) | 0); px[i] = (B[q] > 40 + hash(x & 3, y & 3, 5) * 190 ? BLOOD[t] : COLD[t]) || PAPER;
    }
    card.sheet.put(); card.box.style.opacity = clamp(1 - k * 2.6).toFixed(2);
  }

  whitens(card, k) {
    const { w, h, order, none } = this, { px } = card.sheet, T = card.T || none, B = card.B || none, front = k * (255 + SOFT * 1.6), lift = 1 + k * 0.7;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const lit = clamp((front - order[i]) / (SOFT * 1.6)), t = T[i] * lift + lit * lit * 350, v = level(x, y, Math.min(255, t) | 0); px[i] = t > 255 && (t - 255) * 0.18 > DOTS[((y & 3) << 2) | (x & 3)] ? WHITE : (B[i] * (1 - lit) > 40 + hash(x & 3, y & 3, 5) * 190 ? BLOOD[v] : COLD[v]) || PAPER;
    }
    card.sheet.put(); const { box } = card; box.style.filter = `brightness(${(1 + 0.6 * k).toFixed(2)})`; box.style.opacity = clamp((1 - k) * 3).toFixed(2);
  }

  // Where a dot of the paper stands, 0..1, from the first one that goes to the last.
  when(i, y) { return (1 - y / this.h) * (1 - TORN) + (this.order[i] / 255) * TORN; }
  burns(card, k) {
    const { w, h } = this, { px } = card.sheet, front = (this.front = k * (1 + RIM) - RIM * 0.5), m = card.sheet.dot;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const d = (this.when(i, y) - front) / RIM; if (d <= 0) { px[i] = 0; continue; } if (d >= 1) { px[i] = WHITE; continue; }
      const dot = DOTS[((y & 3) << 2) | (x & 3)]; px[i] = d < 0.4 ? (d * 40 > dot ? COLD[2] : d * 60 > dot ? COLD[1] : 0) : d < 0.75 ? ((d - 0.4) * 46 > dot ? COLD[3] : COLD[2]) : (d - 0.75) * 64 > dot ? WHITE : COLD[3];
    }
    card.sheet.put(); this.sheet = card.sheet; card.box.style.visibility = 'hidden'; const at = (this.light.h - this.mid - h / 2 + clamp(front) * h) * m, veil = `linear-gradient(to top,transparent ${(at - 90).toFixed(0)}px,#000 ${(at + 90).toFixed(0)}px)`; this.behind.style.webkitMaskImage = this.behind.style.maskImage = veil;
  }

  // x, y: the middle of the card, css px; scale: how large it is. They come off the rim.
  sows(k, x, y, scale) {
    this.white = k < 1 && this.sheet && { x, y, scale };
    if (!this.sky) this.opens(); const { w, h, list } = this, d = grid.dot, due = Math.round(STARS * clamp(k)); while (this.left < due) {
      const n = this.left++; let a = 0, b = 0; for (let tries = 0; tries < 80; tries++) { a = Math.floor(Math.random() * w); b = Math.floor(Math.random() * h); if (Math.abs(this.when(b * w + a, b) - this.front) < 0.03) break; }
      const big = n % 6 === 2, r = big ? 19 + Math.random() * 8 : n % 2 ? 10 + Math.random() * 6 : 5 + Math.random() * 4;
      list.push({ x: x + (a - w / 2) * d * scale, y: y + (b - h / 2) * d * scale, vx: (a / w - 0.5) * 34 + (Math.random() - 0.5) * 22, vy: -8 - Math.random() * 20, up: 40 + Math.random() * 90, r, kind: big ? n % 4 === 0 ? 1 : 2 : n % 3, t: 0, life: 0.85 + Math.random() * 0.5 + (big ? 0.25 : 0), p: Math.random() * 6.28, f: 4 + Math.random() * 3 });
    }
  }
  opens() {
    const { ui } = this, c = (this.sky = document.createElement('canvas')), g = c.getContext('2d'); let vw = 0, vh = 0; c.className = 'dots at'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'left:0;top:0;pointer-events:none;z-index:9'; ui.root.insertBefore(c, ui.turn);
    ui.clock.add((dt) => {
      if (vw !== ui.vw || vh !== ui.vh) { vw = ui.vw; vh = ui.vh; c.width = Math.ceil(vw / grid.dot); c.height = Math.ceil(vh / grid.dot); c.style.width = c.width * grid.dot + 'px'; c.style.height = c.height * grid.dot + 'px'; } g.clearRect(0, 0, c.width, c.height);
      this.list = this.list.filter((s) => (s.t += dt) < s.life); for (const s of this.list) star(g, s, dt); this.hides(g); if (this.over && !this.list.length) { c.remove(); return false; }
    });
  }
  // They come from behind it: what is still white is in front of them.
  hides(g) { const { white: q, sheet: c } = this; if (!q) return; const w = c.w * q.scale, h = c.h * q.scale; g.globalCompositeOperation = 'destination-out'; g.drawImage(c.canvas, q.x / grid.dot - w / 2, q.y / grid.dot - h / 2, w, h); g.globalCompositeOperation = 'source-over'; }
  lets() { this.over = true; this.white = null; this.behind.remove(); }
}

// The thresholds of the screen of dots, 0..15, for what is there or not.
const DOTS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// A star is a picture of its own, printed once for each size it has while it opens and closes. kind 0: four points   1: four long ones, four short ones between them   2: taller than wide, with a ring of light
const seen = new Map();
function sprite(kind, r) {
  const key = kind * 100 + r; if (seen.has(key)) return seen.get(key); const s = new Sheet(r * 2 + 1, r * 2 + 1), root = Math.sqrt(r), wide = kind === 2 ? 0.68 : 1, point = (x, y, far) => 1 - (Math.sqrt(x) + Math.sqrt(y)) / Math.sqrt(far);
  for (let y = -r, i = 0; y <= r; y++) for (let x = -r; x <= r; x++, i++) {
    const X = Math.abs(x) / wide, Y = Math.abs(y), far = Math.hypot(x, y); let v = Math.max(1 - (Math.sqrt(X) + Math.sqrt(Y)) / root, 0); if (kind === 1 && r > 5) v = Math.max(v, point(Math.abs(x + y) * 0.707, Math.abs(x - y) * 0.707, r * 0.62) * 0.9); v = Math.max(v, (1 - far / (r * 0.24 + 0.6)) * 0.9);
    const ring = kind === 2 && r > 9 ? clamp(1 - Math.abs(far - r * 0.52) / 1.3) * 0.32 : 0, air = clamp(1 - far / (r * 0.8)) ** 1.6 * 0.62 + ring; s.px[i] = v > 0.2 ? WHITE : v > 0.07 || (v >= 0 && (x === 0 || y === 0) && far < r * 0.86) ? COLD[3] : v > 0 ? COLD[2] : GLOW[level(x + r, y + r, (clamp(air) * 200) | 0)];
  }
  s.put(); seen.set(key, s.canvas); return s.canvas;
}
// It opens, it breathes, it closes; it goes up slowly, then less slowly, and sways.
function star(g, s, dt) {
  const k = s.t / s.life; s.vy -= s.up * dt; s.vx *= 1 - 1.2 * dt; s.x += (s.vx + Math.sin(s.p + s.t * 2.4) * 8) * dt; s.y += s.vy * dt;
  const open = smooth(clamp(k / 0.24)) * (1 - smooth(clamp((k - 0.45) / 0.55))), r = Math.round(s.r * open * (0.86 + 0.14 * Math.sin(s.p + s.t * s.f))); if (r < 1) return; g.drawImage(sprite(s.kind, r), Math.round(s.x / grid.dot) - r, Math.round(s.y / grid.dot) - r);
}
