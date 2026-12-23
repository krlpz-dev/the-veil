import { Figure } from './figure.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { attributes } from './attributes.js';
import { closer } from './closer.js';
import { deck } from './deck.js';
import { copy, engraving, picture } from './fine.js';
import { cross } from './icons.js';
import { switches } from './pause.js';
import { handled, wordsOf } from './stuff.js';

// What he has, and what he is, on five pages. Their names are at the bottom, where the thumb is.
//   equipment     he stands there like a statue, with what he wears round him. A touch on a part of him lights it, and shows what he carries that could go there
//   flesh         the same statue without its clothes, and what is open on it
//   inventory     what he finds without looking, and his bag
//   attributes    how far he has come in each skill (attributes.js)
//   skills        his cards (deck.js)
// A touch on a thing brings it to the middle of the screen, large, with its words and what can be done with it (closer.js). A finger can also take it from one place to another.
//
//   ui.who     what the game lets one see: { things, growth, light, most, sealed, wounds, heals(), treat(), drop(), figure() }     (src/game/game.js)
//   await ui.pack({ tab })       until he closes it. tab: 0..4, the last one he has looked at when it is not said
const PAGES = ['equipment', 'flesh', 'inventory', 'attributes', 'skills'], LEFT = ['brow', 'throat', 'hand', 'belt'], RIGHT = ['cape', 'top', 'legs'], ARMS = ['held', 'rest'], QUICK = ['quick0', 'quick1', 'quick2'], SPELLS = ['spell0', 'spell1', 'spell2'], BAG = ['bag0', 'bag1', 'bag2', 'bag3', 'bag4', 'bag5'], ROW = ['row0', 'row1', 'row2', 'row3', 'row4', 'row5'];
const relic = (id) => ({ kind: 'relic', id }), GHOST = { brow: relic('casque'), throat: relic('dent'), hand: relic('bague'), belt: relic('fiole'), cape: relic('cloak'), top: relic('coat'), legs: relic('boots'), rest: { kind: 'weapon', id: 'epee' } }, UNDER = { top: 'shirt', legs: 'rags' };   // what goes there, very faint; what is under his clothes
const MARK = [(ui) => picture(ui, relic('casque')), (ui) => engraving(ui, 's_heart'), (ui) => picture(ui, relic('purse')), (ui) => engraving(ui, 'grudge'), (ui) => engraving(ui, 'epee')];
const TAP = 9, LIFT = 46;                                              // css px: a finger that has moved less than this has only touched; how far above it a thing hangs
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };
let last = 0;

