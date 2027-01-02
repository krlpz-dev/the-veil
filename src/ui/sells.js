import { plate } from './closer.js';
import { Say } from './say.js';
import { SIDE, Scene } from './scene.js';
import { Word } from './word.js';

// The whole game, for whoever has only its beginning (src/game/shop.js): the road that goes on behind the nave, what it costs as Google says it, and two plates of iron. He is asked once, where the way stops, and otherwise only when he has touched something that is not free.
//
//   await ui.sells({ host, why, lines })      -> 'bought', 'later', or null: the screen was closed
//     why    'road': the way stops there, and the life he has is kept for him. 'whole': he has touched something else
//     lines  what he has touched, and what there is to know of it: a small window over the host instead of the painting. What the purchase does not give by itself is said there
//     host   the screen over which it opens. Without it, it is a screen by itself
//   Turned on its side: the painting on the left, the words and the two plates on the right (as unveil.js).
const ART = 'aube', COMES = 1.8, NAMED = 0.5, INKS = 0.8, TELLS = 0.9, ASKS = 0.9, GOES = 0.5, LONG = 14, NEARER = 0.06, OVER = 1.34;          // seconds: out of the dark; when its name begins, and how long that takes; the words; the plates; back into the dark; how long it goes on coming nearer, and how much. How much taller than the screen the painting is, on its side
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (cls, tag = 'div') => { const e = document.createElement(tag); e.className = cls; return e; };

export async function sells(ui, { host = null, why = 'whole', lines = null } = {}) {
  const { clock, audio, texts, shop } = ui, T = texts.SHOP; if (!shop) return null; const el = host ? make(`over9${lines ? ' pop9' : ''}`) : ui.open('dip', 'black'), was = host && { keys: host.keys, refit: host.refit }, scene = new Scene(ui, ART); let over = false, busy = false, off = () => {}, t = 0, acc = 1, answer; const done = new Promise((ok) => { answer = ok; });
  if (host) { host.append(el); el.addEventListener('pointerdown', (e) => e.stopPropagation()); } else { el.quiet = () => true; el.onclose = () => { if (!over) { over = true; off(); scene.leaves(); answer(null); } }; } el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', T[why]);
  const [ok] = await Promise.all([!lines && scene.load().catch(() => false), ui.letters, ui.fonts]); if (over) return done; if (host && !el.isConnected) { off(); scene.leaves(); return null; } shop.looks();
  const foot = make('foot7 sells9'), cost = make('cost9'), said = make('brief5'), ways = make('pick3'), had = make('had9', 'button'), note = new Say('', 'note9'), dark = make('dark9'); let word = null, wide = 0;
  const plates = [plate(ui, T.buy, () => buys(), { how: 'buy', main: true, wide: 150 }), plate(ui, T.later, () => later(), { how: 'later', wide: 150 })]; ways.append(...plates); said.append(...(lines ? [...lines, T.says] : [`${T.says} ${why === 'road' ? T.waits : T.holds}`]).map((s) => Object.assign(document.createElement('p'), { textContent: s }))); had.type = 'button'; had.textContent = T.had; ui.tap(had, () => asks(() => shop.restore()), { sound: 'ui_tick' });
  tells(''); foot.append(cost, said, ways, had, note.el); if (ok) el.append(scene.canvas); el.append(dark, foot); scene.canvas.style.transformOrigin = '50% 45%';
  // What it costs, when Google has said it. Nothing is ever written there that does not come from it.
  function shows() { if (over) return; cost.replaceChildren(...(shop.price ? [shop.price] : []), ...(shop.price && shop.full ? [Object.assign(document.createElement('s'), { textContent: shop.full })] : [])); if (shop.has) ends('bought'); }
  function tells(text, red) { note.write(text).set(1); if (lines) note.el.style.display = text ? '' : 'none'; note.el.classList.toggle('red', !!red); }
  const fit = () => {
    if (ok) scene.fit({ over: OVER, side: true }); foot.style.left = ui.flat && !lines ? `${Math.round(ui.vw * SIDE)}px` : ''; dark.style.display = ui.flat || lines ? 'none' : ''; const room = lines ? Math.min(ui.vw - 28, 400) : ui.flat ? ui.vw * (1 - SIDE) - ui.safe.r : ui.vw; if (lines) foot.style.width = `${room}px`; for (const b of plates) b.style.width = `${Math.min(176, (room - 42) / 2)}px`; if (room === wide) return;
    wide = room; word?.el.remove(); word = new Word(T[why], { face: 'big', size: lines ? 34 : ui.vh < 700 ? 40 : 48, seed: T[why].length, width: room - 36, worn: 0.4 }); foot.prepend(word.el); word.set(clamp((t - NAMED) / INKS), 1.15);
  };
  // The window is there at once, and a finger beside it is the way back.
  if (lines) { t = TELLS; clock.run(ui.still ? 0.02 : 0.2, (k) => { if (!over) el.style.opacity = k; }); el.addEventListener('pointerup', (e) => { if (e.target === el) later(); }); }
  const paint = () => { word.set(clamp((t - NAMED) / INKS), 1.15); scene.come = ease(clamp(t / COMES)); scene.hush = ease(clamp((t - NAMED) / 0.5)); cost.style.opacity = said.style.opacity = clamp((t - TELLS) / 0.4); ways.style.opacity = had.style.opacity = clamp((t - ASKS) / 0.35); };
  fit(); off = shop.on(() => shows()); shows(); if (over) return done; if (host) { host.refit = fit; } else el.refit = fit; audio?.play?.('whisper', { gain: 0.2, rate: 0.42 });
  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over) paint(); if (!ok) return;
    if (!ui.still) scene.canvas.style.transform = `${scene.pans(t / LONG)} scale(${(1 + NEARER * ease(clamp(t / LONG))).toFixed(4)})`; if (acc > 0.022) { scene.draw(acc); acc = 0; }
  });

  // One thing at a time: while Google is asked, the plates wait.
  async function asks(what) {
    if (over || busy || t < ASKS) return; busy = true; ways.classList.add('off9'); tells(T.busy); const how = await what(); busy = false; if (over) return; ways.classList.remove('off9');
    if (how === 'bought') ends('bought'); else tells(how === 'closed' ? '' : T[how] || T.lost, how === 'lost' || how === 'none');
  }
  function buys() { ui.buzz(14); asks(() => shop.buy()); }
  function later() { if (busy || t < ASKS) return; ui.sound('ui_tick', { gain: 0.5 }); ends('later'); }
  async function ends(how) {
    if (over) return; over = true; off(); el.style.pointerEvents = 'none'; if (how === 'bought') { ui.buzz([10, 40, 22]); ui.sound('ui_confirm', { gain: 0.6 }); audio?.play?.('light_in', { gain: 0.5, rate: 0.8 }); }
    const from = scene.come || 0; await clock.run(ui.still ? 0.02 : GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; foot.style.opacity = 1 - k; if (host) el.style.opacity = 1 - k; }); scene.leaves(); if (host) { el.remove(); host.keys = was.keys; host.refit = was.refit; } else ui.close(el); answer(how);
  }
  const keys = { ok: () => buys(), no: () => later() }; if (host) host.keys = keys; else el.keys = keys; el.state = { scene }; return done;
}
