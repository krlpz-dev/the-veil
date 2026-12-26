import { pathOf, wordAt } from '../data/texts.js';

// A painting, or somebody who speaks: whoever comes across it, all of them see it, and the night stops for all of them. Nobody can be touched while it lasts, and it goes on for everybody at the same time.
// He who has begun it answers, and the others see what he answers. When he is not there any more, or when his phone says nothing, the night goes on without him.
//   by      the seat of whoever has begun it, or null          mine      it is he
//   opens   he begins: what it is (a page of the interface: ui.meet, ui.vision...), and what is on it. closes: he has seen the end of it, and waits for the others
//   Two of them in the same instant: the first seat is the one that is seen by all, and the other page closes.
const GRACE = 4.5, REST = 0.9;                                                   // seconds the last of them has to see the end of it; that nobody strikes afterwards
const WORDS = /^[^a-z_]|\s/;                                                      // what is written for somebody, and not a name of the game
// Each of them reads it in his own language: what is said is sent by its place in the texts. What has been put together for the occasion goes as it is.
export const pack = (v) => { if (typeof v === 'string') { const p = WORDS.test(v) && pathOf(v); return p ? { $t: p } : v; } if (Array.isArray(v)) return v.map((q) => pack(q) ?? null); if (!v || typeof v !== 'object') return typeof v === 'function' ? undefined : v; const o = {}; for (const k in v) { const q = pack(v[k]); if (q !== undefined) o[k] = q; } return o; };
export const unpack = (v) => { if (Array.isArray(v)) return v.map(unpack); if (!v || typeof v !== 'object') return v; if (v.$t) return wordAt(v.$t) ?? ''; const o = {}; for (const k in v) o[k] = unpack(v[k]); return o; };
// What each of them would have seen by himself a moment later: he has seen it.
const SEEN = {
  view: (run, id) => { run.views.shown.add(id); run.views.since = 0; run.views.here = true; run.views.wish = null; if (!run.tried) run.g.remember(run.ctx.kit.meta.sees, id); },
  faced: (run, type) => run.nave.seen(type),
  herald: (run) => { run.views.here = true; run.views.since = 0; if (run.views.wish?.art) run.views.wish = null; },
  lake: (run) => { const { lake } = run; if (lake.at && lake.state === 'far') { lake.state = 'there'; run.ctx.bus.emit('deed', { of: 'dame' }); } },
  ledge: (run) => { run.ledge.waits = false; run.ledge.seen = true; },
};

export class Show {
  constructor(net) { this.net = net; this.ctx = net.ctx; this.n = 0; this.by = null; this.held = false; this.el = null; this.waits = new Set(); this.had = new Set(); if (this.ctx.ui) this.ctx.ui.brought = (id) => { if (net.busy) this.say('brings', { id }); }; }
  dispose() { this.drops(); if (this.ctx.ui) this.ctx.ui.brought = null; }
  get on() { return this.by !== null; }
  get mine() { return this.by === this.net.seat; }
  get run() { return this.net.game.run; }
  say(w, m = {}, seat) { this.net.say('show', { w, n: this.n, ...m }, seat); }
  label(seat) { return this.ctx.ui.texts?.PARTY?.seats?.[seat] || `J${seat + 1}`; }

  stops() { if (this.held) return; this.held = true; this.run.pause(); }
  // The night goes on.
  frees() { this.by = null; this.turn = null; this.what = null; if (!this.held) return; this.held = false; this.run.resume(); const { director } = this.ctx; director.mercy = Math.max(director.mercy || 0, director.time + REST); }
  // They are somewhere else, or he is alone again: whatever is on the glass goes too.
  drops() { this.had.clear(); if (!this.on) return; const { el } = this; this.frees(); this.shuts(el); }
  shuts(el = this.el) { const { ui } = this.ctx; this.el = null; if (el && ui.screen === el) ui.close?.(el); }

