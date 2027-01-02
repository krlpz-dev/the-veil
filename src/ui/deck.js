import { xOf } from '../core/glass.js';
import { Say } from './say.js';
import { Word } from './word.js';
import { ROMAN, pips } from './card.js';
import { flows } from './cut.js';
import { copy, engraving } from './fine.js';
import { hash } from './press.js';
import { CARDS, STEPS } from '../data/cards.js';

// His cards. They lie in one pile, and open at once, side by side. A finger pushes them along, two and a half are seen at a time; one of them is always lifted, and what it does is written under it: the first one, then the one he touches.
//
//   const page = deck(ui, host)     fills host, which has a width and a height.   page.remove()
const SEEN = 2.5, GAP = 10, PAD = 14, OPENS = 0.42, LATE = 0.05, TAP = 8;
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };

export function deck(ui, host) {
  const { texts, clock } = ui, L = texts.LEVEL, { growth: g } = ui.who, el = make('div', 'who deck3'), { flat } = ui, all_ = host.clientWidth || ui.vw, W = flat ? all_ * 0.56 : all_, H = host.clientHeight || ui.vh, mine = [...g.cards], tight = H < 580, row = flat ? make('div', 'row4') : el; host.append(el); if (flat) { row.style.width = `${W}px`; el.append(row); }
  const w = Math.min(190, (W - PAD - GAP * 2) / SEEN), name = tight ? 44 : 52, h = flat ? Math.min(w * 1.35 + name, H - 24) : Math.min(w * 1.25 + name, H * 0.48), top = flat ? (H - h) / 2 : tight ? 16 : Math.max(28, (H - h - 250) * 0.3), under = make('div', 'under3'); if (flat) under.style.cssText = `left:${W}px;top:${Math.max(6, top)}px`; else under.style.top = `${top + h + (tight ? 16 : 30)}px`; el.append(under);
  let x = 0, v = 0, drag = null, sel = null, open = ui.still ? 9 : 0; const most = Math.max(0, mine.length * (w + GAP) - GAP + PAD * 2 - W), all = mine.map(([id, tier], i) => {
    const c = CARDS[id], b = make('button', 'card3' + (c.rare === 2 ? ' rare' : '')), art = make('div'), t = make('span', '', texts.CARDS[id].name + (tier > 1 ? ' ' + ROMAN[tier] : '')); b.type = 'button'; b.dataset.id = id; b.setAttribute('aria-label', t.textContent); b.style.cssText = `width:${w}px;height:${h}px;top:${top}px;z-index:${mine.length - i}`; art.style.height = `${h - name}px`; t.style.height = `${name - 6}px`;
    engraving(ui, c.art).then((a) => art.append(copy(a, w - 4, h - name - 4))); b.append(art, t); b.addEventListener('click', (e) => { if (e.detail === 0) choose(id); }); row.append(b); return { id, tier, b, up: 0, lean: (hash(i, 3, 5) - 0.5) * 9 };
  });
  const place = () => all.forEach((o, i) => { const k = ui.ease.out(clamp((open - LATE * Math.min(i, 5)) / OPENS)), at = PAD + i * (w + GAP) - x, pile = (W - w) / 2 + i * 1.5; o.b.style.transform = `translate(${(pile + (at - pile) * k).toFixed(1)}px,${(-o.up * 10 + (1 - k) * 8).toFixed(1)}px) rotate(${(o.lean * (1 - k)).toFixed(2)}deg)`; });
  // What is written under them: what the card does, how often, and what the cards of its skill do together.
  function choose(id) {
    if (id && sel === id) return; sel = id; for (const o of all) o.b.classList.toggle('on', o.id === sel); under.replaceChildren(); under.style.removeProperty('--z'); const says = [], add = (text, cls) => { if (!text) return; const s = new Say(text, cls); under.append(s.el); says.push(s); };
    if (!sel) add(L.none, 'quiet'); else {
      const c = CARDS[id], t = texts.CARDS[id], tier = g.cards.get(id), of = texts.PATHS[c.of].name, n = g.held(c.of), set = g.set(c.of), i = all.findIndex((o) => o.id === id), word = new Word(t.name + (tier > 1 ? ' ' + ROMAN[tier] : ''), { face: 'small', size: tight ? 30 : 36, seed: id.length + 3, width: (flat ? all_ - W : W) - 40, worn: 0.25 }), line = make('div', 'of3'); clock.run(0.2, (k) => word.set(k, 1.15)); line.append(make('span', '', of), pips(n).canvas); under.append(word.el, line);
      add(t.effects[tier - 1], 'does'); add(c.cool ? texts.fill(L.every, { n: c.cool[tier - 1] }) : '', 'quiet'); const next = set || 1; if (STEPS[next - 1]) add(flows(texts.fill(L.set, { n: STEPS[next - 1], skill: of }), texts.SETS[c.of][next - 1]), set ? 'has' : 'quiet'); const a = PAD + i * (w + GAP) - x; if (a < PAD) glide(x + a - PAD); else if (a + w > W - PAD) glide(x + a + w - W + PAD);
    }
    for (let z = 1; z > 0.7 && under.offsetTop + under.scrollHeight > H; z -= 0.04) under.style.setProperty('--z', z.toFixed(2));          // some languages take more room
    says.forEach((s, i) => clock.run(0.24, (k) => s.set(k), { delay: i * 0.05 }));
  }
  let goal = null; const glide = (to) => { goal = clamp(to, 0, most); v = 0; };
  el.addEventListener('pointerdown', (e) => { if (e.isPrimary === false || drag) return; e.stopPropagation(); goal = null; v = 0; drag = { id: e.pointerId, x: xOf(e), from: x, last: xOf(e), at: e.timeStamp, far: 0, card: e.target.closest?.('.card3')?.dataset.id }; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } });
  el.addEventListener('pointermove', (e) => { const d = drag; if (e.pointerId !== d?.id) return; d.far = Math.max(d.far, Math.abs(xOf(e) - d.x)); if (d.far > TAP) { const to = d.from + d.x - xOf(e); x = to < 0 ? to * 0.35 : to > most ? most + (to - most) * 0.35 : to; } const ms = Math.max(1, e.timeStamp - d.at); v = v * 0.5 + (((d.last - xOf(e)) / ms) * 1000) * 0.5; d.last = xOf(e); d.at = e.timeStamp; });
  const lets = (e) => { const d = drag; if (e.pointerId !== d?.id) return; drag = null; if (d.far <= TAP) { v = 0; if (e.type === 'pointerup' && d.card && open > 0.2) { ui.sound('page_touch', { gain: 0.35, rate: 1.3 }); ui.buzz(6); choose(d.card); } return; } const step = w + GAP; goal = clamp(Math.round((x + v * 0.22) / step) * step, 0, most); };        // it stops where a card begins
  el.addEventListener('pointerup', lets); el.addEventListener('pointercancel', lets);
  const stop = clock.add((dt) => { if (!el.isConnected) return false; open += dt; if (!drag && goal !== null) { x += (goal - x) * Math.min(1, dt * 11); if (Math.abs(goal - x) < 0.3) { x = goal; goal = null; } } for (const o of all) o.up += ((o.id === sel ? 1 : 0) - o.up) * Math.min(1, dt * 14); place(); });
  if (mine.length) ui.sound('page_touch', { gain: 0.3, rate: 0.9 }); choose(mine[0]?.[0] ?? null); place(); return { el, choose, remove() { stop(); el.remove(); } };
}
