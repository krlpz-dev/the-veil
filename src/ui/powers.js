import { glass } from '../core/glass.js';
import { Sheet, COLD, BLOOD, level, grid } from './press.js';
import { Word } from './word.js';
import { artOf, inks } from './card.js';
import { Sign } from './signs.js';
import { ACTIVES } from '../data/cards.js';
import { image } from './press.js';

// What he has become, while he plays. Two places on the glass, and nothing waits meanwhile.
//   At the top on the left   what he has just learnt and the bar it fills, for a moment. Then, when the bar is full, the mark of a level: a touch there and he chooses a card.
//   At the right, low        up to three cards he uses with his thumb, and above them what he can throw away, as long as he has it in his hand (src/game/crown.js). While one gets ready it is dark, and the light comes back into it from below.
// A line that begins there is still a blow: only a short touch is for them.
//   ui.powers.touch(x, y)    true when it was for one of them
//   ui.powers.learn(path, rank)    rank: he has reached a new one
const BORNE = { crown: 'cercle_or' };                                           // what he has in his hand, and its picture
const R = 21, STEP = 66, ZONE = 33, BAR = 62, SHOWS = 2.6, BAG = 28, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export class Powers {
  constructor(ui) {
    this.ui = ui; this.all = []; this.key = ''; this.v = 0; this.up = 0; this.shown = 0; this.full = 0; this.rank = null; this.level = 0; this.fresh = 0; this.dpr = grid.dpr;
    const el = (this.el = document.createElement('div')); el.className = 'at'; el.style.cssText = 'inset:0;pointer-events:none'; ui.root.insertBefore(el, ui.turn);
    const row = (this.row = document.createElement('div')); row.className = 'at'; row.style.cssText = `width:${R * 2 * grid.dot}px;opacity:0`;
    const mark = (this.mark = document.createElement('div')); mark.className = 'at rise'; mark.style.cssText = 'top:calc(20px + var(--t));opacity:0'; mark.setAttribute('role', 'status');
    const bar = (this.bar = document.createElement('div')); bar.className = 'at gain'; bar.style.cssText = 'top:calc(28px + var(--t));opacity:0'; el.append(row, mark, bar);
    this.sides(); row.style.bottom = `${this.low + ui.safe.b}px`; ui.clock.add((dt) => { this.step(dt); });
  }
  // Which side each of them is on: his cards under the thumb that draws, his level on the other side.
  sides() { const { row, mark, bar, ui: { lefty } } = this, at = (e, right, css) => { e.style.left = e.style.right = ''; e.style[right ? 'right' : 'left'] = css; }; at(row, !lefty, `calc(12px + var(--${lefty ? 'l' : 'r'}))`); at(mark, lefty, `calc(18px + var(--${lefty ? 'r' : 'l'}))`); at(bar, lefty, ''); bar.classList.toggle('other', lefty); }
  get here() { const { ui } = this; return !!ui.who?.growth && !!ui.who.here && !ui.screen && ui.started && !ui.pause; }

  learn(path, rank = 0) {
    if (rank) { this.shown = SHOWS; this.name(`${this.ui.texts.PATHS[path].name} ${rank}`); } else { if (!this.rank) this.name(this.ui.texts.PATHS[path].name, true); this.shown = Math.max(this.shown, SHOWS * 0.7); }
  }
  name(text, plain = false) { if (this.said === text && this.word) return; this.said = text; this.rank = !plain; this.word?.el.remove(); this.word = new Word(text, { face: 'small', size: 21, seed: text.length + 2, worn: 0.25, left: true, width: this.ui.vw / 2 - BAG - (this.ui.who?.growth?.owed ? 78 : 20) }); this.word.set(1, plain ? 0.8 : 1.2); this.bar.append(this.word.el); }

  step(dt) {
    const { ui } = this, { who } = ui, g = who?.growth, here = this.here; if (!g) return;
    // ---- under his thumb
    const ids = [...g.actives.slice(0, ACTIVES), ...(who.bears ? [who.bears] : [])], key = ids.map((id) => id + g.cards.get(id)).join() + grid.k; if (key !== this.key) { this.key = key; this.lay(ids); }
    this.v += ((here && ids.length && !ui.quick.column ? 1 : 0) - this.v) * Math.min(1, dt * 9); this.row.style.opacity = this.v.toFixed(2);
    if (this.v > 0.02) for (const p of this.all) { const left = g.cards.has(p.id) ? g.left(p.id) : 0; if (!left && p.left) { p.flash = 1; ui.sound('ui_tick', { gain: 0.5, rate: 1.3 }); } p.left = left; p.flash = Math.max(0, p.flash - dt * 1.8); p.no = Math.max(0, p.no - dt * 4); this.draw(p); }
    // ---- what the bar says
    const full = g.level !== this.level ? 1 : g.full; this.full += (full - this.full) * Math.min(1, dt * 7); if (g.level !== this.level && (this.full > 0.985 || g.level < this.level)) { this.level = g.level; this.full = 0; }
    if (here) this.shown = Math.max(0, this.shown - dt); if (!this.shown) this.rank = null; const b = here ? clamp(this.shown / 0.5) : 0; this.b = (this.b || 0) + (b - (this.b || 0)) * Math.min(1, dt * 10);
    this.bar.style.opacity = this.b.toFixed(2); if (this.b > 0.01) this.fill();
    // ---- a level is owed
    const owed = here && g.owed > 0; if (owed && !this.was) { this.fresh = 1; this.badge(g.owed); this.name(ui.texts.LEVEL.up); this.shown = 4; } else if (owed && this.count !== g.owed) this.badge(g.owed); this.was = g.owed > 0; this.fresh = Math.max(0, this.fresh - dt * 0.6);
    this.up += ((owed ? 1 : 0) - this.up) * Math.min(1, dt * 8); const m = this.mark.style; m.opacity = this.up.toFixed(2); m.setProperty('--k', (this.up * (0.62 + 0.3 * Math.sin(ui.clock.t * 1.7))).toFixed(3)); m.transform = ui.still || !this.fresh ? '' : `scale(${(1 + 0.35 * this.fresh ** 2).toFixed(3)})`;
    const { lefty } = ui; this.bar.style[lefty ? 'right' : 'left'] = `calc(${Math.round(20 + 58 * this.up)}px + var(--${lefty ? 'r' : 'l'}))`;
  }

  fill() {
    const s = this.strip || (this.strip = new Sheet(BAR, 5)); if (!s.canvas.isConnected) this.bar.prepend(s.canvas); const n = Math.round(clamp(this.full) * (BAR - 2)); if (this.drawn === n) return; this.drawn = n;
    for (let y = 0, i = 0; y < 5; y++) for (let x = 0; x < BAR; x++, i++) { const edge = !y || y === 4 || !x || x === BAR - 1; s.px[i] = edge ? 0xd00c0b0b : x <= n ? COLD[y === 1 || x === n ? 3 : 2] : 0xb0211c18; } s.put();
  }
  badge(n) {
    this.count = n; const s = this.sign || (this.sign = new Sign('level', 40)); if (!s.canvas.isConnected) this.mark.append(s.canvas); this.mark.setAttribute('aria-label', this.ui.texts.LEVEL.up); s.set(1.1);
    this.many?.el.remove(); this.many = null; if (n > 1) { this.many = new Word(String(n), { face: 'small', size: 21, worn: 0.1 }); this.many.set(1, 1.3); this.many.el.classList.add('at'); this.many.el.style.cssText = 'left:100%;bottom:-5px;margin-left:-5px'; this.mark.append(this.many.el); }
  }

  // ---- the shortcuts
  lay(ids) {
    for (const p of this.all) p.s.canvas.remove(); this.all = ids.map((id, i) => { const s = new Sheet(R * 2, R * 2), p = { id, i, s, left: 0, flash: 1, no: 0, was: '' }; const [a, b] = this.steps(i); s.canvas.style.cssText += `;position:absolute;${this.ui.lefty ? 'left' : 'right'}:${a}px;bottom:${b}px`; this.row.append(s.canvas); (BORNE[id] ? image(`${this.ui.base}ui/plate_${BORNE[id]}.webp`) : artOf(this.ui, id)).then((img) => { if (img) { p.ink = inks(img, R * 2, R * 2, 3, BORNE[id] ? 0.42 : 0.35); p.was = ''; } }); return p; });
  }
  draw(p) {
    const n = R * 2, up = Math.round((1 - p.left) * n), key = `${up} ${Math.round(p.flash * 10)} ${Math.round(p.no * 6)} ${!!p.ink}`; if (key === p.was) return; p.was = key; const { px } = p.s, c = R - 0.5, [T, B] = p.ink || []; p.s.canvas.style.transform = p.no ? `translateX(${(Math.sin(p.no * 18) * 3).toFixed(1)}px)` : '';
    for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
      const d = Math.hypot(x - c, y - c); if (d > R) { px[i] = 0; continue; } const lit = n - y <= up; if (d > R - 1) { px[i] = 0xff0d0c0c; continue; }
      if (d > R - 2.6) { px[i] = COLD[lit ? 3 : 1]; continue; } if (d > R - 4) { px[i] = 0xff0d0c0c; continue; }
      const v = level(x, y, clamp((T ? T[i] : 60) * (lit ? 1.25 + p.flash : 0.4), 0, 255) | 0); px[i] = (lit && B && B[i] > 120 ? BLOOD : COLD)[v] || 0xff0d0c0c;
      if (p.left && y === n - up && d < R - 4) px[i] = COLD[2];
    } p.s.put();
  }
  where(id) { return this.spot(Math.max(0, this.all.findIndex((p) => p.id === id))); }
  // From the lowest one: css px to the left, and up. One over the other, or two by two on a phone that lies on its side.
  steps(i) { return this.ui.flat ? [(i % 2) * STEP, ((i / 2) | 0) * STEP] : [0, i * STEP]; }
  // Where the middle of one is, in css px.
  spot(i) { const { ui } = this, r = R * grid.dot, [a, b] = this.steps(i); return { x: ui.hand(ui.vw - ui.far - 12 - r - a), y: ui.vh - ui.safe.b - this.low - r - b }; }

  touch(x, y) {
    x /= glass.zoom; y /= glass.zoom;
    const { ui } = this, { who } = ui, g = who?.growth; if (!this.here) return false;
    if (g.owed > 0 && (ui.lefty ? x > ui.vw - ui.safe.r - 90 : x < ui.safe.l + 90) && y < ui.safe.t + 88) { ui.buzz(9); if (who.sealed) ui.whisper(ui.texts.UI.near, { dur: 1.6 }); else { this.shown = 0; ui.cards(); } return true; }
    for (const p of this.all) { const s = this.spot(p.i); if (Math.hypot(x - s.x, y - s.y) > ZONE) continue; if (who.power(p.id)) { p.flash = 1; ui.buzz(14); } else { p.no = 1; ui.buzz([6, 30, 6]); } return true; }
    return false;
  }
  // How high the lowest one is. When there are several of them, the corner is for what they say (chat.js).
  get low() { return Math.max(this.ui.vh * 0.09, this.ui.chat?.foot || 0); }
  refit() { if (this.dpr !== grid.dpr) { this.dpr = grid.dpr; this.strip?.canvas.remove(); this.sign?.canvas.remove(); this.many?.el.remove(); this.word?.el.remove(); this.strip = this.sign = this.many = this.word = null; this.drawn = this.count = -1; this.said = ''; } this.sides(); this.row.style.bottom = `${this.low + this.ui.safe.b}px`; this.key = ''; this.row.style.width = R * 2 * grid.dot + 'px'; }
}
