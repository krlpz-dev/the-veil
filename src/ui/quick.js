import { glass } from '../core/glass.js';
import { COLD, Sheet, grid } from './press.js';
import { Loose, Prints } from './prints.js';
import { brief } from './gauges.js';
import { nails } from './nails.js';
import { Word } from './word.js';
import { handled, wordsOf } from './stuff.js';
import { LIT } from '../data/spells.js';

// What his fingers find without looking. At the top on the right, as small as it can be, and only when there is something: a touch there and it comes closer, a touch on one of them and he uses it.
// Under them, the leaves he has torn: what he knows of black magic. One of them that has been called is dark, and the light comes back into it from below. A stroke under the flame of the scholars: a fire has lit it, and it has not been given yet.
// Nothing waits meanwhile. A line that begins in that corner is still a blow: only a short touch opens it.
//   ui.quick.touch(x, y)    a short touch of the glass. True when it was for the corner
//   ui.who.use(place)       he begins. False: his hands are not free     ui.who.refuses(t)    he cannot use this one for now: it is dark
//   ui.who.at()             where he is on the screen
const PLACES = ['quick0', 'quick1', 'quick2'], LEAVES = ['spell0', 'spell1', 'spell2'], ZONE = 104, SMALL = 32, BIG = 52, STEP = 86, STAYS = 3, COMES = 0.2, GOES = 0.24, TIMES = 41;         // css px, dots, dots, css px, seconds, dots
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), out = (t) => 1 - (1 - t) ** 3;

export class Quick {
  constructor(ui) {
    this.ui = ui; this.prints = null; this.v = 0; this.flash = 0; this.mini = []; this.column = null;
    const el = (this.el = document.createElement('div')); el.className = 'at quick'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
    const few = (this.few = document.createElement('div')); few.className = 'at'; few.style.cssText = 'inset:0;opacity:0'; el.append(few);
    ui.clock.add((dt) => { this.step(dt); });
  }

  // What is there now and is not already in his hand: the leaves first.
  get list() { const w = this.ui.who; return w ? [...LEAVES, ...PLACES].map((p) => ({ p, t: w.things.get(p) })).filter((o) => o.t && o.t !== w.using) : []; }
  get here() { const { ui } = this; return !!ui.who?.here && !ui.screen && ui.started && !ui.pause; }
  need() { if (this.asked) return; this.asked = true; const s = new Prints(this.ui.base + 'ui/'); Promise.all([s.load(), this.ui.fonts]).then(() => { this.prints = s; }, () => { this.asked = false; }); }

