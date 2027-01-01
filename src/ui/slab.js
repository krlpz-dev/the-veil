import { Sheet, blackened, hash, image, level, noise, tones, COLD, BLOOD } from './press.js';
import { SURVIVORS } from '../data/survivors.js';
import { GEAR, covered, cutOf } from '../data/wear.js';
import { load as sheets } from './prints.js';

// The tomb, printed. On its lid, the man as they carved him, in what he really has on, with what he carries in the niches round him. Under the lid the same one, man or woman, with the same head and nothing but a cloth.
// Engravings of one slab, and his clothes cut out of them: tools/ui_tomb.py, tools/ui_worn.py, tools/ui_hundred.py (on a second sheet), tools/ui_helms.py (on a third). Whoever lies under it: tools/ui_flesh.py. Whatever he wears was painted on that stone: nothing is drawn here. All the measures of tomb.json are in dots of those pictures.
//
//   fit(W, w)              cuts everything for a paper W dots wide and a slab of w
//   lay(at, away)          puts each thing in its place, except those that are in the air. What he wears is on him
//   face = 'soldat'        whose face he has, before lay(): one of faces.json (tools/ui_faces.py). Nobody's, or the vagabond's: the one of the stone
//   light({ place: 0..1 }) what is lit: a niche, or what he has there on him. The rest goes darker as much as `dim`
//   flesh(list, { lit, asked, pulse, gone })   what is open on him
//   print(px, { off, dim })                    off: how far the lid has been pushed
export const DARK = 0xff0d0c0c;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const REST = 0.84, LOW = 0.83;                                          // the size of a weapon that sleeps, and of what lies in the low niches
// Where there is no niche: his hands, and what is on him.
const NONE = { held: [231, 157, 100, 509], cape: [168, 8, 226, 112], top: [152, 120, 258, 214], legs: [180, 334, 202, 346] };
const ON = ['top', 'legs', 'cape'], FALLS = { hood: 'hood_fall', cloak: 'cloak_fall', sheet: 'cloak_fall' }, OVER = { cloak: 'cape', mantle: 'cape', sheet: 'cape' }, ALIKE = { blackmail: 'mail' }, SKIN = { top: 'shirt', legs: 'rags', cape: null };
// Where he can be open: two ends and a point between them, in dots of the engraving. His left is on our right.
const CUTS = { head: [[258, 76, 271, 95, 286, 112]], chest: [[298, 193, 322, 212, 347, 219], [306, 214, 324, 226, 342, 231]], armL: [[356, 140, 366, 163, 370, 191]], armR: [[204, 140, 194, 163, 190, 191]], legL: [[314, 392, 327, 416, 330, 450]], legR: [[248, 392, 235, 416, 232, 450]] };
const NIGHT = (id) => { const d = GEAR[id]?.dye; return !!d && Math.max(...d) < 0.3; };                                    // a cloth that has almost no light left
// A woman is narrower than he is, on both pages: what is open on her is as much nearer to the middle. From her shoulders down, as in slim() of tools/ui_women.py.
const HERS = { ...Object.fromEntries(Object.entries(CUTS).map(([p, l]) => [p, p === 'head' ? l : l.map((c) => c.map((v, i) => (i % 2 ? v : 281 + (v - 281) * 0.87)))])), armL: [[346, 144, 353, 168, 357, 196]], armR: [[216, 144, 208, 168, 204, 196]] };
export const HEADS = { her: ['nonne', 'guerisseuse'], him: ['chasseur', 'soldat', 'erudit', 'noble', 'forgeron', 'fossoyeur', 'maitre'] }, BODIES = { her: ['assassine'], him: ['vagabond', 'revenant'] };        // the heads on each sheet of tools/ui_flesh.py, and whose body it is that has its own
const LEFT = new Set([3, 4, 7, 8]), cutsOf = (o, on = CUTS) => on[o.part === 'arm' || o.part === 'leg' ? o.part + (LEFT.has(o.seg) ? 'L' : 'R') : o.part] || on.chest;

