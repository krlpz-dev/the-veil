import { boxOf } from '../core/glass.js';
import { calledOn, left, whoOf } from '../data/daily.js';
import { codeOf } from '../data/texts.js';
import { ALL, SURVIVORS } from '../data/survivors.js';
import { known } from '../game/hidden.js';
import { metres } from '../game/tally.js';
import { Avatar } from './avatar.js';
import { SHELL } from '../app.js';
import { plate } from './closer.js';
import { Effigy, carves, wearing } from './effigy.js';
import { official } from './gate.js';
import { persona } from './persona.js';
import { grid, maskInk } from './press.js';
import { Say, sharp } from './say.js';
import { scrolls } from './scroll.js';
import { Word } from './word.js';

// The road of the day (src/data/daily.js), over the screen where one chooses who gets up: what it is called today, who it is for, and all those in the world who have tried it (src/game/roads.js).
//   await daily(ui, host, { day, who, days })      -> 'goes', or 'back'.      days: what he has done himself, { '2026-12-25': { m, n } }. Whoever has tried it today sees where he stands, and can only go back
//   He has to be known to leave: the button of Google is there as long as he is not, and then he says what he is called (persona.js). ui.roads: null or off, and there is no list, and anybody can leave.
//   await ranks(ui, day)                             the same on its own, when his try is over: where he stands, and the way to the first screen
const LIT = 0.94, ROW = 46, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.textContent = text; return e; };
export const written = (day, tongue) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString(codeOf(tongue), { day: 'numeric', month: 'long' }); };

// On one line, whatever it takes: smaller, or closer together.
const within = (w, most) => { const is = w.sheet.w * w.sheet.dot; if (is > most) { w.o.size *= Math.max(0.6, most / is); w.build(); } w.o.width = most; return w; };

export async function daily(ui, host, o) {
  const was = { keys: host.keys, refit: host.refit }, roads = ui.roads?.on ? ui.roads : null, seen = { roads, top: null, lost: false, asks: null, last: null }; let how = 'again', turned = false;
  seen.reads = () => { seen.lost = false; const p = (seen.asks = roads.top(o.day).then((t) => { if (seen.asks === p) seen.top = t; }, () => { if (seen.asks === p) seen.lost = !seen.top; })); return p; };
  if (roads) { roads.cloud.ready().catch(() => {}); seen.reads(); }
  while (how === 'again') { how = host.isConnected ? await lays(ui, host, o, seen, turned) : 'back'; turned = true; }
  host.keys = was.keys; host.refit = was.refit; return how;
}

export async function ranks(ui, day) { const el = ui.open('ranks', 'black'), { profile } = ui; await ui.letters; if (ui.screen === el) await daily(ui, el, { day, who: whoOf(day), days: { [day]: {}, ...profile?.p.days }, after: true }); }
// How long before the next one, in words.
export const before = (day, texts) => { const T = texts.DAILY, n = left(day), h = Math.floor(n / 60), m = n % 60; return n ? texts.fill(T.next, { time: texts.fill(h ? T.hours : T.minutes, { h, m: h ? String(m).padStart(2, '0') : m }) }) : T.ready; };

