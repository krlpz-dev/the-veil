import { boxOf, xOf, yOf } from '../core/glass.js';
import { CHAPTERS, PAGES, entry, thingOf } from '../data/book.js';
import { nails } from './nails.js';
import { FEATS, KINS } from '../data/feats.js';
import { clockOf, metres } from '../game/tally.js';
import { profile as mine } from '../game/profile.js';
import { thing } from '../game/things.js';
import { varies } from '../data/weapons.js';
import { closer } from './closer.js';
import { copy, engraved, engraving, ink, picture } from './fine.js';
import { any } from '../data/avatars.js';
import { Avatar } from './avatar.js';
import { official } from './gate.js';
import { persona } from './persona.js';
import { engravedMan, wearing } from './effigy.js';
import { SURVIVORS } from '../data/survivors.js';
import { OATHS } from '../data/oaths.js';
import { EACH, partOf as sectionOf } from '../data/leaves.js';
import { signs, drawing, letters } from './leaf.js';
import { seal } from './oaths.js';
import { bodies } from '../game/bodies.js';
import { loadMeta } from '../game/meta.js';
import { Mark } from './marks.js';
import { INKED, Sheet, grid, hash, image, inkOrder, level, noise, spent } from './press.js';
import { Bend, opened, quill, tomeOf } from './tome.js';
import { Word } from './word.js';

// The grimoire. A great old book, closed by an iron band: it opens on whoever holds it, then its table, then a page for every single thing there is in the game, then his deeds.
// What he has not found is under black ink: a little of its shape comes through, its name is scratched out. The first time he looks at a page that has been written, the ink draws back.
//
//   await book(ui, { profile, at })     over the screen that is open, which waits under it. at: the first page, 'me' (default), a chapter, or a kind of deeds.   Resolves when it is shut
//   A finger pushes the pages, the arrows turn them, a thing one has found is looked at from nearer (closer.js).
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; if (text) e.textContent = text; return e; };
const TURN = 0.72, COMES = 0.32, SHUT = 1, OPENS = 0.75, DRY = 1.1, GONE = 104, COVER = [0, 0.11, 0.36, 0.53, 0.89, 1];                              // seconds: a page, the book comes, how long one sees it shut, the lid, the ink that draws back. Degrees: where a page has left. Where the cover is cut: its corners and its band stay as they are, the leather between them gets longer
const day = (ui, t) => new Date(t).toLocaleDateString(ui.texts.codeOf(ui.texts.tongue), { day: 'numeric', month: 'long', year: 'numeric' });

// What it is made of, fetched before anybody asks for it: it is there at the first touch.
export const binds = (ui) => ['cover', 'open', 'corner'].map((f) => image(`${ui.base}ui/book/${f}.webp`));

