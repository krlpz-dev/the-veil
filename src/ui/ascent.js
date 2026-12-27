import { Sheet, COLD, BLOOD, grid, inkOrder, level, noise, hash } from './press.js';

// Of three cards he has touched one. The two others go back into the dark; his comes to the middle, takes the light, and goes up in stars.
//
//   const up = new Ascent(ui, card)            beforehand, while he reads: what all of them need is worked out once (three cards of one size)
//   up.fades(card, k, flip)                    0..1: the light leaves it in patches, its shape drifts like smoke, then even its black is gone
//   up.shines(card, k)                         0..1: it is warm, and a band of light goes over it
//   up.burns(card, k)                          0..1: from its foot to its head. Where it goes, stars leave it
//   up.halo(k), up.place()                     the light behind it, 0..1 | where the middle of the screen is, if the phone has been turned
//   up.lets()                                  the last stars go out by themselves, over whatever comes next
const PAPER = 0xff0d0c0c, WHITE = 0xffeaf6fa, SOFT = 80, DRIFT = 17, ROUGH = 26, HOT = 34;          // the last three in dots: how far the smoke goes, how torn the edge is, how far ahead of it the card is white
const GLOW = [0, 0x3cc9e6ee, 0x82d6eef4, 0xd2e4f6fb], STARS = 460, MOST = 460;
const TONES = ['#1f3433', '#617c71', '#cfc6ae', '#faf6ea'], clamp = (v) => (v < 0 ? 0 : v > 1 ? 1 : v), smooth = (v) => v * v * (3 - 2 * v);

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

  shines(card, k) { this.burns(card, 0, k); }

  burns(card, k, hot = 1) {
    const { w, h, order, none } = this, { px } = card.sheet, T = card.T || none, B = card.B || none, front = k * (h + ROUGH + HOT) - HOT * (1 - clamp(k * 9)), lift = 1 + hot * 0.85, base = 46 * hot * hot, beam = k > 0 ? -999 : -w * 0.35 + (w + h * 0.5 + w * 0.5) * hot, wide = w * 0.16;
    for (let y = 0, i = 0; y < h; y++) { const up = h - y; for (let x = 0; x < w; x++, i++) {
      const d = up + order[i] * (ROUGH / 255) - front; if (k > 0 && d < 0) { px[i] = 0; continue; } if (k > 0 && d < 2.5) { px[i] = WHITE; continue; }
      const m = Math.abs(x + (y - h / 2) * 0.5 - beam) / wide, shone = m < 1 ? (1 - m * m) * hot : 0, near = k > 0 && d < HOT ? 1 - d / HOT : 0, v = level(x, y, Math.min(255, T[i] * lift + base + near * near * 300 + shone * (90 + T[i] * 1.4)) | 0); px[i] = (near > 0.62 || shone > 0.5) && v === 3 ? WHITE : (B[i] * (1 - Math.max(near, shone)) > 40 + hash(x & 3, y & 3, 5) * 190 ? BLOOD[v] : COLD[v]) || PAPER;
    } }
    card.sheet.put(); const { box } = card, gone = front > 0 ? (front + 6) * card.sheet.dot : 0, foot = card.h - box.offsetTop - box.offsetHeight; box.style.filter = `brightness(${(1 + 0.35 * hot).toFixed(2)})`; box.style.clipPath = gone > foot ? `inset(0 0 ${(gone - foot).toFixed(1)}px 0)` : '';
    this.edge = front; const m = k > 0 ? `linear-gradient(to top,transparent ${((this.light.h - this.mid - h / 2 + front) * grid.dot - 70).toFixed(0)}px,#000 ${((this.light.h - this.mid - h / 2 + front) * grid.dot + 50).toFixed(0)}px)` : ''; this.behind.style.webkitMaskImage = this.behind.style.maskImage = m;
  }

  // As many as the edge has burnt since the last picture. x, y: the middle of the card, css px; scale: how large it is.
  sows(k, x, y, scale) {
    if (!this.sky) this.opens(); const { w, h, order, list } = this, d = grid.dot, due = Math.round(STARS * clamp(k)); while (this.left < due && list.length < MOST) {
      const n = this.left++, a = Math.floor(Math.random() * w), at = h - this.edge, c = Math.max(0, Math.min(h - 1, Math.round(at))), b = at + order[c * w + a] * (ROUGH / 255), big = Math.random(); if (b < -4 || b > h) continue;
      const size = n % 38 === 0 ? 9 + Math.random() * 7 : big > 0.88 ? 4 + Math.random() * 4 : big > 0.62 ? 2 + Math.random() * 1.5 : Math.random() * 1.4;
      list.push({ x: x + (a - w / 2) * d * scale, y: y + (b - h / 2) * d * scale, vx: (a / w - 0.5) * 46 + (Math.random() - 0.5) * 34, vy: -18 - Math.random() * 44, up: 90 + Math.random() * 330, size, t: 0, life: 0.45 + Math.random() ** 1.5 * 0.8 + (size > 7 ? 0.25 : 0), p: Math.random() * 6.28, f: 7 + Math.random() * 6 });
    }
  }
  opens() {
    const { ui } = this, c = (this.sky = document.createElement('canvas')), g = c.getContext('2d'); let vw = 0, vh = 0; c.className = 'dots at'; c.setAttribute('aria-hidden', 'true'); c.style.cssText = 'left:0;top:0;pointer-events:none;z-index:9'; ui.root.insertBefore(c, ui.turn);
    ui.clock.add((dt) => {
      if (vw !== ui.vw || vh !== ui.vh) { vw = ui.vw; vh = ui.vh; c.width = Math.ceil(vw / grid.dot); c.height = Math.ceil(vh / grid.dot); c.style.width = c.width * grid.dot + 'px'; c.style.height = c.height * grid.dot + 'px'; } g.clearRect(0, 0, c.width, c.height);
      this.list = this.list.filter((s) => (s.t += dt) < s.life); for (const s of this.list) star(g, s, dt); if (this.over && !this.list.length) { c.remove(); return false; }
    });
  }
  lets() { this.over = true; this.behind.remove(); }
}

