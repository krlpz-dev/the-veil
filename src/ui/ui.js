import { LEANS, boxOf, fits, glass, unfolds, xOf, yOf } from '../core/glass.js';
import { injectStyle } from './style.js';
import { setGrid, grid, Sheet, print, image } from './press.js';
import { Clock, ease } from './clock.js';
import { Word } from './word.js';
import { NAMED, Named } from './named.js';
import { Say } from './say.js';
import { Thumb } from './thumb.js';
import { title } from './title.js';
import { page, pageResult } from './abyss.js';
import { ranks } from './daily.js';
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
import { sells } from './sells.js';
import { unveils } from './unveil.js';
import { swaps } from './swap.js';
import { book } from './book.js';
import { gate } from './gate.js';
import { honours } from './honour.js';
import { reads } from './leaf.js';
import { vision } from './vision.js';
import { dip } from './dip.js';
import { meet } from './meet.js';
import { coins } from './purse.js';
import { grace } from './grace.js';
import { hint } from './hint.js';
import { points } from './arrow.js';
import { graces } from './graces.js';
import { menu } from './menu.js';
import { stigmata } from './stigmata.js';
import { mirrors } from '../data/hands.js';
import { LEVELS, LOUD } from '../game/meta.js';
import { persona } from './persona.js';
import { sleepers } from './sleepers.js';
import { tale } from './tale.js';
import { dawn, dawns } from './dawn.js';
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
//                                                    nobody touches it for a while: it goes, a film plays, and it comes back (film.js)
//   await ui.tale(again)                              what happened, before every life: words, one paragraph after the other, and a way to skip them. again: he knows it, and this is somebody else
//   ui.vapour                                         what both of them are printed with: vapour.js
//   ui.progress = 0..1                                what has been loaded: the ring behind her head fills with it
//   ui.whisper(text, {dur, where, size})                  where: 'low' (default), 'mid', 'high'
//   ui.hint('move'|'trace'|'use'|...|null)         a thumbprint does the gesture, and a small box says it, with a cross to close it: hint.js
//   await ui.take({items, from, to, finds, keep, leave})   what he has found, large: a touch and it is his, a stroke upwards and it is thrown away: take.js
//   ui.coins(n, {x, y})                               coins, from there into his purse: purse.js
//   await ui.page({ sign, read }) -> bool,  await ui.pageResult('won'|'lost'|'spent'|'refused', { sign, read, held })   (abyss.js)
//   await ui.death({places, kills})                   resolves at the tap on "Again".
//   await ui.ending({depth}) -> 'look' | 'turn'
//   await ui.cards()                                  a level is owed: three cards, he takes one: cards.js
//   ui.powers     what he learns, the mark of a level, and the cards he uses with his thumb: powers.js
//   ui.quick      what he can use at once, in the corner: quick.js
//   ui.pause      true while the interface holds the game
//   ui.vw, ui.vh, ui.safe   the page it is printed on, in px of a phone. On a tablet or an unfolded phone that page is shown larger (core/glass.js): every place given to the interface is in these px, shown(stage.toScreen(p)), and only the touches the game hands over (ui.reaches, powers.touch, quick.touch, chat.touch) are in css px
//   ui.flat       the phone lies on its side: wide and low. Every screen has its own way of being laid out then, and goes from one to the other where it stands: el.refit()
//   ui.looks()    what he carries: pack.js.  ui.hold()  the pause.  ui.busy: a screen is open.  ui.settings, ui.onSetting(key, value), ui.buzz(ms)
const TOUCH = { ui_tick: 'touch', ui_confirm: 'book', page_touch: 'page' };

