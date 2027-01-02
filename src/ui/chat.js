import { glass, shown, xOf, yOf } from '../core/glass.js';
import { named } from '../game/hidden.js';
import { KEPT, MOST, lasts, tidy } from '../net/talk.js';

// What they say to each other, when there are several of them. Alone, nothing of this is there.
//   A small mark in the corner, under the thumb that draws. A line that begins there is still a blow: only a short touch is for it.
//   The keyboard of the phone comes up with one line to write on, and what has been said before stands beside it, each with the name of whoever said it.
//   Sent, it hangs for a few seconds over the head of whoever wrote it, on every phone. Nothing waits meanwhile: the night goes on.
//   A touch on what somebody else has said: he can be reported, or not be read any more. It is undone from the same place.
//   The keyboard goes down (its own button, the cross, or it is sent), and all of it goes with it.
const ZONE = 58, SHORT = 350, SHAKE = 18, FOOT = 66;                              // css px of the corner; ms and css px of a short touch; css px the corner takes from what stands above it (powers.js)
const HEAD = 2.05, FALLEN = 0.5, NEAR = 10, LATE = 900, KEYS = 120, SHUT = 60;   // metres: over a man, over one who lies there; css px between a head and its words; ms after which the keyboard must have been seen; css px: it is up, it is down
const svg = (d, s) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${d}"/></svg>`;
const BUBBLE = 'M4 5h16v11h-9l-4.5 4v-4H4zM8 9h8M8 12h5', CROSS = 'M6 6l12 12M18 6L6 18', clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const make = (tag, cls, text = '') => { const e = document.createElement(tag); e.className = cls; if (text) e.textContent = text; return e; };

export class Chat {
  constructor(ui, party) {
    this.ui = ui; this.party = party; this.words = ui.texts.PARTY; this.log = []; this.code = null; this.draft = ''; this.heads = new Map(); this.on = false; this.v = 0; this.open = null; this.off = []; this.mute = new Set();          // mute: those of this party who have no name, by their place in the link
    const b = (this.button = make('button', 'chat9')); b.type = 'button'; b.innerHTML = svg(BUBBLE, 27); b.style.display = 'none'; b.addEventListener('click', () => this.writes()); ui.root.insertBefore(b, ui.turn);
  }
  // A phone only shows its keyboard in the very moment of a touch: the game hears it a frame too late, so this listens to the glass itself.
  listens(el) {
    if (this.glass === el || !el) return; for (const f of this.off) f(); this.off.length = 0; this.glass = el; let from = null;
    const on = (n, f) => { el.addEventListener(n, f); this.off.push(() => el.removeEventListener(n, f)); }, down = (x, y, t, id) => { from = this.touch(x, y) ? { x, y, t, id } : null; }, up = (x, y, t, id) => { const a = from; if (!a || a.id !== id) return; from = null; if (t - a.t < SHORT && Math.hypot(x - a.x, y - a.y) < SHAKE) this.writes(); };
    on('touchstart', (e) => { const p = e.changedTouches[0]; down(p.clientX, p.clientY, e.timeStamp, p.identifier); }); on('touchend', (e) => { for (const p of e.changedTouches) up(xOf(p), yOf(p), e.timeStamp, p.identifier); }); on('touchcancel', () => { from = null; });
    on('pointerdown', (e) => { if (e.pointerType === 'mouse' && !e.button) down(e.clientX, e.clientY, e.timeStamp, 'mouse'); }); on('click', (e) => { if (from?.id === 'mouse') up(xOf(e), yOf(e), e.timeStamp, 'mouse'); });
  }
  // Is this place on the glass its own? The game asks too, so that the same touch does nothing else.
  touch(x, y) { const { ui } = this; x /= glass.zoom; y /= glass.zoom; return this.on && !this.open && ui.hand(x) > ui.vw - ui.far - ZONE && y > ui.vh - ui.safe.b - ZONE; }
  get foot() { return this.on ? FOOT : 0; }

  // ---- what has been said ---------------------------------------------------------------------------------------------
  hears(seat, { t, n }) {
    if (this.code !== this.party.code) { this.code = this.party.code; this.log.length = 0; } const own = seat === this.party.me, m = { seat, own, text: t, n, id: this.party.seats[seat], name: n || this.words.seats[seat] };
    this.log.push(m); if (this.log.length > KEPT) this.log.shift(); this.open?.adds(m); if (this.hides(m)) return; this.over(seat, t); if (!own) this.ui.sound('ui_tick', { gain: 0.3, rate: 0.8 });
  }
  hides(m) { return !m.own && (this.mute.has(m.id) || !!this.ui.hidden?.has(named(m.n))); }
  hide(m, on) { if (on) this.mute.add(m.id); else this.mute.delete(m.id); this.ui.hidden?.set(named(m.n), on); if (on) this.drops(m.seat); this.open?.again(); }
  over(seat, text) { this.heads.get(seat)?.el.remove(); const el = make('p', 'said9', text), T = lasts(text); el.setAttribute('role', 'status'); el.style.visibility = 'hidden'; this.ui.root.insertBefore(el, this.button); this.heads.set(seat, { el, T, left: T }); }
  drops(seat) { this.heads.get(seat)?.el.remove(); this.heads.delete(seat); }

