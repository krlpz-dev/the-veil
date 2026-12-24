// Those who play together, before, between and after their lives: who is there, which seat is whose, and when it begins.
//   alone     nobody has been asked
//   opening   the door is being opened     open   it is, and the code is known: whoever has it can come in
//   seeking   he has been invited, and looks for the others     seated   he has a place, and waits for the first of them
//   full, old, lost     no place left; their game is not the same as his, and loading the page again has not helped; no way leads to them
// The first seat opened the door. Should he leave, whoever sits next is the first one: seats do not change, and the door stays open.
export { SEATS } from './seats.js';
const LETTERS = 'abcdefghjkmnpqrstuvwxyz23456789', LENGTH = 10, PATIENCE = 25, MINE = 7, KNOCK = 2.5, BACK = 3;      // nothing that can be read for something else; seconds before one says that nobody has been found, and begins again from nothing; seconds a phone that has been looked at again waits for somebody
export const codeOf = (h) => { const m = /[#&]([jh])=([a-z0-9]{6,20})\b/.exec(h || ''); return m && { host: m[1] === 'h', code: m[2] }; };
export const newCode = (random = crypto.getRandomValues(new Uint8Array(LENGTH))) => Array.from(random, (b) => LETTERS[b % LETTERS.length]).join('');

export class Party {
  // tie(code): a promise of a link (link.js). game: a promise of the game. version, made: of what is played, and when it was made. renew(version, code, host): loads the page again to have that one; false when it has not helped. clock, delay, patience: tests.
 
  constructor({ tie, game, version = '0', made = 0, renew = () => false, patience = PATIENCE, clock, delay }) { this.tie = tie; this.game = Promise.resolve(game); this.version = version; this.made = made; this.renew = renew; this.patience = patience; this.o = { clock, delay }; this.state = 'alone'; this.code = null; this.link = null; this.seats = [null, null, null]; this.net = null; this.life = 0; this.trouble = null; this.playing = false; this.heard = new Set(); }
  on(f) { this.heard.add(f); return () => this.heard.delete(f); }
  tell(what, seat) { for (const f of [...this.heard]) f(what, seat); }
  set(state) { if (this.state !== state) { this.state = state; this.tell('state'); } }

  get me() { return this.link ? this.seats.indexOf(this.link.id) : -1; }
  get others() { return this.seats.map((id, seat) => ({ id, seat })).filter((o) => o.id && o.id !== this.link?.id); }
  get size() { return this.seats.filter(Boolean).length; }
  // He sits before everybody else: he says when it begins.
  get first() { const s = this.seats.findIndex((id, i) => id && !this.net?.ally(i)?.away); return s < 0 || this.seats[s] === this.link?.id; }
  get guest() { return ['seeking', 'seated', 'full', 'old', 'lost'].includes(this.state); }

  async open(code = newCode()) { if (this.state !== 'alone') return this.code; this.code = code; this.set('opening'); if (!(await this.hold(code))) return null; this.seats[0] = this.link.id; this.set('open'); this.seated(); return code; }
  // mine: he had opened this door himself, and has loaded the page again. If nobody is in there any more, he sits where he was.
  async join(code, mine = false) { if (this.state !== 'alone') return; this.code = code; this.set('seeking'); if (!(await this.hold(code))) return; const from = (this.since = Date.now());
    this.timer = setInterval(() => {
      if (this.tying) return; if (this.me >= 0 || !this.link) { clearInterval(this.timer); return; } if (mine && Date.now() - from > MINE * 1000) { clearInterval(this.timer); this.seats[0] = this.link.id; this.trouble = null; this.set('open'); return; }
      this.knock(); if (this.state !== 'seeking' || Date.now() - this.since < this.patience * 1000) return; this.since = Date.now(); if (!this.trouble) { this.trouble = 'nobody'; this.tell('state'); } this.again();
    }, KNOCK * 1000);
  }
  knock(id) { this.link?.say({ k: 'knock', v: this.version, at: this.made }, id); }
  // A way that was half open when a phone went to sleep never opens any more: the same door, from nothing.
  async again() {
    if (this.tying || !this.link || this.others.length || this.playing) return; this.tying = true; const { code, link, me } = this; this.link = null; try { await link.close(); if (this.code !== code) return; await this.hold(code); this.since = Date.now(); if (this.code !== code) { this.link?.close(); this.link = null; return; } if (me >= 0 && this.link) { this.seats = [null, null, null]; this.seats[me] = this.link.id; } } finally { this.tying = false; }
  }
  // Somebody looks at this phone again. He may have been away to send the link, and the relays have not waited for him.
  back() { clearTimeout(this.soon); if (this.state === 'open' && !this.others.length) this.soon = setTimeout(() => { if (this.state === 'open') this.again(); }, BACK * 1000); }
  async hold(code) {
    let l; try { l = await this.tie(code); } catch (e) { console.error('[party]', e); this.trouble = 'relay'; this.set('lost'); return false; }
    this.link = l; const { on } = l; on.join = (id) => this.met(id); on.leave = (id) => this.gone(id); on.say = (m, id) => this.hear(m, id); on.show = (b, id) => { const s = this.seats.indexOf(id); if (s >= 0) this.net?.see(b, s); }; on.trouble = (k) => { if (k === 'path' || k === 'relay') { this.trouble = k; this.tell('trouble'); } }; return true;
  }
  close() { clearInterval(this.timer); clearTimeout(this.soon); this.link?.close(); this.link = null; this.net?.dispose(); this.net = null; this.seats = [null, null, null]; this.code = null; this.trouble = null; this.playing = false; this.life = 0; this.set('alone'); }

  // ---- at the door ----------------------------------------------------------------------------------------------------
  met(id) { this.since = Date.now(); if (this.me < 0) this.knock(id); }
  hear(m, id) {
    const seat = this.seats.indexOf(id);
    if (m.k === 'knock') { if (this.me >= 0 && this.first) this.sit(m, id); }
    else if (m.k === 'seats') this.placed(m); else if (m.k === 'no') { if (this.me < 0 && !(m.why === 'full' && this.state === 'seated')) { if (m.why === 'old' && m.at > this.made && this.renew(m.v, this.code, false)) return; this.trouble = null; this.set(m.why); } }
    else if (m.k === 'start') { if (seat >= 0) this.start(m); } else if (seat >= 0) this.net?.hear(m, seat);
  }
  // Whichever of the two games is the older one loads itself again, and comes back to the same door.
  sit({ v, at = 0 }, id) {
    if (v !== this.version) { if (at > this.made && !this.playing && this.renew(v, this.code, true)) return; this.link.say({ k: 'no', why: 'old', v: this.version, at: this.made }, id); return; } let s = this.seats.indexOf(id); if (s < 0) s = this.seats.indexOf(null); if (s < 0) { this.link.say({ k: 'no', why: 'full' }, id); return; }
    this.seats[s] = id; for (const o of this.others) this.link.say({ k: 'seats', seats: this.seats, playing: this.playing }, o.id); this.seated(); this.tell('come', s);
  }
  placed({ seats, playing }) { const was = this.seats; this.seats = seats; if (this.me < 0) return; clearInterval(this.timer); this.trouble = null; this.running = playing; this.set('seated'); this.seated(); seats.forEach((id, s) => { if (id && id !== was[s]) this.tell('come', s); }); }
  gone(id) { const s = this.seats.indexOf(id); if (s < 0) return; this.seats[s] = null; this.net?.leaves(s); this.tell('leave', s); if (this.state === 'seated' && !this.others.length && !this.playing) { this.trouble = 'nobody'; this.tell('state'); } }

  // ---- when it begins ---------------------------------------------------------------------------------------------------
  // The first of them has touched the eye: it opens on all the phones at once, and not when his own has finished.
  async begins() { if (!this.guest && this.state !== 'open') return; if (this.guest && this.me < 0) { this.close(); return; } const game = await this.game; if (game && this.first && this.others.length && !(this.life && game.run.life === this.life)) this.launch(game.run); }
  launch(run) { const m = run.ctx.meta, start = { k: 'start', life: this.life + 1, seed: run.seed, at: run.asked, meta: { runs: m.runs, deaths: m.deaths, victories: m.victories, depth: m.depth, last: m.last, road: m.road } }; for (const o of this.others) this.link.say(start, o.id); this.start(start, true); }
  // Called by the game each time a life is about to open. False: not yet, or not like this; whoever is first will say when.
  through(run) {
    if (this.life && run.life === this.life) return true; if (this.state === 'alone' || this.state === 'opening') return true;
    if (this.guest && this.me < 0) { this.tell('wait'); return false; }
    if (!this.first) { this.tell('wait'); return false; } if (!this.others.length) { this.playing = false; this.net?.dispose(); this.net = null; return true; }
    this.launch(run); return false;
  }
  async start(m, own = false) {
    const [game, { Net }] = await Promise.all([this.game, import('./net.js')]); if (!game || this.me < 0 || m.life <= this.life) return; this.life = m.life; this.playing = true; if (!own) this.set('seated');
    if (!this.net) this.net = new Net(game, { seat: this.me, say: (w, seat) => { const id = seat === undefined ? null : this.seats[seat]; if (seat !== undefined && !id) return; if (id) this.link?.say(w, id); else for (const o of this.others) this.link?.say(w, o.id); }, show: (b) => { for (const o of this.others) this.link?.show(b, o.id); }, ...Object.fromEntries(Object.entries(this.o).filter(([, v]) => v !== undefined)) });
    this.seated(); this.net.begin(m.life); this.tell('start'); game.run.joined({ ...m.at, seed: m.seed, meta: m.meta, life: m.life, own, salt: this.me * 7919 });
  }
  // The game knows who is there.
  seated() { const n = this.net; if (!n) return; for (const a of [...n.allies]) if (this.seats[a.seat] !== a.id) n.leaves(a.seat); for (const o of this.others) n.comes(o.seat, o.id); }
  // Nobody looks at this phone any more.
  away() { if (this.net?.busy && this.playing) this.net.say('away'); }
}
