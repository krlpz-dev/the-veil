import { Say } from './say.js';
import { Sheet, level, COLD } from './press.js';
import { parse } from './icons.js';

// What a finger can do here: at the bottom of the picture, for each gesture, a small hand that makes it over and over, slowly, and what it does.
//   const c = cues(ui, [{ way: 'touch', text }, { way: 'stroke', text, fn }])     c.el goes on the screen. fn: the hand and the words can be touched too
//   c.show(k)       0..1, the ink                 c.light(i, k)   that one is being done
//   c.nudge()       a finger has touched nothing: here is what it can do
const HAND = parse(`
........##.............
.......#++#............
......#+-+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#............
......#--+#####........
......#--+##--+####....
......#--+##--+#--+#...
......#--+##--+#--+####
......#--+##--+#--+#-+#
......#--+##--+#--+#-+#
.###..#--+##--+#--+#-+#
#--+#.#---############+#
#--+#.#----++++++++++-+#
.#--+##--------------+#
.#---+#--------------+#
..#--+#--------------+#
...#----------------++#
...#----------------+#.
....#--------------++#.
.....#-------------++#.
.....##-----------+++#.
......#-----------++#..
.......#---------+++#..
........#--------++#...
........#-------+++#...
........#-------++#....
.........#------++#....
.........#-----+++#....
.........##########....`), DARK = 0xff0d0c0c, UP = 12, ABOVE = 18, LOOP = 2.8;                                               // dots: how far it strokes, what is kept free above it; seconds
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t), bump = (k, a, b) => Math.sin(Math.PI * clamp((k - a) / (b - a)));

class Hand extends Sheet {
  constructor(way) { super(HAND.w + 6, HAND.h + ABOVE + 3); this.way = way; this.was = ''; }
  // k: where it is in its gesture, 0..1.   gain: its light
  draw(k, gain) {
    const touch = this.way === 'touch', go = touch ? 0 : soft(clamp((k - 0.14) / 0.3)), back = touch ? 0 : soft(clamp((k - 0.66) / 0.26)), dy = Math.round(touch ? 2 * bump(k, 0.12, 0.34) : -UP * (go - back)), on = touch ? bump(k, 0.18, 0.56) : go * (1 - clamp((k - 0.5) / 0.16)), g = Math.round(gain * 16) / 16, key = `${dy} ${Math.round(on * 8)} ${g}`;
    if (key === this.was) return; this.was = key; const { px, w, h } = this, X = 3, Y = ABOVE + dy, tip = X + 9, dot = (x, y, t) => { if (x < 0 || y < 0 || x >= w || y >= h) return; const c = COLD[level(x, y, Math.min(255, t * g))]; if (c) px[y * w + x] = c; }; px.fill(0);
    if (touch) for (const [x, y, a, b] of [[-1, -1, 7, 5], [0, -1, 8, 6], [1, -1, 7, 5], [-1, 0, 8, 4], [1, 0, 8, 4]]) for (let i = 0; i < b * on; i++) { const r = a - 3 + i, d = x && y ? 0.72 : 1; dot(Math.round(tip + x * r * d), Math.round(Y + 2 + y * r * d), 235 * on); if (y && !x) dot(tip - 1, Y + 2 - r, 200 * on); }
    else {                                                                                                          // an arrow goes before it, and it leaves a line on each side
      for (let i = 0; i < 4; i++) for (const x of [tip - i - 1, tip + i]) { dot(x, Y - 5 + i, 245 * (0.6 + 0.4 * on)); dot(x, Y - 4 + i, 120); }
      for (let y = Y + 9; y < ABOVE + 9; y++) for (const x of [tip - 7, tip + 5]) dot(x, y, 190 * on * (1 - (y - Y - 9) / 16));
    }
    for (let y = 0; y < HAND.h; y++) for (let x = 0; x < HAND.w; x++) { const v = HAND.t[y * HAND.w + x]; if (!v || Y + y >= h) continue; const i = (Y + y) * w + X + x; px[i] = v === 1 ? DARK : COLD[level(X + x, Y + y, Math.min(255, 2.45 * v * g))] || DARK; } this.put();
  }
}

export function cues(ui, list) {
  const el = document.createElement('div'); el.className = 'cues'; let ink = 0, called = 0;
  const all = list.map(({ way, text, fn }) => {
    const b = document.createElement(fn ? 'button' : 'div'), hand = new Hand(way), say = new Say(text, 'gothic'); b.className = 'cue'; if (fn) { b.type = 'button'; b.setAttribute('aria-label', text); ui.tap(b, fn, { after: 0.3, sound: null }); }
    b.append(hand.canvas, say.el); el.append(b); return { way, b, hand, say, lit: 0, bright: null };
  });
  ui.clock.add((dt, t) => {
    if (!el.isConnected) return t < 1 ? undefined : false; called = Math.max(0, called - dt * 1.4);
    all.forEach((o, i) => { const lit = Math.max(o.lit, called), k = ui.still ? (o.way === 'touch' ? 0.34 : 0.5) : ((t + (i ? LOOP / 2 : 0)) % LOOP) / LOOP; o.hand.draw(k, 0.86 + 0.6 * lit); if (lit > 0.4 !== o.bright) { o.bright = lit > 0.4; o.say.el.style.color = o.bright ? '#f6eed8' : ''; } });
  });
  const show = (k) => { ink = k; el.style.opacity = clamp(k * 1.5).toFixed(2); for (const o of all) o.say.set(k); };
  show(0); return { el, all, show, light(i, k) { all[i].lit = k; }, nudge() { called = 1; }, get ink() { return ink; } };
}