  // ---- while one plays --------------------------------------------------------------------------------------------------
  frame(net, dt) {
    const { ui, button } = this, { run, input } = net.ctx, there = net.busy, quiet = !!ui.screen || run.state !== 'place'; this.listens(input?.el);
    if (this.open && (!there || ui.screen)) this.open.shut(); const on = there && !quiet; if (on !== this.on) { this.on = on; button.setAttribute('aria-label', this.words.chat); ui.powers.refit(); }
    this.v += ((on && !this.open ? 1 : 0) - this.v) * Math.min(1, dt * 9); button.style.display = this.v > 0.02 ? '' : 'none'; button.style.opacity = this.v.toFixed(2); button.classList.toggle('left', ui.lefty); this.open?.lays(); this.places(net, dt, quiet);
  }
  // Over each head, and never outside of the glass: whoever is out of the picture is heard from the side where he is. Two of them who stand together: the farther one speaks above the other.
  places(net, dt, quiet) {
    const { ui } = this, { stage, hero } = net.ctx, low = this.open ? this.open.top : ui.vh - ui.safe.b, all = [];
    for (const [seat, h] of this.heads) {
      const own = seat === net.seat, who = own ? hero : net.ally(seat); if (!who) { this.drops(seat); continue; }
      const shown = !quiet && (own ? !!hero.body : who.here && !who.waking); h.el.style.visibility = shown ? '' : 'hidden'; if (!shown) { if (!own && !who.here && !quiet) { this.news = true; this.drops(seat); } continue; }          // he is somewhere else: it can be read in the list
      if ((h.left -= dt) <= 0) { this.drops(seat); continue; } const p = shown(stage.toScreen({ x: who.x, y: who.alive ? HEAD : FALLEN, z: who.z })), w = h.el.offsetWidth, tall = h.el.offsetHeight, side = p.x < 0 || p.x > ui.vw || p.y < 0 || p.y > ui.vh ? 46 : 8;
      h.el.style.opacity = Math.min(1, (h.T - h.left) / 0.18, h.left / 0.6).toFixed(2); all.push({ h, w, tall, y0: p.y, x: clamp(p.x, ui.safe.l + side + w / 2, ui.vw - ui.safe.r - side - w / 2), y: clamp(p.y - (who.alive ? NEAR : 76), ui.safe.t + side + tall, low - 8) });
    }
    all.sort((a, b) => b.y0 - a.y0).forEach((a, i) => { for (const b of all.slice(0, i)) if (Math.abs(a.x - b.x) < (a.w + b.w) / 2 + 6 && a.y > b.y - b.tall - 4 && a.y - a.tall < b.y + 4) a.y = Math.max(ui.safe.t + a.tall, b.y - b.tall - 6); a.h.el.style.transform = `translate(${(a.x - a.w / 2).toFixed(1)}px,${(a.y - a.tall).toFixed(1)}px)`; });
    if (!this.open) this.button.classList.toggle('news', !!this.news);
  }
  // There is nobody left, or it is over.
  ends() { this.open?.shut(); for (const seat of [...this.heads.keys()]) this.drops(seat); this.on = false; this.v = 0; this.button.style.display = 'none'; this.ui.powers.refit(); }

  // ---- while one writes -------------------------------------------------------------------------------------------------
  writes() { if (this.open || !this.on) return; this.news = false; this.ui.buzz(7); this.open = new Writing(this); }
}