export class UI {
  constructor(root, { texts, audio = null, base = 'assets/', settings = null, onSetting = null, onAgain = null } = {}) {
    this.texts = texts; this.audio = audio; this.base = base; this.onSetting = onSetting; this.onAgain = onAgain;
    this.host = root || document.body; this.clock = new Clock(); this.ease = ease;
    this.still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.values = { sound: true, vibration: true, hints: true, ...(settings || {}) };
    injectStyle(); setGrid();
    const el = (this.root = document.createElement('div')); el.className = 'veil'; el.lang = texts?.codeOf?.(texts.tongue) || 'en'; this.host.append(el);
    this.screen = null; this.started = false; this.held = false; this.progress = 0; this.thumbs = [];
    mirrors(this.lefty); this.fonts = this.loadFonts(); this.measure();
    signs(this.base); this.turn = document.createComment(''); this.root.append(this.turn); this.makePeek(); this.quick = new Quick(this); this.powers = new Powers(this); this.listen();
    if (this.audio && 'on' in this.audio) this.audio.on = this.values.sound;
  }

  // ---- state shared with the game
  get busy() { return !!this.screen; }
  get pause() { return this.held; }
  get settings() { return this.values; }
  set settings(v) { Object.assign(this.values, v || {}); if (this.audio && 'on' in this.audio) this.audio.on = this.values.sound; }
  // He holds his weapon in the other hand: what his thumbs find without looking is on the other side.   far: css px between the edge of the glass and what is at hand on that side.   hand(x): a place of the right-handed, for him
  get lefty() { return !!this.values.left; }
  get far() { return this.lefty ? this.safe.l : this.safe.r; }
  hand(x) { return this.lefty ? this.vw - x : x; }
  setSetting(key, value) { this.values[key] = value; if (LEVELS.includes(key)) this.audio?.levels?.({ [key]: value / LOUD }); if (key === 'left') { mirrors(value); this.quick.refit(); this.powers.refit(); } if (key === 'sound' && this.audio && 'on' in this.audio) this.audio.on = value; this.onSetting?.(key, value); }
  // The other language, from now on. Whoever shows something writes it again by himself.
  // false: its words cannot be reached, and nothing has changed.
  async speaks(id) { if (!(await this.texts.brings(id))) return false; this.texts.speak(id); this.names(); this.letters = Promise.all([this.letters, this.scripts()]); this.fonts = Promise.all([this.fonts, this.letters]); this.setSetting('tongue', id); await this.fonts; return true; }
  names() { const { tongue, codeOf } = this.texts; this.root.lang = document.documentElement.lang = codeOf(tongue); }
  buzz(p = 8) { if (!this.values.vibration) return; try { navigator.vibrate?.(p); } catch { /* not allowed yet */ } }
  // A finger on wood, a leaf that turns, a book that is put down: recordings, as soon as they are there.
  // Under the first screen, whatever one presses is iron (audio.iron).
  sound(name, o) { try { if (name !== 'page_touch' && this.screen?.dataset.name === 'title' && this.audio?.iron?.('small', o)) return; if (!(TOUCH[name] && this.audio?.real?.(TOUCH[name], { dur: 1.2, ...o }))) this.audio?.play?.(name, o); } catch (e) { console.warn(e); } }

