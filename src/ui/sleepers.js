import { broad } from './cut.js';
import { SURVIVORS } from '../data/survivors.js';
import { held } from '../data/graces.js';
import { level, ranks } from '../game/stigmata.js';
import { Avatar } from './avatar.js';
import { plate } from './closer.js';
import { face, waits } from './company.js';
import { Effigy, carves } from './effigy.js';
import { padlock } from './icons.js';
import { grid } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';

// Before a life: who gets up. All of them are there, a face in a ring each, and the one he looks at is above them, carved like the dead on their tombs, beside his words. Those who still sleep are a ring with nothing but the dark in it: a touch says what wakes them.
//
//   await ui.sleepers([{ id, at, up, near }], { last, profile })      -> { id }, or null: the screen was closed
//     at: what he has on and in his hands (effigy.js). up: he can be chosen. near: [so far, how much it takes], for those who cannot. last: the one he looks at first. profile: whose stigmata he can spend there, on the one he looks at (stigmata.js); without it, or before there are any, nothing is said of them
//     anew(): the same list again, once the whole game is bought: whoever had only waited for that is up (src/game/shop.js)
//   Upright: he and his words, the rings under them, and the plate. On its side: he and his words, the rings on the right and the plates under them.
const COMES = 0.6, FACE = 0.35, EACH = 0.04, WAITS = 0.35, TURNS = 0.24, GOES = 0.45, SEEN = 0.7, OUT = 0.6, PATIENT = 0.5, LIT = 1.2, ACROSS = 5;          // seconds: the first one comes out of the dark, a face, from one to the next, before a finger counts, another one takes his place, the rest goes, he is seen alone, he goes too, how long his words wait for him. How much light on him. How many rings in a row
const LATE = {}, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t), make = (cls, css = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };

export async function sleepers(ui, list, { last = null, profile = null, anew = null } = {}) {
  const { audio } = ui, el = ui.open('sleepers', 'black'); let gone = false; el.onclose = () => { gone = true; }; await ui.fonts; if (gone) return null;
  const at = { profile: profile && (held(profile) || list.some((o) => level(ranks(profile, o.id)))) ? profile : null, id: (list.find((o) => o.id === last && o.up) || list.find((o) => o.up)).id }; let how = 'again', turned = false; while (how === 'again') { how = await lies(ui, el, list, at, turned, () => gone, anew); turned = true; } if (ui.screen === el) ui.close(el); audio?.duck?.(0, 0.6); return how && { id: how };
}