class Writing {
  constructor(chat) {
    const { ui, words } = chat, vk = navigator.virtualKeyboard, f = (this.field = make('input', '')), bar = (this.bar = make('form', 'write9')), list = (this.list = make('div', 'heard9')); this.chat = chat; this.ui = ui; this.born = performance.now(); this.tall = ui.root.clientHeight; this.wide = ui.root.clientWidth; this.most = 0; this.over = false; this.turned = false; this.top = ui.vh;
    f.type = 'text'; f.maxLength = MOST; f.value = chat.draft; f.placeholder = words.chat; f.enterKeyHint = 'send'; f.autocomplete = 'off'; f.setAttribute('autocapitalize', 'sentences'); f.setAttribute('aria-label', words.chat);
    for (const el of [f, list]) for (const n of ['touchstart', 'touchmove', 'pointerdown', 'pointerup', 'selectstart', 'contextmenu']) el.addEventListener(n, (e) => e.stopPropagation(), { passive: true });          // the interface refuses the touches of the browser (ui.listen), and with them the keyboard and the scrolling
    for (const n of ['keydown', 'keyup']) f.addEventListener(n, (e) => { e.stopPropagation(); if (n === 'keydown' && e.key === 'Escape') this.shut(); }); f.addEventListener('input', () => { chat.draft = f.value; }); f.addEventListener('blur', () => this.shut());
    const x = make('button', 'x9'), go = make('button', 'go9', words.send); x.type = go.type = 'button'; x.innerHTML = svg(CROSS, 24); x.setAttribute('aria-label', words.closes); ui.tap(x, () => this.shut()); ui.tap(go, () => this.sends()); this.seen = []; list.addEventListener('mousedown', (e) => e.preventDefault()); bar.addEventListener('mousedown', (e) => { if (e.target !== f) e.preventDefault(); }); bar.addEventListener('submit', (e) => { e.preventDefault(); this.sends(); });
    bar.append(x, f, go); list.setAttribute('role', 'log'); list.classList.toggle('right', ui.lefty); ui.root.insertBefore(list, ui.turn); ui.root.insertBefore(bar, ui.turn); if (chat.code === chat.party.code) for (const m of chat.log) this.adds(m);
    if (vk && (document.fullscreenElement || matchMedia('(display-mode: fullscreen)').matches)) { this.vk = vk; vk.overlaysContent = true; }          // a page that fills the whole glass is not told how much of it the keyboard takes, unless it asks
    f.focus({ preventScroll: true }); this.lays();
  }
  adds(m) { const { list } = this, b = make('div', m.own ? 'own' : ''), q = { m, b, on: false, said: '' }; this.seen.push(q); if (!m.own) b.addEventListener('click', () => { q.on = !q.on; q.said = ''; this.draws(q); }); this.draws(q); list.append(b); list.scrollTop = list.scrollHeight; }
  again() { for (const q of this.seen) this.draws(q); }
  draws(q) {
    const { chat } = this, { m, b } = q, W = chat.words, hid = chat.hides(m); b.classList.toggle('hid', hid); b.replaceChildren(make('b', '', m.name), make('p', '', hid ? W.hidden : m.text)); if (q.said) b.append(make('em', '', q.said)); if (!q.on) return;
    const row = make('nav', ''), does = (text, fn) => { const k = make('button', '', text); k.type = 'button'; k.addEventListener('click', (e) => { e.stopPropagation(); this.ui.buzz(7); q.on = false; fn(); }); row.append(k); };
    if (!m.told) does(W.report, async () => { q.said = W.reporting; this.draws(q); m.told = !!(await this.ui.cloud?.reports({ kind: 'chat', name: m.name, text: m.text })); q.said = m.told ? W.reported : W.unsent; this.draws(q); });
    does(hid ? W.shows : W.block, () => chat.hide(m, !hid)); b.append(row); if (this.seen.at(-1) === q) this.list.scrollTop = this.list.scrollHeight;
  }
  // Just above the keyboard, wherever it is. Some phones make the page smaller, others lay the keyboard over it.
  lays() {
    if (this.over) return; const { ui, bar, list } = this, W = ui.root.clientWidth, H = ui.root.clientHeight, vv = window.visualViewport, { zoom } = glass; if (W !== this.wide) { this.wide = W; this.tall = H; this.most = 0; this.turned = true; }
    const from = vv ? vv.offsetTop / zoom : 0, seen = vv ? H - (vv.offsetTop + vv.height) / zoom : 0; let under = Math.max(0, seen, (this.vk?.boundingRect?.height || 0) / zoom); const up = under + Math.max(0, this.tall - H);
    if (up > this.most) this.most = up; else if (this.most > KEYS && up < SHUT) { this.shut(); return; }                                       // the button of the phone has put it away
    if (this.most < KEYS && !this.turned && performance.now() - this.born > LATE && matchMedia('(pointer:coarse)').matches) under = Math.round(H * 0.46);          // it is there, and this phone says nothing of it
    this.top = H - under - (under > 0 ? 0 : ui.safe.b) - bar.offsetHeight; bar.style.top = `${this.top}px`; const high = from + ui.safe.t + (ui.flat ? 8 : 78), was = list.style.maxHeight; list.style.bottom = `${H - this.top + 8}px`; list.style.maxHeight = `${Math.max(40, this.top - 8 - high)}px`; if (was !== list.style.maxHeight) list.scrollTop = list.scrollHeight;
  }
  sends() { const t = tidy(this.field.value), { chat } = this; this.field.value = chat.draft = ''; if (t) { chat.party.talks(t, this.ui.profile?.p.name); this.ui.sound('ui_tick', { gain: 0.4 }); } this.shut(); }
  shut() { if (this.over) return; this.over = true; this.chat.open = null; this.field.blur(); this.bar.remove(); this.list.remove(); if (this.vk) this.vk.overlaysContent = false; window.scrollTo?.(0, 0); }
}
