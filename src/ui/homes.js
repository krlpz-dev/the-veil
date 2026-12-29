import { HOMES, came, homeOf } from '../data/homes.js';
import { profile as mine } from '../game/profile.js';
import { plate } from './closer.js';
import { COLD, Sheet, grid, image, inkOrder, print, tones } from './press.js';
import { Word } from './word.js';

// Who waits on the first screen: he takes one of those who have come (src/data/homes.js), over the menu. The others are black, with how much of the grimoire they wait for. It is kept with the rest of what is his.
//   await homes(ui, host, picked)     host: the menu, which gives its keys and what happens when the phone is turned. picked(): he has taken another one, and the first screen, under the menu, changes at once
//   Upright: two by two. On its side: the four of them side by side.
const make = (tag, cls = '', css = '', text = '') => { const e = document.createElement(tag); e.className = cls; e.style.cssText = css; e.textContent = text; return e; }, RATIO = 1 / 0.7, GAP = 14, NEWEST = 'newest';

export function homes(ui, host, picked = () => {}) {
  const { clock, texts, still } = ui, T = texts.MENU, profile = ui.profile || mine, el = make('div', 'homes9', 'opacity:0'), was = { keys: host.keys, refit: host.refit }; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.home); host.append(el);
  let over = false, answer, shows = () => {}; const done = new Promise((ok) => { answer = ok; }), open = HOMES.filter((h) => came(profile, h.id)).map((h) => h.id), own = () => open.includes(profile.p.home);
  const back = () => { if (over) return; over = true; host.keys = was.keys; host.refit = was.refit; el.style.pointerEvents = 'none'; clock.run(still ? 0.02 : 0.2, (k) => { el.style.opacity = 1 - k; }).then(() => { el.remove(); answer(); }); };
  const takes = (id) => { if (over || (id === NEWEST ? !own() : own() && id === profile.p.home)) return; const had = homeOf(profile); profile.houses(id); ui.sound('ui_tick', { gain: 0.6 }); ui.buzz(8); shows(); if (homeOf(profile) !== had) picked(); };
  const lays = () => {
    const { flat, safe } = ui, tight = ui.vh < 700, cols = flat ? 4 : 2, rows = HOMES.length / cols, top = safe.t + (flat ? 10 : tight ? 14 : 34), head = flat ? 40 : tight ? 46 : 62, foot = safe.b + (flat ? 12 : tight ? 14 : 28), low = foot + 52 + (flat ? 6 : 12) + 44 + (flat ? 4 : 12);
    const room = Math.min(ui.vw - safe.l - safe.r - 44, flat ? 760 : 420), tall = ui.vh - top - head - low, wide = Math.floor(Math.min((room - GAP * (cols - 1)) / cols, (tall - GAP * (rows - 1)) / rows / RATIO)), high = Math.floor(wide * RATIO), x0 = safe.l + (ui.vw - safe.l - safe.r - wide * cols - GAP * (cols - 1)) / 2, y0 = top + head + Math.max(0, (tall - high * rows - GAP * (rows - 1)) / 2);
    const title = new Word(T.home, { face: 'small', size: flat || tight ? 30 : 36, seed: 6, width: 900, worn: 0.25 }).set(1, 1.15), over6 = make('div', 'head6', `top:${top}px`), k = Math.max(1, Math.round(grid.k / 2)), dot = k / grid.dpr, w = Math.floor(wide / dot), h = Math.floor(high / dot); over6.append(title.el);
    const all = HOMES.map(({ id, from }, i) => {
      const b = make('button', 'one9', `left:${x0 + (i % cols) * (wide + GAP)}px;top:${y0 + Math.floor(i / cols) * (high + GAP)}px;width:${wide}px;height:${high}px`), can = open.includes(id); b.type = 'button';
      if (!can) { b.disabled = true; b.append(make('span', '', '', `${Math.round(from * 100)}\u00a0%`)); b.setAttribute('aria-label', texts.fill(T.needs, { n: Math.round(from * 100) })); return { id, b }; }
      const s = new Sheet(w, h, k), order = inkOrder(w, h, 7 + i, 2); let t = null, gain = 1; b.append(s.canvas); b.setAttribute('aria-label', T.homes[id]);
      const draws = (g = gain) => { gain = g; if (!t) return; print(s.px, t, null, w, h, { order, gain: g, pal: COLD }); s.put(); }; image(`${ui.base}ui/home_${id}.webp`).then((img) => { if (img && b.isConnected) { t = tones(img, w, h, 0, 0, img.width, img.height, 0.7); draws(); } }); b.onlit = (on) => draws(on ? 1.3 : b.on9 ? 1.1 : 0.62); ui.tap(b, () => takes(id), { sound: null }); return { id, b };
    });
    const last = make('button', 'last9', `bottom:${foot + 52 + (flat ? 6 : 12)}px`), said = new Word(T.newest, { face: 'small', size: 23, seed: 9, width: 900, worn: 0.2 }); last.type = 'button'; last.setAttribute('aria-label', T.newest); last.append(said.el); last.onlit = (on) => said.set(1, on ? 1.6 : own() ? 0.5 : 1.25); ui.tap(last, () => takes(NEWEST), { sound: null });
    const press = make('div', 'ways3', `bottom:${foot}px`); press.append(plate(ui, texts.DAILY.back, () => { ui.sound('ui_tick', { gain: 0.5 }); back(); }, { how: 'back', wide: 210 })); el.replaceChildren(over6, ...all.map((o) => o.b), last, press);
    shows = () => { const now = homeOf(profile); for (const { id, b } of all) { b.on9 = id === now; b.classList.toggle('on9', b.on9); b.setAttribute('aria-pressed', String(b.on9)); b.onlit?.(false); } last.setAttribute('aria-pressed', String(!own())); last.onlit(false); }; shows();
  };
  const go = (n) => takes(open[Math.max(0, Math.min(open.length - 1, open.indexOf(homeOf(profile)) + n))]);
  lays(); host.refit = lays; host.keys = { ok: back, no: back, left: () => go(-1), right: () => go(1) }; clock.run(still ? 0.02 : 0.25, (k) => { if (!over) el.style.opacity = k; }); return done;
}
