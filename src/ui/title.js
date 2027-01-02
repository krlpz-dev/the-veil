import { boxOf, xOf, yOf } from '../core/glass.js';
import { Word } from './word.js';
import { padlock } from './icons.js';
import { profile as mine } from '../game/profile.js';
import { ASH } from './press.js';
import { dayOf, whoOf } from '../data/daily.js';
import { homeOf } from '../data/homes.js';
import { binds } from './book.js';
import { daily } from './daily.js';
import { stones } from './effigy.js';
import { Vapour } from './vapour.js';
import { guard, noble, scholar } from './moonlit.js';
import { CALM, MUSIC as TUNE, ends } from '../data/film.js';
import { drops, film, reel } from './film.js';
import { choose, kept as song, noted, wanted } from './song.js';

// Somebody in white stands in a wood at night, beside a great trunk, turned towards whoever is there. One guesses a face under the cloth, and that it breathes. The wind never lets go of her veils.
// One touch on the word: the wind takes her away in her own light, the ends of the cloth first, her face and her heart last, and the light takes everything.
// Under her, one line for each thing he can do: another life, back to the others he has been cut off from, the trial of the day (daily.js), the grimoire (book.js), and how he wants it (menu.js). On its side: two columns.
//   kept: there is a life with others he has left without meaning to (src/game/kept.js), and one line more. kept(): called for it; true when he has to wait for the others, and el.begin() will come from them.   Resolves with 'back', 'new', or { day }: the path of that day.
// Nobody touches anything for a while: she goes, the title comes down to the middle, and the film plays (film.js). It ends on that title, which goes back up; then she comes, then the lines. And so on.
//   el.begin()   the same without a touch: the first of them has begun, on another phone.  el.white: a promise, kept when there is nothing but white.
// The corner at the bottom right belongs to ui.party (party.js). At the bottom left, very small, which game this is: two who play together can see whether it is the same. The white stays until somebody takes it: the words (tale.js), or the game (ui.reveal).
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
const COMES = 3.2, BREATHES = 4.8;                                            // the light climbs on her, from the ground to her face; from one breath to the next
const GOES = 2.7, LEAVES = 2, WHITE = [1.05, 2.7];                            // from the touch: all of it; she is gone; the white, from, to
const GLINT = [2.6, 6.5, 2.5];                                               // the light over the path of the day: how long it takes, from one to the next, the first one
const MUSIC = { file: 'title.mp3', fade: 3, rest: 8, goes: 1.4, pad: 'pad_title' };                   // its music: seconds it takes to come, seconds from its end to its beginning (with the last ones, where hardly anything rings any more, that makes ten), seconds it takes to go when a life begins, and what holds meanwhile
const AWAY = 2.5, FLIES = [0.35, 1.7], AFTER = 1.75, SOON = 3;                 // the film: how long everything takes to make room for it; at its end, how long the title stays where it is, how long it takes to its place, when she begins to come; seconds without a touch before one fetches it
const REST = 0.26;                                                            // what she gives off when nothing happens

// Who is there: src/data/homes.js says it. ?home=guard, noble or scholar: that one, whatever has been written or chosen.
const WHO = { dame: { load: (air, base) => air.load(base), draw: (air, s) => air.lady(s), leave: (air) => air.leave() }, guard, noble, scholar };
// ?film=3: after three seconds. ?film=0: never.
const after = typeof location !== 'undefined' && new URLSearchParams(location.search).get('film');
const asked = typeof location !== 'undefined' && new URLSearchParams(location.search).get('home'), shown = (ui) => (Object.hasOwn(WHO, asked) ? WHO[asked] : WHO[homeOf(ui.profile || mine)]);

// All that she needs, before anybody looks at her. A promise.
export const readies = async (ui) => { const air = (ui.vapour ||= new Vapour()); await Promise.all([ui.letters, shown(ui).load(air, ui.base)]); await air.wood; };

