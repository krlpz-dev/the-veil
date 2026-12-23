import { Sheet, grid, image, tones, level, noise, hash, COLD, BLOOD } from './press.js';
import { Word } from './word.js';
import { tally, ROW } from './nail.js';

// The tomb, printed. On its lid, the man as they carved him, with what he carries in the niches round him. Under the lid the same man, as he is.
// Two engravings of one slab, his clothes, a sheet of small things and one of weapons: tools/ui_tomb.py. All the measures of tomb.json are in dots of those pictures.
//
//   fit(W, w)            cuts everything for a paper W dots wide and a slab of w
//   lay(at, away, lit)   puts each thing in its place, except those that are in the air. What he wears is on him
//   flesh(growth, ...)   what he has become: notches on the left, the dead on the right, scars
//   print(px, state)     off: how far the lid has been pushed. light: 0..1, how much of it he has left

export const DARK = 0xff0d0c0c;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const REST = 0.84, LIES = 0.8, LOW = 0.83;                             // the size of a weapon that sleeps, of one that is on the ground, and of what lies in the low niches
// Where there is no niche: his hands, what is on him, the ground on both sides of his feet.
const NONE = { held: [231, 157, 100, 509], cape: [184, 8, 194, 112], top: [158, 120, 246, 214], legs: [180, 334, 202, 346], ground0: [8, 522, 130, 150], ground1: [424, 536, 126, 120] };
const ON = ['top', 'legs', 'cape'], FALLS = { hood: 'hood_fall', cloak: 'cloak_fall' }, OVER = { hood: 'hood', cloak: 'cape', mantle: 'cape' }, SKIN = { top: 'shirt', legs: 'rags', cape: null };

let kept = null;
// Loaded once, whoever asks first.
export const load = (base) => kept || (kept = (async () => {
  const [d, tomb, cloth, things, arms] = await Promise.all([fetch(base + 'tomb.json').then((r) => r.json()), ...['tomb', 'dress', 'things', 'arms'].map((n) => image(`${base}${n}.webp`))]);
  if (!tomb || !cloth || !things || !arms) throw new Error('tomb'); return { d, tomb, cloth, things, arms };
})().catch((e) => { kept = null; throw e; }));

// Where each scar runs on the body: its two ends and a point between them, in dots of the engraving. The last number: somebody closed it with a thread.
const CUTS = {
  palm: [253, 207, 269, 223, 284, 244], shoulder: [182, 186, 193, 155, 220, 141, 1], ribs: [302, 197, 323, 215, 345, 222], knees: [204, 471, 225, 492, 247, 474], lip: [260, 78, 271, 96, 286, 113, 1], finger: [267, 270, 291, 254, 319, 260],
  ankle: [199, 627, 221, 612, 244, 628], hip: [346, 364, 332, 395, 338, 437, 1], lung: [219, 159, 237, 178, 265, 183], belly: [245, 281, 278, 299, 319, 286, 1], lid: [285, 43, 296, 68, 304, 95], heart: [294, 146, 311, 166, 338, 176],
};
// What is scratched in the stone round him: left, top, width, and the height of one block.
export const WALL = { paths: [16, 314, 160, 110], dead: [382, 314, 126, 340] };

export class Slab {
  constructor(base) { this.base = base; this.made = new Map(); this.drips = []; this.bits = []; }
  async load() { Object.assign(this, await load(this.base)); this.ratio = (this.d.size[1] + this.d.plinth) / this.d.size[0]; return this; }

