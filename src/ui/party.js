import { shown } from '../core/glass.js';
import { APP, SHELL, STORE, JOIN } from '../app.js';
import { Chat } from './chat.js';
import { Icon, parse, padlock } from './icons.js';
import { BLOOD, COLD, Sheet, grid, print } from './press.js';
import { Word } from './word.js';

// Playing together, as it is seen: at the door, two hoods in the corner. One touch, and the phone asks whom to send the link to.
// Two places are cut in the stone above them. Somebody comes in: a knife falls into his place, and stays there until it begins.
// In the game, a small knife at the edge of the picture points to whoever has gone out of it, and it is red when he is down.
const HOODS = `
.......##............#..
......#++#...........#..
.....#++++#........#####
....#++##++#.........#..
...#++#..#++#........#..
..#++#....#++#..........
..#+#......#+#..##......
..#+#......#+#.#++#.....
..#+#......#+##++++#....
..#++#....#++#++##++#...
...#++#..#++##+#..#+#...
..##+++##+++##+#..#+#...
.#++#++++++#++#+##++##..
#++++#++++#++++##+++#++#
#+++++####+++++#+###+++#
#++#+++##+++#++#++#++#+#
#++#+++##+++#++#++#++#+#
#++#+++##+++#++#++#++#+#
#++#+++##+++#++#++#++#+#`;
const KNIFE = `
...##...
..#++#..
..#++#..
..####..
..#++#..
..#++#..
..####..
..#++#..
########
#++++++#
.######.
.##+++#.
.##+++#.
.##+++#.
.##+++#.
.##+++#.
.##+++#.
.##+++#.
.##+++#.
.##++#..
.##++#..
..#++#..
..#+#...
..##....
...#....`;
const EDGE = 26, DOWN = 0.34;                       // css px between the edge of the glass and a knife that points; seconds it takes one to fall into its place

class Knife extends Sheet {
  constructor(k) { const p = parse(KNIFE); super(p.w + 2, p.h + 2, k || Math.max(1, Math.round(grid.k * 1.6))); this.p = p; this.tone = new Uint8Array(this.w * this.h); this.look = ''; }
  // empty: only its place in the stone. red: whose it is lies on the ground.
  set({ gain = 1, empty = false, red = false } = {}) {
    const key = `${gain.toFixed(2)}${empty}${red}`; if (key === this.look) return this; this.look = key; const { p, w } = this; this.tone.fill(0);
    for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const t = p.t[y * p.w + x]; if (t) this.tone[(y + 1) * w + x + 1] = empty ? (t > 50 ? 105 : 26) : t > 50 ? 250 : 120; }
    print(this.px, this.tone, null, this.w, this.h, { gain, pal: red ? BLOOD : COLD }); this.put(); return this;
  }
}

