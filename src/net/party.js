// Those who play together, before, between and after their lives: who is there, which seat is whose, and when it begins.
//   alone     nobody has been asked
//   opening   the door is being opened     open   it is, and the code is known: whoever has it can come in
//   seeking   he has been invited, and looks for the others     seated   he has a place, and waits for the first of them
//   full, old, lost     no place left; their game is not the same as his, and loading the page again has not helped (ahead: his is the newer one); no way leads to them
// The first seat opened the door. Should he leave, whoever sits next is the first one: seats do not change, and the door stays open.
import { lies } from '../game/bodies.js';
import { kept, lightOf, theirs } from '../game/kept.js';
import { tidy, whose } from './talk.js';
export { SEATS } from './seats.js';
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', LENGTH = 10, PATIENCE = 25, MINE = 7, KNOCK = 2.5, BACK = 3;      // nothing that can be read for something else; seconds before one says that nobody has been found, and begins again from nothing; seconds a phone that has been looked at again waits for somebody
const FIRST = 7, NEXT = 11, WOKE = 20;                                         // whoever comes back to the life he had left: seconds until he goes on alone, for the one who had opened the door, and for the others; seconds after a phone has been looked at again during which it is the one that has been away
export const codeOf = (h) => { const m = /[#&]([jh])=([a-z0-9]{6,20})\b/.exec(h || ''); return m && { host: m[1] === 'h', code: m[2] }; };
export const newCode = (random = crypto.getRandomValues(new Uint8Array(LENGTH))) => Array.from(random, (b) => LETTERS[b % LETTERS.length]).join('');

export class Party {
  // tie(code): a promise of a link (link.js). game: a promise of the game. version, made: of what is played, and when it was made. renew(version, code, host): loads the page again to have that one; false when it has not helped. clock, delay, patience: tests.
 
  constructor({ tie, game, version = '0', made = 0, renew = () => false, patience = PATIENCE, clock, delay }) { this.tie = tie; this.game = Promise.resolve(game); this.version = version; this.made = made; this.renew = renew; this.patience = patience; this.o = { clock, delay }; this.state = 'alone'; this.ahead = false; this.code = null; this.link = null; this.seats = [null, null, null]; this.net = null; this.life = 0; this.trouble = null; this.playing = false; this.lives = null; this.begun = null; this.woke = -1e9; this.heard = new Set(); this.past = new Map(); }
  on(f) { this.heard.add(f); return () => this.heard.delete(f); }
  tell(what, seat, more) { for (const f of [...this.heard]) f(what, seat, more); }
  set(state) { if (this.state !== state) { this.state = state; this.tell('state'); } }

  get me() { return this.link ? this.seats.indexOf(this.link.id) : -1; }
  get others() { return this.seats.map((id, seat) => ({ id, seat })).filter((o) => o.id && o.id !== this.link?.id); }
  get size() { return this.seats.filter(Boolean).length; }
  // He sits before everybody else: he says when it begins.
  get first() { const s = this.seats.findIndex((id, i) => id && !this.net?.ally(i)?.away); return s < 0 || this.seats[s] === this.link?.id; }
  get guest() { return ['seeking', 'seated', 'full', 'old', 'lost'].includes(this.state); }

  async open(code = newCode()) { if (this.state !== 'alone') return this.code; this.code = code; this.set('opening'); if (!(await this.hold(code))) return null; this.seats[0] = this.link.id; this.set('open'); this.seated(); return code; }
  // He had left them in the middle of a life. k: what is kept of it (src/game/kept.js). They take him back where they are now; when nobody is there any more he goes on alone, and the door stays open behind him.
  // Resolves once he looks for them; the game begins by itself.
  returns(k) {
    if (this.state === 'seated' && this.code === k.party.code && this.others.length) { this.lives = k; this.set('seeking'); this.asks(); this.knock(); return Promise.resolve(); }          // he is at their door already
    if (this.state !== 'alone') this.close(); this.lives = k; return this.join(k.party.code);
  }
  // He begins another life instead: he goes away from those who are in the middle of the one he had left. Whoever waits with him at the door stays.
  fresh() { if (this.guest && (this.running || this.me < 0)) this.close(); }
  // Nobody has answered.
  async goesOn() {
    const k = this.lives, { seat, epoch } = k.party, game = await this.game; if (this.lives !== k || !game) return; this.lives = null; clearInterval(this.timer); const { run } = game, here = k.live && run.life === k.life && run.state === 'place';
    if (this.link) { this.seats = [null, null, null]; this.seats[seat] = this.link.id; this.trouble = null; this.life = k.life; this.begun = { life: k.life, seed: k.seed, at: k.asked, meta: k.past }; this.playing = true; await this.ties(game); this.net.life = k.life; this.net.next = epoch || k.life * 100 + 1; if (here) this.net.adopts(this.net.next); this.set('open'); } else this.close();
    if (here) return; if (k.live) { this.playing = false; if (run.state === 'ready') run.open(); return; } run.comesBack(k); this.tell('start');
  }
  // They are there, and this is where: the same life, and the place they are in.
  async within(i) {
    const k = this.lives; this.lives = null; const game = await this.game; if (!game || this.me < 0) return; const { run } = game; if (k.live && run.life === k.life) { const n = kept(run); if (n) { k.now = n.now; k.door = n.door; } }
    this.life = i.start.life; this.begun = i.start; this.playing = true; this.running = false; this.net?.dispose(); this.net = null; await this.ties(game); const { net } = this, { seed, at, meta, life } = i.start, same = i.epoch === k.party.epoch && i.door.node.id === k.door.node.id;
    this.seated(); net.begin(life); net.next = i.epoch; net.forced = i.crowd; this.tell('start'); run.joined({ ...at, seed, meta, life, own: k.own, salt: this.me * 7919, back: { door: i.door, now: { ...k.now, here: same }, his: k.now.his, look: k.now.his.look, light: lightOf(k, true) } });
  }
  // The others are gone, and it is this phone that has been away: it goes and looks for them, while the life goes on.
  async seeks() { const { run } = (await this.game) || {}, k = run && kept(run); this.loose = false; if (!k?.party || this.others.length || !this.playing) return; k.live = true; this.close(); this.returns(k); }

  // mine: he had opened this door himself, and has loaded the page again. If nobody is in there any more, he sits where he was.
  async join(code, mine = false) { if (this.state !== 'alone') return; this.code = code; this.set('seeking'); if (!(await this.hold(code))) { if (this.lives) this.goesOn(); return; } this.asks(mine); }
  asks(mine = false) {
    const from = (this.since = Date.now()); clearInterval(this.timer); this.timer = setInterval(() => {
      if (this.tying) return; if ((this.me >= 0 && !this.lives) || !this.link) { clearInterval(this.timer); return; } if (this.lives && !this.others.length && Date.now() - from > (this.lives.party.seat ? NEXT : FIRST) * 1000 * Math.min(1, this.patience / PATIENCE)) { this.goesOn(); return; } if (mine && Date.now() - from > MINE * 1000) { clearInterval(this.timer); this.seats[0] = this.link.id; this.trouble = null; this.set('open'); return; }
      this.knock(); if (this.state !== 'seeking' || Date.now() - this.since < this.patience * 1000) return; this.since = Date.now(); if (!this.trouble) { this.trouble = 'nobody'; this.tell('state'); } this.again();
    }, KNOCK * 1000);
  }
  knock(id) { const k = this.lives; this.link?.say({ k: 'knock', v: this.version, at: this.made, ...(k && { back: { life: k.life, seat: k.party.seat, was: k.party.was } }) }, id); }
  // A way that was half open when a phone went to sleep never opens any more: the same door, from nothing.
  async again() {
    if (this.tying || !this.link || this.others.length || this.playing) return; this.tying = true; const { code, link, me } = this; this.link = null; try { await link.close(); if (this.code !== code) return; await this.hold(code); this.since = Date.now(); if (this.code !== code) { this.link?.close(); this.link = null; return; } if (me >= 0 && this.link) { this.seats = [null, null, null]; this.seats[me] = this.link.id; } } finally { this.tying = false; }
  }
  // Somebody looks at this phone again. He may have been away to send the link, and the relays have not waited for him.
  back() { this.asleep = false; this.woke = Date.now(); if (this.loose) { this.seeks(); return; } clearTimeout(this.soon); if (this.state === 'open' && !this.others.length) this.soon = setTimeout(() => { if (this.state === 'open') this.again(); }, BACK * 1000); }
  async hold(code) {
    let l; try { l = await this.tie(code); } catch (e) { console.error('[party]', e); this.trouble = 'relay'; this.set('lost'); return false; }
    this.link = l; const { on } = l; on.join = (id) => this.met(id); on.leave = (id) => this.gone(id); on.say = (m, id) => this.hear(m, id); on.show = (b, id) => { const s = this.seats.indexOf(id); if (s >= 0) this.net?.see(b, s); }; on.trouble = (k) => { if (k === 'path' || k === 'relay') { this.trouble = k; this.tell('trouble'); } }; return true;
  }
  close() { clearInterval(this.timer); clearTimeout(this.soon); this.link?.close(); this.link = null; this.net?.dispose(); this.net = null; this.seats = [null, null, null]; this.code = null; this.trouble = null; this.playing = false; this.life = 0; this.lives = this.begun = null; this.loose = false; this.past.clear(); this.set('alone'); }

  // ---- at the door ----------------------------------------------------------------------------------------------------
  // past: which seat somebody had who could not be reached any more. Both of them have only lost each other: he sits where he was.
  met(id) { this.since = Date.now(); if (this.me < 0) { this.knock(id); return; } const s = this.past.get(id); this.past.delete(id); if (s === undefined || this.seats[s] || this.seats.includes(id)) return; this.seats[s] = id; this.seated(); this.tell('come', s); if (this.first) for (const o of this.others) this.link.say({ k: 'seats', seats: this.seats, playing: this.playing }, o.id); }
  hear(m, id) {
    const seat = this.seats.indexOf(id);
    if (m.k === 'knock') { if (this.me >= 0 && this.first) this.sit(m, id); }
    else if (m.k === 'seats') this.placed(m); else if (m.k === 'no') { if (this.me < 0 && !(m.why === 'full' && this.state === 'seated')) { if (m.why === 'old' && m.at > this.made && this.renew(m.v, this.code, false)) return; this.trouble = null; this.ahead = m.why === 'old' && m.at < this.made; this.set(m.why); } }
    else if (m.k === 'chat') { const t = tidy(m.t); if (seat >= 0 && t) this.tell('chat', seat, { t, n: whose(m.n) }); }
    else if (m.k === 'start') { if (seat >= 0) this.start(m); } else if (seat >= 0) this.net?.hear(m, seat);
  }
  // He says something to all of them, wherever they are (src/ui/chat.js). n: the name he goes by, or null.
  talks(text, n = null) { const t = tidy(text); if (!t || this.me < 0 || !this.link) return; for (const o of this.others) this.link.say({ k: 'chat', t, n }, o.id); this.tell('chat', this.me, { t, n: whose(n) }); }
  // Whichever of the two games is the older one loads itself again, and comes back to the same door.
  // back: he was one of them a moment ago. His place is kept for him, and he is told where they are; while they are on their way he asks once more.
  sit({ v, at = 0, back = null }, id) {
    if (v !== this.version) { if (at > this.made && !this.playing && this.renew(v, this.code, true)) return; this.link.say({ k: 'no', why: 'old', v: this.version, at: this.made }, id); return; } let s = this.seats.indexOf(id), i = null;
    if (back && this.playing && back.life === this.life && this.net) { const { run } = this.net.game, { door } = run; if (run.state !== 'place' || run.leaving || !door) return; if (back.was && back.was !== id && this.seats[back.seat] === back.was) this.gone(back.was); if (s < 0 && !this.seats[back.seat]) s = back.seat; i = { start: this.begun, epoch: this.net.epoch, crowd: run.ctx.build.crowd || 0, door: { ...door, his: null, theirs: { ...door.theirs, regard: theirs(run).regard } } }; }
    if (s < 0) s = this.seats.indexOf(null); if (s < 0) { this.link.say({ k: 'no', why: 'full' }, id); return; }
    this.seats[s] = id; for (const o of this.others) this.link.say({ k: 'seats', seats: this.seats, playing: this.playing, ...(o.id === id && i && { in: i }) }, o.id); this.seated(); this.tell('come', s);
  }
  // Whoever tells him may not have found the third one again yet.
  placed({ seats: said, playing, in: i }) { const was = this.seats, seats = said.map((id, s) => id || (was[s] && !said.includes(was[s]) && this.link.reaches(was[s]) ? was[s] : null)); this.seats = seats; if (this.me < 0) return; clearInterval(this.timer); this.trouble = null; this.running = playing && !i; this.set('seated'); if (i && this.lives) { this.within(i); return; } this.lives = null; this.seated(); seats.forEach((id, s) => { if (id && id !== was[s]) this.tell('come', s); }); }
  gone(id) { const s = this.seats.indexOf(id); if (s < 0) return; this.seats[s] = null; this.past.set(id, s); this.net?.leaves(s); this.tell('leave', s); if (this.state === 'seated' && !this.others.length && !this.playing) { this.trouble = 'nobody'; this.tell('state'); }
    if (this.playing && !this.others.length) { this.loose = this.asleep || Date.now() - this.woke < WOKE * 1000; if (this.loose && !this.asleep) this.seeks(); }
  }

  // ---- when it begins ---------------------------------------------------------------------------------------------------
  // The first of them has touched the eye: it opens on all the phones at once, and not when his own has finished.
  async begins() { if (!this.guest && this.state !== 'open') return; if (this.guest && this.me < 0) { this.close(); return; } const game = await this.game; if (game && this.first && this.others.length && !(this.life && game.run.life === this.life)) this.launch(game.run); }
  // Everything that has a part in how the way is drawn (src/world/plan.js) is his, for all of them: with one thing less, they would be on two different ways.
  launch(run) { const m = run.ctx.meta, start = { k: 'start', by: this.me, life: this.life + 1, seed: run.seed, at: run.asked, meta: { runs: m.runs, deaths: m.deaths, victories: m.victories, depth: m.depth, last: lies(m, run.seed), older: [], road: m.road, leaves: m.leaves || null, pawn: m.pawn || null } }; for (const o of this.others) this.link.say(start, o.id); this.start(start, true); }
  // Called by the game each time a life is about to open. False: not yet, or not like this; whoever is first will say when.
  through(run) {
    if (this.life && run.life === this.life) return true; if (this.state === 'alone' || this.state === 'opening') return true;
    if (this.guest && this.me < 0) { this.tell('wait'); return false; }
    if (!this.first) { this.tell('wait'); return false; } if (!this.others.length) { this.playing = false; this.net?.dispose(); this.net = null; return true; }
    this.launch(run); return false;
  }
  async start(m, own = false) {
    const [game] = await Promise.all([this.game, import('./net.js')]); if (!game || this.me < 0 || m.life <= this.life) return; this.life = m.life; this.begun = m; this.lives = null; this.playing = true; if (!own) this.set('seated');
    await this.ties(game);
    this.seated(); this.net.begin(m.life); this.tell('start'); game.run.joined({ ...m.at, seed: m.seed, meta: m.meta, life: m.life, own, by: m.by, salt: this.me * 7919 });
  }
  async ties(game) { const { Net } = await import('./net.js'); if (!this.net) this.net = new Net(game, { seat: this.me, say: (w, seat) => { const id = seat === undefined ? null : this.seats[seat]; if (seat !== undefined && !id) return; if (id) this.link?.say(w, id); else for (const o of this.others) this.link?.say(w, o.id); }, show: (b) => { for (const o of this.others) this.link?.show(b, o.id); }, ...Object.fromEntries(Object.entries(this.o).filter(([, v]) => v !== undefined)) }); }
  // The game knows who is there.
  seated() { const n = this.net; if (!n) return; for (const a of [...n.allies]) if (this.seats[a.seat] !== a.id) n.leaves(a.seat); for (const o of this.others) n.comes(o.seat, o.id); }
  // Nobody looks at this phone any more.
  away() { this.asleep = true; if (this.net?.busy && this.playing) this.net.say('away'); }
}