  fit(W, w) {
    const { d } = this, [dw, dh] = d.size, f = (this.f = w / dw); this.W = W; this.w = w; this.x = (W - w) >> 1; this.h = Math.round(dh * f); this.p = Math.round(d.plinth * f); this.H = this.h + this.p; this.made.clear();
    const cut = (y, h, H) => tones(this.tomb, w, H, 0, y, dw, h, 0.6);
    this.worn = null; this.dress({}); this.flesh0 = cut(dh, dh, this.h); this.foot0 = cut(dh * 2, d.plinth, this.p);
    this.lid = this.lid0.slice(); this.body = this.flesh0.slice(); this.foot = this.foot0.slice(); this.red = new Uint8Array(w * this.h); this.glow = new Uint8Array(w * this.H); this.glows = false;
    // The fingers close over whatever he holds.
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = this.h; g.scale(f, f); g.fillStyle = '#fff';
    for (const poly of d.fists) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); }
    const m = g.getImageData(0, 0, w, this.h).data; this.fingers = []; for (let i = 0; i < w * this.h; i++) if (m[i * 4 + 3] > 110) this.fingers.push(i);
    return this;
  }

  // His stone, then his clothes, one over the other. at: what is where. lit: the garment that is being looked at.
  dress(at, away = new Set(), lit = null) {
    const id = (p) => { const t = at[p]; return t && !away.has(t) ? t.id : SKIN[p]; }, top = id('top'), legs = id('legs'), cape = id('cape'), eye = lit && ON.some((p) => at[p] === lit) && !away.has(lit) ? lit.id : null, key = [top, legs, cape, eye].join(); if (key === this.worn) return; this.worn = key;
    const { d } = this, [w, h] = d.size, c = (this.man ||= document.createElement('canvas')), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.drawImage(this.tomb, 0, 0, w, h, 0, 0, w, h);
    const put = (name, own) => { const q = d.dress[name]; if (!q) return; const draw = () => g.drawImage(this.cloth, q[0], q[1], q[2], q[3], q[4], q[5], q[2], q[3]); draw(); if (own === eye && eye) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.34; draw(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; } };
    put(FALLS[cape], cape); put(legs, legs); put(top, top); put(OVER[cape], cape); this.lid0 = tones(c, this.w, this.h, 0, 0, w, h, 0.6);
  }

  // ---- places and things, in dots of the slab ------------------------------------------------------------------------
  box(place) { return (this.d.niches[place] || NONE[place]).map((v) => v * this.f); }
  middle(place) { const [x, y, w, h] = this.box(place); return { x: x + w / 2, y: y + h / 2 }; }
  get places() { return (this.all ||= [...Object.keys(NONE), ...Object.keys(this.d.niches)]); }
  // Under the lid's own stone: the lid slides over it.
  low(place) { return (this.d.niches[place]?.[1] || 0) >= this.d.size[1]; }

  // A small print of one thing: tones, and its shape. k: its size for a weapon. down: laid on its side.
  sprite(t, k = 1, down = false) {
    const key = `${t.id} ${k} ${down}`; if (this.made.has(key)) return this.made.get(key); let s;
    if (t.kind === 'weapon') {
      const a = this.d.arms[t.id], w = Math.max(3, Math.round(a.w * this.f * k)), h = Math.round(a.h * this.f * k), part = (y) => tones(this.arms, w, h, a.x, y, a.w, a.h, y ? 0 : 0.5);
      s = { w, h, t: part(0), m: part(this.d.tall), axis: a.axis * this.f * k, top: a.top * this.f };
      if (down) { const q = { w: h, h: w, t: new Uint8Array(w * h), m: new Uint8Array(w * h) }; for (let y = 0; y < w; y++) for (let x = 0; x < h; x++) { q.t[y * h + x] = s.t[x * w + y]; q.m[y * h + x] = s.m[x * w + y]; } s = q; }
    } else {
      const { cell: C, cols, things } = this.d, i = things.indexOf(t.id), n = Math.round(this.d.niches.brow[2] * this.f * 0.9 * k), part = (y) => tones(this.things, n, n, (i % cols) * C, ((i / cols) | 0) * C + y, C, C, y ? 0 : 0.6);
      s = { w: n, h: n, t: part(0), m: part(C * Math.ceil(things.length / cols)) };
    }
    this.made.set(key, s); return s;
  }
  // Anything, in a square of n dots. A weapon lies across it, its point up on the right; a small one fills less of it.
  icon(t, n) {
    const key = `icon ${t.id} ${n}`; if (this.made.has(key)) return this.made.get(key); let part;
    if (t.kind === 'weapon') {
      const a = this.d.arms[t.id], S = Math.ceil(n * 2), k = ((S * 1.414) / (a.h + a.w * 0.8)) * Math.pow(a.h / this.d.tall, 0.3);
      part = (y) => { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = c.height = S; g.imageSmoothingQuality = 'high'; g.translate(S / 2, S / 2); g.rotate(-2.356); g.scale(k, k); g.drawImage(this.arms, a.x, y, a.w, a.h, -a.w / 2, -a.h / 2, a.w, a.h); return tones(c, n, n, 0, 0, S, S, y ? 0 : 0.6); };
      part = [part(0), part(this.d.tall)];
    } else { const { cell: C, cols, things } = this.d, i = things.indexOf(t.id), at = (y) => tones(this.things, n, n, (i % cols) * C, ((i / cols) | 0) * C + y, C, C, y ? 0 : 0.6); part = [at(0), at(C * Math.ceil(things.length / cols))]; }
    const s = { w: n, h: n, t: part[0], m: part[1] }; this.made.set(key, s); return s;
  }
  // Where a thing lies when it is there.
  spot(t, place) {
    const [x, y, w, h] = this.box(place);
    if (t.kind === 'weapon') {
      if (place === 'held') { const s = this.sprite(t); return { s, x: Math.round(this.d.axis * this.f - s.axis), y: Math.round(s.top) }; }
      if (place === 'rest') { const s = this.sprite(t, REST); return { s, x: Math.round(Math.min(x + w / 2 - s.w / 2, this.w - 2 - s.w)), y: Math.round(y + h - s.h - 5 * this.f) }; }
      const s = this.sprite(t, LIES, true); return { s, x: Math.round((this.w - s.w) / 2), y: Math.round(this.h - (place === 'ground0' ? 8 : 70) * this.f - s.h) };
    }
    const s = this.sprite(t, this.low(place) ? LOW : 1); return { s, x: Math.round(x + (w - s.w) / 2), y: Math.round(y + (h - s.h) / 2) };
  }

  // lit: the thing that is being looked at.
  lay(at, away = new Set(), lit = null) {
    this.dress(at, away, lit); this.lid.set(this.lid0); this.foot.set(this.foot0);
    for (const p of this.places) {
      const t = at[p]; if (!t || away.has(t) || ON.includes(p)) continue; const low = this.low(p), { s, x, y } = this.spot(t, p), k = t === lit ? 1.35 : p === 'rest' ? 0.86 : low ? 1.12 : 1.05;
      if (low) { stamp(this.foot, this.w, this.p, s, x, y - this.h, k); continue; }
      if (p.startsWith('ground')) shade(this.lid, this.w, this.h, s, x + 2, y + 3);
      stamp(this.lid, this.w, this.h, s, x, y, k); if (p === 'held') for (const i of this.fingers) this.lid[i] = this.lid0[i];
    }
  }

  // The niches that would take it, each lit as much as asked: { place: 0..1 }.
  light(wanted) {
    const g = this.glow; if (this.glows) g.fill(0); this.glows = false;
    for (const p in wanted) {
      const v = wanted[p]; if (!(v > 0)) continue; this.glows = true; const [x, y, w, h] = this.box(p), r = 15 * this.f, x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(this.w, Math.ceil(x + w + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(this.H, Math.ceil(y + h + r)), open = !this.d.niches[p];
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const e = Math.min(i - x, x + w - i, j - y, y + h - j), a = e < 0 ? 1 + e / r : open ? Math.max(0, 1 - e / (r * 1.4)) : Math.max(0.16, 1 - e / (r * 1.1)); if (a <= 0) continue; const q = a * v * (open ? 60 : 95); if (q > g[j * this.w + i]) g[j * this.w + i] = q;
      }
    }
  }

  // ---- under the lid ---------------------------------------------------------------------------------------------------
  // paths: [{ id, name, n, part }].  scars: ids. asked: scars that could open. cut: { id, u, back }, the one that is opening under the finger.
  flesh({ paths, dead = 0, words, scars, asked = [], cut = null, pulse = 0, lit = null }) {
    const { body, red, w, h, f } = this, [px, py, pw, ph] = WALL.paths, [dx, dy, dw, dh] = WALL.dead, low = (y) => Math.round(y * f), faint = (id) => (lit && lit !== id ? 0.55 : 1); body.set(this.flesh0); red.fill(0);
    paths.forEach((p, i) => { this.rub(px - 14, py - 16 + i * ph, pw + 22, ph - 8, 20 + i); this.write(p.name, px * f, low(py + i * ph), 1, faint(p.id)); this.tally(px * f + 2, low(py + i * ph) + 18, p.n, { part: p.part, seed: 40 + i, room: pw * f, bright: faint(p.id) }); });
    this.rub(dx - 12, dy - 16, dw + 26, dh, 31); this.write(words.dead, dx * f, low(dy), 1, faint('dead')); this.tally(dx * f + 2, low(dy) + 18, dead, { rows: Math.floor((dh * f - 28) / ROW), seed: 90, room: dw * f, bright: faint('dead') });
    for (const id of scars) if (id !== cut?.id) this.cut(id, 1); if (cut) this.cut(cut.id, cut.u, true, cut.back);
    for (const id of asked) if (id !== cut?.id || cut.u < 1) this.dots(id, pulse, id === cut?.id ? cut.u : 0, cut?.back);
    for (const d of this.drips) for (let k = 0; k < d.now; k++) { const x = Math.round(d.x + Math.sin(k * 0.3 + d.s) * 0.7), y = Math.round(d.y + k), i = y * w + x; if (x < 0 || x >= w || y >= h) continue; body[i] = 70; red[i] = 255; if (k > d.now - 3 && x + 1 < w) { body[i + 1] = 110; red[i + 1] = 255; } }
  }
  // Hands have been there: the stone is dark, so that what is scratched in it shows.
  rub(x, y, wide, high, seed) {
    const { body, w, h, f } = this, x0 = Math.floor(x * f), y0 = Math.floor(y * f), x1 = Math.ceil((x + wide) * f), y1 = Math.ceil((y + high) * f), r = 20 * f;
    for (let j = Math.max(0, y0); j < Math.min(h, y1); j++) for (let i = Math.max(0, x0); i < Math.min(w, x1); i++) {
      const e = Math.min(i - x0, x1 - i, j - y0, y1 - j) / r + (noise(i * 0.09, j * 0.14, seed) - 0.5) * 1.1, a = clamp(e); if (a > 0) body[j * w + i] *= 1 - 0.76 * a * (0.8 + 0.2 * noise(i * 0.4, j * 0.1, seed + 3));
    }
  }
  write(text, x, y, side, k = 1) { const o = this.letters(text); this.chalk(o, Math.round(side > 0 ? x : x - o.w), y - 6, k); }
  letters(text) { const key = 'word ' + text; if (!this.made.has(key)) { const o = new Word(text, { face: 'small', size: 28, seed: text.length + 3, tone: 238, worn: 0.5 }), { w, h } = o.sheet; this.made.set(key, { w, h, t: o.tone.slice() }); } return this.made.get(key); }
  // Scratched: the stone is darker round the letters.
  chalk({ w, h, t }, x0, y0, k = 1) {
    const { body, w: W, h: H } = this;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = t[y * w + x]; if (!v) continue; for (const [a, b] of ROUND) { const X = x0 + x + a, Y = y0 + y + b; if (X >= 0 && Y >= 0 && X < W && Y < H) body[Y * W + X] *= 0.55; } }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const v = t[y * w + x], X = x0 + x, Y = y0 + y; if (v && X >= 0 && Y >= 0 && X < W && Y < H) { body[Y * W + X] = v * k; this.red[Y * W + X] = 1; } }
  }
  // Strokes of a nail: the stone is darker right beside them.
  tally(x, y, n, o) {
    const { body, red, w, h } = this;
    tally((X, Y, v) => { if (X < 1 || Y < 0 || X >= w - 1 || Y >= h) return; const i = Y * w + X; body[i] = v; red[i] = 1; if (body[i + 1] < 200) body[i + 1] *= 0.35; }, x, y, n, o);
  }

  // ---- scars
  // The line of one of them, u 0..1.
  along(id, u, o = {}) {
    const [ax, ay, mx, my, bx, by] = CUTS[id], f = this.f, cx = 2 * mx - (ax + bx) / 2, cy = 2 * my - (ay + by) / 2, v = 1 - u, tx = v * (cx - ax) + u * (bx - cx), ty = v * (cy - ay) + u * (by - cy), l = Math.hypot(tx, ty) || 1, j = (noise(u * 9, id.length, 5) - 0.5) * 2.4;
    o.nx = -ty / l; o.ny = tx / l; o.x = (v * v * ax + 2 * u * v * cx + u * u * bx) * f + o.nx * j; o.y = (v * v * ay + 2 * u * v * cy + u * u * by) * f + o.ny * j; return o;
  }
  reach(id) { const [ax, ay, mx, my, bx, by] = CUTS[id]; return (Math.hypot(mx - ax, my - ay) + Math.hypot(bx - mx, by - my)) * this.f; }
  // back: opened from its other end.
  cut(id, u, fresh = false, back = false) {
    const { body, red, w, h } = this, n = Math.ceil(this.reach(id) * 2.2), wide = fresh ? Math.max(1.8, 5 * this.f) : Math.max(1.2, 2.7 * this.f), sewn = CUTS[id][6] && !fresh; if (u <= 0) return;
    for (let i = 0; i <= n * u; i++) {
      const s = back ? 1 - i / n : i / n, p = this.along(id, s, P), r = wide * Math.pow(Math.sin(Math.PI * clamp(s, 0.02, 0.98)), 0.6) * (0.8 + 0.4 * hash(i >> 2, id.length, 3));
      for (let q = -r - 1.6; q <= r + 1.6; q += 0.6) {
        const X = Math.round(p.x + p.nx * q), Y = Math.round(p.y + p.ny * q), k = Math.abs(q) / r; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const o = Y * w + X;
        if (k < 0.5) { body[o] = fresh ? 60 : 34; red[o] = 255; } else if (k <= 1) { body[o] = fresh ? 210 : 165; red[o] = 255; } else if (red[o] < 200) { body[o] = Math.min(255, body[o] * 1.15 + 14); red[o] = Math.max(red[o], 105); }
      }
    }
    if (sewn) for (let i = 1, m = Math.round(this.reach(id) / 6); i < m; i++) { const p = this.along(id, i / m, P), l = wide + 2.2, a = hash(i, 3, 8) * 0.7 - 0.35; for (let q = -l; q <= l; q += 0.7) { const X = Math.round(p.x + p.nx * q + p.ny * q * a), Y = Math.round(p.y + p.ny * q - p.nx * q * a); if (X >= 0 && Y >= 0 && X < w && Y < h) { body[Y * w + X] = 236; red[Y * w + X] = 0; } } }
  }
  // Not open yet: a dotted line that beats, where it has not been drawn.
  dots(id, pulse, from, back) {
    const { body, red, w, h } = this, n = Math.round(this.reach(id) / 4), put = (X, Y, v, r) => { if (X >= 0 && Y >= 0 && X < w && Y < h) { const o = Y * w + X; body[o] = v; red[o] = r; } };
    for (let i = 0; i <= n; i++) {
      const s = i / n; if ((back ? 1 - s : s) < from) continue; const p = this.along(id, s, P), X = Math.round(p.x), Y = Math.round(p.y), v = 165 + 90 * Math.max(0, Math.sin(pulse * 3 - i * 0.4)), big = i === 0 || i === n ? 3 : 2;
      for (let y = -1; y <= big; y++) for (let x = -1; x <= big; x++) if (x < 0 || y < 0 || x === big || y === big) put(X + x, Y + y, 12, 0);
      for (let y = 0; y < big; y++) for (let x = 0; x < big; x++) put(X + x, Y + y, v, 255);
    }
  }
  bleed(id, n = 4) { for (let i = 0; i < n; i++) { const p = this.along(id, 0.18 + 0.64 * ((i + 0.5) / n + (Math.random() - 0.5) * 0.12)); this.drips.push({ x: p.x, y: p.y + 1, s: Math.random() * 6, len: 9 + Math.random() * 26, now: 0, v: 14 + Math.random() * 20, wait: Math.random() * 0.4 }); } }
  // True while something still runs.
  run(dt) {
    let busy = false; for (const d of this.drips) { if (d.wait > 0) { d.wait -= dt; busy = true; } else if (d.now < d.len) { d.now = Math.min(d.len, d.now + d.v * dt * (1.15 - d.now / d.len)); if (d.len - d.now < 0.4) d.now = d.len; busy = true; } }
    return busy;
  }

  // ---- crumbs: what falls from the edge of a niche, or from under the lid
  crumble(x, y, wide, n) { for (let i = 0; i < n && this.bits.length < 90; i++) { const b = Math.random(); this.bits.push({ x: x + (Math.random() - 0.5) * wide, y, vx: (Math.random() - 0.5) * 34, vy: -8 - Math.random() * 26, big: b > 0.82 ? 1 : 0, t: 0, life: 0.35 + Math.random() * 0.6, v: 120 + Math.random() * 130 }); } }
  fall(dt) { for (let i = this.bits.length - 1; i >= 0; i--) { const b = this.bits[i]; b.t += dt; if (b.t > b.life) { this.bits.splice(i, 1); continue; } b.vy += 250 * dt; b.x += b.vx * dt; b.y += b.vy * dt; } return this.bits.length > 0; }

  // ---- the print -------------------------------------------------------------------------------------------------------
  // On a paper W dots wide and as high as the slab. Nothing where there is no stone.
  print(px, { off = 0, light = 1, gain = 1, rows = this.H } = {}) {
    const { W, x: ox, w, h, H, lid, body, red, foot, glow, glows, f } = this, cx = w * 0.42, cy = h * 0.3, r2 = 1 / (w * (0.62 + 0.42 * light)) ** 2, low = 0.2 + 0.13 * light, top = (0.62 + 0.52 * light) - low, edge = Math.max(2, Math.round(5 * f)), fade = 26 * f, base = 0.6 + 0.16 * light, fall = 0.2 / w; off = Math.round(off);
    for (let y = 0; y < rows; y++) {
      const dy = (y - cy) * 0.8, d2 = dy * dy, under = y >= h, row = (under ? y - h : y) * w, bit = y * W;
      for (let X = 0, o = bit; X < W; X++, o++) {
        const x = X - ox; let v = 0, b = 0, chalk = false, lx = x - off;
        if (under) { if (x < 0 || x >= w) { px[o] = 0; continue; } v = foot[row + x]; lx = x; if (y - h < 5 * f && off > 0 && x < off) v *= 0.7; }
        else if (lx >= 0 && lx < w) v = lid[row + lx];
        else if (x >= 0 && x < off && x < w) {
          const d = off - x; if (d <= edge) { v = d === edge ? 190 : 34 + 40 * hash(x - off, y, 4); } // the thickness of the lid
          else { v = body[row + x]; b = red[row + x]; if (b === 1) { b = 0; chalk = true; } if (d < fade + edge) { const s = 0.12 + 0.88 * ((d - edge) / fade); v *= s; b *= s; } }
        } else { px[o] = 0; continue; }
        const dx = x - cx, d = 1 - (dx * dx + d2) * r2, k = (under ? base - Math.abs(dx) * fall : d > 0 ? low + top * d * d : low) * gain + (chalk ? 0.42 : 0); v *= k; if (glows && lx >= 0 && lx < w) v += glow[y * w + lx] * gain;
        const q = level(X, y, v > 255 ? 255 : v | 0); px[o] = b && b * Math.min(1, 0.45 + k) > 128 * (0.55 + 0.9 * ((X ^ y) & 1)) ? BLOOD[q] || DARK : COLD[q] || DARK;
      }
    }
    for (const c of this.bits) { const X = Math.round(c.x) + ox, Y = Math.round(c.y); for (let j = 0; j <= c.big; j++) for (let i = 0; i <= c.big; i++) if (X + i >= 0 && X + i < W && Y + j >= 0 && Y + j < rows) px[(Y + j) * W + X + i] = COLD[Math.max(1, level(X + i, Y + j, c.v * Math.min(1, (c.life - c.t) * 4) | 0))]; }
  }
}
const P = {}, ROUND = [[-1, 0], [1, 0], [0, -1], [0, 1], [1, 1]];

