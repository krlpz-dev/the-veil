import { COLD, Sheet, grid, hash, level } from './press.js';
import { Figure } from './figure.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { closer } from './closer.js';
import { copy, leather, picture } from './fine.js';
import { cross } from './icons.js';
import { switches } from './pause.js';
import { handled, wordsOf } from './stuff.js';
import { SEG } from '../anim/skeleton.js';

// What he has on him. He stands there, as tall as the screen allows, and a thin line leads from each thing he wears to where he wears it. Under his feet his life, his weapons, what he finds without looking, and his bag.
// A touch on a thing brings it to the middle of the screen, large, with its words and what can be done with it (closer.js). A finger can also take it from one place to another.
// The other page says what he has become (src/ui/character.js).
//
//   ui.who     what the game lets one see: { things, growth, light, most, sealed, wounds, heals(), treat(), drop(), figure() }     (src/game/game.js)
//   await ui.pack()              until he closes it
const LEFT = ['brow', 'throat', 'hand', 'belt'], RIGHT = ['cape', 'top', 'legs'], WORN = [...LEFT, ...RIGHT], ARMS = ['held', 'rest'], QUICK = ['quick0', 'quick1', 'quick2'], SPELLS = ['spell0', 'spell1', 'spell2'], BAG = ['bag0', 'bag1', 'bag2', 'bag3', 'bag4', 'bag5'];
const relic = (id) => ({ kind: 'relic', id }), GHOST = { brow: relic('casque'), throat: relic('dent'), hand: relic('bague'), belt: relic('fiole'), cape: relic('cloak'), top: relic('coat'), legs: relic('boots'), held: { kind: 'weapon', id: 'epee' }, rest: { kind: 'weapon', id: 'epee' } }, UNDER = { top: 'shirt', legs: 'rags' };   // what goes there, very faint; what is under his clothes
const TAP = 9, LIFT = 46;                                              // css px: a finger that has moved less than this has only touched; how far above it a thing hangs
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };

export async function pack(ui, { tab = 0 } = {}) {
  const { who, clock, texts, audio } = ui, { things } = who, T = texts.UI, P = texts.PACK, el = ui.open('pack', 'black'); let over = false, answer; const done = new Promise((ok) => { answer = ok; });
  ui.held = true; audio?.duck?.(0.85, 0.3); el.quiet = () => true; el.style.opacity = 0; let man = null, page = null, stop = null;
  el.onclose = () => { ui.held = false; stop?.(); man?.dispose(); page?.remove(); over = true; answer(null); };
  await ui.fonts; if (ui.screen !== el) return done;

  // ---- where everything is, in css px
  const tight = ui.vh < 720, wide = Math.min(ui.vw, 560), x0 = (ui.vw - wide) / 2, pad = 10, head = ui.safe.t + (tight ? 44 : 56), high = ui.vh - ui.safe.b - (tight ? 4 : 10), S = Math.min(76, (wide - pad * 2) / 6, ui.vh * 0.074), step = (wide - pad * 2) / 6, tag = tight ? 15 : 19, arm = S * 0.92, magic = SPELLS.some((p) => things.at[p]);
  const cells = {}, cell = (p, x, y, w, h) => { cells[p] = { x, y, w, h }; }, col = (i) => pad + i * step, bagY = high - S, quickY = bagY - tag - 6 - S, armY = quickY - tag - 4 - arm, ground = armY - (tight ? 8 : 12), N = { x: 0, y: head, w: wide, h: ground - head };
  BAG.forEach((p, i) => cell(p, col(i), bagY, step, S)); QUICK.forEach((p, i) => cell(p, col(i), quickY, step, S)); if (magic) SPELLS.forEach((p, i) => cell(p, col(3 + i), quickY, step, S)); ARMS.forEach((p, i) => cell(p, pad + 4 + i * (wide / 2 - pad), armY, wide / 2 - pad - 8, arm));
  const sw = Math.min(92, wide * 0.21), row = (N.h - 6) / 4, sh = Math.min(sw * 1.22, row - 8), at_ = (i) => head + 2 + i * row + (row - sh) / 2; LEFT.forEach((p, i) => cell(p, pad, at_(i), sw, sh)); RIGHT.forEach((p, i) => cell(p, wide - pad - sw, at_(i === 2 && !magic ? 3 : i), sw, sh));
  const coin = magic ? { x: wide - pad - sw, y: at_(3) + sh * 0.15, w: sw, h: sh * 0.7 } : { x: col(4), y: quickY, w: step * 2, h: S }, places = Object.keys(cells);

  const one = make('div', 'at', `left:${x0}px;top:0;width:${wide}px;height:${ui.vh}px`), two = make('div', 'at', `left:${x0}px;top:${head}px;width:${wide}px;height:${ui.vh - ui.safe.b - head}px;display:none`); el.append(one, two);
  one.append(make('div', 'at glow', `left:0;top:${head}px;width:${wide}px;height:${N.h}px`)); man = new Figure(ui, who.figure?.() || null, N.w, N.h); man.el.style.left = 0; man.el.style.top = `${N.y}px`; one.append(man.el);
  for (const y of [quickY - tag - 3, bagY - tag - 3]) one.append(make('div', 'at rule', `top:${y}px;left:${pad}px;right:${pad}px`));
  const label = (text, x, y) => { const l = make('div', 'at tag', `left:${x}px;top:${y}px`); l.textContent = text; one.append(l); return l; }; label(P.quick, pad + 6, quickY - tag + 3); if (magic) label(P.spells, col(3) + 6, quickY - tag + 3); label(P.bag, pad + 6, bagY - tag + 3); const load = label('', 0, bagY - tag + 3); load.style.left = 'auto'; load.style.right = `${pad + 6}px`;
  const NS = 'http://www.w3.org/2000/svg', web = document.createElementNS(NS, 'svg'); web.setAttribute('class', 'at web'); web.setAttribute('width', wide); web.setAttribute('height', ui.vh); one.append(web);

  // ---- a place, and what is in it
  let grab = null, near = null, asks = null; const slots = {}, away = new Set();          // near: what is large, in the middle. asks: the remedy he is choosing a wound for
  for (const p of places) { const c = cells[p], s = (slots[p] = make('div', 'at slot', `left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px`)); s.shown = undefined; one.append(s); }
  const small = (t, c) => picture(ui, t).then((art) => copy(art, c.w - (t.kind === 'weapon' ? 6 : 8), c.h - 4));
  function draw(p) {
    const s = slots[p], t = things.at[p] || null; s.style.visibility = t && away.has(t) ? 'hidden' : ''; s.classList.toggle('fresh', !!t && things.fresh.has(t)); if (s.shown === t) return Promise.resolve(); s.shown = t; const ghost = t ? null : GHOST[p]; s.classList.toggle('bare', !t); s.classList.toggle('ghost', !!ghost);
    if (!t && !ghost) { s.replaceChildren(); return Promise.resolve(); } return small(t || ghost, cells[p]).then((c) => { if (s.shown === t) { s.replaceChildren(c); s.art = c; } });
  }
  const all = () => { const l = places.map(draw), n = things.weight, r = things.room; load.textContent = `${P.weight} ${n} / ${r}`; load.style.color = n > r ? '#c4684e' : ''; web_(); return Promise.all(l); };

  // From each thing he wears to where he wears it.
  function web_() {
    if (!man.doll) return; const seg = (s) => { const o = man.part(s); return [o.x + N.x, o.y + N.y]; }, by = (a, b, right) => { const l = seg(a), r = seg(b); return l[0] > r[0] === right ? l : r; }, mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], torso = seg(SEG.torso), top = seg(SEG.head), hip = seg(SEG.pelvis), upper = by(SEG.armL, SEG.armR, false), fore = by(SEG.foreL, SEG.foreR, false), other = by(SEG.armL, SEG.armR, true);
    const to = { brow: top, throat: mix(top, torso, 0.5), hand: mix(upper, fore, 1.55), belt: [hip[0] - N.h * 0.03, hip[1] - N.h * 0.01], cape: [other[0] - N.h * 0.02, other[1] - N.h * 0.045], top: [torso[0] + N.h * 0.035, torso[1]], legs: by(SEG.shinL, SEG.shinR, true) };
    web.innerHTML = WORN.filter((p) => things.at[p]).map((p) => { const c = cells[p], [x, y] = to[p], left = c.x < wide / 2, a = left ? c.x + c.w - 2 : c.x + 2, b = c.y + c.h / 2; return `<path d="M${a.toFixed(1)} ${b.toFixed(1)}L${x.toFixed(1)} ${y.toFixed(1)}"/><circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6"/>`; }).join('');
  }

  // ---- his purse, and how much life he has
  const sum = make('div', 'at coins purse', `left:${coin.x}px;width:${coin.w}px;top:${coin.y}px;height:${coin.h}px`), many = make('span'); many.textContent = String(things.coins); sum.setAttribute('aria-label', `${texts.BODY.coins.name} ${things.coins}`); sum.append(many); one.append(sum); leather(ui).then((c) => sum.prepend(copy(c, 40, Math.min(46, coin.h * 0.8))));
  const bar = make('div', 'at life', `left:${pad + 4}px;right:${pad + 4}px;top:${ground - 2}px`), blood = make('i'), lost = make('b'); bar.append(blood, lost); bar.setAttribute('role', 'img'); one.append(bar); let life = who.light;
  function pulse() { const most = who.most ?? 1; blood.style.width = `${(clamp(life) * 100).toFixed(1)}%`; lost.style.width = `${(clamp(1 - most) * 100).toFixed(1)}%`; bar.setAttribute('aria-label', `${P.life} ${Math.round(life * 100)}`); }

  // ---- one line at his feet, only when there is something to say
  const line = make('div', 'at murmur', `left:0;width:${wide}px;bottom:${ui.vh - ground + 10}px`); let said = null; one.append(line);
  function hint(text, red = false) { if (said?.text === text) return; said?.el.remove(); said = null; if (!text) return; const s = (said = new Say(text, red ? 'red' : '')); line.append(s.el); clock.run(0.22, (k) => s.set(k)); }
  const remedies = () => things.inBag.filter((t) => who.heals?.(t)), wounds = () => who.wounds || [], whole = () => who.light >= (who.most ?? 1) - 0.01, idle = (t) => t.kind === 'item' && !(who.heals?.(t) && wounds().length) && whole();          // nothing of him needs it
  function rests() { asks = null; man.wounds(wounds()); hint(wounds().length ? P.treat : '', true); }

  // ---- one thing, closer
  const box = (e) => { const r = e.getBoundingClientRect(), o = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; };
  const ways = (t) => { const l = []; if (who.sealed) return l; const add = (how, text) => l.push({ how, text, fn: () => act(how, t) }); if (t.kind === 'item' && !idle(t)) add('use', P.use); if (things.goes(t, 'equip')) add('equip', T.equip); else if (things.goes(t, 'stow') || things.goes(t, 'stow') === '') add('stow', T.stow); if (things.lets(t)) add('drop', T.drop); return l; };
  async function closerTo(o) { if (near || over) return; const token = (near = { over: false }); const c = await o(); if (over || near !== token) return; near = closer(ui, el, { ...c, back: () => { near = null; c.back?.(); } }); }
  const look = (t) => closerTo(async () => {
    const p = things.where(t), s = slots[p], w = wordsOf(texts, t), art = await picture(ui, t); things.fresh.delete(t); draw(p); const from = box(s.art?.isConnected ? s.art : s); away.add(t); draw(p);
    return { art: copy(art, 100, 100), from, lying: t.kind === 'weapon', name: w.name, lines: [[w.line, ''], [w.effect, 'effect'], [who.sealed ? T.near : idle(t) ? P.nothing : '', who.sealed ? 'red' : 'note']], ways: ways(t), back: () => { away.delete(t); if (!over) for (const q of places) draw(q); } };
  });
  const sore = (o) => closerTo(async () => {
    const w = texts.WOUNDS[o.part], mine = who.sealed ? [] : [...new Map(remedies().map((t) => [t.id, t])).values()].slice(0, 3), rack = make('div'); man.wounds(wounds(), { lit: o });
    for (const t of mine) { const b = make('button', 'cure'), name = wordsOf(texts, t).name, tell = make('span'); b.type = 'button'; b.setAttribute('aria-label', name); b.dataset.how = 'treat'; tell.textContent = name; b.append(copy(await picture(ui, t), (wide - 40) / Math.max(2, mine.length) - 14, tight ? 90 : 130), tell); b.onlit = (on) => { b.style.filter = on ? 'brightness(1.5)' : ''; }; ui.tap(b, async () => { const c = near; if (!c?.shut) return; await c.shut(true); heal(t, o); }, { sound: null }); rack.append(b); }
    return { name: w.name, lines: [[w.line, ''], [w.effect, 'effect'], [who.sealed ? T.near : mine.length ? '' : P.none, 'red']], others: rack, back: rests };
  });
  const under = (p) => closerTo(async () => { const g = texts.GEAR[UNDER[p]]; return { art: copy(await picture(ui, relic(UNDER[p])), 100, 100), from: box(slots[p]), name: g.name, lines: [[g.line, ''], [g.effect, 'effect']] }; });
  const riches = () => closerTo(async () => ({ art: copy(await leather(ui), 100, 100), from: box(sum.firstChild), name: `${things.coins} ${texts.BODY.coins.name}`, lines: [[texts.BODY.coins.goes, '']] }));

  // ---- what he can do
  async function act(how, t) {
    if (over || grab) return; const c = near, no = (text) => { c.tell(text, true); ui.buzz([6, 40, 6]); }; if (who.sealed) { no(T.near); return; } ui.buzz(8);
    if (how === 'use') { const list = wounds(), cures = who.heals?.(t); if (cures && list.length > 1) { await c.shut(true); if (over) return; asks = t; man.wounds(list, { asked: true }); hint(P.choose, true); ui.sound('ui_tick', { gain: 0.5 }); return; } if (!(cures && list.length) && whole()) { no(P.nothing); return; } await c.shut(true); heal(t, cures ? list[0] || null : null); return; }
    const from = things.where(t); if (how === 'drop') { if (!things.lets(t)) { no(T.never); return; } await c.shut(true); if (over || !who.drop(from)) return; handled(ui, t, 0.8); falls(t, from); all(); man.doll?.see(); rests(); return; }
    const to = things.goes(t, how); if (!to) { no(to === '' ? T.full : T.never); return; } await c.shut(true); if (!over) moves(from, to);
  }
  function heal(t, wound) {
    if (over || !who.treat?.(t, wound)) return; if (wound) man.closes(wound); if (t.id === 'flask') ui.sound('ui_tick', { gain: 0.5, rate: 1.9 }); else audio?.stuff?.('cloth', { dur: 0.5, gain: 0.5, rate: t.id === 'bandage' ? 0.9 : 1.2 }); ui.sound('light_in', { gain: 0.45 }); ui.buzz([0, 14, 40, 22]); all(); asks = null; man.wounds(wounds()); hint(wound ? P.closed : '');
    clock.wait(1.8).then(() => { if (!over && !asks) rests(); });
  }
  // From one place to another, through the air. What was there comes back the other way.
  function moves(from, to) {
    const was = { ...things.at }, t = was[from]; if (!things.move(from, to)) { hint(T.never, true); ui.buzz([6, 40, 6]); return false; } handled(ui, t);
    for (const p of places) { const q = things.at[p]; if (q && was[p] !== q) { const a = places.find((o) => was[o] === q); if (a) flies(q, mid(a), p); } } all(); man.doll?.see(); rests(); return true;
  }
  const mid = (p) => { const c = cells[p]; return [c.x + c.w / 2, c.y + c.h / 2]; };
  // A picture in the air. pose(x, y): its middle.
  async function loose(t, c) { const e = await small(t, c), w = parseFloat(e.style.width), h = parseFloat(e.style.height); e.classList.add('at', 'loose'); e.pose = (x, y, turn = 0, k = 1) => { e.style.transform = `translate(${x - w / 2}px,${y - h / 2}px) rotate(${turn}deg) scale(${k})`; }; one.append(e); return e; }
  async function flies(t, [x, y], to) {
    away.add(t); const l = await loose(t, cells[to]), [a, b] = mid(to); l.pose(x, y); await clock.run(ui.still ? 0.02 : 0.22, (k) => { const e = ease(k); l.pose(x + (a - x) * e, y + (b - y) * e - Math.sin(Math.PI * k) * 9); }); l.remove(); away.delete(t); if (!over) { ui.buzz(5); draw(to); }
  }
  async function falls(t, p) { const l = await loose(t, cells[p]), [x, y] = mid(p); await clock.run(ui.still ? 0.02 : 0.36, (k) => { l.pose(x, y + 110 * k * k, 14 * k); l.style.opacity = 1 - k; }); l.remove(); }

  // ---- a finger
  let finger = null; const inPage = (e) => [e.clientX - x0, e.clientY], gapTo = (c, X, Y) => Math.max(c.x - X, X - c.x - c.w, c.y - Y, Y - c.y - c.h), onHim = (X, Y) => X > wide * 0.24 && X < wide * 0.76 && Y > N.y && Y < N.y + N.h;
  const wound = (X, Y, far) => { let best = null, bd = far; for (const o of wounds()) { const s = man.spot(o), d = Math.hypot(N.x + s.x - X, N.y + s.y - Y); if (d < bd) { bd = d; best = o; } } return best; };
  function what(X, Y) { const o = wound(X, Y, 30); if (o) return { wound: o }; let best = null, bd = 5; for (const p of places) { const d = gapTo(cells[p], X, Y); if (d < bd) { bd = d; best = p; } } return best ? { place: best, thing: things.at[best] } : gapTo(coin, X, Y) < 4 ? { coins: true } : onHim(X, Y) ? { man: true } : {}; }
  const lit = (p, k) => slots[p].style.setProperty('--lit', k);
  one.addEventListener('pointerdown', (e) => { if (finger || over || near || e.isPrimary === false) return; const [X, Y] = inPage(e); audio?.unlock?.(); const w = what(X, Y); finger = { id: e.pointerId, x: e.clientX, y: e.clientY, X, Y, far: 0, what: w, yaw: man.yaw }; if (w.thing) lit(w.place, 0.6); try { one.setPointerCapture(e.pointerId); } catch { /* gone */ } });
  one.addEventListener('pointermove', (e) => {
    const f = finger; if (e.pointerId !== f?.id || over) return; [f.X, f.Y] = inPage(e); f.far = Math.max(f.far, Math.hypot(e.clientX - f.x, e.clientY - f.y)); if (f.far < TAP) return;
    if (f.what.man || f.what.wound) { man.held = true; man.yaw = f.yaw + (e.clientX - f.x) * 0.012; return; }
    const { thing: t, place: p } = f.what; if (!t || grab || t.kind === 'spell') return; if (who.sealed) { hint(T.near, true); return; }
    const [x, y] = mid(p), g = (grab = { t, from: p, over: null, l: null, x, y, vx: 0, vy: 0 }); loose(t, cells[p]).then((l) => { if (grab !== g) { l.remove(); return; } g.l = l; l.pose(g.x, g.y); away.add(t); draw(p); }); handled(ui, t, 0.5); ui.buzz(6); lit(p, 0); for (const q of places) if (q !== p && things.may(t, q)) lit(q, 0.45);
  });
  const release = (e) => {
    const f = finger; if (e.pointerId !== f?.id) return; finger = null; man.held = false; if (f.what.place) lit(f.what.place, 0);
    if (grab) {
      const { t, from, over: to, l, x, y } = grab; grab = null; for (const q of places) lit(q, 0); l?.remove(); away.delete(t); if (to?.part) { heal(t, to); all(); return; }
      const p = to === 'man' ? things.goes(t, 'equip') : to; if (p && things.may(t, p)) { const was = { ...things.at }; if (things.move(from, p)) { handled(ui, t); for (const q of places) { const o = things.at[q]; if (o && was[q] !== o) flies(o, o === t ? [x, y] : mid(places.find((a) => was[a] === o) || from), q); } all(); man.doll?.see(); rests(); return; } ui.buzz([6, 40, 6]); } flies(t, [x, y], from); draw(from); return;
    }
    if (e.type !== 'pointerup' || f.far >= TAP) return; ui.sound('ui_tick', { gain: 0.5 }); ui.buzz(5); const w = f.what;
    if (w.wound) { if (asks) heal(asks, w.wound); else sore(w.wound); return; } if (asks) rests(); if (w.thing) look(w.thing); else if (UNDER[w.place]) under(w.place); else if (w.coins) riches(); else if (w.place) { const n = texts.BODY[w.place.replace(/\d$/, '')]; hint(n ? `${n.name}. ${texts.BODY.none}` : ''); } else rests();
  };
  one.addEventListener('pointerup', release); one.addEventListener('pointercancel', release);
  // Where it would go if the finger let go now: a place that takes it, a wound, or himself.
  function aim(dt) {
    const g = grab, { t, from } = g, { X, Y } = finger; let to = null; for (const [y, far] of [[Y - LIFT, 8], [Y, 14]]) { let bd = far; if (!to) for (const p of places) { if (p === from || !things.may(t, p)) continue; const d = gapTo(cells[p], X, y); if (d < bd) { bd = d; to = p; } } }        // under the thing, or else under the finger
    if (!to && who.heals?.(t)) to = wound(X, Y - LIFT, 34) || wound(X, Y, 26); if (!to && onHim(X, Y) && things.goes(t, 'equip')) to = 'man';
    if (to !== g.over) { if (to?.part || g.over?.part) man.wounds(wounds(), { lit: to?.part ? to : null, asked: true }); for (const q of [g.over, to]) if (q && cells[q]) lit(q, q === to ? 1 : 0.45); g.over = to; if (to) ui.buzz(4); }
    let tx = X, ty = Y - LIFT; if (cells[to]) { const [a, b] = mid(to); tx += (a - tx) * 0.5; ty += (b - ty) * 0.5; } const k = 620 / (1 + things.weigh(t) * 0.55), c = 2 * Math.sqrt(k) * 0.82; g.vx += ((tx - g.x) * k - g.vx * c) * dt; g.vy += ((ty - g.y) * k - g.vy * c) * dt; g.x += g.vx * dt; g.y += g.vy * dt; g.l?.pose(g.x, g.y, clamp(g.vx * 0.014, -14, 14), 1.12);
  }

  // ---- the two pages, and the way out
  const signs = switches(ui, el), wideOf = (w) => parseFloat(w.sheet.canvas.style.width), left = ui.safe.l + signs.length * 40, room_ = ui.vw - ui.safe.r - 50 - left, names = [P.inventory, P.character]; let words; for (const size of [34, 29, 25, 21]) { if (size > 31 && tight) continue; words = names.map((text, i) => new Word(text, { face: 'small', size, seed: 5 + i * 4, worn: 0.3 })); if (wideOf(words[0]) + wideOf(words[1]) + 14 <= room_) break; }
  const { dot } = grid, tabs = names.map((text, i) => { const b = make('button', 'at tab'), w = words[i], u = new Sheet(Math.round(wideOf(w) / dot) || 60, 3); b.type = 'button'; b.setAttribute('aria-label', text); u.canvas.classList.add('at'); b.append(w.el, u.canvas); ui.tap(b, () => turn(i), { sound: 'page_touch' }); el.append(b); return { b, w, u }; });
  const bw = words.map(wideOf), free = room_ - bw[0] - bw[1], space = clamp(free / 2.4, 8, 26), from = left + Math.max(3, (free - space) / 2);
  tabs.forEach(({ b, u }, i) => { b.style.cssText = `left:${from + i * (bw[0] + space) - 6}px;top:${ui.safe.t + (tight ? 1 : 6)}px;width:${bw[i] + 12}px;height:${head - ui.safe.t - (tight ? 1 : 8)}px`; u.canvas.style.cssText += `;left:6px;bottom:${tight ? 2 : 4}px`; for (let j = 0, k = 0; j < 3; j++) for (let x = 0; x < u.w; x++, k++) { const e = Math.min(x, u.w - 1 - x) / 9, v = j === 1 ? 250 : 120; u.px[k] = COLD[level(x, j, Math.min(1, e) * v * (0.7 + 0.5 * hash(x >> 1, j, 4)) | 0)]; } u.put(); });
  let at = -1; function turn(i) {
    if (at === i) return; at = i; tabs.forEach(({ b, w, u }, k) => { const on = k === i; w.set(1, on ? 1.2 : 0.55); u.canvas.style.visibility = on ? '' : 'hidden'; b.setAttribute('aria-pressed', on); }); one.style.display = i ? 'none' : ''; two.style.display = i ? '' : 'none';
    if (i && !page) page = ui.character(two); else if (i) page.refresh(); const s = i ? two : one; clock.run(0.14, (k) => { s.style.opacity = k; });
  }
  const x = cross(), shut = make('button', 'icon'); x.set(0.9); shut.type = 'button'; shut.setAttribute('aria-label', P.close); shut.style.cssText = `right:calc(0px + var(--r));top:calc(${tight ? -8 : -3}px + var(--t));z-index:3`; shut.append(x.canvas); shut.onlit = (on) => x.set(on ? 1.4 : 0.9); const back = () => { if (near) near.shut?.(); else if (at === 1 && page?.near) page.back(); else leave(); }; ui.tap(shut, back, { sound: 'ui_confirm' }); el.append(shut);
  signs.forEach((b, i) => { b.style.cssText = `left:calc(${i * 40 - 6}px + var(--l));top:calc(${tight ? -8 : -3}px + var(--t));width:52px`; });

  // ---- time
  stop = clock.add((dt) => {
    if (!el.isConnected) return false; if (over) return; if (at === 0) { if (!near) man.step(dt); web.style.opacity = clamp(1 - Math.abs(man.yaw) * 4); if (grab && finger) aim(dt); if (Math.abs(who.light - life) > 0.002) life += (who.light - life) * Math.min(1, dt * 3.2); pulse(); }
    if (who.together && who.sealed) leave();                               // the others have not stopped, and one of the dead is on him
  });
  man.step(1); const first = all(); rests(); if (!said && things.weight > things.room) { hint(P.heavy, true); clock.wait(4).then(() => { if (!over && said?.text === P.heavy) hint(''); }); } turn(tab); el.keys = { ok: back, no: back, left: () => turn(0), right: () => turn(1) }; el.refit = () => { ui.close(el); ui.pack({ tab: at }); }; el.onbag = () => leave();
  el.state = { cells, man, ready: first, spot: (p) => { const [a, b] = mid(p); return [x0 + a, b]; }, wound: (o) => { const s = man.spot(o); return [x0 + N.x + s.x, N.y + s.y]; }, way: (how) => { const r = el.querySelector(`[data-how=${how}]`)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; } };
  audio?.stuff?.('cloth', { dur: 0.35, gain: 0.35, rate: 0.7 }); clock.run(ui.still ? 0.02 : 0.16, (k) => { el.style.opacity = k; });

  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; audio?.stuff?.('cloth', { dur: 0.25, gain: 0.25, rate: 0.9 }); await clock.run(ui.still ? 0.02 : 0.13, (k) => { el.style.opacity = 1 - k; }); ui.close(el); }
  return done;
}