  // ---- screens
  gate() { return this.guard(gate(this), undefined); }
  title(o) { return this.guard(title(this, o), undefined).then((how) => { this.warm(); return how; }); }
  // Somebody comes before he wakes: dawn.js.
  dawns(where) { dawns(this, where); }
  dawn(where) { return this.guard(dawn(this, where), false); }
  tale(again) { return this.guard(tale(this, again), undefined); }
  // They all sleep there, one gets up: sleepers.js.
  sleepers(l, o) { return this.guard(sleepers(this, l, o), null); }
  // His name and his picture: persona.js.
  persona(o) { return this.guard(persona(this, o), false); }
  // How he wants it: menu.js.
  menu(o) { return this.guard(menu(this, o), null); }
  // The marks each survivor keeps, over the first screen or the last one (stigmata.js).
  stigmata(o) { return this.guard(stigmata(this, o), null); }
  // What he asks of the White Lady before he leaves, and what he swears for it: graces.js.
  wishes(o) { return this.guard(graces(this, o), null); }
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
  // The whole game, for whoever has only its beginning: sells.js. ui.shop: src/game/shop.js, null where nothing is sold. ui.sill: the life that waits behind the knight (kept.js).
  sells(o) { return this.guard(sells(this, o), null); }
  unveils(o) { return this.guard(unveils(this, o), null); }
  // He has taken something and has no room for it: what goes, or null (swap.js).
  async lets(o) { const el = this.open('swap', 'black'); el.quiet = () => true; try { return await swaps(this, el, o); } finally { this.close(el); } }
  leaf(id) { return this.guard(reads(this, id), null); }
  vision(o) { return this.guard(vision(this, o), null); }
  // Whoever one comes across: meet.js.
  meet(o) { return this.guard(meet(this, o), null); }
  // The painting of somebody who is not far away: it is there when he is met.
  // brought(id): when there are several of them, the others fetch it too (src/net/show.js). told: it is they who asked.
  brings(id, told = false) { if (!told) this.brought?.(id); return Scene.brings(this, id).catch(() => null); }
  coins(n, at) { try { coins(this, n, at); } catch (e) { console.error('[ui]', e); this.falling?.done(); } }
  page(o) { return this.guard(page(this, o), false); }
  pageResult(key, o) { return this.guard(pageResult(this, key, o), null); }
  // Where he stands on the path of the day, once it is over for him: daily.js.
  ranks(day) { return this.guard(ranks(this, day), undefined); }
  death(o) { return this.guard(death(this, o), undefined); }
  ending(o) { return this.guard(ending(this, o), 'turn'); }
  // A level: one short light on him, there where he stands on the screen.
  graces(at) { try { return grace(this, at.x, at.y); } catch (e) { console.error('[ui]', e); return false; } }
  // Shows a beginner what to do: hint.js. A screen says ui.teaches(key, at) once it is there; whoever knows what he has been told already answers (src/game/first.js).
  hint(key, at, o) { hint(this, key, at, o); }
  teaches() {}
  // A triangle over something he must not walk past: arrow.js. null: it goes away.
  points(at) { points(this, at); }
  cards() { return this.guard(cards(this), []); }
  // What he carries, if there is somebody to look at. The pause, when the phone is put away in the middle of something.
  looks() { return this.held ? undefined : this.who?.here ? this.pack(this.who.wounds?.length && !this.who.near ? { tab: 1 } : undefined) : this.hold(); }
  pack(o) { return this.guard(pack(this, o), null); }
  hold() { return this.held ? undefined : hold(this); }

  // The night is there: what is left on the glass goes by itself.
  reveal(dur = 1.1) { const el = this.screen; if (el) this.clock.run(dur, (k) => { el.style.opacity = 1 - ease.smooth(k); }).then(() => { if (this.screen === el) this.close(el); }); }

  // A broken screen must never stop the game: it closes, and gives the quiet answer.
  guard(p, quiet) { return Promise.resolve(p).catch((e) => { console.error('[ui]', e); this.close(); return quiet; }); }