function stamp(to, W, H, { w, h, t, m }, x0, y0, k = 1) {
  for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) for (let x = Math.max(0, -x0); x < w && x0 + x < W; x++) { const i = y * w + x, a = m[i]; if (!a) continue; const o = (y0 + y) * W + x0 + x, v = to[o] + ((t[i] * k > 255 ? 255 : t[i] * k) - to[o]) * (a / 255); to[o] = v; }
}
function shade(to, W, H, { w, h, m }, x0, y0) { for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) for (let x = Math.max(0, -x0); x < w && x0 + x < W; x++) if (m[y * w + x] > 100) to[(y0 + y) * W + x0 + x] *= 0.3; }

// A thing in the air: under the finger, or on its way to a place. It has a weight, and it knows it.
const PAD = 12;
export class Loose {
  // own: { s, x, y }, for a thing that comes from nowhere on the slab: its print, and where its corner is.
  constructor(slab, t, place, el, own = null) {
    this.t = t; const q = own || slab.spot(t, place); this.s = own ? own.s : t.kind === 'weapon' ? slab.sprite(t, place === 'rest' ? REST : 1) : q.s;
    this.sheet = new Sheet(this.s.w + PAD * 2, this.s.h + PAD * 2); this.sheet.canvas.className = 'dots at loose'; el.append(this.sheet.canvas);
    this.x = q.x + q.s.w / 2; this.y = q.y + q.s.h / 2; this.vx = this.vy = 0; this.up = 0; this.sway = 0; this.size = 1; this.last = '';                       // its middle, in dots of the slab; up: how high above the stone, in dots
  }
  // Pulled towards (tx, ty) by a string that is slacker the heavier it is.
  pull(dt, tx, ty, weight) {
    const k = 620 / (1 + weight * 0.55), c = 2 * Math.sqrt(k) * 0.82; this.vx += ((tx - this.x) * k - this.vx * c) * dt; this.vy += ((ty - this.y) * k - this.vy * c) * dt; this.x += this.vx * dt; this.y += this.vy * dt;
    this.sway += (clamp(-this.vx * 0.012 * (1 + weight * 0.2), -5, 5) - this.sway) * Math.min(1, dt * 9);
  }
  draw(gain = 1.2) {
    const { s, sheet } = this, up = Math.round(this.up), sw = Math.round(this.sway * 2) / 2, z = Math.round(this.size * 20) / 20, key = [up, sw, z, gain.toFixed(1)].join(); if (key === this.last) return; this.last = key; const { px, w: W, h: H } = sheet; px.fill(0);
    const shift = (y) => Math.round(sw * (y / s.h - 0.3) * 1.6), at = (x, y) => { const X = Math.round((x - s.w / 2) / z + s.w / 2), Y = Math.round((y - s.h / 2) / z + s.h / 2); return X < 0 || Y < 0 || X >= s.w || Y >= s.h ? -1 : Y * s.w + X; };
    if (up > 0) for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = at(x, y); if (i < 0 || s.m[i] < 110) continue; const X = PAD + x + shift(y) + Math.round(up * 0.5), Y = PAD + y + up; if (X >= 0 && X < W && Y < H && level(X, Y, 150)) px[Y * W + X] = level(X, Y, 150) > 1 || (X + Y) & 1 ? DARK : 0; }
    for (let y = 0; y < s.h; y++) for (let x = 0; x < s.w; x++) { const i = at(x, y); if (i < 0 || s.m[i] < 90) continue; const X = PAD + x + shift(y), Y = PAD + y; if (X >= 0 && X < W) px[Y * W + X] = COLD[level(X, Y, Math.min(255, s.t[i] * gain) | 0)] || DARK; }
    sheet.put();
  }
  // left, top: where the slab is on the screen, in css px.
  place(left, top) { const d = grid.dot, { sheet } = this; sheet.canvas.style.transform = `translate(${(left + (this.x - sheet.w / 2) * d).toFixed(1)}px,${(top + (this.y - sheet.h / 2) * d).toFixed(1)}px)`; }
  remove() { this.sheet.canvas.remove(); }
}
