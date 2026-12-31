import { Named, called } from './named.js';
import { Say } from './say.js';
import { Scene } from './scene.js';

// A painting that comes out of the dark, stays, and goes: what he sees when he comes in somewhere (game/nave.js), what he goes through to come into a country (game/gates.js), and what the night shows him now and then (game/views.js). There is nothing to read and nothing to answer. A touch, and it goes.
//
//   await ui.vision({ art, pace })      art: a painting, or several, one after the other      true: he has looked until it went by itself
//     boss            whose painting it is: his name is written at the foot of it, at the same place for all of them (named.js)
//     drives(state)   it is another phone that says when it goes (src/net/show.js), and a touch does nothing here      by, turn: it is what somebody else sees, and who that is is written under it
const PACES = { herald: { comes: 1.1, stays: 2.4, goes: 0.6, held: 0.35, says: 0.3 }, glance: { comes: 0.4, stays: 1.3, goes: 0.4, held: 0.35, says: 0.3 }, look: { comes: 1.7, stays: 3.4, goes: 0.6, held: 0.7, says: 0.22 }, rise: { comes: 2.2, stays: 8.5, goes: 1.5, rests: 4, held: 4, says: 0.25 }, door: { comes: 1.5, stays: 3.2, goes: 0.9, held: 0.6, says: 0.24 }, reaches: { comes: 0.3, stays: 2.6, goes: 0.35, held: 0.6, says: 0.4 }, writes: { comes: 0.25, stays: 6.4, goes: 1.2, held: 1.2, says: 0.3 }, called: { comes: 1.3, stays: 4.6, goes: 0.7, rests: 1.7, held: 0.6, says: 0.24 }, dream: { comes: 2.4, stays: 4.2, goes: 1.3, held: 0.9, says: 0.3 } };      // seconds: out of the dark, then whole, back into it; before a touch counts. rests: how long the eye has been where it was going, before the end. says: how loud it is
const PEN = [[0.16, 0.5], [0.12, 0.3], [0.2, 0.34], [0.1, 0.3], [0.14, 0.42], [0.12, 0.34], [0.18, 0.5], [0.1, 0.8]];                 // how long each stroke of it lasts, and after how long it comes
const FLAT = 2.1;                                                             // on a phone that lies on its side: how much taller than the screen the painting is
const WHOSE = 0.3;                                                              // seconds before one reads who sees it
const FOUND = 1.8;                                                              // seconds, on its side: until his face is above his name
const CALLED = 0.8;                                                             // seconds before his name begins
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);

export async function vision(ui, { art, pace = 'look', boss = null, by = null, turn = null, drives = null }) {
  const arts = [].concat(art), P = boss ? PACES.called : PACES[pace] || PACES.look, { clock, audio } = ui, el = ui.open('dip', 'black'), scene = new Scene(ui, arts[0]); let over = false, turning = false, t = 0, all = 0, acc = 1, n = 0, answer, whole = false; const done = new Promise((ok) => { answer = ok; });
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(whole); }; const [ok] = await Promise.all([scene.load(), boss && ui.letters]); if (over) return done; if (!ok) { ui.close(el); return done; }
  el.append(scene.canvas); const said = boss && called(ui.texts, boss), name = said ? new Named(ui, ...said, { foot: true }) : null; if (name) el.append(name.el); const whose = by && turn && ui.texts.PARTY?.sees ? new Say(ui.texts.PARTY.sees.replace('{who}', by), 'gothic', { size: 20 }) : null; if (whose) { whose.el.style.cssText += `;position:absolute;left:24px;right:24px;bottom:${ui.safe.b + 26}px;text-align:center;margin:0;pointer-events:none;text-shadow:0 0 2px #000,0 0 5px #000,0 0 10px #000`; whose.set(0); el.append(whose.el); } const fit = () => { scene.fit({ over: FLAT }); name?.refit(); }; fit(); el.refit = fit; audio?.play?.('whisper', { gain: P.says, rate: pace === 'glance' ? 0.75 : 0.5 }); if (pace === 'glance') ui.buzz([10, 40, 14]);
  const goes = (k) => { scene.come = k * 0.96; }, out = async () => { const from = scene.come; await clock.run(P.goes, (k) => { goes(from * (1 - ease(k))); name?.goes(k); if (whose) whose.el.style.opacity = 1 - k; }); };
  clock.add((dt) => { if (!el.isConnected) return false; t += dt; all += dt; acc += dt; if (!over && !turning) { scene.come = ease(clamp(t / P.comes)); name?.at(t - CALLED); if (whose && n === 0) whose.set(clamp((t - WHOSE) / 0.5)); } scene.goes = clamp(t / (P.comes + P.stays + P.goes - (P.rests || 0))); if (acc > 0.022) { scene.draw(acc); acc = 0; } if (ui.flat) scene.canvas.style.transform = name ? scene.pans(t / FOUND, 1, 0.24) : scene.pans(t / (P.comes + P.stays), pace === 'glance' ? 0.4 : 1); if (!over && !turning && t > P.comes + P.stays) { if (n < arts.length - 1) next(); else leave(true); } });
  // The next one comes out of the same dark.
  async function next() { turning = true; await out(); if (over) return; const there = await scene.becomes(arts[++n]); if (over) return; if (!there) { ui.close(el); return; } fit(); t = 0; scene.goes = 0; turning = false; }
  // The pen goes on by itself, and stops in the middle of a word.
  if (pace === 'writes') (async () => { for (const [d, q] of PEN) { await clock.wait(q); if (over) return; audio?.stuff?.('nail', { dur: d, gain: 0.34, rate: 0.6 + Math.random() * 0.2 }); } })();
  const leaves = () => { if (all > P.held && !drives) leave(); }; el.addEventListener('pointerup', leaves); el.keys = { ok: leaves }; el.state = { scene, leave }; drives?.(el.state);
  async function leave(end = false) { if (over) return; over = true; whole = end; el.style.pointerEvents = 'none'; await out(); ui.close(el); }
  return done;
}
