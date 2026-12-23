import { closer } from './closer.js';
import { copy, ink, picture } from './fine.js';
import { cross } from './icons.js';
import { image } from './press.js';
import { Say } from './say.js';
import { Scene } from './scene.js';
import { handled, wordsOf } from './stuff.js';
import { Word } from './word.js';

// He kneels at the shore of a breach (game/rift.js). In front of him the black, his left hand if there is something in it for her, and the cape he has on if it is not black already. A touch on one of them and one sees it from close: what it will do, and one plate to press. A cross to get up again.
// What he gives it goes in before his eyes, stays there for a moment, and comes out black.
//
//   await ui.dip({ asks, hand, cape })      'hand', 'cape', or null: nothing
//     asks     one line, when he kneels     hand   { name, line, does }, or null: does, what is written on the plate     cape   { t, line, does }, or null
//   el.state   for whoever drives it: spot('hand' | 'cape'), plate(), leave()
const REST = { hand: { x: -0.225, y: 1.1, tall: 0.98, turn: 0.34 }, alone: { x: -0.13, y: 1.09, tall: 0.98, turn: 0.22 }, cape: { x: 0.125, y: 0.795, tall: 0.235, turn: 0.05, side: -1, sway: 0.012 }, only: { x: 0, y: 0.80, tall: 0.26, turn: 0.03, side: -1, sway: 0.012 } };      // where they are: in heights of the screen (scene.js, HOLD)
const TOUCH = { hand: { x: -0.125, y: 0.815, w: 0.24, h: 0.33 }, alone: { x: -0.03, y: 0.8, w: 0.28, h: 0.34 }, cape: { x: 0.125, y: 0.795, w: 0.2, h: 0.22 }, only: { x: 0, y: 0.8, w: 0.24, h: 0.27 } };      // where a finger finds them
const TIP = 0.045, WRIST = 0.30, LINE = 0.598, BROAD = 0.52;                 // on the picture of his arm: the end of his fingers, his wrist; how high the words are; a screen narrower than this for its height shows what he has smaller, and whole
const COMES = 1.5, GOES = 0.45, TELLS = 0.7, DARK = 0.12, BACK = 0.36;                    // seconds: out of the dark, back into it; until the words. How little of it is left while something is in it
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t), out = (t) => 1 - (1 - t) ** 3, mix = (a, b, k) => a + (b - a) * k, make = (tag, cls) => { const e = document.createElement(tag); e.className = cls; return e; };

// The large engraving of a garment as something that can go into water: what is not joined to its paper is part of it, even where it is dark.
function shaped(img, w = img.width, h = Math.round(img.width * 1.25)) {
  const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h * 2; g.drawImage(img, 0, 0, w, h, 0, 0, w, h); const d = g.getImageData(0, 0, w, h), px = d.data, out_ = new Uint8Array(w * h), go = [], ask = (i) => { if (!out_[i] && px[i * 4] < 20) { out_[i] = 1; go.push(i); } };
  for (let x = 0; x < w; x++) { ask(x); ask((h - 1) * w + x); } for (let y = 0; y < h; y++) { ask(y * w); ask(y * w + w - 1); }
  while (go.length) { const i = go.pop(), x = i % w; if (x) ask(i - 1); if (x < w - 1) ask(i + 1); if (i >= w) ask(i - w); if (i < w * (h - 1)) ask(i + w); }
  for (let i = 0; i < w * h; i++) { const v = out_[i] ? 0 : 255; px[i * 4] = px[i * 4 + 1] = px[i * 4 + 2] = v; px[i * 4 + 3] = 255; } g.putImageData(d, 0, h); return c;
}
// His hand alone, for the wooden frame.
function hand(img) {
  const [x, y, w, h] = [22, 26, 252, 315], c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); c.width = w; c.height = h; const read = (from) => { g.drawImage(img, x, y + from, w, h, 0, 0, w, h); return g.getImageData(0, 0, w, h); }, m = read(img.height / 2).data, d = read(0);
  for (let i = 0; i < w * h; i++) { const a = m[i * 4], v = d.data[i * 4], low = clamp((h - ((i / w) | 0)) / 40); ink(d.data, i, v * (0.2 + 0.8 * low), 0, a); } g.clearRect(0, 0, w, h); g.putImageData(d, 0, 0); return c;
}