async function leather(ui, w, h) {
  const img = await image(`${ui.base}ui/book/cover.webp`), W = Math.round(w * 1.6), H = Math.round(h * 1.6), c = make('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = W; c.height = H; if (!img) { g.fillStyle = '#141b1a'; g.fillRect(0, 0, W, H); return c; }
  const real = img.height * (W / img.width), more = (H - real) / 2; let y = 0; for (let i = 0; i < 5; i++) { const part = (COVER[i + 1] - COVER[i]) * real + (i % 2 ? more : 0); g.drawImage(img, 0, COVER[i] * img.height, img.width, (COVER[i + 1] - COVER[i]) * img.height, 0, y, W, part + 1); y += part; }
  const d = g.getImageData(0, 0, W, H); for (let i = 0; i < W * H; i++) ink(d.data, i, d.data[i * 4 + 1] * 0.86); g.putImageData(d, 0, 0); return c;
}

// The black over a page: `art` (a canvas, or null) hardly comes through it. ink 0..1: how much of it is there.
class Blot {
  constructor(w, h, seed) { const s = (this.s = new Sheet(Math.round(w / grid.dot) + 16, Math.round(h / grid.dot) + 16)); this.seed = seed; this.order = inkOrder(s.w, s.h, seed, 2); this.trace = new Uint8Array(s.w * s.h); this.el = s.canvas; this.el.classList.add('blot5'); this.ink = 1; }
  under(art) {
    const { w, h } = this.s, c = make('canvas'), g = c.getContext('2d', { willReadFrequently: true }), k = Math.min((w - 20) / art.width, (h - 20) / art.height); c.width = w; c.height = h; g.imageSmoothingQuality = 'high'; g.drawImage(art, (w - art.width * k) / 2, (h - art.height * k) / 2, art.width * k, art.height * k);
    const d = g.getImageData(0, 0, w, h).data; for (let i = 0; i < w * h; i++) this.trace[i] = spent((d[i * 4 + 1] * d[i * 4 + 3]) / 255) * 0.9; this.draw(); return this;
  }
  draw(k = this.ink) {
    this.ink = k; const { s, order, trace, seed } = this, { w, h, px } = s, BLACK = 0xfb0d0c0b, LINE = 0xff33342b;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { const e = Math.min(x, y, w - 1 - x, h - 1 - y), rough = noise(x / 11, y / 11, seed) * 9 + noise(x / 3, y / 3, seed + 2) * 3.4, on = e > rough - 0.5 || (e > 1 && hash(x >> 1, y >> 1, seed) > 0.985); px[i] = !on || (k < 1 && order[i] > k * 300 - 22 + ((x + y) & 1) * 9) ? 0 : trace[i] && level(x, y, trace[i]) ? LINE : BLACK; }
    s.put(); return this;
  }
}
// A name nobody can read any more: a few strokes of the pen, one over the other.
function scratch(w, seed) {
  const s = new Sheet(w / grid.dot, 13), { px, w: W, h: H } = s; for (let n = 0; n < 5; n++) { const a = 2 + hash(n, seed, 1) * 8, b = 2 + hash(n, seed, 2) * 8, from = hash(n, seed, 3) * W * 0.08, to = W * (0.9 + hash(n, seed, 4) * 0.1); for (let x = from | 0; x < to; x++) { const y = a + ((b - a) * x) / W + Math.sin(x / (5 + n) + seed) * 1.7, thick = 1 + noise(x / 7, n, seed) * 1.8; for (let q = 0; q < thick; q++) { const Y = Math.round(y + q); if (Y >= 0 && Y < H) px[Y * W + x] = INKED[3]; } } }
  s.put(); return s.canvas;
}
// A long thing lies across its frame: it is larger that way.
function leans(a, w, h) {
  if (a.width < a.height * 1.6) return copy(a, w, h); let best = 0, turn = 0; for (let t = 0; t < 1.5; t += 0.06) { const c = Math.cos(t), s = Math.sin(t), k = Math.min(w / (a.width * c + a.height * s * 0.7), h / (a.width * s + a.height * c * 0.7)); if (k > best) { best = k; turn = t; } }
  const o = make('canvas', '', `width:${w}px;height:${h}px`), k = best * 2, g = o.getContext('2d'); o.width = w * 2; o.height = h * 2; g.imageSmoothingQuality = 'high'; g.translate(w, h); g.rotate(-turn); g.scale(k, k); g.drawImage(a, -a.width / 2, -a.height / 2); return o;
}
// One kind of weapon or garment is not always as rare: its page says nothing of it, the thing itself does.
const rankless = (of, e) => { const t = thingOf(of, e); return t && varies(t.id) ? null : t; };
const seedOf = (key) => [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
// The picture of a page, as it is looked at: a canvas.
export const pictureOf = (ui, e, of) => (of === 'survivor' ? engravedMan(ui, e.id, wearing(e.id)) : of === 'card' ? engraving(ui, e.art) : e.art && of !== 'thing' ? engraved(ui, e.art) : picture(ui, thing(e.id)));

export async function book(ui, { host = ui.screen, profile = ui.profile || mine, at = 'me', turned = false } = {}) {
  const { clock, texts, texts: { BOOK: T } } = ui, el = make('div', 'tome'), keys = host.keys, refit = host.refit; let answer, over = false, near = null; const done = new Promise((ok) => { answer = ok; }); host.covered = true; host.append(el); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title);
  // Until it lies open nothing answers, not even what waits under it; and if the phone is turned meanwhile, it is bound again as soon as it can be.
  let stale = false; host.keys = {}; host.refit = () => { refit?.(); stale = true; }; if (turned) el.style.setProperty('--k', 1); await ui.fonts; if (!el.isConnected) return;

  // ---- where everything is
  const { t: st, b: sb } = ui.safe, vw = ui.vw, vh = ui.vh, { flat } = ui, bw = flat ? Math.min(vw * 0.46, 440) : Math.min(vw, 470, (vh - 20) * 0.62), bh = Math.min(vh - st - sb - 4, bw * 2.3), wide = vw >= bw * 1.5, at0 = { x: wide ? Math.min(vw - bw - 12, vw / 2) : (vw - bw) / 2, y: st + (vh - st - sb - bh) / 2 }, t = tomeOf(bw, bh), { W, H } = t, tight = bh < 690, bound = make('div', 'bound', `left:${at0.x}px;top:${at0.y}px;width:${bw}px;height:${bh}px;opacity:0`);
  const PAD = 17, RIGHT = 13, HEAD = tight ? 74 : 82, FOOT = 50, cw = W - PAD - RIGHT, ch = H - HEAD - FOOT; el.append(bound);
  // It comes shut, and nothing else is there yet. What is inside is made while one looks at the cover: that takes the phone a moment, and it must not be seen, nor stop what moves.
  binds(ui); const still = ui.still || turned, lid = await leather(ui, bw, bh), now = () => (clock.manual ? clock.t : performance.now() / 1000); if (!el.isConnected) return; lid.className = 'lid'; lid.style.cssText = `width:${bw + 2}px;height:${bh + 2}px;z-index:950`; const since = now();
  if (!turned) { bound.append(lid); ui.sound('page_touch', { gain: 0.45, rate: 0.7 }); await clock.run(still ? 0.02 : COMES, (k) => { el.style.setProperty('--k', k); bound.style.opacity = clamp(k * 1.6); bound.style.transform = `scale(${0.74 + 0.08 * ui.ease.out(k)})`; }); if (!el.isConnected) return; }
  const body = await opened(ui, t); if (!el.isConnected) return; body.className = 'body5'; bound.prepend(body); let other = null;
  if (wide) { other = make('canvas', 'body5 other5'); other.width = body.width; other.height = body.height; const g = other.getContext('2d'); g.translate(other.width, 0); g.scale(-1, 1); g.drawImage(body, 0, 0); other.style.left = `${2 * t.x - bw}px`; if (!still) other.style.visibility = 'hidden'; other.style.transformOrigin = `${bw - t.x}px 50%`; bound.prepend(other); }          // there is room for what is on the left: the backs of the pages he has turned
  const bend = new Bend(ui); bend.fits(body, t, at0, vw, vh); el.append(bend.canvas);
  const word = (text, size, width = cw, o = {}) => new Word(text, { face: 'small', size, seed: text.length + 3, width, worn: 0.12, tone: 255, pal: INKED, ...o }).set(1, 1.35), counts = (n, of) => `${n} / ${of}`;
  const top = (leaf, name, under) => { const d = make('div', 'top5', `height:${HEAD}px`); let w = null; for (const size of [tight ? 28 : 32, 26, 23, 20]) { w = word(name, size, W - 96); if (w.lines === 1) break; } d.append(w.el); if (under) d.append(make('span', '', '', under)); leaf.append(d); };
  const button = (el_, fn, label) => { el_.type = 'button'; if (label) el_.setAttribute('aria-label', label); el_.onlit = (on) => el_.classList.toggle('lit', on); ui.tap(el_, () => { if (!drag?.far && !near && !over) fn(); }, { sound: null }); return el_; };

  // ---- the pages: what is on each, and how it is drawn when one comes to it
  const PARTS = { me: 'me', table: 'table', people: 'people', survivors: 'people', past: 'people', leaves: 'people', oaths: 'feats', graces: 'feats', foes: 'foes', beasts: 'foes', bosses: 'foes', arms: 'arms', gear: 'arms', relics: 'relics', jewels: 'relics', items: 'relics', spells: 'spells', bones: 'spells', cards: 'spells', feats: 'feats' }, partOf = (id) => PARTS[id] || (id.startsWith('kin ') ? 'feats' : 'places');
  const pages = [], part_ = [], where = {}, add = (id, draw) => { where[id] ??= pages.length; pages.push(draw); part_.push(partOf(id)); }, chunk = (list, n) => { const out = []; n = Math.max(1, n); for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
  const { past } = profile.p, laid = new Map(past.length ? bodies(loadMeta()).map((b) => [b.t, b]) : []);
  add('me', me); const HIGH = tight ? 33 : 35.5, lines = Math.floor(ch / HIGH), rows = [...CHAPTERS.map((c) => [T.chapters[c.id], c.id, () => [profile.written(c.id), c.list.length], () => profile.p.fresh.some((k) => k.startsWith(c.id + '.'))])]; if (past.length) rows.splice(rows.findIndex((r) => r[1] === 'survivors') + 1, 0, [T.past.title, 'past', () => [past.length]]); const kins = KINS, byKin = Object.fromEntries(kins.map((k) => [k, Object.keys(FEATS).filter((id) => FEATS[id].kin === k)]));
  for (const part of chunk(rows, lines)) add('table', (leaf) => table(leaf, T.contents, counts(profile.written(), PAGES), part)); for (const part of chunk(kins.map((k) => [T.kins[k], 'kin ' + k, () => [byKin[k].filter((id) => profile.has(id)).length, byKin[k].length]]), lines)) add('feats', (leaf) => table(leaf, T.feats, counts(Object.keys(profile.p.done).filter((id) => FEATS[id]).length, Object.keys(FEATS).length), part));
  for (const c of CHAPTERS) {
    if (c.of === 'leaf') { for (const e of c.list) add(c.id, (leaf) => written(leaf, c, e)); continue; }
    const cols = c.big ? 2 : 3, gap = c.big ? 22 : 20, w = Math.min((cw - gap * (cols - 1)) / cols, 190), name = 42, deep = c.big || c.of === 'card' ? 1.25 : 1.12, most = Math.max(1, Math.floor((ch + 12) / (w * (c.big ? 1.02 : deep) + name + 12))), h = Math.min(w * deep, (ch - (most - 1) * 12) / most - name), step = Math.min(h + name + 34, (ch - (h + name)) / Math.max(1, most - 1) || 0);
    for (const part of chunk(c.list, cols * most)) add(c.id, (leaf) => { top(leaf, T.chapters[c.id], counts(profile.written(c.id), c.list.length)); const x0 = PAD + (cw - w * cols - gap * (cols - 1)) / 2; return part.map((e, i) => cell(leaf, c, e, x0 + (i % cols) * (w + gap), HEAD + ((i / cols) | 0) * step, w, h, name)); });
    if (c.id === 'survivors') for (const o of past) add('past', (leaf) => gone(leaf, o));
  }
  const DEED = tight ? 76 : 84; for (const k of kins) for (const part of chunk(byKin[k], Math.floor(ch / DEED))) add('kin ' + k, (leaf) => { top(leaf, T.kins[k], counts(byKin[k].filter((id) => profile.has(id)).length, byKin[k].length)); part.forEach((id, i) => deed(leaf, id, HEAD + i * Math.min(DEED + 16, ch / Math.max(1, Math.floor(ch / DEED))))); });

  // Who he is, and what his lives come to.
  function me(leaf) {
    const low = flat && H < 350, S = T.stats, p = profile, acc = ui.cloud && ui.cloud.state !== 'off' ? ui.cloud : null, name = make('button', 'name6', `top:${flat ? 14 : tight ? 12 : 20}px`), arm = Object.entries(p.all).filter(([k]) => k.startsWith('arm.')).sort((a, b) => b[1] - a[1])[0]?.[0].slice(4); const who = () => { const face = new Avatar(ui, flat ? 44 : tight ? 48 : 76, { fine: true, crisp: true, page: true }); face.shows(p.p.face ||= any(p)); name.classList.toggle('beside6', flat); name.replaceChildren(face.el, word(p.p.name || T.nameless, tight ? 34 : 40, W - 50).el, make('small', '', '', T.rename)); };
    who(); button(name, () => renames(who), T.rename); leaf.append(name);
    const list = [[S.pages, counts(p.written(), PAGES), 'table'], [S.feats, counts(Object.keys(p.p.done).filter((id) => FEATS[id]).length, Object.keys(FEATS).length), 'feats'], [S.lives, p.sum('lives'), past.length ? 'past' : null], [S.ends, p.sum('ends')], [S.kills, p.sum('kills')], [S.parries, p.sum('parries')], [S.time, `${Math.floor(p.sum('hours'))} h ${String(Math.floor((p.sum('hours') % 1) * 60)).padStart(2, '0')}`], [S.walked, metres(p.sum('km') * 1000)], [S.level, p.top('level') || 1], ...(arm && texts.WEAPONS[arm] ? [[S.arm, texts.WEAPONS[arm].name]] : [])], y = flat ? 86 : tight ? 146 : 188, high = Math.min(36, (H - y - (acc ? (low ? 116 : flat ? 162 : 190) : low ? 66 : flat ? 118 : 150)) / (flat ? Math.ceil(list.length / 2) + 1 : list.length)), box = make('div', flat ? 'rows5 two5' : 'rows5', `left:${PAD + 8}px;width:${cw - 16}px;top:${y}px`);
    for (const [a, b, to] of list) { const r = make(to ? 'button' : 'div', 'row5', `height:${high}px${flat ? ';font-size:15.5px' : (a + b).length > (tight ? 25 : 30) ? ';font-size:17px' : ''}`); r.append(make('span', '', '', a), make('i'), make('b', '', '', String(b))); if (to) button(r, () => goes(where[to]), `${a} ${b}`); box.append(r); } leaf.append(box);
    const last = Object.entries(p.p.done).filter(([id]) => FEATS[id]).sort((a, b) => b[1] - a[1]).slice(0, low ? 0 : 4), foot = make('div', 'last5', `left:${PAD}px;width:${cw}px;bottom:${FOOT + 12}px`); for (const [id] of last) { const m = new Mark(FEATS[id].icon, { size: flat ? 46 : tight ? 54 : 60, base: ui.base }).set(1), b = make('button', '', 'padding:0'); b.append(m.canvas); button(b, () => goes(where['kin ' + FEATS[id].kin] + Math.floor(byKin[FEATS[id].kin].indexOf(id) / Math.max(1, Math.floor(ch / DEED)))), texts.FEATS[id].name); foot.append(b); } leaf.append(foot);
    if (acc) account(leaf, acc); return [];
  }
  // His account: the way in, or how it stands and the way out.
  function account(leaf, acc) {
    const low = flat && H < 350, A = T.account, row = make('div', 'account5', `left:${PAD}px;width:${cw}px;bottom:${FOOT + (low ? 10 : flat ? 62 : tight ? 78 : 82)}px`), link = (text, fn) => button(make('button', '', '', text), fn, text); let failed = false; leaf.append(row);
    const draws = () => { if (!row.isConnected && over) return; row.replaceChildren(...(acc.state === 'busy' ? [make('span', '', '', A.busy)] : acc.state === 'out' ? [failed ? make('span', '', '', A.refused) : '', official(ui, () => { if (!drag?.far && !over) enters(); })] : [make('span', '', '', acc.state === 'lost' ? A.lost : A.signed), link(A.leave, () => acc.leave())])); };
    const enters = () => { failed = false; acc.enter().then((e) => { failed = !!e && !/closed|cancelled/.test(e); if (over) return; draws(); if (!e) again_(); }); }, again_ = () => { const l = leaves.get(0); if (l && !turning && !drag) { l.el.remove(); leaves.delete(0); if (i === 0) rests(); } };          // what was in his account is in the book now
    acc.ready().catch(() => {}); draws(); const off = acc.on(() => (row.isConnected ? draws() : off()));
  }
  // His name and his picture, over the book (persona.js). The keyboard of the phone may come: that is no reason to bind it again.
  async function renames(who) { if (el.writes) return; el.writes = true; await persona(ui, { host: el, back: true, said: who }); el.writes = false; }
  function table(leaf, name, under, part) {
    top(leaf, name, under); const high = Math.min(tight ? 36 : 41, ch / part.length), box = make('div', 'rows5', `left:${PAD + 6}px;width:${cw - 10}px;top:${HEAD}px`); for (const [a, to, n, fresh] of part) { const r = make('button', 'row5' + (fresh?.() ? ' new5' : ''), `height:${high}px`), [v, of] = n(); r.append(make('span', '', '', a), make('i'), make('b', '', '', of === undefined ? String(v) : counts(v, of))); button(r, () => goes(where[to]), of === undefined ? `${a} ${v}` : `${a} ${v} / ${of}`); box.append(r); } leaf.append(box); return [];
  }
  // One of the lives he has had: the man as he was that day, and what it came to.
  function gone(leaf, o) {
    const S = T.stats, P = T.past, b = laid.get(o.t), foe = T.foes[o.by]?.name, kind = { held: 'weapon' }, at_ = { who: o.who, ...Object.fromEntries(Object.entries(o.on).map(([k, id]) => [k, { kind: kind[k] || 'wear', id }])) };
    const state = o.back ? P.back : b ? (b.void ? P.taken : P.lies) : P.lost, rows = [[P.land, T.places[o.land]], ...(o.won ? [] : [[P.by, foe]]), [P.arm, texts.WEAPONS[o.on.held]?.name], [S.walked, metres(o.m)], [S.time, clockOf(o.s)], [S.kills, o.n], [P.body, o.won ? P.won : state]].filter(([, v]) => v !== undefined && v !== null);
    top(leaf, texts.SURVIVORS[o.who]?.name || T.nameless, texts.fill(o.hand ? P.hand : o.won ? P.end : P.date, { date: day(ui, o.t) })); const high = flat ? Math.min(34, ch / rows.length) : tight ? 29 : 33, room = flat ? ch - 6 : ch - rows.length * high - 20, w = Math.min(flat ? cw * 0.42 : cw - 24, room / 1.25), h = w * 1.25, x = flat ? PAD + 6 : PAD + (cw - w) / 2, art = make('div', 'cell5 past5', `left:${x}px;top:${HEAD + 4}px;width:${w}px;height:${h}px`), in_ = make('div', 'art5', `height:${h}px`), left = flat ? x + w + 20 : PAD + 8;
    art.append(in_); leaf.append(art); engravedMan(ui, `past ${o.t}`, at_).then((a) => { const c = copy(a, w, h); Object.assign(c.style, { width: `${w}px`, height: `${h}px`, objectFit: 'cover' }); in_.append(c); if (o.vows?.length) { const row = make('div', 'vows5'); in_.append(row); const n = Math.min(w / 6, 44); Promise.all(o.vows.filter((id) => OATHS[id]).map((id) => seal(ui, id, n))).then((l) => row.append(...l.map((q) => q.set(1.3).el))); } });
    const box = make('div', 'rows5', `left:${left}px;width:${W - RIGHT - 8 - left}px;top:${flat ? HEAD + (ch - rows.length * high) / 2 : HEAD + h + 18}px`); for (const [a, v] of rows) { const row = make('div', 'row5', `height:${high}px;font-size:${flat ? 15.5 : tight ? 17 : 19}px`); row.append(make('span', '', '', a), make('i'), make('b', '', '', String(v))); if (String(v).length + a.length > (flat ? 17 : 34)) row.style.fontSize = flat ? '13.5px' : '16px'; box.append(row); } leaf.append(box); return [];
  }
  // A leaf of Malthaus: what he has drawn and written, on a page to itself. One that nobody has found is a blot, and lines nobody can read.
  function written(leaf, c, e) {
    const L = texts.LEAVES, i = c.list.indexOf(e), part = sectionOf(e.id), had = profile.state(e), wet = had && profile.p.fresh.includes(e.key), some = c.list.some((q) => sectionOf(q.id) === part && profile.state(q)); top(leaf, some ? L[part] : T.chapters.leaves, `${(i % EACH) + 1} / ${EACH}`);
    const w = flat ? Math.min(cw * 0.46, (ch - 10) * 1.1) : Math.min(cw * 0.84, ch * 0.5), h = w / 1.1, up = Math.max(4, (ch - h - 170) * 0.36), x = flat ? PAD : PAD + (cw - w) / 2, art = make('div', '', `position:absolute;left:${x}px;top:${HEAD + (flat ? (ch - h) / 2 - 10 : up)}px;width:${w}px;height:${h}px`), box = make('div', 'hand5', flat ? `left:${PAD + w + 20}px;right:${RIGHT + 10}px;top:${HEAD}px;bottom:${FOOT}px;align-items:center` : `left:${PAD + 14}px;right:${RIGHT + 10}px;top:${HEAD + up + h + 26}px;bottom:${FOOT}px`), seed = seedOf(e.key), blot = had && !wet ? null : new Blot(w * 0.62, h * 0.8, seed); leaf.append(art, box);
    const p = make('p', '', `margin:0;font-size:${flat ? 22 : tight ? 21 : 26}px`, had ? L[e.id] : ''); if (had) { signs(L, p); box.append(p); drawing(ui, e.id, w).then((d) => art.prepend(d)); letters(ui); } else { const l = make('div', '', 'display:flex;flex-direction:column;gap:13px;width:100%'); for (let k = 0; k < (flat ? 4 : 5); k++) l.append(scratch((flat ? cw - w - 40 : cw - 30) * (k === 4 ? 0.45 : 0.8 + 0.2 * hash(seed, k, 3)), seed + k)); box.append(l); }
    if (!blot) return []; const b = blot.draw(1).el; b.style.cssText += ';position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)'; art.append(b); if (!had) return [];
    p.style.opacity = 0; return [{ shown() { if (!b.isConnected) return; profile.looked(e.key); clock.run(ui.still ? 0.05 : DRY, (k) => { blot.draw(1 - k); p.style.opacity = clamp(k * 1.6 - 0.6); }, { delay: 0.25 }).then(() => b.remove()); } }];
  }
  // One thing: its picture and its name, or the ink over both.
  function cell(leaf, c, e, x, y, w, h, high) {
    const state = profile.state(e), wet = state && profile.p.fresh.includes(e.key), b = make('button', 'cell5' + (!state ? ' black5' : wet ? ' wet5' : ''), `left:${x}px;top:${y}px;width:${w}px;height:${h + high}px`), art = make('div', 'art5', `height:${h}px`), name = make('div', 'name5', `height:${high - 7}px`), of = e.jewel ? 'thing' : c.of, seed = seedOf(e.key), blot = !state || wet ? new Blot(w, h, seed) : null; b.dataset.key = e.key; b.append(art, name); leaf.append(b); const thing = state && rankless(c.id, e); if (thing) { const n = nails(ui, thing, { word: false }).el; n.classList.add('nails5'); b.append(n); }
    const says = () => { name.replaceChildren(state && !(wet && blot.ink > 0.5) ? e.T.name : scratch(w * (0.55 + hash(seed, 1, 1) * 0.35), seed)); }; says(); if (blot) art.append(blot.draw(1).el);
    pictureOf(ui, e, of).then((a) => { if (state) { const full = c.big || of === 'card', p = full ? copy(a, w, h) : leans(a, w - 14, h - 12); if (full) { p.style.width = `${w}px`; p.style.height = `${h}px`; p.style.objectFit = 'cover'; } if (state === 'seen') p.className = 'dim5'; art.prepend(p); } blot?.under(c.big || of === 'card' ? a : leans(a, w - 14, h - 12)); });
    button(b, () => (state ? looks(c, e, of, b, art) : c.of === 'survivor' ? sleeps(e) : shakes(b)), state ? e.T.name : (c.of === 'survivor' && waits(e.id)) || T.unknown);
    // The ink draws back, once the page lies open.
    return { shown() { if (!wet || !blot.el.isConnected) return; profile.looked(e.key); let said = false; const dries = clock.run(ui.still ? 0.05 : DRY, (k) => { blot.draw(1 - k); if (k > 0.5 && !said) { said = true; says(); } }, { delay: 0.25 }); dries.then(() => { blot.el.remove(); b.classList.remove('wet5'); }); } };
  }
  const shakes = (b) => { ui.sound('page_touch', { gain: 0.2, rate: 0.6 }); clock.run(0.22, (k) => { b.style.transform = k < 1 ? `translateX(${(Math.sin(k * 18) * 2.5 * (1 - k)).toFixed(1)}px)` : ''; }); };
  // What a survivor waits for, and how far along that is.
  const waits = (id) => { const { deed, page } = SURVIVORS[id].opens || {}, [v, n] = profile.near(id), name = deed ? texts.FEATS[deed].name : page && entry(page).T.name; return name ? texts.fill(texts.SURVIVORS.opens, { name }) + (n > 1 ? `, ${counts(v, n)}` : '') : ''; };
  // One who still sleeps: neither his face nor his name, only what wakes him.
  async function sleeps(e) { if (near) return; const token = (near = {}); ui.sound('page_touch', { gain: 0.35, rate: 0.8 }); ui.buzz(6); const n_ = await closer(ui, el, { mid: true, name: T.unknown, lines: [[waits(e.id), 'note']], back: () => { near = null; } }); if (near === token) near = n_; }
  // From nearer: its words, what it does, when it was found.
  async function looks(c, e, of, b, art) {
    if (near) return; const token = (near = {}), r = boxOf(art), R = boxOf(el), t = e.T, had = profile.state(e) === 'found', n = c.of === 'foe' ? profile.sum('kill.' + e.id) : 0; ui.sound('page_touch', { gain: 0.35, rate: 1.2 }); ui.buzz(6);
    const a = await pictureOf(ui, e, of); if (over) return; const big = c.of !== 'thing' && c.of !== 'spell';
    const n_ = await closer(ui, el, { art: copy(a, 100, 100), from: { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }, lying: a.width > a.height * 1.6 && !big, name: t.name, rare: rankless(c.id, e), lines: [[t.line || '', ''], [t.effect || t.effects?.[0] || '', 'effect'], [n ? `${T.fallen} : ${n}` : '', 'note'], [had ? texts.fill(c.of === 'survivor' ? texts.SURVIVORS.woke : c.of === 'oath' ? texts.OATHS.kept : c.of === 'grace' ? texts.GRACES.had : T.found, { date: day(ui, profile.p.found[e.key]) }) : c.of === 'oath' ? texts.OATHS.open : c.of === 'grace' ? texts.GRACES.seen : T.appeared, 'note']], ways: [], back: () => { near = null; } }); if (near === token) near = n_;
  }
  function deed(leaf, id, y) {
    const f = FEATS[id], t = texts.FEATS[id], at_ = profile.p.done[id], [v, n] = profile.along(id), row = make('div', 'deed5' + (at_ ? '' : ' not5'), `left:${PAD}px;width:${cw}px;top:${y}px`), m = new Mark(f.icon, { base: ui.base }).set(1, !at_), box = make('div', '', 'flex:none;width:62px;height:62px'), say = make('div'); box.append(m.canvas);
    say.append(make('h4', '', '', t.name), make('p', '', '', texts.fill(t.line, { n: String(n) }))); if (at_) say.append(make('div', 'far5', '', day(ui, at_))); else if (n > 1) { const far = make('div', 'far5'), bar = make('em'), full = make('i', '', `width:${clamp(v / n) * 100}%`); bar.append(full); far.append(bar, make('span', '', '', counts(Math.floor(v), n))); say.append(far); } row.append(box, say); leaf.append(row);
  }

  // ---- turning them
  // What moves is a picture of the page (tome.js, Bend): under it lies the one that comes, or the one that was there.
  const leaves = new Map(); let i = 0, drag = null, turning = null, open = false; const leaf = (n) => {
    if (n < 0 || n >= pages.length) return null; if (leaves.has(n)) return leaves.get(n); const e = make('div', 'leaf', `left:${t.x}px;top:${t.y}px;width:${W}px;height:${H}px`); bound.insertBefore(e, lid.isConnected ? lid : null); const l = { el: e, n }; leaves.set(n, l); l.parts = pages[n](e) || []; e.append(make('div', 'foot5', '', String(n + 1))); return l;
  };
  const shows = (n) => { for (const l of leaves.values()) l.el.style.visibility = l.n === n ? '' : 'hidden'; }, tidy = () => { for (const [n, l] of leaves) if (Math.abs(n - i) > 1) { l.el.remove(); leaves.delete(n); } shows(i); };
  const rests = () => { leaf(i); tidy(); bend.lies(); if (open) for (const p of leaves.get(i).parts) p.shown?.(); steers(); clock.wait(0.12).then(() => { if (over || turning || drag) return; leaf(i + 1); leaf(i - 1); tidy(); }); };
  // The page that moves between i and n: a picture is made of it, and it goes where k says. k: 0 it lies there, 1 it is on the other side.
  const lifts = (n) => { const on = n > i, l = on ? leaves.get(i) : leaf(n); l.el.style.visibility = ''; bend.takes(l.el); bend.pose(on ? 0 : 1); shows(on ? n : i); }, END = wide ? 1 : 0.8;
  // To another page: one of them turns, whatever lies between.
  function goes(n, from = null) {
    n = clamp(n, 0, pages.length - 1); if (n === i || turning || over || !open) return; const on = n > i; leaf(n); if (from === null) lifts(n); const a = on ? from ?? 0 : from ?? END, z = on ? END : 0, way = Math.abs(z - a) / END;
    ui.sound('page_touch', { gain: 0.5, rate: 0.85 + Math.random() * 0.2 }); ui.buzz(6); steers(n); turning = clock.run(ui.still || !bend.on ? 0.02 : TURN * (0.35 + 0.65 * way), (k) => bend.pose(a + (z - a) * (from === null ? ui.ease.inout(k) : ui.ease.out(k)))); turning.then(() => { turning = null; i = n; if (!over) rests(); });
  }
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.isPrimary === false || near || turning || over || !open || el.writes) return; drag = { id: e.pointerId, x: xOf(e), y: yOf(e), far: 0, k: 0, way: 0, at: e.timeStamp }; });
  el.addEventListener('pointermove', (e) => {
    const d = drag; if (e.pointerId !== d?.id) return; const dx = xOf(e) - d.x; if (!d.far && (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(yOf(e) - d.y))) return; d.far = 1; const way = dx < 0 ? 1 : -1; if (way !== d.way) { d.way = way; d.to = leaf(i + way); if (d.to) lifts(i + way); else { shows(i); bend.lies(); } }
    d.k = clamp(Math.abs(dx) / (W * 1.15)) * END; if (d.to) bend.pose(way > 0 ? d.k : END - d.k); d.v = Math.abs(dx) / Math.max(1, e.timeStamp - d.at);
  });
  const lets = (e) => { const d = drag; if (e.pointerId !== d?.id) return; setTimeout(() => { if (drag === d) drag = null; }); if (!d.far || !d.to) return; const { way, k } = d, from = way > 0 ? k : END - k; if ((k > 0.26 || (d.v > 0.4 && k > 0.04)) && e.type === 'pointerup') { goes(i + way, from); return; } const back = way > 0 ? 0 : END; turning = clock.run(0.24, (q) => bend.pose(from + (back - from) * ui.ease.out(q))); turning.then(() => { turning = null; shows(i); bend.lies(); }); };
  el.addEventListener('pointerup', lets); el.addEventListener('pointercancel', lets);

  // ---- what one touches: a cross and an arrow drawn with a pen, the corner of the page that curls up, and the tongues of leather that stand out of the book, one for each part of it
  const corner = (cls, css, inside, fn, label) => { const b = make('button', cls, css); b.append(inside); button(b, fn, label); bound.append(b); return b; }, pic = await image(`${ui.base}ui/book/corner.webp`), curl = make('canvas'), CW = Math.round(324 * t.k * (tight ? 0.42 : 0.46)); if (!el.isConnected) return; curl.width = 324; curl.height = 530; if (pic) curl.getContext('2d').drawImage(pic, 0, 0); curl.style.cssText = `width:${CW}px;height:${(CW * 530) / 324}px`;
  const shut = corner('icon', `left:${t.x + W - 58}px;top:${t.y + (tight ? 1 : 9)}px`, quill('shut', 24), () => shuts(), T.shut), back = corner('icon', `left:${t.x + 1}px;top:${t.y + H - 58}px`, quill('back', 27), () => goes(i - 1), T.back), next = corner('curl5', `left:${t.x + W - 72}px;top:${t.y + H - 88}px;width:76px;height:90px`, curl, () => goes(i + 1), T.next);
  const TABS = [['me', 'profile', T.profile], ['table', 'book', T.contents], ['places', 'castle', T.tabs.places], ['people', 'face', T.chapters.people], ['foes', 'skull', T.chapters.foes], ['arms', 'sword', T.chapters.arms], ['relics', 'ring', T.chapters.relics], ['spells', 'page', T.chapters.spells], ['feats', 'shield', T.feats]];
  const tabTop = t.y + (flat ? 8 : tight ? 40 : 58), high = Math.min(62, (H - (flat ? 16 : tight ? 90 : 150)) / TABS.length), tabX = t.x + W + 5, tabs = TABS.map(([id, icon, label], n) => { const m = new Mark(icon, { size: Math.min(32, high - (flat ? 8 : 14)), frame: false, base: ui.base }).set(0.8); const b = corner('tab5', `left:${tabX}px;top:${tabTop + n * high}px;width:${bw - tabX - 1}px;height:${high - 5}px`, m.canvas, () => goes(part_.indexOf(id)), label); b.mark = m; return b; });
  const steers = (n = i) => { back.style.visibility = n > 0 ? '' : 'hidden'; next.style.visibility = n < pages.length - 1 ? '' : 'hidden'; tabs.forEach((b, k) => { const on = TABS[k][0] === part_[n]; b.classList.toggle('on', on); b.mark.set(on ? 1.15 : 0.85); }); };
  async function shuts(quick = false) {
    if (over) return; over = true; el.style.pointerEvents = 'none'; profile.save(); if (!quick) { ui.sound('page_touch', { gain: 0.5, rate: 0.6 }); await clock.run(ui.still ? 0.02 : 0.3, (k) => { bound.style.transform = `scale(${1 - 0.1 * k})`; el.style.opacity = 1 - k; }); } bend.ends(); el.remove(); host.covered = false; host.keys = keys; host.refit = refit; answer();
  }
  host.keys = { ok: () => {}, no: () => (near?.shut ? near.shut() : shuts()), left: () => goes(i - 1), right: () => goes(i + 1) };
  host.refit = () => { if (el.writes) return; const at_ = Object.keys(where).filter((k) => where[k] <= i).sort((a, b) => where[b] - where[a])[0]; refit?.(); shuts(true); again = book(ui, { host, profile, at: at_, turned: true }); }; let again = null;

  // ---- it has been seen shut for long enough, and opens by itself
  i = where[at] ?? where['kin ' + at] ?? 0; rests(); if (stale && !over) { host.refit(); await again; return; }
  if (turned) bound.style.opacity = 1; else { await clock.wait(Math.max(0.05, SHUT - (now() - since))); if (!over) { ui.sound('page_touch', { gain: 0.6, rate: 0.55 }); ui.buzz(12); } }
  if (!turned && !over) await clock.run(still ? 0.02 : OPENS, (k) => { const q = ui.ease.inout(k); lid.style.transform = `rotateY(${-(wide ? 180 : GONE) * q}deg)`; lid.style.filter = `brightness(${1 - q * 0.6})`; if (other && q > 0.5) { other.style.visibility = ''; other.style.transform = q < 1 ? `scaleX(${-Math.cos(Math.PI * q)})` : ''; } bound.style.transform = `scale(${0.82 + 0.18 * ui.ease.smooth(clamp(k * 1.15))})`; }); lid.remove(); bound.style.transform = ''; open = true; if (!turning && !over) rests();
  await done; if (again) await again;
}
