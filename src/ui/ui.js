import { injectStyle } from './style.js';
import { setGrid, grid, Sheet, print, image } from './press.js';
import { Clock, ease } from './clock.js';
import { Word } from './word.js';
import { Say } from './say.js';
import { Thumb } from './thumb.js';
import { title } from './title.js';
import { page, pageResult } from './abyss.js';
import { death } from './death.js';
import { ending } from './ending.js';
import { hold } from './pause.js';
import { Bag } from './bag.js';
import { pack } from './pack.js';
import { load } from './prints.js';
import { take } from './take.js';
import { joins } from './join.js';
import { Scene } from './scene.js';
import { trade } from './trade.js';
import { unveils } from './unveil.js';
import { book } from './book.js';
import { gate } from './gate.js';
import { honours } from './honour.js';
import { vision } from './vision.js';
import { dip } from './dip.js';
import { meet } from './meet.js';
import { coins } from './purse.js';
import { Stone } from './stone.js';
import { grace } from './grace.js';
import { hint } from './hint.js';
import { tale } from './tale.js';
import { cards } from './cards.js';
import { Powers } from './powers.js';
import { Quick } from './quick.js';
import { signs } from './signs.js';
import { POOR } from '../data/weapons.js';

// The plates that are fetched before anybody needs them: what one meets first. The others come when they are found.
const SOON = new Set(['epee', 'dague', 'lance', 'hache', 'courte', 'coutelas', 'casque', 'clou', 'corde', 'dent', 'meche', 'aiguille', 'fiole', 'main', 'cendre', 'cloche', 'alliance', 'bague']);

// The interface: sentences, plates, choices. During play there is nothing on the screen.
//
//   await ui.gate()                                  before her, the first time: his account, or not (gate.js)
//   await ui.title({open, ready})                     the Lady. ready: a promise; she waits, her eyes shut, until it is kept.  ui.party?.mount(el): who else is there
//   await ui.tale(again)                              what happened, before every life: words, one paragraph after the other, and a way to skip them. again: he knows it, and this is somebody else
//   ui.vapour                                         what both of them are printed with: vapour.js
//   ui.progress = 0..1                                what has been loaded: the ring behind her head fills with it
//   ui.whisper(text, {dur, where})                    where: 'low' (default), 'mid', 'high'
//   ui.hint('move'|'strike'|'dodge'|'heavy'|null)
//   await ui.take({items, from, to, finds, keep, leave})   what he has found, large: a touch and it is his, a stroke upwards and it is thrown away: take.js
//   ui.coins(n, {x, y})                               coins, from there into his purse: purse.js
//   await ui.page({ sign }) -> bool,  await ui.pageResult('won'|'lost'|'spent'|'refused', { sign, known })   (abyss.js)
//   await ui.death({places, kills})                   resolves at the tap on "Again".  ui.gone(): his body is no longer there
//   await ui.ending({depth}) -> 'look' | 'turn'
//   await ui.cards()                                  a level is owed: three cards, he takes one: cards.js
//   ui.powers     what he learns, the mark of a level, and the cards he uses with his thumb: powers.js
//   ui.quick      what he can use at once, in the corner: quick.js
//   ui.pause      true while the interface holds the game (pause, phone on its side)
//   ui.looks()    what he carries: pack.js.  ui.hold()  the pause.  ui.busy: a screen is open.  ui.settings, ui.onSetting(key, value), ui.buzz(ms)
export class UI {
  constructor(root, { texts, audio = null, base = 'assets/', settings = null, onSetting = null } = {}) {
    this.texts = texts; this.audio = audio; this.base = base; this.onSetting = onSetting;
    this.host = root || document.body; this.clock = new Clock(); this.ease = ease;
    this.still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.values = { sound: true, vibration: true, ...(settings || {}) };
    injectStyle(); setGrid();
    const el = (this.root = document.createElement('div')); el.className = 'veil'; el.lang = texts?.tongue || 'en'; this.host.append(el);
    this.screen = null; this.started = false; this.held = false; this.progress = 0; this.thumbs = [];
    this.fonts = this.loadFonts(); this.measure();
    signs(this.base); this.makeTurn(); this.makePeek(); this.quick = new Quick(this); this.powers = new Powers(this); this.listen();
    if (this.audio && 'on' in this.audio) this.audio.on = this.values.sound;
  }

