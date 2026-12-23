import { Sheet, COLD, grid, print } from './press.js';
import { Word } from './word.js';
import { Card, ROMAN, artOf, inks, pips } from './card.js';
import { CARDS } from '../data/cards.js';
import { SKILLS } from '../data/skills.js';

// What he has become: the level, the six skills, what his cards do together, and the cards. For whoever gives it room.
//
//   const page = character(ui, host)     fills host, which has a width and a height. The finger drags the page; a touch on a card brings it closer.
//   page.refresh()                       something has changed.   page.remove()
const COLS = 4, GAP = 8, BLACK = 0xff0d0c0c, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; };
const strip = (w, k, hot = false) => { const s = new Sheet(w, 4), n = Math.round(clamp(k) * (s.w - 2)); for (let y = 0, i = 0; y < 4; y++) for (let x = 0; x < s.w; x++, i++) s.px[i] = !y || y === 3 || !x || x === s.w - 1 ? BLACK : x <= n ? COLD[hot ? 3 : 2] : 0xff26201a; s.put(); return s.canvas; };

export function character(ui, host) {
  const { texts, clock } = ui, L = texts.LEVEL, el = make('div', 'who'), page = make('div', 'page'); el.append(page); host.append(el); let y = 0, v = 0, drag = null, near = null, stop = null;

  const refresh = () => {
    const { growth: g } = ui.who, wide = el.clientWidth || host.clientWidth || ui.vw, inner = wide - 32; page.replaceChildren();
    const top = make('div', 'top'), word = new Word(texts.fill(L.level, { n: g.level + 1 }), { face: 'big', size: 43, seed: g.level + 4 }); word.set(1, 1.1); top.append(word.el, strip(inner / grid.dot, g.full, true)); page.append(top);
    const list = make('div', 'skills');
    for (const p of SKILLS) {
      const row = make('div', 'skill'), head = make('div', 'head'), n = g.held(p), set = g.set(p), name = new Word(texts.PATHS[p].name, { face: 'small', size: 23, seed: p.length, worn: 0.3 }), rank = new Word(String(g.n[p]), { face: 'small', size: 23, seed: 3, worn: 0.2 }); name.set(1, 1); rank.set(1, 1.2);
      head.append(name.el, rank.el); row.append(head, strip(inner / grid.dot, g.along(p)), make('p', '', texts.PATHS[p].effect)); if (n) { const o = make('p', 'also'); o.append(pips(n).canvas); if (set) o.append(make('span', '', texts.SETS[p][set - 1])); row.append(o); } list.append(row);
    }
    page.append(list); const mine = [...g.cards], title = new Word(L.cards, { face: 'small', size: 30, seed: 5 }); title.set(1, 1); title.el.classList.add('title'); page.append(title.el);
    if (!mine.length) page.append(make('p', 'none', L.none));
    const w = Math.floor((inner - GAP * (COLS - 1)) / COLS), h = Math.round(w * 1.25), box = make('div', 'hand'); page.append(box);
    for (const [id, tier] of mine) {
      const b = make('button', 'small' + (CARDS[id].rare === 2 ? ' rare' : '')), s = new Sheet(w / grid.dot, h / grid.dot), t = texts.CARDS[id]; b.type = 'button'; b.dataset.id = id; b.setAttribute('aria-label', `${t.name} ${ROMAN[tier]}`); b.append(s.canvas); if (tier > 1) { const r = new Word(ROMAN[tier], { face: 'small', size: 21, worn: 0.1 }); r.set(1, 1.3); b.append(r.el); } box.append(b);
      artOf(ui, id).then((img) => { if (img) face(s, img, id.length); }); b.addEventListener('click', (e) => { if (e.detail === 0) look(id); });
    }
    put(y);
  };
  const face = (s, img, seed) => { const { w, h, px } = s, [T, B] = inks(img, w, h, seed); print(px, T, B, w, h, { gain: 1.05 }); s.put(); };
  const most = () => Math.max(0, page.scrollHeight - el.clientHeight), put = (to) => { y = clamp(to, 0, most()); page.style.transform = `translateY(${-y.toFixed(1)}px)`; };

  // One of them, closer. Another touch and it goes back.
  function look(id) {
    const g = ui.who.growth, w = Math.min(el.clientWidth - 24, 430), card = new Card(ui, { id, tier: g.cards.get(id), n: g.held(CARDS[id].of), more: 0 }, { w, h: Math.min(w / 1.5, 250), live: false }); ui.sound('page_touch', { gain: 0.35, rate: 1.3 });
    const over = make('div', 'near'); over.append(card.el); el.append(over); card.el.style.left = `${(el.clientWidth - card.w) / 2}px`; card.el.style.top = `${(el.clientHeight - card.h) / 2}px`; near = { over, card }; clock.run(0.18, (k) => { over.style.opacity = k; });
  }
  const back = () => { const { over } = near; near = null; clock.run(0.14, (k) => { over.style.opacity = 1 - k; }).then(() => over.remove()); };

  el.addEventListener('pointerdown', (e) => { if (e.isPrimary === false) return; e.stopPropagation(); drag = { y: e.clientY, from: y, last: e.clientY, far: 0, id: e.target.closest?.('.small')?.dataset.id }; v = 0; try { el.setPointerCapture(e.pointerId); } catch { /* gone */ } });
  el.addEventListener('pointermove', (e) => { if (!drag || near) return; drag.far = Math.max(drag.far, Math.abs(e.clientY - drag.y)); if (drag.far > 6) put(drag.from + drag.y - e.clientY); v = v * 0.5 + (drag.last - e.clientY) * 0.5; drag.last = e.clientY; });
  el.addEventListener('pointerup', () => { const d = drag; drag = null; if (!d) return; if (near) back(); else if (d.far <= 6) { v = 0; if (d.id) look(d.id); } }); el.addEventListener('pointercancel', () => { drag = null; });
  stop = clock.add((dt) => { if (!el.isConnected) return false; near?.card.glow(clock.t); if (!drag && Math.abs(v) > 0.1) { put(y + v * dt * 60); v *= Math.exp(-dt * 4.5); } });
  refresh(); return { el, refresh, remove() { stop(); el.remove(); } };
}
