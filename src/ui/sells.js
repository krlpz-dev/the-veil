import { plate } from './closer.js';
import { cross } from './icons.js';
import { Say } from './say.js';
import { Scene } from './scene.js';
import { breathes, inks, measure, writes } from './tale.js';
import { Word } from './word.js';

// The whole game, for whoever has only its beginning (src/game/shop.js): a small window with what it costs, as Google says it, a plate of iron and a cross. Nothing else is explained there (Karl).
//
//   await ui.sells({ host })      -> 'bought', 'later' (the cross), 'quit' or 'again' (on the road), or null: the screen was closed
//     host   the screen over which it opens: he has touched something that is not free. Without it the way stops there, behind the knight: first the road that goes on and its name, in the voice of the tale before a life (tale.js) and as large as the screen lets it, for a moment or until a touch, then the window over it, and with it two ways out that nothing covers: the first screen, or another life. Once the window is closed they are still there, on the road
const ART = 'aube', COMES = 1.8, NAMED = 0.5, ROAD = 3.4, OPENS = 0.3, GOES = 0.5, LONG = 14, NEARER = 0.06, OVER = 1.34;          // seconds: out of the dark; when its name begins; how long there is only the road; the window; back into the dark; how long it goes on coming nearer, and how much. How much taller than the screen the painting is, on its side
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; };