  // ---- state shared with the game
  get busy() { return !!this.screen; }
  get pause() { return this.held || this.turned; }
  get turned() { return this.sideways && this.sideways.matches; }
  get settings() { return this.values; }
  set settings(v) { Object.assign(this.values, v || {}); if (this.audio && 'on' in this.audio) this.audio.on = this.values.sound; }
  setSetting(key, value) { this.values[key] = value; if (key === 'sound' && this.audio && 'on' in this.audio) this.audio.on = value; this.onSetting?.(key, value); }
  // The other language, from now on. Whoever shows something writes it again by himself.
  speaks(id) { this.texts.speak(id); this.names(); this.setSetting('tongue', id); }
  names() { const { tongue, UI: T } = this.texts; this.root.lang = document.documentElement.lang = tongue; this.told.textContent = T.rotate; }
  buzz(p = 8) { if (!this.values.vibration) return; try { navigator.vibrate?.(p); } catch { /* not allowed yet */ } }
  sound(name, o) { try { this.audio?.play?.(name, o); } catch (e) { console.warn(e); } }

  // ---- screens
  gate() { return this.guard(gate(this), undefined); }
  title(o) { return this.guard(title(this, o), undefined).then(() => this.warm()); }
  tale(again) { return this.guard(tale(this, again), undefined); }
  take(o) { return this.guard(take(this, o), null); }
  // The last piece of something: join.js.
  joins(o) { return this.guard(joins(this, o), null); }
  trade(o) { return this.guard(trade(this, o), null); }
  // What he puts into the black: dip.js.
  dip(o) { return this.guard(dip(this, o), null); }
  // What he sees when he comes in: vision.js.
  // The grimoire, over whatever is open: book.js. profile: whose (src/game/profile.js).
  book(o) { return Promise.resolve(book(this, o)).catch((e) => { console.error('[ui]', e); }); }
  honours(id) { try { honours(this, id); } catch (e) { console.error('[ui]', e); } }
  unveils(o) { return this.guard(unveils(this, o), null); }
  vision(o) { return this.guard(vision(this, o), null); }
  // Whoever one comes across: meet.js.
  meet(o) { return this.guard(meet(this, o), null); }
  // The painting of somebody who is not far away: it is there when he is met.
  brings(id) { return Scene.brings(this, id).catch(() => null); }
  coins(n, at) { try { coins(this, n, at); } catch (e) { console.error('[ui]', e); this.falling?.done(); } }
  page(o) { return this.guard(page(this, o), false); }
  pageResult(key, o) { return this.guard(pageResult(this, key, o), null); }
  death(o) { return this.guard(death(this, o), undefined); }
  gone() { this.screen?.gone?.(); }
  ending(o) { return this.guard(ending(this, o), 'turn'); }
  // A level: one short light on him, there where he stands on the screen.
  graces(at) { try { return grace(this, at.x, at.y); } catch (e) { console.error('[ui]', e); return false; } }
  hint(key, at) { hint(this, key, at); }
  cards() { return this.guard(cards(this), []); }
  // What he carries, if there is somebody to look at. The pause, when the phone is put away in the middle of something.
  looks() { return this.held ? undefined : this.who?.here ? this.pack() : this.hold(); }
  pack(o) { return this.guard(pack(this, o), null); }
  hold() { return this.held ? undefined : hold(this); }

  // The night is there: what is left on the glass goes by itself.
  reveal(dur = 1.1) { const el = this.screen; if (el) this.clock.run(dur, (k) => { el.style.opacity = 1 - ease.smooth(k); }).then(() => { if (this.screen === el) this.close(el); }); }

  // A broken screen must never stop the game: it closes, and gives the quiet answer.
  guard(p, quiet) { return Promise.resolve(p).catch((e) => { console.error('[ui]', e); this.close(); return quiet; }); }

  open(name, cls = '') {
    this.close(); this.whisper(null); this.hint(null); this.noted?.();
    const el = document.createElement('div'); el.className = `screen ${name} ${cls}`; this.root.insertBefore(el, this.turn); this.screen = el; el.dataset.name = name;
    el.addEventListener('pointerdown', (e) => { if (e.isPrimary !== false && !el.quiet?.(e)) this.touch(e.clientX, e.clientY); });
    this.peek.style.display = 'none';
    return el;
  }
  close(el = this.screen) {
    if (!el) return; el.remove(); el.onclose?.();
    if (this.screen === el) { this.screen = null; this.peek.style.display = this.started ? '' : 'none'; }
  }

  // ---- hands

