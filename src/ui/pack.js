import { BLOOD, COLD, Sheet, grid, hash, level, noise } from './press.js';
import { DARK, Loose, Prints } from './prints.js';
import { Figure } from './figure.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { cross } from './icons.js';
import { purse } from './purse.js';
import { switches } from './pause.js';
import { handled, wordsOf } from './stuff.js';

// What he has on him. He stands in the middle, his things are round him, his bag is under him, and what one touches is explained at the bottom with what can be done with it.
// The other page says what he has become (src/ui/character.js).
//
//   ui.who     what the game lets one see: { things, growth, light, most, sealed, wounds, heals(), treat(), drop(), figure() }     (src/game/game.js)
//   await ui.pack()              until he closes it
const LEFT = ['brow', 'throat', 'hand', 'belt'], RIGHT = ['cape', 'top', 'legs'], ARMS = ['held', 'rest'], QUICK = ['quick0', 'quick1', 'quick2'], SPELLS = ['spell0', 'spell1', 'spell2'], BAG = ['bag0', 'bag1', 'bag2', 'bag3', 'bag4', 'bag5'];
const GHOST = { brow: 'casque', throat: 'dent', hand: 'bague', belt: 'fiole', cape: 'cloak', top: 'coat', legs: 'boots', held: 'epee', rest: 'epee', quick0: 'flask', quick1: 'herbs', quick2: 'bandage' }, UNDER = { top: 'shirt', legs: 'rags' };   // what goes there, very faint; what is under his clothes
const TAP = 9, LIFT = 46;                                              // css px: a finger that has moved less than this has only touched; how far above it a thing hangs
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (tag, cls = '', css = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };

