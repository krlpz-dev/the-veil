// Thumbs, keyboard, mouse and gamepad, turned into one stick and a few verbs.
//
//   left half    the stick is born under the thumb and follows it if it is dragged too far
//   right half   tap = strike, flick = dodge, hold = load, lift = release
//   one thumb    is enough: anywhere, a tap strikes, a flick dodges, a drag moves
//
//   input.move           {x, y}, length 0..1, y > 0 is up the screen
//   input.poll()         events since the last call: {type, x, y, px, py, held}
//                        type: 'any' (something was touched), 'strike', 'load', 'release', 'dodge'
//                        x, y: direction (of the flick, or of the stick). px, py: css px in the element.
//                        held: seconds since 'load' (release only)
//   input.sim            thumbs without a hand, for bots and tests

const RADIUS = 56; // css px
const DEAD = 0.08;
const STILL = 14; // a finger that moved less than this has not moved
const HOLD = 200; // ms, then a still finger loads the heavy blow
const FLICK = 40, FLICK_MS = 160; // recognised before the finger leaves
const NEW = 1, STICK = 2, LOAD = 3, SPENT = 4;
const TRAIL = 24;
const NONE = Object.freeze([]);
const KEYS = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'slow', ShiftRight: 'slow', Space: 'dodge', KeyK: 'dodge', KeyJ: 'act', Enter: 'act',
};

class Touch {
  constructor() { this.id = null; this.trail = new Float64Array(TRAIL * 3); this.n = 0; }
  start(id, x, y, t) { this.id = id; this.x = this.x0 = this.bx = x; this.y = this.y0 = this.by = y; this.t0 = this.t = t; this.n = 0; this.right = false; this.mouse = false; this.mark = 0; this.push(x, y, t); }
  push(x, y, t) { const i = (this.n++ % TRAIL) * 3; this.trail[i] = x; this.trail[i + 1] = y; this.trail[i + 2] = t; this.x = x; this.y = y; this.t = t; }
  far() { return Math.hypot(this.x - this.x0, this.y - this.y0); }
}

