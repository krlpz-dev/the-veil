import { Effigy, carves } from './effigy.js';
import { plate } from './closer.js';
import { seal, vows } from './oaths.js';
import { grid } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';

// Before a life: up to three of them sleep in the dark, carved like the dead on their tombs. A pale light goes from one to the next. One is touched, the two others go back into the night, and he gets up.
//
//   await ui.sleepers([{ id, at }], { oaths })      -> { id, sworn }. at: what he has on and in his hands (effigy.js). null: the screen was closed
//   oaths: what he can swear before he leaves, none at first. An iron plate then leads to it (oaths.js), and what he has sworn lies beside it
//   Upright: one under the other, each beside his words. On its side: next to one another, from head to foot.
const COMES = 0.7, EACH = 0.32, WAITS = 0.35, GOES = 0.5, SEEN = 0.85, OUT = 0.6, REST = 0.94, LIT = 1.5;          // seconds: one of them comes out of the dark, from one to the next, before a finger counts, the others go, he is seen alone, he goes too. And how much light
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t);

export async function sleepers(ui, list, { oaths = [] } = {}) {
  const { audio } = ui, el = ui.open('sleepers', 'black'); let gone = false; el.onclose = () => { gone = true; }; await ui.fonts; if (gone) return null;
  const sworn = new Set(); let id = 'again', turned = false; while (id === 'again') { id = await lies(ui, el, list, turned, () => gone, oaths, sworn); turned = true; } if (ui.screen === el) ui.close(el); audio?.duck?.(0, 0.6); return id && { id, sworn: [...sworn] };
}

