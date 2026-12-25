import { FULL, GRACES, MORE, MOST, STEP, asks, costs, left, roof, weighs } from '../data/graces.js';
import { OATHS } from '../data/oaths.js';
import { plate } from './closer.js';
import { seal } from './oaths.js';
import { COLD, Sheet, grid, image, level, tones } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';

// Before a life, once he has chosen who gets up: the White Lady stands there, with the light he has brought her. He touches what he asks of her. Each grace fills the gauge, and every fifth of it wants one of the seals that lie under it: he has to swear before he can leave.
//
//   host: over the first screen, for the life that will come next. He can go back then, and nothing goes out: it is not yet time to leave.   had: what he had asked for already
//   await ui.wishes({ bank, oaths, all, host, had })      -> { graces, sworn }, or null when the screen was closed.   bank: how much light she holds.   oaths: what he can swear, none at first.   all: [{ id, open, near: [v, n] }]
//   limit(): with others, { n, sure, seat }: how much the one who has begun this life asks for. Nobody takes more, and nobody leaves before he is sure. It moves while he chooses.   leads: he is that one.   told(n): how much he asks for now
//   Upright: she is above, the graces under her in rows of four. On its side: she stands on the left.
const COMES = 0.9, EACH = 0.045, GOES = 0.7, SHARE = { shut: 0.2, dear: 0.36, free: 0.72, had: 1.08 }, DULL = 0.8, SWORN = 1.4;          // seconds; how much light falls on what she has not opened, on what costs too much, on what he can have, on what he has; on a seal
const HER = [0.12, 0.02, 0.76, 0.98], clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t), make = (cls, css = '') => { const e = document.createElement('div'); e.className = cls; e.style.cssText = css; return e; };

// A picture that takes more or less light, printed again only when that changes. fade: how much of its foot goes into the night.
function print(img, w, h, from, fade = 0) {
  const s = new Sheet(w, h), t = img ? tones(img, w, h, ...from, 0.6) : new Uint8ClampedArray(w * h); let was = -1;
  return { el: s.canvas, set(k) { k = Math.round(k * 24) / 24; if (k === was) return; was = k; for (let y = 0, i = 0; y < h; y++) { const f = fade ? k * soft(clamp((h - 1 - y) / (h * fade))) : k; for (let x = 0; x < w; x++, i++) s.px[i] = COLD[level(x, y, Math.min(255, t[i] * f) | 0)] || 0; } s.put(); } };
}

export async function graces(ui, { bank, oaths, all, host = null, had = null, limit = () => null, leads = false, told = null }) {
  const el = host ? make('screen graces black ahead6') : ui.open('graces', 'black'), taken = new Set(had?.graces), sworn = new Set(had?.sworn); let gone = false, how = 'again', turned = false; el.onclose = () => { gone = true; }; if (host) { host.append(el); for (const k of ['ok', 'no', 'left', 'right', 'up', 'down']) (host.keys ||= {})[k] = () => el.keys?.[k]?.(); host.refit = () => el.refit?.(); } await ui.fonts; if (gone || !el.isConnected) return null;
  while (how === 'again') { how = await stands(ui, el, { bank, oaths, all, taken, sworn, turned, ahead: !!host, limit, leads, told, gone: () => gone || !el.isConnected }); turned = true; } if (host) el.remove(); else if (ui.screen === el) ui.close(el); return how && how !== 'back' && { graces: [...taken], sworn: [...sworn] };
}

