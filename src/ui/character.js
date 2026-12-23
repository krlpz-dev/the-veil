import { Word } from './word.js';
import { hash } from './press.js';
import { ROMAN } from './card.js';
import { closer } from './closer.js';
import { copy, engraving } from './fine.js';
import { CARDS, STEPS } from '../data/cards.js';
import { SKILLS } from '../data/skills.js';

// What he has become, as a sky: his level in the middle, a branch for each skill, and a star for each of his cards. A branch is brighter when its cards do something together.
//
//   const page = character(ui, host)     fills host, which has a width and a height. A touch on a star, or on a skill, brings it closer.
//   page.refresh()                       something has changed.   page.near, page.back()   what is closer, and putting it back.   page.remove()
const TEAL = '#8ba497', DIM = '#5d746b', DARK = '#263734', BONE = '#d9d0b8', CORE = 50, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, put = (e, x, y, w, h = w) => { Object.assign(e.style, { left: `${x - w / 2}px`, top: `${y - h / 2}px`, width: `${w}px`, height: `${h}px` }); return e; };

export function character(ui, host) {
  const { texts } = ui, L = texts.LEVEL, el = make('div', 'who'), sky = make('div', 'sky'); el.append(sky); host.append(el); let near = null, turn = 0;

  const refresh = () => {
    const { growth: g } = ui.who, W = host.clientWidth || ui.vw, H = host.clientHeight || ui.vh, mine = ++turn; sky.replaceChildren(); let lines = '';
    const kx = clamp(W / 390, 0.8, 1.25), ky = clamp((H - 50) / 660, 0.6, 1.15), k = Math.min(kx, ky), cx = W / 2, cy = (H - 26) / 2, core = CORE * k; for (let i = 0; i < 130; i++) lines += `<circle cx="${(hash(i, 1, 9) * W).toFixed(1)}" cy="${(hash(i, 2, 9) * H).toFixed(1)}" r="${[0.6, 0.8, 1.2][i % 3]}" fill="${TEAL}" opacity="${(0.15 + 0.5 * hash(i, 3, 9)).toFixed(2)}"/>`;
    SKILLS.forEach((p, i) => {
      const side = i % 3 === 0 ? 0 : i < 3 ? 1 : -1, down = i === 0 || i === 1 || i === 5 ? -1 : 1, dx = side * 152 * kx, dy = down * (side ? 150 : 236) * ky, far = Math.hypot(dx, dy), ux = dx / far, uy = dy / far, set = g.set(p), held = g.held(p), cards = [...g.cards].filter(([id]) => CARDS[id].of === p), next = STEPS.find((n) => n > held) || held, empty = clamp(next - held, 0, 5);
      const a = core + 4, b = far, n = Math.max(3, cards.length), twin = cards.length > 3, rows = twin ? Math.ceil(cards.length / 2) : 3, gap = (b - a) / rows, r = twin ? Math.min(23 * k, gap * 0.52, 23) : Math.min(25 * k, gap * 0.47), bright = [DARK, DIM, BONE][Math.min(2, set)];
      lines += `<path d="M${cx + ux * a} ${cy + uy * a}L${cx + dx} ${cy + dy}" stroke="${set ? bright : '#3b524d'}" stroke-width="${1 + set * 0.6}"/>`;
      cards.forEach(([id, tier], j) => {
        const d = a + gap * ((twin ? j >> 1 : j) + 0.5), off = twin ? (j % 2 ? 1 : -1) * r * 1.06 : 0, x = cx + ux * d - uy * off, y = cy + uy * d + ux * off, s = put(make('button', 'star' + (CARDS[id].rare === 2 ? ' rare' : '')), x, y, r * 2); s.type = 'button'; s.dataset.id = id; s.setAttribute('aria-label', `${texts.CARDS[id].name} ${ROMAN[tier]}`); const disc = make('i'); s.append(disc);
        if (tier > 1) { const o = new Word(ROMAN[tier], { face: 'small', size: 21, worn: 0.1 }); o.set(1, 1.3); s.append(o.el); } ui.tap(s, () => look(id, disc), { sound: 'page_touch' }); s.onlit = (on) => { s.style.filter = on ? 'brightness(1.5)' : ''; }; sky.append(s); engraving(ui, CARDS[id].art).then((c) => { if (turn === mine) disc.append(copy(c, r * 2 + 10, 999)); });
      });
      if (!twin) for (let j = cards.length, e = 0; j < n && e < empty; j++, e++) { const d = a + gap * (j + 0.5); lines += `<circle cx="${cx + ux * d}" cy="${cy + uy * d}" r="4" fill="#0c0f0f" stroke="${DIM}"/>`; }
      // Its name, how far he has come in it, and how close the next rank is.
      const name = new Word(texts.PATHS[p].name, { face: 'small', size: W < 340 ? 21 : 26, seed: p.length, worn: 0.25 }), b_ = make('button', 'skill3'), rank = make('span', '', String(g.n[p])), bar = make('em'), full = make('i'); name.set(1, 1.1); full.style.width = `${(clamp(g.along(p)) * 100).toFixed(0)}%`; bar.append(full); b_.type = 'button'; b_.dataset.skill = p; b_.setAttribute('aria-label', `${texts.PATHS[p].name} ${g.n[p]}`); b_.append(name.el, rank, bar); b_.onlit = (on) => name.set(1, on ? 1.7 : 1.1);
      const w = 124 * kx, tx = side ? clamp(cx + side * 134 * kx, w / 2 + 2, W - w / 2 - 2) : cx, ty = cy + dy + down * 36; put(b_, tx, ty, w, 64); ui.tap(b_, () => about(p), { sound: 'page_touch' }); sky.append(b_);
    });
    const round = 2 * Math.PI * core; lines += `<circle cx="${cx}" cy="${cy}" r="${core}" fill="#0c0f0f" stroke="${DARK}" stroke-width="4"/><circle cx="${cx}" cy="${cy}" r="${core}" fill="none" stroke="${BONE}" stroke-width="4" stroke-dasharray="${(clamp(g.full) * round).toFixed(1)} 999" transform="rotate(-90 ${cx} ${cy})"/>`;
    const svg = document.createElement('div'); svg.className = 'lines'; svg.innerHTML = `<svg width="${W}" height="${H}">${lines}</svg>`; sky.prepend(svg);
    const mid = put(make('div', 'core'), cx, cy, core * 2), [word, num] = texts.fill(L.level, { n: '|' }).split('|')[0].trim() ? [texts.fill(L.level, { n: '' }).trim(), String(g.level + 1)] : ['', String(g.level + 1)], t = new Word(word, { face: 'small', size: 24, seed: 3, worn: 0.3 }), v = new Word(num, { face: 'big', size: 43, seed: g.level + 4, worn: 0.2 }); t.set(1, 0.8); v.set(1, 1.2); mid.append(t.el, v.el); sky.append(mid);
    sky.append(make('p', 'touch', g.cards.size ? L.touch : L.none));
  };
  const box = (e) => { const r = e.getBoundingClientRect(), o = el.getBoundingClientRect(); return { x: r.left - o.left, y: r.top - o.top, w: r.width, h: r.height }; }, open = (o) => { near = closer(ui, el, { ...o, back: () => { near = null; } }); };
  // One card, large, with what it does and what it does with the others of its skill.
  async function look(id, disc) {
    if (near) return; const from = box(disc), g = ui.who.growth, c = CARDS[id], t = texts.CARDS[id], tier = g.cards.get(id), art = copy(await engraving(ui, c.art), 100, 100); if (near || !el.isConnected) return;
    open({ art, from, name: t.name + (tier > 1 ? ' ' + ROMAN[tier] : ''), lines: [[texts.PATHS[c.of].name, 'note'], [t.effects[tier - 1], 'effect'], [c.cool ? texts.fill(L.every, { n: c.cool[tier - 1] }) : '', 'note']] });
  }
  // One skill: where it comes from, what it gives, and what three and five of its cards do together. What he has is lit.
  function about(p) {
    if (near) return; const g = ui.who.growth, t = texts.PATHS[p], set = g.set(p), list = make('div', 'sets'); STEPS.forEach((n, i) => { const o = make('p', set === i + 1 ? 'on' : ''); o.append(make('b', '', texts.fill(L.set, { n, skill: t.name })), make('span', '', texts.SETS[p][i])); list.append(o); });
    open({ name: `${t.name} ${g.n[p]}`, lines: [[t.line, ''], [t.effect, 'effect']], others: list });
  }
  refresh(); return { el, refresh, get near() { return near; }, back() { near?.shut(); }, remove() { el.remove(); } };
}
