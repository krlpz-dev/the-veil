import { grid } from './press.js';
import { Slab, Loose } from './slab.js';
import { Word } from './word.js';
import { handled } from './spread.js';
import { wordsOf } from './tomb.js';

// What his fingers find without looking. At the top on the right, as small as it can be, and only when there is something: a touch there and it comes closer, a touch on one of them and he uses it.
// Nothing waits meanwhile. A line that begins in that corner is still a blow: only a short touch opens it.
//   ui.quick.touch(x, y)    a short touch of the glass. True when it was for the corner
//   ui.who.use(place)       he begins. False: his hands are not free
//   ui.who.at()             where he is on the screen
const PLACES = ['quick0', 'quick1', 'quick2'], ZONE = 88, SMALL = 21, BIG = 52, STEP = 86, STAYS = 3, COMES = 0.2, GOES = 0.24;         // css px, dots, dots, css px, seconds
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), out = (t) => 1 - (1 - t) ** 3;

export class Quick {
  constructor(ui) {
    this.ui = ui; this.slab = null; this.v = 0; this.flash = 0; this.mini = []; this.column = null;
    const el = (this.el = document.createElement('div')); el.className = 'at quick'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
    const few = (this.few = document.createElement('div')); few.className = 'at'; few.style.cssText = 'inset:0;opacity:0'; el.append(few);
    ui.clock.add((dt) => { this.step(dt); });
  }

  // What is there now and is not already in his hand.
  get list() { const w = this.ui.who; return w ? PLACES.map((p) => ({ p, t: w.things.get(p) })).filter((o) => o.t && o.t !== w.using) : []; }
  get here() { const { ui } = this; return !!ui.who?.here && !ui.screen && ui.started && !ui.pause; }
  need() { if (this.asked) return; this.asked = true; const s = new Slab(this.ui.base + 'ui/'); Promise.all([s.load(), this.ui.fonts]).then(() => { s.f = BIG / (s.d.niches.brow[2] * 0.9); this.slab = s; }, () => { this.asked = false; }); }

  step(dt) {
    const { ui } = this, here = this.here, list = here ? this.list : [];
    if (this.column) this.move(dt, here);
    if (!list.length && this.v < 0.01) { if (this.v) { this.v = 0; this.few.style.opacity = 0; } return; }
    if (!this.slab) { this.need(); return; }
    if (list.length && (list.length !== this.mini.length || list.some((o, i) => o.t !== this.mini[i].t))) this.lay(list);
    const hurt = clamp((0.55 - (ui.who?.light ?? 1)) / 0.2); this.flash = Math.max(0, this.flash - dt * 0.7);
    const want = list.length && !this.column ? 0.5 + 0.5 * Math.max(this.flash, hurt * (0.5 + 0.5 * Math.sin(ui.clock.t * 3.1))) : 0; this.v += (want - this.v) * Math.min(1, dt * (want > this.v ? 9 : 14)); this.few.style.opacity = this.v.toFixed(2);
  }
  // One beside the other, from the corner inwards.
  lay(list) {
    const { ui, slab } = this, d = grid.dot, w = SMALL + 3, was = new Set(this.mini.map((m) => m.t)); if (list.some((o) => !was.has(o.t))) this.flash = 1; for (const m of this.mini) m.l.remove();
    this.mini = list.map(({ p, t }, i) => { const s = slab.sprite(t, SMALL / BIG), l = new Loose(slab, t, null, this.few, { s, x: (ui.vw - ui.safe.r - 12) / d - w * (i + 1), y: (ui.safe.t + 11) / d }); l.draw(1.25); l.place(0, 0); return { p, t, l }; });
  }
  spot(i) { const { ui } = this; return { x: ui.vw - ui.safe.r - 46, y: ui.safe.t + 54 + i * STEP }; }

  touch(x, y) {
    const { ui } = this, c = this.column, mine = x > ui.vw - ui.safe.r - ZONE && y < ui.safe.t + ZONE;
    if (c) { if (!c.gone) c.left = Math.min(c.left, 0); return mine; }
    if (!mine || !this.here || !this.slab) return false; const list = this.list; if (!list.length) return false; this.open(list); return true;
  }

  open(list) {
    const { ui, slab } = this, d = grid.dot, el = document.createElement('div'); el.className = 'at'; el.style.cssText = 'inset:0;pointer-events:none'; this.el.append(el); ui.buzz(7); ui.sound('page_touch', { gain: 0.25, rate: 1.4 });
    const all = list.map(({ p, t }, i) => {
      const { x, y } = this.spot(i), box = document.createElement('button'), s = slab.sprite(t), text = wordsOf(ui.texts, t).name, name = new Word(text, { face: 'small', size: 22, seed: text.length + 2, width: 170 });
      box.type = 'button'; box.className = 'at dark'; box.setAttribute('aria-label', text); box.style.cssText = `left:${x - 42}px;top:${y - 42}px;width:84px;height:84px;pointer-events:auto`; el.append(box);
      name.el.classList.add('at'); name.el.style.cssText = `right:${ui.vw - x + 46}px;top:${y - 15}px;pointer-events:none`; el.append(name.el);
      const o = { p, t, i, box, name, l: new Loose(slab, t, null, el, { s, x: x / d - s.w / 2, y: y / d - s.h / 2 }), x: x / d, y: y / d, age: -0.04 * i };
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
      if (o === c.taken) { o.go += dt; const g = clamp(o.go / 0.3), s = g * g * (1.6 - 0.6 * g); l.x = o.fx + (him.x / d - o.fx) * s; l.y = o.fy + (him.y / d - o.fy) * s - Math.sin(Math.PI * g) * 12; l.size = 1 - 0.8 * s; l.draw(1.35); l.place(0, 0); l.sheet.canvas.style.opacity = g < 0.85 ? 1 : 1 - (g - 0.85) / 0.15; }
      else { const x0 = (ui.vw - ui.safe.r - 24) / d, y0 = (ui.safe.t + 22) / d; l.x = x0 + (o.x - x0) * e + (o.no > 0 ? Math.sin(o.no * 60) * 3 : 0); l.y = y0 + (o.y - y0) * e + Math.sin(t * 1.8 - o.i) * 0.8; l.size = 0.4 + 0.6 * e; l.draw(1.15 + 0.1 * Math.sin(t * 2.4 - o.i)); l.place(0, 0); l.sheet.canvas.style.opacity = fade; }
      o.name.set(clamp((o.age - 0.1) / 0.2) * fade, 0.9); o.box.style.setProperty('--k', (e * fade * 0.9).toFixed(2));
    }
    if (c.gone > 0) for (const o of c.all) o.box.style.pointerEvents = 'none';
    if (fade <= 0 && (!c.taken || c.taken.go > 0.3)) this.shut();
  }
  shut() { this.column?.el.remove(); this.column = null; }
  // Another size of paper: everything is cut again.
  refit() { this.shut(); for (const m of this.mini) m.l.remove(); this.mini = []; }
}
