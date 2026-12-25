import { Word } from './word.js';
import { switches } from './pause.js';
import { door } from './book.js';
import { tongues } from './tongue.js';
import { Vapour } from './vapour.js';
import { choose, kept as song, noted, wanted } from './song.js';

// Somebody in white stands in a wood at night, beside a great trunk, turned towards whoever is there. One guesses a face under the cloth, and that it breathes. The wind never lets go of her veils.
// One touch on the word: the wind takes her away in her own light, the ends of the cloth first, her face and her heart last, and the light takes everything.
//   kept: there is a life he has left without meaning to (src/game/kept.js). Two words then: the first one takes him back to it, the second one begins another. kept(): called for the first one; true when he has to wait for the others, and el.begin() will come from them.   Resolves with 'back' or 'new'.
//   el.begin()   the same without a touch: the first of them has begun, on another phone.  el.white: a promise, kept when there is nothing but white.
// The corner at the top right opens his profile (book.js), the one at the bottom right belongs to ui.party (party.js), the one at the bottom left to the language (tongue.js). The white stays until somebody takes it: the words (tale.js), or the game (ui.reveal).
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const COMES = 3.2, BREATHES = 4.8;                                            // the light climbs on her, from the ground to her face; from one breath to the next
const GOES = 2.7, LEAVES = 2, WHITE = [1.05, 2.7];                            // from the touch: all of it; she is gone; the white, from, to
const REST = 0.26;                                                            // what she gives off when nothing happens

// All that she needs, before anybody looks at her. A promise.
export const readies = async (ui) => { const air = (ui.vapour ||= new Vapour()); await Promise.all([ui.letters, air.load(ui.base)]); await air.wood; };

