import { Word } from './word.js';
import { Sign } from './signs.js';
import { grid } from './press.js';
import { SKILLS } from '../data/skills.js';

// How far he has come: his level, then each of the six skills: a thin line goes from its name to its rank, lit as far as he has come towards the next one, and what it changes for him is said on one line. Beside his level, a bird and a number once he has some luck. Nothing has a frame here.
//
//   const page = attributes(ui, host)     fills host, which has a width and a height.   page.remove()
const ART = { strength: 'arm', dexterity: 'hand', breath: 'wind', endurance: 'shield', stealth: 'hood', void: 'swirl' };
const make = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text) e.textContent = text; return e; }, clamp = (v) => Math.min(1, Math.max(0, v)), bar = (k) => { const b = make('em'), i = make('i'); i.style.width = `${(clamp(k) * 100).toFixed(0)}%`; b.append(i); return b; };

export function attributes(ui, host) {
  const { texts, clock } = ui, { growth: g } = ui.who, el = make('div', 'who'), H = host.clientHeight || ui.vh, tight = H < 580, two = ui.flat, W = host.clientWidth || ui.vw, top = make('div', 'top3'), high = Math.min(tight ? 72 : 88, (H - (tight ? 58 : 84)) / (SKILLS.length / (two ? 2 : 1))), level = new Word(texts.fill(texts.LEVEL.level, { n: g.level + 1 }), { face: 'big', size: tight ? 34 : 43, seed: g.level + 4, worn: 0.25 }); level.set(1, 1.15); top.style.height = `${tight ? 58 : 84}px`; top.append(level.el, bar(g.full)); el.append(top);
  if (ui.who.luck > 0) { const luck = make('div', 'luck3'); luck.append(new Sign('bird', tight ? 21 : 27).set(1.4).canvas, make('b', '', String(ui.who.luck))); top.append(luck); }
  const rows = SKILLS.map((p, i) => {
    const r = make('div', 'skill3'), art = make('div', 'art3'), said = make('div', 'said3'), line = make('div', 'name3'), name = new Word(texts.PATHS[p].name, { face: 'small', left: true, size: tight ? 26 : 30, seed: p.length, worn: 0.25 }), side = tight ? 46 : 54; name.set(1, 1.15); r.style.height = `${high}px`; if (two) Object.assign(r.style, { position: 'absolute', width: `${W / 2 - 8}px`, left: `${i < 3 ? 0 : W / 2 + 8}px`, top: `${66 + (i % 3) * Math.min(96, (H - 66) / 3)}px` });          // on its side: three and three r.dataset.skill = p; art.style.width = `${side}px`; art.append(new Sign(ART[p], Math.round(side / grid.dot) - 2).set(1).canvas);
    line.append(name.el, bar(g.along(p)), make('b', '', String(g.n[p]))); said.append(line, make('p', '', texts.PATHS[p].effect)); r.append(art, said); el.append(r); return r;
  });
  el.classList.toggle('tight', tight); host.append(el); if (!ui.still) rows.forEach((r, i) => { r.style.opacity = 0; clock.run(0.22, (k) => { r.style.opacity = k; r.style.transform = `translateX(${(1 - ui.ease.out(k)) * 14}px)`; }, { delay: i * 0.035 }); }); return { el, remove() { el.remove(); } };
}
