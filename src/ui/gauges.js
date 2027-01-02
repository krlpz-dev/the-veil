import { BREWS, ITEMS } from '../data/items.js';
import { changes, cureOf, statsOf, useOf } from '../data/stats.js';
import { copy, picture } from './fine.js';
import { Sign } from './signs.js';
import { wordsOf } from './stuff.js';
import { BLOOD, COLD, Sheet } from './press.js';

// The numbers of a thing, in ten notches a line, next to those of what he has in that place now.
//   gauges(texts, t, his, named)   named: it says what it is compared with   -> an element, or null when there is nothing to count
// Green: what both have. White: what he would gain. Red: what he would lose. Full: it has it, empty: it has not. Dark: what the blows have already worn away.
const N = 10, W = 7, H = 9, GAP = 2, WHITE = 0xffe9f7ff;
function line(s, his) {
  const sheet = new Sheet(N * (W + GAP) - GAP + 2, H + 2), { px, w } = sheet, was = his ? his.n : s.n;
  for (let i = 0; i < N; i++) {
    const on = i < s.n, less = !on && i < was, worn = !on && !less && i < (s.of ?? 0), more = on && i >= was, x0 = 1 + i * (W + GAP);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const rim = !x || !y || x === W - 1 || y === H - 1, c = on ? (more ? (s.bad ? BLOOD[3] : WHITE) : (x + y) % 2 || !rim ? COLD[2] : COLD[1]) : less ? (rim ? (s.bad ? WHITE : BLOOD[3]) : 0) : worn ? ((x + y) % 2 ? COLD[1] : 0) : rim ? 0xff3d3d36 : 0; if (c) px[(y + 1) * w + x0 + x] = c; }
  }
  sheet.put(); return sheet.canvas;
}
export function gauges(texts, t, his = null, named = true) {
  const l = statsOf(t); if (!l.length) return null; const T = texts.STATS, el = document.createElement('div'), old = his && his !== t ? statsOf(his) : []; el.className = 'gauges';
  for (const s of l) {
    const o = old.find((q) => q.key === s.key), a = document.createElement('span'), row = document.createElement('div'); a.textContent = T[s.key]; row.append(a);
    if (s.by) { const b = document.createElement('b'); b.textContent = `${s.by > 0 ? '+' : '−'}${Math.abs(s.by)} %`; row.className = 'by'; row.append(b); } else if (s.n === Infinity) { const b = document.createElement('em'); b.textContent = T.ever; row.append(b); } else row.append(line(s, o)); row.setAttribute('aria-label', `${T[s.key]} ${s.by ? `${s.by} %` : s.n === Infinity ? T.ever : s.n}`); el.append(row);
  }
  if (old.length && named) { const p = document.createElement('p'); p.textContent = texts.fill(T.beside, { name: wordsOf(texts, his).name }); el.append(p); } return el;
}

// ---- what is not a weapon, a cloth or a jewel
const make = (tag, cls = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; }, tenths = (v) => Math.round(Math.max(0, Math.min(1, v || 0)) * 10);
// A remedy: how much life and breath he has now, and in white what it would give him, without a number. And whether it closes a wound.
function remedy(ui, c) {
  const { texts, who } = ui, T = texts.STATS, el = make('div', 'gauges cure5');
  for (const [key, n, now] of [['life', c.life, tenths(who?.light)], ['breath', c.breath, tenths(who?.breath)]]) if (n) { const row = make('div'); row.append(make('span', '', T[key]), line({ n: Math.min(10, now + n) }, { n: now })); row.setAttribute('aria-label', key === 'life' ? T.heals : T.airs); el.append(row); }
  if (c.closes) el.append(make('p', 'shuts', T.closes)); return el;
}
// What it takes to brew a potion, in pictures. What he has is lit, this one with it.
function recipe(ui, t) {
  const id = 'flask', { of } = BREWS[id]; if (!of.includes(t.id)) return null; const { texts, who } = ui, things = who?.things, el = make('div', 'recipe5'), has = {}; for (const q of new Set(of)) has[q] = things?.inBag.filter((o) => o.id === q).length || 0; if (!things?.where(t)) has[t.id]++;
  const put = (one, on) => { const f = make('i', on ? 'on' : ''); el.append(f); picture(ui, one).then((a) => f.append(copy(a, 34, 36))); }; for (const q of of) put({ kind: ITEMS[q] ? 'item' : 'vessel', id: q }, has[q]-- > 0); el.append(make('span', '', '=')); put({ kind: 'item', id }, true); el.setAttribute('role', 'img'); el.setAttribute('aria-label', texts.ITEMS[t.id].effect); return el;
}
const sale = (texts, u) => texts.fill(u.known ? texts.STATS.known : texts.STATS.sold, { n: u.coins });

// All there is to show of one thing under its name.
//   tells(ui, t, his, named)   -> { el, says }      el: null when there is nothing to count or to draw. says: false when it shows all that the words of its effect say
export function tells(ui, t, his = null, named = true) {
  const { texts } = ui, c = cureOf(t, ui.who?.growth?.heal), how = recipe(ui, t), use = useOf(t); if (!c && !how && !use) return { el: gauges(texts, t, his, named), says: true };
  const el = make('div'); if (c) el.append(remedy(ui, c)); if (how) el.append(how); if (use) { const p = make('div', 'sale5'); p.append(new Sign('coins', 24).set(1.1).canvas, make('span', '', sale(texts, use))); el.append(p); } return { el, says: !!use || (!how && !!(ITEMS[t.id]?.eases || ITEMS[t.id]?.clears)) };
}
// The same in a word or two, where several things lie side by side. A remedy has no number: it always gives the same. White: he would gain by it. Red: he would lose.
export function brief(ui, t, his = null) {
  const { texts } = ui, T = texts.STATS, el = make('div', 'brief5'), c = cureOf(t, ui.who?.growth?.heal), use = useOf(t), add = (text, cls = '') => el.append(make('span', cls, text)), by = (key, n, good) => add(`${T[key]} ${n > 0 ? '+' : '−'}${Math.abs(n)}`, good ? 'more' : 'less');
  if (c) { add(ITEMS[t.id].clears ? T.calms : c.life < 3 && c.breath > c.life && !c.closes ? T.airs : T.heals, 'more'); if (c.closes) add(T.closes, 'more'); return el; } if (use) { add(sale(texts, use)); return el; }
  const l = changes(t, his); if (l) { for (const o of l) by(o.key, o.by, o.good); if (!l.length) add(T.same); if (t.kind === 'weapon') el.classList.add('row'); return el; }
  const w = wordsOf(texts, t); add((w.effect || w.line || '').split(/(?<=[.!?…]) |(?<=[。！？])/)[0]); return el;
}