export async function title(ui, { ready = null, kept: life = null } = {}) {
  const { clock, texts, ease } = ui, el = ui.open('title', 'black'), air = (ui.vapour ||= new Vapour()).fit(ui.vw, ui.vh), who = () => ui.profile || mine;
  let kept = !ready, here = -1, t = 0, acc = 0, dark = 1; if (ready) Promise.resolve(ready).catch(() => {}).then(() => { kept = true; });
  el.append(air.canvas); air.canvas.style.opacity = 0; let her = shown(ui); const pic = her.load(air, ui.base).then((ok) => { if (ok) here = 0; });
  // He has asked for somebody else (homes.js). Whoever is there stays until the other one can be drawn. Nothing is given back between two of moonlit.js: they are kept under the same names.
  let last = pic; const swaps = () => { last = last.then(async () => { const next = shown(ui), had = her; if (next === had || !yes || ui.screen !== el || !(await next.load(air, ui.base)) || ui.screen !== el) return; if (left >= 0) return; her = next; here = Math.max(here, COMES); if (had === WHO.dame || next === WHO.dame) had.leave(air); paint(); }).catch(() => {}); };
  await ui.letters; if (ui.screen !== el) return;

  // A browser says nothing before it is touched. With a piece of music to play, that touch is asked for in the dark, and she comes with the music.
  let deaf = noted() && !navigator.userActivation?.hasBeenActive, born = 0; const hears = () => { if (!deaf) return; deaf = false; born = -1; listen.remove(); box.style.display = ''; }, low = (at) => `position:absolute;left:50%;transform:translate(-50%,-50%);top:${Math.round(at)}px;`;
  let name, yes, all, piece = null, told = '', how = 'new', top = 0, foot = 0; const pressed = new Promise((ok) => { yes = ok; }), begin = () => { if (!yes) return; hears(); yes(); yes = null; ui.party?.leaves?.(); }; el.begin = begin; el.white = new Promise((ok) => { all = ok; });

  // ---- what he can do
  // Over her: she waits. A life that begins on another phone meanwhile takes everything away.
  const over = async (fn) => { if (!yes || el.covered) return null; const { keys, refit } = el, { vw, vh } = ui; el.covered = true; ui.audio?.unlock?.(); let r = null; try { r = await fn(); } catch (e) { console.error('[ui]', e); } el.covered = false; if (ui.screen !== el || !yes) return null; el.keys = keys; el.refit = refit; for (const l of lines) l.mark?.(); if (vw !== ui.vw || vh !== ui.vh) el.refit(); return r; };
  const fresh = () => { if (!yes) return; ui.audio?.unlock?.(); how = 'new'; begin(); if (life) ui.party?.fresh?.(); ui.party?.begins?.(); }, back = () => { if (!yes) return; ui.audio?.unlock?.(); how = 'back'; if (life()) return; begin(); };
  const today = async () => { if (!yes || el.covered) return; if (shut()) { ui.sound('ui_confirm', { gain: 0.8 }); await asks('day'); return; } ui.audio?.unlock?.(); strikes(); quiet(); const day = dayOf(), r = await over(() => daily(ui, el, { day, who: whoOf(day), days: who().p.days })); if (r !== 'goes') { if (yes && ui.screen === el) sings(); return; } how = { day }; begin(); if (life) ui.party?.fresh?.(); };
  // What is not free yet (src/game/shop.js): a touch on it says what there is to buy. The life that waits behind the knight goes on once it is bought.
  const shut = () => !!ui.shop?.shut, asks = (why) => over(() => ui.sells(why === 'road' ? { host: el, why } : { host: el, lines: texts.SHOP[why] })).then((how) => { ui.party?.refresh?.(true); return how; }), waited = ui.sill?.read() || null, goesOn = async () => { if (!yes || el.covered) return; if (shut() && (await asks('road')) !== 'bought') return; if (!yes) return; how = { sill: waited }; begin(); if (life) ui.party?.fresh?.(); }; el.asks = asks;
  // The music of the game, or the one he has put here (song.js): it leaves as soon as he goes for a life, and comes back if he does not.
  let own = null; const sings = () => { if (own) ui.audio?.theme?.(own.file, { at: own.at }); else if (own === false) ui.audio?.theme?.((ui.audio.base || '') + MUSIC.file, { fade: MUSIC.fade, rest: MUSIC.rest, pad: MUSIC.pad }); }, quiet = () => ui.audio?.theme?.(null, { fade: MUSIC.goes }), strikes = () => { if (!ui.audio?.iron?.('great', { gain: 0.5 })) ui.sound('ui_confirm', { gain: 0.7 }); };
  ui.audio?.irons?.();
  const box = document.createElement('div'), lines = [['new', () => texts.UI.fresh, fresh], life && ['back', () => texts.UI.resume, back], waited && ['sill', () => texts.SHOP.sill, goesOn], ['day', () => texts.DAILY.title, today], ['marks', () => texts.STIGMATA.title, () => over(() => ui.stigmata({ host: el, profile: who() }))], ['book', () => texts.BOOK.title, () => over(() => ui.book({ host: el })), () => who().p.fresh.length > 0], ['menu', () => texts.MENU.title, () => over(() => ui.menu({ host: el, spoken: () => { for (const l of lines) l.b.says(l.text()); place(); }, picked: swaps }))]].filter(Boolean).map(([id, text, fn, news], i) => {
    const plain = ['marks', 'book', 'menu'].includes(id), b = ui.choice(text(), plain ? () => { ui.audio?.unlock?.(); ui.sound('ui_confirm', { gain: 0.8 }); fn(); } : fn, { face: 'small', size: 30, seed: 4 + i, sound: null }), l = { id, text, b, first: id === 'new', mark: news && (() => b.classList.toggle('new6', news())) }; b.dataset.line = id; b.onlit = (on) => { l.on = on; }; l.mark?.(); if (id === 'day' && shut()) { l.lock = padlock(17); b.append(l.lock); l.mark = () => { if (!shut()) l.lock.remove(); }; } box.append(b); return l;
  }), line = Object.fromEntries(lines.map((l) => [l.id, l.b])), shade = document.createElement('div'); box.className = 'lines6'; shade.className = 'shade6'; el.append(shade, box);          // what is under the words is a little darker: she stays, and they can be read
  const listen = ui.choice(texts.SONG.listen, null, { face: 'small', size: 36, seed: 4 }); if (deaf) { box.style.display = 'none'; el.append(listen); for (const n of ['pointerup', 'click']) el.addEventListener(n, hears); }
  const mark = document.createElement('div'); mark.className = 'mark6'; mark.textContent = ui.version || ''; mark.setAttribute('aria-label', `${texts.MENU.version} ${ui.version || ''}`); el.append(mark);
  // Where the lines are: at the foot of the screen, one above the other. On its side there is no height for that.
  const place = () => {
    const { vw, vh, flat, safe } = ui, n = lines.length, cols = flat ? 2 : 1, rows = Math.ceil(n / cols), high = flat ? Math.min(48, vh * 0.115) : Math.min(vh * 0.047, 44), size = flat ? 29 : Math.min(34, vw * 0.082, vh * 0.042), wide = flat ? Math.min(210, vw * 0.27) : Math.min(vw * 0.72, 320);
    foot = Math.round(vh - safe.b - (flat ? 26 : Math.max(44, vh * 0.105))); top = Math.round(foot - high * rows); shade.style.height = `${vh - top + high}px`;
    lines.forEach((l, i) => { const { word } = l.b, big = size; if (word.o.size !== big) { word.o.size = big; word.build(); } l.b.style.cssText = `position:absolute;min-height:0;padding:0;left:${Math.round(vw / 2 + (flat ? (Math.floor(i / rows) ? 1 : -1) * wide * 0.62 : 0) - wide / 2)}px;top:${top + (i % rows) * high}px;width:${wide}px;height:${high}px`; if (l.lock) l.lock.style.left = `${Math.round((wide + word.sheet.w * word.sheet.dot) / 2 + 7)}px`; });
  };
  const lay = () => {
    const { vw, vh } = ui, head = document.createElement('div'); name?.el.parentElement?.remove(); air.fit(vw, vh); place(); listen.style.cssText = low((top + foot) / 2) + 'pointer-events:none'; told = '';
    head.className = 'mid'; head.style.pointerEvents = 'none'; head.style.top = `${Math.round(vh * 0.041 + ui.safe.t * 0.8)}px`; name = new Word(texts.TITLE || 'The Veil', { face: 'big', size: Math.min(vw * 0.24, vh * (ui.flat ? 0.165 : 0.115), 118), worn: 0.6, tone: 255, seed: 29, dir: 2, width: vw }); head.append(name.el); el.append(head); name.el.style.transformOrigin = '0 0';
    const r = boxOf(name.sheet.canvas), o = boxOf(el); own9 = { x: r.left - o.left, y: r.top - o.top, dot: r.width / name.sheet.w }; if (away) name.set(ink); flies();
  };
  // One and the same title: at its place (0), or where the film has it (1), to the dot.
  let own9 = null, down = 0, ink = 0, away = false, calm = 0, wrote = 0, now = 0, halt = null; const flies = (v = down) => { down = v; if (!v) { name.el.style.transform = ''; return; } const c = ends(ui.vw, ui.vh); name.el.style.transform = `translate(${(c.x - own9.x) * v}px,${(c.y - own9.y) * v}px) scale(${1 + (c.dot / own9.dot - 1) * v})`; }, inks = (v, light = 1) => { ink = v; name.set(v, light); }, here9 = () => !!yes && ui.screen === el;
  const makesRoom = async () => {
    const { keys } = el, from = { ...s }, w0 = lines.map((l) => l.b.word.ink), m0 = +mark.style.opacity, h0 = +shade.style.opacity, others = ui.party?.box; let run = null, stopped = false; away = el.covered = true; ink = name.ink; held = false; box.style.pointerEvents = 'none'; if (others) others.style.pointerEvents = 'none';
    halt = () => { stopped = true; run?.stop(); }; el.keys = { ok: halt, no: halt }; ui.audio?.theme?.(null, { fade: 2 });
    // The wind takes her, without any light this time; the title comes down, and something shines on it.
    run = clock.run(AWAY, (k) => { if (!here9() || stopped) return; const q = k * AWAY, dim = 1 - smooth(0, 0.8, q); s.gone = from.gone + (1 - from.gone) * clamp(q / 1.8) ** 1.1; s.light = from.light * (1 - 0.5 * clamp(q / 1.8)); t += 1 / 60; air.canvas.style.opacity = 1 - smooth(0.7, 1.9, q); if (q < 1.95) paint(); lines.forEach((l, i) => { l.b.word.leaves = true; l.b.word.set(w0[i] * dim); l.b.style.setProperty('--k', dim); }); mark.style.opacity = m0 * dim; shade.style.opacity = h0 * dim; if (others) others.style.opacity = dim; inks(1); flies(smooth(0.6, 2.5, q)); }); await run;
    if (!stopped && here9()) { run = clock.run(0.95, (k) => { if (stopped || !here9()) return; name.shine = k; inks(1); }); await run; name.shine = null; if (here9()) inks(1); }
    if (!here9()) return; const seen = !stopped; halt = null; el.keys = {}; let at = null;
    if (seen) at = await film(ui, { host: el, begins: () => { ui.audio?.theme?.(ui.base + 'audio/' + TUNE, { fade: 1.2 }); clock.run(0.5, (k) => { if (away && here9()) inks(1 - k); }); }, at: (q, stuck) => ui.audio?.follows?.(q, stuck), leaves: (d) => ui.audio?.theme?.(null, { fade: d + 0.7 }) });
    if (!here9()) return;
    // And back: the title first, then her, then the lines.
    const wait = at ? AFTER : stopped ? 0.9 : 0.5, was = down; if (at) { inks(1); flies(1); } else if (!stopped) { inks(0); flies(0); } wrote = at || stopped ? -9 : now; born = now + wait; Object.assign(s, { gone: 1, light: 0, rise: 0, white: 0, deep: 0 }); here = -1; dark = 1; calm = 0; const gone = +air.canvas.style.opacity; el.keys = keys; away = false; sings();
    if (at) clock.run(FLIES[1], (k) => { if (here9() && !away) flies(1 - ease.smooth(k)); }, { delay: FLIES[0] }); else if (stopped) clock.run(0.8, (k) => { if (!here9() || away) return; air.canvas.style.opacity = gone * (1 - k); flies(was * (1 - ease.smooth(k))); });
    clock.wait(wait).then(() => { if (!here9() || away) return; here = 0; el.covered = false; }); clock.run(0.6, (k) => { if (others && here9()) others.style.opacity = k; }, { delay: wait + 1.7 }).then(() => { if (!here9()) return; box.style.pointerEvents = ''; if (others) others.style.pointerEvents = ''; });
  };
  // Once the game is here: the stone the survivors are carved in, then the film. The line of a phone is narrow, and he may begin before there is any film.
  let carved = false; if (ready) Promise.resolve(ready).catch(() => {}).then(() => ui.screen === el && stones(ui)).catch(() => {}).then(() => { carved = true; }); else carved = true;
  const rests = (dt) => { const free = !el.covered && !deaf && kept && here >= 0 && now - born > 2.6 && !document.hidden && after !== '0' && (after || !(ui.still || clock.manual)) && (ui.party?.party?.state || 'alone') === 'alone'; if (!free) { calm = 0; return; } calm += dt; const most = +after || CALM; if (calm < Math.min(SOON, most) || !carved) return; const r = reel(ui); if (calm >= most && r.ready && !r.bad) makesRoom(); }, stirs = () => { calm = 0; };
  for (const n of ['pointerdown', 'pointermove', 'pointerup']) el.addEventListener(n, stirs); window.addEventListener('keydown', stirs); el.addEventListener('pointerdown', () => halt?.());
  lay(); el.keys = { ok: () => (deaf ? hears() : (life ? line.back : line.new).click()) }; ui.party?.mount?.(el, { lines: line, at: () => top }); el.refit = () => { lay(); acc = 1; ui.party?.refresh?.(true); };

  // The music, for whoever has put some in this browser (song.js).
  const plays = (v) => { if (ui.screen !== el || (!v && own)) return v; own = v || false; piece = v || null; if (yes) sings(); return v; }, tune = song().catch(() => null).then(plays).then((v) => { if (!v) hears(); return v; });
  // ?song: one line says whether there is a piece and whether one hears it. A touch on it asks for a file.
  const tells = () => {
    const s = ui.audio?.song, S = texts.SONG, name = piece ? (piece.name.length > 24 ? piece.name.slice(0, 23) + '…' : piece.name) : '', here = piece && !s?.bad, how = !piece ? S.choose : !here ? S.bad : !ui.settings.sound ? S.off : deaf ? name : s?.on || s?.asks ? texts.fill(S.plays, { name }) : S.touch;
    if (how === told) return; told = how; el.music?.remove(); const m = el.music = ui.choice(how, () => { choose().then(plays); }, { face: piece ? 'small' : 'big', size: piece ? 30 : 34, seed: 9, sound: null }); m.style.cssText = low(top - 34) + 'padding:14px 40px'; m.word.set(1); el.append(m);
  };
  let knows = false; if (wanted) tune.then(() => { knows = true; });

  // A finger on her: the light goes there, and the veils make way.
  const touch = [0, 0, 0]; let held = false; const point = (e) => { touch[0] = xOf(e); touch[1] = yOf(e); };
  el.addEventListener('pointerdown', (e) => { if (e.target.closest?.('button')) return; held = true; point(e); }); el.addEventListener('pointermove', (e) => { if (held) point(e); }); for (const n of ['pointerup', 'pointercancel']) el.addEventListener(n, () => { held = false; });

  // The path of the day has not been tried yet: its line is as bright as the first one, and a slow light goes over it now and then. Once he has been there it is the grey of a burnt thing until tomorrow, and it still leads to the list.
  const shines = (l, age) => { const calls = !who().p.days[dayOf()], { word } = l.b, pal = calls ? null : ASH; if (word.o.pal !== pal) { word.o.pal = pal; word.drawn = ''; } word.leaves = false; word.shine = calls && !ui.still && !l.on && age > GLINT[2] ? clamp(((age - GLINT[2]) % GLINT[1]) / GLINT[0]) : null; return l.on ? 1.6 : calls ? 1.2 : 1; };
  const s = { gone: 1, light: 0, rise: 0, breath: 0, white: 0, deep: 0 }; let left = -1, waits = 0;
  const paint = () => { her.draw(air, { t, ...s, touch, tall: 1 + 0.03 * (1 - Math.exp(-t / 40)) }); };
  const stop = clock.add((dt, age) => {
    if (ui.screen !== el) return false; now = age; if (born < 0) born = age; if (left === -1 && !away) { rests(dt); if (away) return; name.set(smooth(wrote + 0.2, wrote + 1.5, age)); if (deaf) listen.word.set(smooth(1.2, 2.1, age)); else lines.forEach((l, k) => { const v = smooth(1.2 + k * 0.09, 2 + k * 0.09, age - born); l.b.word.set(v, l.id === 'day' ? shines(l, age - born) : l.on ? 1.6 : l.first ? 1.2 + 0.12 * Math.sin(age * 1.9) : 0.94); l.b.style.setProperty('--k', v.toFixed(2)); }); mark.style.opacity = smooth(1.2, 2.2, age - born); shade.style.opacity = mark.style.opacity * (her.shade ?? 1); if (knows) tells(); if (deaf && ui.audio?.song?.on) hears(); }
    if (here < 0 || deaf || el.covered) return; t += dt; here += dt; if (dark > 0) { dark = Math.max(0, dark - dt * 3); air.canvas.style.opacity = 1 - dark; }
    touch[2] += ((held ? 1 : 0) - touch[2]) * Math.min(1, dt * (held ? 4 : 1.6)); const come = clamp(here / (ui.still ? 0.4 : COMES)), to = Math.min(ease.smooth(come), kept ? 1 : 0.12 + 0.66 * clamp(ui.progress || 0));
    if (air.deep) s.deep += (smooth(0.3, 1, come) - s.deep) * Math.min(1, dt * 1.5);                    // the dark round her was full of trees
    s.rise += (to - s.rise) * Math.min(1, dt * 3.5); s.breath = Math.sin((t / BREATHES) * Math.PI * 2) * smooth(0.2, 1, come);                    // the light stops on its way up while the night is not there yet, and her face is the last thing it finds
    if (left < 0) { s.gone = 0.34 * (1 - smooth(0, 0.8, come)); s.light = REST * (0.35 + 0.65 * come) + 0.05 * Math.sin(t * 1.35) + 0.02 * Math.sin(t * 3.1) + (waits ? 0.16 + 0.10 * Math.sin((waits += dt) * 2.6) : 0); }
    if ((acc += dt) < (left < 0 ? 1 / 45 : 0)) return; acc = 0; paint();
  });

  clock.wait(3.4).then(() => { ui.audio?.keep?.('halo', 3.4, 1); binds(ui); }); await pressed; window.removeEventListener('keydown', stirs); drops(ui); if (ui.screen !== el) return;
  // ---- the word is touched
  el.keys = {}; el.refit = null; el.covered = false; box.style.pointerEvents = 'none'; el.music?.remove(); mark.remove(); el.onbegin?.(); if (away || down || here < 0) { away = true; dark = 0; down = 0; flies(); air.canvas.style.opacity = 1; } for (const o of el.querySelectorAll(':scope>.film9,:scope>.daily,:scope>.menu6,:scope>.marks8,:scope>.persona6')) o.remove(); quiet(); if (!how.day) strikes(); ui.buzz(14); const w0 = lines.map((l) => l.b.word.ink), n0 = name.ink; left = 0; clock.run(0.3, (k) => lines.forEach((l, i) => { l.b.word.leaves = true; l.b.word.set(w0[i] * (1 - k)); l.b.style.setProperty('--k', 0); shade.style.opacity = Math.min(shade.style.opacity, 1 - k); })).then(() => box.remove());
  if (!kept) { left = -2; waits = 0.001; while (!kept && ui.screen === el) await clock.wait(0.05); if (ui.screen !== el) return; left = 0; }          // she has heard. The night is not there yet
  const from = { ...s }, long = ui.still ? 0.9 : GOES; ui.audio?.stuff?.('halo', { dur: 3.4, gain: 0.5 }); ui.audio?.stuff?.('cloth', { dur: 0.9, gain: 0.14, delay: 0.3 }); ui.audio?.play?.('light_in', { gain: 0.3, rate: 0.7 }); ui.buzz([0, 500, 12, 260, 16, 200, 22, 150, 30]);
  if (here < 0) await Promise.race([pic, clock.wait(0.2)]);
  await clock.run(long, (k) => {
    const q = (k * GOES), go = clamp(q / LEAVES) ** 1.1, l = clamp((q - 0.1) / 1.5); name.set(n0 * (1 - smooth(0.1, 0.9, q)));
    s.gone = ui.still ? 0 : Math.max(from.gone, go); s.rise = from.rise + (1 - from.rise) * clamp(q / 0.5); s.light = from.light + (0.9 - from.light) * l * l; s.white = clamp((q - WHITE[0]) / (WHITE[1] - WHITE[0])) ** 1.15;
  });
  stop(); s.white = s.rise = 1; paint(); ui.started = true; el.style.pointerEvents = 'none'; her.leave(air); if (!air.on) air.canvas.style.display = 'none'; all();
  return how;
}