  step(dt) {
    const { ui } = this, here = this.here, list = here ? this.list : [];
    if (this.column) this.move(dt, here);
    if (!list.length && this.v < 0.01) { if (this.v) { this.v = 0; this.few.style.opacity = 0; } return; }
    if (!this.prints) { this.need(); return; }
    if (list.length && (list.length !== this.mini.length || list.some((o, i) => o.t !== this.mini[i].t))) this.lay(list);
    if (list.length) this.leaves(); const hurt = clamp((0.55 - (ui.who?.light ?? 1)) / 0.2); this.flash = Math.max(0, this.flash - dt * 0.7);
    const want = list.length && !this.column ? 0.82 + 0.18 * Math.max(this.flash, hurt) : 0; this.v += (want - this.v) * Math.min(1, dt * (want > this.v ? 9 : 14)); this.few.style.opacity = this.v.toFixed(2);
  }
  // One beside the other, from the corner inwards. The leaves have a line of their own.
  lay(list) {
    const { ui, prints } = this, d = grid.dot, w = SMALL + 5, was = new Set(this.mini.map((m) => m.t)), n = [0, 0], low = list.some((o) => o.t.kind !== 'spell') ? 1 : 0; if (list.some((o) => !was.has(o.t))) this.flash = 1; for (const m of this.mini) { m.l.remove(); m.times?.canvas.remove(); }
    this.mini = list.map(({ p, t }) => {
      const leaf = t.kind === 'spell', row = leaf ? low : 0, s = prints.icon(t, SMALL), at = (ui.vw - ui.far - 18) / d - w * ++n[leaf ? 1 : 0] + 5, x = ui.lefty ? ui.vw / d - at - SMALL : at, y = (ui.safe.t + 20) / d + row * (SMALL + 6), l = new Loose(this.few, { s, x, y }), m = { p, t, l }; if (leaf) m.times = this.times(this.few, x + SMALL / 2, y + SMALL); return m;
    });
    this.wide = Math.max(ZONE, 24 + Math.max(...n) * w * d); this.tall = Math.max(ZONE, 34 + (n[1] ? low + 1 : 1) * (SMALL + 7) * d);
  }
  // How many times are left of one of them: short strokes, side by side. x, y: the middle of the line and its top, in dots.
  times(el, x, y) { const s = new Sheet(TIMES, 6); s.canvas.classList.add('at'); s.canvas.style.transform = `translate(${((x - TIMES / 2) * grid.dot).toFixed(1)}px,${(y * grid.dot).toFixed(1)}px)`; el.append(s.canvas); s.n = -1; return s; }
  count(s, n) {
    if (s.n === n) return; s.n = n; const { px, w, h } = s, x0 = Math.round((w - (n * 5 - 1)) / 2); px.fill(0);
    for (let i = 0; i < n; i++) for (let y = 0; y < h; y++) for (let x = -1; x < 3; x++) { const X = x0 + i * 5 + x; if (X >= 0 && X < w) px[y * w + X] = y && y < h - 1 && x >= 0 && x < 2 ? COLD[3] : 0xff0d0c0c; } s.put();
  }
  // The one that two touches of the right thumb would call is the clearest.
  leaves() {
    const { ui } = this, { magic } = ui.who; let next; for (const m of this.mini) {
      if (!m.times) { m.l.draw(1.25, ui.who.refuses?.(m.t) ? 0 : 1); continue; } next ??= magic.which(null); const left = magic.left(m.t); if (!left && m.left > 0) { this.flash = 1; ui.sound('ui_tick', { gain: 0.35, rate: 1.2 }); } m.left = left; m.l.draw(m.t === next || left ? 1.35 : 0.95, 1 - left); this.count(m.times, m.t.id === LIT ? m.t.uses : 0);
    }
  }
  // One under the other. When the phone lies on its side there is no height for that: side by side, three to a row, each with its name under it, and what it gives.
  spot(i, n = 1) { const { ui } = this; if (ui.flat) return { x: ui.hand(ui.vw - ui.far - 62 - (i % 3) * 116), y: ui.safe.t + 58 + ((i / 3) | 0) * 150 }; const step = Math.min(STEP, (ui.vh - ui.safe.t - ui.safe.b - 130) / n); return { x: ui.hand(ui.vw - ui.far - 52), y: ui.safe.t + 64 + i * step }; }

  touch(x, y) {
    x /= glass.zoom; y /= glass.zoom;
    const { ui } = this, c = this.column, mine = ui.hand(x) > ui.vw - ui.far - (this.wide || ZONE) && y < ui.safe.t + (this.tall || ZONE);
    if (c) { if (!c.gone) c.left = Math.min(c.left, 0); return mine; }
    if (!mine || !this.here || !this.prints) return false; const list = this.list; if (!list.length) return false; this.open(list); return true;
  }