export async function title(ui, { open = false, ready = null, kept: life = null } = {}) {
  const { clock, texts, ease } = ui, el = ui.open('title', 'black'), air = (ui.vapour ||= new Vapour()).fit(ui.vw, ui.vh), call = () => (life ? texts.UI.rejoin : open ? texts.UI.again : texts.UI.begin), big = () => (life ? Math.min(33, ui.vw * 0.084) : Math.min(56, ui.vh * (ui.flat ? 0.12 : 0.06))), foot = () => (ui.flat ? 0.89 : ui.vw < 350 ? 0.85 : 0.915);          // on a narrow screen the word goes above what is in the corners
  let kept = !ready, here = -1, t = 0, acc = 0, dark = 1; if (ready) Promise.resolve(ready).catch(() => {}).then(() => { kept = true; });
  el.append(air.canvas); air.canvas.style.opacity = 0; const pic = air.load(ui.base).then((ok) => { if (ok) here = 0; });
  await ui.letters; if (ui.screen !== el) return;

  // A browser says nothing before it is touched. With a piece of music to play, that touch is asked for in the dark, and she comes with the music.
  let deaf = noted() && !open && !navigator.userActivation?.hasBeenActive, born = 0; const hears = () => { if (!deaf) return; deaf = false; born = -1; listen.remove(); word.style.display = ''; }, low = (at) => `position:absolute;left:50%;transform:translate(-50%,-50%);top:${Math.round(ui.vh * at - ui.safe.b * 0.7)}px;`;
  let name, sw = [], yes, all, piece = null, told = ''; const pressed = new Promise((ok) => { yes = ok; }), begin = () => { if (!yes) return; hears(); yes(); yes = null; ui.party?.leaves?.(); }; el.begin = begin; el.white = new Promise((ok) => { all = ok; });
  let how = 'new'; const word = ui.choice(call(), () => { if (!yes) return; ui.audio?.unlock?.(); if (life) { how = 'back'; if (life()) return; begin(); return; } begin(); ui.party?.begins?.(); }, { ...(life && { face: 'small' }), size: big(), seed: 4, sound: null }), other = life && ui.choice(texts.UI.fresh, () => { if (!yes) return; ui.audio?.unlock?.(); how = 'new'; begin(); ui.party?.fresh?.(); ui.party?.begins?.(); }, { face: 'small', size: big(), seed: 6, sound: null });
  if (other) { other.style.cssText = 'position:absolute;left:50%;transform:translate(-50%,-50%);padding:12px 40px'; other.onlit = (on) => { other.on = on; }; el.append(other); }
  word.style.cssText = `position:absolute;left:50%;transform:translate(-50%,-50%);padding:${life ? '12px 24px' : '26px 54px'}`; word.onlit = (on) => { word.on = on; }; el.append(word);
  const listen = ui.choice(texts.SONG.listen, null, { size: big(), seed: 4 }); if (deaf) { word.style.display = 'none'; el.append(listen); for (const n of ['pointerup', 'click']) el.addEventListener(n, hears); }
  const lay = () => {
    const { vw, vh } = ui, head = document.createElement('div'); name?.el.parentElement?.remove(); sw.forEach((s) => s.remove()); air.fit(vw, vh); for (const b of [word, listen, other]) if (b && b.word.o.size !== big()) { b.word.o.size = big(); b.word.build(); } const base = Math.round(vh * foot() - ui.safe.b * 0.7); word.style.top = `${base - (life ? (ui.flat ? 46 : 56) : 0)}px`; if (other) other.style.top = `${base}px`;
    head.className = 'mid'; head.style.pointerEvents = 'none'; head.style.top = `${Math.round(vh * 0.041 + ui.safe.t * 0.8)}px`; name = new Word(texts.TITLE || 'The Veil', { face: 'big', size: Math.min(vw * 0.24, vh * (ui.flat ? 0.165 : 0.115), 118), worn: 0.6, tone: 255, seed: 29, dir: 2, width: vw }); head.append(name.el); sw = [...switches(ui, el, true), door(ui, el, { icon: 'profile', wide: true, css: 'right:calc(10px + var(--r));top:calc(8px + var(--t));--wide:calc(-8px - var(--t)) calc(-10px - var(--r)) -44px -38px' })]; el.append(head); listen.style.cssText = low(foot()) + 'pointer-events:none'; told = '';
  };
  lay(); el.keys = { ok: () => (deaf ? hears() : word.click()) }; ui.party?.mount?.(el, { call: word, other });
  const own = tongues(ui, el, () => { for (const [b, text] of [[word, call()], [listen, texts.SONG.listen], ...(other ? [[other, texts.UI.fresh]] : [])]) b.says(text); el.refit(); }); el.refit = () => { lay(); acc = 1; ui.party?.refresh?.(true); };

  // The music, for whoever has put some in this browser (song.js).
  const plays = (v) => { if (v && ui.screen === el) { piece = v; ui.audio?.theme?.(v.file, { at: v.at }); } return v; }, tune = song().then(plays).catch(() => null).then((v) => { if (!v) hears(); return v; });
  // ?song: one line says whether there is a piece and whether one hears it. A touch on it asks for a file.
  const tells = () => {
    const s = ui.audio?.song, S = texts.SONG, name = piece ? (piece.name.length > 24 ? piece.name.slice(0, 23) + '…' : piece.name) : '', here = piece && !s?.bad, how = !piece ? S.choose : !here ? S.bad : !ui.settings.sound ? S.off : deaf ? name : s?.on || s?.asks ? texts.fill(S.plays, { name }) : S.touch;
    if (how === told) return; told = how; el.music?.remove(); const m = el.music = ui.choice(how, () => { choose().then(plays); }, { face: piece ? 'small' : 'big', size: piece ? 34 : 40, seed: 9, sound: null }); m.style.cssText = low(0.836) + 'padding:14px 40px'; m.word.set(1); el.append(m);
  };
  let knows = false; if (wanted) tune.then(() => { knows = true; });

  // A finger on her: the light goes there, and the veils make way.
  const touch = [0, 0, 0]; let held = false; const point = (e) => { touch[0] = e.clientX; touch[1] = e.clientY; };
  el.addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) return; held = true; point(e); }); el.addEventListener('pointermove', (e) => { if (held) point(e); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { held = false; });

  const s = { gone: 1, light: 0, rise: 0, breath: 0, white: 0, deep: 0 }; let left = -1, waits = 0;
  const paint = () => { air.lady({ t, ...s, touch, tall: 1 + 0.03 * (1 - Math.exp(-t / 40)) }); };
  const stop = clock.add((dt, age) => {
    if (ui.screen !== el) return false; if (born < 0) born = age; if (left < 0) { name.set(smooth(0.2, 1.5, age)); (deaf ? listen : word).word.set(smooth(1.2, 2.1, age - born), word.on ? 1.5 : 0.94 + 0.1 * Math.sin(age * 1.9)); other?.word.set(deaf ? 0 : smooth(1.4, 2.3, age - born), other.on ? 1.5 : 0.8); for (const b of sw) b.ink(smooth(1.6, 2.2, age)); own.ink(smooth(1.6, 2.2, age)); if (knows) tells(); if (deaf && ui.audio?.song?.on) hears(); }
    if (here < 0 || deaf || el.covered) return; t += dt; here += dt; if (dark > 0) { dark = Math.max(0, dark - dt * 3); air.canvas.style.opacity = 1 - dark; }
    touch[2] += ((held ? 1 : 0) - touch[2]) * Math.min(1, dt * (held ? 4 : 1.6)); const come = clamp(here / (ui.still ? 0.4 : COMES)), to = Math.min(ease.smooth(come), kept ? 1 : 0.12 + 0.66 * clamp(ui.progress || 0));
    if (air.deep) s.deep += (smooth(0.3, 1, come) - s.deep) * Math.min(1, dt * 1.5);                    // the dark round her was full of trees
    s.rise += (to - s.rise) * Math.min(1, dt * 3.5); s.breath = Math.sin((t / BREATHES) * Math.PI * 2) * smooth(0.2, 1, come);                    // the light stops on its way up while the night is not there yet, and her face is the last thing it finds
    if (left < 0) { s.gone = 0.34 * (1 - smooth(0, 0.8, come)); s.light = REST * (0.35 + 0.65 * come) + 0.05 * Math.sin(t * 1.35) + 0.02 * Math.sin(t * 3.1) + (waits ? 0.16 + 0.10 * Math.sin((waits += dt) * 2.6) : 0); }
    if ((acc += dt) < (left < 0 ? 1 / 45 : 0)) return; acc = 0; paint();
  });

  clock.wait(3.4).then(() => ui.audio?.keep?.('halo', 3.4, 1)); await pressed; if (ui.screen !== el) return;
  // ---- the word is touched
  el.keys = {}; word.style.pointerEvents = 'none'; other?.remove(); el.music?.remove(); for (const b of sw) b.remove(); own.remove(); el.onbegin?.(); ui.sound('ui_confirm', { gain: 0.7 }); ui.buzz(14); const w0 = word.word.ink, n0 = name.ink; left = 0; clock.run(0.3, (k) => word.word.set(w0 * (1 - k)));
  if (!kept) { left = -1; waits = 0.001; word.word.set(0); word.word.set = () => {}; while (!kept && ui.screen === el) await clock.wait(0.05); if (ui.screen !== el) return; left = 0; }          // she has heard. The night is not there yet
  const from = { ...s }, long = ui.still ? 0.9 : GOES; ui.audio?.stuff?.('halo', { dur: 3.4, gain: 0.5 }); ui.audio?.stuff?.('cloth', { dur: 0.9, gain: 0.14, delay: 0.3 }); ui.audio?.play?.('light_in', { gain: 0.3, rate: 0.7 }); ui.buzz([0, 500, 12, 260, 16, 200, 22, 150, 30]);
  if (here < 0) await Promise.race([pic, clock.wait(0.2)]);
  await clock.run(long, (k) => {
    const q = (k * GOES), go = clamp(q / LEAVES) ** 1.1, l = clamp((q - 0.1) / 1.5); name.set(n0 * (1 - smooth(0.1, 0.9, q)));
    s.gone = ui.still ? 0 : Math.max(from.gone, go); s.rise = from.rise + (1 - from.rise) * clamp(q / 0.5); s.light = from.light + (0.9 - from.light) * l * l; s.white = clamp((q - WHITE[0]) / (WHITE[1] - WHITE[0])) ** 1.15;
  });
  stop(); s.white = s.rise = 1; paint(); ui.started = true; el.style.pointerEvents = 'none'; air.leave(); if (!air.on) air.canvas.style.display = 'none'; all();
  return how;
}