export async function dip(ui, page) {
  const { clock, texts, audio } = ui, el = ui.open('dip', 'black'), scene = new Scene(ui, 'pool'), { cape } = page; let over = false, answer, near = null, given = null, said = null, t = 0, acc = 1; const done = new Promise((ok) => { answer = ok; });
  el.quiet = () => true; el.onclose = () => { over = true; scene.leaves(); answer(given); }; const [ok, arm, wool] = await Promise.all([scene.load(), image(`${ui.base}ui/held_hand.webp`), cape && image(`${ui.base}ui/large/${cape.t.id}.webp`), ui.fonts, ui.letters]); if (over) return done;
  const spots = ['hand', 'cape'].filter((w) => page[w]), where = (w) => (spots.length > 1 ? w : w === 'cape' ? 'only' : 'alone'), art = async (w) => (w === 'cape' ? copy(await picture(ui, cape.t), 100, 100) : arm && hand(arm));
  const slim = () => Math.min(1, ui.vw / ui.vh / BROAD), fits = (o, s = slim()) => ({ ...o, x: o.x * s, y: 1 - (1 - o.y) * s, ...(o.tall ? { tall: o.tall * s } : { w: o.w * s, h: o.h * s }) });      // from the middle of the lower edge
  const all = {}; if (ok) for (const w of spots) { const map = w === 'cape' ? wool && shaped(wool) : arm, at = fits(REST[where(w)]); if (map) all[w] = { what: w, at, k: 0, lit: 0, h: scene.holds(Object.keys(all).length, map, { ...at, y: at.y + 0.5 }) }; }

  const x = cross(), stop = make('button', 'icon'); x.set(0.95); stop.type = 'button'; stop.setAttribute('aria-label', texts.PACK.close); stop.style.cssText = 'right:calc(6px + var(--r));top:calc(8px + var(--t))'; stop.append(x.canvas); stop.onlit = (on) => x.set(on ? 1.6 : 0.95); ui.tap(stop, () => leave(), { after: 0.3 }); stop.style.opacity = 0;
  const name = (w) => (w === 'cape' ? wordsOf(texts, cape.t).name : page.hand.name), plates = Object.fromEntries(spots.map((w) => { const b = make('button', 'held3'); b.type = 'button'; b.setAttribute('aria-label', name(w)); b.onlit = (on) => { if (all[w]) all[w].lit = on ? 1 : 0; }; ui.tap(b, () => looks(w), { sound: null, after: 0.8 }); return [w, b]; }));
  el.append(scene.canvas, ...Object.values(plates), stop);
  // Where a finger finds them: css px of the page.
  const box = (w) => { const H = ui.vh, mid = ui.vw / 2, o = fits(TOUCH[where(w)]); return { x: mid + (o.x - o.w / 2) * H, y: (o.y - o.h / 2) * H, w: o.w * H, h: o.h * H }; };
  const fit = () => { scene.fit(); for (const w of spots) { const b = box(w), o = all[w]; if (o && !given) o.h.tall = (o.at = fits(REST[where(w)])).tall; plates[w].style.cssText = `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`; } if (said) said.el.style.top = `${LINE * ui.vh}px`; };
  if (page.asks) { said = new Say(page.asks, 'his'); el.append(said.el); clock.run(0.55, (k) => said?.set(k), { delay: TELLS }); } fit();
  // What the painting cannot show lies there all the same, or at least its name.
  for (const w of spots) if (!all[w]) art(w).then((a) => { const b = box(w); plates[w].append(a && a.width > 1 ? copy(a, b.w, b.h) : new Word(name(w), { face: 'small', size: 30, seed: 3, worn: 0.3 }).el); }, () => {});

  async function looks(w) {
    if (over || near || given || t < 0.8) return; const token = (near = { w }), o = w === 'cape' ? cape : page.hand; if (w === 'cape') handled(ui, cape.t, 0.8); else ui.sound('ui_tick', { gain: 0.4 });
    const picture_ = await art(w); if (over || near !== token) return; if (all[w]) all[w].away = true;
    token.c = await closer(ui, el, { art: picture_, from: box(w), name: name(w), lines: [[o.line, 'effect']], ways: [{ how: w, text: o.does, fn: () => gives(w) }], back: () => { near = null; if (all[w]) all[w].away = false; } }); if (over) token.c.el.remove();
  }

  // ---- it goes in
  const pool = () => { const p = scene.at(...scene.d.pool.by, 0.2); return { x: (p.x - ui.vw / 2) / ui.vh, y: p.y / ui.vh }; };
  async function gives(w) {
    if (given || over) return; const { c } = near; given = w; ui.buzz(14); el.style.pointerEvents = 'none'; await c.shut(true); if (over) return; const o = all[w], other = all[w === 'hand' ? 'cape' : 'hand']; if (said) { const s = said; said = null; clock.run(0.25, (k) => s.fade(k)).then(() => s.el.remove()); } clock.run(0.2, (k) => { stop.style.opacity = 1 - k; });
    if (o) await (w === 'hand' ? reaches(o, other) : sinks(o, other)); if (!over) await leave(true);
  }
  const touches = (k = 1) => { scene.falls(k); audio?.stuff?.('cloth', { dur: 0.5, gain: 0.5 * k, rate: 0.5 }); ui.buzz([10, 30, 16]); };
  // Down to the wrist. The black climbs in it while it is there, and the light goes away from everything else.
  async function reaches(o, other) {
    const { h } = o, a = { x: h.x, y: h.y, turn: h.turn, light: h.light }, L = h.tall, end = 0.30, along = (u) => (0.5 - u) * L, over_ = TIP - 0.03; let in_ = false; audio?.play?.('void_open', { gain: 0.25, rate: 0.6 });
    // u: which point of his arm is where the water is
    const goes = (u, k) => { const p = pool(), y = p.y + 0.022, turn = mix(a.turn, end, k), X = p.x + 0.004 - Math.sin(turn) * along(u), Y = y + Math.cos(turn) * along(u); h.turn = turn; h.x = mix(a.x, X, k); h.y = mix(a.y, Y, k); h.line = k > 0.6 ? y : null; const thick = mix(0.030, 0.066, clamp((u - 0.04) / 0.1)); h.round = [X - h.x + p.x + 0.004 - X - 0.04 * Math.cos(turn) * L / 0.98, thick * L / 0.98]; };
    await clock.run(0.95, (k) => { const e = ease(k); scene.nears = e; h.light = mix(a.light, 1, Math.min(1, k * 4)); goes(over_, e); if (other) other.h.y = other.at.y + 0.5 * e; }); if (over) return;
    await clock.run(0.9, (k) => { const u = mix(over_, WRIST, ease(k)); goes(u, 1); if (!in_ && u > TIP) { in_ = true; touches(1); } scene.under = 0.75 * k; h.wet = Math.max(0, u - 0.05); scene.come = mix(1, BACK, k); }); if (over) return;
    ui.buzz([12, 120, 14, 160, 18]); await clock.run(0.9, (k) => { goes(WRIST + 0.006 * Math.sin(k * 21) * (1 - k), 1); scene.under = 0.75 + 0.25 * k; h.wet = mix(WRIST - 0.05, WRIST + 0.055, k); scene.come = mix(BACK, DARK, ease(k)); h.light = 1 - 0.35 * k; }); if (over) return;
    scene.falls(0.8); await clock.run(0.7, (k) => { goes(mix(WRIST, TIP - 0.10, ease(k)), 1); h.wet = WRIST + 0.055; scene.under = 1 - 0.5 * k; scene.come = mix(DARK, BACK, ease(k)); h.light = 0.65 + 0.35 * k; }); if (over) return; scene.falls(0.45); await clock.wait(0.5);
  }
  // By its own weight, from its hem to its collar. There is nothing for a moment, and then the black gives it back.
  async function sinks(o, other) {
    const { h } = o, a = { x: h.x, y: h.y, tall: h.tall, light: h.light }, big = 0.30; let in_ = false; audio?.stuff?.('cloth', { dur: 0.6, gain: 0.5, rate: 0.8 });
    const goes = (k, down) => { const p = pool(), y = p.y + 0.022; h.tall = mix(a.tall, big, k); h.x = mix(a.x, p.x, k); h.y = mix(a.y, y - big * 0.50 + down * big * 1.06, k) - 0.05 * Math.sin(Math.PI * k) * (1 - down); h.turn = mix(o.at.turn, 0, k) + 0.05 * Math.sin(k * 5) * (1 - k); h.line = k > 0.7 ? y : null; h.round = [0, 0.088 - 0.03 * clamp(down * 1.6 - 0.6)]; };
    await clock.run(0.95, (k) => { const e = ease(k); scene.nears = e; h.light = mix(a.light, 1, Math.min(1, k * 4)); goes(e, 0); h.sway = 0.012 + 0.02 * e; if (other) other.h.y = other.at.y + 0.5 * e; }); if (over) return;
    await clock.run(1.2, (k) => { const d = k * k * 0.35 + k * 0.65; goes(1, d); if (!in_ && d > 0.05) { in_ = true; touches(1); } scene.under = 0.8 * k; h.wet = d - 0.05; h.sway = 0.03 * (1 - k); scene.come = mix(1, BACK, k); }); if (over) return; scene.falls(0.7);
    audio?.play?.('void_open', { gain: 0.3, rate: 0.55 }); ui.buzz([12, 160, 14, 200, 18]); await clock.run(0.95, (k) => { goes(1, 1); scene.under = 0.8 + 0.2 * k; scene.come = mix(BACK, DARK, ease(k)); }); if (over) return; h.wet = 1.4; scene.falls(1);
    await clock.run(1.05, (k) => { goes(1, 1 - out(k)); h.sway = 0.03 * (1 - k) + 0.006; scene.under = 1 - 0.5 * k; scene.come = mix(DARK, BACK, ease(k)); }); if (over) return; scene.falls(0.4); await clock.wait(0.55);
  }

  clock.add((dt) => {
    if (!el.isConnected) return false; t += dt; acc += dt; if (!over && !given) { scene.come = ease(clamp(t / COMES)); scene.hush = ease(clamp((t - 0.4) / 0.7)); const k = clamp((t - 0.55) / 0.35); if (stop.style.opacity !== String(k)) stop.style.opacity = k; if (ui.who?.together && ui.who.sealed) leave(); }
    for (const w of Object.keys(all)) { const o = all[w], { h, at } = o; if (given === w) continue; o.k = clamp(o.k + (t > (w === 'cape' ? 0.7 : 0.5) ? dt / 0.7 : 0)); if (!given) { h.y = at.y + 0.5 * (1 - out(o.k)) + 0.004 * Math.sin(t * 1.3 + (w === 'cape' ? 2 : 0)); h.x = at.x + 0.002 * Math.sin(t * 0.8); h.turn = at.turn + 0.010 * Math.sin(t * 0.9 + 1); } o.gain = (o.gain ?? 1) + ((o.lit ? 1.5 : 1) - (o.gain ?? 1)) * Math.min(1, dt * 16); h.light = o.away ? 0.35 : o.gain; if (given) h.light = 1; }
    if (acc > 0.022) { scene.draw(acc); acc = 0; }
  });
  audio?.stuff?.('cloth', { dur: 0.6, gain: 0.3, rate: 0.6 });

  el.keys = { no: () => (near?.c ? near.c.shut() : leave()) }; el.refit = () => { near?.c?.shut(true); fit(); };
  el.state = { scene, all, leave, spot: (w) => { const b = box(w); return [b.x + b.w / 2, b.y + b.h / 2]; }, plate: () => { const r = el.querySelector('.plate3')?.getBoundingClientRect(); return r ? [r.x + r.width / 2, r.y + r.height / 2] : null; } };

  async function leave(quiet = false) {
    if (over) return; over = true; el.style.pointerEvents = 'none'; near?.c?.shut(true); const from = scene.come; if (!quiet) clock.run(0.16, (k) => { stop.style.opacity = 1 - k; if (said) said.el.style.opacity = 1 - k; });
    await clock.run(GOES, (k) => { scene.come = from * (1 - ease(k)) * 0.96; for (const o of Object.values(all)) o.h.light = Math.max(0, 1 - k * 1.3); }); ui.close(el);
  }
  return done;
}
