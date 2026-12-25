import { copy, picture } from './fine.js';
import { nails } from './nails.js';
import { Word } from './word.js';
import { wordsOf } from './stuff.js';
import { LIT } from '../data/spells.js';

// His magic: the three spells he can hold, one under the other, each with what it does and how long it needs before it answers again. A thin line fills up while it does.
// The one that is lit is the one two touches of the right thumb call: a touch on another lights that one. Under them the black bones he carries: a touch, and one of them comes closer.
//
//   const page = spells(ui, host, look)     fills host, which has a width and a height.   look(thing, el): shows it closer   page.again(): what he carries has changed   page.remove()
const PLACES = ['spell0', 'spell1', 'spell2'], clamp = (v) => Math.min(1, Math.max(0, v));
const make = (tag, cls, css = '') => { const e = document.createElement(tag); if (cls) e.className = cls; e.style.cssText = css; return e; }, say = (tag, text) => { const e = make(tag); e.textContent = text; return e; };

export function spells(ui, host, look) {
  const { texts, clock, who } = ui, { magic, things } = who, M = texts.MAGIC, { flat } = ui, el = make('div', 'who'), W = host.clientWidth || ui.vw, H = host.clientHeight || ui.vh, tight = H < 580, wide = flat ? W * 0.62 : W, high = flat ? H / 3 : Math.min(150, (H - (tight ? 128 : 150)) / 3), side = Math.min(high - 14, flat ? 96 : 118); let rows = [], news = 0;
  el.classList.toggle('tight', tight); host.append(el);

  function row(p, i) {
    const t = things.get(p), r = make(t ? 'button' : 'div', 'spell3', `position:absolute;left:0;top:${i * high}px;width:${wide}px;height:${high}px`), s = make('div', 'slot' + (t ? '' : ' bare'), `width:${side}px;height:${side}px`), told = make('div', 'does4'); r.append(s, told); el.append(r); r.dataset.place = p; if (!t) { told.append(say('p', M.place)); return { r, s, t: null }; }
    const w = wordsOf(texts, t), name = new Word(w.name, { face: 'small', left: true, size: tight ? 26 : 30, seed: w.name.length + 2, width: wide - side - 48, worn: 0.25 }), turns = make('div', 'turns'), line = make('em'), full = make('i'), n = Math.round(magic.whole(t.id)); name.set(1, 1.15); told.append(name.el, say('p', w.effect)); const nail = nails(ui, t, { word: false }).el; s.append(nail); things.fresh.delete(t);
    if (t.id !== LIT) { line.append(full); turns.append(say('span', texts.fill(M.recharge, { n })), line); told.append(turns); }
    r.type = 'button'; r.setAttribute('aria-label', w.name); ui.tap(r, () => { magic.prefers(t); lights(); ui.buzz(6); }, { sound: 'page_touch' }); const mine = news; picture(ui, t).then((a) => { if (mine === news) s.append(copy(a, side - 12, side - 12)); }); return { r, s, t, full };
  }
  // Which of them the thumb calls.
  function lights() { const one = magic.first; for (const o of rows) { o.s.classList.toggle('on', !!o.t && o.t === one); if (o.t) o.r.setAttribute('aria-pressed', o.t === one); } }
  function again() {
    news++; el.replaceChildren(); rows = PLACES.map(row); lights(); const mine = news, bones = things.inBag.filter((t) => t.kind === 'bone'), under = make('div', 'bones3', flat ? `left:${wide}px;width:${W - wide}px;top:8px` : `left:0;width:${W}px;top:${high * 3 + (tight ? 4 : 12)}px`); if (magic.known.some((t) => t.id !== LIT)) under.append(say('p', M.thumb));
    if (bones.length) {
      const list = make('div'), room = (flat ? W - wide : W) - 32, b = Math.min(flat ? 58 : tight ? 44 : 56, flat ? 58 : (room - 8 * (bones.length - 1)) / bones.length); under.append(say('p', M.bones), list);
      for (const t of bones) { const k = make('button', 'slot', `width:${b}px;height:${b}px`); k.type = 'button'; k.dataset.bone = t.id; k.setAttribute('aria-label', wordsOf(texts, t).name); ui.tap(k, () => look(t, k), { sound: 'ui_tick' }); picture(ui, t).then((a) => { if (mine === news) k.append(copy(a, b - 8, b - 8), nails(ui, t, { word: false }).el); }); list.append(k); }
    }
    el.append(under);
  }
  again(); const stop = clock.add(() => { if (!el.isConnected) return false; for (const o of rows) if (o.full) { const v = `${(clamp(1 - magic.left(o.t)) * 100).toFixed(0)}%`; if (o.v !== v) o.full.style.width = o.v = v; } });
  return { el, again, remove() { stop(); el.remove(); } };
}
