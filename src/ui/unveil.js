import { plate, seat } from './closer.js';
import { nails } from './nails.js';
import { SIDE, Scene } from './scene.js';
import { handled, wordsOf } from './stuff.js';
import { Word } from './word.js';

// Something there is only one of, when he first sees it: its painting comes out of the dark, very slowly comes nearer, and its name is written under it, with what it does. Two plates of iron under that: he takes it, or he leaves it there. Nothing else is asked afterwards (marks.js, grants).
//
//   await ui.unveils({ art, t })      t: the thing      -> 'take', 'leave', or null: he could not look at it to the end
//     by, turn, picked, drives        several of them see it: as in meet.js. Whoever has found it answers, and the others see what he answers
//   Turned on its side: the painting on the left, the words and the two plates on the right.
const COMES = 2.4, NAMED = 1.1, INKS = 0.9, TELLS = 1.9, ASKS = 0.9, GOES = 0.7, LONG = 11.4, NEARER = 0.07, PICKED = 0.75, OVER = 1.34, LIFTS = 0.1;           // seconds: out of the dark; when its name begins, and how long that takes; what it does; the plates, early: whoever knows it does not wait; back into the dark; how long it goes on coming nearer, and how much nearer; how long one sees what somebody else has answered. On its side: how much taller than the screen the painting is. Upright: how far it may go up, in parts of its height, for the dark at its foot (scenes.json, lies) to be behind all that is written
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), make = (cls) => { const e = document.createElement('div'); e.className = cls; return e; };

export async function unveils(ui, { art, t: thing, by = null, turn = null, picked = null, drives = null }) {
  const { clock, audio, texts } = ui, T = texts.UI, el = ui.open('dip', 'black'), scene = new Scene(ui, art); let over = false, t = 0, acc = 1, given = null, used = false, answer; const done = new Promise((ok) => { answer = ok; });
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(given); }; const [ok] = await Promise.all([scene.load(), ui.letters, ui.fonts]); if (over) return done; if (!ok) { ui.close(el); return done; }
  const foot = make('foot7'), { name, effect } = wordsOf(texts, thing), nail = nails(ui, thing), said = make('brief5'), ways = make('pick3'), mark = by && seat(by); said.textContent = effect || ''; nail.el.style.opacity = said.style.opacity = ways.style.opacity = 0;
  let word = null, wide = 0, up = 0; const plates = ['take', 'leave'].map((how) => plate(ui, how === 'take' ? T.takes : T.leave, () => says(how), { how, main: how === 'take', wide: 150 })); ways.append(...plates); if (mark) { ways.append(mark.el); foot.classList.add('many'); } if (turn) { ways.classList.add('theirs'); ways.style.pointerEvents = 'none'; }
  foot.append(nail.el, said, ways); el.append(scene.canvas, foot); scene.canvas.style.transformOrigin = '50% 45%';
  const fit = () => {
    scene.fit({ over: OVER, side: true }); lifts(); foot.style.left = ui.flat ? `${Math.round(ui.vw * SIDE)}px` : ''; const room = ui.flat ? ui.vw * (1 - SIDE) - ui.safe.r : ui.vw; for (const b of plates) b.style.width = `${Math.min(176, (room - 42) / 2)}px`; if (room === wide) return;
    wide = room; word?.el.remove(); word = new Word(name, { face: 'big', size: ui.vh < 700 ? 40 : 48, seed: name.length, width: room - 36, worn: 0.4 }); foot.prepend(word.el); word.set(clamp((t - NAMED) / INKS), 1.15); lifts();
  }, lifts = () => { up = ui.flat ? 0 : clamp((scene.d.lies ?? 0.6) * scene.vh - foot.offsetTop, 0, LIFTS * scene.vh); };
  fit(); el.refit = fit; audio?.play?.('whisper', { gain: 0.26, rate: 0.42 }); audio?.stuff?.('halo', { dur: 5, gain: 0.12, rate: 0.4 });
  let hit = false; clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over) { scene.come = ease(clamp(t / COMES)); const k = clamp((t - NAMED) / INKS); word.set(k, 1.15); scene.hush = Math.max(ease(k), ease(clamp((t - ASKS) / 0.5))); if (k >= 1 && !hit) { hit = true; nail.drive(); } said.style.opacity = clamp((t - TELLS) / 0.4); ways.style.opacity = clamp((t - ASKS) / 0.35); }
    if (!ui.still) scene.canvas.style.transform = `translateY(${(-up).toFixed(1)}px) ${scene.pans(t / LONG)} scale(${(1 + NEARER * ease(clamp(t / LONG))).toFixed(4)})`; if (acc > 0.022) { scene.draw(acc); acc = 0; }
  });

  // What he answers. Before the plates are there, a finger on them is not an answer.
  function says(how) { if (over || used || turn || t < ASKS) return; used = true; given = how; picked?.(how, how); ui.buzz(how === 'take' ? 14 : 8); if (how === 'take') handled(ui, thing); else ui.sound('ui_tick', { gain: 0.5 }); leave(); }
  if (turn) (async () => { const p = await turn(); if (over) return; const b = p && plates.find((q) => q.dataset.how === p.how); if (b) { t = Math.max(t, ASKS + 0.35); b.classList.add('lit', 'chosen3'); b.append(mark.el); ui.sound('ui_tick', { gain: 0.5 }); await clock.wait(PICKED); } leave(); })();
  // A finger anywhere else: all that there is to read is there at once, and the plates answer it.
  const hurries = (e) => { if (over || turn || t < ASKS || e.target.closest?.('button')) return; t = Math.max(t, TELLS + 0.4); for (const b of plates) b.onlit(true); clock.wait(0.22).then(() => { for (const b of plates) b.onlit(false); }); }; el.addEventListener('pointerup', hurries);
  el.keys = { ok: () => says('take'), no: () => says('leave') };
  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; const from = scene.come; await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; foot.style.opacity = 1 - k; }); ui.close(el); }
  // Whoever is only looking goes when the other one has gone, and has seen what he answered before that.
  el.state = { scene, leave: () => { if (!ways.querySelector('.chosen3')) leave(); }, plate: (how) => { const r = plates.find((b) => b.dataset.how === how).getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; } }; drives?.(el.state);
  return done;
}
