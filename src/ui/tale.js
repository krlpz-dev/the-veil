import { Word, breaks } from './word.js';
import { long } from './cut.js';
import { grid } from './press.js';
import { Shade } from './shade.js';
import { Vapour } from './vapour.js';

// What happened, before every life: words on nothing, large, in the letters of the title. They come one by one, as somebody would say them, stay as long as it takes to have read them, and make room for the next ones.
// again: he has heard it since he sat down to play. Then it is only said that this is somebody else.
// A touch: those that are missing come at once, then the next paragraph. A touch on Skip, that breathes at the bottom, and it is over.
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const INKS = 0.4, STAY = (n) => 1.3 + n * 0.009, GOES = 0.65, DIES = 1.3;        // seconds: a word takes its ink; a paragraph of n letters stays, then goes; the white of the title goes out
const SAID = (w) => 0.1 + long(w) * 0.026 + (/[.?!…。！？]$/.test(w) ? 0.32 : /[,;:、，]$/.test(w) ? 0.2 : 0);              // from one word to the next
const EM = 43, LINE = 43, LARGE = 74;                                          // dots of the letters: a body, a line. And how large they may be, in css px

// Whole pixels for each dot of the letters, as many as leave all the paragraphs inside the screen.
function fits(all, vw, vh) {
  for (let k = Math.max(1, Math.round((LARGE / EM) * grid.dpr)); ; k--) { const dot = k / grid.dpr, wide = Math.min(vw - 34, EM * dot * 11) / dot, laid = all.map((t) => breaks(t, wide)); if (k === 1 || laid.every((l) => l.wide <= wide && l.lines.length * LINE * dot < vh * 0.62)) return { k, dot, laid }; }
}

// What is heard when a paragraph begins.
export const breathes = (audio) => audio?.stuff?.('halo', { dur: 3.4, gain: 0.1, rate: 0.5 });
// A paragraph on its page, each word on its own piece of paper, as large as in the tale: also for what is said elsewhere in that voice (sells.js). at: when each of them comes, in seconds. shade: over a painting, with a little black around them (shade.js).
export const measure = (ui, all = Object.values(ui.texts.PROLOGUE).filter(Boolean)) => fits(all, ui.vw, ui.vh);
export function writes(ui, page, text, { k, dot }, { laid = breaks(text, Math.min(ui.vw - 34, EM * dot * 11) / dot), seed = 0, mid = 0.455, shade = false } = {}) {
  const { lines } = laid, W = Math.ceil(ui.vw / dot), top = Math.round((ui.vh * mid) / dot - (lines.length * LINE) / 2), words = []; let at = 0; page.replaceChildren();
  lines.forEach((l, y) => { for (const { text: said, x } of l.words) { const w = new Word(said, { face: 'big', size: (EM * k) / grid.dpr, width: 4000, seed: 11 + words.length * 5 + seed * 31, worn: 0.5, tone: 255 }); w.el.style.cssText = `position:absolute;left:${(Math.round((W - l.wide) / 2) + x - 3) * dot}px;top:${(top + y * LINE - 3) * dot}px`; w.at = at; at += SAID(said); if (shade) page.prepend((w.shade = new Shade(w, Math.round((W - l.wide) / 2) + x - 3, top + y * LINE - 3)).el); words.push(w); page.append(w.el); } }); return words;
}
export const inks = (words, said, gone = 0) => { for (const w of words) { const k = clamp((said - w.at) / INKS), s = k * k * (3 - 2 * k); w.set(s * (1 - gone), 0.7 + 0.5 * k); w.shade?.set(s * (1 - gone)); } };

export async function tale(ui, again = false) {
  const { clock, texts, audio } = ui, all = Object.values(again ? texts.PROLOGUE_NEXT : texts.PROLOGUE).filter(Boolean), white = ui.screen?.dataset.name === 'title', el = ui.open('tale', 'black');
  let over; const done = new Promise((ok) => { over = ok; }); el.onclose = () => over();
  const heard = []; let left = false, hurry = false; const leave = () => { left = true; for (const s of heard) s?.stop?.(0.5); };
  const next = document.createElement('button'); next.type = 'button'; next.tabIndex = -1; next.setAttribute('aria-hidden', 'true'); next.style.cssText = 'position:absolute;inset:0'; ui.tap(next, () => { hurry = true; }, { sound: null, after: 0.3 });
  const skip = ui.choice(texts.UI.skip, leave, { size: 38, seed: 6, worn: 0.35, fast: true }); skip.style.cssText = 'position:absolute;left:50%;bottom:calc(26px + var(--b));transform:translateX(-50%);padding:14px 60px'; el.keys = { ok: leave, no: leave };
  const live = document.createElement('p'), page = document.createElement('div'); live.className = 'spoken'; live.setAttribute('role', 'status'); page.setAttribute('aria-hidden', 'true'); page.style.cssText = 'position:absolute;inset:0;pointer-events:none';
  // The white in which she left goes out by itself, dot after dot.
  const air = white && (ui.vapour ||= new Vapour()).on ? ui.vapour : null; let light = air ? 1 : 0; const pales = () => air.lady({ t: 0, gone: 1, white: 1, dim: light }); if (air) { air.canvas.style.display = ''; air.canvas.style.opacity = 1; el.append(air.canvas); pales(); }
  el.append(page, next, skip, live); await Promise.race([ui.letters, clock.wait(1.6)]); if (ui.screen !== el) return done;

  let size = measure(ui, all), words = [], i = -1, t = 0, age = 0, said = 0, phase = 'dark', gone = 0, shown = 0;          // age: of the phase; said: how far one has come in the paragraph, in seconds
  const lay = () => { words = writes(ui, page, all[i], size, { laid: size.laid[i], seed: i }); };
  const opens = (n) => { i = n; said = gone = 0; phase = 'come'; hurry = false; live.textContent = all[i]; lay(); heard.push(breathes(audio)); };
  const paint = () => inks(words, said, gone);
  el.refit = () => { air?.fit(ui.vw, ui.vh); size = measure(ui, all); if (i >= 0) { lay(); paint(); } }; audio?.loop?.('amb_ruines_2', { gain: 0.42, fade: 2.2, after: 1.5 });
  await new Promise((ok) => {
    clock.add((dt) => {
      if (ui.screen !== el) { ok(); return false; } t += dt; age += dt;
      if (light > 0) { light = Math.max(0, light - dt / DIES); if (light > 0) pales(); else air.canvas.remove(); }
      if (phase === 'dark') { if (left) { ok(); return false; } if (age > (air ? DIES * 0.75 : 0.35)) opens(0); }
      else if (phase === 'come') { said += dt * (hurry ? 9 : 1); paint(); if (left) phase = 'go'; else if (said >= words.at(-1).at + INKS) { phase = 'stay'; age = 0; hurry = false; } }
      else if (phase === 'stay') { if (age > STAY(long(all[i])) || hurry || left) { phase = 'go'; hurry = false; } }
      else { gone = Math.min(1, gone + dt / GOES); paint(); if (gone >= 1) { if (left || i === all.length - 1) { ok(); return false; } opens(i + 1); } }
      shown = left ? Math.max(0, shown - dt * 5) : Math.min(1, shown + (light < 0.3 ? dt / 0.9 : 0)); skip.word.set(shown, 1.05); skip.style.opacity = 0.66 - 0.34 * Math.cos(t * 2.7);          // softly
    });
  });
  if (ui.screen === el) ui.close(el); return done;
}
