// Thumbs, mouse, keyboard and gamepad, turned into one stick and a few verbs. There is no button anywhere.
//
//   left half    the stick is born under the thumb and follows it if it is dragged too far
//                two short touches at the same place: parry, said when the second one lands
//                a swipe that leaves the glass while it is still moving: dodge
//                a thumb that walks and is pushed on, quickly, past the edge of the stick: he runs, until it comes back a little or leaves
//   right half   a line is a blow, said as soon as its direction can be read; it grows until the finger stops, lifts or turns back,
//                and a finger that turns back begins the next line without leaving the glass
//                a finger that does not move: the weapon goes up. The line that follows lets it fall, lifting the finger lowers it
//                two short touches at the same place: black magic, said when the second one leaves (one that becomes a line is a blow)
//   mouse        a drag anywhere is a line, the other button parries.   keys: arrows, WASD or ZQSD, Space dodges, F parries, J strikes, 1 2 3 use what is in the quick places, E calls black magic, 4 5 6 choose which, R runs
//
//   Whoever is left-handed has the two halves the other way round.
//
//   anywhere     a short touch that said nothing else is a touch of the thing itself, there on the glass
//
//   input.move           {x, y}, length 0..1, y > 0 is up the screen
//   input.runs           the thumb asks him to run. Whoever does not want him to puts it back to false: it has to be pushed again
//   input.unit           css px of this screen for one px of a phone 390 wide
//   input.poll()         events since the last call: {type, x, y, len, px, py, id}
//                        'any'    something was touched
//                        'line'   a direction has just been read: x, y unit vector (y up), len css px so far, px, py where the finger is, id of the line
//                        'grow'   the same line is longer, or its direction settles          'cut'  it is finished: last direction, whole length
//                        'load'   the finger rests: the weapon goes up                       'lower' it left without a line
//                        'parry'  'dodge' (x, y: direction, 0 0 when there is none)
//                        'tap'    a short touch that has not moved: px, py          'use'  x: which of the quick places
//                        'cast'   black magic: px, py where the finger is (px 0: no finger), x: 0 the one at his fingertips, 1 2 3 which of the three
//   input.sim            hands without a body, for bots and tests

import { unfolds } from './glass.js';

const RADIUS = 56; // css px: the stick at full stretch
const LARGE = 500; // css px: a glass whose short side has as much is not a phone
const DEAD = 0.08;
const PUSH = 34, FADES = 300, EASES = 0.55, EDGE = 16; // to run: css px past the full stretch, ms in which they are forgotten; how far the stick may come back before he walks again; css px: a thumb this near the edge of the glass can go no further
const START = 20; // css px: from there a direction can be read, forwards or backwards
const TURN = -0.17; // cosine of the angle (100 degrees) beyond which a finger comes back
const STILL = 8; // a finger that moved less than this is resting
const STOP = 90, HOLD = 200, AGAIN = 340; // ms at rest: the line is finished; the weapon goes up; the same after a line
const TWICE = 330, SHORT = 230, NEAR = 72, SHAKE = 20; // ms between two landings, ms on the glass, px between them, px of a clumsy tap
const THROW = 34, THROW_MS = 165, LEAVE = 0.28; // a dodge: px, ms, px per ms when the finger leaves
const FREE = 0, STICK = 1, NEW = 2, LINE = 3, REST = 4, LOAD = 5, IDLE = 6;
const TRAIL = 48;
const NONE = Object.freeze([]);
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'slow', ShiftRight: 'slow', Space: 'dodge', KeyK: 'dodge', KeyF: 'parry', KeyL: 'parry', KeyJ: 'act', Enter: 'act', Digit1: 'use0', Digit2: 'use1', Digit3: 'use2', KeyE: 'cast0', Digit4: 'cast1', Digit5: 'cast2', Digit6: 'cast3', KeyR: 'run',
};