// The thresholds of the screen of dots, 0..15, for what is there or not.
const DOTS = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

// Four points and a heart, on the grid like all the rest. It opens, it breathes a little, it closes; it goes up faster and faster and sways.
function star(g, s, dt) {
  const k = s.t / s.life; s.vy -= s.up * dt; s.vx *= 1 - 1.6 * dt; s.x += (s.vx + Math.sin(s.p + s.t * 3) * 9) * dt; s.y += s.vy * dt;
  const open = smooth(clamp(k / 0.18)) * (1 - smooth(clamp((k - 0.35) / 0.65))), r = Math.round(s.size * open * (0.8 + 0.2 * Math.sin(s.p + s.t * s.f))), x = Math.round(s.x / grid.dot), y = Math.round(s.y / grid.dot), tone = k < 0.6 ? 3 : k < 0.82 ? 2 : 1;
  if (r > 1) { g.fillStyle = TONES[tone - 1]; g.fillRect(x, y - r, 1, r * 2 + 1); const q = Math.round(r * 0.72); g.fillRect(x - q, y, q * 2 + 1, 1); if (r > 5) { g.fillRect(x - 1, y - 1, 3, 3); g.fillRect(x - 2, y - 2, 1, 1); g.fillRect(x + 2, y - 2, 1, 1); g.fillRect(x - 2, y + 2, 1, 1); g.fillRect(x + 2, y + 2, 1, 1); } }
  g.fillStyle = TONES[tone]; const m = r > 1 ? Math.ceil(r * 0.45) : r; g.fillRect(x, y - m, 1, m * 2 + 1); g.fillRect(x - m, y, m * 2 + 1, 1);
}