async function stands(ui, el, { bank, oaths, all, taken, sworn, turned, ahead, limit, leads, told, gone }) {
  const { clock, texts, flat, safe } = ui, T = texts.GRACES, tight = ui.vh < 760, word = oaths.length > 0, page = make('', 'position:absolute;inset:0'), ids = () => [...taken], d = grid.dot; el.append(page);
  // ---- where everything is
  const x0 = flat ? safe.l + Math.round(ui.vw * 0.25) : 0, W = Math.min(ui.vw - x0 - safe.r - 24, flat ? 760 : 440), X = x0 + (ui.vw - x0 - safe.r - W) / 2 + (flat ? safe.r / 2 : 0), cols = flat ? 6 : 4, rows = Math.ceil(all.length / cols), gap = flat ? 8 : tight ? 7 : 9, cw = (W - gap * (cols - 1)) / cols;
  const pw = ahead ? 262 : 176, low = safe.b + (flat ? 10 : tight ? 10 : 24), press = 52, gaugeH = word ? (flat ? 58 : tight ? 62 : 74) : 0, tells = flat ? 26 : 30, says = flat ? 58 : tight ? 88 : 100, top = safe.t + (flat ? 12 : 8), under = low + (flat ? Math.max(press, gaugeH) : press + (tight ? 6 : 14) + gaugeH) + tells + says;
  const most = flat ? (ui.vh - top - under - gap * (rows - 1)) / rows : Math.min(cw * 1.16, (ui.vh * (tight ? 0.52 : 0.46) - gap * (rows - 1)) / rows), ch = Math.max(64, Math.min(cw * 1.16, most)), y0 = flat ? top + Math.max(0, (ui.vh - top - under - ch * rows - gap * (rows - 1)) / 2) : ui.vh - under - ch * rows - gap * (rows - 1), pic = Math.min(cw - 6, ch - 22);
  // ---- the White Lady
  const [her, ...pics] = await Promise.all([image(`${ui.base}ui/scene_dame_lueur.webp`), ...all.map((o) => image(`${ui.base}ui/book/${GRACES[o.id].art}.webp`))]); if (gone()) return null;
  const hw = flat ? x0 - safe.l : Math.min(ui.vw, 470), hh = flat ? ui.vh : Math.min(y0 + 26, hw * 1.7), k = her ? Math.max(hw / (her.width * HER[2]), 0.001) : 1, sh = her ? Math.min(her.height * (1 - HER[1]), hh / k) : 1, lady = print(her, Math.round(hw / d), Math.round(hh / d), her ? [her.width * HER[0], her.height * HER[1], her.width * HER[2], sh] : [0, 0, 1, 1], flat ? 0.25 : 0.42);
  lady.el.classList.add('at'); lady.el.style.left = `${flat ? safe.l : (ui.vw - hw) / 2}px`; lady.el.style.top = `${flat ? 0 : Math.max(0, y0 + 26 - hh)}px`; page.append(lady.el);
  const purse = new Word(texts.fill(bank === 1 ? T.glow1 : T.glow, { n: bank }), { face: 'small', size: flat ? 30 : tight ? 32 : 38, seed: 7, width: flat ? hw + 30 : 300, worn: 0.2 }); purse.el.classList.add('at'); purse.sheet.canvas.style.margin = '0 auto'; purse.el.style.cssText = `left:${flat ? safe.l : 0}px;width:${flat ? hw : ui.vw}px;text-align:center;pointer-events:none;${flat ? `bottom:${low + 4}px` : `top:${y0 - (tight ? 42 : 54)}px`}`; page.append(purse.el);
  // ---- what one can ask for
  const cells = all.map((o, i) => {
    const g = GRACES[o.id], b = document.createElement('button'), c = i % cols, r = Math.floor(i / cols), n = Math.round(pic / d), p = print(pics[i], n, n, pics[i] ? [0, 40, 320, 320] : [0, 0, 1, 1]), price = make('price'); b.type = 'button'; b.className = 'grace'; b.style.cssText = `left:${X + c * (cw + gap)}px;top:${y0 + r * (ch + gap)}px;width:${cw}px;height:${ch}px`;
    price.textContent = o.open ? String(g.price) : ''; b.append(p.el, price); page.append(b); const q = { ...o, g, b, p, v: 0, on: false }; b.onlit = (on) => { q.on = on; }; ui.tap(b, () => touches(q), { sound: null }); return q;
  });
  // ---- what it says of the one he has touched last
  const about = make('about', `left:${X}px;width:${W}px;height:${says}px;top:${y0 + ch * rows + gap * (rows - 1) + (flat ? 6 : 10)}px`); page.append(about); let shown = null;
  const tell = (name, line, red = '') => { const w = name && new Word(name, { face: 'small', size: flat || tight ? 25 : 29, width: W, seed: name.length + 2, worn: 0.2 }).set(1, 1.15), s = new Say(line, red ? 'red' : ''); if (w) w.sheet.canvas.style.margin = '0 auto'; about.replaceChildren(...(w ? [w.el] : []), s.el); s.set(1); shown = s; };
  // ---- the gauge, and the seals under it
  const line = make('gauge5', `left:${X}px;width:${flat ? W - pw - 14 : W}px;bottom:${flat ? low + 44 : low + press + (tight ? 6 : 14) + gaugeH - 8}px`), full = make('fill'), says2 = make('needs', `left:${X}px;width:${flat ? W - pw - 14 : W}px;bottom:${low + (flat ? Math.max(press, gaugeH) : press + (tight ? 6 : 14) + gaugeH) + 2}px;height:${tells}px`); line.append(full); page.append(says2); let seals = [];
  if (word) {
    page.append(line); for (let i = 1; i <= FULL; i++) { const n = make('notch', `left:${(i / FULL) * 100}%`); line.append(n); }
    const L = parseFloat(line.style.width), one = L / oaths.length, size = Math.min(one - 6, gaugeH - 16); seals = await Promise.all(oaths.map(async (id, i) => {
      const b = document.createElement('button'), s = await seal(ui, id, size); b.type = 'button'; b.className = 'seal5'; b.style.cssText = `left:${X + i * one}px;width:${one}px;height:${gaugeH}px;bottom:${flat ? low - 8 : low + press + (tight ? 6 : 14) - 4}px`; b.append(s.el); const q = { id, b, s, v: 0, on: false }; b.onlit = (on) => { q.on = on; }; ui.tap(b, () => swears(q), { sound: null }); return q;
    })); if (gone()) return null; page.append(...seals.map((q) => q.b));
  }
  // ---- what he can still do
  const points = () => costs(ids()), wants = () => Math.max(0, asks(points()) - weighs([...sworn])), pays = () => bank - points(), over = () => Math.max(0, points() - (limit()?.n ?? MOST)), name = () => texts.PARTY.seats[limit().seat], ready = () => !wants() && !over() && limit()?.sure !== false; let need = null, was2 = '';
  const most2 = make('cap'); line.append(most2);          // as far as he can go, on the gauge
  const refresh = () => {
    const n = points(), w = wants(), c = limit(), o = over(); told?.(n); most2.style.display = c ? '' : 'none'; if (c) most2.style.left = `${clamp(c.n / MOST) * 100}%`; full.style.width = `${clamp(n / MOST) * 100}%`; line.style.setProperty('--on', n > 0 ? 1 : 0); line.querySelectorAll('.notch').forEach((e, i) => e.classList.toggle('on', n >= (i + 1) * STEP)); page.classList.toggle('owes', w > 0 || o > 0);
    const s = o ? texts.fill(T.over, { n: o }) : c && !c.sure ? texts.fill(c.n ? T.mulls_n : T.mulls, { who: name(), n: c.n }) : w ? texts.fill(w > 1 ? T.asks_n : T.asks, { n: w }) : c ? texts.fill(c.n ? T.limit : T.none, { who: name(), n: c.n }) : weighs([...sworn]) ? texts.fill(T.gain, { n: Math.round(weighs([...sworn]) * MORE * 100) }) : ''; if (s !== need) { need = s; const p = new Say(s, 'gothic', { size: 21 }); says2.replaceChildren(p.el); p.set(1); }
    const sum = texts.fill(pays() === 1 ? T.glow1 : T.glow, { n: pays() }); if (sum !== purse.text) { purse.text = sum; purse.build(); } for (const c of cells) { c.b.setAttribute('aria-pressed', String(taken.has(c.id))); c.b.setAttribute('aria-label', `${T[c.id].name}. ${T[c.id].line} ${c.open ? c.g.price : ''}`); c.b.classList.toggle('had', taken.has(c.id)); } for (const q of seals) { q.b.setAttribute('aria-pressed', String(sworn.has(q.id))); q.b.setAttribute('aria-label', `${texts.OATHS[q.id].name}. ${texts.OATHS[q.id].line}`); } leave.classList.toggle('off', !ready());
  };
  const no = (name, text) => { tell(name, text, 'red'); ui.sound('ui_tick', { gain: 0.4, rate: 0.5 }); ui.buzz(8); };
  function touches(c) {
    if (out) return; const t = T[c.id]; if (!c.open) { no(t.name, texts.fill(T.waits, { what: T.opens[c.id] }) + (c.near[1] > 1 ? `, ${Math.floor(c.near[0])} / ${c.near[1]}` : '')); return; }
    if (taken.has(c.id)) { taken.delete(c.id); tell(t.name, t.line); ui.sound('ui_tick', { gain: 0.5, rate: 0.6 }); ui.buzz(8); refresh(); return; }
    if (c.g.price > pays()) { no(t.name, `${t.line} ${texts.fill(T.dear, { n: c.g.price - pays() })}`); return; } if (c.g.against && sworn.has(c.g.against)) { no(t.name, T.clash); return; }
    if (limit() && points() + c.g.price > limit().n) { no(t.name, texts.fill(T.beyond, { who: name() })); return; }
    if (points() + c.g.price > roof(oaths, [...ids(), c.id])) { no(t.name, word ? T.full : T.roof); return; }
    taken.add(c.id); tell(t.name, t.line); ui.sound('ui_confirm', { gain: 0.45, rate: 0.85 }); ui.audio?.play?.('light_in', { gain: 0.16, rate: 1.1 }); ui.buzz([10, 24, 16]); refresh();
  }
  function swears(q) {
    if (out) return; const t = texts.OATHS[q.id]; if (sworn.has(q.id)) { sworn.delete(q.id); tell(t.name, t.line); ui.sound('ui_tick', { gain: 0.5, rate: 0.6 }); ui.buzz(8); refresh(); return; }
    if (!left(oaths, ids()).includes(q.id)) { no(t.name, texts.fill(T.against, { name: T[ids().find((g) => GRACES[g].against === q.id)].name })); return; }
    sworn.add(q.id); tell(t.name, t.line); ui.sound('ui_confirm', { gain: 0.5, rate: 0.7 }); ui.buzz([14, 30, 22]); refresh();
  }
  let answer, out = false; const done = new Promise((ok) => { answer = ok; }), was = el.onclose; el.onclose = () => { was?.(); answer(null); };
  const leave = plate(ui, ahead ? texts.PERSONA.keep : T.leave, () => { if (out) return; if (!ready()) { ui.sound('ui_tick', { gain: 0.4, rate: 0.5 }); ui.buzz(8); if (wants()) for (const q of seals) if (!sworn.has(q.id)) q.v = Math.max(q.v, 1.1); return; } answer('goes'); }, { how: 'goes', main: true, wide: ahead ? (flat ? 126 : Math.min(168, (W - 10) / 2)) : flat ? 176 : Math.min(230, W), size: ahead ? 28 : 30 }), foot = make('ways3', flat ? `left:auto;right:${ui.vw - X - W}px;bottom:${low}px` : `bottom:${low}px`); if (ahead) foot.append(plate(ui, texts.DAILY.back, () => { if (!out) answer('back'); }, { how: 'back', wide: flat ? 126 : Math.min(168, (W - 10) / 2) })); foot.append(leave); page.append(foot);
  tell(null, bank > 0 || word ? (ahead ? T.ahead : leads ? T.leads : T.touch) : T.first); refresh();
  // ---- the light comes up on her, and goes from one to the next
  let t = turned ? 9 : 0, at = -1; if (!turned) { ui.audio?.stuff?.('halo', { dur: 3.4, gain: 0.16, rate: 0.7 }); ui.audio?.play?.('light_in', { gain: 0.3, rate: 0.6 }); }
  const stop = clock.add((dt) => {
    if (!page.isConnected) return false; t += dt; if (!out) { const c = limit(), k2 = c ? `${c.n}${c.sure}` : ''; if (k2 !== was2) { was2 = k2; refresh(); } } const k = ui.still ? 1 : soft(clamp(t / COMES)); if (!out) { lady.set(0.86 * k + 0.03 * Math.sin(t * 1.3)); purse.set(k, 1.2); about.style.opacity = says2.style.opacity = foot.style.opacity = line.style.opacity = clamp((t - 0.5) / 0.4); }
    cells.forEach((c, i) => { const to = (taken.has(c.id) ? SHARE.had : !c.open ? SHARE.shut : c.g.price > pays() || (limit() && points() + c.g.price > limit().n) ? SHARE.dear : SHARE.free) + (c.on || at === i ? 0.2 : 0), a = out ? 0 : soft(clamp((t - 0.35 - i * EACH) / 0.35)); c.v += (to * a - c.v) * (ui.still ? 1 : Math.min(1, dt * 9)); c.p.set(c.v); c.b.style.setProperty('--k', a.toFixed(2)); });
    for (const q of seals) { const to = out ? 0 : (sworn.has(q.id) ? SWORN : DULL) + (q.on ? 0.25 : 0); q.v += (to * clamp((t - 0.6) / 0.4) - q.v) * (ui.still ? 1 : Math.min(1, dt * 9)); q.s.set(q.v); }
  });
  const go = (n) => { at = (at + n + cells.length) % cells.length; tell(T[cells[at].id].name, T[cells[at].id].line); }; el.keys = { left: () => go(-1), right: () => go(1), up: () => go(-cols), down: () => go(cols), ok: () => (at >= 0 ? touches(cells[at]) : leave.click()), no: () => { if (ahead && !out) answer('back'); at = -1; } }; el.refit = () => { if (!out) answer('again'); };
  const how = await done; el.keys = null; el.onclose = was; if (how !== 'goes' || ahead) { if (how !== 'again') { ui.sound(how === 'goes' ? 'ui_confirm' : 'ui_tick', { gain: 0.5 }); page.style.pointerEvents = 'none'; out = true; await clock.run(ui.still ? 0.02 : 0.25, (k) => { el.style.opacity = 1 - k; }); } stop(); page.remove(); return how; }
  // What he has not asked for goes out first, and she goes last.
  out = true; el.refit = null; page.style.pointerEvents = 'none'; ui.sound('ui_confirm', { gain: 0.6 }); ui.buzz([10, 40, 22]); ui.audio?.play?.('light_out', { gain: 0.4, rate: 0.7 });
  await clock.run(ui.still ? 0.05 : GOES, (v) => { const e = soft(v); lady.set(0.86 + 0.5 * Math.sin(Math.PI * Math.min(1, v * 1.2)) * (1 - e) - 0.86 * soft(clamp(v * 1.6 - 0.6))); purse.set(1 - e); about.style.opacity = says2.style.opacity = foot.style.opacity = line.style.opacity = 1 - e; }); stop(); return how;
}