let kept = null;
const load = (base) => kept || (kept = (async () => {
  const [d, tomb, cloth, more, helms, s, heads, f, her, him] = await Promise.all([fetch(base + 'tomb.json').then((r) => r.json()), image(base + 'tomb.webp'), image(base + 'dress.webp'), image(base + 'dress_b.webp'), image(base + 'helms.webp'), sheets(base), image(base + 'faces.webp'), fetch(base + 'faces.json').then((r) => r.json()), image(base + 'flesh_her.webp'), image(base + 'flesh_him.webp')]); if (!tomb || !cloth) throw new Error('tomb'); return { d, tomb, bodies: { her, him }, heads, faces: f, cloth: [cloth, more, helms], ...s, sheet: s.d, d };
})().catch((e) => { kept = null; throw e; }));

export class Slab {
  constructor(base) { this.base = base; this.made = new Map(); }
  async load() { Object.assign(this, await load(this.base)); this.ratio = (this.d.size[1] + this.d.plinth) / this.d.size[0]; return this; }

  // foot: false, his bag is somewhere else, and only the lid is printed.
  fit(W, w, foot = true) {
    const { d } = this, [dw, dh] = d.size, f = (this.f = w / dw); this.W = W; this.w = w; this.x = (W - w) >> 1; this.h = Math.round(dh * f); this.p = Math.round(d.plinth * f); this.H = this.h + (foot ? this.p : 0); this.most = Math.round(w * 0.9); this.made.clear();
    const cut = (y, h, H) => tones(this.tomb, w, H, 0, y, dw, h, 0.6); this.worn = null; this.dress({}); this.under = null; this.bare(); this.foot0 = cut(dh * 2, d.plinth, this.p);
    this.lid = this.lid0.slice(); this.body = this.flesh0.slice(); this.foot = this.foot0.slice(); this.red = new Uint8Array(w * this.h); this.glow = new Uint8Array(w * this.H); this.glows = false;
    // The fingers close over whatever he holds.
    const m = this.shape((g) => { g.fillStyle = '#fff'; for (const poly of d.fists) { g.beginPath(); poly.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); } }); this.fingers = []; for (let i = 0; i < m.length; i++) if (m[i] > 110) this.fingers.push(i);
    return this;
  }
  get cuts() { return SURVIVORS[this.face]?.her ? HERS : CUTS; }
  // Who lies under the lid: his own body or that of the others, and his own head. No helmet down there, and no mask. Whoever has no face of his own has the vagabond's.
  bare() {
    const who = SURVIVORS[this.face]?.under || this.face || 'vagabond'; if (who === this.under) return; this.under = who; const [w, h] = this.d.size, sex = this.cuts === HERS ? 'her' : 'him', sheet = this.bodies[sex]; if (!sheet) { this.flesh0 = tones(this.tomb, this.w, this.h, 0, h, w, h, 0.6); return; }
    const c = document.createElement('canvas'), g = c.getContext('2d'), own = BODIES[sex], n = HEADS[sex].indexOf(who), [x, y, a, b] = this.faces.at; c.width = w; c.height = h; g.drawImage(sheet, 0, Math.max(0, own.indexOf(who)) * h, w, h, 0, 0, w, h);
    if (n >= 0) g.drawImage(sheet, (n % 4) * a, own.length * h + Math.floor(n / 4) * b, a, b, x, y, a, b); this.flesh0 = tones(c, this.w, this.h, 0, 0, w, h, 0.6);
  }
  // What is drawn on an empty lid, as a shape.
  shape(draw) { const [w, h] = this.d.size, c = document.createElement('canvas'), g = c.getContext('2d'); c.width = w; c.height = h; draw(g); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); return tones(c, this.w, this.h, 0, 0, w, h); }

  // His stone, then his clothes, one over the other, and what is on his head if it was painted there, unless a hood hides it or his face has it already (faceOf). A cape that has been in a breach is black on him too, and so is the sheet of a mirror.
  dress(at, away = new Set()) {
    const id = (p) => { const t = at[p]; return t && !away.has(t) ? t.id : SKIN[p]; }, top = id('top'), legs = id('legs'), cape = id('cape'), dark = !!cape && !!at.cape?.black, brow = covered({ cape }) || SURVIVORS[this.face]?.also?.includes(id('brow')) ? null : id('brow'), key = [top, legs, cape, dark, brow, this.face].join(); if (key === this.worn) return; this.worn = key; this.on = { top: this.cut(top), legs: this.cut(legs), cape: this.cut(cape) };
    const [w, h] = this.d.size, c = (this.man ||= document.createElement('canvas')), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; g.drawImage(this.tomb, 0, 0, w, h, 0, 0, w, h);
    const n = this.faces.who.indexOf(this.face); if (n >= 0 && this.heads) { const [x, y, a, b] = this.faces.at; g.drawImage(this.heads, n * a, 0, a, b, x, y, a, b); }
    const { on } = this, own = `${on.cape}_fall`, night = (i, p) => (i === cape && dark) || (on[p] !== i && (!!GEAR[i]?.void || NIGHT(i))); this.fall = this.d.dress[own] ? own : FALLS[on.cape] || null; this.over = OVER[on.cape] || on.cape;
    for (const [name, i, p] of [[this.fall, cape, 'cape'], [on.legs, legs, 'legs'], [on.top, top, 'top'], [this.over, cape, 'cape']]) this.put(g, name, night(i, p)); if (brow) this.put(g, brow); this.lid0 = tones(c, this.w, this.h, 0, 0, w, h, 0.6);
  }
  // Its own engraving, or that of what is cut like it.
  cut(id) { return this.d.dress[id] ? id : ALIKE[id] || cutOf(id); }
  put(g, name, night = false) {
    const q = this.d.dress[name], cloth = q && this.cloth[q[6] || 0]; if (!cloth) return; if (!night) { g.drawImage(cloth, q[0], q[1], q[2], q[3], q[4], q[5], q[2], q[3]); return; }
    const c = document.createElement('canvas'), o = c.getContext('2d'); c.width = q[2]; c.height = q[3]; o.drawImage(cloth, q[0], q[1], q[2], q[3], 0, 0, q[2], q[3]); o.globalCompositeOperation = 'source-atop'; o.fillStyle = 'rgba(0,0,0,.52)'; o.fillRect(0, 0, q[2], q[3]); g.drawImage(c, q[4], q[5]);
  }
  // The shape of what he has there, as large as the lid. Nothing on his shoulders: where it would be.
  mask(p) {
    const { on } = this, own = p === 'held' ? this.at?.held?.id : on[p], key = `mask ${p} ${own} ${p === 'cape' ? '' : on.cape} ${p === 'legs' ? on.top : ''} ${p === 'cape' ? this.fall : ''}`; if (this.made.has(key)) return this.made.get(key); let m;
    if (p === 'held') { m = new Uint8Array(this.w * this.h); const t = this.at?.held; if (t) { const { s, x, y } = this.spot(t, 'held'); for (let j = 0; j < s.h; j++) for (let i = 0; i < s.w; i++) { const X = x + i, Y = y + j; if (X >= 0 && X < this.w && Y >= 0 && Y < this.h) m[Y * this.w + X] = s.m[j * s.w + i]; } } for (const i of this.fingers) m[i] = 255; }
    else m = this.shape((g) => { if (p === 'cape') { if (this.fall) { this.put(g, this.fall); g.globalCompositeOperation = 'destination-out'; this.put(g, on.top); this.put(g, on.legs); g.globalCompositeOperation = 'source-over'; } this.put(g, this.over || 'cape'); } else { this.put(g, own); g.globalCompositeOperation = 'destination-out'; this.put(g, this.over); if (p === 'legs') this.put(g, on.top); } });
    this.made.set(key, m); return m;
  }

  // ---- places and things, in dots of the slab ------------------------------------------------------------------------
  box(place) { return (this.d.niches[place] || NONE[place]).map((v) => v * this.f); }
  middle(place) { const [x, y, w, h] = this.box(place); return { x: x + w / 2, y: y + h / 2 }; }
  get places() { return (this.all ||= [...Object.keys(NONE), ...Object.keys(this.d.niches)]); }
  open(place) { return !this.d.niches[place]; }
  // Under the lid's own stone: the lid slides over it.
  low(place) { return (this.d.niches[place]?.[1] || 0) >= this.d.size[1]; }
  // What of him is there: held, cape, top, legs, or nothing.
  touched(x, y) {
    x = Math.round(x); y = Math.round(y); const is = (p, r) => { const m = this.mask(p); for (let b = -r; b <= r; b += 2) for (let a = -r; a <= r; a += 2) { const X = x + a, Y = y + b; if (X >= 0 && Y >= 0 && X < this.w && Y < this.h && m[Y * this.w + X] > 100) return true; } return false; };
    for (const [p, r] of [['held', 6], ['cape', 0], ['top', 2], ['legs', 4], ['cape', 6]]) if (is(p, r)) return p; const h = NONE.cape, f = this.f; return x > h[0] * f && x < (h[0] + h[2]) * f && y > h[1] * f && y < (h[1] + h[3]) * f ? 'cape' : null;
  }

  // A small print of one thing: tones, and its shape. k: its size for a weapon.
  sprite(t, k = 1) {
    const key = `${t.id} ${k}${t.black ? ' black' : ''}`; if (this.made.has(key)) return this.made.get(key); let s;
    if (t.kind === 'weapon') {
      const a = this.sheet.arms[t.id], [axis, top] = this.d.grips[t.id], w = Math.max(3, Math.round(a.w * this.f * k)), h = Math.round(a.h * this.f * k), part = (y) => tones(this.arms, w, h, a.x, y, a.w, a.h, y ? 0 : 0.5); s = { w, h, t: part(0), m: part(this.sheet.tall), axis: axis * this.f * k, top: top * this.f };
    } else {
      const { cell: C, cols, things } = this.sheet, i = things.indexOf(t.id), n = Math.round(this.d.niches.brow[2] * this.f * 0.9 * k), part = (y) => tones(this.things, n, n, (i % cols) * C, ((i / cols) | 0) * C + y, C, C, y ? 0 : 0.6); s = { w: n, h: n, t: part(0), m: part(C * Math.ceil(things.length / cols)) }; if (t.black) s = blackened(s);
    }
    this.made.set(key, s); return s;
  }
  // Where a thing lies when it is there.
  spot(t, place) {
    const [x, y, w, h] = this.box(place);
    if (t.kind === 'weapon') { if (place === 'held') { const s = this.sprite(t); return { s, x: Math.round(this.d.axis * this.f - s.axis), y: Math.round(s.top) }; } const s = this.sprite(t, REST); return { s, x: Math.round(Math.min(x + w / 2 - s.w / 2, this.w - 2 - s.w)), y: Math.round(y + h - s.h - 5 * this.f) }; }
    const s = this.sprite(t, this.low(place) ? LOW : 1); return { s, x: Math.round(x + (w - s.w) / 2), y: Math.round(y + (h - s.h) / 2) };
  }
  lay(at, away = new Set()) {
    this.at = Object.fromEntries(Object.entries(at).map(([p, t]) => [p, t && away.has(t) ? null : t])); this.dress(at, away); this.lid.set(this.lid0); this.foot.set(this.foot0);
    for (const p of this.places) {
      const t = this.at[p]; if (!t || ON.includes(p)) continue; const low = this.low(p), { s, x, y } = this.spot(t, p); if (low) stamp(this.foot, this.w, this.p, s, x, y - this.h, 1.12); else stamp(this.lid, this.w, this.h, s, x, y, p === 'rest' ? 0.86 : 1.05); if (p === 'held') for (const i of this.fingers) this.lid[i] = this.lid0[i];
    }
    if (this.shut) { const t = { kind: 'relic', id: 'barbute' }, { s, x, y } = this.spot(t, 'brow'); stamp(this.lid, this.w, this.h, s, x, y, 0.85); }
  }
  // His cape leaves no room for a helmet (things.js), and there is nothing in that niche: the shade of a helmet lies there, struck out in red.
  get shut() { return !!this.at && 'brow' in this.at && !this.at.brow && !!GEAR[this.at.cape?.id]?.hides; }
  strikes(px) {
    const [x, y, w, h] = this.box('brow'), { W, H, f } = this, r = Math.min(w, h) * 0.46, cx = this.x + x + w / 2, cy = y + h / 2, wide = Math.max(1.3, 4.2 * f), R = Math.ceil(r + 3);
    for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) { const X = Math.round(cx + a), Y = Math.round(cy + b); if (X < 0 || Y < 0 || X >= W || Y >= H) continue; const d = Math.abs(a + b) * 0.7071, far = Math.hypot(a, b), e = wide * (0.55 + 0.45 * Math.sqrt(Math.max(0, 1 - far / r))); if (far > r || d > e + 1.5) continue; px[Y * W + X] = d <= e ? BLOOD[d < e * 0.4 ? 3 : 2] : DARK; }
  }

  light(wanted) {
    const g = this.glow; if (this.glows) g.fill(0); this.glows = false;
    for (const p in wanted) {
      const v = wanted[p]; if (!(v > 0)) continue; this.glows = true; if (this.open(p)) { const m = this.mask(p), over = p === 'held' ? null : this.mask('held'); for (let i = 0; i < m.length; i++) if (m[i] > 90 && !(over?.[i] > 90)) g[i] = Math.max(g[i], 255 * v * (m[i] / 255)); continue; }
      const [x, y, w, h] = this.box(p), r = 15 * this.f, x0 = Math.max(0, Math.floor(x - r)), x1 = Math.min(this.w, Math.ceil(x + w + r)), y0 = Math.max(0, Math.floor(y - r)), y1 = Math.min(this.H, Math.ceil(y + h + r));
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) { const e = Math.min(i - x, x + w - i, j - y, y + h - j), a = e < 0 ? 1 + e / r : Math.max(0.3, 1 - e / (r * 1.1)); if (a <= 0) continue; const q = a * v * 255; if (q > g[j * this.w + i]) g[j * this.w + i] = q; }
    }
  }

  // ---- under the lid
  // The line of one of them, u 0..1.
  along([ax, ay, mx, my, bx, by], u) {
    const f = this.f, cx = 2 * mx - (ax + bx) / 2, cy = 2 * my - (ay + by) / 2, v = 1 - u, tx = v * (cx - ax) + u * (bx - cx), ty = v * (cy - ay) + u * (by - cy), l = Math.hypot(tx, ty) || 1, j = (noise(u * 9, ax, 5) - 0.5) * 2.4, nx = -ty / l, ny = tx / l;
    return { nx, ny, x: (v * v * ax + 2 * u * v * cx + u * u * bx) * f + nx * j, y: (v * v * ay + 2 * u * v * cy + u * u * by) * f + ny * j };
  }
  where(o) { const [, , x, y] = cutsOf(o, this.cuts)[0]; return { x: x * this.f, y: y * this.f }; }
  // asked: he is choosing one of them, and they beat. gone: [{ o, k }], those that close.
  flesh(list, { lit = null, asked = false, pulse = 0, gone = [] } = {}) {
    this.bare(); const { body, red, w, h, f, cuts } = this; body.set(this.flesh0); red.fill(0);
    const cut = (line, k, on) => {
      const n = Math.ceil((Math.hypot(line[2] - line[0], line[3] - line[1]) + Math.hypot(line[4] - line[2], line[5] - line[3])) * f * 2.2), wide = Math.max(1.8, 5 * f);
      for (let i = 0; i <= n; i++) { const s = 0.5 + (i / n - 0.5) * k, p = this.along(line, s), r = wide * Math.pow(Math.sin(Math.PI * clamp(i / n, 0.02, 0.98)), 0.6) * (0.8 + 0.4 * hash(i >> 2, line[0], 3)); for (let q = -r - 1.6; q <= r + 1.6; q += 0.6) { const X = Math.round(p.x + p.nx * q), Y = Math.round(p.y + p.ny * q), e = Math.abs(q) / r; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const o = Y * w + X; if (e < 0.45) { body[o] = 40; red[o] = 255; } else if (e <= 1) { body[o] = on ? 255 : 205; red[o] = 255; } else if (red[o] < 200) body[o] *= 0.35; } }
    };
    for (const o of list) for (const line of cutsOf(o, cuts)) cut(line, 1, o === lit || asked); for (const { o, k } of gone) for (const line of cutsOf(o, cuts)) cut(line, k, true);
    // A ring says that a finger can go there.
    for (const o of list) { const c = this.where(o), on = o === lit || asked, R = (33 + (asked ? 3 * Math.sin(pulse * 2.6) : 0)) * f; for (let a = 0; a < 6.2832; a += 0.4 / R) for (let q = -2; q <= 2; q++) { const X = Math.round(c.x + Math.cos(a) * (R + q)), Y = Math.round(c.y + Math.sin(a) * (R + q)); if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const i = Y * w + X; if (Math.abs(q) < 1 || (on && q === 1)) { body[i] = on ? 255 : 190; red[i] = 255; } else if (red[i] < 200) body[i] = 10; } }
  }

  // ---- the print: on a paper W dots wide and as high as the slab. Nothing where there is no stone.
  print(px, { off = 0, dim = 0 } = {}) {
    const { W, x: ox, w, h, H, lid, body, red, foot, glow, glows, f } = this, cx = w * 0.46, cy = h * 0.32, r2 = 1 / (w * 1.04) ** 2, edge = Math.max(2, Math.round(5 * f)), fade = 26 * f, rest = 1 - dim * 0.5; off = Math.round(off);
    for (let y = 0; y < H; y++) {
      const dy = (y - cy) * 0.8, under = y >= h, row = (under ? y - h : y) * w;
      for (let X = 0, o = y * W; X < W; X++, o++) {
        const x = X - ox, lx = under ? x : x - off; let v = 0, b = 0, g = 0;
        if (x < 0 || x >= w) { if (under || lx < 0 || lx >= w) { px[o] = 0; continue; } }
        if (under) { v = foot[row + x]; if (y - h < 5 * f && x < off) v *= 0.7; g = glows ? glow[y * w + x] : 0; }
        else if (lx >= 0 && lx < w) { v = lid[row + lx]; g = glows ? glow[row + lx] : 0; }
        else { const e = off - x; if (e <= edge) v = e === edge ? 190 : 34 + 40 * hash(x - off, y, 4); else { v = body[row + x]; b = red[row + x]; if (e < fade + edge) { const s = 0.12 + 0.88 * ((e - edge) / fade); v *= s; b *= s; } } }          // the thickness of the lid, and its shadow
        const dx = x - cx, d = 1 - (dx * dx + dy * dy) * r2, k = under ? 0.8 : d > 0 ? 0.36 + 0.84 * d * d : 0.36; g /= 255; v = b > 128 ? v : v * k * (rest + (1.22 - rest) * g) + g * 16;
        const q = level(X, y, v > 255 ? 255 : v | 0); px[o] = (b > 128 ? BLOOD : COLD)[q] || DARK;
      }
    }
  }
  // One thing alone, to be carried through the air.
  loose(t, place) { const s = this.sprite(t, t.kind === 'weapon' ? (place === 'rest' ? REST : 1) : this.low(place) ? LOW : 1), o = new Sheet(s.w, s.h); for (let y = 0, i = 0; y < s.h; y++) for (let x = 0; x < s.w; x++, i++) if (s.m[i] > 100) o.px[i] = COLD[level(x, y, Math.min(255, s.t[i] * 1.3) | 0)] || DARK; o.put(); return o.canvas; }
}
function stamp(to, W, H, { w, h, t, m }, x0, y0, k = 1) {
  for (let y = Math.max(0, -y0); y < h && y0 + y < H; y++) for (let x = Math.max(0, -x0); x < w && x0 + x < W; x++) { const i = y * w + x, a = m[i]; if (!a) continue; const o = (y0 + y) * W + x0 + x, v = to[o] + (Math.min(255, t[i] * k) - to[o]) * (a / 255); to[o] = v; }
}