  open(list) {
    const { ui, prints } = this, d = grid.dot, el = document.createElement('div'); el.className = 'at'; el.style.cssText = 'inset:0;pointer-events:none'; this.el.append(el); ui.buzz(7); ui.sound('page_touch', { gain: 0.25, rate: 1.4 });
    const all = list.map(({ p, t }, i) => {
      const { x, y } = this.spot(i, list.length), box = document.createElement('button'), s = prints.icon(t, BIG), text = wordsOf(ui.texts, t).name, name = new Word(text, { face: 'small', size: 22, seed: text.length + 2, width: ui.flat ? 112 : 170 });
      box.type = 'button'; box.className = 'at dark'; box.setAttribute('aria-label', text); box.style.cssText = `left:${x - 42}px;top:${y - 42}px;width:84px;height:84px;pointer-events:auto`; el.append(box);
      name.el.classList.add('at'); name.el.style.cssText = ui.flat ? `left:${x}px;top:${y + 44}px;transform:translateX(-50%);pointer-events:none` : `${ui.lefty ? `left:${x + 46}` : `right:${ui.vw - x + 46}`}px;top:${y - 15}px;pointer-events:none`; el.append(name.el);
      const gives = t.kind === 'item' ? brief(ui, t) : null; if (gives) { gives.classList.add('at', 'aside5'); if (ui.flat) gives.style.cssText = `width:106px;left:${x}px;top:${y + 45 + name.sheet.h * name.sheet.dot}px;transform:translateX(-50%);opacity:0`; else { name.el.style.top = `${y - 27}px`; gives.style.cssText = `${ui.lefty ? `left:${x + 46}` : `right:${ui.vw - x + 46}`}px;top:${y + 4}px;align-items:flex-${ui.lefty ? 'start' : 'end'};opacity:0`; } el.append(gives); }
      const nail = nails(ui, t, { word: false }); nail.el.classList.add('at'); nail.el.style.cssText = 'left:0;right:0;bottom:1px;opacity:0'; box.append(nail.el); const o = { p, t, i, box, name, nail, gives, l: new Loose(el, { s, x: x / d - s.w / 2, y: y / d - s.h / 2 }), x: x / d, y: y / d, age: -0.04 * i }; if (t.kind === 'spell') { o.times = this.times(el, x / d, y / d + s.h / 2 + 1); o.times.canvas.style.opacity = 0; }
      box.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.pick(o); }); box.addEventListener('click', (e) => { if (e.detail === 0) this.pick(o); }); return o;
    });
    this.column = { el, all, left: STAYS, gone: 0, taken: null };
  }

  pick(o) {
    const { ui } = this, c = this.column; if (!c || c.taken || c.gone) return;
    if (!ui.who.use(o.p)) { o.no = 0.3; ui.buzz([6, 30, 6]); return; }
    c.taken = o; o.go = 0; o.fx = o.l.x; o.fy = o.l.y; ui.buzz(12); handled(ui, o.t, 0.7);
  }

  move(dt, here) {
    const { ui } = this, c = this.column, d = grid.dot, t = ui.clock.t; if (!here && !c.taken) c.left = 0; c.left -= dt; if (c.taken || c.left <= 0) c.gone += dt; const fade = 1 - clamp(c.gone / GOES), him = c.taken ? ui.who.at() : null;
    for (const o of c.all) {
      o.age += dt; const k = clamp(o.age / COMES), e = out(k), { l } = o; if (o.no > 0) o.no -= dt;
      if (o === c.taken) { o.go += dt; const g = clamp(o.go / 0.3), s = g * g * (1.6 - 0.6 * g); l.x = o.fx + (him.x / d - o.fx) * s; l.y = o.fy + (him.y / d - o.fy) * s - Math.sin(Math.PI * g) * 12; l.size = 1 - 0.8 * s; l.draw(1.35); l.sheet.canvas.style.opacity = g < 0.85 ? 1 : 1 - (g - 0.85) / 0.15; }
      else { const x0 = ui.hand(ui.vw - ui.far - 38) / d, y0 = (ui.safe.t + 40) / d; l.x = x0 + (o.x - x0) * e + (o.no > 0 ? Math.sin(o.no * 60) * 3 : 0); l.y = y0 + (o.y - y0) * e + Math.sin(t * 1.8 - o.i) * 0.8; l.size = 0.4 + 0.6 * e; l.draw(1.15 + 0.1 * Math.sin(t * 2.4 - o.i), o.times ? 1 - ui.who.magic.left(o.t) : ui.who.refuses?.(o.t) ? 0 : 1); l.sheet.canvas.style.opacity = fade; }
      if (o.times) { this.count(o.times, o.t.id === LIT ? o.t.uses : 0); o.times.canvas.style.opacity = (o === c.taken ? 0 : clamp((o.age - 0.14) / 0.15) * fade).toFixed(2); }
      o.nail.el.style.opacity = o.times ? 0 : clamp((o.age - 0.14) / 0.15) * fade; o.name.set(clamp((o.age - 0.1) / 0.2) * fade, 0.9); if (o.gives) o.gives.style.opacity = (clamp((o.age - 0.1) / 0.2) * fade).toFixed(2); o.box.style.setProperty('--k', (e * fade * 0.9).toFixed(2));
    }
    if (c.gone > 0) for (const o of c.all) o.box.style.pointerEvents = 'none';
    if (fade <= 0 && (!c.taken || c.taken.go > 0.3)) this.shut();
  }
  shut() { this.column?.el.remove(); this.column = null; }
  // Another size of paper: everything is cut again.
  refit() { this.shut(); for (const m of this.mini) { m.l.remove(); m.times?.canvas.remove(); } this.mini = []; }
}
