import { Scene } from './scene.js';
import { Word } from './word.js';

// A corrupted jewel, the first time its casket is open: its painting comes out of the dark, very slowly comes nearer, and its name is written under it. There is nothing to answer. A touch, and it goes.
//
//   await ui.unveils({ art, name })      drives(state): as in vision.js
const COMES = 2.4, NAMED = 1.5, INKS = 1.1, STAYS = 9, GOES = 0.7, HELD = 1.2, NEARER = 0.07;                              // seconds: out of the dark; when its name begins, and how long that takes; how long it stays by itself; back into the dark; before a touch counts. How much nearer one comes
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);

export async function unveils(ui, { art, name, drives = null }) {
  const { clock, audio } = ui, el = ui.open('dip', 'black'), scene = new Scene(ui, art); let over = false, t = 0, acc = 1, answer; const done = new Promise((ok) => { answer = ok; });
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(null); }; const [ok] = await Promise.all([scene.load(), ui.letters]); if (over) return done; if (!ok) { ui.close(el); return done; }
  const word = new Word(name, { face: 'big', size: ui.vh < 700 ? 40 : 48, seed: name.length, width: ui.vw - 36, worn: 0.4 }); word.el.style.cssText = 'position:absolute;left:50%;bottom:calc(9% + var(--b));transform:translateX(-50%)'; word.set(0);                       // the painting gets darker behind it (scenes.json, lies)
  scene.canvas.style.transformOrigin = '50% 45%'; el.append(scene.canvas, word.el); const fit = () => scene.fit({ over: 1.7 }); fit(); el.refit = fit; audio?.play?.('whisper', { gain: 0.26, rate: 0.42 }); audio?.stuff?.('halo', { dur: 5, gain: 0.12, rate: 0.4 });
  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over) { scene.come = ease(clamp(t / COMES)); word.set(clamp((t - NAMED) / INKS), 1.15); scene.hush = ease(clamp((t - NAMED) / INKS)); }
    if (!ui.still) scene.canvas.style.transform = `${scene.pans(t / (STAYS + COMES))} scale(${(1 + NEARER * clamp(t / (STAYS + COMES))).toFixed(4)})`; if (acc > 0.022) { scene.draw(acc); acc = 0; } if (!over && t > COMES + STAYS) leave();
  });
  const leaves = () => { if (t > HELD && !drives) leave(); }; el.addEventListener('pointerup', leaves); el.keys = { ok: leaves, no: leaves }; el.state = { scene, leave }; drives?.(el.state);
  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; const from = scene.come, ink = clamp((t - NAMED) / INKS); await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; word.set(ink * (1 - k), 1.15); }); ui.close(el); }
  return done;
}