class Touch {
  constructor() { this.id = null; this.trail = new Float64Array(TRAIL * 3); this.n = 0; this.mode = FREE; }
  start(id, x, y, t) {
    this.id = id; this.x = this.x0 = this.bx = this.ox = this.ax = this.rx = x; this.y = this.y0 = this.by = this.oy = this.ay = this.ry = y;
    this.t = this.t0 = this.rt = this.at = t; this.al = this.said = this.most = 0; this.line = 0; this.n = 0; this.moved = t; this.twice = false; this.push(x, y, t);
  }
  push(x, y, t) {
    const i = (this.n++ % TRAIL) * 3; this.trail[i] = x; this.trail[i + 1] = y; this.trail[i + 2] = t; this.x = x; this.y = y; this.t = t;
    this.most = Math.max(this.most, Math.hypot(x - this.x0, y - this.y0));
    if (Math.hypot(x - this.rx, y - this.ry) > STILL) { this.rx = x; this.ry = y; this.rt = t; }
  }
  // How far it went during the last `ms`: fills G, gives back the distance.
  since(t, ms) {
    const T = this.trail, n = Math.min(this.n, TRAIL); let i = ((this.n - 1) % TRAIL) * 3;
    for (let k = 1; k < n; k++) { const j = ((this.n - 1 - k) % TRAIL) * 3; i = j; if (T[j + 2] <= t - ms) break; }
    G.x = this.x - T[i]; G.y = T[i + 1] - this.y; return Math.hypot(G.x, G.y);
  }
  get drawing() { return this.id !== null && this.mode === LINE; }
}
const G = { x: 0, y: 0 };

export class Input {
  constructor(el, { ring = true, clock = null, lefty = () => false } = {}) {
    this.lefty = lefty; // () => true when he holds his weapon in the other hand: the glass is the same, seen in a mirror
    this.el = el; this.move = { x: 0, y: 0 };
    this.on = true; this.runs = false; this.pushed = 0; this.steered = 0; this.queue = []; this.stick = null; this.serial = 0; this.unit = 1;
    this.touches = Array.from({ length: 6 }, () => new Touch());
    this.tap = { x: 0, y: 0, t: -1e9 };       // the first half of a parry
    this.first = { x: 0, y: 0, t: -1e9 };     // the same, from the other hand: the first half of black magic
    this.end = { x: 0, y: 0, t: -1e9 };       // where the last line left the glass: the next one often begins there
    this.keys = new Set(); this.pad = { act: 0, dodge: false, parry: false, cast: false, line: 0 }; this.side = 1;
    this.clock = clock; // () => ms, when time is not the real one (bots)
    this.drawn = []; // lines drawn by nobody (bots, keyboard)
    this.usesPad = false; this.off = [];
    this.measure(); this.listen();
    if (ring && typeof document !== 'undefined') this.makeRing();
    this.sim = this.makeSim();
  }

  get enabled() { return this.on; }
  set enabled(v) { if (this.on === !!v) return; this.on = !!v; this.clear(); }

  poll() {
    if (!this.on) { this.move.x = this.move.y = 0; return NONE; }
    const t = this.now();
    for (const p of this.touches) {
      if (p.id === null) continue;
      if (p.mode === LINE) {
        if (t - p.rt >= STOP) { this.cut(p); p.mode = REST; } else this.grow(p);
      } else if (p.mode === LOAD) { const k = 1 - Math.exp(-(t - p.at) / 250); p.at = t; p.ox += (p.x - p.ox) * k; p.oy += (p.y - p.oy) * k; }      // a resting finger drifts: the line begins where it really leaves
      else if ((p.mode === NEW && t - p.rt >= HOLD) || (p.mode === REST && t - p.rt >= AGAIN)) this.load(p, t);
    }
    this.readPad(t);
    if (this.drawn.length) this.draw(t);
    this.steer();
    if (!this.queue.length) return NONE;
    const q = this.queue; this.queue = [];
    return q;
  }

  // Forgets every finger and key. A weapon held up comes down.
  clear() {
    const up = this.touches.some((p) => p.id !== null && p.mode === LOAD) || this.pad.act === 2;
    for (const p of this.touches) { p.id = null; p.mode = FREE; }
    this.stick = null; this.runs = false; this.pushed = 0; this.keys.clear(); this.queue.length = 0; this.drawn.length = 0; this.pad.act = this.pad.line = 0; this.pad.dodge = this.pad.parry = this.pad.cast = false; this.tap.t = this.first.t = -1e9; this.move.x = this.move.y = 0; this.showRing();
    if (up) this.say('lower', null);
  }