async function lays(ui, host, { day, who, days = {}, after = false }, seen, turned) {
  const { clock, texts, flat, safe } = ui, { roads } = seen, T = texts.DAILY, S = texts.SURVIVORS[ALL.includes(who) ? who : Object.keys(SURVIVORS)[0]], tight = ui.vh < 700, title = calledOn(day, T.names), el = make('div', 'daily', 'opacity:0'); host.append(el); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', title);
  let had = !!days[day] || !!seen.top?.mine; const foot = safe.b + (flat ? 12 : tight ? 14 : 26), half = flat ? Math.round(ui.vw * 0.42) : ui.vw, X = flat ? safe.l + 8 : 0, W = Math.min(half - X - 28, 430);
  // ---- what it is, and who gets up
  const top = safe.t + (flat ? 14 : tight ? 14 : 34), head = make('div', 'head', `left:${X}px;width:${half - X}px;top:${top}px`), name = new Word(title, { face: 'small', size: flat ? 32 : tight ? 34 : 42, seed: 5, width: 900, worn: 0.3 }), when = new Word(written(day, texts.tongue), { face: 'small', size: tight || flat ? 22 : 27, seed: 11, width: W, tone: 205, worn: 0.25 }), once = new Say(had ? (after ? '' : T.done) : SHELL ? T.alone : T.once).set(1), next = had && new Say(before(day, texts), 'next6').set(1);
  within(name, W); name.set(1, 1.1); when.set(1, 1); head.append(name.el, when.el); if (once.text) head.append(once.el); if (next) head.append(next.el); el.append(head);
  const fh = flat ? Math.min(150, ui.vh * 0.36) : tight ? 108 : Math.min(168, ui.vh * 0.19), h = Math.round(fh / grid.dot), w = Math.round(h * 0.78), man = new Effigy(...(await carves(ui, wearing(who), w, h)), { side: 1, foot: 0.86, seed: 5 }).light(turned ? LIT * (had ? 0.62 : 1) : 0); if (!host.isConnected) { el.remove(); return 'back'; }
  const y1 = top + head.offsetHeight + (flat || tight ? 6 : 14), told = make('div', 'told', `left:${X + (half - X - W) / 2}px;width:${W}px;top:${y1}px;height:${fh}px`), words = make('div', 'words6'), his = new Word(S.name, { face: 'small', left: true, size: tight || flat ? 25 : 30, seed: who.length + 3, width: W - man.css.w - 12, worn: 0.25 }).set(1, 1.2); words.append(his.el, ...[S.gift, S.lack].filter(Boolean).map((s, i) => new Say(s, i ? 'lack' : '').set(1).el)); told.append(man.el, words); el.append(told); man.el.style.flex = 'none';
  // ---- everybody else
  const bx = flat ? half + 10 : (ui.vw - Math.min(ui.vw - 28, 430)) / 2, bw = flat ? Math.min(ui.vw - bx - safe.r - 16, 470) : Math.min(ui.vw - 28, 430), by = flat ? safe.t + 14 : y1 + fh + (tight ? 6 : 16), low = foot + 52 + (flat ? 10 : tight ? 10 : 18), list = make('div', 'board6', `left:${bx}px;width:${bw}px;top:${by}px;bottom:${low}px`), size = sharp(21), cells = (a, b, c) => { const e = make('div', 'cols6'); e.append(make('b', '', '', a), make('span', '', '', b), make('span', '', '', c)); return e; };
  const [far, fell] = bw < 360 ? [66, 46] : [78, 56]; list.style.setProperty('--far', `${far}px`); list.style.setProperty('--fell', `${fell}px`);
  const P = texts.PARTY, hid = (r) => !r.mine && !!ui.hidden?.has(known(r.uid));
  let s = null; const row = (r, rank) => {
    const e = make('div', 'line6' + (r.mine ? ' mine6' : ''), `height:${ROW}px`), a = new Avatar(ui, 34, { fine: true }), n = make('span', 'gothic', `font-size:${size}px`, r.name); if (hid(r)) { n.textContent = P.masked; e.classList.add('hid6'); } a.shows(hid(r) ? null : r.face); n.style.width = `${bw - far - fell - 112}px`; clock.wait(0).then(() => { const r = document.createRange(); r.selectNodeContents(n); const is = boxOf(r).width + 14, has = n.clientWidth; if (is > has) { const q = Math.max(0.64, has / is); n.style.transform = `scaleX(${q.toFixed(3)})`; n.style.marginRight = `${has - has / q}px`; n.style.width = `${has / q}px`; } }); e.append(make('em', '', '', `${rank}`), a.el, n, make('span', 'm6', '', metres(r.m)), make('span', 'n6', '', `${r.n}`)); return e;
  };
  const fills = () => {
    s?.stop(); s = null; const { top: t } = seen; list.replaceChildren(); if (!roads && !SHELL) return; const over = make('div', 'over6'), h2 = new Word(T.board, { face: 'small', left: true, size: tight || flat ? 24 : 28, seed: 4, width: 900, worn: 0.25 }); within(h2, bw - far - fell - 28); h2.set(1, 1.1); over.append(h2.el, make('span', 'm6', '', T.far), make('span', 'n6', '', T.fell)); list.append(over); if (!roads) { const p = new Say(texts.UI.absent).set(1); p.el.classList.add('empty6'); list.append(p.el); return; }
    if (!t || !t.rows.length) { const p = new Say(seen.lost ? T.lost : t ? T.first : T.busy).set(1); p.el.classList.add('empty6'); list.append(p.el); return; }
    const apart = t.mine && !t.rows.some((r) => r.mine), box = make('div', 'rows6', `bottom:${apart ? ROW + 8 : 0}px`), inner = make('div', '', 'position:absolute;left:0;right:0;top:0'); let rank = 0; t.rows.forEach((r, i) => { const q = t.rows[i - 1]; if (!q || q.m !== r.m || q.n !== r.n) rank = i + 1; const e = row(r, rank); e.rank = rank; inner.append(e); }); box.append(inner); list.append(box); if (apart) { const e = row({ ...t.mine, mine: true }, t.mine.rank); e.classList.add('apart6'); list.append(e); }
    // A touch on a line: he can be reported, or not be seen any more. The list listens for it, since a finger also pulls it.
    const ranked = [...inner.children]; let at1 = -1, keys = []; const back = () => { if (at1 >= 0) { const r = t.rows[at1], e = row(r, ranked[at1].rank); e.rank = ranked[at1].rank; ranked[at1].replaceWith(e); ranked[at1] = e; } at1 = -1; keys = []; }, tells = (text) => { ranked[at1].replaceChildren(make('span', 'said6', '', text)); keys = []; };
    const taps = (x, y) => {
      const i = Math.floor(y / ROW), r = t.rows[i], key = i === at1 && keys.find((k) => { const q = boxOf(k.b), o = boxOf(box); return x >= q.left - o.left - 6 && x <= q.right - o.left + 6; }); if (key) { ui.buzz(7); key.fn(); return; } const same = i === at1; back(); if (same || !r || r.mine || !roads) return; ui.sound('ui_tick', { gain: 0.4 }); at1 = i; const e = ranked[i];
      keys = [[P.report, async () => { tells(P.reporting); const ok = await roads.cloud.reports({ kind: 'name', name: r.name, uid: r.uid }); if (at1 === i) tells(ok ? P.reported : P.unsent); }], [hid(r) ? P.shows : P.block, () => { ui.hidden.set(known(r.uid), !hid(r)); back(); }]].map(([text, fn]) => ({ fn, b: make('span', 'does6', '', text) })); e.replaceChildren(...keys.map((k) => k.b));
    };
    s = scrolls(ui, box, inner, { high: () => t.rows.length * ROW, taps }); const at = t.rows.findIndex((r) => r.mine); if (at > 0) s.to(at * ROW - box.clientHeight / 2 + ROW / 2, true);
  };
  el.append(list); fills();
  // ---- and what he can do
  let answer, shut = false, busy = false, other = false; const done = new Promise((ok) => { answer = ok; }), press = make('div', 'ways3', flat ? `left:${bx}px;right:auto;width:${bw}px;bottom:${foot}px` : `bottom:${foot}px`), note = make('div', 'note6', `position:absolute;left:${bx}px;width:${bw}px;bottom:${low - 4}px`), room = Math.min(bw, 370);
  const says = (text) => { const q = new Say(text, 'red').set(1); note.replaceChildren(q.el); list.style.bottom = `${low + 30}px`; };
  const leaves = (how) => { if (shut) return; shut = true; stop(); s?.stop(); el.style.pointerEvents = 'none'; if (how === 'again') { seen.last = el; answer(how); return; }          // it stays until the next one can take its place
    if (how !== 'goes' || !ui.audio?.iron?.('great', { gain: 0.5 })) ui.sound(how === 'goes' ? 'ui_confirm' : 'ui_tick', { gain: 0.5 }); if (how === 'goes') ui.buzz([10, 40, 22]); clock.run(ui.still ? 0.02 : how === 'goes' ? 0.7 : 0.22, (k) => { el.style.opacity = 1 - k; }).then(() => { if (how !== 'goes') el.remove(); answer(how); }); };
  const names = async () => { if (roads.named) return true; busy = true; const ok = await persona(ui, { host: el, back: true }); busy = false; if (other && !ok) leaves('again'); return ok; };
  const goes = async () => {
    if (busy || shut) return; if (!roads) { leaves('goes'); return; } if (ui.agrees) { busy = true; const ok = await ui.agrees(el); busy = false; if (shut) return; if (!ok) { if (other) leaves('again'); return; } } if (!(await names())) return; busy = true; go?.classList.add('off'); const how = await roads.begins(day); busy = false; go?.classList.remove('off'); if (shut) return;
    if (how === 'goes') leaves('goes'); else if (how === 'had') { await seen.reads(); leaves('again'); } else says(T.lost);
  };
  const enters = async () => { if (busy || shut) return; busy = true; const e = await roads.cloud.enter(); busy = false; if (shut) return; if (e) { if (!/closed|cancelled/.test(e)) says(texts.BOOK.account.refused); return; } await names(); seen.reads(); leaves('again'); };
  let go = null; const signed = !roads || roads.signed, two = !had, wide = two && signed ? Math.min(168, (room - 10) / 2) : two ? 104 : 210; press.append(plate(ui, after ? T.home : T.back, () => { if (!busy) leaves('back'); }, { how: 'back', wide, size: two && !signed ? 24 : 28 })); if (two && signed) press.append((go = plate(ui, T.leave, goes, { how: 'goes', main: true, wide }))); else if (two) { const b = official(ui, enters); b.style.fontSize = `${Math.min(16.8, ((room - 114) / 275) * 16.8).toFixed(2)}px`; press.append(b); } el.append(note, press);
  if (roads && (!seen.top || turned)) seen.asks.then(() => { if (shut) return; if (!had && seen.top?.mine) { if (!busy) leaves('again'); return; } fills(); });
  let t = 0; const stop = clock.add((dt) => { if (!el.isConnected) return false; t += dt; if (next) { const s = before(day, texts); if (s !== next.text) next.write(s); } man.light(LIT * (had ? 0.62 : 1) * (ui.still || turned ? 1 : clamp(t / 0.9))); }); maskInk(list, 1);
  host.keys = { ok: () => (el.keys?.ok ? el.keys.ok() : had ? leaves('back') : signed && goes()), no: () => (el.keys?.no ? el.keys.no() : !busy && leaves('back')), left: () => el.keys?.left?.(), right: () => el.keys?.right?.() }; host.refit = () => { if (busy) { other = true; el.refit?.(); } else leaves('again'); };
  if (turned) { el.style.opacity = 1; seen.last?.remove(); seen.last = null; } else clock.run(ui.still ? 0.02 : 0.3, (k) => { if (!shut) el.style.opacity = clamp(k); }); return done;
}