export async function sells(ui, { host = null } = {}) {
  const { clock, audio, texts, shop } = ui, T = texts.SHOP; if (!shop) return null; const el = host ? make('over9') : ui.open('dip', 'black'), was = host && { keys: host.keys, refit: host.refit }, scene = host ? null : new Scene(ui, ART); let over = false, busy = false, off = () => {}, t = 0, acc = 1, at = host ? 0 : Infinity, gone = Infinity, answer; const done = new Promise((ok) => { answer = ok; });
  if (host) { host.append(el); el.addEventListener('pointerdown', (e) => e.stopPropagation()); } else { el.quiet = () => true; el.onclose = () => { if (!over) { over = true; off(); scene.leaves(); answer(null); } }; } el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T.whole);
  const [ok] = await Promise.all([scene && scene.load().catch(() => false), ui.letters, ui.fonts]); if (over) return done; if (host && !el.isConnected) return null; shop.looks();
  const veil = make('veil9'), foot = make('foot7 sells9'), cost = make('cost9'), ways = make('pick3'), had = make('had9', 'button'), note = new Say('', 'note9'); let word = null, road = [], wide = 0; const page = host ? null : make('');
  const buy = plate(ui, T.buy, () => buys(), { how: 'buy', main: true, wide: 200 }), x = cross(), stop = make('icon shut9', 'button'), outs = host ? null : make('pick3 outs9'); ways.append(buy); x.set(0.95); stop.type = 'button'; stop.setAttribute('aria-label', texts.PACK.close); stop.append(x.canvas); stop.onlit = (on) => x.set(on ? 1.5 : 0.95); ui.tap(stop, () => later());
  const pair = outs ? [plate(ui, texts.UI.quits, () => parts('quit'), { how: 'quit', wide: 150, size: 23 }), plate(ui, T.again, () => parts('again'), { how: 'again', main: true, wide: 150, size: 23 })] : []; outs?.append(...pair); had.type = 'button'; had.textContent = T.had; ui.tap(had, () => asks(() => shop.restore()), { sound: 'ui_tick' });
  const there = () => t - at > OPENS && gone === Infinity; veil.append(foot); foot.append(cost, ways, had, note.el, stop); tells(''); veil.style.opacity = 0; veil.style.pointerEvents = 'none'; if (ok) { el.append(scene.canvas); scene.canvas.style.transformOrigin = '50% 45%'; } el.append(...(outs ? [page, veil, outs] : [veil]));
  // What it costs, when Google has said it. Nothing is ever written there that does not come from it: the price of the first weeks is called what it is, and the one that comes after it is not said: it read like a second sum to pay (Karl).
  function shows() {
    if (over) return; const first = shop.price && shop.full; cost.replaceChildren(...(first ? [Object.assign(make('first9', 'b'), { textContent: T.first })] : []), ...(shop.price ? [Object.assign(make('', 'span'), { textContent: shop.price })] : [])); if (shop.has) ends('bought');
  }
  function tells(text, red) { note.write(text).set(1); note.el.style.display = text ? '' : 'none'; note.el.classList.toggle('red', !!red); }
  const fit = () => {
    if (ok) scene.fit({ over: OVER }); const { flat, safe } = ui, side = flat ? clamp((ui.vw - safe.l - safe.r - 300) / 2 - 32, 128, 184) : Math.min(184, (ui.vw - 46) / 2), room = Math.min(ui.vw - 28, 380, flat && outs ? ui.vw - safe.l - safe.r - side * 2 - 64 : 380); foot.style.width = `${room}px`;
    // The ways out are under the window, or on both sides of it when there is no height for that.
    if (outs) { for (const b of pair) b.style.width = `${side}px`; outs.style.gap = `${flat ? room + 32 : 16}px`; foot.style.top = flat ? '' : `${Math.round((ui.vh - safe.b - 102 + safe.t) / 2)}px`; }
    if (page) { page.style.cssText = 'position:absolute;inset:0;pointer-events:none'; road = writes(ui, page, T.road, measure(ui, [T.road]), { shade: true }); }
    if (room !== wide) { wide = room; word?.el.remove(); word = new Word(T.whole, { face: 'big', size: 34, seed: 14, width: room - 110, worn: 0.3 }).set(1, 1.15); foot.prepend(word.el); } paint();
  };
  const paint = () => { const k = clamp((t - at) / OPENS) * (1 - clamp((t - gone) / OPENS)), o = clamp((t - at) / OPENS); if (outs) { outs.style.opacity = o; outs.style.pointerEvents = o > 0 ? '' : 'none'; } veil.style.opacity = k; veil.style.pointerEvents = k > 0 ? '' : 'none'; if (scene) scene.come = ease(clamp(t / COMES)); inks(road, t - NAMED, k); };
  fit(); off = shop.on(() => shows()); shows(); if (over) return done; (host || el).refit = fit; if (host) audio?.play?.('whisper', { gain: 0.2, rate: 0.42 }); let said = !!host;
  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over) { if (!said && t > NAMED) { said = true; breathes(audio); } if (at === Infinity && t > ROAD) at = t; paint(); } if (!ok) return;
    if (!ui.still) scene.canvas.style.transform = `${scene.pans(t / LONG)} scale(${(1 + NEARER * ease(clamp(t / LONG))).toFixed(4)})`; if (acc > 0.022) { scene.draw(acc); acc = 0; }
  });
  // A touch on the road: the window is there. A touch beside the window of something he has touched: it goes.
  el.addEventListener('pointerup', (e) => { if (at === Infinity) { if (t > NAMED) at = t; } else if (host && e.target === veil) later(); });

  // One thing at a time: while Google is asked, the plates wait.
  async function asks(what) {
    if (over || busy || !there()) return; busy = true; ways.classList.add('off9'); tells(T.busy); const how = await what(); busy = false; if (over) return; ways.classList.remove('off9');
    if (how === 'bought') ends('bought'); else tells(how === 'closed' ? '' : T[how] || T.lost, how === 'lost' || how === 'none');
  }
  function buys() { ui.buzz(14); asks(() => shop.buy()); }
  function later() { if (busy || !there()) return; ui.sound('ui_tick', { gain: 0.5 }); if (host) ends('later'); else { gone = t; paint(); } }
  function parts(how) { if (!busy && t - at > OPENS) ends(how); }
  async function ends(how) {
    if (over) return; over = true; off(); el.style.pointerEvents = 'none'; if (how === 'bought') { ui.buzz([10, 40, 22]); ui.sound('ui_confirm', { gain: 0.6 }); audio?.play?.('light_in', { gain: 0.5, rate: 0.8 }); }
    const from = scene?.come || 0, k0 = +veil.style.opacity; await clock.run(ui.still ? 0.02 : host ? 0.2 : GOES, (k) => { if (scene) scene.come = from * (1 - ease(k)) * 0.96; veil.style.opacity = k0 * (1 - k); }); scene?.leaves(); if (host) { el.remove(); host.keys = was.keys; host.refit = was.refit; } else ui.close(el); answer(how);
  }
  (host || el).keys = { ok: () => { if (at === Infinity) at = t; else if (gone < Infinity) parts('again'); else buys(); }, no: () => { if (at === Infinity) at = t; else if (gone < Infinity) parts('quit'); else later(); } }; return done;
}