  // Answers in the picture of the touch; acts when the finger leaves, if it is still there. fast: acts at the touch.
  tap(el, fn, { word = null, fast = false, sound = 'ui_tick', after = 0 } = {}) {
    const t0 = performance.now(); let id = null, x0 = 0, y0 = 0;
    const inside = (e) => { if (Math.hypot(e.clientX - x0, e.clientY - y0) < 16) return true; const r = el.getBoundingClientRect(), m = 26; return e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m; };
    const lit = (on) => { if (word) { word.set(word.ink, on ? 1.5 : 1); word.el.style.transform = on ? `translate(${grid.dot}px,${grid.dot * 2}px)` : ''; } el.onlit?.(on); };
    el.addEventListener('pointerdown', (e) => {
      if (performance.now() - t0 < after * 1000 || (e.pointerType === 'mouse' && e.button)) return;
      id = e.pointerId; x0 = e.clientX; y0 = e.clientY; lit(true); if (sound) this.sound(sound, { gain: 0.8 }); this.buzz(7);
      try { el.setPointerCapture(id); } catch { /* gone */ }
      if (fast) { id = null; fn(e); }
    });
    el.addEventListener('pointermove', (e) => { if (e.pointerId === id && !inside(e)) { id = null; lit(false); } });
    el.addEventListener('pointerup', (e) => { if (e.pointerId !== id) return; id = null; lit(false); if (inside(e)) fn(e); });
    el.addEventListener('pointercancel', (e) => { if (e.pointerId === id) { id = null; lit(false); } });
    el.addEventListener('click', (e) => { if (e.detail === 0 && performance.now() - t0 >= after * 1000) { if (sound) this.sound(sound, { gain: 0.8 }); fn(e); } }); // keyboard, screen readers
    return el;
  }

  // A choice: a word in blackletter that can be pressed. Without fn it is only the word: something larger listens under it.
  choice(text, fn, { face = 'big', size = 43, seed = 3, cursor = false, ...o } = {}) {
    const b = document.createElement(fn ? 'button' : 'div'); b.className = 'choice'; if (fn) { b.type = 'button'; b.setAttribute('aria-label', text); } else { b.setAttribute('aria-hidden', 'true'); b.style.pointerEvents = 'none'; }
    const word = new Word(text, { face, size, seed, width: this.vw - 40, worn: 0.45 }); b.append(word.el); b.word = word;
    b.says = (t) => { word.text = t; word.build(); if (fn) b.setAttribute('aria-label', t); };
    if (cursor) { const c = new Word('>', { face, size, seed: 8, worn: 0.2 }), s = document.createElement('span'); s.className = 'cur'; s.append(c.el); b.append(s); b.cursor = c; }
    if (fn) this.tap(b, fn, { word, ...o });
    return b;
  }

  // Two answers, one mark in front: it jumps to the one that is pressed.
  pair(a, b) { for (const x of [a, b]) x.addEventListener('pointerdown', () => this.mark(a, x)); }
  mark(a, to) { const s = a.cursor.el.parentElement; if (to && s.parentElement !== to) to.append(s); return s; }

  // The thumb leaves its print on the paper for a moment.
  touch(x, y) {
    let t = this.thumbs.find((q) => !q.busy); if (!t) { if (this.thumbs.length > 3) return; t = new Thumb(); this.thumbs.push(t); }
    t.busy = true; this.screen?.append(t.el); t.at(x, y, 1).set(1, 0.42);
    this.clock.run(0.5, (k) => t.set(1 - k * 0.9, 0.42 * (1 - k * 0.6))).then(() => { t.busy = false; t.el.remove(); });
  }

  // ---- one line, low on the screen: comes like ink, goes like breath

  whisper(text, { dur = 2.6, where = 'low' } = {}) {
    const old = this.line; this.line = null;
    if (old) { old.run?.stop(); const from = old.say.v; this.clock.run(0.22, (k) => old.say.fade(Math.max(k, 1 - from))).then(() => old.say.el.remove()); }
    if (!text) return; this.noted?.();
    const say = new Say(text, 'gothic whisper'), me = { say }; this.line = me; this.root.insertBefore(say.el, this.turn);
    const h = this.vh, y = where === 'high' ? 0.16 : where === 'mid' ? 0.6 : 0.8;
    say.el.style[where === 'high' ? 'top' : 'bottom'] = where === 'high' ? `calc(${Math.round(h * y)}px + var(--t))` : `calc(${Math.round(h * (1 - y))}px + var(--b))`;
    say.el.setAttribute('role', 'status');
    const come = 0.28 + 0.045 * say.words.length;
    me.run = this.clock.add((dt, t) => {
      if (this.line !== me) return false;
      if (t < come) say.set(t / come); else if (t < come + dur) { if (say.v < 1) say.set(1); } else { const k = (t - come - dur) / 0.9; if (k >= 1) { say.el.remove(); if (this.line === me) this.line = null; return false; } say.fade(k); }
    });
    me.run.stop = me.run;
  }