  dispose() { for (const f of this.off) f(); this.off.length = 0; this.ring?.remove(); }

  // ---- gestures

  now(e) {
    if (this.clock) return this.clock();
    const t = performance.now();
    return e && Math.abs(e.timeStamp - t) < 1000 ? e.timeStamp : t; // some browsers count from another origin
  }

  say(type, p, x = 0, y = 0, len = 0, id = 0) {
    if (this.queue.length > 32) this.queue.shift();
    this.queue.push({ type, x, y, len, px: p ? p.x : this.across(this.w * 0.72), py: p ? p.y : this.h * 0.62, id });
  }

  call(n = 0) { this.say('cast', null, n); this.queue[this.queue.length - 1].px = 0; }            // without a finger

  // The same place for the other hand.
  across(x) { return this.lefty() ? this.w - x : x; }
  // Which hand is this? The right one draws, also when it begins the way back a little left of the middle.
  draws(x, y, t) {
    const a = this.across(x); if (a >= this.w * 0.5) return true;
    if (a < this.w * 0.2) return false;
    return (this.stick && this.across(this.stick.x) < a - 40) || (t - this.end.t < 900 && Math.hypot(x - this.end.x, y - this.end.y) < 64 * this.unit);
  }

  down(id, x, y, t, mouse = false, size = 0) {
    const p = this.touches.find((q) => q.id === id) || this.touches.find((q) => q.id === null);
    if (!p) return;
    p.start(id, x, y, t);
    this.say('any', p);
    if (size > 130) { p.mode = IDLE; p.x0 = this.across(this.w); return; }                       // a palm
    if (mouse || this.draws(x, y, t)) {
      for (const q of this.touches) if (q !== p && q.id !== null && q.mode > STICK && q.mode < IDLE) { if (q.mode === LOAD) this.say('lower', q); else if (q.mode === LINE) this.cut(q); q.mode = IDLE; }      // the last finger that lands is the one that draws
      const f = this.first; p.twice = t - f.t < TWICE && Math.hypot(x - f.x, y - f.y) < NEAR * this.unit; f.t = -1e9; p.mode = NEW; return;
    }
    const k = this.tap, s = this.stick;
    if (s && (t - s.moved < 260 || Math.hypot(s.x - s.bx, s.y - s.by) > 10)) { p.mode = IDLE; return; }      // the stick is in use: something else touched the glass
    if (s) s.mode = IDLE;
    this.stick = p; p.mode = STICK; this.pushed = 0;
    if (t - k.t < TWICE && Math.hypot(x - k.x, y - k.y) < NEAR * this.unit) { k.t = -1e9; p.t0 -= 1e4; this.say('parry', p); }      // this touch has said its word: it can only walk now
  }

  drag(id, x, y, t) {
    const p = this.touches.find((q) => q.id === id);
    if (!p) return;
    if (Math.hypot(x - p.x, y - p.y) > 1.5) p.moved = t;
    p.push(x, y, t);
    if (p.mode === IDLE) {                                                          // unless it leads better than the one that has the stick
      const s = this.stick; if (this.across(p.x0) >= this.w * 0.5 || p.most < START || (s && t - s.moved < 260)) return;
      if (s) s.mode = IDLE; this.stick = p; p.mode = STICK; this.pushed = 0; p.t0 -= 1e4; p.bx = x; p.by = y; return;
    }
    if (p.mode < NEW) return;
    if (p.mode === LINE) {
      const d = Math.hypot(x - p.ox, y - p.oy);
      if (d >= p.al) { p.al = d; p.ax = x; p.ay = y; return; }
      const bx = x - p.ax, by = y - p.ay, b = Math.hypot(bx, by);
      if (b >= START && (bx * (p.ax - p.ox) + by * (p.ay - p.oy)) / (b * p.al) < TURN) { this.cut(p); this.begin(p, p.ax, p.ay); }
      return;
    }
    const dx = x - p.ox, dy = y - p.oy, d = Math.hypot(dx, dy);
    if (d < START) return;
    // After a stop, the same way again is still the same line; another way is another one.
    if (p.mode === REST && (dx * p.vx - dy * p.vy) / d > 0.5) { p.mode = LINE; p.ox = p.lx; p.oy = p.ly; p.al = Math.hypot(x - p.ox, y - p.oy); p.ax = x; p.ay = y; return; }
    this.begin(p, p.ox, p.oy);
  }