// at.id: the one he looks at, it outlives a turn of the screen.
async function lies(ui, el, list, at, turned, gone, anew) {
  const { clock, texts, flat, safe } = ui, T = texts.SURVIVORS, tight = ui.vh < 700, page = make('', 'position:absolute;inset:0'), side = Math.max(safe.l, safe.r);
  const W = Math.min(ui.vw - side * 2 - (flat ? 28 : 20), flat ? 1040 : 460), x0 = (ui.vw - W) / 2, rows = Math.ceil(list.length / ACROSS), head = safe.t + (flat ? 12 : tight ? 58 : 84), foot = safe.b + (flat ? 12 : tight ? 12 : 26), plateH = 58;
  // The rings.
  const gw = flat ? Math.min(W * 0.42, 390) : W, cw = gw / ACROSS, ch = Math.min(cw, flat ? (ui.vh - head - foot - plateH - 14) / rows : ui.vh < 600 ? 55 : tight ? 62 : 80), ring = Math.round(Math.min(cw, ch) - 13), gx = flat ? x0 + W - gw : x0, gy = flat ? head + (ui.vh - head - foot - plateH - 14 - ch * rows) / 2 : ui.vh - foot - plateH - (tight ? 10 : 20) - ch * rows;
  // He, and his words.
  const left = flat ? W - gw - 18 : W, tall = flat ? Math.min(430, ui.vh - head - foot) : Math.min(470, gy - head - (tight ? 8 : 18)), top = flat ? (ui.vh - tall) / 2 : head + (gy - head - (tight ? 8 : 18) - tall) / 2, aw = Math.round(Math.min(left * 0.48, tall * 0.62) / grid.dot), ah = Math.round(tall / grid.dot), mw = aw * grid.dot, wx = x0 + mw + (flat ? 6 : 8), ww = x0 + left - wx;
  const ask = new Word(T.ask, { face: 'small', size: tight ? 27 : 33, seed: 9, width: flat ? ww : ui.vw - 30, worn: 0.3 }), man = make('', `position:absolute;left:${x0}px;top:${top}px;width:${mw}px;height:${tall}px;pointer-events:none`), box = make('words', `left:${wx}px;width:${ww}px;top:${top}px;height:${tall}px`), ways = make('ways3', flat ? `left:${gx}px;width:${gw}px;right:auto;bottom:${ui.vh - gy - ch * rows - 14 - plateH}px` : `bottom:${foot}px`);
  if (ask.lines > 1) { ask.o.size *= 0.6; ask.build(); } box.setAttribute('aria-live', 'polite'); if (!flat) { ask.el.classList.add('at'); ask.el.style.cssText = `left:0;right:0;text-align:center;top:${head - (tight ? 46 : 58)}px;pointer-events:none`; ask.sheet.canvas.style.margin = '0 auto'; page.append(ask.el); } page.append(man, box, ways); el.append(page);

  let answer, over = false, ups = true, seen = null, turn = 0; const done = new Promise((ok) => { answer = ok; }), was = el.onclose, ends = (v) => { if (!over) { over = true; answer(v); } }; el.onclose = () => { was?.(); ends(null); };
  const kept = new Map(), carved = (o) => { if (!kept.has(o.id)) kept.set(o.id, carves(ui, o.at, aw, ah).then((c) => new Effigy(...c, { side: 1, foot: flat ? 0.94 : 0.86, seed: 3 }).light(0)).catch((e) => { kept.delete(o.id); throw e; })); return kept.get(o.id); };
  const says = (o) => { const t = T[o.id], n = o.up && at.profile ? level(ranks(at.profile, o.id)) : 0, big = flat || tight ? 27 : 34, long = broad(t.name) * big * 0.5 > ww, name = o.up ? new Word(t.name, { face: 'small', left: true, size: long ? big - 6 : big, width: ww, seed: o.id.length + 3, worn: 0.25 }) : null, l = o.up ? [...(n ? [new Say(texts.fill(texts.STIGMATA.level, { n }), 'gothic rank5', { size: 21 })] : []), new Say(t.gift, 'gift'), ...(t.lack ? [new Say(t.lack, 'lack')] : [])] : [new Say(waits(texts, o.id, o.near), 'lack')]; return { name, l, els: [...(name ? [name.el] : []), ...l.map((s) => s.el)] }; };
  const paint = (v, k, on = 1) => { v.man?.light(k * LIT * on); v.name?.set(clamp(k * 1.6 - 0.3), 1.2); v.l.forEach((s, i) => { const q = clamp(k * 1.7 - 0.5 - i * 0.12); if (q !== s.was) { s.was = q; s.set(q); } }); v.k = k; };
  const pw = at.profile ? Math.min(178, (gw - 10) / 2) : 230, size = at.profile && gw < 330 ? 21 : tight || at.profile ? 25 : 28, go = plate(ui, T.choose, () => { const o = list.find((q) => q.id === at.id); if (t < WAITS && !turned) return; if (!o.up || seen?.id !== at.id) { ui.buzz(8); return; } ends(at.id); }, { main: true, size, wide: pw });
  // His marks, over all this. He comes back to the one whose marks he has looked at last.
  const marks = at.profile && plate(ui, texts.STIGMATA.title, async () => {
    if (over || !ups || seen?.id !== at.id) { ui.buzz(8); return; } ui.sound('ui_confirm', { gain: 0.5 }); const was = `${ui.vw}|${ui.vh}|${grid.dpr}`; page.style.pointerEvents = 'none';
    const id = await ui.stigmata({ host: el, profile: at.profile, leave: texts.DAILY.back, who: at.id }); if (over || !page.isConnected) return; page.style.pointerEvents = ''; if (id) at.id = id; if (was !== `${ui.vw}|${ui.vh}|${grid.dpr}`) { ends('again'); return; } looks(list.find((o) => o.id === at.id));
  }, { size, wide: pw }); if (marks) ways.append(marks); ways.append(go); const plates = marks ? [marks, go] : [go], fades = (k) => { for (const b of plates) b.style.opacity = k; };
  // Another one takes his place: what was there goes out, he comes. Whoever is touched meanwhile is the one who comes.
  const looks = async (o, dur = TURNS) => {
    const n = ++turn, old = seen; at.id = o.id; faces.forEach((q) => { q.to = q.o === o ? 1 : 0; q.b.setAttribute('aria-pressed', q.o === o); }); ups = o.up; for (const b of plates) b.setAttribute('aria-disabled', !o.up);
    const next = o.up ? carved(o) : Promise.resolve(null); if (old && old.k > 0) { const from = old.k; await clock.run(ui.still ? 0.02 : dur * 0.5, (k) => { if (n === turn) paint(old, from * (1 - k)); }); } if (n !== turn) return;
    let m = await Promise.race([next.catch(() => null), clock.wait(PATIENT).then(() => LATE)]); const late = m === LATE; if (late) m = null; if (n !== turn || !page.isConnected) return; const v = { id: o.id, man: m, ...says(o), k: 0 }; man.replaceChildren(...(m ? [m.el] : [])); box.replaceChildren(...v.els); box.style.left = `${o.up ? wx : x0 + left * 0.14}px`; box.style.width = `${o.up ? ww : left * 0.72}px`; box.classList.toggle('alone', !o.up); for (const size of [17, 15.5]) { const a = box.firstChild, z = box.lastChild; if (z.offsetTop + z.offsetHeight - a.offsetTop <= tall) break; for (const q of v.l) if (!q.el.classList.contains('gothic')) q.el.style.fontSize = `${size}px`; }          // on a small screen whoever has much to say says it in smaller letters
    if (late) next.then((e) => { if (n !== turn || over || !page.isConnected) return; v.man = e; man.replaceChildren(e.el); clock.run(ui.still ? 0.02 : COMES, (k) => { if (n === turn && !over) e.light(soft(k) * LIT); }); }).catch(() => {});          // his picture is still on its way: his words are there meanwhile
    seen = v; paint(v, turned && dur === 0 ? 1 : 0); if (dur) await clock.run(ui.still ? 0.02 : dur, (k) => { if (n === turn && !over) paint(v, soft(k)); });
  };
  const asks = async (o) => { if ((await ui.sells({ host: el })) !== 'bought' || over) return; if (anew) list.splice(0, list.length, ...anew()); if (list.find((q) => q.id === o.id)?.up) at.id = o.id; ends('again'); };
  const faces = list.map((o, i) => {
    const b = make('one8', `left:${gx + (i % ACROSS) * cw}px;top:${gy + Math.floor(i / ACROSS) * ch}px;width:${cw}px;height:${ch}px;justify-content:center`, 'button'), a = new Avatar(ui, ring, { fine: true, crisp: true, dim: o.up ? 1 : 0.45 }), halo = make('halo5'), q = { o, b, a, halo, on: 0, to: 0, at: 0, there: false }; a.el.append(halo); a.set(0); b.type = 'button'; b.append(a.el); if (!o.up && ui.shop?.shut) a.el.append(padlock(Math.round(ring * 0.36)));
    b.setAttribute('aria-label', o.up ? T[o.id].name : waits(texts, o.id, o.near)); ui.tap(b, () => { if (over || at.id === o.id) return; if (!o.up && ui.shop?.shut) { asks(o); return; } ui.buzz(8); looks(o); }, { sound: 'ui_tick', after: turned ? 0 : WAITS }); page.append(b); return q;
  });
  let t = turned ? 9 : 0, dim = 1; if (!turned) ui.audio?.stuff?.('halo', { dur: 3.4, gain: 0.12, rate: 0.55 }); ask.set(turned ? 1 : 0, 1.05); fades(turned ? 1 : 0);
  const stop = clock.add((dt) => {
    if (!page.isConnected) return false; t += dt; if (over) return; ask.set(turned ? 1 : clamp(t / 0.5), 1.05); dim += ((ups ? 1 : 0.3) - dim) * Math.min(1, dt * 12); fades(dim * (turned ? 1 : clamp((t - 0.4) / 0.4)));
    faces.forEach((q) => { q.on += (q.to - q.on) * Math.min(1, dt * 14); if (Math.abs(q.to - q.on) < 0.02) q.on = q.to; if (q.there) q.at = ui.still || turned ? 1 : Math.min(1, q.at + dt / FACE); q.a.set(Math.round(soft(q.at) * 16) / 16, Math.round((0.8 + 0.6 * q.on) * 16) / 16); q.halo.style.opacity = q.on; });
  });
  const first = list.find((o) => o.id === at.id); looks(first, turned ? 0 : COMES);
  // They come one after the other, in the order in which they are cut. He who is above them is cut before.
  (async () => { await kept.get(at.id)?.catch(() => {}); for (const [i, q] of faces.entries()) { if (!q.o.up) continue; const f = await face(ui, q.o.id, q.a.n).catch(() => null); if (!page.isConnected) return; q.a.takes(f); if (!turned && t < 0.3 + i * EACH) await clock.wait(0.3 + i * EACH - t); q.there = true; } })();
  const goes = (d) => { const i = list.findIndex((o) => o.id === at.id), n = list.length; looks(list[(i + d + n) % n]); }; el.keys = { left: () => goes(-1), right: () => goes(1), up: () => goes(-ACROSS), down: () => goes(ACROSS), ok: () => go.click() }; el.refit = () => ends('again');
  const how = await done; el.onclose = was; el.keys = null; el.refit = null; if (how === null || how === 'again') { stop(); page.remove(); return how; }

  // The rest goes back into the night. He comes to the middle, alone in her light, and then there is only the night he wakes in.
  page.style.pointerEvents = 'none'; turn++; ui.buzz([10, 40, 22]); ui.sound('ui_confirm', { gain: 0.5 }); ui.audio?.play?.('light_in', { gain: 0.5, rate: 0.8 }); paint(seen, 1);
  const { man: m, name, l } = seen, dx = ui.vw / 2 - (x0 + mw / 2), dy = ui.vh * 0.46 - (top + tall / 2), moves = (k, s) => { man.style.transform = `translate(${(dx * k).toFixed(1)}px,${(dy * k).toFixed(1)}px) scale(${s.toFixed(3)})`; };
  await clock.run(ui.still ? 0.05 : GOES, (k) => { const e = soft(k); faces.forEach((q) => { q.b.style.opacity = 1 - e; }); fades(1 - e); ask.set(1 - e); m?.light(LIT + 0.3 * e); l.forEach((s) => s.set(1 - e)); name?.set(1 - e, 1.5); moves(e, 1 + 0.1 * e); });
  await clock.wait(ui.still ? 0.4 : SEEN); await clock.run(ui.still ? 0.05 : OUT, (k) => { m?.light((LIT + 0.3) * (1 - k)); moves(1, 1.1 + 0.05 * k); }); stop(); return how;
}