  // Something has been opened on him: what it is and what it costs him, there where his bag hangs, because that is where he will take care of it.
  wounded(o) {
    const w = this.texts.WOUNDS?.[o.part], T = 3.4; if (!w) return; this.sore?.remove(); const el = (this.sore = document.createElement('div')), name = new Word(w.name, { face: 'small', size: 31, seed: w.name.length, worn: 0.3, red: true }), say = new Say(w.effect);
    el.className = 'at sore'; el.setAttribute('role', 'status'); el.append(name.el, say.el); this.root.insertBefore(el, this.turn);
    this.clock.run(T, (k) => { const t = k * T; name.set(Math.min(1, t / 0.25), 1.3); say.set(Math.min(1, (t - 0.15) / 0.45)); el.style.opacity = this.screen ? 0 : Math.min(1, (T - t) / 0.7); }).then(() => { el.remove(); if (this.sore === el) this.sore = null; });
  }

  // ---- plumbing

  // While one walks, the plates arrive one by one: no hand will open on an empty frame.
  warm() {
    if (this.warmed) return; this.warmed = true; const { WEAPONS = {}, RELICS = {} } = this.texts, list = ['frame', ...['page', ...Object.keys(WEAPONS).filter((id) => !POOR.includes(id) && SOON.has(id)), ...Object.keys(RELICS).filter((id) => SOON.has(id))].map((id) => 'plate_' + id)];
    const next = () => { const f = list.shift(); if (f) image(`${this.base}ui/${f}.webp`).then(() => setTimeout(next, 150)); }; setTimeout(() => load(this.base + 'ui/').catch(() => {}).then(next), 2500);
  }

