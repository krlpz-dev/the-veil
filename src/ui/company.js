import { SURVIVORS, near, wakes } from '../data/survivors.js';
import { held } from '../data/graces.js';
import { CHARTED, level, ranks } from '../game/stigmata.js';
import { Avatar } from './avatar.js';
import { plate } from './closer.js';
import { padlock } from './icons.js';
import { carves, wearing } from './effigy.js';
import { Say } from './say.js';
import { Word } from './word.js';

// Whose marks he wants to see: the faces of all the survivors, each in its ring, as they are carved on their stones, with their names under them. Those who still sleep are a ring with nothing but the dark in it: a touch says what wakes them.
//   await company(ui, host, { profile, last, leave })    -> an id, null (he goes back), or 'again' (the screen was turned)      last: the one he was looking at.  leave: what the way back is called
const COMES = 0.35, EACH = 0.045, GOES = 0.22, LIT = 1.35, ACROSS = 146;          // seconds: a face comes out of the dark, from one to the next, everything goes. Dots of the engraving in the ring
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), soft = (t) => t * t * (3 - 2 * t), make = (cls, css = '', tag = 'div') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; return e; };

// His face, n dots across, cut out of his stone once for all.
const cut = new Map();
export const face = (ui, id, n) => { const key = `${id}|${n}`; if (!cut.has(key)) cut.set(key, carves(ui, wearing(id), n * 2, n).then(([t, w]) => { const out = new Uint8Array(n * n); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) out[y * n + x] = Math.min(255, t[y * w + x + (n >> 1)] * 1.1); return out; }).catch((e) => { cut.delete(key); throw e; })); return cut.get(key); };

// What wakes somebody who still sleeps, and how far along he is: [so far, how much it takes].
export const waits = (texts, id, [v, of]) => { const { deed, page: p } = SURVIVORS[id].opens, N = texts.SURVIVORS, what = deed ? texts.FEATS[deed].name : texts.BOOK.people?.[p.split('.')[1]]?.name || N[id].name; return texts.fill(N.opens, { name: what }) + (of > 1 ? `, ${Math.floor(v)} / ${of}` : ''); };
// He belongs to the whole game, and it does not wake him by itself: what there is to do for him is said before anything is bought. -> 'bought', or nothing has changed
export const sold = (ui, host, id, near) => ui.sells({ host, lines: [ui.texts.SHOP.sleeper, ...(near[0] >= near[1] ? [ui.texts.SHOP.earned] : [ui.texts.SHOP.asleep, `${waits(ui.texts, id, near)}.`])] });