export class PartyView {
  constructor(ui, party, { page = () => { if (SHELL) return JOIN; const u = new URL(location.href); u.searchParams.delete('new'); u.searchParams.delete('app'); u.hash = ''; return u.href.replace(/[?#]+$/, ''); } } = {}) { this.ui = ui; this.party = party; this.page = page; this.words = ui.texts.PARTY; this.points = new Map(); this.shown = [false, false, false]; party.on((what, seat, more) => this.heard(what, seat, more)); }
  // What the game asks before each life, and what the door says when it opens.
  through(run) { return this.party.through(run); }
  begins() { return this.party.begins(); }
  fresh() { this.party.fresh(); if (this.party.state === 'alone' && location.hash) history.replaceState(history.state, '', location.pathname + location.search); }
  get link() { return `${this.page()}#j=${this.party.code}`; }

  // ---- at the door ----------------------------------------------------------------------------------------------------
  // el: the screen. o.lines: what he can do there, each by its name (title.js), hidden while it is not for him to say. o.at(): css px, where the first of them is.
  mount(el, { lines = {}, at = () => this.ui.vh * 0.86 } = {}) {
    this.lines = lines; this.at = at; const { ui } = this, box = document.createElement('div'); this.el = el; this.box = box; this.shown = [false, false, false]; box.className = 'party'; box.style.cssText = 'position:absolute;right:calc(10px + var(--r));bottom:calc(8px + var(--b));width:64px;z-index:2';
    const row = document.createElement('div'); row.style.cssText = 'display:flex;justify-content:space-between;height:92px;opacity:0'; this.row = row; this.knives = [1, 2].map((s) => { const c = document.createElement('div'), k = new Knife(), name = new Word(this.words.seats[s], { size: 21, width: 40, worn: 0.2, seed: 3 + s }); c.style.cssText = 'width:32px;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:2px'; k.canvas.style.display = 'block'; c.append(k.canvas, name.el); row.append(c); return { c, k, name, s }; });
    const b = document.createElement('button'), icon = (this.icon = new Icon(HOODS)); b.type = 'button'; b.className = 'icon'; b.style.position = 'static'; b.setAttribute('aria-label', this.words.invite); b.append(icon.canvas); if (ui.shop?.shut) { this.lock = padlock(14); b.append(this.lock); } b.addEventListener('pointerdown', (e) => e.stopPropagation()); b.onlit = (on) => icon.set(on ? 1.3 : 0.85); icon.set(0); ui.tap(b, () => this.invite()); box.append(row, b); el.append(box);
    this.line = document.createElement('div'); this.line.style.cssText = `position:absolute;left:0;right:0;text-align:center;pointer-events:none;transform:translateY(-50%);top:${at()}px`; el.append(this.line);
    // While he waits, a touch anywhere else is not for the eye.
    this.veil = document.createElement('div'); this.veil.style.cssText = 'position:absolute;inset:0;display:none'; el.insertBefore(this.veil, box);
    ui.clock.run(0.6, (k) => icon.set(0.85 * k), { delay: 1.7 }); this.refresh(true);
    const to = this.called; if (to) { this.called = null; ui.clock.wait(2).then(() => this.there && this.comes(to)).then((went) => { if (!went) history.replaceState(history.state, '', location.pathname + location.search); }); }
  }
  get there() { return !!this.el && this.ui.screen === this.el; }
  // He has begun: nobody else can be asked now.
  leaves() { const { box, line, ui } = this; if (!box) return; box.style.pointerEvents = 'none'; ui.clock.run(0.5, (k) => { box.style.opacity = 1 - k; line.style.opacity = 1 - k; }); this.veil.remove(); }

  invite(sure = false) {
    if (this.ui.shop?.shut) { this.ui.audio?.unlock?.(); this.ui.screen?.asks?.(); return; }          // whoever plays with others has the whole game (src/game/shop.js)
    if (this.ui.agrees && !sure) { this.ui.agrees(this.ui.screen).then((ok) => ok && this.there && this.invite(true)); return; }          // and has read what one may not do to them (rules.js)
    const { party, ui } = this; ui.audio?.unlock?.(); if (APP) { this.say(ui.texts.UI.absent); ui.line.say.el.style.bottom = `calc(${ui.flat ? 2 : 54}px + var(--b))`; return; }          // under the lines, just above what he has touched
    if (party.state === 'alone') { party.open(); } if (!party.code) return; const url = this.link, data = { title: ui.texts.TITLE, text: this.words.share, url };
    if (STORE && globalThis.Shell?.shares) { globalThis.Shell.shares(`${data.text}\n${url}`); this.refresh(); return; }
    const copy = () => navigator.clipboard?.writeText(url).then(() => this.say(this.words.copied), () => this.say(url)) ?? this.say(url);
    if (navigator.share && matchMedia('(pointer:coarse)').matches) navigator.share(data).catch((e) => { if (e.name !== 'AbortError') copy(); }); else copy(); this.refresh();
  }
  say(text) { this.ui.whisper(text, { dur: 4 }); }
  // The one that is sold, and he has been invited: he goes to their door once he has the whole game, and has read what one may not do to them. to: the door. Gives back whether he has gone.
  async comes(to) {
    const { ui, party } = this; if (ui.shop?.shut) { await ui.screen?.asks?.(); if (ui.shop.shut || !this.there) return false; }
    if (ui.agrees && !(await ui.agrees(ui.screen))) return false; if (!this.there || party.state !== 'alone') return false; party.join(to.code, to.host); return true;
  }

  heard(what, seat, more) {
    if (what === 'chat') { this.chat?.hears(seat, more); return; }
    if (what === 'come') { this.falls(seat); if (this.party.net) this.follow(); } else if (what === 'leave') { if (this.there) this.refresh(); else if (this.party.playing) this.ui.whisper(this.words.gone, { dur: 2.6 }); this.point(seat)?.canvas.remove(); this.points.delete(seat); }
    else if (what === 'trouble' && this.there && !this.party.others.length) this.refresh(); else if (what === 'wait') this.ui.whisper(this.words.seated, { dur: 1e6, where: 'mid' }); else if (what === 'start') { this.follow(); this.hears(); } if (this.there) this.refresh();
  }
  // He has touched nothing yet: it began on another phone. His first touch, wherever it is, gives him the sound.
  hears() { if (this.listens) return; this.listens = true; const { audio } = this.ui; if (audio?.unlock && !audio.ctx) addEventListener('pointerup', () => { audio.unlock(); }, { capture: true, once: true }); }
  // What he is told, if he has to be told something.
  get message() {
    const p = this.party, w = this.words; if (this.chooses) return null; if (p.trouble && !p.others.length && (p.state !== 'open' || p.trouble !== 'nobody')) return w[p.trouble]; if (p.state === 'old' && p.ahead) return w.older; if (p.state === 'opening' || p.state === 'seeking' || p.state === 'full' || p.state === 'old' || p.state === 'lost') return w[p.state] || w.relay; if (p.state === 'seated') return p.first ? null : p.running ? w.running : w.seated; return null;
  }
  // He can only wait for the first of them. When nobody answers, or when there is no place for him, the eye is his again.
  // There is a life he can go back to, and it is for him to say: they are in the middle of it, or have not answered yet. Those who wait at the door for a new one do not leave him that choice.
  get chooses() { const p = this.party; return !!this.lines?.back && !p.lives && (p.state === 'seeking' || (p.state === 'seated' && !p.first && p.running)); }
  get waits() { const p = this.party; if (this.chooses) return false; return !!p.lives || (p.state === 'seeking' && !p.trouble) || (p.state === 'seated' && !p.first); }
  refresh(quick) {
    if (!this.there) return; if (this.lock && !this.ui.shop.shut) { this.lock.remove(); this.lock = null; } this.icon.canvas.parentElement.setAttribute('aria-label', this.words.invite); const { party, ui } = this, open = party.state !== 'alone', text = this.message; this.row.style.transition = quick ? '' : 'opacity .5s'; this.row.style.opacity = open ? 1 : 0;
    for (const n of this.knives) { const on = !!party.seats[n.s]; if (on && !this.shown[n.s] && quick) this.shown[n.s] = true; if (!on) this.shown[n.s] = false; if (!on || this.shown[n.s]) { n.k.set({ gain: on ? 1 : 0.8, empty: !on }); n.name.set(1, on ? 1.1 : 0.45); } }
    const waits = this.waits; this.veil.style.display = waits ? '' : 'none'; const others = party.others.length > 0; for (const [id, b] of Object.entries(this.lines)) b.style.visibility = waits || (id === 'back' && party.state === 'open' && others) || (id === 'day' && others) ? 'hidden' : '';          // somebody has come for another life; and one is alone on the path of the day
    if (text !== this.told) { this.told = text; this.line.replaceChildren(); if (text) { const word = new Word(text, { size: 23, width: Math.min(ui.vw - 176, 330), worn: 0.25 }); this.line.append(word.el); ui.clock.run(0.6, (k) => word.set(k)); } } this.line.style.top = `${this.at() + (waits ? ui.vh * 0.1 : -30)}px`;
  }
  // Somebody has come in: his knife falls, and goes into the stone.
  falls(seat) {
    const n = this.knives?.find((q) => q.s === seat), { ui } = this; if (!this.there || !n || this.shown[seat]) return; this.shown[seat] = true; n.k.set({ gain: 1.35 }); n.name.set(1, 1.2); const s = n.k.canvas.style;
    ui.clock.run(ui.still ? 0.01 : DOWN, (k) => { s.transform = `translateY(${Math.round(-130 * (1 - k * k))}px)`; s.opacity = Math.min(1, k * 4); }).then(() => { ui.audio?.stone?.('thud', { dur: 0.05, gain: 0.8 }); ui.audio?.stuff?.('drop', { dur: 0.5, gain: 0.28, rate: 1 }); ui.buzz([18, 40, 10]); ui.clock.run(0.35, (k) => { s.transform = `rotate(${(Math.sin(k * 22) * 7 * (1 - k)).toFixed(2)}deg)`; }).then(() => { s.transform = ''; n.k.set({ gain: 1 }); }); });
  }

  // ---- in the game ----------------------------------------------------------------------------------------------------
  point(seat) { return this.points.get(seat) || null; }
  follow() { if (this.following) return; this.following = true; this.chat ||= this.ui.chat = new Chat(this.ui, this.party); this.ui.clock.add((dt) => { const { net } = this.party; if (!net) { for (const k of this.points.values()) k.canvas.remove(); this.points.clear(); this.chat.ends(); this.following = false; return false; } this.frame(net); this.chat.frame(net, dt); }); }
  frame(net) {
    const { ui } = this, { stage, hero, run } = net.ctx, quiet = !!ui.screen || run.state !== 'place';
    for (const a of net.allies) {
      let k = this.points.get(a.seat); if (!k) { k = new Knife(); this.points.set(a.seat, k); k.canvas.style.cssText += ';position:absolute;left:0;top:0;pointer-events:none;will-change:transform'; ui.root.insertBefore(k.canvas, ui.turn); }
      const p = shown(stage.toScreen({ x: a.x, y: 1, z: a.z })), m = EDGE, l = ui.safe.l + m, r = ui.vw - ui.safe.r - m, t = ui.safe.t + m + 40, b = ui.vh - ui.safe.b - m, out = p.x < 6 || p.x > ui.vw - 6 || p.y < 10 || p.y > ui.vh - 10, on = !quiet && a.here && !a.waking && hero.body && (out || !a.alive);
      k.canvas.style.display = on ? '' : 'none'; if (!on) continue; k.set({ gain: 1, red: !a.alive }); const x = Math.max(l, Math.min(r, p.x)), y = out ? Math.max(t, Math.min(b, p.y)) : p.y - 58 + Math.sin(performance.now() / 260) * 3, turn = out ? Math.atan2(p.x - ui.vw / 2, ui.vh / 2 - p.y) + Math.PI : 0, w = k.canvas.offsetWidth / 2, h = k.canvas.offsetHeight / 2;
      k.canvas.style.transform = `translate(${(x - w).toFixed(1)}px,${(y - h).toFixed(1)}px) rotate(${turn.toFixed(2)}rad)`;
    }
  }
}