export class Input {
  constructor(el, { ring = true, clock = null } = {}) {
    this.el = el; this.move = { x: 0, y: 0 };
    this.on = true; this.queue = []; this.stick = null; this.loader = null;
    this.touches = Array.from({ length: 6 }, () => new Touch());
    this.keys = new Set(); this.pad = { act: false, dodge: false };
    this.clock = clock; // () => ms, when time is not the real one (bots)
    this.pairTime = -1e9; // last time both halves were used together: two thumbs are playing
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
      if (p.mode === NEW && t - p.t0 >= HOLD && (p.mouse || p.far() <= STILL)) this.load(p, t);
      // A finger that stays after its flick: it runs on (one thumb), or it loads (two thumbs).
      else if (p.mode === SPENT && p.mark && t - p.mark > HOLD) {
        p.mark = 0;
        if (!this.stick && !this.pair(t)) { this.stick = p; p.mode = STICK; p.old = true; p.bx = p.x0; p.by = p.y0; } else if (!this.loader) this.load(p, t);
      }
    }
    this.readPad();
    this.steer(t);
    if (!this.queue.length) return NONE;
    const q = this.queue; this.queue = [];
    return q;
  }

  // Forgets every finger and key.
  clear() {
    for (const p of this.touches) p.id = null;
    this.stick = null; this.loader = null; this.keys.clear(); this.queue.length = 0;
    this.pad.act = this.pad.dodge = false; this.move.x = this.move.y = 0; this.showRing();
  }

  dispose() { for (const f of this.off) f(); this.off.length = 0; this.ring?.remove(); }

  // ---- gestures

  now(e) {
    if (this.clock) return this.clock();
    const t = performance.now();
    return e && Math.abs(e.timeStamp - t) < 1000 ? e.timeStamp : t; // some browsers count from another origin
  }

  pair(t) { return t - this.pairTime < 6000; }

  say(type, x, y, p, held) {
    if (this.queue.length > 24) this.queue.shift();
    this.queue.push({ type, x, y, px: p ? p.x : this.w * 0.5, py: p ? p.y : this.h * 0.5, held: held || 0 });
  }

  load(p, t) { p.mode = LOAD; p.loadTime = t; this.loader = p; this.say('load', this.move.x, this.move.y, p); }

  down(id, x, y, t, mouse) {
    const p = this.touches.find((q) => q.id === id) || this.touches.find((q) => q.id === null);
    if (!p) return;
    p.start(id, x, y, t); p.mouse = !!mouse; p.right = x >= this.w * 0.5; p.old = false; p.mode = NEW;
    if (!mouse && !p.right && (!this.stick || this.stick.right)) {
      if (this.stick) { this.stick.mode = SPENT; this.stick.mark = 0; }
      this.stick = p; p.mode = STICK;
    } else if (!mouse && this.stick && !this.stick.right) this.pairTime = t;
    this.say('any', 0, 0, p);
  }

  drag(id, x, y, t) {
    const p = this.touches.find((q) => q.id === id);
    if (!p) return;
    p.push(x, y, t);
    if (p.mouse) return;
    if (p.mode === NEW || p.mode === LOAD) {
      // With a stick already held, a swipe on the other side can only be a dodge: be patient with slow ones.
      if (this.flick(p, FLICK, this.stick ? 280 : FLICK_MS)) this.dodge(p, t);
      else if (p.mode === NEW && !this.stick) {
        const d = p.far();
        if (d > STILL && d < 0.22 * (t - p.t0)) { p.mode = STICK; p.old = true; this.stick = p; } // too slow for a flick: a drag
      }
    } else if (p.mode === STICK && !p.old && !this.pair(t) && t - p.t0 < 130 && this.flick(p, 72, 110)) this.dodge(p, t); // faster than any push of a stick
  }

  lift(id, t, cancelled) {
    const p = this.touches.find((q) => q.id === id);
    if (!p) return;
    const age = t - p.t0, d = p.far();
    if (p.mode === LOAD) this.say('release', this.move.x, this.move.y, p, (t - p.loadTime) / 1000);
    else if (!cancelled && p.mode === NEW) {
      if (!p.mouse && age < 400 && d >= 24 && this.flick(p, 22, 200)) this.dodge(p, t); // a short flick
      else this.say('strike', this.move.x, this.move.y, p);
    } else if (!cancelled && p.mode === STICK) {
      if (age < 220 && d < (p.right ? 24 : 12)) this.say('strike', 0, 0, p); // it was only a tap after all
      else if (!p.old && age < 260 && this.flick(p, 34, 200)) this.dodge(p, t);
      else if (!this.pair(t) && this.flick(p, FLICK, 110) && this.flick(p, 9, 34)) this.dodge(p, t); // one thumb: thrown while moving
    }
    if (this.stick === p) { this.stick = null; this.move.x = this.move.y = 0; }
    if (this.loader === p) this.loader = null;
    p.id = null; this.showRing();
  }

  // True if the finger covered `dist` px in the last `ms`; its direction goes to fx, fy (y up).
  flick(p, dist, ms) {
    const T = p.trail, n = Math.min(p.n, TRAIL);
    for (let k = 1; k < n; k++) {
      const i = ((p.n - 1 - k) % TRAIL) * 3;
      if (p.t - T[i + 2] > ms) return false;
      const dx = p.x - T[i], dy = p.y - T[i + 1], l = Math.hypot(dx, dy);
      if (l >= dist) { this.fx = dx / l; this.fy = -dy / l; return true; }
    }
    return false;
  }

  dodge(p, t) {
    if (this.stick === p) { this.stick = null; this.move.x = this.move.y = 0; }
    if (this.loader === p) this.loader = null;
    p.mode = SPENT; p.mark = t;
    this.say('dodge', this.fx, this.fy, p);
  }

  steer() {
    const m = this.move, p = this.stick, k = this.keys;
    if (p) {
      let dx = p.x - p.bx, dy = p.y - p.by; const d = Math.hypot(dx, dy);
      if (d > RADIUS) { p.bx = p.x - (dx / d) * RADIUS; p.by = p.y - (dy / d) * RADIUS; }
      const v = d < 1e-3 ? 0 : Math.max(0, Math.min(1, d / RADIUS) - DEAD) / (1 - DEAD) / d;
      m.x = dx * v; m.y = -dy * v;
    } else if (k.size && (k.has('up') || k.has('down') || k.has('left') || k.has('right'))) {
      const x = (k.has('right') ? 1 : 0) - (k.has('left') ? 1 : 0), y = (k.has('up') ? 1 : 0) - (k.has('down') ? 1 : 0);
      const l = Math.hypot(x, y) || 1, s = k.has('slow') ? 0.42 : 1;
      m.x = (x / l) * s; m.y = (y / l) * s;
    } else if (this.padX || this.padY) { m.x = this.padX; m.y = this.padY; }
    else if (this.loader && !this.loader.mouse && this.loader.far() > 20) { // one thumb: aim while loading
      const q = this.loader, dx = q.x - q.x0, dy = q.y - q.y0, d = Math.hypot(dx, dy), v = Math.min(1, (d - 20) / RADIUS) / d;
      m.x = dx * v; m.y = -dy * v;
    } else if (this.held) { m.x = this.held.x; m.y = this.held.y; }
    else m.x = m.y = 0;
    this.showRing();
  }

  readPad() {
    this.padX = this.padY = 0;
    if (!this.usesPad || typeof navigator === 'undefined' || !navigator.getGamepads) return;
    for (const g of navigator.getGamepads()) {
      if (!g || !g.connected) continue;
      const x = g.axes[0] || 0, y = g.axes[1] || 0, l = Math.hypot(x, y), b = g.buttons, on = (i) => !!(b[i] && b[i].pressed);
      if (l > 0.18) { const v = Math.min(1, (l - 0.18) / 0.77) / l; this.padX = x * v; this.padY = -y * v; }
      else if (on(12) || on(13) || on(14) || on(15)) { this.padX = (on(15) ? 1 : 0) - (on(14) ? 1 : 0); this.padY = (on(12) ? 1 : 0) - (on(13) ? 1 : 0); }
      const act = on(0) || on(2) || on(7), dodge = on(1) || on(5) || on(6), t = this.now();
      if (act !== this.pad.act) { this.pad.act = act; if (act) this.down('pad', this.w * 0.75, this.h * 0.5, t, true); else this.lift('pad', t); }
      if (dodge && !this.pad.dodge) this.say('dodge', this.padX, this.padY, null);
      this.pad.dodge = dodge;
      return;
    }
  }

  // ---- the browser

  measure() {
    const r = this.el?.getBoundingClientRect?.();
    this.left = r ? r.left : 0; this.top = r ? r.top : 0;
    this.w = (r && r.width) || 390; this.h = (r && r.height) || 844;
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
      if (mouse(e) && e.button === 2) { this.say('dodge', this.move.x, this.move.y, null); return; }
      if (mouse(e) && e.button !== 0) return;
      try { el.setPointerCapture(e.pointerId); } catch { /* the pointer is already gone */ }
      this.down(e.pointerId, x, y, t, mouse(e));
    });
    on(el, 'pointermove', (e) => {
      if (!this.on) return;
      if (mouse(e) && e.button === 2 && e.buttons & 2) { this.say('dodge', this.move.x, this.move.y, null); return; }
      const list = !this.clock && e.getCoalescedEvents ? e.getCoalescedEvents() : NONE;
      if (list.length > 1) for (const c of list) this.drag(e.pointerId, c.clientX - this.left, c.clientY - this.top, this.now(c));
      else this.drag(e.pointerId, e.clientX - this.left, e.clientY - this.top, this.now(e));
    });
    on(el, 'pointerup', (e) => { if (!this.on || (mouse(e) && e.button !== 0)) return; const p = this.touches.find((q) => q.id === e.pointerId); if (p) { p.x = e.clientX - this.left; p.y = e.clientY - this.top; p.t = this.now(e); } this.lift(e.pointerId, this.now(e)); });
    on(el, 'pointercancel', (e) => this.lift(e.pointerId, this.now(e), true));
    on(el, 'lostpointercapture', (e) => this.lift(e.pointerId, this.now(e), true));
    // Not passive: this is what keeps iOS from scrolling, zooming, or going back when a thumb starts at the edge.
    for (const n of ['touchstart', 'touchmove', 'touchend']) on(el, n, stop, { passive: false });
    for (const n of ['contextmenu', 'dblclick', 'selectstart', 'dragstart']) on(el, n, stop);
    for (const n of ['gesturestart', 'gesturechange']) on(doc, n, stop, { passive: false });

    on(win, 'keydown', (e) => {
      const k = KEYS[e.code]; if (!this.on || !k || e.metaKey || e.ctrlKey || e.altKey) return;
      stop(e); if (e.repeat) return;
      const t = this.now(e);
      this.keys.add(k);
      if (k === 'dodge') { this.steer(); this.say('dodge', this.move.x, this.move.y, null); } else if (k === 'act') this.down('key', this.w * 0.75, this.h * 0.5, t, true); else this.say('any', 0, 0, null);
    });
    on(win, 'keyup', (e) => { const k = KEYS[e.code]; if (!k) return; this.keys.delete(k); if (k === 'act' && this.on) this.lift('key', this.now(e)); });
    on(win, 'blur', () => this.letGo());
    on(doc, 'visibilitychange', () => { if (doc.hidden) this.letGo(); });
    on(win, 'resize', () => this.measure());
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

  // ---- thumbs without a hand

  makeSim() {
    const at = (t) => (t === undefined ? this.now() : t);
    return {
      stick: (x = 0, y = 0) => { this.held = x || y ? { x, y } : null; }, // held until told otherwise
      tap: () => this.say('strike', this.move.x, this.move.y, null),
      flick: (x = 0, y = 0) => { const l = Math.hypot(x, y) || 1; this.say('dodge', x / l, y / l, null); },
      load: () => { this.simLoad = this.now(); this.say('load', this.move.x, this.move.y, null); },
      release: () => this.say('release', this.move.x, this.move.y, null, (this.now() - (this.simLoad || this.now())) / 1000),
      // Raw fingers, through the real recogniser. Times in ms.
      down: (id, x, y, t) => this.down(id, x, y, at(t)),
      move: (id, x, y, t) => this.drag(id, x, y, at(t)),
      up: (id, t) => this.lift(id, at(t)),
      // A whole gesture: points [[x, y, ms], ...], the last one is where the finger leaves.
      play: (id, points) => { points.forEach(([x, y, t], i) => (i ? this.drag(id, x, y, t) : this.down(id, x, y, t))); this.lift(id, points[points.length - 1][2]); },
    };
  }
}