export async function company(ui, host, { profile, last, leave, still = false }) {
  const { clock, texts, flat, safe } = ui, T = texts.STIGMATA, N = texts.SURVIVORS, tight = ui.vh < 720, all = CHARTED, page = make('company8', still ? '' : 'opacity:0'); host.append(page); let open = true, answer; const done = new Promise((ok) => { answer = ok; });
  const across = flat ? 6 : 3, rows = Math.ceil(all.length / across), head = safe.t + (flat ? 82 : tight ? 78 : 112), foot = safe.b + (flat ? 74 : tight ? 78 : 96), W = Math.min(ui.vw - safe.l - safe.r - (flat ? 20 : 12), flat ? 860 : 440), w = W / across, h = Math.min((ui.vh - head - foot) / rows, flat ? 150 : 172), x0 = safe.l + (ui.vw - safe.l - safe.r - W) / 2, y0 = head + (ui.vh - head - foot - h * rows) / 2, name = 27, two = h < 160 && !flat ? 17 : 0, ring = Math.round(Math.min(w - 26, h - name - (flat || tight ? 18 : 24) + (two ? 6 : 0) - two, 104));          // two: room for a name on two lines
  const title = new Word(T.title, { face: 'small', size: flat || tight ? 32 : 38, seed: 12, width: ui.vw - 40, worn: 0.2 }).set(1, 1.2), box = make('head8', `left:0;width:${ui.vw}px;top:${safe.t + (flat ? 6 : tight ? 10 : 24)}px`), bank = make('bank8'), n = held(profile), sum = new Say(texts.fill(n === 1 ? T.bank1 : T.bank, { n }), 'gothic', { size: 21 }); sum.set(1); bank.append(sum.el); box.append(title.el, bank); page.append(box);
  const ends = (how) => { if (!open) return; open = false; if (how === 'again') { page.remove(); answer(how); return; } page.style.pointerEvents = 'none'; clock.run(ui.still ? 0.02 : GOES, (k) => { page.style.opacity = 1 - k; }).then(() => { page.remove(); answer(how); }); };
  const ways = make('ways3', `bottom:${safe.b + (flat ? 10 : tight ? 12 : 26)}px`), tells = make('about about8', `left:14px;right:14px;height:58px;bottom:${safe.b + (flat ? 10 : tight ? 12 : 26)}px`); page.append(ways, tells); ways.append(plate(ui, leave, () => { ui.sound('ui_tick', { gain: 0.5 }); ends(null); }, { size: 24, wide: 190 }));
  // What wakes him takes the place of the way back for a moment.
  let quiet = 0; const says = (text) => { const s = new Say(text, ''); s.set(1); tells.replaceChildren(s.el); quiet = 3; ways.style.visibility = 'hidden'; };
  const faces = all.map((id, i) => {
    const up = wakes(profile, id), b = make('one8', `left:${x0 + (i % across) * w}px;top:${y0 + Math.floor(i / across) * h}px;width:${w}px;height:${h}px`, 'button'), a = new Avatar(ui, ring, { fine: true, dim: up ? (id === last ? 1.5 : 1) : 0.45, crisp: true }), mine = level(ranks(profile, id)), q = { id, up, b, a, on: 0, to: 0, at: 0 }; b.type = 'button'; b.append(a.el); a.set(0); if (!up && ui.shop?.shut) a.el.append(padlock(Math.round(ring * 0.3)));
    if (up) { const t = N[id].name, l = new Word(t, { face: 'small', size: two ? 18 : 21, width: w + 10, seed: t.length + 4, worn: 0.15 }).set(1, id === last ? 1.4 : 1.1); b.append(l.el); q.word = l; } b.setAttribute('aria-label', up ? `${N[id].name}. ${texts.fill(T.level, { n: mine })}` : waits(texts, id, near(profile, id)));
    b.onlit = (on) => { q.to = on ? 1 : 0; }; ui.tap(b, () => { if (!open) return; if (!up && ui.shop?.shut) { sold(ui, host, id, near(profile, id)).then((how) => { if (how === 'bought') ends('again'); }); return; } if (!up) { ui.buzz(8); says(waits(texts, id, near(profile, id))); return; } ui.sound('ui_confirm', { gain: 0.5 }); ui.buzz([10, 30, 10]); q.to = 1; ends(id); }, { sound: 'ui_tick' }); page.append(b); return q;
  });
  let t = still ? 9 : 0; clock.add((dt) => {
    if (!page.isConnected) return false; t += dt; if (quiet > 0 && (quiet -= dt) <= 0) { tells.replaceChildren(); ways.style.visibility = ''; }
    faces.forEach((q) => { q.on += (q.to - q.on) * Math.min(1, dt * 14); if (q.there) q.at = ui.still ? 1 : Math.min(1, q.at + dt / COMES); q.a.set(Math.round(soft(q.at) * 16) / 16, Math.round((1 + (LIT - 1) * q.on) * 16) / 16); });
  });
  // They come one after the other, in the order in which they are cut.
  (async () => { for (const [i, q] of faces.entries()) { if (!q.up) continue; const f = await face(ui, q.id, q.a.n).catch(() => null); if (!page.isConnected) return; q.a.takes(f); if (!still && t < i * EACH) await clock.wait(i * EACH - t); q.there = true; if (still) { q.at = 1; q.a.set(1); } } })();
  let on = -1; const goes = (d) => { const from = on < 0 ? Math.max(0, all.indexOf(last)) - d : on; on = (from + d + all.length) % all.length; faces.forEach((q, i) => { q.to = i === on ? 1 : 0; }); };
  host.keys = { left: () => goes(-1), right: () => goes(1), up: () => goes(-across), down: () => goes(across), ok: () => faces[on]?.b.click(), no: () => ends(null) }; host.refit = () => ends('again'); if (!still) clock.run(ui.still ? 0.02 : 0.25, (k) => { if (open) page.style.opacity = k; }); return done;
}
