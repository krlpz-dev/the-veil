import { statsOf } from '../data/stats.js';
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