  begin(p, ox, oy) {
    p.mode = LINE; p.ox = ox; p.oy = oy; p.ax = p.x; p.ay = p.y; p.al = Math.hypot(p.x - ox, p.y - oy); p.line = ++this.serial; p.rx = p.x; p.ry = p.y; p.rt = p.t;
    this.speak('line', p);
  }
  speak(type, p) { const l = p.al || 1; p.vx = (p.ax - p.ox) / l; p.vy = (p.oy - p.ay) / l; p.said = p.al; this.say(type, p, p.vx, p.vy, p.al, p.line); }
  grow(p) { const l = p.al || 1; if (p.al - p.said > 3 || ((p.ax - p.ox) * p.vx + (p.oy - p.ay) * p.vy) / l < 0.998) this.speak('grow', p); }
  cut(p) { this.speak('cut', p); p.lx = p.ox; p.ly = p.oy; p.ox = p.x; p.oy = p.y; }
  load(p, t) { p.mode = LOAD; p.at = t; p.ox = p.x; p.oy = p.y; this.say('load', p); }

  lift(id, t, cancelled) {
    const p = this.touches.find((q) => q.id === id);
    if (!p) return;
    const age = t - p.t0;
    if (p.mode === LOAD) this.say('lower', p);
    else if (p.mode === LINE) this.cut(p);
    else if (!cancelled && p.mode === NEW) { if (age < SHORT && p.most < SHAKE) { if (p.twice) this.say('cast', p); else { const f = this.first; f.x = p.x0; f.y = p.y0; f.t = p.t0; this.say('tap', p); } } }
    else if (p.mode === STICK && !cancelled) {
      if (this.thrown(p, t, age)) { const l = Math.hypot(G.x, G.y) || 1; this.say('dodge', p, G.x / l, G.y / l); this.tap.t = -1e9; }
      else if (age < SHORT && p.most < SHAKE) { this.tap.t = p.t0; this.tap.x = p.x0; this.tap.y = p.y0; this.say('tap', p); }
    }
    if (p.mode === LINE || p.mode === REST) { this.end.x = p.x; this.end.y = p.y; this.end.t = t; }
    if (this.stick === p) { this.stick = null; this.move.x = this.move.y = 0; }
    p.id = null; p.mode = FREE; this.showRing();
  }

  // Did it leave the glass at full speed? A thumb that starts a run stays, one that ends it has stopped. G: where to.
  thrown(p, t, age) {
    if (p.since(t, 45) < LEAVE * 45) return false;
    return p.since(t, THROW_MS) >= (age < 300 ? THROW : 46) * Math.min(this.unit, 1.2);
  }