  measure() {
    const r = this.root?.getBoundingClientRect(); this.vw = (r && r.width) || innerWidth || 390; this.vh = (r && r.height) || innerHeight || 844;
    if (!this.probe) { this.probe = document.createElement('i'); this.probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;padding:var(--t) var(--r) var(--b) var(--l)'; this.root.append(this.probe); }
    const c = getComputedStyle(this.probe), n = (v) => parseFloat(v) || 0; this.safe = { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) };
  }
  loadFonts() {
    if (typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve();
    const f = (n, file, o) => { const x = new FontFace(n, `url(${this.base}fonts/${file}.woff2)`, o); document.fonts.add(x); return x.load().catch(() => null); };
    this.letters = Promise.all([f('Veil24', 'veil-24'), f('Veil12', 'veil-12')]);
    return Promise.all([this.letters, f('VeilText', 'veil-text'), f('VeilText', 'veil-text-italic', { style: 'italic' }), f('VeilText', 'veil-num', { unicodeRange: 'U+30-39' })]);          // the figures of the old one read as letters
  }
  listen() {
    let id = 0;
    this.onresize = () => { cancelAnimationFrame(id); id = requestAnimationFrame(() => { const w = this.vw, h = this.vh; setGrid(); this.measure(); if (Math.abs(w - this.vw) > 1 || Math.abs(h - this.vh) > 1) { this.quick.refit(); this.powers.refit(); this.screen?.refit?.(); } }); };
    window.addEventListener('resize', this.onresize);
    this.sideways = matchMedia('(orientation:landscape) and (max-height:520px) and (pointer:coarse)'); this.sideways.addEventListener?.('change', () => this.lie()); this.lie();
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.started && !this.busy) this.hold(); });
    // A keyboard does what a thumb does: Enter or Space answers, arrows choose, Escape leaves.
    this.onkey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey) return; const el = this.screen;
      if (!el) { if (e.code === 'Escape' && this.started) this.looks(); return; }
      const what = { Enter: 'ok', NumpadEnter: 'ok', Space: 'ok', Escape: 'no', ArrowLeft: 'left', ArrowRight: 'right', KeyA: 'left', KeyQ: 'left', KeyD: 'right' }[e.code], act = what && el.keys?.[what]; if (!act) return;
      if (what === 'ok' && el.contains(document.activeElement) && document.activeElement.matches('button')) return; // the browser clicks it
      e.preventDefault(); act();
    };
    window.addEventListener('keydown', this.onkey);
    for (const n of ['contextmenu', 'selectstart', 'dragstart', 'dblclick']) this.root.addEventListener(n, (e) => e.preventDefault());
    for (const n of ['touchstart', 'touchmove']) this.root.addEventListener(n, (e) => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  }
  makeTurn() { const t = (this.turn = document.createElement('div')); t.className = 'turn'; const p = document.createElement('p'); p.textContent = this.texts?.UI?.rotate || ''; this.told = p; t.append(p); this.root.append(t); }
  // The phone lies on its side: so does the stone. It is upright again when the hand is.
  async lie() {
    const t = this.turn; if (!this.turned || t.eye) return; t.eye = true;
    const e = await new Stone(this.base + 'ui/').load().catch(() => null); if (!e) { t.eye = false; return; } // the words will do
    const w = Math.round(Math.min(innerHeight * 1.3, innerWidth * 0.62, 560) / grid.dot), h = Math.round(w * 0.72), s = new Sheet(w, h), box = document.createElement('div'), css = s.canvas.style; e.fit(w);
    e.sink = 1; e.lift = [1, 1, 1]; e.gx = -0.5; e.gy = 0.1; e.light = { x: e.bx - 40 * e.f, y: e.by - 40 * e.f, r: w * 0.55, k: 1.1, low: 0.12 }; e.print(s.px, new Uint32Array(w * h), w, h, 0, Math.round(h * 0.47 - e.by)); s.put();
    box.style.cssText = `position:relative;width:${s.h * s.dot * 0.8}px;height:${s.w * s.dot}px`; css.position = 'absolute'; css.left = css.top = '50%'; css.margin = 0; css.transform = 'translate(-50%,-50%) rotate(90deg)'; box.append(s.canvas); t.prepend(box);
  }

  // His bag hangs at the top of the picture as long as nobody is near. A touch and it opens; what he picks up falls into it. In a fight it is not there: it takes two touches, so that no thumb ever does it by mistake.
  //   ui.hangs(true)   a screen that wants it above itself (its own onbag() answers).   ui.bags(k)   something falls into it
  makePeek() {
    const p = (this.peek = document.createElement('div')), bag = (this.bag = new Bag(this)); p.className = 'peek'; p.style.display = 'none'; p.append(bag.sheet.canvas); this.root.append(p); let seen = -9, v = 0, calm = 0, up = false;
    Object.defineProperties(bag, { x: { get: () => this.vw / 2 }, y: { get: () => this.safe.t + (bag.h * grid.dot) * 0.72 } });
    this.hangs = (on) => { up = on; p.style.display = on || (!this.screen && this.started) ? '' : 'none'; }; this.bags = (k = 1) => bag.bump(k);
    p.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); const t = this.clock.t; if (up) { this.buzz(7); bag.bump(-0.5); this.screen?.onbag?.(); return; }
      if (v > 0.2 && (calm > 0 || t - seen < 2.4)) { seen = -9; this.buzz(7); bag.bump(-0.5); this.looks(); } else seen = t;
    });
    this.clock.add((dt) => {
      const { who } = this, t = this.clock.t; if (up) { v = Math.min(1, v + dt * 6); calm = 1; } else if (this.screen || !this.started) { v = calm = 0; return; }
      else { calm = who?.here && !who.sealed ? calm + dt : 0; const want = calm > 0.6 || t - seen < 2.4 ? 1 : 0; v += (want - v) * Math.min(1, dt * (want > v ? 7 : 5)); }
      p.style.opacity = v.toFixed(2); p.style.visibility = v > 0.02 ? '' : 'hidden'; if (v > 0.02) bag.step(dt, { news: !up && !!who?.waits, hurt: !up && !!who?.wounds?.length });
    });
  }

  // Drives the time by hand (tests, ?still=1).
  step(dt) { this.clock.manual = true; for (let t = dt; t > 1e-6; t -= 1 / 30) this.clock.step(Math.min(t, 1 / 30)); }
  dispose() { window.removeEventListener('resize', this.onresize); window.removeEventListener('keydown', this.onkey); this.root.remove(); }
}
export { Word, Say, Sheet, print, grid };