  open(name, cls = '') {
    this.close(); this.whisper(null); this.hint(null); this.noted?.();
    const el = document.createElement('div'); el.className = `screen ${name} ${cls}`; this.root.insertBefore(el, this.turn); this.screen = el; el.dataset.name = name;
    el.addEventListener('pointerdown', (e) => { if (e.isPrimary !== false && !el.quiet?.(e)) this.touch(xOf(e), yOf(e)); });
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
    const inside = (e) => { if (Math.hypot(xOf(e) - x0, yOf(e) - y0) < 16) return true; const r = boxOf(el), m = 26; return xOf(e) > r.left - m && xOf(e) < r.right + m && yOf(e) > r.top - m && yOf(e) < r.bottom + m; };
    const lit = (on) => { if (word) { word.set(word.ink, on ? 1.5 : 1); word.el.style.transform = on ? `translate(${grid.dot}px,${grid.dot * 2}px)` : ''; } el.onlit?.(on); };
    el.addEventListener('pointerdown', (e) => {
      if (performance.now() - t0 < after * 1000 || (e.pointerType === 'mouse' && e.button)) return;
      id = e.pointerId; x0 = xOf(e); y0 = yOf(e); lit(true); if (sound) this.sound(sound, { gain: 0.8 }); this.buzz(7);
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

  whisper(text, { dur = 2.6, where = 'low', size } = {}) {
    const old = this.line; this.line = null;
    if (old) { old.run?.stop(); const from = old.say.v; this.clock.run(0.22, (k) => old.say.fade(Math.max(k, 1 - from))).then(() => old.say.el.remove()); }
    if (!text) { this.rests(); return; } this.noted?.();
    const say = new Say(text, 'gothic whisper', { size }), me = { say, high: where === 'high' }; this.line = me; this.root.insertBefore(say.el, this.turn);
    const y = where === 'high' ? 0.16 : where === 'mid' ? 0.6 : 0.8;
    say.el.style[where === 'high' ? 'top' : 'bottom'] = where === 'high' ? `calc(${y * 100}% + var(--t))` : where === 'low' ? 'calc(var(--say, 20%) + var(--b))' : `calc(${Math.round((1 - y) * 100)}% + var(--b))`;
    say.el.setAttribute('role', 'status');
    const come = 0.28 + 0.045 * say.words.length;
    me.run = this.clock.add((dt, t) => {
      if (this.line !== me) return false;
      if (t < come) say.set(t / come); else if (t < come + dur) { if (say.v < 1) say.set(1); } else { const k = (t - come - dur) / 0.9; if (k >= 1) { say.el.remove(); if (this.line === me) this.line = null; return false; } say.fade(k); }
    });
    me.run.stop = me.run;
  }

  // Who has just stood up in front of him: a name in the middle of the screen, and what is known of him under it. Nothing stops for it, and nothing can be pressed there.
  announce(name, line, { dur = 1.1, low = 0 } = {}) {
    this.whisper(null); const it = new Named(this, name, line, { low }), me = (this.herald = it), gone = 0.8; this.root.insertBefore(it.el, this.turn);
    me.stop = this.clock.add((dt, t) => {
      if (this.herald !== me) return false; if (t < NAMED + dur) { it.at(t); return; }
      const k = (t - NAMED - dur) / gone; if (k >= 1) { this.rests(); return false; } it.goes(k);
    });
  }
  rests() { const h = this.herald; this.herald = null; h?.stop?.(); h?.el.remove(); }

  // Something has been opened on him: what it is and what it costs him, there where his bag hangs, because that is where he will take care of it.
  wounded(o) {
    const w = this.texts.WOUNDS?.[o.part], T = 3.4; if (!w) return; this.sore?.remove(); const el = (this.sore = document.createElement('div')), name = new Word(w.name, { face: 'small', size: 31, seed: w.name.length, worn: 0.3, red: true }), say = new Say(w.effect);
    el.className = 'at sore'; el.setAttribute('role', 'status'); el.append(name.el, say.el); this.root.insertBefore(el, this.turn);
    this.clock.run(T, (k) => { const t = k * T; name.set(Math.min(1, t / 0.25), 1.3); say.set(Math.min(1, (t - 0.15) / 0.45)); el.style.opacity = this.screen ? 0 : Math.min(1, (T - t) / 0.7); }).then(() => { el.remove(); if (this.sore === el) this.sore = null; });
  }

  // ---- plumbing

  // While one walks, the plates arrive one by one: no hand will open on an empty frame.
  warm() {
    if (this.warmed) return; this.warmed = true; this.audio?.rises?.(); this.audio?.heralds?.(); const { WEAPONS = {}, RELICS = {} } = this.texts, list = ['frame', ...['page', ...Object.keys(WEAPONS).filter((id) => !POOR.includes(id) && SOON.has(id)), ...Object.keys(RELICS).filter((id) => SOON.has(id))].map((id) => 'plate_' + id)];
    const next = () => { const f = list.shift(); if (f) image(`${this.base}ui/${f}.webp`).then(() => setTimeout(next, 150)); }; setTimeout(() => load(this.base + 'ui/').catch(() => {}).then(next), 2500);
  }

  // Its own page: as many px as a phone has, on the whole of the screen. On a large one it is shown larger (core/glass.js), and vw, vh, safe are what that page has.
  sizes() {
    const r = this.host.getBoundingClientRect(), W = r.width || innerWidth || 390, H = r.height || innerHeight || 844, { style } = this.root, was = glass.zoom, s = this.edges();
    glass.zoom = fits(W, H, { touch: typeof navigator !== 'undefined' && navigator.maxTouchPoints > 0, dpr: window.devicePixelRatio || 1, sides: (s.l + s.r) * was, ends: (s.t + s.b) * was }); const z = glass.zoom;
    if (z !== was) { const on = z !== 1; style.setProperty('--zoom', z); Object.assign(style, { right: on ? 'auto' : '', bottom: on ? 'auto' : '', width: on ? `${100 / z}%` : '', height: on ? `${100 / z}%` : '', transform: on ? `scale(${z})` : '', transformOrigin: on ? '0 0' : '' }); } setGrid();
  }
  measure() {
    this.sizes();
    const r = boxOf(this.root); this.vw = (r && r.width) || innerWidth || 390; this.vh = (r && r.height) || innerHeight || 844;
    this.flat = (this.vh < 560 || glass.zoom !== 1) && this.vw > this.vh * LEANS; this.root.classList.toggle('flat', this.flat);
    this.safe = this.edges();
  }
  edges() {
    if (!this.probe) { this.probe = document.createElement('i'); this.probe.style.cssText = 'position:absolute;visibility:hidden;pointer-events:none;padding:var(--t) var(--r) var(--b) var(--l)'; this.root.append(this.probe); }
    const c = getComputedStyle(this.probe), n = (v) => parseFloat(v) || 0; return { t: n(c.paddingTop), r: n(c.paddingRight), b: n(c.paddingBottom), l: n(c.paddingLeft) };
  }
  // What the letters of the others do not have: Japanese, Korean and Chinese bring theirs, cut down to what their texts write (tools/ui_fonts.py), under the same names. Only for whoever reads them.
  scripts() {
    if (typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve(); const { tongue } = this.texts, own = { ja: ['ja-title', 'ja-text', 'ja-title'], ko: ['ko-title', 'ko-text', 'ko-hand'], zh: ['zh-title', 'zh-text', 'zh-hand'] }[tongue]; if (tongue === this.script) return Promise.resolve(); this.script = tongue;
    for (const x of this.theirs || []) document.fonts.delete(x); this.theirs = []; if (!own) return Promise.resolve(); const range = { unicodeRange: tongue === 'ko' ? 'U+1100-11FF,U+3130-318F,U+AC00-D7A3' : 'U+2014,U+2026,U+3000-30FF,U+3400-9FFF,U+FF00-FFEF' }, [title, text, hand] = own;
    return Promise.all([['Veil24', title], ['Veil12', title], ['VeilText', text], ['VeilText', text, { style: 'italic' }], ['Malthaus', hand]].map(([n, file, o]) => { const x = new FontFace(n, `url(${this.base}fonts/${file}.woff2)`, { ...range, ...o }); document.fonts.add(x); this.theirs.push(x); return x.load().catch(() => null); }));
  }
  loadFonts() {
    if (typeof FontFace === 'undefined' || !document.fonts) return Promise.resolve();
    const f = (n, file, o) => { const x = new FontFace(n, `url(${this.base}fonts/${file}.woff2)`, o); document.fonts.add(x); return x.load().catch(() => null); };
    this.letters = Promise.all([f('Veil24', 'veil-24'), f('Veil12', 'veil-12'), this.scripts()]);
    return Promise.all([this.letters, f('VeilText', 'veil-text'), f('VeilText', 'veil-text-italic', { style: 'italic' }), f('VeilText', 'veil-num', { unicodeRange: 'U+30-39' })]);          // the figures of the old one read as letters
  }
  listen() {
    let id = 0;
    this.onresize = () => { cancelAnimationFrame(id); id = requestAnimationFrame(() => { const w = this.vw, h = this.vh, { dpr } = grid, z = glass.zoom; this.measure(); const cut = grid.dpr !== dpr; if (cut) { this.bag.refit(); this.thumbs.length = 0; } if (cut || Math.abs(w - this.vw) > 1 || Math.abs(h - this.vh) > 1) { this.quick.refit(); this.powers.refit(); this.screen?.refit?.(); } if (unfolds(w * z, h * z, this.vw * glass.zoom, this.vh * glass.zoom) && this.started && !this.busy && this.who?.near && !this.who.together) this.hold(); }); };          // opened or closed in the middle of a fight, it takes both his hands: the night waits
    window.addEventListener('resize', this.onresize);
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
  // His bag hangs at the top of the picture. A touch and it opens; what he picks up falls into it. In a fight it is still there, fainter, and lets the thumbs through: a line that begins on it is a blow, only a short touch opens it (run.js, onInput).
  //   ui.reaches(x, y)  a short touch of the glass. True when it was for his bag. In the middle of a gesture of his, it opens at the end of it
  //   ui.hangs(true)   a screen that wants it above itself (its own onbag() answers).   ui.bags(k)   something falls into it
  makePeek() {
    const p = (this.peek = document.createElement('div')), bag = (this.bag = new Bag(this)); p.className = 'peek'; p.style.display = 'none'; p.append(bag.sheet.canvas); this.root.append(p); let v = 0, up = false, wish = 0;
    Object.defineProperties(bag, { x: { get: () => this.vw / 2 }, y: { get: () => this.safe.t + (bag.h * grid.dot) * 0.72 } });
    this.hangs = (on) => { up = on; p.style.display = on || (!this.screen && this.started) ? '' : 'none'; }; this.bags = (k = 1) => bag.bump(k);
    p.addEventListener('pointerdown', (e) => {
      e.preventDefault(); e.stopPropagation(); if (up) { this.buzz(7); bag.bump(-0.5); this.screen?.onbag?.(); return; }
      opens();
    });
    const opens = () => { wish = 0; this.buzz(7); bag.bump(-0.5); this.looks(); }, there = () => !up && !this.screen && this.started && !!this.who?.here;
    this.reaches = (x, y) => {
      x /= glass.zoom; y /= glass.zoom;
      if (!there() || Math.abs(x - this.vw / 2) > 46 || y > this.safe.t + 84) return false;
      if (!this.who.bound) opens(); else wish = 2.5; return true;
    };
    this.clock.add((dt) => {
      const { who } = this; if (up) { v = Math.min(1, v + dt * 6); p.style.pointerEvents = ''; } else if (this.screen || !this.started) { v = wish = 0; return; }
      else {
        const here = there(), want = !here ? 0 : who.near ? 0.62 : 1; v += (want - v) * Math.min(1, dt * (want > v ? 7 : 5)); p.style.pointerEvents = here && !who.sealed ? '' : 'none';
        if (wish > 0 && (wish -= dt) > 0 && here && !who.bound) { opens(); return; }
      }
      p.style.opacity = v.toFixed(2); p.style.visibility = v > 0.02 ? '' : 'hidden'; if (v > 0.02) bag.step(dt, { news: !up && !!who?.waits, hurt: !up && !!who?.wounds?.length });
    });
  }

  // Drives the time by hand (tests, ?still=1).
  step(dt) { this.clock.manual = true; for (let t = dt; t > 1e-6; t -= 1 / 30) this.clock.step(Math.min(t, 1 / 30)); }
  dispose() { window.removeEventListener('resize', this.onresize); window.removeEventListener('keydown', this.onkey); this.root.remove(); }
}
export { Word, Say, Sheet, print, grid };