  steer() {
    const m = this.move, p = this.stick, k = this.keys, now = this.now(); this.pushed *= Math.exp(-Math.max(0, now - this.steered) / FADES); this.steered = now;
    if (p) {
      let dx = p.x - p.bx, dy = p.y - p.by; const d = Math.hypot(dx, dy);
      if (d > RADIUS) { this.pushed += d - RADIUS; if (this.pushed > PUSH || this.against(p, now)) this.runs = true; p.bx = p.x - (dx / d) * RADIUS; p.by = p.y - (dy / d) * RADIUS; }
      const out = this.lefty() ? 1 : -1, glass = this.across(p.bx); if (dx * out > 0 && glass < RADIUS) dx *= RADIUS / Math.max(glass, 18);                 // born against the edge: the glass that is left is worth the whole way
      const l = Math.hypot(dx, dy), v = l < 1e-3 ? 0 : Math.max(0, Math.min(1, l / RADIUS) - DEAD) / (1 - DEAD) / l;
      m.x = dx * v; m.y = -dy * v;
    } else if (k.size && (k.has('up') || k.has('down') || k.has('left') || k.has('right'))) {
      const x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0);
      const l = Math.hypot(x, y) || 1, s = k.has('slow') ? 0.42 : 1;
      m.x = (x / l) * s; m.y = (y / l) * s;
    } else if (this.padX || this.padY) { m.x = this.padX; m.y = this.padY; }
    else if (this.held) { m.x = this.held.x; m.y = this.held.y; }
    else m.x = m.y = 0;
    if (this.runs && Math.hypot(m.x, m.y) < EASES) this.runs = false;
    this.showRing();
  }

  // There is no glass left that way, and it came there quickly.
  against(p, t) { const side = this.lefty() ? 1 : -1, out = this.across(p.x) < EDGE ? -1 : p.y > this.h - EDGE ? 1 : 0; return !!out && p.since(t, 250) > PUSH && (out < 0 ? G.x * side > Math.abs(G.y) : -G.y > Math.abs(G.x)); }

  // Left stick walks, right stick thrown draws, a trigger held loads. A or B dodge, X or a shoulder parry, Y calls black magic, the left stick pressed runs.
  readPad(t) {
    this.padX = this.padY = 0;
    if (!this.usesPad || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    for (const g of navigator.getGamepads()) {
      if (!g || !g.connected) continue;
      const x = g.axes[0] || 0, y = g.axes[1] || 0, l = Math.hypot(x, y), b = g.buttons, on = (i) => !!(b[i] && b[i].pressed), P = this.pad;
      if (l > 0.18) { const v = Math.min(1, (l - 0.18) / 0.77) / l; this.padX = x * v; this.padY = -y * v; }
      else if (on(12) || on(13) || on(14) || on(15)) { this.padX = (on(15) ? 1 : 0) - (on(14) ? 1 : 0); this.padY = (on(12) ? 1 : 0) - (on(13) ? 1 : 0); }
      const X = g.axes[2] || 0, Y = g.axes[3] || 0, L = Math.hypot(X, Y), len = 60 + 120 * Math.min(1, Math.max(0, (L - 0.55) / 0.4));
      if (!P.line && L > 0.55) { P.line = ++this.serial; P.act = P.act === 2 ? 3 : P.act; this.say('line', null, X / L, -Y / L, len, P.line); P.x = X / L; P.y = -Y / L; P.len = len; }
      else if (P.line && L < 0.35) { this.say('cut', null, P.x, P.y, P.len, P.line); P.line = 0; } else if (P.line && len > P.len + 4) { P.len = len; this.say('grow', null, P.x, P.y, len, P.line); }
      const act = on(7) || on(6), dodge = on(0) || on(1), parry = on(2) || on(4) || on(5), cast = on(3); if (on(10) && l > 0.18) this.runs = true;
      if (act && !P.act) { P.act = 2; this.say('load', null); } else if (!act && P.act) { if (P.act === 2) this.say('lower', null); P.act = 0; }
      if (dodge && !P.dodge) this.say('dodge', null, this.padX, this.padY); if (parry && !P.parry) this.say('parry', null); if (cast && !P.cast) this.call();
      P.dodge = dodge; P.parry = parry; P.cast = cast;
      return;
    }
    void t;
  }

  // ---- the browser

  measure() {
    const r = this.el?.getBoundingClientRect?.();
    this.left = r ? r.left : 0; this.top = r ? r.top : 0;
    this.w = (r && r.width) || 390; this.h = (r && r.height) || 844;
    this.unit = Math.max(0.82, Math.min(1.5, Math.min(this.w, this.h) / 390, Math.max(this.w, this.h) / 740));      // the same hand, whichever way it holds the phone
    if (Math.min(this.w, this.h) >= LARGE && typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0) this.unit = 1;                                   // and it does not grow with a tablet
  }

  listen() {
    const el = this.el; if (!el || !el.addEventListener) return;
    const win = typeof window === 'undefined' ? null : window, doc = typeof document === 'undefined' ? null : document;
    const on = (o, n, f, opt) => { if (!o) return; o.addEventListener(n, f, opt); this.off.push(() => o.removeEventListener(n, f, opt)); };
    if (el.style) for (const [k, v] of [['touch-action', 'none'], ['user-select', 'none'], ['-webkit-user-select', 'none'], ['-webkit-touch-callout', 'none'], ['-webkit-tap-highlight-color', 'transparent']]) el.style.setProperty(k, v);
    const stop = (e) => { if (e.cancelable) e.preventDefault(); };
    const mouse = (e) => e.pointerType === 'mouse';

    on(el, 'pointerdown', (e) => {
      if (!this.on) return;
      this.measure();
      const t = this.now(e), x = e.clientX - this.left, y = e.clientY - this.top;
      if (mouse(e) && e.button === 2) { this.say('parry', null); return; }
      if (mouse(e) && e.button !== 0) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      this.down(e.pointerId, x, y, t, mouse(e), mouse(e) ? 0 : Math.max(e.width || 0, e.height || 0));
    });
    on(el, 'pointermove', (e) => {
      if (!this.on) return;
      if (mouse(e) && e.button === 2 && e.buttons & 2) { this.say('parry', null); return; }
      const list = !this.clock && e.getCoalescedEvents ? e.getCoalescedEvents() : NONE;
      if (list.length > 1) for (const c of list) this.drag(e.pointerId, c.clientX - this.left, c.clientY - this.top, this.now(c));
      else this.drag(e.pointerId, e.clientX - this.left, e.clientY - this.top, this.now(e));
    });
    on(el, 'pointerup', (e) => {
      if (!this.on || (mouse(e) && e.button !== 0)) return;
      const p = this.touches.find((q) => q.id === e.pointerId), x = e.clientX - this.left, y = e.clientY - this.top, t = this.now(e);
      if (p && Math.hypot(x - p.x, y - p.y) > 1) this.drag(e.pointerId, x, y, t);      // the quickest lines are told by the finger that leaves
      this.lift(e.pointerId, t);
    });
    on(el, 'pointercancel', (e) => this.lift(e.pointerId, this.now(e), true));
    on(el, 'lostpointercapture', (e) => this.lift(e.pointerId, this.now(e), true));
    // Not passive: this is what keeps iOS from scrolling, zooming, or going back when a thumb starts at the edge.
    for (const n of ['touchstart', 'touchmove', 'touchend']) on(el, n, stop, { passive: false });
    for (const n of ['contextmenu', 'dblclick', 'selectstart', 'dragstart']) on(el, n, stop);
    for (const n of ['gesturestart', 'gesturechange']) on(doc, n, stop, { passive: false });

    on(win, 'keydown', (e) => {
      const k = KEYS[e.code]; if (!this.on || !k || e.metaKey || e.ctrlKey || e.altKey) return;
      stop(e); if (e.repeat) return;
      this.keys.add(k); this.say('any', null);
      if (k === 'dodge') { this.steer(); this.say('dodge', null, this.move.x, this.move.y); } else if (k === 'parry') this.say('parry', null); else if (k === 'run') { this.steer(); this.runs = Math.hypot(this.move.x, this.move.y) > EASES; }
      else if (k.startsWith('use')) this.say('use', null, +k[3]); else if (k.startsWith('cast')) this.call(+k[4]);
      else if (k === 'act') { this.side = -this.side; this.sim.line(this.side, 0, this.keys.has('slow') ? 60 : 120, 60); }
    });
    on(win, 'keyup', (e) => { const k = KEYS[e.code]; if (k) this.keys.delete(k); });
    on(win, 'blur', () => this.letGo());
    on(doc, 'visibilitychange', () => { if (doc.hidden) this.letGo(); });
    on(win, 'resize', () => { const { w, h } = this; this.measure(); if (unfolds(w, h, this.w, this.h)) this.clear(); });          // no finger has kept its place on a phone that has been opened
    on(win, 'gamepadconnected', () => { this.usesPad = true; });
  }

  // The hands leave without saying so (a call, another tab): nothing may stay pressed.
  letGo() {
    const t = this.now(); this.keys.clear();
    for (const p of this.touches) if (p.id !== null) this.lift(p.id, t, true);
    this.move.x = this.move.y = 0;
  }

  // ---- the faint ring under the left thumb

  makeRing() {
    const c = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), k = Math.max(1, Math.round(1.34 * dpr)), dot = k / dpr;
    const n = Math.ceil((RADIUS * 2 + 10) / dot) | 1, g = c.getContext('2d'), mid = (n - 1) / 2, r = RADIUS / dot;
    c.width = c.height = n;
    if (!g) return;
    g.fillStyle = '#cfc6ae';
    for (let i = 0, m = Math.round(r * 1.5); i < m; i++) { const a = (i / m) * Math.PI * 2; g.fillRect(Math.round(mid + Math.cos(a) * r), Math.round(mid + Math.sin(a) * r), 1, 1); }
    c.style.cssText = `position:fixed;left:0;top:0;width:${n * dot}px;height:${n * dot}px;margin:${(-n * dot) / 2}px 0 0 ${(-n * dot) / 2}px;pointer-events:none;image-rendering:pixelated;opacity:0;transition:opacity .16s linear;will-change:transform,opacity;z-index:5`;
    c.setAttribute('aria-hidden', 'true');
    (this.el.parentElement || document.body).appendChild(c);
    this.ring = c; this.ringOn = false;
  }

  showRing() {
    const c = this.ring; if (!c) return;
    const p = this.stick, vis = !!p && p.id !== null && Math.hypot(p.x - p.bx, p.y - p.by) > 5;
    if (vis) { const x = Math.round(p.bx + this.left), y = Math.round(p.by + this.top); if (x !== this.rx || y !== this.ry) { this.rx = x; this.ry = y; c.style.transform = `translate(${x}px,${y}px)`; } }
    if (vis !== this.ringOn) { this.ringOn = vis; c.style.opacity = vis ? '0.2' : '0'; }
  }

  // ---- hands without a body

  // Lines nobody draws: they grow as fast as a finger would.
  draw(t) {
    for (let i = this.drawn.length - 1; i >= 0; i--) {
      const d = this.drawn[i], k = d.ms > 0 ? Math.min(1, (t - d.t) / d.ms) : 1, len = d.from + (d.len - d.from) * k;
      if (k >= 1) { this.drawn.splice(i, 1); this.say('cut', null, d.x, d.y, d.len, d.id); } else if (len > d.said + 3) { d.said = len; this.say('grow', null, d.x, d.y, len, d.id); }
    }
  }

  makeSim() {
    const at = (t) => (t === undefined ? this.now() : t);
    return {
      stick: (x = 0, y = 0) => { this.held = x || y ? { x, y } : null; }, // held until told otherwise
      run: (on = true) => { this.steer(); this.runs = on && Math.hypot(this.move.x, this.move.y) > EASES; },      // as long as the stick is held
      // A line in this direction (y up), `len` css px long, drawn in `ms`. Gives back its id.
      line: (x = 1, y = 0, len = 110, ms = 0) => {
        const l = Math.hypot(x, y) || 1, id = ++this.serial, from = ms > 0 ? Math.min(len, START) : len; x /= l; y /= l;
        this.say('line', null, x, y, from, id); if (ms > 0) this.drawn.push({ x, y, len, ms, id, from, said: from, t: this.now() }); else this.say('cut', null, x, y, len, id);
        return id;
      },
      load: () => this.say('load', null),
      lower: () => this.say('lower', null),
      parry: () => this.say('parry', null),
      tap: (x, y) => this.say('tap', { x, y }),
      use: (i = 0) => this.say('use', null, i),
      cast: (i = 0, x = 0, y = 0) => { this.call(i); if (x > 0) { const e = this.queue[this.queue.length - 1]; e.px = x; e.py = y; } },
      flick: (x = 0, y = 0) => { const l = Math.hypot(x, y) || 1; this.say('dodge', null, x / l, y / l); },
      // Raw fingers, through the real recogniser. Times in ms.
      down: (id, x, y, t, size) => this.down(id, x, y, at(t), false, size),
      move: (id, x, y, t) => this.drag(id, x, y, at(t)),
      up: (id, t) => this.lift(id, at(t)),
      // A whole gesture: points [[x, y, ms], ...], the last one is where the finger leaves.
      play: (id, points) => { points.forEach(([x, y, t], i) => (i ? this.drag(id, x, y, t) : this.down(id, x, y, t))); this.lift(id, points[points.length - 1][2]); },
    };
  }
}
