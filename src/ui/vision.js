import { Scene } from './scene.js';

// A painting that comes out of the dark, stays, and goes: what he sees when he comes in somewhere (game/nave.js). There is nothing to read and nothing to answer. A touch, and it goes.
//
//   await ui.vision({ art })
const COMES = 1.7, STAYS = 3.4, GOES = 0.6, HELD = 0.7;                              // seconds: out of the dark, then whole, back into it; before a touch counts
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);

export async function vision(ui, { art }) {
  const { clock, audio } = ui, el = ui.open('dip', 'black'), scene = new Scene(ui, art); let over = false, t = 0, acc = 1, answer; const done = new Promise((ok) => { answer = ok; });
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(null); }; const ok = await scene.load(); if (over) return done; if (!ok) { ui.close(el); return done; }
  el.append(scene.canvas); scene.fit(); el.refit = () => scene.fit(); audio?.play?.('whisper', { gain: 0.22, rate: 0.5 });
  clock.add((dt) => { if (!el.isConnected) return false; t += dt; acc += dt; if (!over) scene.come = ease(clamp(t / COMES)); if (acc > 0.022) { scene.draw(acc); acc = 0; } if (!over && t > COMES + STAYS) leave(); });
  const leaves = () => { if (t > HELD) leave(); }; el.addEventListener('pointerup', leaves); el.keys = { ok: leaves }; el.state = { scene, leave };
  async function leave() { if (over) return; over = true; el.style.pointerEvents = 'none'; const from = scene.come; await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; }); ui.close(el); }
  return done;
}