  // ---- whoever has begun it ----------------------------------------------------------------------------------------------
  // Gives back the page as he has to open it, or null: somebody else was there first.
  opens(what, page, tag) {
    if (this.on) return null; const { seat } = this.net; this.n = this.n + 1; this.by = seat; this.picks = []; this.waits = new Set(this.net.allies.filter((a) => a.here).map((a) => a.seat)); this.what = { what, p: pack(page), ...(tag && { tag }) }; this.stops(); this.say('opens', this.what);
    const n = this.n; return { ...page, shared: true, by: this.label(seat), picked: (how, given) => { if (!this.mine || this.n !== n) return; const m = { how, given }; this.picks.push(m); this.say('picks', m); } };
  }
  // He was about to see it by himself when somebody else did.
  knows(tag) { return !!tag && this.had.has(tag.join()); }
  // cut: he has not waited for the end of it.
  *closes(n, cut) {
    if (!this.mine || this.n !== n) return; this.what = null; this.say('ends', { cut: cut ? 1 : 0 }); let t = 0; const there = () => [...this.waits].some((s) => { const a = this.net.ally(s); return a && !a.away; });
    yield (dt) => (t += dt) > GRACE || !this.mine || this.n !== n || !there(); if (!this.mine || this.n !== n) return; this.say('goes'); this.frees();
  }
  // Somebody comes in while it lasts.
  welcomes(seat) { if (!this.mine || !this.what) return; this.waits.add(seat); this.say('opens', { ...this.what, picks: this.picks }, seat); }

  // ---- the others --------------------------------------------------------------------------------------------------------
  told(m, a) {
    if (m.w === 'brings') { this.ctx.ui.brings?.(m.id, true); return; }                     // he may show it soon: it is fetched here as well, and nobody waits in front of a black page
    if (m.w === 'opens') { this.follows(m, a); return; } if (m.w === 'seen') { if (this.mine && m.n === this.n) this.waits.delete(a.seat); return; }
    if (this.by !== a.seat || this.at !== m.n) return;
    if (m.w === 'picks') { this.queue.push(m); this.turn?.(); } else if (m.w === 'ends') { this.ended = true; this.cut = !!m.cut; this.turn?.(); this.lasts(); } else if (m.w === 'goes') this.over();
  }
  // He has seen the end of it. They see it too, unless he has not waited for it.
  lasts() { if (this.cut) this.state?.leave?.(); else this.state?.ends?.(); }
  over() { const { el } = this; this.frees(); this.shuts(el); }
  async follows({ n, what, p, tag, picks = [] }, a) {
    const { ui } = this.ctx, { run } = this; if (run.leaving || run.state !== 'place') { this.net.say('show', { w: 'seen', n }, a.seat); return; } if (this.on && this.by <= a.seat) return;
    const had = this.el; this.by = a.seat; this.at = n; this.queue = [...picks]; this.ended = this.cut = false; this.turn = this.what = this.state = null; this.stops(); if (had) this.shuts(had); else ui.close?.(); if (tag) { this.had.add(tag.join()); SEEN[tag[0]]?.(run, tag[1]); } if (p.boss) run.lines.known.add(p.boss);
    const still = () => this.by === a.seat && this.at === n;
    // The night has stopped, and he goes on seeing it until the painting is here. When it is over before that, there is nothing to open any more.
    await Promise.all([].concat(p.art || (what === 'dip' ? 'pool' : [])).map((id) => ui.brings?.(id, true))); if (!still()) return; if (this.ended) { this.net.say('show', { w: 'seen', n }, a.seat); return; }
    // What he answers next. null: he has gone without a word.
    const turn = () => new Promise((ok) => { const looks = () => { if (!still()) ok(null); else if (this.queue.length) { this.turn = null; ok(this.queue.shift()); } else if (this.ended) ok(null); else this.turn = looks; }; looks(); });
    const drives = (state) => { if (!still()) return; this.state = state; if (this.ended) this.lasts(); }, page = ui[what]?.({ ...unpack(p), shared: true, by: this.label(a.seat), turn, drives }); this.el = ui.screen;
    try { await page; } catch (e) { console.error(e); } if (!still()) return; this.el = null; this.net.say('show', { w: 'seen', n }, a.seat);
  }
  // Every picture: he who holds the others has gone.
  frame() { if (!this.on || this.mine) return; const a = this.net.ally(this.by); if (!a || a.away) this.over(); }
}
