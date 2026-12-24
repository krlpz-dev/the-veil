import { CHAPTERS, PAGES } from '../data/book.js';
import { FEATS, KINS } from '../data/feats.js';
import { metres } from '../game/tally.js';
import { LONGEST, profile as mine } from '../game/profile.js';
import { thing } from '../game/things.js';
import { closer, plate } from './closer.js';
import { copy, engraved, engraving, ink, picture } from './fine.js';
import { Mark } from './marks.js';
import { INKED, Sheet, grid, hash, image, inkOrder, level, noise, spent } from './press.js';
import { Word } from './word.js';

// The grimoire. A great old book, closed by an iron band: it opens on whoever holds it, then its table, then a page for every single thing there is in the game, then his deeds.
// What he has not found is under black ink: a little of its shape comes through, its name is scratched out. The first time he looks at a page that has been written, the ink draws back.
//
//   await book(ui, { profile, at })     over the screen that is open, which waits under it. at: the first page, 'me' (default), a chapter, or a kind of deeds.   Resolves when it is shut
//   A finger pushes the pages, the arrows turn them, a thing one has found is looked at from nearer (closer.js).
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); if (cls) e.className = cls; if (css) e.style.cssText = css; if (text) e.textContent = text; return e; };
const TURN = 0.42, OPENS = 0.75, DRY = 1.1, GONE = 104, COVER = [0, 0.11, 0.36, 0.53, 0.89, 1];                              // seconds: a page, the lid, the ink that draws back. Degrees: where a page has left. Where the cover is cut: its corners and its band stay as they are, the leather between them gets longer
const day = (ui, t) => new Date(t).toLocaleDateString(ui.texts.tongue, { day: 'numeric', month: 'long', year: 'numeric' });

// The paper: pale, grey, stained, dark in the fold and at its edges.
let paper = null; function sheetOf(w, h) {
  const W = Math.round(w / 1.6), H = Math.round(h / 1.6), key = `${W} ${H}`; if (paper?.key === key) return paper.url; const c = make('canvas'), g = c.getContext('2d'); c.width = W; c.height = H; const o = g.createImageData(W, H), d = o.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const e = Math.min(x + 26, y, W - 1 - x, H - 1 - y), worn = noise(x / 13, y / 13, 4) * 16, rim = clamp((e + worn - 6) / 34), fold = clamp(x / 34), spot = clamp((noise(x / 46, y / 46, 9) - 0.6) * 3.2);
    let v = 0.75 + (noise(x / 70, y / 70, 2) - 0.5) * 0.18 + (noise(x / 9, y / 9, 3) - 0.5) * 0.07 + (hash(x, y, 6) - 0.5) * 0.07 + (noise(x / 2, y / 30, 8) - 0.5) * 0.05; v *= (0.62 + 0.38 * rim) * (0.45 + 0.55 * Math.sqrt(fold)) * (1 - spot * 0.16);
    d[i] = 214 * v; d[i + 1] = 206 * v; d[i + 2] = 184 * v; d[i + 3] = 255;
  }
  g.putImageData(o, 0, 0); paper = { key, url: `url(${c.toDataURL('image/png')})` }; return paper.url;
}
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
const seedOf = (key) => [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7);
// The picture of a page, as it is looked at: a canvas.
export const pictureOf = (ui, e, of) => (of === 'card' ? engraving(ui, e.art) : e.art && of !== 'thing' ? engraved(ui, e.art) : picture(ui, thing(e.id)));

// The way in: a small picture in a corner of `el`, with a dot on it when there are pages he has not looked at.   b.ink(0..1)
export function door(ui, el, { icon = 'book', css = '', at } = {}) {
  const b = make('button', 'icon', css), m = new Mark(icon, { framed: false }), p = () => ui.profile || mine, dot = () => b.classList.toggle('new5', p().p.fresh.length > 0); let v = 1; b.type = 'button'; b.setAttribute('aria-label', icon === 'profile' ? ui.texts.BOOK.profile : ui.texts.BOOK.open); b.append(m.set(0.82).canvas); dot();
  b.ink = (k) => { if (k !== v) { v = k; b.style.opacity = k; } }; b.onlit = (on) => m.set(on ? 1.3 : 0.82); b.addEventListener('pointerdown', (e) => e.stopPropagation()); ui.tap(b, () => { if (!el.covered && !el.off) ui.book({ host: el, at }).then(dot); }, { sound: 'ui_confirm' }); el.append(b); return b;
}