export async function pack(ui, { tab = last } = {}) {
  const { who, clock, texts, audio } = ui, { things } = who, T = texts.UI, P = texts.PACK, el = ui.open('pack', 'black'); let over = false, answer; const done = new Promise((ok) => { answer = ok; });
  ui.held = true; audio?.duck?.(0.85, 0.3); el.quiet = () => true; el.style.opacity = 0; let man = null, stop = null, at = -1;
  el.onclose = () => { ui.held = false; stop?.(); man?.dispose(); over = true; answer(null); };
  await ui.fonts; if (ui.screen !== el) return done;

  // ---- where everything is, in css px of a page
  const tight = ui.vh < 720, wide = Math.min(ui.vw, 560), x0 = (ui.vw - wide) / 2, pad = 12, head = ui.safe.t + (tight ? 44 : 56), nav = tight ? 58 : 70, H = ui.vh - ui.safe.b - nav - head, tag = tight ? 18 : 22;
  const pages = PAGES.map(() => { const e = make('div', 'at panel', `left:${x0}px;top:${head}px;width:${wide}px;height:${H}px;display:none`); el.append(e); return { el: e, cells: {}, slots: {} }; }), [worn, flesh, bag] = pages;
  const put = (page, p, x, y, w, h, cls = '') => { page.cells[p] = { x, y, w, h }; const s = (page.slots[p] = make('div', `at slot ${cls}`, `left:${x}px;top:${y}px;width:${w}px;height:${h}px`)); page.el.append(s); return s; }, label = (page, text, x, y, right = false) => { const l = make('div', 'at tag', `${right ? 'right' : 'left'}:${x}px;top:${y}px`); l.textContent = text; page.el.append(l); return l; };

  // He stands above, what could go on him, or heal him, is in a row under him.
  const cell = Math.min(62, (wide - pad * 2 - 40) / 6), rowY = H - cell - 6, arm = tight ? 46 : 58, armY = rowY - tag - arm - (tight ? 4 : 10), N = { w: wide, h: armY - (tight ? 4 : 10) }, line = N.h / 4, sw = Math.min(82, wide * 0.2), sh = Math.min(sw * 1.18, line - (tight ? 6 : 14)), sy = (i) => i * line + (line - sh) / 2;
  man = new Figure(ui, who.figure?.() || null, N.w, N.h); man.el.style.left = man.el.style.top = 0; const web = make('div', 'at web');
  const stands = (page) => { page.el.prepend(make('div', 'at glow', `left:0;top:0;width:${wide}px;height:${N.h}px`), man.el); };
  worn.el.append(web); LEFT.forEach((p, i) => put(worn, p, pad, sy(i), sw, sh)); RIGHT.forEach((p, i) => put(worn, p, wide - pad - sw, sy(i), sw, sh)); ARMS.forEach((p, i) => put(worn, p, pad + i * ((wide - pad * 2 + 8) / 2), armY, (wide - pad * 2 - 8) / 2, arm));
  for (const page of [worn, flesh]) { page.said = make('div', 'at row3', `left:${pad}px;right:${pad}px;top:${rowY - tag + 1}px`); page.el.append(page.said); ROW.forEach((p, i) => put(page, p, pad + i * (cell + 8), rowY, cell, cell)); page.row = []; }
  // His life, under his feet, when he looks at his wounds.
  const life = make('div', 'at life', `left:${pad}px;right:${pad}px;top:${armY + arm - 12}px`), blood = make('i'), lost = make('b'), lifeTag = label(flesh, P.life, pad, armY + arm - 32); life.append(blood, lost); life.setAttribute('role', 'img'); flesh.el.append(life); let light = who.light;
  // Three things side by side, with their names.
  const magic = SPELLS.some((p) => things.at[p]), rows = magic ? 4 : 3, under = tight ? 32 : 36, footH = tight ? 40 : 52, gap = 10, cw = (wide - pad * 2 - gap * 2) / 3, ch = Math.min(cw * 1.2, (H - footH - tag * (magic ? 3 : 2) - rows * under - 6) / rows); let y = 2;
  for (const [text, list] of [[P.quick, QUICK], [P.bag, BAG], ...(magic ? [[P.spells, SPELLS]] : [])]) { label(bag, text, pad, y); y += tag; list.forEach((p, i) => { put(bag, p, pad + (i % 3) * (cw + gap), y + ((i / 3) | 0) * (ch + under), cw, ch, 'named'); }); y += Math.ceil(list.length / 3) * (ch + under); }
  const sum = make('div', 'at coins purse', `left:${pad}px;top:${H - footH}px;height:${footH - 4}px`), many = make('span'), load = label(bag, '', pad, H - footH / 2 - 11, true); load.classList.add('load'); many.textContent = String(things.coins); sum.setAttribute('aria-label', `${texts.BODY.coins.name} ${things.coins}`); sum.append(many); bag.el.append(sum); picture(ui, relic('purse')).then((c) => sum.prepend(copy(c, 44, footH - 8)));

  // ---- a place, and what is in it
  let grab = null, near = null, asks = null, sel = null; const away = new Set();          // near: what is large, in the middle. asks: the remedy he is choosing a wound for. sel: the part of him that is lit
  const page = () => pages[at] || worn, holds = (p, g = page()) => (p.startsWith('row') ? g.row[ROW.indexOf(p)] : things.at[p]) || null, spotOf = (t, g = page()) => Object.keys(g.cells).find((p) => holds(p, g) === t);
  const small = (t, c) => picture(ui, t).then((a) => copy(a, c.w - (t.kind === 'weapon' ? 14 : 12), c.h - 10));
  function draw(p, g = page()) {
    const s = g.slots[p], t = holds(p, g); if (!s) return null; s.classList.toggle('gone', !!t && away.has(t)); s.classList.toggle('fresh', !!t && things.fresh.has(t)); s.classList.toggle('on', p === sel); if (p.startsWith('row')) s.style.display = t ? '' : 'none'; if (s.shown === t) return null; s.shown = t; const ghost = t ? null : GHOST[p]; s.classList.toggle('bare', !t); s.classList.toggle('ghost', !!ghost);
    const name = s.classList.contains('named') && t ? make('span') : null; if (name) name.textContent = wordsOf(texts, t).name; if (!t && !ghost) { s.replaceChildren(); return null; } return small(t || ghost, g.cells[p]).then((c) => { if (s.shown === t) { s.replaceChildren(c); if (name) s.append(name); } });
  }
  // What the row under him holds, and what is said over it.
  function row() {
    const inBag = [...QUICK, ...BAG].map((p) => things.at[p]).filter(Boolean), sore = wounds().length; worn.row = sel ? inBag.filter((t) => things.may(t, sel)).slice(0, 6) : []; flesh.row = [...new Map(inBag.filter((t) => who.heals?.(t) || t.kind === 'item').map((t) => [t.id, t])).values()].slice(0, 6);
    if (sel) says(worn, worn.row.length ? texts.fill(P.fits, { name: texts.BODY[sel].name }) : `${texts.BODY[sel].name}. ${P.nofit}`); else says(worn, P.part); says(flesh, asks ? P.choose : sore ? (flesh.row.length ? P.treat : P.none) : P.nothing, !!(asks || sore));
  }
  function says(g, text, red = false) { const { said } = g; if (said.text === text) return; said.text = text; const s = new Say(text, red ? 'red' : ''); said.replaceChildren(s.el); clock.run(0.2, (k) => s.set(k)); }
  const wounds = () => who.wounds || [];
  function all() { row(); const l = []; for (const g of pages) for (const p in g.cells) l.push(draw(p, g)); const n = things.weight, r = things.room; load.textContent = `${P.weight} ${n} / ${r}`; load.classList.toggle('red', n > r); dots(); return Promise.all(l); }
  function pulse() { const most = who.most ?? 1; blood.style.width = `${(clamp(light) * 100).toFixed(1)}%`; lost.style.width = `${(clamp(1 - most) * 100).toFixed(1)}%`; life.setAttribute('aria-label', `${P.life} ${Math.round(light * 100)}`); }

  // One part of him is lit, and a line leads to what he has there.
  function choose(p) {
    sel = p; man.light(p); web.innerHTML = ''; if (p && man.doll) { const c = worn.cells[p], [mx, my] = man.middle(p), low = ARMS.includes(p), left = c.x < wide / 2, a = low ? c.x + c.w / 2 : left ? c.x + c.w : c.x, b = low ? c.y : c.y + c.h / 2; web.innerHTML = `<svg width="${wide}" height="${H}"><path d="M${a.toFixed(1)} ${b.toFixed(1)}L${mx.toFixed(1)} ${my.toFixed(1)}"/><circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="3"/></svg>`; } all();
  }
  function rests() { asks = null; man.wounds(at === 1 ? wounds() : []); row(); }

  // ---- one thing, closer
  const whole = () => who.light >= (who.most ?? 1) - 0.01, idle = (t) => t.kind === 'item' && !(who.heals?.(t) && wounds().length) && whole();          // nothing of him needs it
  const box = (e) => { const r = e.getBoundingClientRect(), o = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const ways = (t) => { const l = []; if (who.sealed) return l; const add = (how, text) => l.push({ how, text, fn: () => act(how, t) }); if (t.kind === 'item' && !idle(t)) add('use', P.use); if (things.goes(t, 'equip')) add('equip', T.equip); else if (at !== 1 && (things.goes(t, 'stow') || things.goes(t, 'stow') === '')) add('stow', T.stow); if (things.lets(t)) add('drop', T.drop); return l; };
  async function closerTo(o) { if (near || over) return; const token = (near = { over: false }), c = await o(), n = !over && near === token && (await closer(ui, el, { ...c, back: () => { near = null; c.back?.(); } })); if (n) { near = n; if (over) n.el.remove(); } }
  const look = (t, p) => closerTo(async () => {
    const w = wordsOf(texts, t), art = await picture(ui, t), s = page().slots[p]; things.fresh.delete(t); const from = box(s); s.classList.add('gone');
    return { art: copy(art, 100, 100), from, lying: t.kind === 'weapon', name: w.name, lines: [[w.line, ''], [w.effect, 'effect'], [who.sealed ? T.near : idle(t) ? P.nothing : '', who.sealed ? 'red' : 'note']], ways: ways(t), back: () => { s.classList.remove('gone'); if (!over) all(); } };
  });
  const sore = (o) => closerTo(async () => {
    const w = texts.WOUNDS[o.part], mine = who.sealed ? [] : flesh.row.filter((t) => who.heals?.(t)).slice(0, 3), rack = make('div'), each = Math.min(118, (wide - 44) / Math.max(2, mine.length)); man.wounds(wounds(), { lit: o });
    for (const t of mine) { const b = make('button', 'cure', `width:${each}px`), name = wordsOf(texts, t).name, tell = make('span'), f = make('div', 'slot', `height:${each * 1.1}px`); b.type = 'button'; b.setAttribute('aria-label', name); b.dataset.how = 'treat'; tell.textContent = name; f.append(copy(await picture(ui, t), each - 16, each * 1.1 - 14)); b.append(f, tell); b.onlit = (on) => f.classList.toggle('on', on); ui.tap(b, async () => { const c = near; if (!c?.shut) return; await c.shut(true); heal(t, o); }, { sound: null }); rack.append(b); }
    return { name: w.name, lines: [[w.line, ''], [w.effect, 'effect'], [who.sealed ? T.near : mine.length ? '' : P.none, 'red']], others: rack, back: rests };
  });
  const bare = (p) => closerTo(async () => { const g = texts.GEAR[UNDER[p]]; return { art: copy(await picture(ui, relic(UNDER[p])), 100, 100), from: box(worn.slots[p]), name: g.name, lines: [[g.line, ''], [g.effect, 'effect']] }; });
  const riches = () => closerTo(async () => ({ art: copy(await picture(ui, relic('purse')), 100, 100), from: box(sum.firstChild), name: `${things.coins} ${texts.BODY.coins.name}`, lines: [[texts.BODY.coins.goes, '']] }));

  // ---- what he can do
  async function act(how, t) {
    if (over || grab) return; const c = near, no = (text) => { c.tell(text, true); ui.buzz([6, 40, 6]); }; if (who.sealed) { no(T.near); return; } ui.buzz(8);
    if (how === 'use') {
      const list = wounds(), cures = who.heals?.(t); if (!(cures && list.length) && whole()) { no(P.nothing); return; } await c.shut(true); if (over) return; if (cures && list.length) turn(1);          // he looks at what he is doing
      if (cures && list.length > 1) { asks = t; man.wounds(list, { asked: true }); row(); ui.sound('ui_tick', { gain: 0.5 }); return; } heal(t, cures ? list[0] || null : null); return;
    }
    const from = things.where(t); if (how === 'drop') { if (!things.lets(t)) { no(T.never); return; } await c.shut(true); if (over) return; const p = spotOf(t); if (!who.drop(from)) return; handled(ui, t, 0.8); if (p) falls(t, page().cells[p]); man.doll?.see(); all(); return; }
    const to = how === 'equip' && sel && things.may(t, sel) ? sel : things.goes(t, how); if (!to) { no(to === '' ? T.full : T.never); return; } await c.shut(true); if (over) return; if (how === 'equip' && at !== 0) { turn(0); await clock.wait(0.12); if (over) return; } moves(from, to);
  }
  function heal(t, wound) {
    if (over || !who.treat?.(t, wound)) return; if (wound) man.closes(wound); if (t.id === 'flask') ui.sound('ui_tick', { gain: 0.5, rate: 1.9 }); else audio?.stuff?.('cloth', { dur: 0.5, gain: 0.5, rate: t.id === 'bandage' ? 0.9 : 1.2 }); ui.sound('light_in', { gain: 0.45 }); ui.buzz([0, 14, 40, 22]); asks = null; man.wounds(at === 1 ? wounds() : []); all(); if (wound) says(flesh, P.closed); clock.wait(1.8).then(() => { if (!over && !asks) rests(); });
  }
  // From one place to another, through the air. What was there comes back the other way.
  function moves(from, to, air = null) {
    const g = page(), was = { ...things.at }, t = was[from], seen = new Map(); for (const p in g.cells) { const q = holds(p, g); if (q) seen.set(q, mid(p)); } if (air) seen.set(t, air); if (!things.move(from, to)) { ui.buzz([6, 40, 6]); return false; }
    handled(ui, t); things.fresh.delete(t); man.doll?.see(); if (at === 0 && worn.cells[to]) choose(to); else all(); for (const p in g.cells) { const q = holds(p, g), a = q && seen.get(q), b = q && mid(p); if (a && (a[0] !== b[0] || a[1] !== b[1])) flies(q, a, p); else if (q === t && !a) flies(q, [wide / 2, H], p); } rests(); all(); return true;
  }
  const mid = (p, g = page()) => { const c = g.cells[p]; return [c.x + c.w / 2, c.y + c.h / 2]; };
  // A picture in the air. pose(x, y): its middle.
  async function loose(t, c) { const g = page(), e = await small(t, c), w = parseFloat(e.style.width), h = parseFloat(e.style.height); e.classList.add('at', 'loose'); e.pose = (x, y, a = 0, k = 1) => { e.style.transform = `translate(${x - w / 2}px,${y - h / 2}px) rotate(${a}deg) scale(${k})`; }; g.el.append(e); return e; }
  async function flies(t, [x, y], to) {
    const g = page(); away.add(t); draw(to, g); const l = await loose(t, g.cells[to]), [a, b] = mid(to, g); l.pose(x, y); await clock.run(ui.still ? 0.02 : 0.22, (k) => { const e = ease(k); l.pose(x + (a - x) * e, y + (b - y) * e - Math.sin(Math.PI * k) * 9); }); l.remove(); away.delete(t); if (!over) { ui.buzz(5); draw(to, g); }
  }
  async function falls(t, c) { const l = await loose(t, c), x = c.x + c.w / 2, y = c.y + c.h / 2; await clock.run(ui.still ? 0.02 : 0.36, (k) => { l.pose(x, y + 110 * k * k, 14 * k); l.style.opacity = 1 - k; }); l.remove(); }

  // ---- a finger
  let finger = null; const inPage = (e) => [e.clientX - x0, e.clientY - head], gapTo = (c, X, Y) => Math.max(c.x - X, X - c.x - c.w, c.y - Y, Y - c.y - c.h), lit = (p, k) => page().slots[p]?.style.setProperty('--lit', k), onHim = (X, Y) => at < 2 && X > wide * 0.24 && X < wide * 0.76 && Y > 0 && Y < N.h;
  const wound = (X, Y, far) => { let best = null, bd = far; if (at === 1) for (const o of wounds()) { const s = man.spot(o), d = Math.hypot(s.x - X, s.y - Y); if (d < bd) { bd = d; best = o; } } return best; };
  function what(X, Y) {
    const o = wound(X, Y, 34); if (o) return { wound: o }; const { cells } = page(); let best = null, bd = 5; for (const p in cells) { if (p.startsWith('row') && !holds(p)) continue; const d = gapTo(cells[p], X, Y); if (d < bd) { bd = d; best = p; } } if (best) return { place: best, thing: holds(best) };
    if (at === 2 && Y > H - footH && X < wide / 2) return { coins: true }; return onHim(X, Y) ? { man: true, part: at === 0 ? man.touched(X, Y) : null } : {};
  }
  const pointed = (e) => { if (finger || over || near || at > 2 || e.isPrimary === false) return; const [X, Y] = inPage(e), g = page().el; audio?.unlock?.(); const w = what(X, Y); finger = { id: e.pointerId, x: e.clientX, y: e.clientY, X, Y, far: 0, what: w, yaw: man.yaw }; if (w.thing) lit(w.place, 0.6); try { g.setPointerCapture(e.pointerId); } catch { /* gone */ } };
  const moved = (e) => {
    const f = finger; if (e.pointerId !== f?.id || over) return; [f.X, f.Y] = inPage(e); f.far = Math.max(f.far, Math.hypot(e.clientX - f.x, e.clientY - f.y)); if (f.far < TAP) return;
    if (f.what.man || f.what.wound) { if (sel) choose(null); man.held = true; man.yaw = f.yaw + (e.clientX - f.x) * 0.012; return; }
    const { thing: t, place: p } = f.what; if (!t || grab || t.kind === 'spell') return; if (who.sealed) { if (at < 2) says(page(), T.near, true); return; }
    const [x, y] = mid(p), g = (grab = { t, place: p, from: things.where(t), over: null, l: null, x, y, vx: 0, vy: 0 }); loose(t, page().cells[p]).then((l) => { if (grab !== g) { l.remove(); return; } g.l = l; l.pose(g.x, g.y); away.add(t); draw(p); }); handled(ui, t, 0.5); ui.buzz(6); lit(p, 0); for (const q in page().cells) if (!q.startsWith('row') && q !== g.from && things.may(t, q)) lit(q, 0.45);
  };
  const release = (e) => {
    const f = finger; if (e.pointerId !== f?.id) return; finger = null; man.held = false; if (f.what.place) lit(f.what.place, 0);
    if (grab) {
      const { t, from, place, over: to, l, x, y } = grab; grab = null; for (const q in page().cells) lit(q, 0); l?.remove(); away.delete(t); if (to?.part) { heal(t, to); return; }
      const p = to === 'man' ? things.goes(t, 'equip') : to === 'bag' ? things.goes(t, 'stow') : to; if (p && moves(from, p, [x, y])) return; if (to) ui.buzz([6, 40, 6]); rests(); flies(t, [x, y], place); return;
    }
    if (e.type !== 'pointerup' || f.far >= TAP) return; ui.sound('ui_tick', { gain: 0.5 }); ui.buzz(5); const w = f.what;
    if (w.wound) { if (asks) heal(asks, w.wound); else sore(w.wound); return; } if (asks) rests(); if (w.thing) { if (at === 0 && !w.place.startsWith('row')) choose(w.place); look(w.thing, w.place); } else if (w.coins) riches(); else if (at === 0) { const p = w.place || w.part; if (p && p === sel && UNDER[p] && !things.at[p]) bare(p); else choose(p === sel ? null : p || null); }
  };
  for (const g of [worn, flesh, bag]) { g.el.addEventListener('pointerdown', pointed); g.el.addEventListener('pointermove', moved); g.el.addEventListener('pointerup', release); g.el.addEventListener('pointercancel', release); }
  // Where it would go if the finger let go now: a place that takes it, a wound, himself, or his bag.
  function aim(dt) {
    const g = grab, { t, from } = g, { cells } = page(), { X, Y } = finger; let to = null; for (const [Yy, far] of [[Y - LIFT, 8], [Y, 14]]) { let bd = far; if (!to) for (const p in cells) { if (p.startsWith('row') || p === from || !things.may(t, p)) continue; const d = gapTo(cells[p], X, Yy); if (d < bd) { bd = d; to = p; } } }        // under the thing, or else under the finger
    if (!to && at === 1 && who.heals?.(t)) to = wound(X, Y - LIFT, 34) || wound(X, Y, 26); if (!to && at === 0 && onHim(X, Y) && things.goes(t, 'equip')) to = 'man'; if (!to && at === 0 && Y - LIFT * 0.6 > rowY - tag && !g.place.startsWith('row') && things.goes(t, 'stow')) to = 'bag';
    if (to !== g.over) { if (to?.part || g.over?.part) man.wounds(wounds(), { lit: to?.part ? to : null, asked: true }); for (const q of [g.over, to]) if (q && cells[q]) lit(q, q === to ? 1 : 0.45); g.over = to; if (to) ui.buzz(4); }
    let tx = X, ty = Y - LIFT; if (cells[to]) { const [a, b] = mid(to); tx += (a - tx) * 0.5; ty += (b - ty) * 0.5; } const k = 620 / (1 + things.weigh(t) * 0.55), c = 2 * Math.sqrt(k) * 0.82; g.vx += ((tx - g.x) * k - g.vx * c) * dt; g.vy += ((ty - g.y) * k - g.vy * c) * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.l?.pose(g.x, g.y, clamp(g.vx * 0.014, -14, 14), 1.12);
  }

  // ---- the five pages, and the way out
  const title = make('div', 'at title3', `left:96px;right:96px;top:${ui.safe.t}px;height:${head - ui.safe.t}px`); el.append(title);
  const bar = make('div', 'at tabs', `left:${x0}px;width:${wide}px;bottom:${ui.safe.b}px;height:${nav}px`), tabs = PAGES.map((name, i) => { const b = make('button', 'tab3'), mark = make('i'), text = make('span'); b.type = 'button'; b.dataset.tab = name; text.textContent = P[name]; MARK[i](ui).then((c) => mark.append(copy(c, 34, tight ? 26 : 34))); b.append(mark, text); ui.tap(b, () => { if (!near) turn(i); }, { sound: 'page_touch' }); bar.append(b); return b; }); el.append(bar);
  // A mark on the pages where something waits for him.
  const dots = () => { tabs[1].classList.toggle('hurt', wounds().length > 0); tabs[2].classList.toggle('fresh', [...things.fresh].some((t) => /^(bag|quick)/.test(things.where(t) || ''))); };
  function turn(i) {
    if (at === i || grab) return; at = last = i; asks = null; tabs.forEach((b, k) => { b.classList.toggle('on', k === i); b.setAttribute('aria-pressed', k === i); }); const w = new Word(P[PAGES[i]], { face: 'small', size: tight ? 30 : 36, seed: 5 + i * 4, worn: 0.25, width: ui.vw - 150 }); title.replaceChildren(w.el); pages.forEach((g, k) => { g.el.style.display = k === i ? '' : 'none'; if (k !== i) g.live?.remove(); if (k !== i) g.live = null; });
    const g = pages[i]; if (i < 2) { sel = null; web.innerHTML = ''; man.light(null); stands(g); man.glow = 0; man.yaw = 0; const now = man.doll?.see(true, i === 1); man.wait = 0; if (now === false) { man.el.style.opacity = 0; g.waits = true; } else man.el.style.opacity = 1; rests(); } if (i === 3) g.live = attributes(ui, g.el); if (i === 4) g.live = deck(ui, g.el); all(); clock.run(0.16, (k) => { w.set(k, 1.15); g.el.style.opacity = k; });
  }
  const signs = switches(ui, el), x = cross(), shut = make('button', 'icon'); x.set(0.9); shut.type = 'button'; shut.setAttribute('aria-label', P.close); shut.style.cssText = `right:calc(0px + var(--r));top:calc(${tight ? -8 : -3}px + var(--t));z-index:3`; shut.append(x.canvas); shut.onlit = (on) => x.set(on ? 1.4 : 0.9); const back = () => { if (near) near.shut?.(); else leave(); }; ui.tap(shut, back, { sound: 'ui_confirm' }); el.append(shut);
  signs.forEach((b, i) => { b.style.cssText = `left:calc(${i * 40 - 6}px + var(--l));top:calc(${tight ? -8 : -3}px + var(--t));width:52px`; });

  // ---- time
  stop = clock.add((dt) => {
    if (!el.isConnected) return false; if (over) return; if (at < 2) { if (page().waits && man.doll?.see(true, at === 1)) { page().waits = false; man.el.style.opacity = 1; } if (!near) man.step(dt); web.style.opacity = clamp(1 - Math.abs(man.yaw) * 4); if (Math.abs(who.light - light) > 0.002) light += (who.light - light) * Math.min(1, dt * 3.2); pulse(); } if (grab && finger) aim(dt);
    if (who.together && who.sealed) leave();                               // the others have not stopped, and one of the dead is on him
  });
  turn(clamp(tab, 0, 4)); man.step(1); el.keys = { ok: back, no: back, left: () => turn(Math.max(0, at - 1)), right: () => turn(Math.min(4, at + 1)) }; el.refit = () => { ui.close(el); ui.pack({ tab: at }); }; el.onbag = () => leave();
  el.state = { pages, man, turn, spot: (p) => { const [a, b] = mid(p); return [x0 + a, head + b]; }, part: (n) => { const [a, b] = man.middle(n); return [x0 + a, head + b]; }, wound: (o) => { const s = man.spot(o); return [x0 + s.x, head + s.y]; }, way: (how) => { const r = el.querySelector(`[data-how=${how}]`)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; } };
  audio?.stuff?.('cloth', { dur: 0.35, gain: 0.35, rate: 0.7 }); clock.run(ui.still ? 0.02 : 0.16, (k) => { el.style.opacity = k; });

  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; audio?.stuff?.('cloth', { dur: 0.25, gain: 0.25, rate: 0.9 }); await clock.run(ui.still ? 0.02 : 0.13, (k) => { el.style.opacity = 1 - k; }); ui.close(el); }
  return done;
}