export async function pack(ui, { tab = 0 } = {}) {
  const { who, clock, texts, audio } = ui, { things } = who, T = texts.UI, P = texts.PACK, el = ui.open('pack', 'black'); let over = false, answer; const done = new Promise((ok) => { answer = ok; });
  ui.held = true; audio?.duck?.(0.85, 0.3); el.quiet = () => true; el.style.opacity = 0; let man = null, page = null, stop = null;
  el.onclose = () => { ui.held = false; stop?.(); man?.dispose(); page?.remove(); over = true; answer(null); };
  const prints = new Prints(ui.base + 'ui/'); await Promise.all([prints.load(), ui.fonts]); if (ui.screen !== el) return done;

  // ---- where everything is, in css px, then in dots
  const { dot } = grid, tight = ui.vh < 720, wide = Math.min(ui.vw, 560), x0 = (ui.vw - wide) / 2, pad = 12, gap = tight ? 6 : 9, S = Math.min(80, Math.floor((wide - pad * 2 - gap * 5) / 6)), head = ui.safe.t + (tight ? 46 : 58), high = ui.vh - ui.safe.b, tag = tight ? 16 : 20, arm = Math.round(S * 0.86), wind = tight ? 5 : 9;
  const rows = arm + 2 * S + 3 * tag + 3 * wind, least = S * 4 + gap * 3, say = clamp(high - head - rows - least - (tight ? 0 : 40), tight ? 122 : 170, 200), tall = Math.min(high - head - rows - say, S * 7.4), D = (v) => Math.round(v / dot), rest = Math.max(0, high - head - rows - say - tall) / 2;
  const cells = {}, cell = (p, x, y, w, h = w) => { cells[p] = { x: D(x), y: D(y), w: D(w), h: D(h) }; }, top = head + rest, room = Math.min((tall - S * 4) / 3, S * 0.42), first = top + (tall - S * 4 - room * 3) / 2, right = wide - pad - S;
  LEFT.forEach((p, i) => cell(p, pad, first + i * (S + room), S)); RIGHT.forEach((p, i) => cell(p, right, first + i * (S + room), S)); const coin = { x: right, y: first + 3 * (S + room), s: S };
  let y = top + tall + wind; const tags = [], half = (wide - pad * 2 - gap) / 2, col = (i) => pad + i * (S + gap), magic = SPELLS.some((p) => things.at[p]);
  tags.push([P.weapon, pad, y], [P.second, pad + half + gap, y]); y += tag; ARMS.forEach((p, i) => cell(p, pad + i * (half + gap), y, half, arm)); y += arm + wind;
  tags.push([P.quick, pad, y]); if (magic) tags.push([P.spells, col(3), y]); y += tag; QUICK.forEach((p, i) => cell(p, col(i), y, S)); if (magic) SPELLS.forEach((p, i) => cell(p, col(3 + i), y, S)); y += S + wind;
  tags.push([P.bag, pad, y]); const heft = y; y += tag; BAG.forEach((p, i) => cell(p, col(i), y, S)); y += S;
  const places = Object.keys(cells), W = D(wide), H = D(y) + 2, nook = { x: pad + S + gap, y: top - (tight ? 0 : 6), w: wide - 2 * (pad + S + gap), h: tall + (tight ? 0 : 6) };

  const one = make('div', 'at', `left:${x0}px;top:0;width:${wide}px;height:${ui.vh}px`), two = make('div', 'at', `left:${x0}px;top:${head}px;width:${wide}px;height:${high - head}px;display:none`); el.append(one, two);
  const board = new Sheet(W, H); board.canvas.classList.add('sheet'); one.append(board.canvas); const pad_ = make('div', 'at', `inset:0;height:${y + 8}px;touch-action:none`); one.append(pad_);
  for (const [text, x, at] of tags) { const l = make('div', 'at tag', `left:${x}px;top:${at}px`); l.textContent = text; one.append(l); }
  const load = make('div', 'at tag', `right:${pad}px;top:${heft}px`); one.append(load);

  // ---- the arch he stands in, and the light behind him
  const N = { x: D(nook.x), y: D(nook.y), w: D(nook.w), h: D(nook.h) };
  (() => {
    const { px } = board, a = N.w / 2, R = N.w * 0.98, cx = N.x + a - 0.5, rise = Math.sqrt(R * R - (R - a) ** 2), ys = N.y + rise, foot = N.y + N.h - 1;
    for (let Y = N.y; Y <= foot; Y++) for (let X = N.x; X < N.x + N.w; X++) {
      const dx = Math.abs(X - cx), e = Y < ys ? R - Math.hypot(dx + (R - a), Y - ys) : a - dx - 0.5; if (e < 0) continue; const w = noise(X / 5, Y / 5, 3);
      let v = e < 1.6 ? 150 - 60 * w : e < 3 ? 0 : e < 4 ? 66 : 0; const r = Math.hypot(dx / (a * 0.92), (Y - N.y - N.h * 0.36) / (N.h * 0.44)); if (e >= 5 && r < 1) v = Math.max(v, 74 * (1 - r) ** 1.2 * (0.72 + 0.56 * noise(X / 3, Y / 14, 8)));
      if (foot - Y < 16 && e >= 4) { const k = (foot - Y) / 16; v = Math.max(v * k, foot - Y < 2 ? 120 - 50 * w : 0); } px[Y * W + X] = COLD[level(X, Y, v | 0)];
    }
  })();
  man = new Figure(ui, who.figure?.() || null, N.w - 6, N.h - 6); man.sheet.canvas.classList.add('at'); Object.assign(man.sheet.canvas.style, { left: `${(N.x + 3) * dot}px`, top: `${(N.y + 2) * dot}px` }); one.append(man.sheet.canvas);

  // ---- a place, and what is in it
  let sel = null, asks = null, grab = null; const away = new Set(), beat = {};                              // sel: { place, thing } or { wound }. asks: the remedy he is choosing a wound for
  const stamp = ({ w, h, t, m }, X, Y, gain, pal = COLD) => { const { px } = board; for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const q = j * w + i; if (m[q] > 110) px[(Y + j) * W + X + i] = pal[level(X + i, Y + j, Math.min(255, t[q] * gain) | 0)] || DARK; } };
  const icon = (t, c) => (t.kind === 'weapon' ? prints.lying(t, c.w - 8, c.h - 6) : prints.icon(t, Math.min(c.w, c.h) - 6)), kindOf = (id) => ({ kind: id === 'epee' ? 'weapon' : 'relic', id });
  function draw(p) {
    const { x, y: Y, w, h } = cells[p], t = things.at[p], has = t && !away.has(t), on = has && sel?.thing === t, want = beat[p] || 0, { px } = board;
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      const e = Math.min(i, j, w - 1 - i, h - 1 - j), corner = Math.min(i, w - 1 - i) + Math.min(j, h - 1 - j) < 2, X = x + i, q = Y + j; if (corner) { px[q * W + X] = 0; continue; }
      let v = e === 0 ? (has ? 128 : 84) - 46 * noise(X / 4, q / 4, 11) : e === 1 ? 0 : 10 + 30 * clamp(1 - (h - j) / (h * 0.7)) * (0.6 + 0.8 * noise(X / 3, q / 9, 5)); if (on) v = e < 2 ? 252 : e === 2 ? 0 : v + 26; if (want) v = Math.max(v, e < 2 ? 90 + 150 * want : e < 9 ? 100 * want * (1 - e / 9) : 0);
      px[q * W + X] = COLD[level(X, q, v | 0)] || DARK;
    }
    const s = has ? icon(t, cells[p]) : null, at = (o) => [x + ((w - o.w) >> 1), Y + ((h - o.h) >> 1)];
    if (s) stamp(s, ...at(s), on ? 1.3 : 1.1); else if (UNDER[p] && !t) { const o = icon(kindOf(UNDER[p]), cells[p]); stamp(o, ...at(o), 0.62); } else if (GHOST[p]) { const o = icon(kindOf(GHOST[p]), cells[p]); stamp(o, ...at(o), 0.3); }
    if (has && things.fresh.has(t)) for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) if (i * i + j * j < 12) px[(Y + 7 + j) * W + x + w - 8 + i] = i * i + j * j < 6 ? COLD[3] : DARK;
    board.put(x, Y, w, h);
  }
  const all = () => { for (const p of places) draw(p); weigh(); };
  function weigh() { const n = things.weight, r = things.room; load.textContent = `${P.weight} ${n} / ${r}`; load.style.color = n > r ? '#c4684e' : ''; }

  // ---- his purse, and how much life he has
  const sack = purse(ui, D(S * 0.72)), sum = make('div', 'at coins', `left:${coin.x - 10}px;width:${S + 20}px;top:${coin.y + S * 0.74}px;text-align:center;font-size:${tight ? 18 : 22}px`); sum.textContent = String(things.coins); sum.setAttribute('aria-label', `${texts.BODY.coins.name} ${things.coins}`);
  sack.sheet.canvas.classList.add('at'); sack.sheet.canvas.style.cssText += `;left:${coin.x + S / 2 - (sack.sheet.w * dot) / 2}px;top:${coin.y - 6}px`; one.append(sack.sheet.canvas, sum); sack.load.then(() => sack.draw({ gain: things.coins ? 1 : 0.5 }));
  const bar = new Sheet(N.w - 14, 7); bar.canvas.classList.add('at'); Object.assign(bar.canvas.style, { left: `${(N.x + 7) * dot}px`, top: `${(N.y + N.h - 12) * dot}px` }); bar.canvas.setAttribute('aria-hidden', 'false'); bar.canvas.setAttribute('role', 'img'); one.append(bar.canvas); let life = who.light, drawn = '';
  function pulse() {
    const most = who.most ?? 1, key = `${Math.round(life * bar.w)} ${most}`; if (key === drawn) return; drawn = key; bar.canvas.setAttribute('aria-label', `${P.life} ${Math.round(life * 100)}`); const { px, w, h } = bar;
    for (let j = 0, i = 0; j < h; j++) for (let x = 0; x < w; x++, i++) { const u = (x - 1) / (w - 3), edge = !j || j === h - 1 || !x || x === w - 1, in_ = u <= life && life > 0.004; px[i] = edge ? DARK : in_ ? (j === 1 ? BLOOD[3] : j < h - 2 ? BLOOD[2] : BLOOD[1]) : u > most ? ((x + j) % 4 < 1 ? BLOOD[2] : DARK) : j === 1 || j === h - 2 ? COLD[1] : 0xff14120f; } bar.put();
  }

  // ---- what is said under it
  const box = make('div', 'at told2', `left:0;width:${wide}px;top:${y + (tight ? 5 : 10)}px;height:${high - y - (tight ? 5 : 10)}px`), foot = make('div', 'ways'); one.append(box); let block = null, spoken = '';
  function tell({ name = null, line = '', effect = '', note = '', red = false, ways = [] } = {}) {
    const key = JSON.stringify([name, line, effect, note, red, ways.map((w) => [w.how, w.text])]); if (key === spoken) return; spoken = key; block?.remove(); foot.replaceChildren(); const b = (block = make('div', 'words')); box.append(b);
    const w = name && new Word(name, { face: 'small', size: tight ? 27 : 31, seed: name.length, width: wide - 40, worn: 0.3 }), p = (text, cls) => { if (!text) return null; const s = new Say(text, cls); b.append(s.el); return s; }; if (w) b.append(w.el); const list = [p(line, 'line_'), p(effect, 'effect'), p(note, red ? 'note red' : 'note')].filter(Boolean);
    if (ways.length) { foot.append(...row(ways)); b.append(foot); } clock.run(0.18, (k) => { w?.set(k, 1.1); }); list.forEach((s, i) => clock.run(0.22, (k) => { s.set(k); }, { delay: 0.03 + i * 0.04 }));
  }
  function row(ways) {
    if (ways.length < 3 || !ways[0].thing) return ways.map((o) => button(o)); let l; for (const size of [24, 21, 18, 15]) { l = ways.map((o) => button(o, size)); if (l.reduce((n, b) => n + parseFloat(b.style.width) + 8, 0) < wide - 8) break; } return l;
  }
  // A word in a frame: something that can be pressed. Three of them stand side by side with the picture over the word, as large as the screen allows.
  function button({ how, text, thing = null }, many = null) {
    const b = make('button', 'way'), w = new Word(text, { face: 'small', size: many || (tight ? 25 : 28), seed: text.length + 3, worn: 0.25 }), art = thing && new Sheet(D(34), D(34)); w.set(1, 1.15); b.type = 'button'; b.setAttribute('aria-label', text);
    const long = parseFloat(w.sheet.canvas.style.width), Bw = many ? Math.max(76, long + 18) : Math.max(tight ? 86 : 100, long + 26 + (art ? 36 : 0)), Bh = many ? (tight ? 62 : 72) : tight ? 42 : 50, f = new Sheet(D(Bw), D(Bh)); if (many) b.classList.add('high');
    const line = (lit) => { const { px, w: fw, h: fh } = f; for (let j = 0, i = 0; j < fh; j++) for (let x = 0; x < fw; x++, i++) { const e = Math.min(x, j, fw - 1 - x, fh - 1 - j), c = Math.min(x, fw - 1 - x) + Math.min(j, fh - 1 - j) < 2; px[i] = c ? 0 : COLD[level(x, j, e === 0 ? (lit ? 255 : 170 - 40 * noise(x / 4, j / 4, 7)) : e === 1 ? 0 : (lit ? 96 : 26) * (0.5 + (0.7 * j) / fh))] || DARK; } f.put(); }; line(false);
    if (art) { const s = prints.icon(thing, art.w); for (let i = 0; i < art.px.length; i++) if (s.m[i] > 110) art.px[i] = COLD[level(i % art.w, (i / art.w) | 0, Math.min(255, s.t[i] * 1.2) | 0)] || DARK; art.canvas.style.position = 'relative'; art.put(); }
    b.style.width = `${f.w * dot}px`; b.style.height = `${f.h * dot}px`; f.canvas.classList.add('sheet'); b.append(f.canvas); if (art) b.append(art.canvas); b.append(w.el); b.dataset.how = how; b.onlit = line; ui.tap(b, () => act(how, thing), { sound: null }); return b;
  }
  const remedies = () => things.inBag.filter((t) => who.heals?.(t)), wounds = () => who.wounds || [];
  const idle = (t) => t.kind === 'item' && !(who.heals?.(t) && wounds().length) && who.light >= (who.most ?? 1) - 0.01;          // nothing of him needs it
  const ways = (t) => { const l = []; if (who.sealed) return l; if (t.kind === 'item' && !idle(t) && !(asks === t && wounds().length > 1)) l.push({ how: 'use', text: P.use }); if (things.goes(t, 'equip')) l.push({ how: 'equip', text: T.equip }); else if (things.goes(t, 'stow') || things.goes(t, 'stow') === '') l.push({ how: 'stow', text: T.stow }); if (things.lets(t)) l.push({ how: 'drop', text: T.drop }); return l; };

  // What is being looked at, told again whenever something has moved.
  function look(what, note = '', red = false) {
    const was = sel; sel = what; if (what?.thing) things.fresh.delete(what.thing); if (was?.thing && was.thing !== what?.thing) { const p = things.where(was.thing); if (p && cells[p]) draw(p); } if (what?.thing) { const p = things.where(what.thing); if (p && cells[p]) draw(p); }
    const list = wounds(); if (!what?.thing || !who.heals?.(what.thing) || !list.length) asks = null; else asks = what.thing; man.wounds(list, { lit: what?.wound || null, asked: !!asks });
    if (!what) { const heavy = things.weight > things.room; tell({ note: note || (list.length ? P.treat : heavy ? P.heavy : P.touch), red: red || (!note && (list.length > 0 || heavy)) }); return; }
    if (what.wound) { const w = texts.WOUNDS[what.wound.part], mine = who.sealed ? [] : [...new Map(remedies().map((t) => [t.id, t])).values()]; tell({ name: w.name, line: w.line, effect: w.effect, note: note || (who.sealed ? T.near : mine.length ? '' : P.none), red: true, ways: mine.slice(0, 3).map((t) => ({ how: 'treat', text: wordsOf(texts, t).name, thing: t })) }); return; }
    if (what.thing) { const w = wordsOf(texts, what.thing); tell({ name: w.name, line: w.line, effect: w.effect, note: note || (who.sealed ? T.near : asks ? (list.length > 1 ? P.choose : P.treat) : idle(what.thing) ? P.nothing : ''), red: red || !!asks || who.sealed, ways: ways(what.thing) }); return; }
    if (what.coins) { tell({ name: texts.BODY.coins.name, line: texts.BODY.coins.goes, note }); return; } const bare = texts.GEAR[UNDER[what.place]], b = texts.BODY[what.place.replace(/\d$/, '')]; tell({ name: bare?.name || b?.name, line: bare?.line || texts.BODY.none, note });
  }

  // ---- what he can do
  function act(how, thing) {
    if (over || grab || who.sealed) { if (who.sealed) look(sel); return; } const t = thing || sel?.thing; if (!t) return; ui.buzz(8);
    if (how === 'treat') { heal(t, sel?.wound); return; } if (how === 'use') { use(t); return; }
    if (how === 'drop') { const from = things.where(t), c = cells[from], s = icon(t, c); if (!who.drop(from)) { look(sel, T.never, true); return; } handled(ui, t, 0.8); sel = null; falls(t, s, c); all(); man.doll?.see(); look(null); return; }
    const from = things.where(t), to = things.goes(t, how); if (!to) { look(sel, to === '' ? T.full : T.never, true); ui.buzz([6, 40, 6]); return; } moves(from, to);
  }
  // A remedy: on the wound one has touched, on the only one there is, or else one has to choose. Without a wound it only gives back some life, if he has lost any.
  function use(t) {
    const list = wounds(); if (who.heals?.(t) && list.length > 1) { look({ thing: t }, P.choose, true); ui.sound('ui_tick', { gain: 0.5 }); return; } if (who.heals?.(t) && list.length === 1) { heal(t, list[0]); return; }
    if (who.light >= (who.most ?? 1) - 0.01) { look(sel, P.nothing, true); ui.buzz([6, 40, 6]); return; } heal(t, null);
  }
  function heal(t, wound) {
    if (!who.treat?.(t, wound)) return; if (wound) man.closes(wound); if (t.id === 'flask') ui.sound('ui_tick', { gain: 0.5, rate: 1.9 }); else audio?.stuff?.('cloth', { dur: 0.5, gain: 0.5, rate: t.id === 'bandage' ? 0.9 : 1.2 }); ui.sound('light_in', { gain: 0.45 }); ui.buzz([0, 14, 40, 22]); asks = null; sel = null; all(); look(null, wound ? P.closed : ' ');
    clock.wait(1.8).then(() => { if (!over && !sel && !asks) look(null); });
  }
  // From one place to another, through the air. What was there comes back the other way.
  function moves(from, to) {
    const was = { ...things.at }, t = was[from]; if (!things.move(from, to)) { look(sel, T.never, true); ui.buzz([6, 40, 6]); return false; } handled(ui, t);
    for (const p of places) { const q = things.at[p]; if (q && was[p] !== q) { const a = places.find((o) => was[o] === q); if (a) flies(q, a, p); } } all(); man.doll?.see(); look({ thing: t }); return true;
  }
  const mid = (p) => { const c = cells[p]; return [c.x + c.w / 2, c.y + c.h / 2]; };
  function flies(t, a, b, at = null) {
    const s = icon(t, cells[b]), [x1, y1] = mid(b), [x2, y2] = at || mid(a), l = new Loose(one, { s, x: x2 - s.w / 2, y: y2 - s.h / 2 }); away.add(t); l.draw(1.25);
    clock.run(ui.still ? 0.02 : 0.2, (k) => { const e = ease(k); l.x = x2 + (x1 - x2) * e; l.y = y2 + (y1 - y2) * e - Math.sin(Math.PI * k) * 7; l.draw(1.25); }).then(() => { l.remove(); away.delete(t); if (!over) { ui.buzz(5); draw(b); } });
  }
  function falls(t, s, c) { const l = new Loose(one, { s, x: c.x + (c.w - s.w) / 2, y: c.y + (c.h - s.h) / 2 }), y0 = l.y; l.draw(1.1); clock.run(ui.still ? 0.02 : 0.34, (k) => { l.y = y0 + 70 * k * k; l.sway = 4 * k; l.draw(1.1); l.sheet.canvas.style.opacity = 1 - k; }).then(() => l.remove()); }

  // ---- a finger
  let finger = null; const inDots = (e) => [(e.clientX - x0) / dot, e.clientY / dot];
  function under(X, Y) {
    const o = wound(X, Y, 30); if (o) return { wound: o }; let best = null, bd = 7 / dot; for (const p of places) { const c = cells[p], d = Math.max(c.x - X, X - c.x - c.w, c.y - Y, Y - c.y - c.h); if (d < bd) { bd = d; best = p; } } if (best) return { place: best, thing: things.at[best] };
    if (X * dot > coin.x - 6 && Y * dot > coin.y - 8 && Y * dot < coin.y + coin.s * 1.15) return { coins: true }; return X > N.x && X < N.x + N.w && Y > N.y && Y < N.y + N.h ? { man: true } : {};
  }
  pad_.addEventListener('pointerdown', (e) => { if (finger || over) return; const [X, Y] = inDots(e); audio?.unlock?.(); finger = { id: e.pointerId, x: e.clientX, y: e.clientY, X, Y, far: 0, what: under(X, Y), yaw: man.yaw }; try { pad_.setPointerCapture(e.pointerId); } catch { /* gone */ } });
  pad_.addEventListener('pointermove', (e) => {
    const f = finger; if (e.pointerId !== f?.id || over) return; [f.X, f.Y] = inDots(e); f.far = Math.max(f.far, Math.hypot(e.clientX - f.x, e.clientY - f.y)); if (f.far < TAP) return;
    if (f.what.man || f.what.wound) { man.held = true; man.yaw = f.yaw + (e.clientX - f.x) * 0.012; return; }
    const { thing: t, place: p } = f.what; if (!t || grab || t.kind === 'spell' || !cells[p]) return; if (who.sealed) { look({ thing: t }); return; }
    const [mx, my] = mid(p), s = icon(t, cells[p]); grab = { t, from: p, over: null, l: new Loose(one, { s, x: mx - s.w / 2, y: my - s.h / 2 }) }; away.add(t); look({ thing: t }); draw(p); handled(ui, t, 0.5); ui.buzz(6); for (const q of places) if (q !== p && things.may(t, q)) { beat[q] = 0.35; draw(q); }
  });
  const wound = (X, Y, far) => { let best = null, bd = far / dot; for (const o of wounds()) { const s = man.spot(o), d = Math.hypot(N.x + 3 + s.x - X, N.y + 2 + s.y - Y); if (d < bd) { bd = d; best = o; } } return best; };
  const release = (e) => {
    const f = finger; if (e.pointerId !== f?.id) return; finger = null; man.held = false;
    if (grab) { const { t, from, over: to, l } = grab, at = [l.x, l.y]; grab = null; for (const q in beat) delete beat[q]; l.remove(); away.delete(t); if (to?.part) { heal(t, to); all(); return; } const p = to === 'man' ? things.goes(t, 'equip') : to; if (!(p && moves(from, p))) flies(t, from, from, at); else flies(t, from, p, at); all(); return; }
    if (e.type !== 'pointerup' || f.far >= TAP) return; ui.sound('ui_tick', { gain: 0.5 }); ui.buzz(5); const w = f.what;
    if (w.wound) { if (asks) heal(asks, w.wound); else look({ wound: w.wound }); } else if (w.thing) look(sel?.thing === w.thing ? null : { thing: w.thing }); else if (w.place || w.coins) look(w); else look(null);
  };
  pad_.addEventListener('pointerup', release); pad_.addEventListener('pointercancel', release);
  // Where it would go if the finger let go now: a place that takes it, or himself.
  function aim(dt) {
    const { t, from, l } = grab, X = finger.X, Y = finger.Y; let to = null, bd = 14 / dot; for (const p of places) { if (p === from || !things.may(t, p)) continue; const c = cells[p], d = Math.max(c.x - X, X - c.x - c.w, c.y - Y, Y - c.y - c.h); if (d < bd) { bd = d; to = p; } }
    if (!to && who.heals?.(t)) to = wound(X, Y - LIFT / dot, 34) || wound(X, Y, 26); if (!to && X > N.x && X < N.x + N.w && Y > N.y && Y < N.y + N.h && things.goes(t, 'equip')) to = 'man'; if (to !== grab.over) { if (to?.part || grab.over?.part) man.wounds(wounds(), { lit: to?.part ? to : null, asked: true }); for (const q of [grab.over, to]) if (q && cells[q]) { beat[q] = q === to ? 1 : 0.35; draw(q); } grab.over = to; if (to) ui.buzz(4); }
    let tx = X, ty = Y - LIFT / dot; if (cells[to]) { const [a, b] = mid(to); tx += (a - tx) * 0.5; ty += (b - ty) * 0.5; } l.up = 6; l.pull(dt, tx, ty, things.weigh(t)); l.draw(1.25);
  }

  // ---- the two pages, and the way out
  const signs = switches(ui, el), wideOf = (w) => parseFloat(w.sheet.canvas.style.width), left = ui.safe.l + signs.length * 40, room_ = ui.vw - ui.safe.r - 50 - left, names = [P.inventory, P.character]; let words; for (const size of [34, 29, 25, 21]) { if (size > 31 && tight) continue; words = names.map((text, i) => new Word(text, { face: 'small', size, seed: 5 + i * 4, worn: 0.3 })); if (wideOf(words[0]) + wideOf(words[1]) + 14 <= room_) break; }
  const tabs = names.map((text, i) => { const b = make('button', 'at tab'), w = words[i], u = new Sheet(D(wideOf(w)) || 60, 3); b.type = 'button'; b.setAttribute('aria-label', text); u.canvas.classList.add('at'); b.append(w.el, u.canvas); ui.tap(b, () => turn(i), { sound: 'page_touch' }); el.append(b); return { b, w, u }; });
  const bw = words.map(wideOf), free = room_ - bw[0] - bw[1], space = clamp(free / 2.4, 8, 26), from = left + Math.max(3, (free - space) / 2);
  tabs.forEach(({ b, u }, i) => { b.style.cssText = `left:${from + i * (bw[0] + space) - 6}px;top:${ui.safe.t + (tight ? 1 : 6)}px;width:${bw[i] + 12}px;height:${head - ui.safe.t - (tight ? 3 : 10)}px`; u.canvas.style.cssText += `;left:6px;bottom:${tight ? 2 : 4}px`; for (let j = 0, k = 0; j < 3; j++) for (let x = 0; x < u.w; x++, k++) { const e = Math.min(x, u.w - 1 - x) / 9, v = j === 1 ? 250 : 120; u.px[k] = COLD[level(x, j, Math.min(1, e) * v * (0.7 + 0.5 * hash(x >> 1, j, 4)) | 0)]; } u.put(); });
  let at = -1; function turn(i) {
    if (at === i) return; at = i; tabs.forEach(({ b, w, u }, k) => { const on = k === i; w.set(1, on ? 1.2 : 0.55); u.canvas.style.visibility = on ? '' : 'hidden'; b.setAttribute('aria-pressed', on); }); one.style.display = i ? 'none' : ''; two.style.display = i ? '' : 'none';
    if (i && !page) page = ui.character(two); else if (i) page.refresh(); const s = i ? two : one; clock.run(0.14, (k) => { s.style.opacity = k; });
  }
  const x = cross(), shut = make('button', 'icon'); x.set(0.9); shut.type = 'button'; shut.setAttribute('aria-label', P.close); shut.style.cssText = `right:calc(0px + var(--r));top:calc(${tight ? -8 : -3}px + var(--t))`; shut.append(x.canvas); shut.onlit = (on) => x.set(on ? 1.4 : 0.9); ui.tap(shut, () => leave(), { sound: 'ui_confirm' }); el.append(shut);
  signs.forEach((b, i) => { b.style.cssText = `left:calc(${i * 40 - 6}px + var(--l));top:calc(${tight ? -8 : -3}px + var(--t));width:52px`; });

  // ---- time
  stop = clock.add((dt) => {
    if (!el.isConnected) return false; if (over) return; if (at === 0) { man.step(dt); if (grab && finger) aim(dt); if (Math.abs(who.light - life) > 0.002) life += (who.light - life) * Math.min(1, dt * 3.2); pulse(); }
    if (who.together && who.sealed) leave();                               // the others have not stopped, and one of the dead is on him
  });
  all(); board.put(); look(null); turn(tab); el.keys = { ok: () => leave(), no: () => leave(), left: () => turn(0), right: () => turn(1) }; el.refit = () => { ui.close(el); ui.pack({ tab: at }); }; el.onbag = () => leave();
  el.state = { cells, man, spot: (p) => { const [a, b] = mid(p); return [x0 + a * dot, b * dot]; }, wound: (o) => { const s = man.spot(o); return [x0 + (N.x + 3 + s.x) * dot, (N.y + 2 + s.y) * dot]; }, way: (how) => { const r = foot.querySelector(`[data-how=${how}]`)?.getBoundingClientRect(); return r && [r.left + r.width / 2, r.top + r.height / 2]; } };
  audio?.stuff?.('cloth', { dur: 0.35, gain: 0.35, rate: 0.7 }); man.step(1); clock.run(ui.still ? 0.02 : 0.16, (k) => { el.style.opacity = k; });

  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; audio?.stuff?.('cloth', { dur: 0.25, gain: 0.25, rate: 0.9 }); await clock.run(ui.still ? 0.02 : 0.13, (k) => { el.style.opacity = 1 - k; }); ui.close(el); }
  return done;
}
