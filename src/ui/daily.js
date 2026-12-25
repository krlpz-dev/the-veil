import { ALL, SURVIVORS } from '../data/survivors.js';
import { metres } from '../game/tally.js';
import { plate } from './closer.js';
import { Effigy, carves, wearing } from './effigy.js';
import { grid, maskInk } from './press.js';
import { Say } from './say.js';
import { Word } from './word.js';

// The road of the day (src/data/daily.js), over the screen where one chooses who gets up: who it is for today, carved like the others, and how far he went the days before.
//   await daily(ui, host, { day, who, days })      -> 'goes', or 'back'.      days: what has been kept, { '2026-12-25': { m, n } }. Whoever has tried it today sees what came of it, and can only go back
const ROWS = 4, LIT = 0.94, clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.textContent = text; return e; };
export const written = (day, tongue) => { const [y, m, d] = day.split('-').map(Number); return new Date(y, m - 1, d, 12).toLocaleDateString(tongue, { day: 'numeric', month: 'long' }); };

export async function daily(ui, host, { day, who, days = {} }) {
  const { clock, texts, flat, safe } = ui, T = texts.DAILY, S = texts.SURVIVORS[ALL.includes(who) ? who : Object.keys(SURVIVORS)[0]], tight = ui.vh < 700, had = days[day], el = make('div', 'daily', 'opacity:0'), { keys, refit } = host; host.append(el); el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.title);
  const foot = safe.b + (flat ? 12 : tight ? 14 : 28), half = flat ? ui.vw * 0.4 : 0, W = flat ? Math.min(420, ui.vw - half - safe.r - 24) : Math.min(400, ui.vw - 40), h = Math.round((flat ? ui.vh * 0.86 : ui.vh * (tight ? 0.4 : 0.42)) / grid.dot), w = Math.round(h * 0.78), man = new Effigy(...(await carves(ui, wearing(who), w, h)), { side: 1, foot: 0.86, seed: 5 }).light(0); if (!host.isConnected) return 'back';
  const title = new Word(T.title, { face: 'small', size: tight || flat ? 32 : 40, seed: 5, width: W, worn: 0.3 }).set(1, 1.05), name = new Word(S.name, { face: 'small', size: tight || flat ? 26 : 31, seed: who.length + 3, width: W, worn: 0.25 }).set(1, 1.3), box = make('div', 'told', flat ? `left:${half}px;width:${W}px;top:${safe.t + 14}px;bottom:${foot + 62}px` : `left:${(ui.vw - W) / 2}px;width:${W}px;bottom:${foot + 72}px`), head = make('div', 'head', flat ? `left:${half}px;width:${W}px;top:${safe.t + 14}px` : `left:0;right:0;top:${safe.t + (tight ? 18 : 44)}px`);
  head.append(title.el, make('span', 'when', '', written(day, texts.tongue))); man.el.style.position = 'absolute'; man.el.style.left = `${flat ? safe.l + (half - safe.l - man.css.w) / 2 : (ui.vw - man.css.w) / 2}px`; man.el.style.top = `${flat ? (ui.vh - h * grid.dot) / 2 : safe.t + (tight ? 92 : 140)}px`;
  const says = [had ? T.done : T.once].map((s) => new Say(s).set(1).el), row = (d, o) => { const r = make('div'); r.append(make('dt', '', '', written(d, texts.tongue)), make('i'), make('dd', '', '', o.m > 0 || o.n > 0 ? `${metres(o.m)}, ${o.n} ${o.n > 1 ? T.kills : T.kill}` : metres(0))); return r; };
  const sum = make('dl', 'sum'), last = Object.keys(days).sort().reverse().slice(0, flat && ui.vh < 400 ? 3 : tight ? 3 : ROWS); for (const d of last) { const r = row(d, days[d]); if (d === day) r.className = 'now'; sum.append(r); maskInk(r, 1); }
  if (flat) { box.style.top = `${safe.t + 86}px`; } box.append(name.el, ...says, sum); el.append(man.el, head, box);
  let answer, shut = false; const done = new Promise((ok) => { answer = ok; }), low = make('div', 'ways3', flat ? `left:${half}px;right:auto;width:${W}px;bottom:${foot}px` : `bottom:${foot}px`), wide = had ? 210 : Math.min(168, (W - 10) / 2);
  const leaves = (how) => { if (shut) return; shut = true; stop(); host.keys = keys; host.refit = refit; el.style.pointerEvents = 'none'; ui.sound(how === 'goes' ? 'ui_confirm' : 'ui_tick', { gain: 0.5 }); if (how === 'goes') ui.buzz([10, 40, 22]); clock.run(ui.still ? 0.02 : how === 'goes' ? 0.7 : 0.22, (k) => { el.style.opacity = 1 - k; }).then(() => { if (how !== 'goes') el.remove(); answer(how); }); };
  low.append(plate(ui, T.back, () => leaves('back'), { how: 'back', wide })); if (!had) low.append(plate(ui, T.leave, () => leaves('goes'), { how: 'goes', main: true, wide })); el.append(low);
  let t = 0; const stop = clock.add((dt) => { if (!el.isConnected) return false; t += dt; man.light(LIT * (had ? 0.62 : 1) * (ui.still ? 1 : clamp(t / 0.9))); });
  host.keys = { ok: () => (had ? leaves('back') : leaves('goes')), no: () => leaves('back') }; host.refit = () => { if (shut) return; shut = true; stop(); el.remove(); host.keys = keys; host.refit = refit; answer('back'); refit?.(); };
  clock.run(ui.still ? 0.02 : 0.3, (k) => { el.style.opacity = clamp(k); }); return done;
}
