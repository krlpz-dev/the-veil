import { Word } from './word.js';
import { switches } from './pause.js';
import { Vapour } from './vapour.js';

// Somebody in white stands in the dark and prays, or waits. She opens her eyes when one arrives, and looks at whoever is there. Her veils never stop moving.
// One touch on the word: she shuts them again, goes away in her own light, and the light takes everything.
//   el.begin()   the same without a touch: the first of them has begun, on another phone.  el.white: a promise, kept when there is nothing but white.
// The corner at the bottom right belongs to ui.party (party.js). The white stays until somebody takes it: the words (tale.js), or the game (ui.reveal).
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const COMES = 2.6, LOOKS = [2.2, 3.1];                                        // she takes shape; she opens her eyes, from, to
const GOES = 2.3, LIDS = [0.05, 0.6], LEAVES = [0.25, 1.75], WHITE = [0.8, 2.3];         // from the touch: all of it; her eyes; her; the white
const REST = 0.26;                                                            // the light between her hands when nothing happens

export async function title(ui, { open = false, ready = null } = {}) {
  const { clock, texts, ease } = ui, el = ui.open('title', 'black'), air = (ui.vapour ||= new Vapour()).fit(ui.vw, ui.vh), call = open ? texts.UI.again : texts.UI.begin;
  let kept = !ready, here = -1, t = 0, acc = 0, dark = 1; if (ready) Promise.resolve(ready).catch(() => {}).then(() => { kept = true; });
  el.append(air.canvas); air.canvas.style.opacity = 0; const pic = air.load(ui.base).then((ok) => { if (ok) here = 0; });
  await ui.letters; if (ui.screen !== el) return;

  let name, sw = [], yes, all; const pressed = new Promise((ok) => { yes = ok; }), begin = () => { if (!yes) return; yes(); yes = null; ui.party?.leaves?.(); }; el.begin = begin; el.white = new Promise((ok) => { all = ok; });
  const word = ui.choice(call, () => { if (!yes) return; ui.audio?.unlock?.(); begin(); ui.party?.begins?.(); }, { size: Math.min(56, ui.vh * 0.06), seed: 4, sound: null }); word.style.cssText = 'position:absolute;left:50%;transform:translate(-50%,-50%);padding:26px 54px'; word.onlit = (on) => { word.on = on; }; el.append(word);
  const lay = () => {
    const { vw, vh } = ui, head = document.createElement('div'); name?.el.parentElement?.remove(); sw.forEach((s) => s.remove()); air.fit(vw, vh); word.style.top = `${Math.round(vh * 0.915 - ui.safe.b * 0.7)}px`;
    head.className = 'mid'; head.style.top = `${Math.round(vh * 0.041 + ui.safe.t * 0.8)}px`; name = new Word(texts.TITLE || 'The Veil', { face: 'big', size: Math.min(vw * 0.24, vh * 0.115, 118), worn: 0.6, tone: 255, seed: 29, dir: 2, width: vw }); head.append(name.el); sw = switches(ui, el, true); el.append(head);
  };
  lay(); el.keys = { ok: () => word.click() }; ui.party?.mount?.(el, { call: word }); el.refit = () => { lay(); acc = 1; ui.party?.refresh?.(true); };

  // A finger on her: the light goes there, and the veils make way.
  const touch = [0, 0, 0]; let held = false; const point = (e) => { touch[0] = e.clientX; touch[1] = e.clientY; };
  el.addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) return; held = true; point(e); }); el.addEventListener('pointermove', (e) => { if (held) point(e); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { held = false; });

  const s = { gone: 1, light: 0, lids: 1, rays: 0, white: 0 }; let left = -1, blink = 7, shut = -1, waits = 0;
  const paint = () => { air.lady({ t, ...s, touch, tall: 1.12 + 0.05 * (1 - Math.exp(-t / 40)) }); };
  const stop = clock.add((dt, age) => {
    if (ui.screen !== el) return false; if (left < 0) { name.set(smooth(0.2, 1.5, age)); word.word.set(smooth(1.2, 2.1, age), word.on ? 1.5 : 0.94 + 0.1 * Math.sin(age * 1.9)); for (const b of sw) b.ink(smooth(1.6, 2.2, age)); }
    if (here < 0) return; t += dt; here += dt; if (dark > 0) { dark = Math.max(0, dark - dt * 3); air.canvas.style.opacity = 1 - dark; }
    touch[2] += ((held ? 1 : 0) - touch[2]) * Math.min(1, dt * (held ? 4 : 1.6)); s.rays += ((kept ? 1 : clamp(ui.progress || 0) * 0.96) - s.rays) * Math.min(1, dt * 3);        // the ring behind her head fills while the night is on its way
    const come = ease.smooth(clamp(here / (ui.still ? 0.4 : COMES)));
    if (left < 0) {
      s.gone = 0.78 * (1 - come); s.light = REST * (0.35 + 0.65 * come) + 0.05 * Math.sin(t * 1.35) + 0.02 * Math.sin(t * 3.1) + (waits ? 0.16 + 0.10 * Math.sin(t * 2.6) : 0);
      if ((blink -= dt) < 0) { blink = 4.5 + Math.random() * 6; shut = 0; } if (shut >= 0) { shut += dt; if (shut > 0.6) shut = -1; }
      s.lids = Math.max(1 - smooth(LOOKS[0], LOOKS[1], here), shut < 0 ? 0 : smooth(0, 0.15, shut) * (1 - smooth(0.2, 0.55, shut)), waits ? smooth(0, 0.7, (waits += dt)) : 0);
    }
    if ((acc += dt) < (left < 0 ? 1 / 45 : 0)) return; acc = 0; paint();
  });

  clock.wait(3.4).then(() => ui.audio?.keep?.('halo', 3.4, 1)); await pressed; if (ui.screen !== el) return;
  // ---- the word is touched
  el.keys = {}; word.style.pointerEvents = 'none'; for (const b of sw) b.remove(); el.onbegin?.(); ui.sound('ui_confirm', { gain: 0.7 }); ui.buzz(14); const w0 = word.word.ink, n0 = name.ink; left = 0; clock.run(0.3, (k) => word.word.set(w0 * (1 - k)));
  if (!kept) { left = -1; waits = 0.001; word.word.set(0); word.word.set = () => {}; while (!kept && ui.screen === el) await clock.wait(0.05); if (ui.screen !== el) return; left = 0; }          // she has heard. The night is not there yet
  const from = { ...s }, long = ui.still ? 0.9 : GOES; ui.audio?.stuff?.('halo', { dur: 3.4, gain: 0.5 }); ui.audio?.stuff?.('cloth', { dur: 0.9, gain: 0.14, delay: 0.3 }); ui.audio?.play?.('light_in', { gain: 0.3, rate: 0.7 }); ui.buzz([0, 500, 12, 260, 16, 200, 22, 150, 30]);
  if (here < 0) await Promise.race([pic, clock.wait(0.2)]);
  await clock.run(long, (k) => {
    const q = (k * GOES), go = smooth(LEAVES[0], LEAVES[1], q), l = clamp((q - 0.1) / 1.5); name.set(n0 * (1 - smooth(0.1, 0.9, q)));
    s.lids = Math.max(from.lids, smooth(LIDS[0], LIDS[1], q)); s.gone = ui.still ? 0 : Math.max(from.gone, (0.12 + 0.88 * go) * smooth(0, 0.3, q)); s.light = from.light + (1.15 - from.light) * l * l; s.white = clamp((q - WHITE[0]) / (WHITE[1] - WHITE[0])) ** 1.15;
  });
  stop(); s.white = 1; paint(); ui.started = true; el.style.pointerEvents = 'none'; air.forget('uPic', 'uMap'); if (!air.on) air.canvas.style.display = 'none'; all();
}
