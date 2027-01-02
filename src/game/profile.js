// What stays of whoever plays, from one life to the next: what he has met (the grimoire, src/data/book.js), what he has done (src/data/feats.js), and the figures behind both. Nothing in here changes a life: the game gives him nothing for it.
// It is kept on his phone, beside the save of the game and apart from it, and like it never throws. It is made to be joined with another one of his (an account, a second phone): merge() loses nothing and counts nothing twice.
//   id, name, face, born     which one, what he is called or null, the round picture he goes by or null (src/data/avatars.js), since when (ms)
//   home               who waits for him on the first screen (src/data/homes.js): the one he has chosen, 'newest' when he wants the last who has come, null when he has never said
//   found              { 'arms.epee': when }: the pages that are written
//   fresh              those he has not looked at yet, here
//   done               { kills_50: when }: the deeds
//   sums               { device: { kills: 12 } }: what adds up, counted apart on each phone
//   tops               { step: 5 }: the best of them
//   past               the last lives, the newest first: { t: when it ended, who, land: 'foret_souche', by: who killed him, m, s, n: metres, seconds, how many he killed, on: { held, top, legs, cape }, vows: what he had sworn, won, back: when what he had was taken back }
//   days               the roads of the day he has tried (src/data/daily.js): { '2026-12-25': { m, n, p, won } }: metres, how many he killed, places
//   anew               when he has begun his grimoire again (ms), or 0: what another phone has from before that no longer counts (older)
import { FEATS } from '../data/feats.js';
import { CHAPTERS, entry } from '../data/book.js';
import { ALL as SLEEPERS, FIRST, SURVIVORS, near, wakes } from '../data/survivors.js';
import { DAY } from '../data/daily.js';
import { FACE } from '../data/avatars.js';
import { open } from '../data/graces.js';
import { OPENS as SWEARS } from '../data/oaths.js';
import { JEWELS } from '../data/jewels.js';
import { loadMeta } from './meta.js';
import { shop } from './shop.js';