export async function book(ui, { host = ui.screen, profile = ui.profile || mine, at = 'me' } = {}) {
  const { clock, texts, texts: { BOOK: T } } = ui, el = make('div', 'tome'), keys = host.keys, refit = host.refit; let answer, over = false, near = null; const done = new Promise((ok) => { answer = ok; }); host.covered = true; host.append(el); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title);
  await ui.fonts; if (!el.isConnected) return;

  // ---- where everything is
  const { t: st, b: sb } = ui.safe, vw = ui.vw, vh = ui.vh, bw = Math.min(vw - 12, 520, (vh - 20) * 0.72), bh = Math.min(vh - st - sb - 14, bw * 2.3), tight = bh < 690, bound = make('div', 'bound', `left:${(vw - bw) / 2}px;top:${st + (vh - st - sb - bh) / 2}px;width:${bw}px;height:${bh}px`), W = bw - 7 - 12, H = bh - 6 - 8;
  const PAD = 27, RIGHT = 19, HEAD = tight ? 72 : 88, FOOT = 54, cw = W - PAD - RIGHT, ch = H - HEAD - FOOT; el.append(bound); const boards = make('div', 'boards'), edges = make('div', 'edges', `left:${W + 5}px;top:8px;bottom:11px;width:9px`); bound.append(boards, edges);
  const url = sheetOf(W, H), skin = await leather(ui, bw, bh); if (!el.isConnected) return; const lid = skin; boards.style.backgroundImage = `url(${skin.toDataURL('image/jpeg', 0.7)})`; lid.className = 'lid'; lid.style.cssText = `width:${bw + 2}px;height:${bh + 2}px`;
  const word = (text, size, width = cw, o = {}) => new Word(text, { face: 'small', size, seed: text.length + 3, width, worn: 0.12, tone: 255, pal: INKED, ...o }).set(1, 1.35), counts = (n, of) => `${n} / ${of}`;
  const top = (leaf, name, under) => { const d = make('div', 'top5', `height:${HEAD}px`); let w = null; for (const size of [tight ? 28 : 32, 26, 23, 20]) { w = word(name, size, W - 134); if (w.lines === 1) break; } d.append(w.el); if (under) d.append(make('span', '', '', under)); leaf.append(d); };
  const button = (el_, fn, label) => { el_.type = 'button'; if (label) el_.setAttribute('aria-label', label); el_.onlit = (on) => el_.classList.toggle('lit', on); ui.tap(el_, () => { if (!drag?.far && !near && !over) fn(); }, { sound: null }); return el_; };

  // ---- the pages: what is on each, and how it is drawn when one comes to it
  const pages = [], where = {}, add = (id, draw) => { where[id] ??= pages.length; pages.push(draw); }, chunk = (list, n) => { const out = []; for (let i = 0; i < list.length; i += n) out.push(list.slice(i, i + n)); return out; };
  add('me', me); const HIGH = tight ? 33 : 37, lines = Math.floor(ch / HIGH), rows = [...CHAPTERS.map((c) => [T.chapters[c.id], c.id, () => [profile.written(c.id), c.list.length], () => profile.p.fresh.some((k) => k.startsWith(c.id + '.'))])], kins = KINS, byKin = Object.fromEntries(kins.map((k) => [k, Object.keys(FEATS).filter((id) => FEATS[id].kin === k)]));
  for (const part of chunk(rows, lines)) add('table', (leaf) => table(leaf, T.contents, counts(profile.written(), PAGES), part)); for (const part of chunk(kins.map((k) => [T.kins[k], 'kin ' + k, () => [byKin[k].filter((id) => profile.has(id)).length, byKin[k].length]]), lines)) add('feats', (leaf) => table(leaf, T.feats, counts(Object.keys(profile.p.done).filter((id) => FEATS[id]).length, Object.keys(FEATS).length), part));
  for (const c of CHAPTERS) {
    const cols = c.big ? 2 : 3, gap = c.big ? 22 : 20, w = Math.min((cw - gap * (cols - 1)) / cols, 190), name = 42, deep = c.big || c.of === 'card' ? 1.25 : 1.12, most = Math.max(1, Math.floor((ch + 12) / (w * (c.big ? 1.02 : deep) + name + 12))), h = Math.min(w * deep, (ch - (most - 1) * 12) / most - name), step = Math.min(h + name + 34, (ch - (h + name)) / Math.max(1, most - 1) || 0);
    for (const part of chunk(c.list, cols * most)) add(c.id, (leaf) => { top(leaf, T.chapters[c.id], counts(profile.written(c.id), c.list.length)); const x0 = PAD + (cw - w * cols - gap * (cols - 1)) / 2; return part.map((e, i) => cell(leaf, c, e, x0 + (i % cols) * (w + gap), HEAD + ((i / cols) | 0) * step, w, h, name)); });
  }
  const DEED = tight ? 76 : 84; for (const k of kins) for (const part of chunk(byKin[k], Math.floor(ch / DEED))) add('kin ' + k, (leaf) => { top(leaf, T.kins[k], counts(byKin[k].filter((id) => profile.has(id)).length, byKin[k].length)); part.forEach((id, i) => deed(leaf, id, HEAD + i * Math.min(DEED + 6, ch / Math.floor(ch / DEED)))); });

  // Who he is, and what his lives come to.
  function me(leaf) {
    const S = T.stats, p = profile, acc = ui.cloud && ui.cloud.state !== 'off' ? ui.cloud : null, name = make('button', 'name6', `top:${tight ? 58 : 78}px`), arm = Object.entries(p.all).filter(([k]) => k.startsWith('arm.')).sort((a, b) => b[1] - a[1])[0]?.[0].slice(4); const who = () => { name.replaceChildren(word(p.p.name || T.nameless, tight ? 34 : 40, W - 50).el, make('small', '', '', T.rename)); };
    who(); button(name, () => renames(leaf, name, who), T.rename); leaf.append(name);
    const list = [[S.pages, counts(p.written(), PAGES), 'table'], [S.feats, counts(Object.keys(p.p.done).filter((id) => FEATS[id]).length, Object.keys(FEATS).length), 'feats'], [S.lives, p.sum('lives')], [S.ends, p.sum('ends')], [S.kills, p.sum('kills')], [S.parries, p.sum('parries')], [S.time, `${Math.floor(p.sum('hours'))} h ${String(Math.floor((p.sum('hours') % 1) * 60)).padStart(2, '0')}`], [S.walked, metres(p.sum('km') * 1000)], [S.level, p.top('level') || 1], ...(arm && texts.WEAPONS[arm] ? [[S.arm, texts.WEAPONS[arm].name]] : [])], y = tight ? 146 : 188, high = Math.min(36, (H - y - (acc ? 190 : 150)) / list.length), box = make('div', 'rows5', `left:${PAD + 8}px;width:${cw - 16}px;top:${y}px`);
    for (const [a, b, to] of list) { const r = make(to ? 'button' : 'div', 'row5', `height:${high}px${(a + b).length > (tight ? 25 : 30) ? ';font-size:17px' : ''}`); r.append(make('span', '', '', a), make('i'), make('b', '', '', String(b))); if (to) button(r, () => goes(where[to]), `${a} ${b}`); box.append(r); } leaf.append(box);
    const last = Object.entries(p.p.done).filter(([id]) => FEATS[id]).sort((a, b) => b[1] - a[1]).slice(0, 4), foot = make('div', 'last5', `left:${PAD}px;width:${cw}px;bottom:${FOOT + 12}px`); for (const [id] of last) { const m = new Mark(FEATS[id].icon).set(1), b = make('button', '', 'padding:2px;background:#0c0c0d'); b.append(m.canvas); button(b, () => goes(where['kin ' + FEATS[id].kin] + Math.floor(byKin[FEATS[id].kin].indexOf(id) / Math.floor(ch / DEED))), texts.FEATS[id].name); foot.append(b); } leaf.append(foot);
    if (acc) account(leaf, acc); return [];
  }
  // His account: the way in, or how it stands and the way out.
  function account(leaf, acc) {
    const A = T.account, row = make('div', 'account5', `left:${PAD}px;width:${cw}px;bottom:${FOOT + (tight ? 78 : 82)}px`), link = (text, fn) => button(make('button', '', '', text), fn, text); let failed = false; leaf.append(row);
    const draws = () => { if (!row.isConnected && over) return; row.replaceChildren(...(acc.state === 'busy' ? [make('span', '', '', A.busy)] : acc.state === 'out' ? [failed ? make('span', '', '', A.refused) : '', plate(ui, A.enter, () => { if (!drag?.far && !over) enters(); }, { size: 22, wide: Math.min(cw - 20, 290) })] : [make('span', '', '', acc.state === 'lost' ? A.lost : A.signed), link(A.leave, () => acc.leave())])); };
    const enters = () => { failed = false; acc.enter().then((e) => { failed = !!e && !/closed|cancelled/.test(e); if (over) return; draws(); if (!e) again_(); }); }, again_ = () => { const l = leaves.get(0); if (l && !turning && !drag) { l.el.remove(); leaves.delete(0); if (i === 0) rests(); } };          // what was in his account is in the book now
    acc.ready().catch(() => {}); draws(); const off = acc.on(() => (row.isConnected ? draws() : off()));
  }
  function renames(leaf, name, who) {
    const f = make('input', '', `top:${name.offsetTop}px`); f.type = 'text'; f.maxLength = LONGEST; f.value = profile.p.name || ''; f.setAttribute('aria-label', T.rename); f.autocomplete = 'off'; f.spellcheck = false; name.style.visibility = 'hidden'; leaf.append(f); el.writes = true;
    let left = false; const ends = () => { if (left) return; left = true; el.writes = false; profile.rename(f.value); f.remove(); who(); name.style.visibility = ''; }; f.addEventListener('blur', ends); f.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') f.blur(); }); for (const n of ['pointerdown', 'pointerup']) f.addEventListener(n, (e) => e.stopPropagation()); f.focus();
  }
  function table(leaf, name, under, part) {
    top(leaf, name, under); const high = Math.min(tight ? 36 : 41, ch / part.length), box = make('div', 'rows5', `left:${PAD + 6}px;width:${cw - 10}px;top:${HEAD}px`); for (const [a, to, n, fresh] of part) { const r = make('button', 'row5' + (fresh?.() ? ' new5' : ''), `height:${high}px`), [v, of] = n(); r.append(make('span', '', '', a), make('i'), make('b', '', '', counts(v, of))); button(r, () => goes(where[to]), `${a} ${v} / ${of}`); box.append(r); } leaf.append(box); return [];
  }
  // One thing: its picture and its name, or the ink over both.
  function cell(leaf, c, e, x, y, w, h, high) {
    const state = profile.state(e), wet = state && profile.p.fresh.includes(e.key), b = make('button', 'cell5' + (!state ? ' black5' : wet ? ' wet5' : ''), `left:${x}px;top:${y}px;width:${w}px;height:${h + high}px`), art = make('div', 'art5', `height:${h}px`), name = make('div', 'name5', `height:${high - 7}px`), of = e.jewel ? 'thing' : c.of, seed = seedOf(e.key), blot = !state || wet ? new Blot(w, h, seed) : null; b.dataset.key = e.key; b.append(art, name); leaf.append(b);
    const says = () => { name.replaceChildren(state && !(wet && blot.ink > 0.5) ? e.T.name : scratch(w * (0.55 + hash(seed, 1, 1) * 0.35), seed)); }; says(); if (blot) art.append(blot.draw(1).el);
    pictureOf(ui, e, of).then((a) => { if (state) { const full = c.big || of === 'card', p = full ? copy(a, w, h) : leans(a, w - 14, h - 12); if (full) { p.style.width = `${w}px`; p.style.height = `${h}px`; p.style.objectFit = 'cover'; } if (state === 'seen') p.className = 'dim5'; art.prepend(p); } blot?.under(c.big || of === 'card' ? a : leans(a, w - 14, h - 12)); });
    button(b, () => (state ? looks(c, e, of, b, art) : shakes(b)), state ? e.T.name : T.unknown);
    // The ink draws back, once the page lies open.
    return { shown() { if (!wet || !blot.el.isConnected) return; profile.looked(e.key); let said = false; const dries = clock.run(ui.still ? 0.05 : DRY, (k) => { blot.draw(1 - k); if (k > 0.5 && !said) { said = true; says(); } }, { delay: 0.25 }); dries.then(() => { blot.el.remove(); b.classList.remove('wet5'); }); } };
  }
  const shakes = (b) => { ui.sound('page_touch', { gain: 0.2, rate: 0.6 }); clock.run(0.22, (k) => { b.style.transform = k < 1 ? `translateX(${(Math.sin(k * 18) * 2.5 * (1 - k)).toFixed(1)}px)` : ''; }); };
  // From nearer: its words, what it does, when it was found.
  async function looks(c, e, of, b, art) {
    if (near) return; const token = (near = {}), r = art.getBoundingClientRect(), R = el.getBoundingClientRect(), t = e.T, had = profile.state(e) === 'found', n = c.of === 'foe' ? profile.sum('kill.' + e.id) : 0; ui.sound('page_touch', { gain: 0.35, rate: 1.2 }); ui.buzz(6);
    const a = await pictureOf(ui, e, of); if (over) return; const big = c.of !== 'thing' && c.of !== 'spell';
    const n_ = await closer(ui, el, { art: copy(a, 100, 100), from: { x: r.left - R.left, y: r.top - R.top, w: r.width, h: r.height }, lying: a.width > a.height * 1.6 && !big, name: t.name, lines: [[t.line || '', ''], [t.effect || t.effects?.[0] || '', 'effect'], [n ? `${T.fallen} : ${n}` : '', 'note'], [had ? texts.fill(T.found, { date: day(ui, profile.p.found[e.key]) }) : T.appeared, 'note']], ways: [], back: () => { near = null; } }); if (near === token) near = n_;
  }
  function deed(leaf, id, y) {
    const f = FEATS[id], t = texts.FEATS[id], at_ = profile.p.done[id], [v, n] = profile.along(id), row = make('div', 'deed5' + (at_ ? '' : ' not5'), `left:${PAD}px;width:${cw}px;top:${y}px`), m = new Mark(f.icon, at_ ? {} : { pal: INKED }).set(at_ ? 1 : 0.62, false), box = make('div', '', `flex:none;width:${m.canvas.style.width};height:${m.canvas.style.height};${at_ ? 'background:#0c0c0d' : ''}`), say = make('div'); box.append(m.canvas);
    say.append(make('h4', '', '', t.name), make('p', '', '', texts.fill(t.line, { n: String(n) }))); if (at_) say.append(make('div', 'far5', '', day(ui, at_))); else if (n > 1) { const far = make('div', 'far5'), bar = make('em'), full = make('i', '', `width:${clamp(v / n) * 100}%`); bar.append(full); far.append(bar, make('span', '', '', counts(Math.floor(v), n))); say.append(far); } row.append(box, say); leaf.append(row);
  }

  // ---- turning them
  const leaves = new Map(); let i = 0, drag = null, turning = null, open = false; const leaf = (n) => {
    if (n < 0 || n >= pages.length) return null; if (leaves.has(n)) return leaves.get(n); const e = make('div', 'leaf', `left:7px;top:6px;width:${W}px;height:${H}px;background-image:${url}`); bound.insertBefore(e, lid.isConnected ? lid : null); const parts = pages[n](e) || []; e.append(make('div', 'foot5', '', String(n + 1))); const l = { el: e, parts, n }; leaves.set(n, l); return l;
  };
  // k: 0 it lies there, 1 it has gone over to the left.
  const pose = (l, k) => { if (!l) return; l.el.style.transform = k > 0 ? `rotateY(${(-GONE * k).toFixed(2)}deg)` : ''; l.el.style.setProperty('--s', (k * 0.7).toFixed(3)); l.el.style.visibility = k >= 1 ? 'hidden' : ''; };
  const order = () => { for (const [n, l] of leaves) { if (Math.abs(n - i) > 1) { l.el.remove(); leaves.delete(n); continue; } l.el.style.zIndex = pages.length - n; pose(l, n < i ? 1 : 0); } }, rests = () => { leaf(i); order(); if (open) for (const p of leaves.get(i).parts) p.shown?.(); steers(); clock.wait(0.12).then(() => { if (over || turning || drag) return; leaf(i + 1); leaf(i - 1); order(); }); };
  // To another page: one of them turns, whatever lies between.
  function goes(n, from = 0) {
    n = clamp(n, 0, pages.length - 1); if (n === i || turning || over) return; const on = n > i, a = i; if (Math.abs(n - i) > 1) for (const [m, l] of leaves) if (m !== i) { l.el.remove(); leaves.delete(m); } const to = leaf(n), was = leaves.get(a), moves = on ? was : to; to.el.style.zIndex = on ? 1 : 2; was.el.style.zIndex = on ? 2 : 1; pose(on ? to : was, 0); if (!on) pose(to, 1 - from);
    i = n; steers(); ui.sound('page_touch', { gain: 0.5, rate: 0.85 + Math.random() * 0.2 }); ui.buzz(6); turning = clock.run(ui.still ? 0.02 : TURN * (1 - from * 0.6), (k) => pose(moves, on ? from + (1 - from) * ui.ease.inout(k) : (1 - from) * (1 - ui.ease.inout(k)))); turning.then(() => { turning = null; if (!over) rests(); });
  }
  el.addEventListener('pointerdown', (e) => { e.stopPropagation(); if (e.isPrimary === false || near || turning || over || el.writes) return; drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, k: 0, way: 0, at: e.timeStamp }; });
  el.addEventListener('pointermove', (e) => {
    const d = drag; if (e.pointerId !== d?.id) return; const dx = e.clientX - d.x; if (!d.far && (Math.abs(dx) < 9 || Math.abs(dx) < Math.abs(e.clientY - d.y))) return; d.far = 1; const way = dx < 0 ? 1 : -1; if (way !== d.way) { if (d.way) order(); d.way = way; d.to = leaf(i + way); order(); }
    d.k = d.to ? clamp(Math.abs(dx) / (W * 0.9)) : clamp(Math.abs(dx) / W) * 0.06; const l = way > 0 ? leaves.get(i) : d.to; if (l) pose(l, way > 0 ? d.k : 1 - d.k); d.v = Math.abs(dx) / Math.max(1, e.timeStamp - d.at);
  });
  const lets = (e) => { const d = drag; if (e.pointerId !== d?.id) return; setTimeout(() => { if (drag === d) drag = null; }); if (!d.far) return; const { way, k } = d; if (d.to && (k > 0.3 || (d.v > 0.45 && k > 0.06)) && e.type === 'pointerup') { goes(i + way, k); return; } const l = way > 0 ? leaves.get(i) : d.to; if (!l) return; turning = clock.run(0.18, (q) => pose(l, way > 0 ? k * (1 - q) : 1 - k * (1 - q))); turning.then(() => { turning = null; order(); }); };
  el.addEventListener('pointerup', lets); el.addEventListener('pointercancel', lets);

  // ---- the corners
  const corner = (name, css, fn, label) => { const b = make('button', 'icon', css), m = new Mark(name, { framed: false, pal: INKED }).set(1); b.append(m.canvas); button(b, fn, label); bound.append(b); return b; };
  const X = 'z-index:900;', list = corner('list', X + 'left:12px;top:' + (tight ? 4 : 12) + 'px', () => goes(where.table), T.contents), shut = corner('shut', X + 'right:12px;top:' + (tight ? 4 : 12) + 'px', () => shuts(), T.shut), back = corner('back', X + 'left:12px;bottom:2px', () => goes(i - 1), T.back), next = corner('next', X + 'right:12px;bottom:2px', () => goes(i + 1), T.next);
  const steers = () => { back.style.visibility = i > 0 ? '' : 'hidden'; next.style.visibility = i < pages.length - 1 ? '' : 'hidden'; list.style.visibility = i === where.table ? 'hidden' : ''; };
  async function shuts(quick = false) {
    if (over) return; over = true; el.style.pointerEvents = 'none'; profile.save(); if (!quick) { ui.sound('page_touch', { gain: 0.5, rate: 0.6 }); await clock.run(ui.still ? 0.02 : 0.3, (k) => { bound.style.transform = `scale(${1 - 0.1 * k})`; el.style.opacity = 1 - k; }); } el.remove(); host.covered = false; host.keys = keys; host.refit = refit; answer();
  }
  host.keys = { ok: () => {}, no: () => (near?.shut ? near.shut() : shuts()), left: () => goes(i - 1), right: () => goes(i + 1) };
  host.refit = () => { if (el.writes) return; const at_ = Object.keys(where).filter((k) => where[k] <= i).sort((a, b) => where[b] - where[a])[0]; refit?.(); shuts(true); again = book(ui, { host, profile, at: at_ }); }; let again = null;

  // ---- it comes shut, and opens
  i = where[at] ?? where['kin ' + at] ?? 0; lid.style.zIndex = 950; bound.append(lid); rests(); const still = ui.still; ui.sound('page_touch', { gain: 0.45, rate: 0.7 });
  await clock.run(still ? 0.02 : 0.32, (k) => { el.style.setProperty('--k', k * 0.94); bound.style.opacity = clamp(k * 1.6); bound.style.transform = `scale(${0.74 + 0.08 * ui.ease.out(k)})`; }); ui.sound('page_touch', { gain: 0.6, rate: 0.55 }); ui.buzz(12);
  await clock.run(still ? 0.02 : OPENS, (k) => { const q = ui.ease.inout(k); lid.style.transform = `rotateY(${-GONE * q}deg)`; lid.style.filter = `brightness(${1 - q * 0.6})`; bound.style.transform = `scale(${0.82 + 0.18 * ui.ease.smooth(clamp(k * 1.15))})`; }, { delay: still ? 0 : 0.16 }); lid.remove(); bound.style.transform = ''; open = true; if (!turning && !over) rests();
  await done; if (again) await again;
}
