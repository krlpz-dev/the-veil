import { boxOf, xOf, yOf } from '../core/glass.js';
import { Sheet, grid } from './press.js';
import { closer } from './closer.js';
import { copy, picture } from './fine.js';
import { tells } from './gauges.js';
import { nails } from './nails.js';
import { cross } from './icons.js';
import { Loose, Prints } from './prints.js';
import { COIN, cost, face, purse } from './purse.js';
import { Say } from './say.js';
import { SIDE, Scene } from './scene.js';
import { handled, wordsOf } from './stuff.js';
import { swaps } from './swap.js';
import { Word } from './word.js';

// An old man kneels behind his cloth, by the light of a candle. What he sells lies in front of him, each thing with what it costs. A touch on it and one sees it from close, with one plate to press.
// Four things at a time: when there are more, a finger that slides over the cloth, or one of the two arrows beside it, shows the next four, and small marks in the middle say where one is.
// Two words under it: what he sells, and what one could leave him, which then lies there instead. The purse is between them. A cross to go.
//
//   await ui.trade({ says, wares, his, coins, can, swaps, buy, sell })
//     says            what he says when one kneels down, or nothing
//     art             whose painting it is (scenes.json), the old man's if nobody says so. his: null: this one buys nothing, there is only one side to his cloth, and he never says a word
//     wares           [{ t, i, cost }]     his   [{ place, t, gives }]     coins   what is in the purse.  All three are read again each time
//     can(i), buy(i)  'yes', 'short': not enough coins, 'full': no room for it, 'gone': somebody else was quicker
//     swaps(i)        what he could let go of for it when there is no room. He is asked which one (swap.js), and then it is buy(i, give)
//     sell(place)     how much he gave. 0: he did not
//   el.onsold(i)      one of the others has just bought it.   el.onfled()   he is not there any more
const HERE = { buy: [[0.31, 0.706, 0.094], [0.678, 0.704, 0.094], [0.262, 0.832, 0.104], [0.73, 0.834, 0.104]] };      // where on the painting, and how large: in heights of it. What one could leave him lies in the same places
const FLAT = 1.3, ROW = [104, 112];                                           // on a phone that lies on its side: how much taller than the screen the painting is; beside it, what he sells in one row, or in two: how high the first one is, and from one to the next, css px
const HAND = { pedlar: [0.47, 0.6], burnt: [0.655, 0.535] }, LINE = 0.632, NEAR = 0.8;                          // where coins go, and where they come from; how high his words are; how near the cloth is (scene.js)
const COMES = 1.6, GOES = 0.4, LAID = 0.75, EACH = 0.11, FALLS = 0.24, STAYS = 3.6, FLIES = 0.4, COINS = 0.46, STEP = 0.055, MOST = 10;      // seconds; coins one can see
const FEW = 4, PULLS = 42, SLIPS = 16;                                           // how many lie there at once; css px: a finger that has slid that far wants the next ones, one that has slid that far does not touch
const LARGE = { weapon: 1.24, gear: 1.06, relic: 0.8, bone: 0.8 };                  // next to one another a needle is not as long as a sword
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), out = (t) => 1 - (1 - t) ** 3, ease = (t) => t * t * (3 - 2 * t), make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };

export async function trade(ui, page) {
  const { clock, texts, audio, who } = ui, T = texts.TRADER, el = ui.open('trade', 'black'), art = page.art || 'pedlar', deaf = !page.his, hand = HAND[art], scene = new Scene(ui, art), prints = new Prints(ui.base + 'ui/'), cloth = make('div', 'at all'), bar = make('div', 'bar');
  let over = false, answer, bag = null, mode = 'buy', leaf = 0, leaves_ = 1, pull = 0, drag = null, lie = [], near = null, said = null, t = 0, acc = 1, down = 0, glance = 7; const done = new Promise((ok) => { answer = ok; }), air = [];
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); ui.hangs(false); answer(null); }; await Promise.all([scene.load(), prints.load(), ui.fonts, ui.letters]); if (over) return done;

  // ---- what is always there
  const mid = make('div', 'sum3'), sum = make('div', 'coins'), words = (deaf ? [] : ['buy', 'sell']).map((m) => { const b = make('button', 'mode'), w = new Word(T[m], { face: 'small', size: 36, seed: m.length + 2, worn: 0.2 }); b.type = 'button'; b.setAttribute('aria-label', T[m]); b.append(w.el); b.set = (lit = false) => { b.classList.toggle('on', m === mode); w.set(1, lit ? 1.7 : m === mode ? 1.35 : 0.72); }; b.onlit = b.set; ui.tap(b, () => turn(m), { after: 0.3 }); return b; });
  const x = cross(), stop = make('button', 'icon'); x.set(0.95); stop.type = 'button'; stop.setAttribute('aria-label', texts.PACK.close); stop.style.cssText = 'right:calc(6px + var(--r));top:calc(8px + var(--t))'; stop.append(x.canvas); stop.onlit = (on) => x.set(on ? 1.6 : 0.95); ui.tap(stop, () => leave(), { after: 0.3 });
  bar.append(...(deaf ? [mid] : [words[0], mid, words[1]])); el.append(scene.canvas, cloth, bar, stop); let shown = page.coins, kick = 0, kv = 0, open = 0, lit = 0;
  const fit = () => { scene.fit({ over: FLAT, side: true }); bag = purse(ui, Math.round(clamp(ui.vh * 0.056, 40, 58) / grid.dot)); mid.replaceChildren(bag.sheet.canvas, sum); bag.load.then(() => { bag.was = ''; }); };
  fit(); bar.style.opacity = stop.style.opacity = 0; words.forEach((b) => b.set());

  // ---- what lies on the cloth
  const spot = (q) => q.fix || scene.at(q.x, q.y, NEAR);          // where the middle of it is on the screen
  // Beside the painting: [,, how large, in heights of it, where].
  function beside(list) {
    const n = list.length, x0 = ui.vw * SIDE, wide = ui.vw - ui.safe.r - x0 - 16, first = n > 5 ? Math.ceil(n / 2) : n, each = Math.min(wide / Math.max(4, first), 124), low = ui.vh - ui.safe.b - 74, two = n > 5, high = Math.min(each - 22, two ? 62 : 92);
    return list.map((o, i) => { const row = i < first ? 0 : 1, many = row ? n - first : first, y = two ? Math.min(ROW[0], low - 160) + row * Math.min(ROW[1], (low - 90) / 2) : 62 + (low - 62) * 0.42; return [0, 0, high / scene.tall, { x: x0 + wide / 2 + (i - (row ? first : 0) - (many - 1) / 2) * each, y }]; });
  }
  const places = (list) => {
    if (ui.flat) return beside(list);
    const short = ui.vh < 700 && ui.vw > ui.vh * 0.6;           // a folded phone: two rows would run into the words under them
    if (!short) return list.map((o) => HERE.buy[o.spot]); const w = scene.wide * scene.tall, n = list.length, each = Math.min(Math.min(ui.vw - 20, w * 0.84) / 4, w * 0.24);
    return list.map((o, i) => [(ui.vw / 2 + (i - (n - 1) / 2) * each * 0.97 - scene.x) / w, 0.77, Math.min(0.086, (each - 14) / scene.tall)]);
  };
  // The four of them he looks at now, and where each lies.
  const there = () => { const all = mode === 'buy' ? page.wares : page.his; leaves_ = Math.max(1, Math.ceil(all.length / FEW)); leaf = clamp(leaf, 0, leaves_ - 1); const list = all.slice(leaf * FEW, (leaf + 1) * FEW); spots ||= new Map(page.wares.map((o, k) => [o.i, k])); list.forEach((o, i) => { o.spot = mode === 'buy' && leaves_ < 2 ? spots.get(o.i) ?? 0 : i; }); return list; };
  function puts(o, [px, py, high, fix], age, from = 0) {
    const n = Math.round((high * (LARGE[o.t.kind] || 0.95) * scene.tall) / grid.dot), low = Math.min(n, Math.round((high * scene.tall) / grid.dot)) * grid.dot, l = new Loose(cloth, { s: prints.icon(o.t, n), x: 0, y: 0 }), b = make('button', 'ware'), c = cost(o.cost ?? o.gives), q = { o, l, b, c, x: px, y: py, fix, n, age, from, lit: 0, seen: false };
    b.type = 'button'; b.setAttribute('aria-label', `${wordsOf(texts, o.t).name}, ${o.cost ?? o.gives}`); b.style.width = `${Math.max(n * grid.dot + 8, 72)}px`; b.style.height = `${(n * grid.dot + low) / 2 + 28}px`; b.append(nails(ui, o.t, { word: false }).el, c); b.onlit = (on) => { q.lit = on ? 1 : 0; }; ui.tap(b, () => { if (!drag?.far) looks(q); }, { sound: null }); cloth.append(b); l.sheet.canvas.style.visibility = 'hidden'; b.style.opacity = 0; return q;
  }
  // way: from which side they come, when he goes from four of them to the next.
  function lays(late = 0, way = 0) {
    for (const q of lie) drops(q); const list = there(), where = places(list); lie = list.map((o, k) => puts(o, where[k], -late - k * (way ? 0.04 : EACH), way * 46)); marks(); dear(); says(lie.length || deaf ? '' : mode === 'buy' ? T.empty : T.none, 0.2, 0);
  }
  // One has gone, and there are more than four: the next one lies down in its place.
  function fills() {
    const was = leaf, list = there(); if (leaf !== was) { lays(0.05, -1); return; } const where = places(list), next = list.filter((o) => !lie.some((q) => q.o.t === o.t)), taken = new Set(lie.map((q) => q.o.spot)); let i = 0; for (const o of next) { while (taken.has(i)) i++; taken.add(i); o.spot = i; lie.push(puts(o, ui.flat || !HERE.buy.includes(where[0]) ? where[i] ?? where.at(-1) : HERE.buy[i], -0.1)); } marks();
  }
  // The two arrows beside the cloth, and the marks between the things.
  const arrows = [-1, 1].map((way) => { const b = make('button', 'turn6'), w = new Word('>', { face: 'big', size: 43, seed: 8, worn: 0.2 }); b.type = 'button'; b.dataset.way = way; b.setAttribute('aria-label', way < 0 ? T.before : T.after); if (way < 0) w.el.style.transform = 'scaleX(-1)'; b.append(w.el); w.set(1, 1.2); b.onlit = (on) => w.set(1, on ? 1.7 : 1.2); ui.tap(b, () => flips(way)); el.append(b); return b; }), dots = make('div', 'dots6'); el.append(dots);
  function marks() {
    const many = leaves_ > 1, { flat, vw: W, safe } = ui; for (const e of [...arrows, dots]) e.style.display = many ? '' : 'none'; if (!many) return; arrows.forEach((b, i) => b.classList.toggle('off', i ? leaf >= leaves_ - 1 : !leaf)); dots.replaceChildren(...Array.from({ length: leaves_ }, (_, i) => make('i', i === leaf ? 'on' : '')));
    if (flat) { const y = ui.vh - safe.b - 134, x0 = W * SIDE, x = x0 + (W - safe.r - x0 - 16) / 2; dots.style.left = `${x}px`; dots.style.top = `${y + 28}px`; arrows.forEach((b, i) => { b.style.left = `${x + (i ? 34 : -86) + (i ? 1 : -1) * leaves_ * 8}px`; b.style.top = `${y}px`; }); return; }
    const short = lie.length && !HERE.buy.some((p) => p[0] === lie[0].x), c = scene.at(0.496, 0.77, NEAR), w = scene.wide * scene.tall, y = short ? c.y - 0.043 * scene.tall - 16 : c.y; dots.style.left = `${W / 2}px`; dots.style.top = `${y - 4}px`; arrows.forEach((b, i) => { b.style.left = `${i ? Math.min(W - safe.r - 50, W / 2 + w * 0.42) : Math.max(safe.l - 2, W / 2 - w * 0.42 - 52)}px`; b.style.top = `${(short ? y : c.y) - 32}px`; });
  }
  function flips(way) { const to = clamp(leaf + way, 0, leaves_ - 1); if (over || near || to === leaf) return; leaf = to; ui.buzz(6); audio?.stuff?.('cloth', { dur: 0.25, gain: 0.26, rate: 1.05 }); down = 0.9; lays(0, way); }
  el.addEventListener('pointerdown', (e) => { if (e.isPrimary === false) return; drag = near || over || e.target.closest?.('.closer') ? null : { id: e.pointerId, x: xOf(e), y: yOf(e), far: false }; }, true);
  el.addEventListener('pointermove', (e) => { if (e.pointerId !== drag?.id || drag.up || leaves_ < 2) return; const dx = xOf(e) - drag.x; if (Math.abs(dx) > SLIPS && Math.abs(dx) > Math.abs(yOf(e) - drag.y)) drag.far = true; if (drag.far) pull = dx * ((dx < 0 ? leaf < leaves_ - 1 : leaf > 0) ? 0.6 : 0.2); }, true);
  for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, (e) => { if (e.pointerId !== drag?.id) return; drag.up = true; const dx = xOf(e) - drag.x; if (drag.far && n === 'pointerup' && Math.abs(dx) > PULLS) flips(dx < 0 ? 1 : -1); });
  let spots = null; const drops = (q) => { q.l.remove(); q.b.remove(); }, dear = () => { for (const q of lie) q.c.classList.toggle('dear', mode === 'buy' && q.o.cost > page.coins); };
  // One line of his, over his knees. stays: seconds, 0 as long as nothing else is said.
  function says(text, late = 0, stays = STAYS) {
    const old = said; said = null; if (old) clock.run(0.2, (k) => old.fade(k)).then(() => old.el.remove()); if (!text) return; const s = (said = new Say(text, 'gothic his')); el.append(s.el); s.el.style.top = `${ui.flat ? (stays ? 18 : ui.vh * 0.4) : scene.at(0.5, stays ? LINE : 0.76, NEAR).y}px`;
    clock.run(0.55, (k) => s.set(k), { delay: late }); if (stays) clock.run(0.7, (k) => s.fade(k), { delay: late + stays }).then(() => { s.el.remove(); if (said === s) said = null; });
  }
  function turn(m) { if (deaf || over || near || m === mode) return; mode = m; leaf = 0; words.forEach((b) => b.set()); scene.rush = 0.35; glance = 4; down = 0.9; audio?.stuff?.('cloth', { dur: 0.3, gain: 0.32, rate: 0.9 }); lays(0.05); }

  // ---- from close
  async function looks(q) {
    if (over || near || q.age < FALLS) return; const { o } = q, { t: thing } = o, w = wordsOf(texts, thing), buys = mode === 'buy', how = buys ? page.can(o.i) : 'yes', room = how === 'full' && !!page.swaps?.(o.i).length, token = (near = { q }); handled(ui, thing, 0.7); scene.rush = 0.2; if (said) says('');
    const art = copy(await picture(ui, thing), 100, 100), r = q.n * grid.dot, a = spot(q), more = tells(ui, thing, page.beside?.(thing)); if (over || near !== token) return; q.away = true; const seen = q.known; q.known = true;
    const c = await closer(ui, el, { art, from: { x: a.x - r / 2, y: a.y - r / 2, w: r, h: r }, lying: thing.kind === 'weapon', name: w.name, rare: thing, fresh: buys && !seen, lines: [[w.line, ''], [more.says ? w.effect : '', 'effect'], [how === 'short' ? T.short : how === 'full' ? ui.who?.sworn?.(thing) || T.full : '', room ? 'note' : 'red']], ways: how === 'yes' || room ? [{ how: mode, text: T[mode], fn: () => (buys ? pays(q) : gets(q)) }] : [], stats: more.el, back: () => { q.away = false; if (!token.asks) near = null; } });
    const e = cost(o.cost ?? o.gives), b = c.el.querySelector('.plate3'); if (b) b.append(e); else { e.classList.add('alone'); c.el.querySelector('.told3').append(e); } if (how === 'short') e.classList.add('red'); token.c = c; if (over) c.el.remove();
  }
  const leaves = async (q) => { const { c } = near; lie = lie.filter((p) => p !== q); await c.shut(true); near = null; q.b.remove(); };
  async function pays(q) {
    const token = near, { c } = token; if (token.asks) return; const list = ['yes', 'full'].includes(page.can(q.o.i)) ? page.swaps?.(q.o.i) || [] : [], arm = q.o.t.kind === 'weapon'; let give = null;
    if (list.length) { token.asks = true; give = await swaps(ui, el, { t: q.o.t, list, title: arm ? texts.UI.arms : texts.UI.packed, first: arm ? list[0] : null }); token.asks = false; if (over) return; if (!give) { if (c.over) near = null; return; } q = lie.find((p) => p.o.i === q.o.i) || q; }      // the phone may have been turned meanwhile: they all lie there anew
    const how = page.buy(q.o.i, give); if (how !== 'yes') { ui.buzz([6, 40, 6]); if (c.over) near = null; if (how === 'gone') { c.shut(); removes(q); } else c.tell(how === 'short' ? T.short : ui.who?.sworn?.(q.o.t || q.o.thing) || T.full, true); return; }
    ui.buzz(10); const n = q.o.cost; await leaves(q); dear(); ui.hangs(true); throws(n, () => middle(), () => scene.at(...hand, NEAR), -1); down = 1.4; glance = 6; scene.rush = 0.5;
    air.push({ l: q.l, t: 0, dur: FLIES, from: spot(q), to: () => ({ x: ui.bag.x, y: ui.bag.y }), size: Math.min(0.4, 34 / (q.n * grid.dot)), end: () => { ui.bags(1); handled(ui, q.o.t); ui.buzz(12); clock.run(0.75, () => {}).then(() => { if (!over && !air.some((a) => a.bag)) ui.hangs(false); }); if (!lie.length && !deaf) says(T.empty, 0.2, 0); }, bag: true });
  }
  async function gets(q) {
    const n = page.sell(q.o.place), { c } = near; if (!n) { ui.buzz([6, 40, 6]); c.shut(); return; } ui.buzz(10); await leaves(q); down = 1.4; glance = 6; scene.rush = 0.5;
    air.push({ l: q.l, t: 0, dur: FLIES * 0.8, from: spot(q), to: () => scene.at(0.545, 0.60, NEAR), size: 0.42, end: () => { handled(ui, q.o.t, 0.7); throws(n, () => scene.at(...hand, NEAR), () => middle(), 1); if (!lie.length) says(T.none, 0.2, 0); } }); fills();
  }
  function removes(q) { lie = lie.filter((p) => p !== q); clock.run(0.2, (k) => { q.b.style.opacity = 1 - k; q.l.sheet.canvas.style.opacity = 1 - k; }).then(() => drops(q)); }

  // ---- coins, from the purse to his hand, or from his hand into the purse. way: what that does to the sum
  const middle = () => { const r = boxOf(bag.sheet.canvas), a = boxOf(el); return { x: r.left - a.left + r.width * 0.47, y: r.top - a.top + r.height * 0.24 }; };
  function throws(n, from, to, way) {
    const seen = Math.min(n, MOST), S = COIN * 2 + 5; open = 1; for (let i = 0; i < seen; i++) { const s = new Sheet(S, S); s.canvas.classList.add('at', 'flies'); s.canvas.style.visibility = 'hidden'; el.append(s.canvas); air.push({ s, t: -i * STEP - (way < 0 ? 0.05 : 0), dur: COINS * (0.92 + Math.random() * 0.16), from, to, a: Math.random() * 6, spin: 12 + Math.random() * 9, high: 40 + Math.random() * 46, bend: (Math.random() - 0.5) * 46, way, worth: Math.floor((n * (i + 1)) / seen) - Math.floor((n * i) / seen) }); }
  }
  const counts = (c) => { shown += c.worth * c.way; kick = Math.min(0.2, kick + 0.05); kv += 1.5; lit = 1; };
  function fly(dt) {
    for (const c of [...air]) {
      const was = c.t; c.t += dt; if (c.t < 0) continue; const k = clamp(c.t / c.dur), a = typeof c.from === 'function' ? (c.start ||= c.from()) : c.from, b = c.to();
      if (c.s) {
        if (was < 0 || !c.off) { c.off = true; if (c.way < 0) { counts(c); audio?.stuff?.('coin', { dur: 0.12, gain: 0.2, rate: 1.05 + Math.random() * 0.2 }); } } const S = c.s.w * grid.dot, h = Math.sin(Math.PI * k) * c.high; c.s.px.set(face(c.a + c.t * c.spin)); c.s.put(); c.s.canvas.style.visibility = ''; c.s.canvas.style.transform = `translate(${(a.x + (b.x - a.x) * k + Math.sin(Math.PI * k) * c.bend - S / 2).toFixed(1)}px,${(a.y + (b.y - a.y) * k - h - S / 2).toFixed(1)}px)`;
        if (k >= 1) { c.s.canvas.remove(); air.splice(air.indexOf(c), 1); if (c.way > 0) counts(c); audio?.stuff?.('coin', { dur: 0.12, gain: 0.32, rate: 0.93 + Math.random() * 0.16 }); ui.buzz(4); if (!air.some((q) => q.s)) { open = 0; shown = page.coins; } }
      } else {
        const e = k * k * (1.6 - 0.6 * k), { l } = c; l.x = (a.x + (b.x - a.x) * e) / grid.dot; l.y = (a.y + (b.y - a.y) * e - Math.sin(Math.PI * k) * 22) / grid.dot; l.size = 1 + (c.size - 1) * e; l.up = 3 + 8 * Math.sin(Math.PI * k); l.draw(1.4); l.sheet.canvas.style.visibility = ''; l.sheet.canvas.style.opacity = k > 0.85 ? 1 - (k - 0.85) / 0.2 : 1; if (k >= 1) { l.remove(); air.splice(air.indexOf(c), 1); c.end(); }
      }
    }
  }

  // ---- time
  let wide = 0; clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt;
    if (!over) { scene.come = ease(clamp(t / COMES)); scene.hush = ui.flat ? 0 : ease(clamp((t - LAID * 0.7) / 0.6)); const k = clamp((t - 0.55) / 0.35); if (bar.style.opacity !== String(k)) for (const e of [bar, stop, dots, ...arrows]) e.style.opacity = k; if (who?.together && who.sealed) leave(); }      // the others have not stopped, and one of the dead is on him
    down = Math.max(0, down - dt); if ((glance -= dt) < 0) { down = 0.9 + Math.random(); glance = 7 + Math.random() * 7; } scene.lids = near || down > 0 ? 1 : 0; if (acc > 0.022 && !(near?.c && near.c.el.isConnected && t - near.at > 0.5)) { scene.draw(acc); acc = 0; } if (near?.c && !near.at) near.at = t;
    if (!drag || drag.up) pull *= Math.max(0, 1 - dt * 14);
    for (const q of lie) {
      q.age += dt; if (q.age < 0) continue; const k = clamp(q.age / FALLS), p = spot(q), a = { x: p.x + pull + q.from * (1 - out(k)), y: p.y }, r = q.n * grid.dot; if (!q.seen) { q.seen = true; handled(ui, q.o.t, 0.45); }
      q.gain = (q.gain ?? 1.2) + ((q.lit ? 1.9 : 1.2) - (q.gain ?? 1.2)) * Math.min(1, dt * 20); q.l.x = a.x / grid.dot; q.l.y = (a.y - 16 * (1 - out(k))) / grid.dot; q.l.up = Math.round(2 + 5 * (1 - k)); q.l.draw(q.gain); const c = q.l.sheet.canvas; c.style.visibility = q.away ? 'hidden' : ''; c.style.opacity = Math.min(1, k * 2.5); q.b.style.opacity = q.away ? 0 : clamp((q.age - FALLS * 0.6) / 0.2); q.b.style.transform = `translate(${(a.x - q.b.offsetWidth / 2).toFixed(1)}px,${(a.y - r / 2).toFixed(1)}px)`;
    }
    fly(dt); kv += (-kick * 900 - kv * 24) * Math.min(dt, 0.03); kick += kv * Math.min(dt, 0.03); wide += (open - wide) * Math.min(1, dt * 14); lit = Math.max(0, lit - dt * 5);
    if (bag.ready) { const key = [wide.toFixed(2), kick.toFixed(2), lit.toFixed(1)].join(); if (key !== bag.was) { bag.was = key; bag.draw({ open: wide, fat: 1 + kick * 0.9, tall: 1 - kick, gain: 1.05 + 0.25 * lit }); } } if (sum.textContent !== String(shown)) sum.textContent = String(shown);
  });
  audio?.stuff?.('cloth', { dur: 0.6, gain: 0.4, rate: 0.75 }); audio?.stuff?.('tin', { dur: 0.7, gain: 0.16, rate: 0.95 }); lays(LAID); if (page.says && lie.length) says(page.says, 0.8);

  el.keys = { no: () => (near?.c ? near.c.shut() : leave()), left: () => (leaf ? flips(-1) : turn('buy')), right: () => (mode === 'sell' ? flips(1) : turn('sell')) }; el.refit = () => { near?.c?.shut(true); fit(); lays(); if (said) says(''); };
  el.onsold = (i) => { const q = mode === 'buy' && lie.find((p) => p.o.i === i); if (!q) return; if (near?.q.o.i === i) { near.c?.shut(true); if (near?.asks) el.keys.no(); } removes(q); }; el.onfled = () => leave();
  el.state = { scene, turn, leave, spot: (id) => { const q = lie.find((p) => p.o.t.id === id) || lie[0], a = spot(q); return [a.x, a.y]; }, flips, get lie() { return lie.map((q) => q.o.t.id); }, get leaf() { return [leaf, leaves_]; }, get shown() { return shown; }, plate: () => { const r = el.querySelector('.plate3')?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, mode: (m) => { const r = words[m === 'buy' ? 0 : 1].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; } };

  async function leave() {
    if (over) return; over = true; el.style.pointerEvents = 'none'; if (near?.asks) el.keys.no(); near?.c?.shut(true); const from = scene.come, all = [bar, stop, cloth, dots, ...arrows, ...(said ? [said.el] : [])]; ui.hangs(false); audio?.stuff?.('cloth', { dur: 0.35, gain: 0.3, rate: 0.8 }); clock.run(0.16, (k) => { for (const e of all) e.style.opacity = 1 - k; });
    await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; scene.hush = 1 - k; }, { delay: 0.05 }); ui.close(el);
  }
  return done;
}