export const KEY = 'the-veil-profile', LONGEST = 18;
const NAME = /^[a-z][\w.]{0,47}$/i, num = (v) => (Number.isFinite(v) && v > 0 ? v : 0), group = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
const figures = (o) => Object.fromEntries(Object.entries(group(o)).filter(([k, v]) => NAME.test(k) && num(v)));
const PAST = 30, WORD = /^[a-z_0-9]{1,32}$/i, word = (s) => (typeof s === 'string' && WORD.test(s) ? s : null);
// One of the lives he has had.
function life(o) {
  o = group(o); const on = group(o.on); if (!num(o.t)) return null;
  return { t: o.t, who: word(o.who) || FIRST, land: word(o.land), by: word(o.by), m: Math.round(num(o.m)), s: Math.round(num(o.s)), n: Math.round(num(o.n)), on: Object.fromEntries(['held', 'top', 'legs', 'cape'].filter((k) => word(on[k])).map((k) => [k, on[k]])), ...(Array.isArray(o.vows) && o.vows.length && { vows: o.vows.filter(word).slice(0, 9) }), ...(o.won === true && { won: true }), ...(o.hand === true && { hand: true }), ...(num(o.back) && { back: o.back }) };
}
const lives = (...l) => { const m = new Map(); for (const o of l.flat().map(life)) if (o) { const had = m.get(o.t); m.set(o.t, had?.back ? had : o); } return [...m.values()].sort((a, b) => b.t - a.t).slice(0, PAST); };
// The roads of the day: one try for each day, and of two phones the one that went farther.
const road = (o) => { o = group(o); return { m: Math.round(num(o.m)), n: Math.round(num(o.n)), p: Math.round(num(o.p)), ...(o.won === true && { won: true }) }; };
const roads = (...l) => { const out = {}; for (const [d, o] of l.flatMap((q) => Object.entries(group(q)))) if (DAY.test(d)) { const r = road(o); if (!out[d] || r.m > out[d].m) out[d] = r; } return Object.fromEntries(Object.keys(out).sort().reverse().slice(0, PAST).map((d) => [d, out[d]])); };
const some = () => Math.random().toString(36).slice(2, 12).padEnd(10, '0');
export const called = (s) => (typeof s === 'string' ? s.replace(/[\u0000-\u001f<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, LONGEST) : '') || null;

// The same, in the letters the blackletter has (public/assets/fonts), and as the base takes it (tools/firestore.rules): two of them at least. An accent it does not know falls off. null: that is no name.
const OTHER = /[^A-Za-z0-9ÀÂÆÇÈÉÊËÎÏÔÙÛàâäæçèéêëîïôöùûüŒœ .'’_-]/g;
export const lettered = (s) => String(s ?? '').normalize('NFC').replace(OTHER, (c) => c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')).replace(OTHER, '').replace(/ +/g, ' ').replace(/^ /, '').slice(0, LONGEST);
export const nameable = (s) => { const n = lettered(s).trim(); return n.length >= 2 && /[^ .'’_-]/.test(n) ? n : null; };

export const freshProfile = (now = Date.now()) => ({ v: 1, id: 'p' + some(), device: 'd' + some(), name: null, face: null, home: null, born: now, found: {}, fresh: [], done: {}, sums: {}, tops: {}, past: [], days: {}, anew: 0 });
// Anything at all becomes something one can trust. A page or a deed the game does not know any more stays: it may come back.
export function cleanProfile(raw) {
  const p = freshProfile(), r = group(raw); for (const k of ['id', 'device']) if (typeof r[k] === 'string' && NAME.test(r[k])) p[k] = r[k];
  p.name = called(r.name); p.face = typeof r.face === 'string' && FACE.test(r.face) ? r.face : null; p.home = word(r.home); p.born = num(r.born) || p.born; p.anew = num(r.anew); p.found = figures(r.found); p.done = figures(r.done); p.tops = figures(r.tops);
  p.fresh = Array.isArray(r.fresh) ? [...new Set(r.fresh)].filter((k) => p.found[k]) : []; for (const [d, o] of Object.entries(group(r.sums))) if (NAME.test(d)) p.sums[d] = figures(o);
  p.past = lives(Array.isArray(r.past) ? r.past : []); p.days = roads(r.days); return p;
}
const both = (a, b, f) => { const out = { ...a }; for (const k in b) out[k] = k in out ? f(out[k], b[k]) : b[k]; return out; };
// What is left of a profile when he begins his grimoire again: himself, the lives he has had, the roads of the day, his stigmata and what they have bought (stigmata.js, graces.js), the first screens that have come. No page, no deed, and none of the figures that would bring them back at once.
const STAYS = /^(glow|glow_out|glow_back|(up|dn|paid|back)\..+)$/, HOLDS = /^(home|up_at\..+)$/, only = (o, re) => Object.fromEntries(Object.entries(o).filter(([k]) => re.test(k)));
export const older = (p, anew) => ({ ...p, found: {}, fresh: [], done: {}, sums: Object.fromEntries(Object.entries(p.sums).map(([d, o]) => [d, only(o, STAYS)])), tops: only(p.tops, HOLDS), anew });
// Two profiles of the same man. a is the one of this phone. When one of them has been begun again since, the other brings only what that would have left.
export function merge(a, b) {
  const anew = Math.max(a.anew, b.anew); if (a.anew < anew) a = older(a, anew); if (b.anew < anew) b = older(b, anew);
  const found = both(a.found, b.found, Math.min), sums = both(a.sums, b.sums, (x, y) => both(x, y, Math.max));
  return { ...a, id: a.born <= b.born ? a.id : b.id, name: a.name || b.name, face: a.face || b.face, home: a.home || b.home || null, born: Math.min(a.born, b.born), found, fresh: [...a.fresh, ...Object.keys(b.found).filter((k) => !a.found[k] && b.fresh.includes(k))], done: both(a.done, b.done, Math.min), sums, tops: both(a.tops, b.tops, Math.max), past: lives(a.past, b.past), days: roads(a.days, b.days) };
}

// The marks of one who sleeps again since then (survivors.js) are given back: he is nobody's when he wakes. They are known by the last time he was raised, which is before it.
// What is given back is written under a name of its own, one for each of them, and not under the one of a phone: two phones that both do it have done it once (merge).
export function returns(p) {
  if (!p.anew) return p; const all = {}, sums = { ...p.sums }; for (const o of Object.values(p.sums)) for (const k in o) all[k] = (all[k] || 0) + o[k]; const left = (a, b) => Math.max(0, (all[a] || 0) - (all[b] || 0));
  for (const id of SLEEPERS) {
    if (!SURVIVORS[id].opens || (p.tops['up_at.' + id] || 0) >= p.anew) continue; const own = 'anew_' + id, o = { ...sums[own] }, gives = (k, n) => { if (n > 0) { o[k] = (o[k] || 0) + n; sums[own] = o; } };
    for (const k in all) if (k.startsWith(`up.${id}.`)) gives('dn' + k.slice(2), left(k, 'dn' + k.slice(2))); const n = left('paid.' + id, 'back.' + id); gives('back.' + id, n); gives('glow_back', n);
  }
  return { ...p, sums };
}

function box() { try { return globalThis.localStorage ?? null; } catch { return null; } }

export class Profile {
  constructor(store = box(), clock = () => Date.now(), sold = shop) { this.shop = sold; this.store = store; this.clock = clock; this.ears = new Set(); this.read(); }
  read() {
    let raw = null; try { raw = JSON.parse(this.store.getItem(KEY)); } catch { /* nothing has been kept */ }
    this.p = raw ? cleanProfile(raw) : freshProfile(this.clock()); this.settles(); if (!raw) this.before(); this.quiet = true; this.rouses(); this.quiet = false; this.dirty = false;
  }
  // What he has bought for those who sleep again comes back to him, and nobody who sleeps has a page.
  settles() { this.p = returns(this.p); this.adds(); for (const id of SLEEPERS) if (SURVIVORS[id].opens && !wakes(this, id)) { const k = 'survivors.' + id; delete this.p.found[k]; this.p.fresh = this.p.fresh.filter((q) => q !== k); } }
  adds() { this.all = {}; for (const o of Object.values(this.p.sums)) for (const k in o) this.all[k] = (this.all[k] || 0) + o[k]; }
  // Whoever has played before there was a grimoire does not begin at nothing.
  before() { let m; try { m = loadMeta(this.store); } catch { return; } this.quiet = true; for (const [k, v] of [['kills', m.kills], ['deaths', m.deaths], ['lives', m.runs], ['ends', m.victories]]) if (v) this.add(k, v); if (m.runs) this.most('step', m.best); this.quiet = false; }
  // silent: whoever is told that it has been kept is not (cloud.js: he has just done it).
  save(silent = false) { if (!this.dirty) return true; try { this.store.setItem(KEY, JSON.stringify(this.p)); this.dirty = false; } catch { return false; } if (!silent) for (const f of this.ears) f({ what: 'saved' }); return true; }
  // He begins his grimoire again. His other phones do the same as soon as they hear of it (merge).
  forgets() { this.p = older(this.p, Math.max(this.clock(), this.p.anew + 1)); this.settles(); this.dirty = true; return this.save(); }
  // Somebody else's account on this phone: what was here is in his own already.
  empties() { this.p = freshProfile(this.clock()); this.adds(); this.dirty = true; this.save(); }
  // fn({ what: 'found' | 'done' | 'saved', id }): something new, or it has been kept. Gives back how not to hear it any more.
  on(fn) { this.ears.add(fn); return () => this.ears.delete(fn); }
  tell(e) { this.dirty = true; if (!this.quiet) for (const f of this.ears) f(e); }

  // ---- what one asks it -------------------------------------------------------------------------------------------------
  // Has he done this? id: of src/data/feats.js
  has(id) { return !!this.p.done[id]; }
  // Is this page written? key: 'arms.epee'
  knows(key) { return !!this.p.found[key]; }
  // Can this jewel be found? It has to have appeared in the grimoire first: the deed it waits for is done, or it waits for none.
  opens(id) { const j = JEWELS[id]; return !j || !j.deed || this.has(j.deed); }
  // What a page looks like: 'found', 'seen' (it has appeared, he has not had it yet) or null (black).
  state(e) { return this.knows(e.key) ? 'found' : e.sworn ? (this.has(SWEARS) ? 'seen' : null) : e.asked ? (open(this, e.id) ? 'seen' : null) : e.jewel && this.opens(e.id) ? 'seen' : null; }
  sum(k) { return this.all[k] || 0; }
  // How many different ones have been counted under that name: 'cast.' for the spells he has sent.
  many(start) { return Object.keys(this.all).filter((k) => k.startsWith(start)).length; }
  top(k) { return this.p.tops[k] || 0; }
  written(chapter) { let n = 0; for (const c of CHAPTERS) if (!chapter || c.id === chapter) for (const e of c.list) if (this.p.found[e.key]) n++; return n; }
  // How far along a deed is: [so far, how much it takes].
  along(id) { const f = FEATS[id], of = f.all !== undefined ? CHAPTERS.find((c) => c.id === f.all)?.list.length ?? Infinity : 0, n = f.n ?? of; return [Math.min(n, f.sum ? this.sum(f.sum) : f.top ? this.top(f.top) : f.pages ? this.written() : this.written(f.all)), n]; }

  // ---- what one tells it ------------------------------------------------------------------------------------------------
  add(k, n = 1) { if (!(n > 0)) return; const o = (this.p.sums[this.p.device] ||= {}); o[k] = (o[k] || 0) + n; this.all[k] = (this.all[k] || 0) + n; this.dirty = true; this.weighs(BY.sum[k]); }
  most(k, v) { if (!(v > this.top(k))) return; this.p.tops[k] = v; this.dirty = true; this.weighs(BY.top[k]); }
  // A page is written. False: it already was, or there is none for this.
  finds(key) {
    if (this.p.found[key] || !entry(key)) return false; this.p.found[key] = this.clock(); this.p.fresh.push(key); this.tell({ what: 'found', id: key }); this.weighs(BY.all[key.slice(0, key.indexOf('.'))]); this.weighs(BY.pages); this.rouses(); return true;
  }
  weighs(list) { for (const id of list || []) if (!this.has(id)) { const [v, n] = this.along(id); if (v >= n) this.earns(id); } }
  earns(id) { if (this.has(id) || !FEATS[id]) return false; this.p.done[id] = this.clock(); this.tell({ what: 'done', id }); this.rouses(); return true; }
  // Whoever may get up from now on (src/data/survivors.js) has his page. The first of them has one as soon as there has been a life.
  rouses() { for (const id of SLEEPERS) if (SURVIVORS[id].opens ? wakes(this, id) : this.sum('lives') > 0) this.finds('survivors.' + id); }
  // What this one waits for: [so far, how much it takes].
  near(id) { return near(this, id); }
  // A life is over. And later: somebody has taken back what he had.
  // The road of the day: the first time it is a try, and then it is what that try has come to.
  tries(day, o) { const { days } = this.p; if (!days[day]) this.add('daily'); this.p.days = roads({ ...days, [day]: null }, { [day]: o }); this.dirty = true; }
  buries(o) { this.p.past = lives([o], this.p.past); this.dirty = true; }
  heir(t) { const o = this.p.past.find((q) => q.t === t); if (o && !o.back) { o.back = this.clock(); this.dirty = true; } }
  // How that life ended is known a little later than that it has.
  frees() { const o = this.p.past[0]; if (o?.won) { o.hand = true; this.dirty = true; } }
  looked(key) { const i = this.p.fresh.indexOf(key); if (i >= 0) { this.p.fresh.splice(i, 1); this.dirty = true; } }
  rename(s, face = this.p.face) { this.p.name = called(s); this.p.face = face; this.dirty = true; this.save(); }
  houses(id) { this.p.home = word(id); this.dirty = true; this.save(); }
  // Another one of his comes in.
  joins(raw, silent = false) { this.p = merge(this.p, cleanProfile(raw)); this.adds(); this.dirty = true; for (const id in FEATS) this.weighs([id]); this.settles(); this.save(silent); }
}
// Which deeds a figure can bring.
const BY = { sum: {}, top: {}, all: {}, pages: [] };
for (const [id, f] of Object.entries(FEATS)) if (f.pages) BY.pages.push(id); else for (const k of ['sum', 'top', 'all']) if (f[k]) (BY[k][f[k]] ||= []).push(id);

// The one of whoever holds this phone. The title reads it before there is a game.
export const profile = new Profile();