async function lies(ui, el, list, turned, gone, oaths, sworn) {
  const { clock, texts, flat, safe } = ui, T = texts.SURVIVORS, n = list.length, tight = ui.vh < 700, head = flat ? 52 : tight ? 58 : 84, word = oaths.length > 0, foot = flat ? 10 : (tight ? 10 : 26) + (word ? 64 : 0), gap = flat ? 18 : tight ? 6 : 14, make = (tag, cls, css) => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };
  const W = Math.min(ui.vw - Math.max(safe.l, safe.r) * 2 - (flat ? 28 : 20), flat ? 1100 : 470), room = ui.vh - safe.t - safe.b - head - foot, w = flat ? Math.min(330, (W - gap * (n - 1)) / n) : W, h = flat ? Math.min(420, room) : Math.min(290, (room - gap * 2) / 3), high = flat ? h : h * n + gap * (n - 1), x0 = (ui.vw - (flat ? w * n + gap * (n - 1) : w)) / 2, y0 = safe.t + head + Math.max(0, (room - high) / 2);
  const aw = Math.round((flat ? Math.min(w * 0.46, h * 0.52) : Math.min(w * (tight && word ? 0.4 : 0.46), h * 0.86)) / grid.dot), ah = Math.round(h / grid.dot), page = make('div', '', 'position:absolute;inset:0'); el.append(page);
  const ask = new Word(T.ask, { face: 'small', size: tight ? 27 : 33, seed: 9, width: ui.vw - 30, worn: 0.3 }); ask.el.classList.add('at'); ask.el.style.cssText = `left:0;right:0;text-align:center;top:${flat ? safe.t + 12 : y0 - (tight ? 46 : 62)}px;pointer-events:none`; ask.sheet.canvas.style.margin = '0 auto'; page.append(ask.el); ask.set(0);

  const cut = []; for (const o of list) { cut.push(await carves(ui, o.at, aw, ah)); if (gone()) return null; }
  const all = list.map((o, i) => {
    const t = T[o.id], b = make('button', 'sleeper', `left:${x0 + (flat ? i * (w + gap) : 0)}px;top:${y0 + (flat ? 0 : i * (h + gap))}px;width:${w}px;height:${h}px`), man = new Effigy(...cut[i], { side: 1, foot: flat ? 0.94 : 0.8, seed: 3 + i }).light(0), left = man.css.w + (flat ? 4 : 10), box = make('div', 'words', `left:${left}px;right:4px`); b.type = 'button'; b.setAttribute('aria-label', [t.name + '.', t.gift, t.lack].filter(Boolean).join(' '));
    if (!flat && tight && word) box.classList.add('close'); const wide = w - left - 4, big = box.classList.contains('close') ? 23 : flat || tight ? 27 : 32, long = list.some((q) => T[q.id].name.length * big * 0.5 > wide), name = new Word(t.name, { face: 'small', left: true, size: long ? big - 6 : big, width: wide, seed: o.id.length + 3, worn: 0.25 }), says = [new Say(t.gift, 'gift'), ...(t.lack ? [new Say(t.lack, 'lack')] : [])]; box.append(name.el, ...says.map((s) => s.el)); b.append(man.el, box); page.append(b);
    return { id: o.id, b, man, name, says, box, k: 0, on: 0, to: 0 };
  });
  const paint = (o, k) => { o.man.light(k * (REST + (LIT - REST) * o.on)); o.name.set(clamp(k * 1.6 - 0.5), 1.05 + 0.45 * o.on); o.says.forEach((s, i) => { const v = clamp(k * 1.9 - 0.8 - i * 0.12); if (v !== s.was) { s.was = v; s.set(v); } }); };
  // The iron plate, and the seals of what he has sworn already.
  let door = null; if (word) {
    const O = texts.OATHS, box = make('div', flat ? 'swears flat' : 'swears', flat ? `right:${safe.r + 14}px;top:${safe.t + 4}px` : `left:0;right:0;top:${y0 + high + (tight ? 6 : 12)}px`), b = plate(ui, O.title, async () => { if (picked) return; page.style.opacity = 0.0; await vows(ui, el, oaths, sworn); if (page.isConnected) { page.style.opacity = ''; shows(); } }, { how: 'oaths', wide: flat ? 150 : 176, size: flat ? 24 : 27 }), had = make('div', 'had', ''); box.append(had, b); page.append(box);
    const shows = async () => { const l = await Promise.all([...sworn].map((id) => seal(ui, id, flat ? 34 : 40))); had.replaceChildren(...l.map((s) => s.set(1.25).el)); }; shows(); door = { box, set: (k) => { box.style.opacity = k; } };
  }
  let picked = null, answer; const done = new Promise((ok) => { answer = ok; }), was = el.onclose; el.onclose = () => { was?.(); answer(null); }; let t = 0;
  if (!turned) ui.audio?.stuff?.('halo', { dur: 3.4, gain: 0.12, rate: 0.55 });
  const stop = clock.add((dt) => {
    t += dt; if (picked) return; ask.set(turned ? 1 : clamp(t / 0.5), 1.05); door?.set(turned ? 1 : clamp((t - 1.2) / 0.5)); all.forEach((o, i) => { o.k = turned ? 1 : soft(clamp((t - 0.15 - i * EACH) / COMES)); o.on += (o.to - o.on) * Math.min(1, dt * 14); if (Math.abs(o.to - o.on) < 0.02) o.on = o.to; const pass = turned ? 0 : 0.35 * Math.sin(Math.PI * clamp((t - 0.35 - i * EACH) / 1.1)); const { on } = o; o.on = Math.max(on, pass); paint(o, o.k); o.on = on; });          // her light goes over each of them once
  });
  const pick = (o) => { if (picked) return; picked = o; answer(o.id); }; for (const o of all) { o.b.onlit = (on) => { o.to = on ? 1 : 0; }; ui.tap(o.b, () => pick(o), { sound: null, after: turned ? 0 : WAITS }); }
  let at = -1; const go = (d) => { at = (at + d + n) % n; all.forEach((o, i) => { o.to = i === at ? 1 : 0; }); }; el.keys = { left: () => go(-1), right: () => go(1), up: () => go(-1), down: () => go(1), ok: () => at >= 0 && pick(all[at]) }; el.refit = () => { if (!picked) answer('again'); };
  const how = await done; el.onclose = was; el.keys = null; if (how === null || how === 'again') { stop(); page.remove(); return how; }

  // The others go back into the night. He comes to the middle, alone in her light, and then there is only the night he wakes in.
  el.refit = null; page.style.pointerEvents = 'none'; ui.buzz([10, 40, 22]); ui.sound('ui_confirm', { gain: 0.5 }); ui.audio?.play?.('light_in', { gain: 0.5, rate: 0.8 });
  const o = picked, from = o.on, dx = ui.vw / 2 - (parseFloat(o.b.style.left) + o.man.css.w / 2), dy = ui.vh * 0.46 - (parseFloat(o.b.style.top) + h / 2), ks = all.map((q) => q.k), moves = (k, s) => { o.man.el.style.transform = `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px) scale(${s.toFixed(3)})`; };
  await clock.run(ui.still ? 0.05 : GOES, (k) => { const e = soft(k); all.forEach((q, i) => { if (q !== o) paint(q, ks[i] * (1 - e)); }); ask.set(1 - e); door?.set(1 - e); o.on = from + (1 - from) * e; o.man.light(REST + (LIT - REST) * o.on); o.says.forEach((s) => s.set(1 - e)); moves(e, 1 + 0.12 * e); o.name.set(1 - e, 1.5); });
  await clock.wait(ui.still ? 0.4 : SEEN); await clock.run(ui.still ? 0.05 : OUT, (k) => { o.man.light(LIT * (1 - k)); moves(1, 1.12 + 0.05 * k); }); stop(); return how;
}
